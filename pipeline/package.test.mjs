// node --test 'pipeline/*.test.mjs'
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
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

//
// `package.mjs --out <dir>` empties the folder first, so it must refuse any
// folder that is not an earlier release. The fixture is a throwaway copy of
// the pipeline in a temporary folder, with an empty report packaged with
// --allow-partial: no avatars, no animations, only the thumbnails zip, the
// manifest and the notices are written.
const PIPELINE = fileURLToPath(new URL('.', import.meta.url));

function fixture(t) {
  const root = mkdtempSync(join(tmpdir(), 'rocketbox-package-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  mkdirSync(join(root, 'pipeline'));
  mkdirSync(join(root, 'out'));
  for (const name of ['package.mjs', 'order.mjs', 'paths.mjs', 'copyright.mjs']) cpSync(join(PIPELINE, name), join(root, 'pipeline', name));
  writeFileSync(join(root, 'pipeline', 'avatars.json'), JSON.stringify({ avatars: [] }));
  writeFileSync(join(root, 'package.json'), JSON.stringify({ version: '9.9.9' }));
  for (const name of ['LICENSE-ROCKETBOX.md', 'CREDITS.md']) writeFileSync(join(root, name), `${name}\n`);
  // A release-named manifest in out/ itself (the case from the issue): the
  // location check, not the content check, has to refuse `--out out`.
  writeFileSync(join(root, 'out', 'index.json'), JSON.stringify({ name: 'rocketbox-threejs' }));
  writeFileSync(join(root, 'out', 'report.json'), JSON.stringify({
    avatars: [],
    lods: {},
    morphs: 'none',
    upstream: { repository: 'example/rocketbox', commit: 'fixture' },
    copyright: 'fixture',
    textureFormat: 'fixture',
  }));
  const run = (...argv) => spawnSync(process.execPath, [join(root, 'pipeline', 'package.mjs'), '--allow-partial', ...argv], {
    cwd: root,
    encoding: 'utf8',
  });
  return { root, run };
}

test('a folder with a foreign index.json is refused and loses nothing', (t) => {
  const { root, run } = fixture(t);
  const site = join(root, 'site');
  mkdirSync(join(site, 'photos'), { recursive: true });
  writeFileSync(join(site, 'index.json'), JSON.stringify({ posts: [1, 2, 3] }));
  writeFileSync(join(site, 'notes.md'), 'notes\n');
  writeFileSync(join(site, 'photos', 'holiday.jpg'), 'photo\n');

  const res = run('--out', 'site');
  assert.equal(res.status, 1, res.stdout);
  assert.match(res.stderr, /not emptying it/);
  assert.equal(readFileSync(join(site, 'notes.md'), 'utf8'), 'notes\n');
  assert.equal(readFileSync(join(site, 'photos', 'holiday.jpg'), 'utf8'), 'photo\n');
  assert.deepEqual(JSON.parse(readFileSync(join(site, 'index.json'), 'utf8')), { posts: [1, 2, 3] });

  // A release manifest beside a file the packager does not write is refused too.
  writeFileSync(join(site, 'index.json'), JSON.stringify({ name: 'rocketbox-threejs' }));
  const again = run('--out', 'site');
  assert.equal(again.status, 1, again.stdout);
  assert.match(again.stderr, /notes\.md, which the packager does not write/);
  assert.ok(existsSync(join(site, 'notes.md')));
});

test('--out out, --out . and --out .. are refused and lose nothing', (t) => {
  const { root, run } = fixture(t);
  // The fixture's out/ holds a release-named index.json, so only the
  // location check can refuse these, and the messages say which folder
  // each target was recognised as.
  const cases = [
    ['out', /is out\/ or a parent of it/],
    ['.', /is the repository root or a parent of it/],
    ['..', /is the repository root or a parent of it/],
  ];
  for (const [out, message] of cases) {
    const res = run('--out', out);
    assert.equal(res.status, 1, `${out}: ${res.stdout}`);
    assert.match(res.stderr, message, out);
  }
  // A symlink to out/ is out/, whatever its own name says.
  symlinkSync(join(root, 'out'), join(root, 'link'), 'dir');
  const linked = run('--out', 'link');
  assert.equal(linked.status, 1, linked.stdout);
  assert.match(linked.stderr, /is out\/ or a parent of it/);
  assert.ok(existsSync(join(root, 'out', 'report.json')));
  assert.ok(existsSync(join(root, 'out', 'index.json')));
  assert.ok(existsSync(join(root, 'pipeline', 'package.mjs')));
  assert.ok(existsSync(join(root, 'package.json')));
});

test('--out OUT is refused as out/ on a case-insensitive disk', (t) => {
  const { root, run } = fixture(t);
  if (!existsSync(join(root, 'OUT'))) {
    t.skip('case-sensitive disk: OUT would be a different folder');
    return;
  }
  const res = run('--out', 'OUT');
  assert.equal(res.status, 1, res.stdout);
  assert.match(res.stderr, /is out\/ or a parent of it/);
  assert.ok(existsSync(join(root, 'out', 'report.json')));
});

test('a folder with only a foreign index.json is refused by the name check', (t) => {
  const { root, run } = fixture(t);
  const site = join(root, 'site');
  mkdirSync(site);
  writeFileSync(join(site, 'index.json'), JSON.stringify({ name: 'someone-elses-release' }));

  const res = run('--out', 'site');
  assert.equal(res.status, 1, res.stdout);
  assert.match(res.stderr, /its index\.json is not a rocketbox-threejs release manifest/);
  assert.deepEqual(JSON.parse(readFileSync(join(site, 'index.json'), 'utf8')), { name: 'someone-elses-release' });
});

test('a second run into an earlier release folder still works', (t) => {
  const { root, run } = fixture(t);
  const first = run('--out', 'release');
  assert.equal(first.status, 0, first.stderr);
  const manifest = JSON.parse(readFileSync(join(root, 'release', 'index.json'), 'utf8'));
  assert.equal(manifest.name, 'rocketbox-threejs');
  // An archive of a level the next run no longer writes is the packager's own
  // file, so the second run removes it instead of leaving it in the release.
  writeFileSync(join(root, 'release', 'rocketbox-threejs-old.zip'), 'stale\n');

  const second = run('--out', 'release');
  assert.equal(second.status, 0, second.stderr);
  assert.ok(!existsSync(join(root, 'release', 'rocketbox-threejs-old.zip')));
  assert.ok(existsSync(join(root, 'release', 'rocketbox-threejs-thumbs.zip')));
  assert.ok(existsSync(join(root, 'release', 'CREDITS.md')));
});

test('file-manager files in an earlier release are skipped and left alone', (t) => {
  const { root, run } = fixture(t);
  const first = run('--out', 'release');
  assert.equal(first.status, 0, first.stderr);
  // Finder and Explorer drop these in a folder they open; opening the
  // release must not make every later run refuse it.
  for (const name of ['.DS_Store', 'Thumbs.db', 'desktop.ini']) {
    writeFileSync(join(root, 'release', name), `${name}\n`);
  }

  const second = run('--out', 'release');
  assert.equal(second.status, 0, second.stderr);
  for (const name of ['.DS_Store', 'Thumbs.db', 'desktop.ini']) {
    assert.equal(readFileSync(join(root, 'release', name), 'utf8'), `${name}\n`);
  }
  assert.ok(existsSync(join(root, 'release', 'rocketbox-threejs-thumbs.zip')));

  // A folder holding nothing but such a file is an empty target, not a
  // refusal, and the file stays.
  mkdirSync(join(root, 'fresh'));
  writeFileSync(join(root, 'fresh', '.DS_Store'), 'finder\n');
  const fresh = run('--out', 'fresh');
  assert.equal(fresh.status, 0, fresh.stderr);
  assert.equal(readFileSync(join(root, 'fresh', '.DS_Store'), 'utf8'), 'finder\n');
  assert.ok(existsSync(join(root, 'fresh', 'index.json')));
});
