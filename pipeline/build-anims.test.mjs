// node --test 'pipeline/*.test.mjs'
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import {
  chmodSync, copyFileSync, cpSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, realpathSync,
  rmSync, symlinkSync, utimesSync, writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, dirname, join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { Document, NodeIO } from '@gltf-transform/core';

// Each test runs build-anims.mjs in a copy of the pipeline in a temporary
// folder (the script works on the cache/ and out/ next to it), with a
// stand-in for Blender given through $BLENDER that logs every conversion.

const REPO = fileURLToPath(new URL('..', import.meta.url));
const CLIPS = [
  { source: 'idle_neutral_01', name: 'idle', category: 'idle', loop: true },
  { source: 'idle_breathe_01', name: 'idle_breathe', category: 'idle', loop: true },
];
const SOURCES = ['idle_neutral_01', 'idle_neutral_02', 'idle_breathe_01'];

// A raw export the packing accepts: the rig nodes it reads and one rotation
// track whose loop seam is closed.
async function fakeGlb(root) {
  const doc = new Document();
  const buffer = doc.createBuffer();
  const pelvis = doc.createNode('Bip01 Pelvis').setTranslation([0, 1, 0]);
  pelvis.addChild(doc.createNode('Bip01 L Foot').setTranslation([0.1, -1, 0]));
  pelvis.addChild(doc.createNode('Bip01 Head').setTranslation([0, 0.6, 0]));
  doc.createScene().addChild(pelvis);
  const times = doc.createAccessor().setType('SCALAR').setArray(new Float32Array([0, 1])).setBuffer(buffer);
  const rotations = doc
    .createAccessor()
    .setType('VEC4')
    .setArray(new Float32Array([0, 0, 0, 1, 0, 0, 0, 1]))
    .setBuffer(buffer);
  const sampler = doc.createAnimationSampler().setInput(times).setOutput(rotations).setInterpolation('LINEAR');
  doc
    .createAnimation('clip')
    .addSampler(sampler)
    .addChannel(doc.createAnimationChannel().setTargetNode(pelvis).setTargetPath('rotation').setSampler(sampler));
  const path = join(root, 'fake.glb');
  writeFileSync(path, await new NodeIO().writeBinary(doc));
  return path;
}

async function sandbox(t) {
  // realpath: on macOS tmpdir() is /var/folders/..., a symlink to
  // /private/var/..., and the script's entry guard compares real paths.
  const root = realpathSync(mkdtempSync(join(tmpdir(), 'rocketbox-anims-')));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  cpSync(join(REPO, 'pipeline'), join(root, 'pipeline'), { recursive: true });
  symlinkSync(join(REPO, 'node_modules'), join(root, 'node_modules'), 'junction');
  writeClips(root, CLIPS);
  const old = new Date('2020-01-01T00:00:00Z');
  const put = (path) => {
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, '');
    utimesSync(path, old, old);
  };
  for (const source of SOURCES) {
    for (const prefix of ['f', 'm']) put(join(root, 'cache', 'Animations', 'static', `${prefix}_${source}.max.fbx`));
  }
  for (const rig of ['Female_Adult_01', 'Male_Adult_01']) {
    put(join(root, 'cache', 'Adults', rig, 'Export', `${rig}.fbx`));
  }
  // The stand-in answers --version, logs the FBX of each conversion to
  // $FAKE_LOG, copies $FAKE_GLB to --output and writes a --report naming
  // the input as its source, as convert-anim.py does. With
  // $FAKE_BLENDER_KILLS it writes nine bytes and is killed, mid-write. With
  // $FAKE_BLENDER_FAILS naming one FBX, every conversion writes nine bytes,
  // that one then fails, and the others hang until they are stopped.
  const blender = join(root, 'fake-blender.mjs');
  writeFileSync(
    blender,
    `#!${process.execPath}
import { appendFileSync, copyFileSync, writeFileSync } from 'node:fs';
import { basename } from 'node:path';
const argv = process.argv.slice(2);
if (argv.includes('--version')) { console.log('Blender 0.0.0 (stand-in)'); process.exit(0); }
const arg = (name) => argv[argv.indexOf(name) + 1];
appendFileSync(process.env.FAKE_LOG, basename(arg('--input')) + '\\n');
if (process.env.FAKE_BLENDER_KILLS) {
  writeFileSync(arg('--output'), 'half a gl');
  process.kill(process.pid, 'SIGKILL');
} else if (process.env.FAKE_BLENDER_FAILS) {
  writeFileSync(arg('--output'), 'half a gl');
  if (basename(arg('--input')) === process.env.FAKE_BLENDER_FAILS) {
    setTimeout(() => process.exit(1), 300);
  } else {
    setInterval(() => {}, 1000);
  }
} else {
  copyFileSync(process.env.FAKE_GLB, arg('--output'));
  writeFileSync(arg('--report'), JSON.stringify({
    source: basename(arg('--input')), restPelvisHeight: 1, duration: 1, frames: 31, travel: 0,
    pelvisStart: [0, 1, 0], pelvisEnd: [0, 1, 0], pelvisMinHeight: 1, pelvisMaxHeight: 1,
  }));
}
`,
  );
  chmodSync(blender, 0o755);
  return { root, env: { BLENDER: blender, FAKE_GLB: await fakeGlb(root), FAKE_LOG: join(root, 'conversions.log') } };
}

function writeClips(root, clips) {
  writeFileSync(join(root, 'pipeline', 'clips.json'), `${JSON.stringify({ fps: 30, clips }, null, 2)}\n`);
}

// Runs the build once; returns its result and the FBX files it converted.
function build({ root, env }, argv = [], extra = {}) {
  writeFileSync(env.FAKE_LOG, '');
  const res = spawnSync(process.execPath, [join(root, 'pipeline', 'build-anims.mjs'), '--jobs', '1', ...argv], {
    encoding: 'utf8',
    timeout: 30_000,
    env: { ...process.env, ...env, ...extra },
  });
  const converted = readFileSync(env.FAKE_LOG, 'utf8').split('\n').filter(Boolean);
  return { res, converted };
}

const raw = (root, skeleton, name) => join(root, 'out', 'animations', 'raw', skeleton, name);
const report = (root, skeleton, name) => JSON.parse(readFileSync(`${raw(root, skeleton, name)}.json`, 'utf8'));
const temps = (root) =>
  readdirSync(join(root, 'out', 'animations', 'raw'), { recursive: true }).filter((f) => basename(f).includes('.new.'));

test('changing a clip source converts that clip again, and only that clip', async (t) => {
  const box = await sandbox(t);
  const first = build(box);
  assert.equal(first.res.status, 0, first.res.stderr);
  assert.equal(first.converted.length, 4);
  assert.deepEqual(build(box).converted, [], 'nothing changed: nothing converts again');
  assert.equal(build(box, ['--pack-only']).res.status, 0);

  writeClips(box.root, [{ ...CLIPS[0], source: 'idle_neutral_02' }, CLIPS[1]]);
  const refused = build(box, ['--pack-only']);
  assert.equal(refused.res.status, 1, refused.res.stdout);
  assert.match(refused.res.stderr, /--pack-only: raw export is from another source: female idle/);
  assert.match(refused.res.stderr, /f_idle_neutral_01\.max\.fbx.*f_idle_neutral_02\.max\.fbx/);

  const again = build(box);
  assert.equal(again.res.status, 0, again.res.stderr);
  assert.deepEqual(again.converted, ['f_idle_neutral_02.max.fbx', 'm_idle_neutral_02.max.fbx']);
  assert.equal(report(box.root, 'female', 'idle').source, 'f_idle_neutral_02.max.fbx');
  assert.deepEqual(build(box).converted, []);
});

test('a conversion killed mid-write is converted again on the next run', async (t) => {
  const box = await sandbox(t);
  const killed = build(box, [], { FAKE_BLENDER_KILLS: '1' });
  assert.equal(killed.res.status, 1, killed.res.stdout);
  assert.match(killed.res.stderr, /female idle: Blender exited with SIGKILL with no output/);
  assert.ok(!existsSync(`${raw(box.root, 'female', 'idle')}.glb`), 'the cut-short export is not in place');
  assert.deepEqual(temps(box.root), [], 'no temporary export is left behind');

  const recovered = build(box);
  assert.equal(recovered.res.status, 0, recovered.res.stderr);
  assert.equal(recovered.converted.length, 4, 'converted again without --force');

  // The same over an earlier good export: it survives the killed run, and
  // the changed source still converts on the run after.
  writeClips(box.root, [{ ...CLIPS[0], source: 'idle_neutral_02' }, CLIPS[1]]);
  const killedAgain = build(box, [], { FAKE_BLENDER_KILLS: '1' });
  assert.equal(killedAgain.res.status, 1, killedAgain.res.stdout);
  assert.equal(report(box.root, 'female', 'idle').source, 'f_idle_neutral_01.max.fbx');
  assert.deepEqual(temps(box.root), []);
  const finished = build(box);
  assert.equal(finished.res.status, 0, finished.res.stderr);
  assert.deepEqual(finished.converted, ['f_idle_neutral_02.max.fbx', 'm_idle_neutral_02.max.fbx']);
});

test('a run killed between the renames is finished, not converted again', async (t) => {
  const box = await sandbox(t);
  assert.equal(build(box).res.status, 0);

  // The changed source converted and its .glb was renamed into place, then
  // the run was killed before the .json followed: old .json, new .glb and a
  // lone .new.json naming the new source, for both skeletons.
  writeClips(box.root, [{ ...CLIPS[0], source: 'idle_neutral_02' }, CLIPS[1]]);
  for (const [skeleton, prefix] of [['female', 'f'], ['male', 'm']]) {
    const base = raw(box.root, skeleton, 'idle');
    copyFileSync(box.env.FAKE_GLB, `${base}.glb`);
    const finished = { ...report(box.root, skeleton, 'idle'), source: `${prefix}_idle_neutral_02.max.fbx` };
    writeFileSync(`${base}.new.json`, JSON.stringify(finished));
    assert.equal(report(box.root, skeleton, 'idle').source, `${prefix}_idle_neutral_01.max.fbx`);
  }

  const recovered = build(box);
  assert.equal(recovered.res.status, 0, recovered.res.stderr);
  assert.deepEqual(recovered.converted, [], 'the finished export counts as fresh');
  assert.equal(report(box.root, 'female', 'idle').source, 'f_idle_neutral_02.max.fbx');
  assert.equal(report(box.root, 'male', 'idle').source, 'm_idle_neutral_02.max.fbx');
  assert.deepEqual(temps(box.root), [], 'no temporary export is left behind');
});

test('with several jobs, a failing clip leaves no temporary export behind', async (t) => {
  const box = await sandbox(t);
  const failed = build(box, ['--jobs', '4'], { FAKE_BLENDER_FAILS: 'f_idle_neutral_01.max.fbx' });
  assert.equal(failed.res.status, 1, failed.res.stdout);
  assert.match(failed.res.stderr, /female idle: Blender exited with 1 with no output/);
  assert.deepEqual(temps(box.root), [], 'the stopped conversions removed their temporary exports');
});

// ---------------------------------------------------------------- root travel

// The Biped pelvis's rest orientation in the converted rigs (glTF, Y up).
const PELVIS_REST = [0.5, 0.5, 0.5, 0.5];
const DEG = Math.PI / 180;
const qmul = (a, b) => [
  a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1],
  a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0],
  a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3],
  a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2],
];
const about = (axis, angle) => [...axis.map((v) => v * Math.sin(angle / 2)), Math.cos(angle / 2)];
/** The pelvis turned by `yaw` about +Y and tipped back by `tip` about +X, from its rest. */
const pelvisAt = (yaw, tip = 0) => qmul(qmul(about([0, 1, 0], yaw), about([1, 0, 0], tip)), PELVIS_REST);

test('headingOf reads the turn about +Y from the rest pose, positive to the left, whatever the tip', async () => {
  const { headingOf } = await import('./build-anims.mjs');
  assert.equal(headingOf(PELVIS_REST, PELVIS_REST) + 0, 0);
  for (const yaw of [90, -90, -5.9, -95.9, 179]) {
    for (const tip of [0, -0.4, 0.3]) {
      assert.ok(Math.abs(headingOf(pelvisAt(yaw * DEG, tip), PELVIS_REST) - yaw * DEG) < 1e-9, `${yaw}° tipped ${tip}`);
    }
  }
});

test('rootPoses gives the first and last pelvis pose, and no end for an in-place clip', async () => {
  const { rootPoses } = await import('./build-anims.mjs');
  const rest = { translation: [0, 0.9233, 0], rotation: PELVIS_REST };
  const pelvis = {
    translation: new Float32Array([0, 0.9194, 0, 0, 0.7, -0.2, 0, 0.6112, -0.4534]),
    rotation: new Float32Array([...PELVIS_REST, ...pelvisAt(-3 * DEG, -0.2), ...pelvisAt(-5.9 * DEG, -0.4)]),
  };
  const sat = rootPoses(pelvis, rest, 'xyz');
  assert.deepEqual(sat.start, { position: [0, 0.9194, 0], yaw: 0 });
  assert.deepEqual(sat.end, { position: [0, 0.6112, -0.4534], yaw: Math.round(-5.9 * DEG * 1e4) / 1e4 });
  assert.ok(!Object.is(sat.start.position[0], -0), 'no -0 in the file');
  assert.equal(rootPoses(pelvis, rest, 'none').end, null);
  assert.deepEqual(rootPoses(pelvis, rest, 'xy').end, sat.end);
  // no tracks: the rest pose
  assert.deepEqual(rootPoses({ translation: null, rotation: null }, rest, 'none'), {
    start: { position: [0, 0.9233, 0], yaw: 0 },
    end: null,
  });
});

// A raw sit-down export: Bip01 → Bip01 Pelvis (Biped rest orientation),
// the pelvis moving 0.45 m back and 0.31 m down while it turns 6° right.
async function fakeSitGlb(root) {
  const doc = new Document();
  const buffer = doc.createBuffer();
  const bip = doc.createNode('Bip01');
  const pelvis = doc.createNode('Bip01 Pelvis').setTranslation([0, 0.9233, 0]).setRotation(PELVIS_REST);
  pelvis.addChild(doc.createNode('Bip01 L Foot').setTranslation([0.1, -0.83, 0]));
  pelvis.addChild(doc.createNode('Bip01 Head').setTranslation([0, 0.6, 0]));
  bip.addChild(pelvis);
  doc.createScene().addChild(bip);
  const times = doc.createAccessor().setType('SCALAR').setArray(new Float32Array([0, 1, 2])).setBuffer(buffer);
  const anim = doc.createAnimation('clip');
  const track = (path, type, values) => {
    const output = doc.createAccessor().setType(type).setArray(new Float32Array(values)).setBuffer(buffer);
    const sampler = doc.createAnimationSampler().setInput(times).setOutput(output).setInterpolation('LINEAR');
    anim.addSampler(sampler).addChannel(doc.createAnimationChannel().setTargetNode(pelvis).setTargetPath(path).setSampler(sampler));
  };
  track('translation', 'VEC3', [0, 0.9194, 0, 0, 0.75, -0.2, 0, 0.6112, -0.4534]);
  track('rotation', 'VEC4', [...PELVIS_REST, ...pelvisAt(-3 * DEG, -0.2), ...pelvisAt(-5.9 * DEG, -0.4)]);
  const path = join(root, 'fake-sit.glb');
  writeFileSync(path, await new NodeIO().writeBinary(doc));
  return path;
}

test('the packed clips carry where the pelvis starts and ends, in their extras and in index.json', async (t) => {
  const box = await sandbox(t);
  const put = (path) => {
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, '');
  };
  for (const prefix of ['f', 'm']) put(join(box.root, 'cache', 'Animations', 'xyz', `${prefix}_sit_down_chair_01.max.fbx`));
  // the idle plays once here: the fake sit export is no loop
  const sitClips = [{ source: 'sit_down_chair_01', name: 'sit_down_chair', category: 'sit', loop: false }, { ...CLIPS[0], loop: false }];
  writeClips(box.root, sitClips);
  const built = build(box, [], { FAKE_GLB: await fakeSitGlb(box.root) });
  assert.equal(built.res.status, 0, built.res.stderr);

  const yaw = Math.round(-5.9 * DEG * 1e4) / 1e4;
  const sitStart = { position: [0, 0.9194, 0], yaw: 0 };
  const sitEnd = { position: [0, 0.6112, -0.4534], yaw };
  const { MeshoptDecoder } = await import('meshoptimizer');
  const { ALL_EXTENSIONS } = await import('@gltf-transform/extensions');
  await MeshoptDecoder.ready;
  const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder });
  for (const skeleton of ['female', 'male']) {
    const doc = await io.read(join(box.root, 'out', 'animations', `rocketbox-anims-${skeleton}.glb`));
    const extras = Object.fromEntries(doc.getRoot().listAnimations().map((a) => [a.getName(), a.getExtras()]));
    assert.deepEqual(extras.sit_down_chair, {
      category: 'sit',
      loop: false,
      rootMotion: 'xyz',
      speed: null,
      source: `${skeleton[0]}_sit_down_chair_01`,
      start: sitStart,
      end: sitEnd,
    });
    // in place: the same pose at the start, and no end
    assert.deepEqual(extras.idle.start, sitStart);
    assert.equal(extras.idle.end, null);
  }
  const index = JSON.parse(readFileSync(join(box.root, 'out', 'animations', 'index.json'), 'utf8'));
  const sit = index.clips.find((c) => c.name === 'sit_down_chair');
  assert.deepEqual(sit.root, { female: { start: sitStart, end: sitEnd }, male: { start: sitStart, end: sitEnd } });
});
