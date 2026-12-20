// node --test 'pipeline/*.test.mjs'
import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import {
  chmodSync, cpSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, symlinkSync,
  utimesSync, writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { Document, NodeIO } from '@gltf-transform/core';
import sharp from 'sharp';
import { findBlender, probeBlender } from './blender.mjs';
import { isStill, splitStaticMorphs } from './build.mjs';
import { COPYRIGHT } from './copyright.mjs';

test('importing the build module does not run the CLI', (t) => {
  const root = sandbox(t);
  const url = pathToFileURL(join(root, 'pipeline', 'build.mjs')).href;
  const imported = spawnSync(process.execPath, ['--input-type=module', '-', '--only', 'no-match'], {
    input: `await import(${JSON.stringify(url)})`,
    encoding: 'utf8',
  });
  assert.equal(imported.status, 0, imported.stderr);
  assert.equal(imported.stdout, '');
  assert.equal(existsSync(join(root, 'out')), false);
});

function morphFixture() {
  const doc = new Document();
  const buffer = doc.createBuffer();
  const target = (delta) => doc.createPrimitiveTarget().setAttribute(
    'POSITION', doc.createAccessor().setType('VEC3').setArray(new Float32Array([delta, 0, 0])).setBuffer(buffer),
  );
  const face = doc.createPrimitive().addTarget(target(0.2)).addTarget(target(0.3));
  const body = doc.createPrimitive().addTarget(target(0)).addTarget(target(0));
  const mesh = doc.createMesh('avatar').addPrimitive(face).addPrimitive(body)
    .setWeights([0.25, 0.5]).setExtras({ targetNames: ['AK_jawOpen', 'AA_VI_aa'] });
  const node = doc.createNode('avatar').setMesh(mesh).setWeights([0.75, 1]);
  const scene = doc.createScene().addChild(node);
  return { doc, mesh, node, scene, face, body };
}

test('keeping one morph set preserves target names and corresponding weights', async () => {
  const { keepMorphs } = await import('./build.mjs');
  const { doc, mesh, node, face, body } = morphFixture();
  // keep the second target, so keeping the first n by mistake would fail
  const [, kept] = face.listTargets();
  await doc.transform(keepMorphs(['visemes']));
  assert.deepEqual(face.listTargets(), [kept]);
  assert.equal(body.listTargets().length, 1);
  assert.deepEqual(mesh.getExtras().targetNames, ['AA_VI_aa']);
  assert.deepEqual(mesh.getWeights(), [0.5]);
  assert.deepEqual(node.getWeights(), [1]);
});

test('splitting static morphs leaves the moving face on the original mesh', async () => {
  const { splitStaticMorphs } = await import('./build.mjs');
  const { doc, mesh, node, scene, face, body } = morphFixture();
  const skin = doc.createSkin();
  node.setSkin(skin).setTranslation([1, 2, 3]);
  await doc.transform(splitStaticMorphs());
  assert.deepEqual(mesh.listPrimitives(), [face]);
  assert.equal(face.listTargets().length, 2);
  const [, staticNode] = scene.listChildren();
  assert.deepEqual(staticNode.getMesh().listPrimitives(), [body]);
  assert.deepEqual(body.listTargets(), []);
  assert.deepEqual(staticNode.getTranslation(), [1, 2, 3]);
  assert.equal(staticNode.getSkin(), skin);
});

// --------------------------------------------------------------------------- the static split
//
// A skinned mesh like the exports: a body, a head and a lash primitive that
// share two face shapes. `deltas(n, moves)` gives a target attribute of `n`
// vertices, zero but for `moves`, a map of vertex index to [x, y, z].

const deltas = (n, moves = {}) => {
  const a = new Float32Array(n * 3);
  for (const [i, d] of Object.entries(moves)) a.set(d, Number(i) * 3);
  return a;
};

function faceDoc(shapes) {
  const doc = new Document();
  const buffer = doc.createBuffer();
  const accessor = (type, array) => doc.createAccessor().setType(type).setArray(array).setBuffer(buffer);
  const mesh = doc.createMesh('avatar').setWeights(shapes.head.map(() => 0))
    .setExtras({ targetNames: shapes.head.map((_, i) => `AK_0${i + 1}`) });
  for (const [name, targets] of Object.entries(shapes)) {
    const n = 4;
    const prim = doc.createPrimitive().setMaterial(doc.createMaterial(name))
      .setAttribute('POSITION', accessor('VEC3', deltas(n, { 1: [1, 0, 0], 2: [0, 1, 0], 3: [0, 0, 1] })))
      .setAttribute('NORMAL', accessor('VEC3', deltas(n, { 0: [0, 0, 1], 1: [0, 0, 1], 2: [0, 0, 1], 3: [0, 0, 1] })))
      .setIndices(accessor('SCALAR', new Uint16Array([0, 1, 2, 0, 2, 3])));
    for (const t of targets) {
      const target = doc.createPrimitiveTarget().setAttribute('POSITION', accessor('VEC3', deltas(n, t.position)));
      if (t.normal) target.setAttribute('NORMAL', accessor('VEC3', deltas(n, t.normal)));
      prim.addTarget(target);
    }
    mesh.addPrimitive(prim);
  }
  const skin = doc.createSkin().addJoint(doc.createNode('root'));
  doc.createScene().addChild(doc.createNode('avatar').setMesh(mesh).setSkin(skin));
  return doc;
}

// Material name -> its target count, per mesh, by node.
const meshesByNode = (doc) => Object.fromEntries(doc.getRoot().listNodes().filter((node) => node.getMesh()).map((node) => [
  node.getName(),
  Object.fromEntries(node.getMesh().listPrimitives().map((p) => [p.getMaterial().getName(), p.listTargets().length])),
]));

test('a body whose shapes turn a few normals but move no vertex goes to the static mesh', async () => {
  // Business_Male_07: the same normal delta, up to 0.1, on 3 body vertices in
  // every ARKit shape, and no position delta over 0.3 micrometres.
  const noise = { 0: [0.054, -0.059, 0.061], 3: [0.054, -0.059, 0.061] };
  const doc = faceDoc({
    head: [{ position: { 1: [0, -0.01, 0.002] }, normal: { 1: [0.3, 0, 0] } }, { position: { 2: [0.004, 0, 0] } }],
    body: [{ position: { 2: [2.4e-7, 0, 0] }, normal: noise }, { position: {}, normal: noise }],
    lashes: [{ position: {} }, { position: { 0: [0, 0, 3e-5] } }],
  });
  await doc.transform(splitStaticMorphs());
  assert.deepEqual(meshesByNode(doc), {
    avatar: { head: 2, lashes: 2 },
    avatar_static: { body: 0 },
  });
  const twin = doc.getRoot().listNodes().find((node) => node.getName() === 'avatar_static');
  assert.equal(twin.getSkin(), doc.getRoot().listSkins()[0], 'the static body keeps the skin');
  assert.deepEqual(doc.getRoot().listScenes()[0].listChildren().map((node) => node.getName()), ['avatar', 'avatar_static']);
});

test('a body that a shape moves keeps its targets, even by one vertex', async () => {
  // Female_Adult_10: shapes move 34 body vertices, up to 5 mm. Here one
  // vertex moves 0.011 mm in one shape, just over the bound, and the other
  // shape only turns normals.
  const doc = faceDoc({
    head: [{ position: { 1: [0, -0.01, 0] } }, { position: { 2: [0.004, 0, 0] } }],
    body: [{ position: {}, normal: { 0: [0.05, 0, 0] } }, { position: { 3: [0, 1.1e-5, 0] }, normal: { 3: [0, 0, 0.01] } }],
  });
  await doc.transform(splitStaticMorphs());
  assert.deepEqual(meshesByNode(doc), { avatar: { head: 2, body: 2 } });
});

test('isStill judges a target on its positions: 0.01 mm is the bound, normals do not count', () => {
  const doc = new Document();
  const buffer = doc.createBuffer();
  const target = (position, normal) => {
    const t = doc.createPrimitiveTarget()
      .setAttribute('POSITION', doc.createAccessor().setType('VEC3').setArray(deltas(2, position)).setBuffer(buffer));
    if (normal) t.setAttribute('NORMAL', doc.createAccessor().setType('VEC3').setArray(deltas(2, normal)).setBuffer(buffer));
    return t;
  };
  assert.equal(isStill(target({})), true);
  assert.equal(isStill(target({ 1: [9e-6, -9e-6, 9e-6] })), true);
  assert.equal(isStill(target({}, { 0: [1.96, 0, 0] })), true, 'a flipped normal on a vertex that does not move is noise');
  // At the bound itself: 1e-5 as a float32 is just under it, the next float up is not.
  assert.equal(isStill(target({ 1: [0, 0, -1e-5] })), true);
  assert.equal(isStill(target({ 1: [0, 0, -1.0000001e-5] })), false);
  assert.equal(isStill(target({ 1: [0, 0, -1.1e-5] })), false);
  assert.equal(isStill(target({ 0: [0, 0.005, 0] }, {})), false);
});

// --------------------------------------------------------------------------- a build keeps what it cannot replace
//
// Each test runs build.mjs in a copy of the pipeline in a temporary folder
// (the script works on the cache/ and out/ next to it), with a stand-in for
// Blender given through $BLENDER.

const REPO = fileURLToPath(new URL('..', import.meta.url));
const CATALOGUE = JSON.parse(readFileSync(join(REPO, 'pipeline', 'avatars.json'), 'utf8'));
const LEVELS = ['high', 'mid', 'low', 'full'];
const A = 'Female_Adult_01';
const B = 'Male_Adult_01';
const C = 'Business_Female_01'; // not in the category `adults`

function sandbox(t) {
  const root = mkdtempSync(join(tmpdir(), 'rocketbox-build-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  cpSync(join(REPO, 'pipeline'), join(root, 'pipeline'), { recursive: true });
  for (const f of ['LICENSE-ROCKETBOX.md', 'CREDITS.md']) cpSync(join(REPO, f), join(root, f));
  symlinkSync(join(REPO, 'node_modules'), join(root, 'node_modules'), 'junction');
  return root;
}

// out/ as a release leaves it: four levels per avatar and report.json, no out/raw/.
function fillOut(root, names) {
  const out = join(root, 'out');
  mkdirSync(out, { recursive: true });
  const avatars = names.map((name) => {
    const lods = {};
    for (const lod of LEVELS) {
      const file = `${name}.${lod}.glb`;
      writeFileSync(join(out, file), `old ${file}`);
      lods[lod] = { file, bytes: `old ${file}`.length, gzipBytes: 1 };
    }
    return { name, morphs: ['arkit', 'visemes'], lods, buildSeconds: { blender: 30, optimise: 5 } };
  });
  writeFileSync(join(out, 'report.json'), `${JSON.stringify({ avatars, failed: [] }, null, 2)}\n`);
}

// The avatar's sources in cache/, as download.mjs lays them out. The files are
// empty but for the PNG preview, which the thumbnail is made from.
async function fillCache(root, name) {
  const avatar = CATALOGUE.avatars.find((a) => a.id === name);
  const folder = join(root, 'cache', avatar.path.replace(/^Assets\/Avatars\//, ''));
  const files = [avatar.body, avatar.facial].filter(Boolean).map((f) => f.path);
  for (const t of avatar.textures) files.push(join('Textures', t.file));
  for (const f of files) {
    mkdirSync(dirname(join(folder, f)), { recursive: true });
    writeFileSync(join(folder, f), '');
  }
  if (avatar.thumbnail) {
    await sharp({ create: { width: 8, height: 8, channels: 3, background: '#888' } }).png().toFile(join(folder, avatar.thumbnail.path));
  }
}

// A stand-in for Blender: answers --version, then "converts" by copying
// $FAKE_GLB to --output and writing an empty --report, fails when
// $FAKE_BLENDER_FAILS is set, or writes its pid to the file $FAKE_BLENDER_HANGS
// and waits. With `textures`, the export's material carries a colour and a
// normal map, so the optimise step has images to encode.
async function fakeBlender(root, { textures = false } = {}) {
  const doc = new Document();
  const buffer = doc.createBuffer();
  const position = doc.createAccessor().setType('VEC3').setArray(new Float32Array([0, 0, 0, 1, 0, 0, 0, 1, 0])).setBuffer(buffer);
  const indices = doc.createAccessor().setType('SCALAR').setArray(new Uint16Array([0, 1, 2])).setBuffer(buffer);
  const material = doc.createMaterial('body');
  if (textures) {
    // Noisy maps of different sizes, so the two encode to different images
    // and a swap between them cannot hide behind equal byte counts (a flat
    // colour map is pruned away as a no-op, which is how this went unnoticed).
    const png = (seed, width, height) => {
      const raw = Buffer.alloc(width * height * 3);
      for (let i = 0; i < raw.length; i++) raw[i] = (i * seed + (i >> 3)) % 256;
      return sharp(raw, { raw: { width, height, channels: 3 } }).png().toBuffer();
    };
    material
      .setBaseColorTexture(doc.createTexture('body_color').setImage(await png(40, 64, 64)).setMimeType('image/png'))
      .setNormalTexture(doc.createTexture('body_normal').setImage(await png(80, 96, 32)).setMimeType('image/png'));
  }
  // TEXCOORD_0 as well, or prune drops the colour map as unused.
  const uv = doc.createAccessor().setType('VEC2').setArray(new Float32Array([0, 0, 1, 0, 0, 1])).setBuffer(buffer);
  const prim = doc.createPrimitive().setAttribute('POSITION', position).setAttribute('TEXCOORD_0', uv)
    .setIndices(indices).setMaterial(material);
  doc.createScene().addChild(doc.createNode('avatar').setMesh(doc.createMesh('avatar').addPrimitive(prim)));
  const glb = join(root, 'fake.glb');
  writeFileSync(glb, await new NodeIO().writeBinary(doc));
  const script = join(root, 'fake-blender.mjs');
  writeFileSync(script, `#!${process.execPath}
import { copyFileSync, writeFileSync } from 'node:fs';
const argv = process.argv.slice(2);
if (argv.includes('--version')) { console.log('Blender 0.0.0 (stand-in)'); process.exit(0); }
if (process.env.FAKE_BLENDER_FAILS) { console.error('stand-in failure'); process.exit(1); }
if (process.env.FAKE_BLENDER_HANGS) {
  writeFileSync(process.env.FAKE_BLENDER_HANGS, String(process.pid));
  await new Promise((done) => setTimeout(done, 60_000));
}
copyFileSync(process.env.FAKE_GLB, argv[argv.indexOf('--output') + 1]);
writeFileSync(argv[argv.indexOf('--report') + 1], '{}');
`);
  chmodSync(script, 0o755);
  return { BLENDER: script, FAKE_GLB: glb };
}

function build(root, argv, env = {}) {
  return spawnSync(process.execPath, [join(root, 'pipeline', 'build.mjs'), ...argv], {
    encoding: 'utf8',
    env: { ...process.env, BLENDER: join(root, 'no-such-blender'), ...env },
  });
}

// Every file under out/, by content.
function snapshot(root) {
  const out = join(root, 'out');
  const files = {};
  for (const f of readdirSync(out, { recursive: true }).sort()) {
    if (statSync(join(out, f)).isFile()) files[f] = readFileSync(join(out, f), 'utf8');
  }
  return files;
}
const levelFiles = (root, name) => Object.fromEntries(
  LEVELS.map((lod) => [lod, existsSync(join(root, 'out', `${name}.${lod}.glb`)) ? readFileSync(join(root, 'out', `${name}.${lod}.glb`), 'utf8') : null]),
);
const oldLevels = (name) => Object.fromEntries(LEVELS.map((lod) => [lod, `old ${name}.${lod}.glb`]));
const report = (root) => JSON.parse(readFileSync(join(root, 'out', 'report.json'), 'utf8'));

// The image bytes of every texture in a .glb, by texture name, read straight
// from the JSON and binary chunks (the files require meshopt, which a plain
// NodeIO read would need a decoder for).
function glbImages(file) {
  const data = readFileSync(file);
  const jsonLength = data.readUInt32LE(12);
  const json = JSON.parse(data.subarray(20, 20 + jsonLength).toString('utf8'));
  const binStart = 20 + jsonLength + 8;
  const images = {};
  for (const texture of json.textures ?? []) {
    const image = json.images[texture.extensions?.EXT_texture_webp?.source ?? texture.source];
    const view = json.bufferViews[image.bufferView];
    const start = binStart + (view.byteOffset ?? 0);
    images[texture.name ?? image.name] = data.subarray(start, start + view.byteLength);
  }
  return images;
}

test('--resume skips a fresh raw export but rebuilds a stale one', async (t) => {
  const root = sandbox(t);
  await fillCache(root, A);
  const env = await fakeBlender(root);
  const first = build(root, ['--only', A], env);
  assert.equal(first.status, 0, first.stderr);

  const raw = join(root, 'out', 'raw', `${A}.glb`);
  const report = join(root, 'out', 'raw', `${A}.json`);
  const stale = new Date(1_000_000);
  const fresh = new Date(Date.now() + 60_000);
  for (const file of [raw, report]) utimesSync(file, fresh, fresh);
  const rawTime = statSync(raw).mtimeMs;
  const resumed = build(root, ['--only', A, '--resume'], { ...env, FAKE_BLENDER_FAILS: '1' });
  assert.equal(resumed.status, 0, resumed.stderr);
  assert.equal(statSync(raw).mtimeMs, rawTime);

  utimesSync(raw, stale, stale);
  const rebuilt = build(root, ['--only', A, '--resume'], env);
  assert.equal(rebuilt.status, 0, rebuilt.stderr);
  assert.ok(statSync(raw).mtimeMs > stale.getTime());
});

test('--resume keeps fresh level files and rebuilds them for other --morphs', async (t) => {
  const root = sandbox(t);
  await fillCache(root, A);
  const env = await fakeBlender(root);
  const first = build(root, ['--only', A], env);
  assert.equal(first.status, 0, first.stderr);

  // the raw export newer than its sources, the outputs newer than the export
  const rawTime = new Date(Date.now() + 60_000);
  const outTime = new Date(Date.now() + 120_000);
  for (const f of [`${A}.glb`, `${A}.json`]) utimesSync(join(root, 'out', 'raw', f), rawTime, rawTime);
  const outputs = [join(root, 'out', 'raw', `${A}.entry.json`), join(root, 'out', 'thumbs', `${A}.webp`)];
  for (const lod of LEVELS) outputs.push(join(root, 'out', `${A}.${lod}.glb`));
  for (const f of outputs) utimesSync(f, outTime, outTime);
  const times = () => outputs.map((f) => statSync(f).mtimeMs);
  const before = times();

  const kept = build(root, ['--only', A, '--resume'], { ...env, FAKE_BLENDER_FAILS: '1' });
  assert.equal(kept.status, 0, kept.stderr);
  assert.deepEqual(times(), before, 'fresh level files are left alone');

  const other = build(root, ['--only', A, '--resume', '--morphs', 'arkit'], { ...env, FAKE_BLENDER_FAILS: '1' });
  assert.equal(other.status, 0, other.stderr);
  const after = times();
  for (const [i, f] of outputs.entries()) {
    if (f.endsWith('.glb')) assert.notEqual(after[i], before[i], `${f} is rebuilt for other morphs`);
  }
});

test('--skip-blender without out/raw/ leaves out/ as it was', (t) => {
  const root = sandbox(t);
  fillOut(root, [A, B]);
  const before = snapshot(root);
  const res = build(root, ['--skip-blender', '--category', 'adults']);
  assert.equal(res.status, 1, res.stderr);
  assert.deepEqual(snapshot(root), before);
  assert.match(res.stderr, new RegExp(`${A} skipped, missing out.raw.${A}\\.glb`));
  assert.match(res.stderr, /nothing to build/);
});

test('--only without the avatar in cache/ leaves out/ as it was', (t) => {
  const root = sandbox(t);
  fillOut(root, [A, B]);
  const before = snapshot(root);
  const res = build(root, ['--only', A]);
  assert.equal(res.status, 1, res.stderr);
  assert.deepEqual(snapshot(root), before);
  assert.match(res.stderr, new RegExp(`${A} skipped, missing cache.Adults.${A}.Export`));
  assert.match(res.stderr, new RegExp(`download\\.mjs --only ${A}`));
});

test('a build that cannot start Blender leaves out/ as it was', async (t) => {
  const root = sandbox(t);
  fillOut(root, [A, B]);
  await fillCache(root, A);
  await fillCache(root, B);
  const before = snapshot(root);
  for (const argv of [[], ['--resume'], ['--only', A]]) {
    const res = build(root, argv);
    assert.equal(res.status, 1, res.stderr);
    assert.match(res.stderr, /could not start Blender \(.*no-such-blender\)/);
    assert.deepEqual(snapshot(root), before, `after build ${argv.join(' ')}`);
  }
});

test('a Blender that fails --version leaves out/ as it was', async (t) => {
  const root = sandbox(t);
  fillOut(root, [A]);
  await fillCache(root, A);
  const before = snapshot(root);
  const failing = join(root, 'failing-blender.mjs');
  writeFileSync(failing, `#!${process.execPath}\nprocess.exit(3);\n`);
  chmodSync(failing, 0o755);
  const again = build(root, ['--only', A], { BLENDER: failing });
  assert.equal(again.status, 1, again.stderr);
  assert.match(again.stderr, /--version exited with 3/);
  assert.deepEqual(snapshot(root), before);
});

test('a failed conversion keeps the avatar\'s earlier files and its report entry', async (t) => {
  const root = sandbox(t);
  fillOut(root, [A, B]);
  await fillCache(root, A);
  const before = report(root);
  const res = build(root, ['--only', A], { ...(await fakeBlender(root)), FAKE_BLENDER_FAILS: '1' });
  assert.equal(res.status, 1, res.stderr);
  assert.match(res.stderr, new RegExp(`${A} FAILED at blender \\(its earlier files are kept\\)`));
  assert.deepEqual(levelFiles(root, A), oldLevels(A));
  assert.deepEqual(levelFiles(root, B), oldLevels(B));
  assert.deepEqual(report(root).avatars, before.avatars);
  assert.deepEqual(report(root).failed, []);
  assert.deepEqual(readdirSync(join(root, 'out', 'raw')).filter((f) => f.includes('.new.')), []);
  // The kept files are from an earlier build: the report says so.
  assert.deepEqual(report(root).stale.map((f) => [f.name, f.stage]), [[A, 'blender']]);
  assert.match(report(root).stale[0].reason, /Blender exited with 1/);
  assert.match(res.stdout, /2 avatars in out\/report\.json, 0 failed, 1 stale/);
  assert.ok(!existsSync(join(root, 'out', 'report.json.tmp')));

  // A later successful build clears the record.
  const again = build(root, ['--only', A], await fakeBlender(root));
  assert.equal(again.status, 0, again.stderr);
  assert.deepEqual(report(root).stale, []);
});

test('a build of some avatars keeps the files and report entries of the others', async (t) => {
  const root = sandbox(t);
  fillOut(root, [A, B, C]);
  await fillCache(root, A);
  const before = report(root);
  const entry = (r, name) => r.avatars.find((a) => a.name === name);
  // The category has 40 avatars: A is built, B has output but no sources, the
  // other 38 have neither. C is not selected.
  const res = build(root, ['--category', 'adults'], await fakeBlender(root));
  assert.equal(res.status, 1, res.stderr);
  assert.match(res.stdout, /this run: 1 built, 0 failed, 39 skipped/);

  const after = report(root);
  assert.deepEqual(after.avatars.map((a) => a.name).sort(), [A, B, C].sort());
  assert.deepEqual(entry(after, B), entry(before, B));
  assert.deepEqual(entry(after, C), entry(before, C));
  assert.deepEqual(levelFiles(root, B), oldLevels(B));
  assert.deepEqual(levelFiles(root, C), oldLevels(C));

  // A was rebuilt: new files, and an entry that describes them.
  for (const lod of LEVELS) {
    const file = join(root, 'out', `${A}.${lod}.glb`);
    assert.equal(readFileSync(file).subarray(0, 4).toString(), 'glTF');
    assert.equal(entry(after, A).lods[lod].bytes, statSync(file).size);
    assert.equal(entry(after, A).lods[lod].file, `${A}.${lod}.glb`, 'the report names the file, not its path');
  }
  // Only the avatars without any output are failures.
  assert.deepEqual(after.stale, []);
  assert.equal(after.failed.length, 38);
  assert.ok(after.failed.every((f) => f.stage === 'inputs' && ![A, B, C].includes(f.name)));
});

test('the raw entry carries no gzip size, and mid and full share their encoded textures', async (t) => {
  const root = sandbox(t);
  await fillCache(root, A);
  const res = build(root, ['--only', A], await fakeBlender(root, { textures: true }));
  assert.equal(res.status, 0, res.stderr);
  const entry = report(root).avatars.find((a) => a.name === A);
  // Nothing reads the raw export's gzip size, so it is not measured.
  assert.ok(!('gzipBytes' in entry.raw), 'raw.gzipBytes should be absent');
  assert.match(res.stdout, new RegExp(`${A}\\s+raw\\s+\\S+ MB\\s+-\\s`));
  for (const lod of LEVELS) assert.ok(entry.lods[lod].gzipBytes > 0, `${lod} keeps its gzip size`);
  // `full` reuses the images `mid` encoded at the same 1024 size: same
  // textures, WebP, and the extension that declares them.
  assert.deepEqual(entry.lods.full.textures, entry.lods.mid.textures);
  assert.ok(entry.lods.full.textures.every((texture) => texture.mimeType === 'image/webp'));
  assert.ok(entry.lods.full.extensions.includes('EXT_texture_webp'));
  assert.deepEqual(entry.lods.full.extensions, entry.lods.mid.extensions);
  // The reuse itself: each texture in `full` carries the very image bytes
  // `mid` encoded for that name (the two maps differ, so a swap would show).
  const mid = glbImages(join(root, 'out', `${A}.mid.glb`));
  const full = glbImages(join(root, 'out', `${A}.full.glb`));
  assert.deepEqual(Object.keys(full).sort(), ['body_color', 'body_normal']);
  assert.notDeepEqual(mid.body_color, mid.body_normal);
  for (const name of Object.keys(mid)) assert.deepEqual(full[name], mid[name], name);
});

test('findBlender takes $BLENDER as given, else the first install path that exists', () => {
  assert.equal(findBlender({ BLENDER: '/opt/typo/blender' }, () => false), '/opt/typo/blender');
  assert.equal(findBlender({}, (p) => p === '/usr/bin/blender'), '/usr/bin/blender');
  assert.throws(() => findBlender({}, () => false), /Blender not found/);
});

test('build.mjs and build-anims.mjs share one findBlender', () => {
  for (const script of ['build.mjs', 'build-anims.mjs']) {
    const source = readFileSync(new URL(`./${script}`, import.meta.url), 'utf8');
    assert.match(source, /import \{ findBlender, probeBlender \} from '\.\/blender\.mjs'/, script);
    assert.ok(!source.includes('function findBlender'), script);
    assert.ok(!source.includes('process.env.BLENDER'), script);
  }
});

// --------------------------------------------------------------------------- stale avatars, interrupted runs

const rawFile = (root, name) => join(root, 'out', 'raw', name);
function writeRaw(root, name, fbx = {}) {
  mkdirSync(join(root, 'out', 'raw'), { recursive: true });
  cpSync(join(root, 'fake.glb'), rawFile(root, `${name}.glb`));
  writeFileSync(rawFile(root, `${name}.json`), JSON.stringify(fbx));
}
// The avatar's levels, made an hour ago.
function ageLevels(root, name) {
  const then = new Date(Date.now() - 3600_000);
  for (const lod of LEVELS) utimesSync(join(root, 'out', `${name}.${lod}.glb`), then, then);
}

test('a failed check keeps levels older than the export, and the report lists them as stale', async (t) => {
  const root = sandbox(t);
  fillOut(root, [A, B, C]);
  for (const name of [A, B, C]) await fillCache(root, name);
  const env = await fakeBlender(root);
  // A and B: a run was killed after the export was replaced, before the levels.
  // A's export also fails the check. C's levels were made from its export.
  writeRaw(root, A, { missingColor: ['body'] });
  writeRaw(root, B);
  writeRaw(root, C);
  ageLevels(root, A);
  ageLevels(root, B);
  const earlier = new Date(Date.now() - 7200_000);
  utimesSync(rawFile(root, `${C}.glb`), earlier, earlier);
  const res = build(root, ['--skip-blender', '--only', A], env);
  assert.equal(res.status, 1, res.stderr);
  assert.deepEqual(levelFiles(root, A), oldLevels(A));
  const after = report(root);
  assert.deepEqual(after.avatars.map((a) => a.name).sort(), [A, B, C].sort());
  assert.deepEqual(after.failed, []);
  assert.deepEqual(after.stale.map((f) => [f.name, f.stage]), [[A, 'check'], [B, 'optimise']]);
  assert.match(after.stale[1].reason, /levels are older than out\/raw\/Male_Adult_01\.glb/);
  assert.match(res.stderr, /stale: .*the files in out\/ are from an earlier build/);
});

test('an export that cannot be moved into place keeps the levels', async (t) => {
  const root = sandbox(t);
  fillOut(root, [A]);
  await fillCache(root, A);
  // A folder with a file in it where the export goes: the rename fails.
  mkdirSync(rawFile(root, `${A}.glb`), { recursive: true });
  writeFileSync(join(rawFile(root, `${A}.glb`), 'in-the-way'), '');
  const res = build(root, ['--only', A], await fakeBlender(root));
  assert.equal(res.status, 1, res.stderr);
  assert.deepEqual(levelFiles(root, A), oldLevels(A));
  assert.deepEqual(report(root).avatars.map((a) => a.name), [A]);
  assert.deepEqual(report(root).stale.map((f) => f.name), [A]);
  assert.deepEqual(readdirSync(join(root, 'out', 'raw')).filter((f) => f.includes('.new.')), []);
});

test('temporary exports left by a killed run are finished or removed', async (t) => {
  const root = sandbox(t);
  fillOut(root, [A, B, C]);
  await fillCache(root, A);
  const env = await fakeBlender(root);
  // B: killed between the two renames (the .glb is in place, the report is not).
  // C: killed while Blender was writing.
  writeRaw(root, B, { from: 'the old conversion' });
  writeFileSync(rawFile(root, `${B}.new.json`), JSON.stringify({ from: 'the new conversion' }));
  writeFileSync(rawFile(root, `${C}.new.glb`), 'half');
  writeFileSync(rawFile(root, `${C}.new.json`), '{');
  const res = build(root, ['--only', A], env);
  assert.equal(res.status, 0, res.stderr);
  assert.deepEqual(readdirSync(join(root, 'out', 'raw')).filter((f) => f.includes('.new.')), []);
  assert.deepEqual(JSON.parse(readFileSync(rawFile(root, `${B}.json`), 'utf8')), { from: 'the new conversion' });
  assert.ok(!existsSync(rawFile(root, `${C}.glb`)));
  // B's levels were never made from the export that is now in place.
  assert.deepEqual(report(root).stale.map((f) => f.name), [B]);
});

test('an avatar of the previous report whose level files are gone is not built', async (t) => {
  const root = sandbox(t);
  fillOut(root, [A, B]);
  await fillCache(root, A);
  rmSync(join(root, 'out', `${B}.low.glb`));
  const res = build(root, ['--only', A], await fakeBlender(root));
  assert.equal(res.status, 0, res.stderr);
  assert.deepEqual(report(root).avatars.map((a) => a.name), [A]);
});

test('a report.json that does not parse stops the build with a clear message', async (t) => {
  const root = sandbox(t);
  fillOut(root, [A]);
  await fillCache(root, A);
  writeFileSync(join(root, 'out', 'report.json'), '{"avatars": [{"name": "Fem');
  const before = snapshot(root);
  const res = build(root, ['--only', A], await fakeBlender(root));
  assert.equal(res.status, 1, res.stderr);
  assert.match(res.stderr, /out\/report\.json cannot be read/);
  assert.doesNotMatch(res.stderr, /SyntaxError|at JSON\.parse/);
  assert.deepEqual(Object.keys(snapshot(root)).filter((f) => !f.startsWith('raw')), Object.keys(before));
  assert.deepEqual(levelFiles(root, A), oldLevels(A));
});

test('SIGTERM stops the running Blender and still writes the report', async (t) => {
  const root = sandbox(t);
  fillOut(root, [A, B]);
  await fillCache(root, A);
  const pidFile = join(root, 'blender.pid');
  const child = spawn(process.execPath, [join(root, 'pipeline', 'build.mjs'), '--only', A], {
    stdio: 'ignore',
    env: { ...process.env, ...(await fakeBlender(root)), FAKE_BLENDER_HANGS: pidFile },
  });
  const closed = new Promise((done) => child.on('close', (status, signal) => done({ status, signal })));
  t.after(() => child.kill('SIGKILL'));
  for (let i = 0; i < 200 && !existsSync(pidFile); i++) await new Promise((done) => setTimeout(done, 50));
  const blenderPid = Number(readFileSync(pidFile, 'utf8'));
  t.after(() => { try { process.kill(blenderPid, 'SIGKILL'); } catch { /* already gone */ } });
  child.kill('SIGTERM');
  assert.deepEqual(await closed, { status: 143, signal: null });
  assert.throws(() => process.kill(blenderPid, 0), { code: 'ESRCH' });
  // Nothing of A was replaced: its files stay, and it is neither failed nor stale.
  assert.deepEqual(levelFiles(root, A), oldLevels(A));
  const after = report(root);
  assert.deepEqual(after.avatars.map((a) => a.name), [A, B]);
  assert.deepEqual([after.failed, after.stale], [[], []]);
});

test('probeBlender gives up on a Blender that does not answer', async (t) => {
  const root = sandbox(t);
  const silent = join(root, 'silent-blender.mjs');
  writeFileSync(silent, `#!${process.execPath}\nsetTimeout(() => {}, 60_000);\n`);
  chmodSync(silent, 0o755);
  await assert.rejects(probeBlender(silent, 300), /--version gave no answer in 0\.3 s/);
});

test('npm run package refuses a report with stale avatars', (t) => {
  const root = sandbox(t);
  fillOut(root, [A, B]);
  const file = join(root, 'out', 'report.json');
  writeFileSync(file, JSON.stringify({ ...report(root), stale: [{ name: B, stage: 'blender', reason: 'Blender exited with 1' }] }));
  cpSync(join(REPO, 'package.json'), join(root, 'package.json'));
  const res = spawnSync(process.execPath, [join(root, 'pipeline', 'package.mjs'), '--out', join(root, 'release')], { encoding: 'utf8' });
  assert.equal(res.status, 1, res.stderr);
  assert.match(res.stderr, new RegExp(`error: 1 avatar\\(s\\) are stale .*: ${B}`));
  assert.ok(!existsSync(join(root, 'release')));
});

test('npm run package refuses a posed thumbnail older than its mid file', (t) => {
  const root = sandbox(t);
  fillOut(root, [A, B]);
  const thumbs = join(root, 'out', 'thumbs-posed');
  mkdirSync(thumbs, { recursive: true });
  for (const name of [A, B]) writeFileSync(join(thumbs, `${name}.webp`), 'thumb');
  const past = new Date(Date.now() - 60_000);
  const future = new Date(Date.now() + 60_000);
  utimesSync(join(thumbs, `${A}.webp`), past, past);
  utimesSync(join(thumbs, `${B}.webp`), future, future);
  cpSync(join(REPO, 'package.json'), join(root, 'package.json'));
  const res = spawnSync(process.execPath, [join(root, 'pipeline', 'package.mjs'), '--out', join(root, 'release')], { encoding: 'utf8' });
  assert.equal(res.status, 1, res.stderr);
  assert.match(res.stderr, new RegExp(`error: out/thumbs-posed/ is older than the mid file for ${A} \\(or the times were lost in a copy of out/\\):`));
  assert.doesNotMatch(res.stderr, new RegExp(`older than the mid file for [^\\n]*${B}`));
  assert.ok(!existsSync(join(root, 'release')));
});

test('readme-images refuses an unknown target and lists the valid ones', (t) => {
  // Point every output folder at a temporary one: this runs the real script
  // from the repository, so if the target check ever broke on a machine with
  // out/report.json it must not overwrite docs/images/, docs/social/ or
  // out/thumbs-posed/.
  const tmp = mkdtempSync(join(tmpdir(), 'rocketbox-readme-images-'));
  t.after(() => rmSync(tmp, { recursive: true, force: true }));
  const env = {
    ...process.env,
    IMAGES_DIR: join(tmp, 'images'),
    SOCIAL_DIR: join(tmp, 'social'),
    THUMBS_DIR: join(tmp, 'thumbs-posed'),
  };
  const res = spawnSync(process.execPath, [join(REPO, 'scripts', 'readme-images.mjs'), 'thumb'], { encoding: 'utf8', env });
  assert.equal(res.status, 1, res.stderr);
  assert.match(res.stderr, /unknown target thumb: expected one or more of hero, clips, avatars, social, thumbs/);
});

// A one-avatar out/ the packager can read with --allow-partial (the catalogue
// has more avatars, and there are no animations or posed thumbnails).
async function fillPackageable(root, copyright) {
  const out = join(root, 'out');
  mkdirSync(out, { recursive: true });
  const doc = new Document();
  if (copyright !== undefined) doc.getRoot().getAsset().copyright = copyright;
  doc.createScene().addChild(doc.createNode('avatar'));
  const data = Buffer.from(await new NodeIO().writeBinary(doc));
  const lods = {};
  for (const lod of LEVELS) {
    const file = `${A}.${lod}.glb`;
    writeFileSync(join(out, file), data);
    lods[lod] = { file, bytes: data.length, gzipBytes: 1, triangles: 1, vertices: 3, morphTargets: 0, textures: [], extensions: [] };
  }
  writeFileSync(join(out, 'report.json'), JSON.stringify({
    upstream: { repository: 'microsoft/Microsoft-Rocketbox', commit: 'abc' },
    copyright: COPYRIGHT,
    textureFormat: 'webp',
    morphs: ['arkit', 'visemes'],
    lods: Object.fromEntries(LEVELS.map((lod) => [lod, { morphs: ['arkit', 'visemes'] }])),
    avatars: [{ name: A, category: 'adults', gender: 'female', age: 'adult', profession: null, raw: { bones: 1 }, thumbnail: null, morphs: ['arkit', 'visemes'], lods }],
    failed: [],
    stale: [],
  }));
  cpSync(join(REPO, 'package.json'), join(root, 'package.json'));
}

test('npm run package refuses an avatar .glb without the copyright notice', async (t) => {
  const root = sandbox(t);
  await fillPackageable(root);
  const res = spawnSync(process.execPath, [join(root, 'pipeline', 'package.mjs'), '--allow-partial', '--out', join(root, 'release')], { encoding: 'utf8' });
  assert.equal(res.status, 1, res.stderr);
  assert.match(res.stderr, new RegExp(`${A}\\.high\\.glb has no asset\\.copyright notice`));
  assert.match(res.stderr, /run `npm run build` before packaging/);
  assert.ok(!existsSync(join(root, 'release')));
});

test('npm run package packs an avatar .glb that carries the notice', async (t) => {
  const root = sandbox(t);
  await fillPackageable(root, COPYRIGHT);
  const res = spawnSync(process.execPath, [join(root, 'pipeline', 'package.mjs'), '--allow-partial', '--out', join(root, 'release')], { encoding: 'utf8' });
  assert.equal(res.status, 0, res.stderr);
  assert.ok(existsSync(join(root, 'release', 'index.json')));
});

// out/animations/ as build-anims.mjs leaves it, with the given asset.copyright
// per skeleton (undefined: none), matching pipeline/clips.json.
async function fillAnimations(root, copyrights) {
  const dir = join(root, 'out', 'animations');
  mkdirSync(dir, { recursive: true });
  const skeletons = {};
  for (const skeleton of ['female', 'male']) {
    const doc = new Document();
    if (copyrights[skeleton] !== undefined) doc.getRoot().getAsset().copyright = copyrights[skeleton];
    doc.createScene().addChild(doc.createNode('rig'));
    const data = Buffer.from(await new NodeIO().writeBinary(doc));
    const file = `rocketbox-anims-${skeleton}.glb`;
    writeFileSync(join(dir, file), data);
    skeletons[skeleton] = { file, rig: skeleton, bytes: data.length, gzipBytes: 1 };
  }
  const clips = JSON.parse(readFileSync(join(REPO, 'pipeline', 'clips.json'), 'utf8')).clips
    .map((c) => ({ name: c.name, duration: { female: 1, male: 1 } }));
  writeFileSync(join(dir, 'index.json'), JSON.stringify({ copyright: COPYRIGHT, fps: 30, sourceBytes: 1, skeletons, clips }));
}

test('npm run package refuses clip files without the copyright notice, and --allow-partial leaves them out', async (t) => {
  const root = sandbox(t);
  await fillPackageable(root, COPYRIGHT);
  await fillAnimations(root, {});
  const pack = (argv) => spawnSync(process.execPath, [join(root, 'pipeline', 'package.mjs'), ...argv, '--out', join(root, 'release')], { encoding: 'utf8' });
  const res = pack([]);
  assert.equal(res.status, 1, res.stderr);
  for (const skeleton of ['female', 'male']) {
    assert.match(res.stderr, new RegExp(`error: out/animations/rocketbox-anims-${skeleton}\\.glb has no asset\\.copyright notice`));
  }
  assert.match(res.stderr, /run `node pipeline\/build-anims\.mjs --pack-only` before packaging/);
  assert.match(res.stderr, /Not packaging an incomplete release/);
  assert.ok(!existsSync(join(root, 'release')));

  const partial = pack(['--allow-partial']);
  assert.equal(partial.status, 0, partial.stderr);
  for (const skeleton of ['female', 'male']) {
    assert.match(partial.stderr, new RegExp(`warning: out/animations/rocketbox-anims-${skeleton}\\.glb has no asset\\.copyright notice`));
  }
  assert.ok(existsSync(join(root, 'release', 'index.json')));
  assert.ok(!existsSync(join(root, 'release', 'rocketbox-threejs-animations.zip')));
});

// A posed thumbnail and both clip sets on top of fillPackageable's one avatar
// (there is no animations index.json, so --allow-partial is what lets the
// packager past that and the one-avatar catalogue). The caller sets the times.
function fillThumbAndClips(root, name = A) {
  const out = join(root, 'out');
  mkdirSync(join(out, 'thumbs-posed'), { recursive: true });
  mkdirSync(join(out, 'animations'), { recursive: true });
  writeFileSync(join(out, 'thumbs-posed', `${name}.webp`), 'thumb');
  for (const skeleton of ['female', 'male']) {
    writeFileSync(join(out, 'animations', `rocketbox-anims-${skeleton}.glb`), 'clips');
  }
  return (argv) => spawnSync(
    process.execPath, [join(root, 'pipeline', 'package.mjs'), ...argv, '--out', join(root, 'release')],
    { encoding: 'utf8' },
  );
}

test('npm run package refuses a posed thumbnail older than its clip set, and --allow-partial warns', async (t) => {
  const root = sandbox(t);
  await fillPackageable(root, COPYRIGHT);
  const pack = fillThumbAndClips(root);
  const out = join(root, 'out');
  const past = new Date(Date.now() - 120_000);
  const thumb = new Date(Date.now() - 60_000);
  const now = new Date();
  // Newer than the mid file, older than the female clip set it was posed
  // from; the male clip set is newer still and must not be named.
  utimesSync(join(out, `${A}.mid.glb`), past, past);
  utimesSync(join(out, 'thumbs-posed', `${A}.webp`), thumb, thumb);
  utimesSync(join(out, 'animations', 'rocketbox-anims-female.glb'), now, now);
  utimesSync(join(out, 'animations', 'rocketbox-anims-male.glb'), now, now);
  const res = pack([]);
  assert.equal(res.status, 1, res.stderr);
  assert.match(
    res.stderr,
    new RegExp(`error: out/thumbs-posed/ is older than out/animations/rocketbox-anims-female\\.glb for ${A} \\(or the times were lost in a copy of out/\\): run \\x60node scripts/readme-images\\.mjs thumbs\\x60 again`),
  );
  assert.doesNotMatch(res.stderr, /older than the mid file/);
  assert.doesNotMatch(res.stderr, /rocketbox-anims-male\.glb for/);
  assert.ok(!existsSync(join(root, 'release')));

  const partial = pack(['--allow-partial']);
  assert.equal(partial.status, 0, partial.stderr);
  assert.match(partial.stderr, /warning: out\/thumbs-posed\/ is older than out\/animations\/rocketbox-anims-female\.glb/);
  assert.ok(existsSync(join(root, 'release', 'index.json')));
});

test('npm run package packs a posed thumbnail newer than both its inputs', async (t) => {
  const root = sandbox(t);
  await fillPackageable(root, COPYRIGHT);
  const pack = fillThumbAndClips(root);
  const out = join(root, 'out');
  const past = new Date(Date.now() - 60_000);
  const now = new Date();
  utimesSync(join(out, `${A}.mid.glb`), past, past);
  utimesSync(join(out, 'animations', 'rocketbox-anims-female.glb'), past, past);
  utimesSync(join(out, 'thumbs-posed', `${A}.webp`), now, now);
  const res = pack(['--allow-partial']);
  assert.equal(res.status, 0, res.stderr);
  assert.doesNotMatch(res.stderr, /out\/thumbs-posed\/ is older than/);
  assert.ok(existsSync(join(root, 'release', 'index.json')));
});

test('npm run package checks a male-skeleton woman against the male clip set', async (t) => {
  const root = sandbox(t);
  await fillPackageable(root, COPYRIGHT);
  // Police_Female_01 is built on the male skeleton, so her thumbnail is
  // rendered from the male clip set although her gender is female. The level
  // files keep fillPackageable's names; only the report name matters here.
  const name = 'Police_Female_01';
  const reportFile = join(root, 'out', 'report.json');
  const data = JSON.parse(readFileSync(reportFile, 'utf8'));
  data.avatars[0].name = name;
  writeFileSync(reportFile, JSON.stringify(data));
  const pack = fillThumbAndClips(root, name);
  const out = join(root, 'out');
  const past = new Date(Date.now() - 120_000);
  const thumb = new Date(Date.now() - 60_000);
  const now = new Date();
  utimesSync(join(out, `${A}.mid.glb`), past, past);
  utimesSync(join(out, 'animations', 'rocketbox-anims-female.glb'), past, past);
  utimesSync(join(out, 'thumbs-posed', `${name}.webp`), thumb, thumb);
  utimesSync(join(out, 'animations', 'rocketbox-anims-male.glb'), now, now);
  const res = pack([]);
  assert.equal(res.status, 1, res.stderr);
  assert.match(
    res.stderr,
    new RegExp(`error: out/thumbs-posed/ is older than out/animations/rocketbox-anims-male\\.glb for ${name} \\(or the times were lost in a copy of out/\\):`),
  );
  assert.doesNotMatch(res.stderr, /rocketbox-anims-female\.glb for/);
  assert.ok(!existsSync(join(root, 'release')));
});
