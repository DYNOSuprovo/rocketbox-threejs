// node --test 'pipeline/*.test.mjs'
//
// `package.mjs --out <dir>` empties the folder first, so it must refuse any
// folder that is not an earlier release. The fixture is a throwaway copy of
// the pipeline in a temporary folder, with an empty report packaged with
// --allow-partial: no avatars, no animations, only the thumbnails zip, the
// manifest and the notices are written.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

const PIPELINE = fileURLToPath(new URL('.', import.meta.url));

function fixture(t) {
  const root = mkdtempSync(join(tmpdir(), 'rocketbox-package-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  mkdirSync(join(root, 'pipeline'));
  mkdirSync(join(root, 'out'));
  for (const name of ['package.mjs', 'paths.mjs']) cpSync(join(PIPELINE, name), join(root, 'pipeline', name));
  writeFileSync(join(root, 'pipeline', 'avatars.json'), JSON.stringify({ avatars: [] }));
  writeFileSync(join(root, 'package.json'), JSON.stringify({ version: '9.9.9' }));
  for (const name of ['LICENSE-ROCKETBOX.md', 'CREDITS.md']) writeFileSync(join(root, name), `${name}\n`);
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

test('--out out and --out . are refused and lose nothing', (t) => {
  const { root, run } = fixture(t);
  for (const out of ['out', '.']) {
    const res = run('--out', out);
    assert.equal(res.status, 1, `${out}: ${res.stdout}`);
    assert.match(res.stderr, /not emptying it/);
  }
  assert.ok(existsSync(join(root, 'out', 'report.json')));
  assert.ok(existsSync(join(root, 'pipeline', 'package.mjs')));
  assert.ok(existsSync(join(root, 'package.json')));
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
