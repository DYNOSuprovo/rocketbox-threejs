// Convert the Rocketbox avatars with Blender, then optimise them for three.js.
//
//   node pipeline/build.mjs [--only Female_Adult_01] [--category adults]
//                           [--jobs 4] [--resume] [--skip-blender] [--morphs arkit,visemes]
//
// The avatars are the ones in pipeline/avatars.json (download them first with
// `node pipeline/download.mjs`).
//
// Input:  cache/<Category>/<Name>/Export/*.fbx, Textures/*.tga, <Name>.png
// Output: out/raw/<Name>.glb        Blender's export (2048 PNG textures)
//         out/raw/<Name>.json       what convert.py found in the FBX
//         out/raw/<Name>.entry.json the avatar's report entry
//         out/<Name>.<lod>.glb      optimised levels of detail
//         out/thumbs/<Name>.webp    the upstream preview, 256 px
//         out/report.json           sizes, triangles, bones, morphs, textures, failures
//
// Several avatars are built at once (`--jobs`, default 4): each runs Blender in
// its own process, then optimises in a Node worker process of its own. One
// failing avatar does not stop the run: the script goes on and exits non-zero
// at the end.
//
// A run never removes output it cannot replace. Before anything in out/ is
// touched, the inputs of every selected avatar are checked (its sources in
// cache/ for Blender, its export in out/raw/ with --skip-blender) and Blender
// is started once (`--version`). An avatar without its inputs is skipped: its
// files and its report entry stay as they are. When no avatar can be built, or
// Blender does not start, out/ is left untouched. Blender exports into
// temporary files that replace the old export only when it succeeds; an
// avatar's levels are removed only when a step fails after that, since they
// would no longer match the export. report.json keeps the entry of every
// avatar this run did not rebuild, and lists under `failed` the avatars that
// have no usable output and under `stale` the avatars whose files in out/ are
// from an earlier build although a rebuild was tried (it failed, and the old
// files were kept) or although out/raw/ holds a newer export than the levels.
// `npm run package` and the release script refuse a report with either.
// report.json is written to a temporary file and renamed. SIGINT and SIGTERM
// stop the Blender and optimise processes and still write the report.
//
// `--resume` skips the steps whose outputs are newer than their inputs (the
// downloaded FBX and TGA files and convert.py for Blender's export; the
// export, the upstream PNG preview and this script for the levels of detail
// and the thumbnail). A missing output always counts as stale.
//
// Blender is found through $BLENDER, else the usual install paths
// (pipeline/blender.mjs).

import { spawn } from 'node:child_process';
import {
  copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, renameSync, rmSync, statSync, writeFileSync,
} from 'node:fs';
import { cpus, freemem, totalmem } from 'node:os';
import { basename, dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS, EXTMeshoptCompression, EXTTextureWebP } from '@gltf-transform/extensions';
import {
  dedup,
  prune,
  quantize,
  reorder,
  simplify,
  textureCompress,
  weld,
} from '@gltf-transform/functions';
import { MeshoptDecoder, MeshoptEncoder, MeshoptSimplifier } from 'meshoptimizer';
import sharp from 'sharp';
import { findBlender, probeBlender } from './blender.mjs';
import { COPYRIGHT } from './copyright.mjs';
import { avatarFiles } from './download.mjs';
import { byCodeUnit } from './order.mjs';
import { checkId, flagValue, inside, isMain, jobCount, parseCommandLine } from './paths.mjs';

const SCRIPT = fileURLToPath(import.meta.url);
const ROOT = resolve(dirname(SCRIPT), '..');
const CACHE = join(ROOT, 'cache');
const OUT = join(ROOT, 'out');
const RAW = join(OUT, 'raw');
const THUMBS = join(OUT, 'thumbs');
const CONVERT = join(ROOT, 'pipeline', 'convert.py');
// Read on first use, so `--help` and a bad argument read nothing.
const readPipelineJson = (name) => JSON.parse(readFileSync(join(ROOT, 'pipeline', name), 'utf8'));

const NOTICES = ['LICENSE-ROCKETBOX.md', 'CREDITS.md'];

// Levels of detail. Upstream ships one mesh level (hipoly) in these FBX files,
// so the levels differ by texture size, and `low` also simplifies the mesh
// (meshoptimizer; skin weights and morph targets follow). The simplifier aims
// at half the triangles but stops at the error bound and at UV and material
// seams: on the 115 avatars `low` keeps 50 to 75% of them, 62% overall.
//
// Face shapes: the default files keep the ARKit set (52) and the visemes (15),
// what web face tracking and lip sync use. `full` keeps all 175 upstream
// shapes (also FACS, SRanipal and the Headbox extras) for research and VR.
const MORPH_SETS = {
  arkit: /^AK_/,
  visemes: /^AA_VI_/,
  facs: /^AU_/,
  sranipal: /^SR_/,
  extras: /^HB_/,
};
const DEFAULT_MORPHS = ['arkit', 'visemes'];
const LODS = {
  high: { texture: 2048, simplify: null },
  mid: { texture: 1024, simplify: null },
  low: { texture: 512, simplify: { ratio: 0.5, error: 0.002 } },
  full: { texture: 1024, simplify: null, morphs: 'all' },
};

// WebP: the smallest download, decoded by every browser three.js supports and
// by GLTFLoader without extra decoders. KTX2 would need the toktx binary and
// pays off in GPU memory, not in download size (see docs/phase1.md).
const TEXTURE_FORMAT = 'webp';
const QUALITY = { color: 85, normal: 90 };
const THUMB_SIZE = 256;

const USAGE = `Usage: node pipeline/build.mjs [options]

Convert the downloaded avatars into WebGL-ready GLB files in out/.
--only <id>        Build a single avatar by id.
--category <name>  Build only the avatars in this category.
--jobs <n>         Parallel workers (default: 4).
--resume           Skip each step whose outputs are newer than its inputs.
--skip-blender     Don't run Blender: optimise the exports already in out/raw/.
--morphs <sets>    Face shapes to keep: all, or a comma list of
                   arkit, visemes, facs, sranipal, extras (default: arkit,visemes).
--worker <id>      Internal: optimise one avatar (used by the build itself).
--help, -h         Show this message without reading or writing.`;

export function parseArgs(argv) {
  const args = {
    skipBlender: false, only: null, category: null, jobs: 4, resume: false,
    morphs: DEFAULT_MORPHS, worker: null, help: false,
  };
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === '--help' || argv[i] === '-h') args.help = true;
    else if (argv[i] === '--skip-blender') args.skipBlender = true;
    else if (argv[i] === '--only') args.only = checkId(flagValue('--only', argv[++i]));
    else if (argv[i] === '--category') args.category = flagValue('--category', argv[++i]).toLowerCase();
    else if (argv[i] === '--jobs') args.jobs = jobCount(argv[++i]);
    else if (argv[i] === '--resume') args.resume = true;
    else if (argv[i] === '--morphs') args.morphs = parseMorphs(flagValue('--morphs', argv[++i]));
    else if (argv[i] === '--worker') args.worker = checkId(flagValue('--worker', argv[++i]));
    else throw new Error(`unknown argument ${argv[i]}`);
  }
  return args;
}

// `--morphs arkit,visemes` (the default) or `--morphs all`.
function parseMorphs(value) {
  if (value === 'all') return 'all';
  const sets = String(value ?? '').split(',').filter(Boolean);
  const unknown = sets.filter((set) => !Object.hasOwn(MORPH_SETS, set));
  if (!sets.length || unknown.length) {
    throw new Error(`--morphs takes "all" or a list of: ${Object.keys(MORPH_SETS).join(', ')}`);
  }
  return sets;
}

const sameMorphs = (a, b) => JSON.stringify(a) === JSON.stringify(b);

function avatarList() {
  return readPipelineJson('avatars.json').avatars.map((a) => ({
    name: checkId(a.id),
    folder: a.path.replace(/^Assets\/Avatars\//, ''),
    category: a.category,
    gender: a.gender,
    age: a.age,
    profession: a.profession,
    source: a,
  }));
}

// --------------------------------------------------------------------------- optimise (worker)

// Keep only the face shapes whose names match one of `sets`, on every
// primitive of every mesh, with the mesh's and nodes' weights and the
// targetNames in step.
export function keepMorphs(sets) {
  return (doc) => {
    if (sets === 'all') return;
    const keep = (name) => sets.some((set) => MORPH_SETS[set].test(name));
    for (const mesh of doc.getRoot().listMeshes()) {
      const prims = mesh.listPrimitives();
      const count = prims[0]?.listTargets().length ?? 0;
      if (!count) continue;
      const names = mesh.getExtras()?.targetNames;
      if (!Array.isArray(names) || names.length !== count) {
        throw new Error(`mesh ${mesh.getName()}: ${count} targets but no matching targetNames`);
      }
      const kept = names.map((name, i) => (keep(name) ? i : -1)).filter((i) => i >= 0);
      if (!kept.length) throw new Error(`mesh ${mesh.getName()}: none of its ${count} face shapes is in ${sets.join(', ')}`);
      if (kept.length === count) continue;
      for (const prim of prims) {
        const targets = prim.listTargets();
        if (targets.length !== count) throw new Error(`mesh ${mesh.getName()}: primitives disagree on target count`);
        targets.forEach((t, i) => { if (!kept.includes(i)) prim.removeTarget(t); });
      }
      const pick = (weights) => (weights.length === count ? kept.map((i) => weights[i]) : []);
      mesh.setWeights(pick(mesh.getWeights()));
      for (const node of doc.getRoot().listNodes()) {
        if (node.getMesh() === mesh && node.getWeights().length) node.setWeights(pick(node.getWeights()));
      }
      mesh.setExtras({ ...mesh.getExtras(), targetNames: kept.map((i) => names[i]) });
    }
  };
}

// Below these a target delta is export noise: 0.01 mm, or a normal turned by 0.06 degrees.
const NOISE = { POSITION: 1e-5, NORMAL: 1e-3 };

// A target is still when it moves no vertex position. Its normal deltas do not
// count: a primitive's normals follow its own faces, and when none of its
// vertices moves, none of its faces changes. The normal deltas such a target
// does carry are export noise on a handful of vertices, the same delta in
// every shape (a brow shape turns a normal on the wrist): 3 body vertices of
// Business_Male_07 and 2 of Female_Adult_08, 2 hair vertices of
// Male_Adult_03 and Male_Adult_09. Across the 115 avatars none of them shares
// its position with a vertex of another primitive that a shape moves or turns.
// Judged on normals too, those primitives kept every target.
export const isStill = (target) => {
  const position = target.getAttribute('POSITION');
  return !position || position.getArray().every((v) => Math.abs(v) < NOISE.POSITION);
};

// Face shapes never move the body primitive, yet glTF gives every primitive of
// a mesh the same targets, and three.js would upload a morph texture for the
// body's ~3000 vertices x 175 targets (~16 MB of GPU memory). Move primitives
// whose targets are all still into a second mesh on a node with the same skin;
// their targets, normal noise included, are dropped.
export function splitStaticMorphs() {
  return (doc) => {
    for (const node of doc.getRoot().listNodes()) {
      const mesh = node.getMesh();
      const prims = mesh?.listPrimitives() ?? [];
      if (!prims[0]?.listTargets().length) continue;
      const still = prims.filter((p) => p.listTargets().every(isStill));
      if (!still.length || still.length === prims.length) continue;
      const staticMesh = doc.createMesh(`${mesh.getName()}_static`);
      for (const p of still) {
        mesh.removePrimitive(p);
        for (const t of p.listTargets()) p.removeTarget(t);
        staticMesh.addPrimitive(p);
      }
      const twin = doc.createNode(`${node.getName()}_static`)
        .setMesh(staticMesh)
        .setSkin(node.getSkin())
        .setTranslation(node.getTranslation())
        .setRotation(node.getRotation())
        .setScale(node.getScale());
      const parent = node.getParentNode();
      if (parent) parent.addChild(twin);
      else for (const scene of doc.getRoot().listScenes()) if (scene.listChildren().includes(node)) scene.addChild(twin);
    }
  };
}

// meshopt() at level 'medium' quantizes every attribute of the morph targets
// too, and morph NORMAL deltas are stored as normalized integers there, so
// they are clamped to [-1, 1]; the raw deltas reach about 2 (a normal that
// flips), which bent jaw and eyelid normals by up to 60 degrees. So this is
// meshopt() with the morph normals left as float (meshopt still compresses
// them): reorder, quantize (positions 14 bits, normals 10, UVs 12, weights 8;
// morph positions too), EXT_meshopt_compression.
//
// Float data compresses poorly unless its low mantissa bits are zero, so the
// morph normal deltas are first rounded to a grid of 2^-10 (about the step of
// 10-bit normals, without the clamp), and vertex deltas shorter than 1e-3
// (0.06 degrees, export noise) are zeroed.
const MORPH_NORMAL_STEP = 2 ** -10;
function roundMorphNormals() {
  return (doc) => {
    for (const mesh of doc.getRoot().listMeshes()) {
      for (const prim of mesh.listPrimitives()) {
        for (const target of prim.listTargets()) {
          const normal = target.getAttribute('NORMAL');
          if (!normal) continue;
          const a = normal.getArray().slice();
          for (let i = 0; i < a.length; i += 3) {
            if (Math.hypot(a[i], a[i + 1], a[i + 2]) < NOISE.NORMAL) a[i] = a[i + 1] = a[i + 2] = 0;
            else for (let k = i; k < i + 3; k++) a[k] = Math.round(a[k] / MORPH_NORMAL_STEP) * MORPH_NORMAL_STEP;
          }
          normal.setArray(a);
        }
      }
    }
  };
}

function meshoptKeepMorphNormals() {
  return async (doc) => {
    await doc.transform(
      roundMorphNormals(),
      reorder({ encoder: MeshoptEncoder, target: 'size' }),
      quantize({ pattern: /.*/, patternTargets: /^(POSITION|TEXCOORD_\d+)$/ }),
    );
    doc.createExtension(EXTMeshoptCompression).setRequired(true)
      .setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.QUANTIZE });
  };
}

function encodeTextures(size) {
  return [
    textureCompress({
      encoder: sharp, targetFormat: TEXTURE_FORMAT, resize: [size, size],
      quality: QUALITY.normal, slots: /^normalTexture$/,
    }),
    textureCompress({
      encoder: sharp, targetFormat: TEXTURE_FORMAT, resize: [size, size],
      quality: QUALITY.color, slots: /^(baseColorTexture|metallicRoughnessTexture)$/,
    }),
  ];
}

// Levels that share a texture size (`mid` and `full`, both 1024) encode the
// same source textures at the same quality, so the encoded images are
// byte-identical: keep the first level's and swap them into the next instead
// of resizing and encoding again. Matched by name, in order, so two textures
// that share a name keep their own images. The cache is keyed by size alone,
// so it assumes levels sharing a size also share the quality and slots above;
// a level whose texture names differ from the cached level's (say a future
// simplified 1024 level) falls back to encoding its own.
function reuseTextures(encoded, size) {
  return async (doc) => {
    const names = doc.getRoot().listTextures().map((t) => t.getName());
    const cached = encoded.map((t) => t.name);
    if (names.length !== cached.length || names.some((name, i) => name !== cached[i])) {
      await doc.transform(...encodeTextures(size));
      return;
    }
    for (const [i, texture] of doc.getRoot().listTextures().entries()) {
      texture.setImage(encoded[i].image).setMimeType(encoded[i].mimeType);
    }
    // textureCompress declares this for WebP images; the swap has to as well.
    if (encoded.some((t) => t.mimeType === 'image/webp')) {
      doc.createExtension(EXTTextureWebP).setRequired(true);
    }
  };
}

async function optimise(io, name, lod, opts, morphs, textureCache) {
  const doc = await io.read(join(RAW, `${name}.glb`));
  doc.getRoot().getAsset().copyright = COPYRIGHT;
  const steps = [keepMorphs(opts.morphs ?? morphs), dedup(), prune(), splitStaticMorphs()];
  if (opts.simplify) {
    await MeshoptSimplifier.ready;
    steps.push(weld(), simplify({ simplifier: MeshoptSimplifier, ...opts.simplify }));
  }
  const encoded = textureCache.get(opts.texture);
  if (encoded) steps.push(reuseTextures(encoded, opts.texture));
  else steps.push(...encodeTextures(opts.texture));
  steps.push(meshoptKeepMorphNormals(), prune());
  await doc.transform(...steps);
  if (!encoded) {
    textureCache.set(opts.texture, doc.getRoot().listTextures().map((t) => ({
      name: t.getName(), mimeType: t.getMimeType(), image: t.getImage()?.slice(),
    })));
  }
  const file = join(OUT, `${name}.${lod}.glb`);
  await io.write(file, doc);
  return file;
}

// `gzip: false` for the raw export: nothing reads its gzip size (it is never
// served), and gzipping ~41 MB at level 9 was a sixth of the worker's time.
function stats(doc, file, { gzip = true } = {}) {
  const root = doc.getRoot();
  let triangles = 0;
  let vertices = 0;
  let morphTargets = 0;
  let morphNames = [];
  for (const mesh of root.listMeshes()) {
    const names = mesh.getExtras()?.targetNames;
    if (Array.isArray(names) && names.length > morphNames.length) morphNames = names;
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
    return {
      name: t.getName(),
      mimeType: t.getMimeType(),
      width: size[0],
      height: size[1],
      bytes: t.getImage()?.byteLength ?? 0,
    };
  });
  const textureBytes = textures.reduce((s, t) => s + t.bytes, 0);
  const bytes = statSync(file).size;
  return {
    file: basename(file),
    bytes,
    // What a server that gzips .glb sends (meshopt data is built to be gzipped).
    ...(gzip ? { gzipBytes: gzipSync(readFileSync(file), { level: 9 }).byteLength } : {}),
    textureBytes,
    otherBytes: bytes - textureBytes,
    triangles,
    vertices,
    bones: Math.max(0, ...root.listSkins().map((s) => s.listJoints().length)),
    morphTargets,
    morphTargetNames: morphNames,
    materials: root.listMaterials().map((m) => m.getName()),
    textures,
    extensions: root.listExtensionsUsed().map((e) => e.extensionName),
  };
}

async function makeThumbnail(avatar) {
  const thumb = avatar.source.thumbnail;
  if (!thumb) return null;
  const src = inside(CACHE, avatar.folder, thumb.path);
  const file = join(THUMBS, `${avatar.name}.webp`);
  await sharp(src).resize(THUMB_SIZE, THUMB_SIZE, { fit: 'inside', withoutEnlargement: true })
    .webp({ quality: 80 }).toFile(file);
  return `thumbs/${avatar.name}.webp`;
}

// One avatar's levels of detail, in its own process: writes out/raw/<Name>.entry.json.
async function worker(name, morphs) {
  const avatar = avatarList().find((a) => a.name === name);
  if (!avatar) throw new Error(`${name} is not in avatars.json`);
  await Promise.all([MeshoptEncoder.ready, MeshoptDecoder.ready]);
  const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({
    'meshopt.encoder': MeshoptEncoder,
    'meshopt.decoder': MeshoptDecoder,
  });
  const fbx = JSON.parse(readFileSync(join(RAW, `${name}.json`), 'utf8'));
  const rawFile = join(RAW, `${name}.glb`);
  const t0 = Date.now();
  const entry = {
    name,
    category: avatar.category,
    gender: avatar.gender,
    age: avatar.age,
    profession: avatar.profession,
    morphs,
    thumbnail: await makeThumbnail(avatar),
    fbx,
    raw: stats(await io.read(rawFile), rawFile, { gzip: false }),
    lods: {},
  };
  const textureCache = new Map();
  for (const [lod, opts] of Object.entries(LODS)) {
    const file = await optimise(io, name, lod, opts, morphs, textureCache);
    entry.lods[lod] = stats(await io.read(file), file);
  }
  entry.optimiseSeconds = +((Date.now() - t0) / 1000).toFixed(1);
  writeFileSync(join(RAW, `${name}.entry.json`), `${JSON.stringify(entry, null, 2)}\n`);
}

// --------------------------------------------------------------------------- orchestration

// The Blender and optimise processes still running, and the signal that asked
// the run to stop: after it no new process starts.
const children = new Set();
let interrupted = null;

function run(cmd, argv, logFile) {
  return new Promise((done) => {
    if (interrupted) return done({ status: null, signal: interrupted, output: '', error: null });
    const child = spawn(cmd, argv, { stdio: ['ignore', 'pipe', 'pipe'] });
    children.add(child);
    child.on('error', () => children.delete(child));
    child.on('close', () => children.delete(child));
    const chunks = [];
    child.stdout.on('data', (c) => chunks.push(c));
    child.stderr.on('data', (c) => chunks.push(c));
    child.on('error', (error) => done({ status: null, error, output: '' }));
    child.on('close', (status, signal) => {
      const output = Buffer.concat(chunks).toString('utf8');
      if (logFile) writeFileSync(logFile, output);
      done({ status, signal, output, error: null });
    });
  });
}

const tail = (output, n = 15) => output.split('\n')
  .filter((l) => l.trim() && !l.includes('User property type')).slice(-n).join('\n');

// Blender exports into <Name>.new.glb and <Name>.new.json, which replace the
// old export only when the conversion succeeded: a stale export must never
// pass for a fresh one, and a failed run must not cost the old one.
// `onReplace` is called once the new .glb is in place.
async function runBlender(avatar, blender, onReplace) {
  const exportDir = join(CACHE, avatar.folder, 'Export');
  const glb = join(RAW, `${avatar.name}.glb`);
  const report = join(RAW, `${avatar.name}.json`);
  const newGlb = join(RAW, `${avatar.name}.new.glb`);
  const newReport = join(RAW, `${avatar.name}.new.json`);
  const discard = () => { for (const f of [newGlb, newReport]) rmSync(f, { force: true }); };
  discard();
  // Without --python-exit-code, a Python exception still exits Blender with 0.
  const res = await run(blender, [
    '-b', '--factory-startup', '--python-exit-code', '1', '-P', CONVERT, '--',
    '--input', exportDir, '--name', avatar.name, '--output', newGlb, '--report', newReport,
  ], join(RAW, `${avatar.name}.blender.log`));
  if (res.error) {
    discard();
    throw new Error(`could not start Blender (${blender}): ${res.error.message}`);
  }
  if (res.status !== 0 || !existsSync(newGlb) || !existsSync(newReport)) {
    discard();
    throw new Error(`Blender exited with ${res.status ?? res.signal}:\n${tail(res.output)}`);
  }
  // The .glb first: a run killed between the two renames leaves <Name>.new.json
  // alone, which the next run moves into place (finishInterruptedExports).
  try {
    renameSync(newGlb, glb);
  } catch (err) {
    discard();
    throw err;
  }
  onReplace();
  renameSync(newReport, report);
  return res.output.split('\n').filter((l) => l.startsWith('[convert] warning'));
}

// Temporary exports left by a run that was killed. <Name>.new.json without
// <Name>.new.glb means the .glb was already renamed: the report follows it, so
// the pair in out/raw/ is one conversion again. Anything else is unfinished
// and removed.
function finishInterruptedExports() {
  const left = readdirSync(RAW).filter((f) => /\.new\.(glb|json)$/.test(f));
  for (const f of left) {
    const name = f.replace(/\.new\.(glb|json)$/, '');
    const alone = f.endsWith('.new.json') && !left.includes(`${name}.new.glb`) && existsSync(join(RAW, `${name}.glb`));
    if (alone) renameSync(join(RAW, f), join(RAW, `${name}.json`));
    else rmSync(join(RAW, f), { force: true });
  }
}

async function runWorker(avatar, morphs) {
  const res = await run(process.execPath, [SCRIPT, '--worker', avatar.name, '--morphs', morphs === 'all' ? 'all' : morphs.join(',')]);
  if (res.error || res.status !== 0) throw new Error(`optimise failed (${res.status ?? res.signal}):\n${tail(res.output || String(res.error))}`);
}

const mtime = (f) => (existsSync(f) ? statSync(f).mtimeMs : -1);

// The upstream PNG preview, the thumbnail's source; null when there is none.
const thumbSource = (avatar) => (avatar.source.thumbnail ? inside(CACHE, avatar.folder, avatar.source.thumbnail.path) : null);

function rawIsFresh(avatar) {
  // Blender reads the FBX and TGA files, not the PNG preview.
  const png = thumbSource(avatar);
  const inputs = [...avatarFiles(avatar.source).map((f) => f.local).filter((f) => f !== png), CONVERT];
  const newest = Math.max(...inputs.map(mtime));
  const oldest = Math.min(...[`${avatar.name}.glb`, `${avatar.name}.json`].map((f) => mtime(join(RAW, f))));
  return oldest > 0 && oldest > newest;
}

function lodsAreFresh(avatar, morphs) {
  const entryFile = join(RAW, `${avatar.name}.entry.json`);
  if (!existsSync(entryFile)) return false;
  const entry = JSON.parse(readFileSync(entryFile, 'utf8'));
  if (!sameMorphs(entry.morphs, morphs)) return false;
  const png = thumbSource(avatar);
  const newest = Math.max(mtime(join(RAW, `${avatar.name}.glb`)), mtime(SCRIPT), png ? mtime(png) : -1);
  const outputs = [entryFile, ...Object.keys(LODS).map((lod) => join(OUT, `${avatar.name}.${lod}.glb`))];
  if (png) outputs.push(join(THUMBS, `${avatar.name}.webp`));
  return outputs.every((f) => mtime(f) > newest);
}

// A material without a colour map renders white: that is a failed conversion.
function checkConversion(avatar) {
  const fbx = JSON.parse(readFileSync(join(RAW, `${avatar.name}.json`), 'utf8'));
  const missing = fbx.missingColor ?? [];
  if (missing.length) throw new Error(`no colour texture for material(s) ${missing.join(', ')}`);
}

// What a run would do for one avatar, and which of the files it needs are
// missing. Nothing is written here.
function planAvatar(avatar, args) {
  const needsBlender = !args.skipBlender && !(args.resume && rawIsFresh(avatar));
  const needsOptimise = needsBlender || !(args.resume && lodsAreFresh(avatar, args.morphs));
  const png = thumbSource(avatar);
  const sources = avatarFiles(avatar.source).map((f) => f.local).filter((f) => f !== png);
  const raw = [`${avatar.name}.glb`, `${avatar.name}.json`].map((f) => join(RAW, f));
  const inputs = needsBlender ? sources : raw;
  if (needsOptimise && png) inputs.push(png);
  const missing = inputs.filter((f) => !existsSync(f)).map((f) => relative(ROOT, f));
  const hints = [];
  if (raw.some((f) => inputs.includes(f) && !existsSync(f))) hints.push('run without --skip-blender');
  if (missing.some((f) => f.startsWith('cache'))) hints.push(`download it first (node pipeline/download.mjs --only ${avatar.name})`);
  return { avatar, needsBlender, missing, hint: hints.join(' and ') };
}

const listSome = (items, n = 3) => (items.length > n ? `${items.slice(0, n).join(', ')} and ${items.length - n} more` : items.join(', '));

// The file names of an entry's levels, all present in out/.
const hasLevels = (entry) => Object.values(entry.lods ?? {}).length > 0
  && Object.values(entry.lods).every((l) => typeof l.file === 'string' && existsSync(join(OUT, basename(l.file))));

// An export in out/raw/ newer than a level means the levels were not made
// from it: a run was stopped after Blender and before the levels.
function levelsOlderThanExport(entry) {
  const raw = mtime(join(RAW, `${entry.name}.glb`));
  return raw > 0 && Object.values(entry.lods ?? {}).some((l) => mtime(join(OUT, basename(l.file))) < raw);
}

// out/report.json of the last run; {} when there is none. A file that does not
// parse is an error to settle by hand, not something to overwrite.
function readReport(file) {
  if (!existsSync(file)) return {};
  try {
    const report = JSON.parse(readFileSync(file, 'utf8'));
    if (report === null || typeof report !== 'object' || Array.isArray(report)) throw new Error('not an object');
    return report;
  } catch (err) {
    throw new Error(
      `out/report.json cannot be read (${err.message}). It may be cut short: restore it from a release, ` +
        'or delete it to have the report rebuilt from the entries in out/raw/. out/ is left as it was.',
      { cause: err },
    );
  }
}

function semaphore(limit) {
  let active = 0;
  const queue = [];
  const next = () => {
    if (active >= limit || !queue.length) return;
    active++;
    const { fn, done, fail } = queue.shift();
    fn().then(done, fail).finally(() => { active--; next(); });
  };
  return (fn) => new Promise((done, fail) => { queue.push({ fn, done, fail }); next(); });
}

const mb = (n) => `${(n / 1024 / 1024).toFixed(2)} MB`;
const seconds = (t0) => ((Date.now() - t0) / 1000).toFixed(1);

function printTable(entries) {
  const head = ['avatar', 'lod', 'size', 'gzip', 'textures', 'geometry', 'tris', 'verts', 'bones', 'morphs', 'maps'];
  const rows = entries.flatMap((e) => Object.entries({ raw: e.raw, ...e.lods }).map(([lod, r]) => [
    e.name, lod, mb(r.bytes), r.gzipBytes === undefined ? '-' : mb(r.gzipBytes),
    mb(r.textureBytes), mb(r.otherBytes),
    String(r.triangles), String(r.vertices), String(r.bones), String(r.morphTargets), String(r.textures.length),
  ]));
  const widths = head.map((h, i) => Math.max(h.length, ...rows.map((b) => b[i].length)));
  const line = (cells) => cells.map((c, i) => (i < 2 ? c.padEnd(widths[i]) : c.padStart(widths[i]))).join('  ');
  console.log(`\n${line(head)}\n${widths.map((w) => '-'.repeat(w)).join('  ')}`);
  for (const b of rows) console.log(line(b));
}

function totals(entries) {
  const sum = {};
  for (const e of entries) {
    for (const [lod, s] of Object.entries(e.lods)) {
      sum[lod] ??= { avatars: 0, bytes: 0, gzipBytes: 0 };
      sum[lod].avatars++;
      sum[lod].bytes += s.bytes;
      sum[lod].gzipBytes += s.gzipBytes;
    }
  }
  return sum;
}

async function main() {
  const args = parseCommandLine(parseArgs);
  if (args.help) {
    console.log(USAGE);
    return;
  }
  if (args.worker) return worker(args.worker, args.morphs);

  const all = avatarList();
  const selected = all
    .filter((a) => !args.only || a.name === args.only)
    .filter((a) => !args.category || a.category === args.category);
  if (!selected.length) throw new Error('no avatar matches --only/--category');

  // Before anything in out/ is touched: the last report, every selected
  // avatar's inputs, then Blender.
  const reportFile = join(OUT, 'report.json');
  let previous;
  try {
    previous = readReport(reportFile);
  } catch (err) {
    console.error(err.message);
    process.exitCode = 1;
    return;
  }
  const plans = selected.map((avatar) => planAvatar(avatar, args));
  const skipped = plans.filter((p) => p.missing.length);
  const ready = plans.filter((p) => !p.missing.length);
  for (const p of skipped) console.error(`${p.avatar.name} skipped, missing ${listSome(p.missing)}: ${p.hint}`);
  if (!ready.length) {
    console.error(`\nnothing to build: none of the ${selected.length} selected avatar(s) has its inputs. out/ is left as it was.`);
    process.exitCode = 1;
    return;
  }
  let blender = null;
  if (ready.some((p) => p.needsBlender)) {
    try {
      blender = findBlender();
      console.log(`${await probeBlender(blender)} (${blender})`);
    } catch (err) {
      console.error(`${err.message}\nout/ is left as it was.`);
      process.exitCode = 1;
      return;
    }
  }

  mkdirSync(RAW, { recursive: true });
  mkdirSync(THUMBS, { recursive: true });
  for (const f of NOTICES) copyFileSync(join(ROOT, f), join(OUT, f));
  finishInterruptedExports();
  const stop = (signal) => {
    if (interrupted) return;
    interrupted = signal;
    console.error(`\n${signal}: stopping ${children.size} running process(es), then writing the report`);
    for (const child of children) child.kill('SIGTERM');
  };
  for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, () => stop(signal));

  const blenderSlot = semaphore(args.jobs);
  const optimiseSlot = semaphore(args.jobs);
  const failed = [];
  const notRun = [];
  const timings = {};
  const t0 = Date.now();
  console.log(`${ready.length} avatars, ${args.jobs} jobs (${cpus().length} cores, ${(freemem() / 2 ** 30).toFixed(1)} of ${(totalmem() / 2 ** 30).toFixed(0)} GB free)`);

  let finished = 0;
  await Promise.all(ready.map(async ({ avatar, needsBlender }) => {
    const t = { blender: 0, optimise: 0 };
    let stage = 'blender';
    // True once this run has started to replace the avatar's output.
    let replacing = false;
    try {
      if (needsBlender) {
        await blenderSlot(async () => {
          const t1 = Date.now();
          const warnings = await runBlender(avatar, blender, () => { replacing = true; });
          t.blender = +seconds(t1);
          for (const w of warnings) console.log(`  ${avatar.name}: ${w.replace('[convert] ', '')}`);
        });
      }
      stage = 'check';
      checkConversion(avatar);
      stage = 'optimise';
      if (!(args.resume && lodsAreFresh(avatar, args.morphs))) {
        await optimiseSlot(async () => {
          const t1 = Date.now();
          replacing = true;
          await runWorker(avatar, args.morphs);
          t.optimise = +seconds(t1);
        });
      }
      timings[avatar.name] = t;
      const ran = t.blender > 0 || t.optimise > 0;
      console.log(`[${++finished}/${ready.length}] ${avatar.name}: ${ran ? `blender ${t.blender} s, optimise ${t.optimise} s` : 'up to date'}`);
    } catch (err) {
      // Stopped by a signal before any of its output was replaced: not a failure.
      if (interrupted && !replacing) {
        notRun.push(avatar.name);
        return;
      }
      const error = String(err.message ?? err);
      failed.push({ name: avatar.name, stage, error, kept: !replacing });
      // A failure before any new output was written keeps the old files. After
      // that, never leave old levels where they could pass for new ones.
      if (replacing) {
        rmSync(join(RAW, `${avatar.name}.entry.json`), { force: true });
        for (const lod of Object.keys(LODS)) rmSync(join(OUT, `${avatar.name}.${lod}.glb`), { force: true });
      }
      console.error(`[${++finished}/${ready.length}] ${avatar.name} FAILED at ${stage}${replacing ? '' : ' (its earlier files are kept)'}: ${error.split('\n')[0]}`);
    }
  }));

  // The report lists every avatar with output: its current entry on disk,
  // else its entry in the previous report (an out/ filled from a release has
  // no out/raw/), so a run with --only or --category keeps the others, and a
  // skipped avatar or one that failed before its files were replaced keeps
  // its own. An avatar whose files this run removed has none, nor has one
  // whose level files are not all in out/.
  const removed = new Set(failed.filter((f) => !f.kept).map((f) => f.name));
  const before = new Map((previous.avatars ?? []).map((e) => [e.name, e]));
  const entries = all
    .filter((a) => !removed.has(a.name))
    .map((a) => {
      const file = join(RAW, `${a.name}.entry.json`);
      return existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : before.get(a.name);
    })
    .filter((e) => e && hasLevels(e));
  // A step skipped by --resume keeps the time recorded when it last ran.
  for (const e of entries) {
    const earlier = before.get(e.name)?.buildSeconds ?? {};
    const now = timings[e.name] ?? {};
    e.buildSeconds = {
      blender: now.blender || earlier.blender || 0,
      optimise: now.optimise || earlier.optimise || 0,
    };
  }
  // `failed` lists the avatars without usable output: this run's failures and
  // skipped avatars that have no entry, and earlier failures still not built.
  const built = new Set(entries.map((e) => e.name));
  const newFailures = [
    ...failed.map(({ name, stage, error }) => ({ name, stage, error })),
    ...skipped.map((p) => ({ name: p.avatar.name, stage: 'inputs', error: `missing ${listSome(p.missing)}` })),
  ].filter((f) => !built.has(f.name));
  const keptFailures = (previous.failed ?? [])
    .filter((f) => !built.has(f.name) && !newFailures.some((n) => n.name === f.name));
  // `stale` lists the avatars whose files in out/ are not the current build:
  // a rebuild failed and the earlier files were kept, or the levels are older
  // than the export in out/raw/. An earlier record stays until the avatar is
  // built again.
  const rebuilt = new Set(Object.keys(timings));
  const newStale = [
    ...failed.filter((f) => f.kept).map(({ name, stage, error }) => ({ name, stage, reason: error.split('\n')[0] })),
    ...entries.filter(levelsOlderThanExport)
      .map((e) => ({ name: e.name, stage: 'optimise', reason: `its levels are older than out/raw/${e.name}.glb` })),
  ].filter((f, i, list) => built.has(f.name) && list.findIndex((o) => o.name === f.name) === i);
  const keptStale = (previous.stale ?? [])
    .filter((f) => built.has(f.name) && !rebuilt.has(f.name) && !newStale.some((n) => n.name === f.name));
  const morphSets = [...new Set(entries.map((e) => JSON.stringify(e.morphs)))];
  const { repository, commit } = readPipelineJson('avatars.json');
  const report = {
    upstream: { repository, commit, trial: readPipelineJson('upstream.json').trial },
    copyright: COPYRIGHT,
    textureFormat: TEXTURE_FORMAT,
    // Per avatar in each entry; here when all agree.
    morphs: morphSets.length === 1 ? JSON.parse(morphSets[0]) : 'mixed',
    lods: LODS,
    totals: totals(entries),
    avatars: entries,
    failed: [...newFailures, ...keptFailures].sort((a, b) => byCodeUnit(a.name, b.name)),
    stale: [...newStale, ...keptStale].sort((a, b) => byCodeUnit(a.name, b.name)),
  };
  if (report.morphs === 'mixed') console.warn('warning: avatars in out/ were built with different --morphs sets');
  // Renamed into place, so a run killed here never leaves half a report.
  writeFileSync(`${reportFile}.tmp`, `${JSON.stringify(report, null, 2)}\n`);
  renameSync(`${reportFile}.tmp`, reportFile);

  // The table shows what this run built or found up to date.
  if (selected.length <= 6 && rebuilt.size) printTable(entries.filter((e) => rebuilt.has(e.name)));
  console.log(`\n${entries.length} avatars in out/report.json, ${report.failed.length} failed, ${report.stale.length} stale; this run: ${ready.length - failed.length - notRun.length} built, ${failed.length} failed, ${skipped.length} skipped in ${seconds(t0)} s`);
  for (const [lod, s] of Object.entries(report.totals)) console.log(`  ${lod.padEnd(5)} ${mb(s.bytes).padStart(11)}  gzip ${mb(s.gzipBytes).padStart(11)}`);
  for (const f of failed) console.error(`failed: ${f.name} (${f.stage}): ${f.error}`);
  if (skipped.length) console.error(`skipped for missing inputs (listed above): ${listSome(skipped.map((p) => p.avatar.name), 6)}`);
  if (report.stale.length) {
    console.error(
      `stale: ${listSome(report.stale.map((f) => f.name), 6)}: the files in out/ are from an earlier build. ` +
        'Rebuild them (--only <Name>); `npm run package` refuses a report with stale avatars.',
    );
  }
  if (interrupted) {
    console.error(`stopped by ${interrupted}: ${notRun.length} avatar(s) were not built`);
    process.exit(interrupted === 'SIGINT' ? 130 : 143);
  }
  if (failed.length || skipped.length) process.exitCode = 1;
  else if (keptFailures.length) {
    console.warn(
      `\nwarning: this run built everything it was asked to, but out/report.json still lists ${keptFailures.length} ` +
        `failure(s) from earlier runs: ${keptFailures.map((f) => f.name).join(', ')}.\n` +
        `Rebuild them (--only <Name>) before packaging; \`npm run package\` refuses a report with failures.`,
    );
  }
}

// Imported by the tests for splitStaticMorphs: only a run starts the build.
if (isMain(import.meta.url)) {
  main().catch((err) => {
    console.error(err);
    process.exit(1);
  });
}
