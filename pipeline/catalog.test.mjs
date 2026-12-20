import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { copyFile, mkdtemp, readFile, readdir, rm, unlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { delimiter, join } from 'node:path';
import { pathToFileURL } from 'node:url';
import test from 'node:test';

const avatarName = 'Female_Adult_01';
const textureSize = 44 + 64 * 64 * 4;
const tree = [
  { type: 'blob', path: `Assets/Avatars/Adults/${avatarName}/Export/${avatarName}.fbx`, size: 2048, sha: 'body' },
  { type: 'blob', path: `Assets/Avatars/Adults/${avatarName}/Textures/f001_head_normal.tga`, size: textureSize, sha: 'texture' },
  { type: 'blob', path: 'Assets/Animations/source_motextr_static/f_walk.fbx', size: 2048, sha: 'animation' },
];

async function fixture(t, { files = tree, env = {} } = {}) {
  const dir = await mkdtemp(join(tmpdir(), 'rocketbox-catalog-test-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  for (const file of ['catalog.mjs', 'order.mjs', 'paths.mjs']) {
    await copyFile(new URL(file, import.meta.url), join(dir, file));
  }
  await writeFile(join(dir, 'upstream.json'), JSON.stringify({ repository: 'sample/rocketbox', commit: 'pin' }));
  await writeFile(join(dir, 'gh'), `#!${process.execPath}
const { appendFileSync } = require('node:fs');
const args = process.argv.slice(2);
appendFileSync('gh.log', args.join(' ') + '\\n');
if (args.at(-1) !== 'repos/sample/rocketbox/git/trees/pin?recursive=1') process.exit(1);
process.stdout.write(${JSON.stringify(JSON.stringify({ truncated: false, tree: files }))});
`, { mode: 0o755 });
  const run = (...args) => spawnSync(process.execPath, args, {
    cwd: dir,
    encoding: 'utf8',
    env: { PATH: dir + delimiter + (process.env.PATH ?? ''), ...env },
  });
  return {
    cli: (...args) => run('catalog.mjs', ...args),
    load: () => run('--input-type=module', '-e', `await import(${JSON.stringify(pathToFileURL(join(dir, 'catalog.mjs')).href)})`),
    path: (file) => join(dir, file),
    names: () => readdir(dir),
  };
}

test('help and unknown flags exit before fetching or writing', async (t) => {
  const f = await fixture(t);
  for (const flag of ['--help', '-h']) {
    const help = f.cli(flag);
    assert.equal(help.status, 0, help.stderr);
    assert.match(help.stdout, /Usage:.*catalog\.mjs/);
    assert.match(help.stdout, /--check/);
  }
  const bad = f.cli('--bogus-flag');
  assert.equal(bad.status, 1, bad.stderr);
  assert.match(bad.stderr, /unknown argument --bogus-flag/);
  assert.deepEqual(await f.names(), ['catalog.mjs', 'gh', 'order.mjs', 'paths.mjs', 'upstream.json']);
});

test('import has no CLI side effects', async (t) => {
  const f = await fixture(t);
  const imported = f.load();
  assert.equal(imported.status, 0, imported.stderr);
  assert.equal(imported.stdout, '');
  assert.deepEqual(await f.names(), ['catalog.mjs', 'gh', 'order.mjs', 'paths.mjs', 'upstream.json']);
});

test('normal generation and check report match, staleness and missing files without writing in check mode', async (t) => {
  const f = await fixture(t);
  const first = f.cli();
  assert.equal(first.status, 0, first.stderr);
  const avatars = await readFile(f.path('avatars.json'), 'utf8');
  const animations = await readFile(f.path('animations.json'), 'utf8');
  assert.equal(JSON.parse(avatars).avatars[0].id, avatarName);
  assert.equal(JSON.parse(animations).variants[0].files[0].category, 'locomotion');
  const same = f.cli('--check');
  assert.equal(same.status, 0, same.stderr);
  assert.match(same.stdout, /catalogues match/i);
  await writeFile(f.path('avatars.json'), '{}\n');
  await unlink(f.path('animations.json'));
  const stale = f.cli('--check');
  assert.equal(stale.status, 1, stale.stdout + stale.stderr);
  assert.match(stale.stderr, /avatars\.json.*stale/i);
  assert.match(stale.stderr, /animations\.json.*missing/i);
  assert.equal(await readFile(f.path('avatars.json'), 'utf8'), '{}\n');
  await assert.rejects(readFile(f.path('animations.json')), { code: 'ENOENT' });
  const repaired = f.cli();
  assert.equal(repaired.status, 0, repaired.stderr);
  assert.equal(await readFile(f.path('avatars.json'), 'utf8'), avatars);
  assert.equal(await readFile(f.path('animations.json'), 'utf8'), animations);
  assert.deepEqual(await f.names(), ['animations.json', 'avatars.json', 'catalog.mjs', 'gh', 'gh.log', 'order.mjs', 'paths.mjs', 'upstream.json']);
});

test('catalogues sort by code unit whatever the locale', async (t) => {
  // Listed in the opposite order. A Czech collation puts "Fire" before
  // "Chef" (ch is a letter after h), and every locale puts "normal_wrinkle"
  // before "normal." and "apple" before "Zebra"; code-unit order does neither.
  const blob = (path) => ({ type: 'blob', path, size: 2048, sha: path });
  const files = [
    blob('Assets/Avatars/Professions/Fire_Fighter_Male_01/Export/Fire_Fighter_Male_01.fbx'),
    blob('Assets/Avatars/Professions/Chef_Male_01/Export/Chef_Male_01.fbx'),
    blob('Assets/Avatars/Professions/Chef_Male_01/Textures/f001_head_normal_wrinkle.tga'),
    blob('Assets/Avatars/Professions/Chef_Male_01/Textures/f001_head_normal.tga'),
    blob('Assets/Animations/source_motextr_static/m_apple.fbx'),
    blob('Assets/Animations/source_motextr_static/m_Zebra.fbx'),
  ];
  const f = await fixture(t, { files, env: { LC_ALL: 'cs_CZ.UTF-8' } });
  const result = f.cli();
  assert.equal(result.status, 0, result.stderr);
  const { avatars } = JSON.parse(await readFile(f.path('avatars.json'), 'utf8'));
  assert.deepEqual(avatars.map((a) => a.id), ['Chef_Male_01', 'Fire_Fighter_Male_01']);
  assert.deepEqual(avatars[0].textures.map((x) => x.file), ['f001_head_normal.tga', 'f001_head_normal_wrinkle.tga']);
  const { variants } = JSON.parse(await readFile(f.path('animations.json'), 'utf8'));
  assert.deepEqual(variants[0].files.map((x) => x.id), ['m_Zebra', 'm_apple']);
});

test('textureInfo classifies a head normal map and infers its size', async () => {
  const { textureInfo } = await import('./catalog.mjs');
  assert.deepEqual(textureInfo('f001_head_normal.tga', textureSize, { sha: 'texture' }), {
    file: 'f001_head_normal.tga', size: textureSize, sha: 'texture', map: 'normal', part: 'head',
    inferred: { width: 64, height: 64, channels: 4 },
  });
});
