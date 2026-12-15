// node --test 'pipeline/*.test.mjs'
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { inflateRawSync } from 'node:zlib';
import { zip } from './package.mjs';

const REPO = fileURLToPath(new URL('..', import.meta.url));

// Real entry names from a release zip, chosen so the two sorts differ in
// every locale, English included: collation ignores case at the first level,
// so localeCompare orders these Construction_Male_01.glb, CREDITS.md,
// index.json, LICENSE-ROCKETBOX.md (and under cs_CZ, whose "ch" is a letter
// after "h", a "Chef" entry would also move after "Fire"). Code units order
// them CREDITS.md, Construction_Male_01.glb, LICENSE-ROCKETBOX.md, index.json:
// capitals before lowercase. The entries are small enough to be stored rather
// than deflated, so the fixed sha256 does not depend on the zlib bundled with
// Node either.
const FIXTURE = [
  { name: 'index.json', data: Buffer.from('{}\n') },
  { name: 'LICENSE-ROCKETBOX.md', data: Buffer.from('license\n') },
  { name: 'CREDITS.md', data: Buffer.from('credits\n') },
  { name: 'Construction_Male_01.glb', data: Buffer.from('glb\n') },
];
const FIXTURE_SHA256 = 'bffb1eb66505fd170f0865018b68040f155a9b17e3a6e5285c2d53a398a5cb32';

test('zip entries are sorted by code unit, not by locale', () => {
  const archive = zip(FIXTURE);
  const at = (name) => archive.indexOf(name);
  assert.ok(at('CREDITS.md') < at('Construction_Male_01.glb'), 'CREDITS.md before Construction_Male_01.glb');
  assert.ok(at('Construction_Male_01.glb') < at('LICENSE-ROCKETBOX.md'), 'Construction_Male_01.glb before LICENSE-ROCKETBOX.md');
  assert.ok(at('LICENSE-ROCKETBOX.md') < at('index.json'), 'LICENSE-ROCKETBOX.md before index.json');
});

test('a small fixture zip has a fixed sha256, whatever the input order', () => {
  for (const entries of [FIXTURE, [...FIXTURE].reverse()]) {
    const sha256 = createHash('sha256').update(zip(entries)).digest('hex');
    assert.equal(sha256, FIXTURE_SHA256);
  }
});

// One entry's contents from a zip this pipeline wrote (local headers, no data
// descriptors), inflated when it was deflated.
function zipEntry(archive, wanted) {
  let offset = 0;
  while (archive.readUInt32LE(offset) === 0x04034b50) {
    const method = archive.readUInt16LE(offset + 8);
    const size = archive.readUInt32LE(offset + 18);
    const nameLength = archive.readUInt16LE(offset + 26);
    const extraLength = archive.readUInt16LE(offset + 28);
    const name = archive.subarray(offset + 30, offset + 30 + nameLength).toString('utf8');
    const body = archive.subarray(offset + 30 + nameLength + extraLength, offset + 30 + nameLength + extraLength + size);
    if (name === wanted) return method === 8 ? inflateRawSync(body) : body;
    offset += 30 + nameLength + extraLength + size;
  }
  throw new Error(`no ${wanted} entry in the zip`);
}

test('the outer index.json records the Node and zlib versions, the manifest in the zips does not', (t) => {
  const root = mkdtempSync(join(tmpdir(), 'rocketbox-package-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  cpSync(join(REPO, 'pipeline'), join(root, 'pipeline'), { recursive: true });
  for (const f of ['LICENSE-ROCKETBOX.md', 'CREDITS.md', 'package.json']) cpSync(join(REPO, f), join(root, f));
  mkdirSync(join(root, 'out'), { recursive: true });
  // No avatars: incomplete against the catalogue, so --allow-partial packs it.
  writeFileSync(join(root, 'out', 'report.json'), JSON.stringify({
    failed: [],
    stale: [],
    avatars: [],
    morphs: ['arkit', 'visemes'],
    upstream: { repository: 'example/rocketbox', commit: '0123456789abcdef' },
    copyright: 'Microsoft',
    textureFormat: 'webp',
    lods: { mid: {} },
  }));
  const res = spawnSync(
    process.execPath,
    [join(root, 'pipeline', 'package.mjs'), '--allow-partial', '--out', join(root, 'release')],
    { encoding: 'utf8' },
  );
  assert.equal(res.status, 0, res.stderr);
  const index = JSON.parse(readFileSync(join(root, 'release', 'index.json'), 'utf8'));
  assert.equal(index.nodeVersion, process.version);
  assert.equal(index.zlibVersion, process.versions.zlib);
  // Inside the zips the versions would make every archive differ between Node
  // patch versions even when zlib deflates to the same bytes.
  const inner = JSON.parse(zipEntry(readFileSync(join(root, 'release', 'rocketbox-threejs-mid.zip')), 'index.json').toString('utf8'));
  assert.equal('nodeVersion' in inner, false);
  assert.equal('zlibVersion' in inner, false);
});

test('the command runs when started through a symlinked path', (t) => {
  // On macOS the temp folder is a symlink (/var -> /private/var), so a test
  // that copies the pipeline there starts it through one.
  const root = mkdtempSync(join(tmpdir(), 'rocketbox-package-link-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  symlinkSync(dirname(fileURLToPath(import.meta.url)), join(root, 'pipeline'), 'dir');
  const res = spawnSync(process.execPath, [join(root, 'pipeline', 'package.mjs'), '--no-such-option'], { encoding: 'utf8' });
  assert.notEqual(res.status, 0, 'a silent exit 0 would mean nothing was packaged');
  assert.match(res.stderr, /unknown argument --no-such-option/);
});
