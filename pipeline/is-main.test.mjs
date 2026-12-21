// node --test 'pipeline/*.test.mjs'
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, symlinkSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath, pathToFileURL } from 'node:url';

const REPO = fileURLToPath(new URL('..', import.meta.url));

// The scripts that used to compare process.argv[1] with their own path
// without resolving symlinks, and build.mjs, which the tests import. Each
// prints its usual unknown-flag error.
const SCRIPTS = [
  'pipeline/build.mjs',
  'pipeline/build-anims.mjs',
  'pipeline/download.mjs',
  'pipeline/download-anims.mjs',
  'scripts/check-live.mjs',
  'scripts/check-docs.mjs',
  'demo/build.mjs',
  'demo/make-fixture.mjs',
  'demo/test-site.mjs',
];

function symlinkedRepo(t) {
  const dir = mkdtempSync(join(tmpdir(), 'rocketbox-symlink-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const link = join(dir, 'repo');
  symlinkSync(REPO, link, process.platform === 'win32' ? 'junction' : 'dir');
  return link;
}

test('scripts run through a symlinked path reject an unknown flag instead of exiting 0', (t) => {
  const link = symlinkedRepo(t);
  for (const script of SCRIPTS) {
    const res = spawnSync(process.execPath, [join(link, script), '--bogus'], { encoding: 'utf8' });
    assert.notEqual(res.status, 0, `${script} should fail on --bogus (stdout: ${res.stdout})`);
    assert.match(res.stderr, /--bogus/, `${script} should name the unknown flag`);
  }
});

test('importing the scripts as modules does not run them', () => {
  for (const script of SCRIPTS) {
    const url = pathToFileURL(join(REPO, script)).href;
    const res = spawnSync(process.execPath, ['--input-type=module', '-e', `await import(${JSON.stringify(url)});`], {
      encoding: 'utf8',
    });
    assert.equal(res.status, 0, `${script} import failed: ${res.stderr}`);
    assert.equal(res.stdout, '', `${script} printed output when imported`);
    assert.equal(res.stderr, '', `${script} wrote to stderr when imported`);
  }
});
