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
