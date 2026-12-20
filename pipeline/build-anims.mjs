#!/usr/bin/env node
// Build the shared animation clips: convert each shortlisted Rocketbox
// animation FBX with Blender (pipeline/convert-anim.py), then pack all the
// clips of one skeleton into one GLB.
//
//   node pipeline/build-anims.mjs [--jobs 4] [--force] [--only walk] [--pack-only]
//
// --pack-only skips Blender and packs the raw exports already in
// out/animations/raw (after a change to the packing only). A raw export
// counts as fresh only when its .json names the source clips.json asks for,
// and Blender writes to <clip>.new.glb/.new.json, renamed into place only
// on success (as in build.mjs): a changed source or a conversion cut short
// is converted again, never packed as it stands.
//
// Needs the FBX files (node pipeline/download-anims.mjs) and the two reference
// avatars' FBX (Female_Adult_01, Male_Adult_01; node pipeline/download.mjs
// --only <name>). Blender is found as in build.mjs (pipeline/blender.mjs): $BLENDER, else the
// usual install paths.
//
// Output:
//   out/animations/raw/<skeleton>/<clip>.glb|json   Blender's export and facts
//   out/animations/rocketbox-anims-female.glb       every female clip, no mesh
//   out/animations/rocketbox-anims-male.glb         every male clip
//   out/animations/index.json                       clip list, sizes, speeds, licence
//
// What the packing does to each clip:
//   - keeps a rotation track for every body bone (sampled, one key per frame
//     at 30 fps, as Blender baked it);
//   - keeps a translation track on `Bip01 Pelvis` only (the travel; every
//     other bone keeps the avatar's own length) and drops every scale track;
//   - drops a face bone's rotation unless it moves (more than 0.5 degrees from
//     its first key), so the avatar's own face rest pose stays;
//   - writes EXT_meshopt_compression with its filters: rotations as 16-bit
//     quaternions, the pelvis translation with a 12-bit exponential filter;
//     key times stay float;
//   - closes each looping clip's seam: Rocketbox's loops end up to 1.4 degrees
//     away from their first frame, so the correction is spread over the last
//     4 frames (pipeline/loop-seam.mjs). The seam before and after is in
//     index.json (`loopSeamDeg`).
// Clip metadata (category, loop, root motion, speed, and where the pelvis
// starts and ends: `start`, `end`, see rootPoses) is in each animation's
// extras, which GLTFLoader copies to `clip.userData`, and in the scene's
// extras (`rocketbox`), next to the reference rig's rest pelvis height.

import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { basename, dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';
import { Document, NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS, EXTMeshoptCompression } from '@gltf-transform/extensions';
import { MeshoptDecoder, MeshoptEncoder } from 'meshoptimizer';
import { findBlender, probeBlender } from './blender.mjs';
import { COPYRIGHT, LICENSE } from './copyright.mjs';
import { animationFiles } from './download-anims.mjs';
import { closeRotationLoop, closeVectorLoop, rotationSeamDeg, vectorSeam } from './loop-seam.mjs';
import { checkId, flagValue, inside, isMain, jobCount, parseCommandLine } from './paths.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const OUT = join(ROOT, 'out', 'animations');
const SCRIPT = join(ROOT, 'pipeline', 'convert-anim.py');
const args = isMain(import.meta.url) ? parseCommandLine(parseArgs) : null;
let clipsJson;
// Read on first use, so `--help` and a bad argument read nothing.
const shortlist = () => (clipsJson ??= JSON.parse(readFileSync(join(ROOT, 'pipeline', 'clips.json'), 'utf8')));

/** The avatar whose rig each skeleton's clips are transferred onto. */
export const REFERENCE_RIGS = {
  female: 'Adults/Female_Adult_01',
  male: 'Adults/Male_Adult_01',
};
const FACE_MOVES_DEG = 0.5;
const PELVIS = 'Bip01 Pelvis';
const HEAD = 'Bip01 Head';
/** The most a packed loop may still be off at its seam, in degrees. */
const MAX_PACKED_SEAM_DEG = 0.05;

const USAGE = `Usage: node pipeline/build-anims.mjs [options]

Convert the shortlisted clips with Blender and pack them into out/animations/.
--only <clip>  Convert this clip only (refreshes its raw export, packs nothing).
--jobs <n>     Blender processes, 1-4 (default: 4).
--force        Convert again even when a raw export is up to date.
--pack-only    Don't run Blender: pack the raw exports already in out/animations/raw/.
--help, -h     Show this message without reading or writing.`;

function parseArgs(argv) {
  const args = { jobs: 4, force: false, only: null, packOnly: false, help: false };
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === '--help' || argv[i] === '-h') args.help = true;
    else if (argv[i] === '--jobs') args.jobs = Math.min(4, jobCount(argv[++i]));
    else if (argv[i] === '--force') args.force = true;
    else if (argv[i] === '--only') args.only = flagValue('--only', argv[++i]);
    else if (argv[i] === '--pack-only') args.packOnly = true;
    else throw new Error(`unknown argument ${argv[i]}`);
  }
  return args;
}

function rigFbx(skeleton) {
  const rel = REFERENCE_RIGS[skeleton];
  const name = rel.split('/').pop();
  const path = join(ROOT, 'cache', rel, 'Export', `${name}.fbx`);
  if (!existsSync(path)) throw new Error(`missing ${path}: node pipeline/download.mjs --only ${name}`);
  return path;
}

/** Blender processes still running, so a failure can stop the others. */
const children = new Set();

function killChildren() {
  for (const child of children) child.kill('SIGTERM');
}

function run(cmd, args, label) {
  return new Promise((ok, fail) => {
    const child = spawn(cmd, args, { stdio: ['ignore', 'pipe', 'pipe'] });
    children.add(child);
    let log = '';
    child.stdout.on('data', (d) => (log += d));
    child.stderr.on('data', (d) => (log += d));
    child.on('error', (err) => {
      children.delete(child);
      fail(new Error(`${label}: could not start Blender: ${err.message}`));
    });
    child.on('close', (code, signal) => {
      children.delete(child);
      // Blender exits 0 after a Python error: the traceback is the tell.
      // A signal (killed mid-write) leaves no log at all, so the clip and
      // how Blender ended are named either way.
      const tail = log.trim() ? `:\n${log.slice(-3000)}` : ' with no output';
      if (code !== 0) fail(new Error(`${label}: Blender exited with ${signal ?? code}${tail}`));
      else if (/Traceback \(most recent call last\)/.test(log)) fail(new Error(`${label}: Blender reported an error${tail}`));
      else ok(log);
    });
  });
}

/**
 * Runs `fn` over `items`, `limit` at a time; after the first failure no new
 * item starts, `onFailure` runs (to stop the work still running), and the
 * workers still running are waited for, so their cleanup happens before the
 * first failure is thrown.
 */
async function mapLimit(items, limit, fn, onFailure) {
  let next = 0;
  let firstError = null;
  const workers = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (!firstError && next < items.length) {
      const i = next++;
      try {
        await fn(items[i], i);
      } catch (err) {
        if (!firstError) {
          firstError = err;
          onFailure?.();
        }
        throw err;
      }
    }
  });
  await Promise.allSettled(workers);
  if (firstError) throw firstError;
}

const newer = (a, b) => statSync(a).mtimeMs >= statSync(b).mtimeMs;

/** out/animations/raw/<skeleton>/<clip>, without the extension; the clip name is checked first. */
function rawBase(file) {
  return inside(OUT, 'raw', checkId(file.skeleton, 'skeleton'), checkId(file.clip.name, 'clip name'));
}

/** The FBX file name a clip's report must name: convert-anim.py writes it as `source`. */
const expectedSource = (file) => basename(file.local);

/** The `source` a raw export's .json names, or null when it cannot be read. */
function reportSource(json) {
  try {
    return JSON.parse(readFileSync(json, 'utf8')).source ?? null;
  } catch {
    return null;
  }
}

/**
 * A run killed between the two renames of a finished conversion leaves
 * <clip>.new.json alone beside the new <clip>.glb: the report follows it,
 * so the pair is one conversion again (as in build.mjs). Any other
 * temporary export is unfinished and is removed before converting.
 */
function finishInterruptedExport(base) {
  const newJson = `${base}.new.json`;
  if (existsSync(newJson) && !existsSync(`${base}.new.glb`) && existsSync(`${base}.glb`)) {
    renameSync(newJson, `${base}.json`);
  }
}

function discardTemps(base) {
  // The .new.json first: a kill between the two then leaves a lone .new.glb,
  // never a lone .new.json for finishInterruptedExport to move beside the
  // old .glb.
  for (const f of [`${base}.new.json`, `${base}.new.glb`]) rmSync(f, { force: true });
}

async function convertAll(files, args) {
  const blender = findBlender();
  await probeBlender(blender);
  let done = 0;
  try {
    // On the first failure the other Blenders are stopped and waited for
    // (mapLimit), so each removes its own temporary export before exiting.
    await mapLimit(files, args.jobs, async (file) => {
      const base = rawBase(file);
      const glb = `${base}.glb`;
      const json = `${base}.json`;
      const label = `${file.skeleton} ${file.clip.name}`;
      if (!existsSync(file.local)) throw new Error(`missing ${file.local}: node pipeline/download-anims.mjs`);
      const rig = rigFbx(file.skeleton);
      finishInterruptedExport(base);
      // The export is named after the clip, not its source, and a changed
      // source was usually downloaded long ago: timestamps alone would call
      // the old motion fresh, so the report must name the asked-for source.
      const fresh =
        !args.force &&
        existsSync(glb) &&
        existsSync(json) &&
        reportSource(json) === expectedSource(file) &&
        newer(glb, file.local) &&
        newer(glb, SCRIPT) &&
        newer(glb, rig);
      if (!fresh) {
        mkdirSync(dirname(glb), { recursive: true });
        discardTemps(base);
        const newGlb = `${base}.new.glb`;
        const newJson = `${base}.new.json`;
        const t0 = Date.now();
        try {
          await run(blender, ['-b', '--factory-startup', '-P', SCRIPT, '--', '--input', file.local,
            '--rig', rig, '--name', file.clip.name, '--output', newGlb, '--report', newJson], label);
          if (!existsSync(newGlb) || !existsSync(newJson)) {
            throw new Error(`${label}: Blender exited without writing ${!existsSync(newGlb) ? newGlb : newJson}`);
          }
          const source = reportSource(newJson);
          if (source !== expectedSource(file)) {
            throw new Error(`${label}: Blender's report names ${JSON.stringify(source)}, expected ${expectedSource(file)}`);
          }
        } catch (err) {
          // A cut-short export never replaces the earlier pair, and no
          // temporary file is left for a later run to mistake for one.
          discardTemps(base);
          throw err;
        }
        // The .glb first: a run killed between the two renames leaves
        // <clip>.new.json alone, which finishInterruptedExport moves into
        // place on the next run.
        try {
          renameSync(newGlb, glb);
        } catch (err) {
          discardTemps(base);
          throw err;
        }
        renameSync(newJson, json);
        console.log(`  ${label}: ${((Date.now() - t0) / 1000).toFixed(1)} s`);
      }
      done++;
    }, killChildren);
  } catch (err) {
    killChildren();
    throw err;
  }
  return done;
}

// --------------------------------------------------------------------------- packing

const angleBetween = (a, b) => {
  const dot = Math.abs(a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3]);
  return (2 * Math.acos(Math.min(1, dot)) * 180) / Math.PI;
};

/** Largest rotation (degrees) of a quaternion track away from its first key. */
function rotationRange(values) {
  const first = Array.from(values.slice(0, 4));
  let worst = 0;
  for (let i = 4; i < values.length; i += 4) {
    worst = Math.max(worst, angleBetween(first, Array.from(values.slice(i, i + 4))));
  }
  return worst;
}

/** Names of the bones below `Bip01 Head` (the face) in a raw clip's node tree. */
function faceBones(doc) {
  const head = doc.getRoot().listNodes().find((n) => n.getName() === HEAD);
  const out = new Set();
  const walk = (n) => {
    for (const c of n.listChildren()) {
      out.add(c.getName());
      walk(c);
    }
  };
  if (head) walk(head);
  return out;
}

/** Copies the reference rig's node tree (names, rest TRS) into `doc`; returns nodes by name. */
function copyRig(source, doc) {
  const byName = new Map();
  const copy = (node) => {
    const n = doc
      .createNode(node.getName())
      .setTranslation(node.getTranslation())
      .setRotation(node.getRotation())
      .setScale(node.getScale());
    byName.set(node.getName(), n);
    for (const child of node.listChildren()) n.addChild(copy(child));
    return n;
  };
  const scene = doc.createScene('rig');
  for (const root of source.getRoot().listScenes()[0].listChildren()) scene.addChild(copy(root));
  doc.getRoot().setDefaultScene(scene);
  return { scene, byName };
}

const quatMultiply = (a, b) => [
  a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1],
  a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0],
  a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3],
  a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2],
];
const quatConjugate = (q) => [-q[0], -q[1], -q[2], q[3]];
const quatRotate = (q, v) => quatMultiply(quatMultiply(q, [...v, 0]), quatConjugate(q)).slice(0, 3);

/**
 * The heading of a pelvis rotation, in radians, positive to the left (a
 * turn about +Y), measured from the rig's rest pose, which faces +Z. It is
 * the turn of the pelvis's left-right axis about the vertical: that axis
 * stays level while the pelvis tips back to sit, so sitting adds no heading.
 */
export function headingOf(rotation, restRotation) {
  const side = quatRotate(quatConjugate(Array.from(restRotation)), [1, 0, 0]);
  const [x, , z] = quatRotate(Array.from(rotation), side);
  return Math.atan2(-z, x);
}

/**
 * Where a clip has the pelvis at its first and its last frame, in the clip's
 * own space (the avatar's root, feet on y = 0, facing +Z): `{ start, end }`,
 * each `{ position: [x, y, z], yaw }` with the yaw from `headingOf`. `end`
 * is null for an in-place clip (`rootMotion` 'none'). A missing track keeps
 * the rest value. `pelvis` holds the packed keys (`translation`, 3 values a
 * key; `rotation`, 4), `rest` the rig's rest pelvis.
 */
export function rootPoses(pelvis, rest, rootMotion) {
  const key = (values, size, last, fallback) => {
    if (!values?.length) return Array.from(fallback);
    const i = last ? values.length / size - 1 : 0;
    return Array.from(values.slice(i * size, (i + 1) * size));
  };
  // 0.1 mm and 0.006 degrees; never -0
  const fix = (v) => Math.round(v * 1e4) / 1e4 + 0;
  const pose = (last) => ({
    position: key(pelvis.translation, 3, last, rest.translation).map(fix),
    yaw: fix(headingOf(key(pelvis.rotation, 4, last, rest.rotation), rest.rotation)),
  });
  return { start: pose(false), end: rootMotion === 'xy' || rootMotion === 'xyz' ? pose(true) : null };
}

/**
 * Adds one raw clip to `doc` as a filtered animation; returns what was kept.
 * The animation's extras get the pelvis's start and end (`rootPoses`).
 */
function addClip(doc, buffer, nodes, raw, meta) {
  const [anim] = raw.getRoot().listAnimations();
  if (!anim) throw new Error(`${meta.name}: no animation in the raw export`);
  const face = faceBones(raw);
  const out = doc.createAnimation(meta.name).setExtras(meta.extras);
  let input = null;
  const kept = { rotation: 0, translation: 0, faceKept: [], faceDropped: 0, keys: 0, seamDeg: 0, seamMm: 0, root: null };
  // the pelvis keys as packed (loop seams closed), for the root travel
  const pelvis = { translation: null, rotation: null };
  const loop = meta.extras.loop === true;
  // a travelling loop closes its height only: the travel is the point of it
  const closing = meta.extras.rootMotion === 'xy' ? [1] : [0, 1, 2];
  for (const channel of anim.listChannels()) {
    const name = channel.getTargetNode()?.getName();
    const path = channel.getTargetPath();
    const target = name && nodes.get(name);
    if (!target) continue;
    const sampler = channel.getSampler();
    let values = sampler.getOutput().getArray();
    if (path === 'scale') continue;
    if (path === 'translation' && name !== PELVIS) continue;
    if (path === 'rotation' && face.has(name)) {
      if (rotationRange(values) <= FACE_MOVES_DEG) {
        kept.faceDropped++;
        continue;
      }
      kept.faceKept.push(name);
    }
    if (path !== 'rotation' && path !== 'translation') continue;
    // the face decision above reads the source keys; the seam is closed after it
    if (loop && path === 'rotation') {
      kept.seamDeg = Math.max(kept.seamDeg, rotationSeamDeg(values));
      values = closeRotationLoop(values);
    } else if (loop) {
      kept.seamMm = Math.max(kept.seamMm, vectorSeam(values, closing) * 1000);
      values = closeVectorLoop(values, closing);
    }
    if (!input) {
      const times = sampler.getInput().getArray();
      input = doc.createAccessor().setType('SCALAR').setArray(new Float32Array(times)).setBuffer(buffer);
      kept.keys = times.length;
    }
    const output = doc
      .createAccessor()
      .setType(path === 'rotation' ? 'VEC4' : 'VEC3')
      .setArray(new Float32Array(values))
      .setBuffer(buffer);
    const s = doc.createAnimationSampler().setInput(input).setOutput(output).setInterpolation('LINEAR');
    out.addSampler(s).addChannel(doc.createAnimationChannel().setTargetNode(target).setTargetPath(path).setSampler(s));
    kept[path]++;
    if (name === PELVIS) pelvis[path] = values;
  }
  const rest = nodes.get(PELVIS);
  if (rest) {
    kept.root = rootPoses(pelvis, { translation: rest.getTranslation(), rotation: rest.getRotation() }, meta.extras.rootMotion);
    out.setExtras({ ...meta.extras, ...kept.root });
  }
  return kept;
}

export function emptyDoc(rawFirst) {
  const doc = new Document();
  doc.getRoot().getAsset().copyright = COPYRIGHT;
  const buffer = doc.createBuffer();
  const { scene, byName } = copyRig(rawFirst, doc);
  return { doc, buffer, scene, nodes: byName };
}

async function writeCompressed(io, doc, path) {
  doc
    .createExtension(EXTMeshoptCompression)
    .setRequired(true)
    .setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.FILTER });
  const bytes = await io.writeBinary(doc);
  if (path) writeFileSync(path, bytes);
  return bytes;
}

/** Pelvis to left ankle in the rig's rest pose: what the runtime compares bodies by. */
function legLength(doc) {
  const at = (name) => doc.getRoot().listNodes().find((n) => n.getName() === name).getWorldTranslation();
  const [a, b] = [at(PELVIS), at('Bip01 L Foot')];
  return round(Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]), 4);
}

const round = (v, d = 3) => Math.round(v * 10 ** d) / 10 ** d;

/** Ground-plane speed of a clip whose root travels (m/s), from its first and last frame. */
function speedOf(report, rootMotion) {
  if (rootMotion === 'none' || report.duration <= 0) return null;
  return round(report.travel / report.duration, 3);
}

/** Dequantised values of an accessor (meshopt's 16-bit quaternions are normalised integers). */
function floatsOf(accessor) {
  const a = accessor.getArray();
  if (!accessor.getNormalized() || a instanceof Float32Array) return a;
  const max = a instanceof Int16Array ? 32767 : a instanceof Int8Array ? 127 : a instanceof Uint16Array ? 65535 : 255;
  return Float32Array.from(a, (v) => Math.max(v / max, -1));
}

/** Each animation's largest rotation seam (degrees, last key against the first), by name. */
function loopSeamsOf(doc) {
  const out = new Map();
  for (const anim of doc.getRoot().listAnimations()) {
    let worst = 0;
    for (const channel of anim.listChannels()) {
      if (channel.getTargetPath() !== 'rotation') continue;
      worst = Math.max(worst, rotationSeamDeg(floatsOf(channel.getSampler().getOutput())));
    }
    out.set(anim.getName(), worst);
  }
  return out;
}

async function pack(io, skeleton, entries) {
  const raws = [];
  for (const e of entries) {
    const base = rawBase(e);
    raws.push({
      ...e,
      raw: await io.read(`${base}.glb`),
      report: JSON.parse(readFileSync(`${base}.json`, 'utf8')),
    });
  }
  const restPelvisHeight = raws[0].report.restPelvisHeight;
  const meta = (r) => {
    const rootMotion = r.variant === 'static' ? 'none' : r.variant;
    return {
      name: r.clip.name,
      extras: {
        category: r.clip.category,
        loop: r.clip.loop,
        rootMotion,
        speed: rootMotion === 'xy' ? speedOf(r.report, rootMotion) : null,
        source: r.report.source.replace(/\.max\.fbx$/, ''),
      },
    };
  };

  // Each clip alone, to measure what it adds to the file.
  const bare = emptyDoc(raws[0].raw);
  const bareBytes = (await writeCompressed(io, bare.doc)).byteLength;
  const clips = [];
  for (const r of raws) {
    const one = emptyDoc(r.raw);
    const m = meta(r);
    const kept = addClip(one.doc, one.buffer, one.nodes, r.raw, m);
    const bytes = (await writeCompressed(io, one.doc)).byteLength - bareBytes;
    clips.push({ ...m.extras, name: m.name, duration: r.report.duration, frames: r.report.frames, kept, bytes, report: r.report });
  }

  const all = emptyDoc(raws[0].raw);
  for (const r of raws) addClip(all.doc, all.buffer, all.nodes, r.raw, meta(r));
  all.scene.setExtras({
    rocketbox: {
      skeleton,
      rig: REFERENCE_RIGS[skeleton].split('/').pop(),
      restPelvisHeight,
      legLength: legLength(raws[0].raw),
      fps: shortlist().fps,
    },
  });
  const file = `rocketbox-anims-${skeleton}.glb`;
  const bytes = await writeCompressed(io, all.doc, join(OUT, file));
  // read the file back: the seam left after the 16-bit quaternions
  const packedSeams = loopSeamsOf(await io.readBinary(bytes));
  for (const c of clips) {
    if (!c.loop) continue;
    c.packedSeamDeg = packedSeams.get(c.name);
    if (!(c.packedSeamDeg <= MAX_PACKED_SEAM_DEG)) {
      throw new Error(`${skeleton} ${c.name}: the loop is still ${c.packedSeamDeg}° off at its seam`);
    }
  }
  return { file, bytes: bytes.byteLength, gzipBytes: gzipSync(bytes).byteLength, restPelvisHeight, legLength: legLength(raws[0].raw), clips };
}

async function main() {
  if (args.help) {
    console.log(USAGE);
    return;
  }
  const clips = shortlist().clips.filter((c) => !args.only || c.name === args.only);
  if (!clips.length) throw new Error('no clip matches --only');
  const files = animationFiles(clips);
  mkdirSync(OUT, { recursive: true });

  const t0 = Date.now();
  if (args.packOnly) {
    for (const f of files) finishInterruptedExport(rawBase(f));
    const missing = files.filter((f) => !existsSync(`${rawBase(f)}.glb`) || !existsSync(`${rawBase(f)}.json`));
    if (missing.length) throw new Error(`--pack-only: no raw export for ${missing.map((f) => `${f.skeleton} ${f.clip.name}`).join(', ')}`);
    // Packing as they are must not pack the old motion under a clip whose
    // source changed in clips.json since the export was converted.
    const wrong = files.filter((f) => reportSource(`${rawBase(f)}.json`) !== expectedSource(f));
    if (wrong.length) {
      const named = wrong.map(
        (f) => `${f.skeleton} ${f.clip.name} (report names ${JSON.stringify(reportSource(`${rawBase(f)}.json`))}, clips.json asks for ${expectedSource(f)})`,
      );
      throw new Error(`--pack-only: raw export is from another source: ${named.join(', ')}; rerun without --pack-only to convert it again`);
    }
    console.log('--pack-only: packing the raw exports as they are');
  } else {
    console.log(`converting ${files.length} clips with up to ${args.jobs} Blender processes`);
    await convertAll(files, args);
    console.log(`converted in ${((Date.now() - t0) / 1000).toFixed(0)} s`);
  }
  if (args.only) return; // a partial build only refreshes the raw clips

  await Promise.all([MeshoptEncoder.ready, MeshoptDecoder.ready]);
  const io = new NodeIO()
    .registerExtensions(ALL_EXTENSIONS)
    .registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder });

  const sets = {};
  for (const skeleton of Object.keys(REFERENCE_RIGS)) {
    sets[skeleton] = await pack(io, skeleton, files.filter((f) => f.skeleton === skeleton));
    const s = sets[skeleton];
    console.log(`${s.file}: ${s.clips.length} clips, ${(s.bytes / 1e6).toFixed(2)} MB (${(s.gzipBytes / 1e6).toFixed(2)} MB gzipped)`);
  }

  const sourceBytes = files.reduce((n, f) => n + f.size, 0);
  const index = {
    note: 'Rocketbox animation clips converted for the rocketbox-threejs avatars; see docs/phase3.md',
    copyright: COPYRIGHT,
    license: LICENSE,
    fps: shortlist().fps,
    sourceBytes,
    skeletons: Object.fromEntries(
      Object.entries(sets).map(([k, s]) => [
        k,
        { file: s.file, bytes: s.bytes, gzipBytes: s.gzipBytes, rig: REFERENCE_RIGS[k].split('/').pop(), restPelvisHeight: s.restPelvisHeight, legLength: s.legLength },
      ]),
    ),
    clips: clips.map((c) => {
      const per = (k) => sets[k].clips.find((x) => x.name === c.name);
      const f = per('female');
      const m = per('male');
      return {
        name: c.name,
        category: c.category,
        loop: c.loop,
        source: { female: f.source, male: m.source },
        rootMotion: { female: f.rootMotion, male: m.rootMotion },
        duration: { female: f.duration, male: m.duration },
        speed: f.speed !== null || m.speed !== null ? { female: f.speed, male: m.speed } : null,
        bytes: { female: f.bytes, male: m.bytes },
        tracks: {
          female: { rotation: f.kept.rotation, translation: f.kept.translation, face: f.kept.faceKept.length },
          male: { rotation: m.kept.rotation, translation: m.kept.translation, face: m.kept.faceKept.length },
        },
        ...(c.loop
          ? {
              // degrees, the largest over the bones: in the source, and in the packed file
              loopSeamDeg: {
                female: { source: round(f.kept.seamDeg, 3), packed: round(f.packedSeamDeg, 3) },
                male: { source: round(m.kept.seamDeg, 3), packed: round(m.packedSeamDeg, 3) },
              },
              // the pelvis position's seam in mm (its height only for a walk)
              loopSeamMm: { female: round(f.kept.seamMm, 2), male: round(m.kept.seamMm, 2) },
            }
          : {}),
        // the pelvis at the first and last frame as packed: position and heading (radians, + to the left)
        root: { female: f.kept.root, male: m.kept.root },
        pelvis: {
          female: { start: f.report.pelvisStart, end: f.report.pelvisEnd, min: f.report.pelvisMinHeight, max: f.report.pelvisMaxHeight },
          male: { start: m.report.pelvisStart, end: m.report.pelvisEnd, min: m.report.pelvisMinHeight, max: m.report.pelvisMaxHeight },
        },
      };
    }),
  };
  writeFileSync(join(OUT, 'index.json'), `${JSON.stringify(index, null, 2)}\n`);
  console.log(`wrote ${join(OUT, 'index.json')}`);
}

if (args) {
  main().catch((err) => {
    console.error(err);
    process.exit(1);
  });
}
