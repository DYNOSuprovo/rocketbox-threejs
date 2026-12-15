// node --test 'pipeline/*.test.mjs'
import assert from 'node:assert/strict';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { assertFreeSpace, downloadFile, isLocalError, pendingBytes, topLevelError } from './download-file.mjs';

const HOSTS = ['https://raw.example/', 'https://media.example/'];
const ok = (body = 'abc') => ({ ok: true, status: 200, body: new Response(body).body });
const httpError = (status) => ({ ok: false, status, body: null });
const verify = async () => {};
const isValid = async () => false;
const noSleep = async () => {};

function fixture(t) {
  const dir = mkdtempSync(join(tmpdir(), 'download-file-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  return dir;
}

const fileIn = (dir, over = {}) => ({ remote: 'a/b.tga', local: join(dir, 'b.tga'), size: 3, ...over });

test('a local write error is reported as it is, without retrying', async (t) => {
  const dir = fixture(t);
  // The destination is a non-empty folder, so the rename fails locally
  // (EISDIR/ENOTDIR) the way a read-only cache folder fails the write.
  mkdirSync(join(dir, 'b.tga'));
  writeFileSync(join(dir, 'b.tga', 'keep'), 'x');
  const urls = [];
  const fetchImpl = async (url) => {
    urls.push(url);
    return ok();
  };
  await assert.rejects(
    downloadFile(fileIn(dir), { hosts: HOSTS, verify, isValid, fetchImpl, sleepImpl: noSleep }),
    (err) => ['EACCES', 'EISDIR', 'ENOTDIR'].includes(err.code),
  );
  assert.equal(urls.length, 1);
});

test('ENOENT, EIO and ENOTEMPTY are local errors and are not retried', async (t) => {
  const dir = fixture(t);
  for (const code of ['ENOENT', 'EIO', 'ENOTEMPTY']) {
    // The cache folder disappearing mid-run surfaces when the downloaded
    // `.part` file is read back or renamed, after the request succeeded.
    const urls = [];
    const fetchImpl = async (url) => {
      urls.push(url);
      return ok();
    };
    const failingVerify = async () => {
      const err = new Error(`${code}: simulated local failure`);
      err.code = code;
      throw err;
    };
    await assert.rejects(
      downloadFile(fileIn(dir), { hosts: HOSTS, verify: failingVerify, isValid, fetchImpl, sleepImpl: noSleep }),
      (err) => err.code === code,
    );
    assert.equal(urls.length, 1, code);
    assert.equal(isLocalError({ code }), true, code);
  }
});

test('a file without an lfsOid never tries the LFS host, and a 404 is not retried', async (t) => {
  const dir = fixture(t);
  const urls = [];
  const fetchImpl = async (url) => {
    urls.push(url);
    return httpError(404);
  };
  await assert.rejects(
    downloadFile(fileIn(dir), { hosts: HOSTS, verify, isValid, fetchImpl, sleepImpl: noSleep }),
    /HTTP 404 for https:\/\/raw\.example\/a\/b\.tga/,
  );
  assert.deepEqual(urls, ['https://raw.example/a/b.tga']);
});

test('for an lfsOid file the LFS host 404 does not hide the earlier error', async (t) => {
  const dir = fixture(t);
  const urls = [];
  const fetchImpl = async (url) => {
    urls.push(url);
    return url.startsWith(HOSTS[1]) ? httpError(404) : httpError(500);
  };
  await assert.rejects(
    downloadFile(fileIn(dir, { lfsOid: 'abc123' }), { hosts: HOSTS, verify, isValid, fetchImpl, sleepImpl: noSleep }),
    /HTTP 500/,
  );
  assert.ok(urls.some((u) => u.startsWith(HOSTS[1])));
});

test('a network error is retried and the file lands in place', async (t) => {
  const dir = fixture(t);
  let calls = 0;
  const fetchImpl = async () => (++calls === 1 ? httpError(500) : ok());
  const file = fileIn(dir);
  assert.equal(await downloadFile(file, { hosts: HOSTS, verify, isValid, fetchImpl, sleepImpl: noSleep }), 'downloaded');
  assert.equal(calls, 2);
  assert.equal(readFileSync(file.local, 'utf8'), 'abc');
  assert.equal(existsSync(`${file.local}.part`), false);
});

test('pendingBytes estimates by size alone, without hashing what is in place', async (t) => {
  const dir = fixture(t);
  // Same size, wrong contents: not pending in the estimate (hashing it here
  // would read the whole cache a second time), but downloadFile still
  // hash-checks it through isValid and downloads it again.
  const wrong = fileIn(dir, { local: join(dir, 'wrong.tga') });
  writeFileSync(wrong.local, 'xyz');
  const short = fileIn(dir, { local: join(dir, 'short.tga'), size: 10 });
  writeFileSync(short.local, 'ab');
  const missing = fileIn(dir, { local: join(dir, 'missing.tga'), size: 7 });
  assert.equal(await pendingBytes([wrong, short, missing]), 17);

  const fetchImpl = async () => ok();
  assert.equal(await downloadFile(wrong, { hosts: HOSTS, verify, isValid, fetchImpl, sleepImpl: noSleep }), 'downloaded');
  assert.equal(readFileSync(wrong.local, 'utf8'), 'abc');
});

test('free space is compared with the pending bytes, and --no-space-check skips it', async (t) => {
  const dir = fixture(t);
  const statfsImpl = async () => ({ bavail: 1, bsize: 4096 });
  await assertFreeSpace(dir, 4096, { statfsImpl });
  await assert.rejects(
    assertFreeSpace(dir, 4097, { statfsImpl }),
    /not enough free space.*4097 bytes still to download, 4096 bytes free \(--no-space-check skips this check\)/,
  );
  // Skipped: statfs is not even consulted, so purgeable space it cannot
  // count (APFS) cannot refuse a download that would fit.
  const unusable = async () => {
    throw new Error('statfs must not be called');
  };
  await assertFreeSpace(dir, 4097, { skip: true, statfsImpl: unusable });
});

test('a failing statfs warns once and carries on, a full disk is still refused', async (t) => {
  const dir = fixture(t);
  // A filesystem that does not support statfs: the check is a convenience,
  // so one warning line and the download starts.
  const warnings = [];
  const failing = async () => {
    const err = new Error('ENOSYS: function not implemented, statfs');
    err.code = 'ENOSYS';
    throw err;
  };
  await assertFreeSpace(dir, 4097, { statfsImpl: failing, warnImpl: (line) => warnings.push(line) });
  assert.equal(warnings.length, 1);
  assert.match(warnings[0], /warning: could not check the free space in .* \(ENOSYS\); continuing/);
  assert.equal(warnings[0].includes('\n'), false);

  // statfs answered and there is too little room: still refused, naming
  // --no-space-check, and no warning is printed.
  const full = async () => ({ bavail: 0, bsize: 4096 });
  await assert.rejects(
    assertFreeSpace(dir, 1, { statfsImpl: full, warnImpl: (line) => warnings.push(line) }),
    (err) => err.code === 'ENOSPC' && /--no-space-check/.test(err.message),
  );
  assert.equal(warnings.length, 1);
});

test('a local top-level failure is one plain line, anything else keeps its stack', async (t) => {
  const dir = fixture(t);
  const statfsImpl = async () => ({ bavail: 0, bsize: 4096 });
  const err = await assertFreeSpace(dir, 1, { statfsImpl }).then(
    () => null,
    (e) => e,
  );
  assert.equal(err.code, 'ENOSPC');
  assert.equal(topLevelError(err), err.message);
  assert.equal(topLevelError(err).includes('\n'), false);
  const other = new Error('boom');
  assert.equal(topLevelError(other), other);
});
