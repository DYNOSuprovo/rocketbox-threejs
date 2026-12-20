#!/usr/bin/env node
// Builds demo/fixture/: a tiny avatar set that stands in for out/ where the
// converted avatars are not there (CI), so the built demo can be opened in a
// browser (demo/smoke-test.mjs).
//
//   node demo/make-fixture.mjs [--from <dir>] [--to <dir>]
//
// Reads a real build (`--from`, by default out/: `npm run build`, then
// `node pipeline/build-anims.mjs`) and writes `--to` (by default demo/fixture/)
// in the layout of out/ and of a release:
//
//   <Name>.<level>.glb   two avatars (one on each clip skeleton) at two levels,
//                        from the build's `low` files: the mesh simplified to
//                        a few hundred triangles, 64 px or 32 px textures, 20
//                        face shapes; skeleton, skin, materials, extensions
//                        and the copyright notice as in the real files
//   thumbs/<Name>.webp   the build's thumbnails, as they are
//   animations/          rocketbox-anims-female.glb and -male.glb with three
//                        clips at 5 keys a second, and their index.json
//   report.json          what the build writes, for these files (the gallery
//                        and the viewer's figures read it)
//   index.json           what pipeline/package.mjs writes into each release
//                        zip, for these files
//
// The files are the Rocketbox avatars, reduced: MIT, see LICENSE-ROCKETBOX.md.
// Everything but README.md is replaced. The same input gives the same bytes.

import { createHash } from 'node:crypto';
import { copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { gzipSync } from 'node:zlib';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');

/** One avatar on each of the two skeletons the clips were made on. */
export const AVATARS = ['Female_Adult_01', 'Male_Adult_01'];

/** The fixture's levels: the names of two real ones, far smaller. */
export const LEVELS = {
  mid: { texture: 64, simplify: { ratio: 0.05, error: 0.1 } },
  low: { texture: 32, simplify: { ratio: 0.02, error: 1 } },
};
/** The build's level each fixture file is made from. */
const SOURCE_LEVEL = 'low';

/** A clip of each kind: a loop in place, a loop that travels, one played once. */
export const CLIPS = ['idle', 'walk', 'wave'];
/** Every sixth key of the 30 a second, and the last one. */
export const KEY_STEP = 6;

const ARKIT_KEPT = ['AK_09_EyeBlinkLeft', 'AK_10_EyeBlinkRight', 'AK_25_JawOpen', 'AK_44_MouthSmileLeft', 'AK_45_MouthSmileRight'];
/** The face shapes kept: the 15 visemes (the demo's Talk button) and five ARKit ones. */
export const keepsShape = (name) => name.startsWith('AA_VI_') || ARKIT_KEPT.includes(name);

const sha256 = (buf) => createHash('sha256').update(buf).digest('hex');
const gzipBytes = (buf) => gzipSync(buf, { level: 9 }).byteLength;

/**
 * Every `step`-th key of a track and its last one, so the clip keeps its
 * length and a loop still ends where it starts. `size` is the number of
 * values per key (4 for a rotation). Returns new arrays.
 */
export function decimateKeys(times, values, size, step) {
  if (!Number.isInteger(step) || step < 1) throw new RangeError(`step must be a whole number from 1, got ${step}`);
  if (values.length !== times.length * size) {
    throw new RangeError(`${values.length} values for ${times.length} keys of ${size}`);
  }
  const keep = [];
  for (let i = 0; i < times.length; i += step) keep.push(i);
  if (times.length && keep.at(-1) !== times.length - 1) keep.push(times.length - 1);
  const t = new Float32Array(keep.length);
  const v = new Float32Array(keep.length * size);
  keep.forEach((from, to) => {
    t[to] = times[from];
    for (let k = 0; k < size; k++) v[to * size + k] = values[from * size + k];
  });
  return { times: t, values: v };
}

/** Float values of an accessor's array (meshopt stores rotations as normalised 16-bit integers). */
export function floats(array, normalized) {
  if (array instanceof Float32Array || !normalized) return Float32Array.from(array);
  const max = array instanceof Int16Array ? 32767 : array instanceof Int8Array ? 127 : array instanceof Uint16Array ? 65535 : 255;
  return Float32Array.from(array, (v) => Math.max(v / max, -1));
}

/** The release manifest (pipeline/package.mjs, the copy inside each zip) for the fixture's files. */
export function manifest({ version, report, files, thumbnails, animations }) {
  const prefix = 'rocketbox-threejs';
  const levels = Object.keys(report.lods);
  return {
    name: prefix,
    version,
    upstream: { repository: report.upstream.repository, commit: report.upstream.commit },
    copyright: report.copyright,
    license: 'MIT (see LICENSE-ROCKETBOX.md)',
    textureFormat: report.textureFormat,
    extensions: [...new Set(report.avatars.flatMap((a) => Object.values(a.lods).flatMap((l) => l.extensions)))].sort(),
    levels: Object.fromEntries(levels.map((lod) => [lod, { ...report.lods[lod], morphs: report.morphs, archive: `${prefix}-${lod}.zip` }])),
    animations: {
      archive: `${prefix}-animations.zip`,
      fps: animations.index.fps,
      sourceBytes: animations.index.sourceBytes,
      clips: animations.index.clips.map((c) => c.name),
      files: animations.files,
    },
    avatars: report.avatars.map((a) => ({
      id: a.name,
      category: a.category,
      gender: a.gender,
      age: a.age,
      profession: a.profession,
      bones: a.raw.bones,
      thumbnail: thumbnails[a.name] ?? null,
      levels: Object.fromEntries(levels.map((lod) => {
        const s = a.lods[lod];
        return [lod, {
          file: s.file,
          bytes: s.bytes,
          gzipBytes: s.gzipBytes,
          sha256: files[s.file],
          triangles: s.triangles,
          vertices: s.vertices,
          morphTargets: s.morphTargets,
          textures: s.textures.length,
        }];
      })),
    })),
  };
}

const USAGE = `Usage: node demo/make-fixture.mjs [options]

Build a small demo fixture from converted assets.
--from <dir>  Source build output folder (default: out).
--to <dir>    Destination fixture folder (default: demo/fixture).
--help, -h    Show this message without reading or writing.`;

export function parseArgs(argv) {
  const args = { from: join(ROOT, 'out'), to: join(ROOT, 'demo', 'fixture'), help: false };
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === '--help' || argv[i] === '-h') args.help = true;
    else if (argv[i] === '--from') {
      if (i + 1 >= argv.length || argv[i + 1].startsWith('-')) {
        throw new Error('--from requires a value (see --help)');
      }
      args.from = resolve(argv[++i]);
    } else if (argv[i] === '--to') {
      if (i + 1 >= argv.length || argv[i + 1].startsWith('-')) {
        throw new Error('--to requires a value (see --help)');
      }
      args.to = resolve(argv[++i]);
    } else throw new Error(`unknown argument ${argv[i]} (see --help)`);
  }
  return args;
}

// --------------------------------------------------------------------------- avatars

// Keeps only the wanted face shapes, with the mesh's weights and targetNames in step.
function keepShapes() {
  return (doc) => {
    for (const mesh of doc.getRoot().listMeshes()) {
      const prims = mesh.listPrimitives();
      const count = prims[0]?.listTargets().length ?? 0;
      if (!count) continue;
      const names = mesh.getExtras()?.targetNames;
      if (!Array.isArray(names) || names.length !== count) throw new Error(`mesh ${mesh.getName()}: ${count} targets but no matching targetNames`);
      const kept = names.map((name, i) => (keepsShape(name) ? i : -1)).filter((i) => i >= 0);
      if (!kept.length) throw new Error(`mesh ${mesh.getName()}: none of its face shapes is kept`);
      for (const prim of prims) prim.listTargets().forEach((t, i) => { if (!kept.includes(i)) prim.removeTarget(t); });
      const pick = (weights) => (weights.length === count ? kept.map((i) => weights[i]) : []);
      mesh.setWeights(pick(mesh.getWeights()));
      for (const node of doc.getRoot().listNodes()) {
        if (node.getMesh() === mesh && node.getWeights().length) node.setWeights(pick(node.getWeights()));
      }
      mesh.setExtras({ ...mesh.getExtras(), targetNames: kept.map((i) => names[i]) });
    }
  };
}

// The figures pipeline/build.mjs writes per file into report.json.
function stats(doc, file, data) {
  const root = doc.getRoot();
  let triangles = 0;
  let vertices = 0;
  let morphTargets = 0;
  let morphTargetNames = [];
  for (const mesh of root.listMeshes()) {
    const names = mesh.getExtras()?.targetNames;
    if (Array.isArray(names) && names.length > morphTargetNames.length) morphTargetNames = names;
    for (const prim of mesh.listPrimitives()) {
      const idx = prim.getIndices();
      const pos = prim.getAttribute('POSITION');
      triangles += (idx ? idx.getCount() : pos.getCount()) / 3;
      vertices += pos.getCount();
      morphTargets = Math.max(morphTargets, prim.listTargets().length);
    }
  }
  const textures = root.listTextures().map((t) => {
    const size = t.getSize() ?? [0, 0];
    return { name: t.getName(), mimeType: t.getMimeType(), width: size[0], height: size[1], bytes: t.getImage()?.byteLength ?? 0 };
  });
  const textureBytes = textures.reduce((s, t) => s + t.bytes, 0);
  return {
    file,
    bytes: data.byteLength,
    gzipBytes: gzipBytes(data),
    textureBytes,
    otherBytes: data.byteLength - textureBytes,
    triangles,
    vertices,
    bones: Math.max(0, ...root.listSkins().map((s) => s.listJoints().length)),
    morphTargets,
    morphTargetNames,
    materials: root.listMaterials().map((m) => m.getName()),
    textures,
    extensions: root.listExtensionsUsed().map((e) => e.extensionName),
  };
}

async function reduceAvatar(tools, source, opts) {
  const { io, fn, ext, sharp, MeshoptEncoder, MeshoptSimplifier } = tools;
  const doc = await io.read(source);
  doc.setLogger(tools.quiet);
  await doc.transform(
    keepShapes(),
    fn.dequantize(),
    fn.weld(),
    fn.simplify({ simplifier: MeshoptSimplifier, ...opts.simplify, lockBorder: false }),
    fn.textureCompress({ encoder: sharp, targetFormat: 'webp', resize: [opts.texture, opts.texture], quality: 60 }),
    // as the build packs them: positions and UVs of the face shapes quantized, their normals kept
    fn.reorder({ encoder: MeshoptEncoder, target: 'size' }),
    fn.quantize({ pattern: /.*/, patternTargets: /^(POSITION|TEXCOORD_\d+)$/ }),
    fn.prune(),
  );
  doc.createExtension(ext.EXTMeshoptCompression).setRequired(true)
    .setEncoderOptions({ method: ext.EXTMeshoptCompression.EncoderMethod.QUANTIZE });
  const data = await io.writeBinary(doc);
  return { data, doc: await io.readBinary(data) };
}

// --------------------------------------------------------------------------- clips

async function writeClips(tools, doc) {
  const { io, ext } = tools;
  doc.createExtension(ext.EXTMeshoptCompression).setRequired(true)
    .setEncoderOptions({ method: ext.EXTMeshoptCompression.EncoderMethod.FILTER });
  return io.writeBinary(doc);
}

/** A clip set with only `names`, every track thinned by decimateKeys. */
async function reduceClips(tools, source, names) {
  const doc = await tools.io.read(source);
  doc.setLogger(tools.quiet);
  const buffer = doc.getRoot().listBuffers()[0];
  for (const anim of doc.getRoot().listAnimations()) {
    if (!names.includes(anim.getName())) {
      for (const channel of anim.listChannels()) channel.dispose();
      for (const sampler of anim.listSamplers()) sampler.dispose();
      anim.dispose();
      continue;
    }
    let input = null; // one shared key-time accessor per clip, as the build writes it
    for (const sampler of anim.listSamplers()) {
      const inAcc = sampler.getInput();
      const outAcc = sampler.getOutput();
      const size = outAcc.getElementSize();
      const thin = decimateKeys(inAcc.getArray(), floats(outAcc.getArray(), outAcc.getNormalized()), size, KEY_STEP);
      input ??= doc.createAccessor().setType('SCALAR').setArray(thin.times).setBuffer(buffer);
      if (input.getCount() !== thin.times.length) throw new Error(`${anim.getName()}: its tracks have different key counts`);
      sampler.setInput(input).setOutput(doc.createAccessor().setType(outAcc.getType()).setArray(thin.values).setBuffer(buffer));
    }
  }
  const left = doc.getRoot().listAnimations().map((a) => a.getName());
  const missing = names.filter((n) => !left.includes(n));
  if (missing.length) throw new Error(`${source} has no clip ${missing.join(', ')}`);
  // the rig's nodes stay, clips or not
  await doc.transform(tools.fn.prune({ keepLeaves: true }));
  return { doc };
}

/** What each clip adds to the file, measured as the build does: the set with it alone, less the bare rig. */
async function clipBytes(tools, source, names) {
  const only = async (kept) => (await writeClips(tools, (await reduceClips(tools, source, kept)).doc)).byteLength;
  const bare = await only([]);
  const out = {};
  for (const name of names) out[name] = (await only([name])) - bare;
  return out;
}

// --------------------------------------------------------------------------- main

async function loadTools() {
  const [{ NodeIO, Logger }, ext, fn, meshopt, { default: sharp }] = await Promise.all([
    import('@gltf-transform/core'),
    import('@gltf-transform/extensions'),
    import('@gltf-transform/functions'),
    import('meshoptimizer'),
    import('sharp'),
  ]);
  const { MeshoptDecoder, MeshoptEncoder, MeshoptSimplifier } = meshopt;
  await Promise.all([MeshoptDecoder.ready, MeshoptEncoder.ready, MeshoptSimplifier.ready]);
  const io = new NodeIO().registerExtensions(ext.ALL_EXTENSIONS)
    .registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder });
  return { io, ext, fn, sharp, MeshoptEncoder, MeshoptSimplifier, quiet: new Logger(Logger.Verbosity.WARN) };
}

async function main() {
  const { from, to, help } = parseArgs(process.argv.slice(2));
  if (help) {
    console.log(USAGE);
    return;
  }
  const need = (path, hint) => {
    if (!existsSync(path)) throw new Error(`no ${path}: ${hint}`);
    return path;
  };
  const source = JSON.parse(readFileSync(need(join(from, 'report.json'), 'run `npm run build` first'), 'utf8'));
  const sourceClips = JSON.parse(readFileSync(need(join(from, 'animations', 'index.json'), 'run `node pipeline/build-anims.mjs` first'), 'utf8'));
  const tools = await loadTools();

  // Everything but the README goes: no stale file survives a rebuild.
  mkdirSync(to, { recursive: true });
  for (const name of readdirSync(to)) if (name !== 'README.md') rmSync(join(to, name), { recursive: true });
  mkdirSync(join(to, 'thumbs'));
  mkdirSync(join(to, 'animations'));
  const written = {}; // file -> sha256
  const put = (file, data) => {
    writeFileSync(join(to, file), data);
    written[file] = sha256(data);
    console.log(`${file.padEnd(40)} ${String(data.byteLength).padStart(7)} bytes`);
  };

  const levels = Object.keys(LEVELS);
  const shapes = ['fixture'];
  const avatars = [];
  const thumbnails = {};
  const posed = join(from, 'thumbs-posed');
  for (const name of AVATARS) {
    const entry = source.avatars.find((a) => a.name === name);
    if (!entry?.lods?.[SOURCE_LEVEL]) throw new Error(`${from}/report.json has no ${name} at ${SOURCE_LEVEL}`);
    const lods = {};
    for (const lod of levels) {
      const file = `${name}.${lod}.glb`;
      const { data, doc } = await reduceAvatar(tools, need(join(from, entry.lods[SOURCE_LEVEL].file), 'the report lists it'), LEVELS[lod]);
      put(file, data);
      lods[lod] = stats(doc, file, data);
    }
    const thumb = existsSync(join(posed, `${name}.webp`)) ? join(posed, `${name}.webp`) : join(from, 'thumbs', `${name}.webp`);
    const file = `thumbs/${name}.webp`;
    copyFileSync(need(thumb, 'the build writes the thumbnails'), join(to, file));
    const data = readFileSync(join(to, file));
    thumbnails[name] = { file, bytes: data.byteLength, sha256: sha256(data) };
    console.log(`${file.padEnd(40)} ${String(data.byteLength).padStart(7)} bytes`);
    avatars.push({
      name,
      category: entry.category,
      gender: entry.gender,
      age: entry.age,
      profession: entry.profession,
      morphs: shapes,
      thumbnail: file,
      // the source of these files; of the build's raw export only what a release lists
      raw: { file: entry.lods[SOURCE_LEVEL].file, bones: entry.raw.bones },
      lods,
    });
  }
  const report = {
    upstream: { repository: source.upstream.repository, commit: source.upstream.commit },
    copyright: source.copyright,
    textureFormat: 'webp',
    morphs: shapes,
    lods: LEVELS,
    totals: Object.fromEntries(levels.map((lod) => [lod, {
      avatars: avatars.length,
      bytes: avatars.reduce((n, a) => n + a.lods[lod].bytes, 0),
      gzipBytes: avatars.reduce((n, a) => n + a.lods[lod].gzipBytes, 0),
    }])),
    avatars,
    failed: [],
  };
  put('report.json', Buffer.from(`${JSON.stringify(report, null, 2)}\n`));

  // The clip sets and their index.
  const skeletons = {};
  const perClip = {};
  for (const skeleton of Object.keys(sourceClips.skeletons)) {
    const file = `rocketbox-anims-${skeleton}.glb`;
    const path = need(join(from, 'animations', file), 'run `node pipeline/build-anims.mjs` first');
    const { doc } = await reduceClips(tools, path, CLIPS);
    const data = await writeClips(tools, doc);
    put(`animations/${file}`, data);
    skeletons[skeleton] = { ...sourceClips.skeletons[skeleton], file, bytes: data.byteLength, gzipBytes: gzipBytes(data) };
    perClip[skeleton] = await clipBytes(tools, path, CLIPS);
  }
  const per = (pick) => Object.fromEntries(Object.keys(skeletons).map((k) => [k, pick(k)]));
  const clipIndex = {
    note: `Test fixture: ${CLIPS.length} of the clips at every ${KEY_STEP}th key, made by demo/make-fixture.mjs. Not a build.`,
    fps: sourceClips.fps / KEY_STEP,
    sourceBytes: sourceClips.sourceBytes,
    skeletons,
    clips: CLIPS.map((name) => {
      const c = sourceClips.clips.find((x) => x.name === name);
      if (!c) throw new Error(`${from}/animations/index.json has no clip ${name}`);
      return { ...c, bytes: per((k) => perClip[k][name]) };
    }),
  };
  const indexData = Buffer.from(`${JSON.stringify(clipIndex, null, 2)}\n`);
  put('animations/index.json', indexData);

  const version = JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8')).version;
  const index = manifest({
    version,
    report,
    files: written,
    thumbnails,
    animations: {
      index: clipIndex,
      files: [
        ...Object.entries(skeletons).map(([skeleton, s]) => ({
          file: s.file, skeleton, rig: s.rig, bytes: s.bytes, gzipBytes: s.gzipBytes, sha256: written[`animations/${s.file}`],
        })),
        { file: 'index.json', bytes: indexData.byteLength, sha256: sha256(indexData) },
      ],
    },
  });
  put('index.json', Buffer.from(`${JSON.stringify(index, null, 2)}\n`));
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  main().catch((err) => {
    console.error(err.message ?? err);
    process.exit(1);
  });
}
