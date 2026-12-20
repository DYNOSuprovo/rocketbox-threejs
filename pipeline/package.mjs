#!/usr/bin/env node
// Package the built avatars for a release.
//
//   node pipeline/package.mjs [--allow-partial] [--out <dir>]
//
// Reads out/report.json and out/<Name>.<lod>.glb (from `npm run build`) and
// writes out/release/ (or `--out <dir>`):
//
//   rocketbox-threejs-<lod>.zip   one per level: every avatar's .glb at that
//                               level, index.json, LICENSE-ROCKETBOX.md, CREDITS.md
//   rocketbox-threejs-thumbs.zip  the 256 x 144 WebP thumbnails, with the same notices:
//                               the posed ones in out/thumbs-posed/ (from
//                               `node scripts/readme-images.mjs thumbs`), else
//                               the upstream A-pose previews in out/thumbs/
//   rocketbox-threejs-animations.zip
//                               the clip sets from pipeline/build-anims.mjs:
//                               rocketbox-anims-female.glb, -male.glb and
//                               their own index.json, with the same notices
//   index.json                  the manifest: each avatar's id, metadata and
//                               levels with file names, sizes and sha256, the
//                               clip files with sizes and sha256, and (in the
//                               copy next to the zips only) every archive's
//                               size and sha256 and the Node and zlib versions
//                               that packed the release
//
// The zips are deterministic (fixed timestamps, entries sorted by code
// unit, never by locale), deflated; no dependencies beyond Node 22
// (zlib.crc32). The deflated bytes still depend on the zlib bundled with
// Node, so the copy of index.json next to the zips records the Node and zlib
// versions that packed the release. The manifest inside each zip leaves them
// out, so the zips do not differ between Node patch versions whose zlib
// deflates to the same bytes.
//
// A release must be complete: the script refuses (exit 1) when a .glb it
// packs lacks the asset.copyright notice, when report.json
// lists failures or stale avatars (files kept from an earlier build after a
// failed rebuild), when its avatars differ from pipeline/avatars.json, when
// they were built with different face-shape sets, or when out/animations/ is
// missing a clip file or its index.json does not match the files and
// pipeline/clips.json, or when out/thumbs-posed/ lacks an avatar (a release
// never mixes posed and A-pose thumbnails) or holds one older than its
// avatar's mid file or its clip set. `--allow-partial` packages anyway, with
// warnings (and without the animations when they are not usable).
//
// The clip sets go in a zip of their own, not as loose release files: the
// zip carries the licence notices with them like every other archive, and
// their index.json would clash with the release's own index.json as a loose
// file. Unzipped into animations/, it is the layout the demo and
// clipSetUrl() expect.

import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, readdirSync, realpathSync, statSync, unlinkSync, writeFileSync } from 'node:fs';
import { basename, dirname, isAbsolute, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { crc32, deflateRawSync } from 'node:zlib';
import { copyrightProblem, LICENSE, requireCopyright } from './copyright.mjs';
import { checkId, inside } from './paths.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const OUT = join(ROOT, 'out');
const NOTICES = ['LICENSE-ROCKETBOX.md', 'CREDITS.md'];
const PREFIX = 'rocketbox-threejs';
const ANIMATIONS = join(OUT, 'animations');
const SKELETONS = ['female', 'male'];
const POSED_THUMBS = join(OUT, 'thumbs-posed');

const sha256 = (buf) => createHash('sha256').update(buf).digest('hex');

// A minimal zip writer: deflate (or store when that is not smaller), no zip64
// (each archive must stay under 4 GB), DOS time fixed at 1980-01-01. Entries
// are sorted by code unit (< on strings), not localeCompare: a locale sort
// (cs_CZ puts "Chef" after "Fire") would change the archive bytes, and so
// its sha256, with the machine's locale.
export function zip(entries) {
  const locals = [];
  const centrals = [];
  let offset = 0;
  for (const { name, data } of [...entries].sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0))) {
    const nameBuf = Buffer.from(name, 'utf8');
    const deflated = deflateRawSync(data, { level: 9 });
    const stored = deflated.length >= data.length;
    const body = stored ? data : deflated;
    const crc = crc32(data);
    const header = (central) => {
      const h = Buffer.alloc(central ? 46 : 30);
      let o = 0;
      h.writeUInt32LE(central ? 0x02014b50 : 0x04034b50, o); o += 4;
      // version made by: 0x03 = Unix in the high byte, so unzip applies the
      // file mode in the external attributes; spec version 2.0 in the low byte
      if (central) { h.writeUInt16LE(0x0314, o); o += 2; }
      h.writeUInt16LE(20, o); o += 2; // version needed
      h.writeUInt16LE(0x0800, o); o += 2; // UTF-8 names
      h.writeUInt16LE(stored ? 0 : 8, o); o += 2;
      h.writeUInt16LE(0, o); o += 2; // time
      h.writeUInt16LE(0x21, o); o += 2; // date 1980-01-01
      h.writeUInt32LE(crc, o); o += 4;
      h.writeUInt32LE(body.length, o); o += 4;
      h.writeUInt32LE(data.length, o); o += 4;
      h.writeUInt16LE(nameBuf.length, o); o += 2;
      h.writeUInt16LE(0, o); o += 2; // extra
      if (central) {
        h.writeUInt16LE(0, o); o += 2; // comment
        h.writeUInt16LE(0, o); o += 2; // disk
        h.writeUInt16LE(0, o); o += 2; // internal attributes
        h.writeUInt32LE((0o100644 << 16) >>> 0, o); o += 4; // external: a regular file
        h.writeUInt32LE(offset, o);
      }
      return h;
    };
    const local = Buffer.concat([header(false), nameBuf, body]);
    centrals.push(Buffer.concat([header(true), nameBuf]));
    locals.push(local);
    offset += local.length;
    if (offset > 0xffffffff) throw new Error('zip over 4 GB: needs zip64');
  }
  const central = Buffer.concat(centrals);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(centrals.length, 8);
  end.writeUInt16LE(centrals.length, 10);
  end.writeUInt32LE(central.length, 12);
  end.writeUInt32LE(offset, 16);
  return Buffer.concat([...locals, central, end]);
}

// Reasons the report is not a complete release; empty when it is.
function incomplete(report, catalogue) {
  const problems = [];
  if (report.failed?.length) {
    problems.push(`${report.failed.length} avatar(s) failed to build: ${report.failed.map((f) => f.name).join(', ')}`);
  }
  if (report.stale?.length) {
    problems.push(
      `${report.stale.length} avatar(s) are stale (a rebuild failed, or the levels are older than the export, ` +
        `so the files in out/ are from an earlier build): ${report.stale.map((f) => f.name).join(', ')}`,
    );
  }
  const built = new Set(report.avatars.map((a) => a.name));
  const listed = new Set(catalogue.avatars.map((a) => a.id));
  const missing = [...listed].filter((id) => !built.has(id));
  const extra = [...built].filter((id) => !listed.has(id));
  if (report.avatars.length !== catalogue.avatars.length || missing.length || extra.length) {
    problems.push(
      `report.json has ${report.avatars.length} avatars, pipeline/avatars.json ${catalogue.avatars.length}` +
        (missing.length ? `; not built: ${missing.join(', ')}` : '') +
        (extra.length ? `; not in the catalogue: ${extra.join(', ')}` : ''),
    );
  }
  const sets = new Set(report.avatars.map((a) => JSON.stringify(a.morphs)));
  if (report.morphs === 'mixed' || sets.size > 1) {
    problems.push(`the avatars were built with different --morphs sets: ${[...sets].join(' ')}`);
  }
  return problems;
}

// Where each avatar's thumbnail comes from: out/thumbs-posed/<Name>.webp when
// that folder exists, else the build's out/<thumbnail>. In the zip and in
// index.json it is thumbs/<Name>.webp either way. { source, problems }.
function thumbnails(report) {
  if (!existsSync(POSED_THUMBS)) {
    return {
      source: (a) => (a.thumbnail ? inside(OUT, a.thumbnail) : null),
      problems: ['no out/thumbs-posed/: the thumbnails are the upstream A-pose previews (run `node scripts/readme-images.mjs thumbs`)'],
    };
  }
  const posed = (a) => inside(POSED_THUMBS, `${a.name}.webp`);
  const missing = report.avatars.filter((a) => !existsSync(posed(a))).map((a) => a.name);
  // A posed thumbnail is rendered from two inputs: the avatar's mid file and
  // the idle_breathe clip of its clip set. One older than either input was
  // rendered from an earlier build: packaging it would ship the old picture.
  // Name the newer input, so a rebuild of out/animations/ alone is not
  // mistaken for an avatar rebuild.
  const olderThan = (a, input) =>
    existsSync(posed(a)) && input && existsSync(input) && statSync(posed(a)).mtimeMs < statSync(input).mtimeMs;
  const stale = report.avatars
    .filter((a) => olderThan(a, a.lods?.mid?.file ? inside(OUT, a.lods.mid.file) : null))
    .map((a) => a.name);
  // These four are built on the male skeleton (docs/phase3.md), so
  // scripts/readme-images/stage.js renders them with the male clip set;
  // everyone else, children included, uses the set of their gender.
  const maleSkeleton = new Set(['Police_Female_01', 'Fire_Female_01', 'Fire_Female_02', 'Fire_Female_03']);
  const staleClip = Object.fromEntries(SKELETONS.map((skeleton) => [skeleton, []]));
  for (const a of report.avatars) {
    const skeleton = maleSkeleton.has(a.name) ? 'male' : a.gender;
    if (!SKELETONS.includes(skeleton)) continue;
    if (olderThan(a, join(ANIMATIONS, `rocketbox-anims-${skeleton}.glb`))) staleClip[skeleton].push(a.name);
  }
  const problems = [];
  if (missing.length) problems.push(`out/thumbs-posed/ has no thumbnail for ${missing.join(', ')}`);
  if (stale.length) {
    problems.push(
      `out/thumbs-posed/ is older than the mid file for ${stale.join(', ')} (or the times were lost in a copy of out/): run \`node scripts/readme-images.mjs thumbs\` again`,
    );
  }
  for (const skeleton of SKELETONS) {
    if (staleClip[skeleton].length) {
      problems.push(
        `out/thumbs-posed/ is older than out/animations/rocketbox-anims-${skeleton}.glb for ${staleClip[skeleton].join(', ')} (or the times were lost in a copy of out/): run \`node scripts/readme-images.mjs thumbs\` again`,
      );
    }
  }
  return {
    source: (a) => (existsSync(posed(a)) ? posed(a) : null),
    problems,
  };
}

// The clip sets in out/animations/, checked against their index.json and
// pipeline/clips.json: { files, info, problems }. files is null when a
// problem makes them unusable.
function animations() {
  const problems = [];
  const indexFile = join(ANIMATIONS, 'index.json');
  if (!existsSync(indexFile)) {
    return { files: null, info: null, problems: ['no out/animations/index.json: run `node pipeline/build-anims.mjs` first'] };
  }
  const indexData = readFileSync(indexFile);
  let index;
  try {
    index = JSON.parse(indexData.toString('utf8'));
  } catch (err) {
    return { files: null, info: null, problems: [`out/animations/index.json does not parse: ${err.message}`] };
  }
  const files = [];
  const listed = [];
  for (const skeleton of SKELETONS) {
    const s = index.skeletons?.[skeleton];
    if (!s) {
      problems.push(`out/animations/index.json has no ${skeleton} skeleton`);
      continue;
    }
    const name = `rocketbox-anims-${skeleton}.glb`;
    if (s.file !== name) problems.push(`out/animations/index.json names the ${skeleton} file ${s.file}, not ${name}`);
    const path = join(ANIMATIONS, name);
    if (!existsSync(path)) {
      problems.push(`out/animations/${name} is missing`);
      continue;
    }
    const data = readFileSync(path);
    const notice = copyrightProblem(`out/animations/${name}`, data, 'node pipeline/build-anims.mjs --pack-only');
    if (notice) problems.push(notice);
    if (data.length !== s.bytes) problems.push(`out/animations/${name} is ${data.length} bytes, its index.json says ${s.bytes}`);
    files.push({ name, data });
    listed.push({ file: name, skeleton, rig: s.rig, bytes: data.length, gzipBytes: s.gzipBytes, sha256: sha256(data) });
  }
  const shortlist = JSON.parse(readFileSync(join(ROOT, 'pipeline', 'clips.json'), 'utf8')).clips.map((c) => c.name);
  const names = (index.clips ?? []).map((c) => c.name);
  const missing = shortlist.filter((n) => !names.includes(n));
  const extra = names.filter((n) => !shortlist.includes(n));
  if (missing.length || extra.length || names.length !== shortlist.length) {
    problems.push(
      `out/animations/index.json has ${names.length} clips, pipeline/clips.json ${shortlist.length}` +
        (missing.length ? `; not built: ${missing.join(', ')}` : '') +
        (extra.length ? `; not in clips.json: ${extra.join(', ')}` : ''),
    );
  }
  for (const c of index.clips ?? []) {
    const without = SKELETONS.filter((k) => typeof c.duration?.[k] !== 'number');
    if (without.length) problems.push(`clip ${c.name} has no ${without.join(' or ')} take in out/animations/index.json`);
  }
  if (problems.length) return { files: null, info: null, problems };
  files.push({ name: 'index.json', data: indexData });
  listed.push({ file: 'index.json', bytes: indexData.length, sha256: sha256(indexData) });
  const info = {
    archive: `${PREFIX}-animations.zip`,
    fps: index.fps,
    sourceBytes: index.sourceBytes,
    clips: names,
    files: listed,
  };
  return { files, info, problems };
}

// `path` with symlinks resolved as far as it exists, so a link to out/ or to
// the repository root is recognised as one. The native realpath also gives
// the folder's real casing, so `--out OUT` is recognised as out/ on a
// case-insensitive disk instead of falling through to the content check.
function canonical(path) {
  if (existsSync(path)) return realpathSync.native(path);
  const parent = dirname(path);
  return parent === path ? path : join(canonical(parent), basename(path));
}

// True when `path` is `ancestor` itself or inside it.
function within(ancestor, path) {
  const rel = relative(ancestor, path);
  return rel === '' || (rel !== '..' && !rel.startsWith(`..${sep}`) && !isAbsolute(rel));
}

// The entries of the release folder, after checking that emptying it can only
// remove an earlier release: never out/, the repository root or a parent of
// either, and a non-empty folder only when its index.json is this packager's
// manifest (its `name`) and every entry is a file the packager writes (the
// manifest, the notices, a `rocketbox-threejs-<level>.zip`). Anything else
// is refused before a file is touched, so a mistyped `--out` cannot empty an
// unrelated folder that happens to hold an index.json. The files a file
// manager drops in a folder it opens (.DS_Store and friends) are the one
// exception: they are skipped in the scan and left alone, so opening an
// earlier release in Finder does not make every later run refuse it.
const FILE_MANAGER_FILES = new Set(['.DS_Store', 'Thumbs.db', 'desktop.ini']);

function checkReleaseDir(release) {
  const target = canonical(release);
  // The root first: it is also a parent of out/, and the message should
  // name the folder the target actually is.
  for (const [path, what] of [[ROOT, 'the repository root'], [OUT, 'out/']]) {
    if (within(target, canonical(path))) {
      throw new Error(`${release} is ${what} or a parent of it: not emptying it`);
    }
  }
  if (!existsSync(release)) return [];
  if (!statSync(release).isDirectory()) throw new Error(`${release} is not a folder: not emptying it`);
  const entries = readdirSync(release).filter((entry) => !FILE_MANAGER_FILES.has(entry));
  if (!entries.length) return entries;
  const refuse = (why) => {
    throw new Error(`${release} is not empty and ${why}: not emptying it`);
  };
  let manifest;
  try {
    manifest = JSON.parse(readFileSync(join(release, 'index.json'), 'utf8'));
  } catch {
    refuse('holds no readable release manifest (index.json)');
  }
  if (manifest?.name !== PREFIX) refuse(`its index.json is not a ${PREFIX} release manifest`);
  const written = new RegExp(`^${PREFIX}-[\\w-]+\\.zip$`);
  for (const entry of entries) {
    if (entry !== 'index.json' && !NOTICES.includes(entry) && !written.test(entry)) {
      refuse(`holds ${entry}, which the packager does not write`);
    }
    if (!statSync(join(release, entry)).isFile()) refuse(`holds ${entry}, which is not a file`);
  }
  return entries;
}

const USAGE = `Usage: node pipeline/package.mjs [options]

Assemble release assets and manifest from out/.
--out <dir>      Output folder for release files (default: out/release).
--allow-partial  Package even if some avatars failed or are missing.
--help, -h       Show this message without reading or writing.`;

function parseArgs(argv) {
  const args = { allowPartial: false, release: join(OUT, 'release'), help: false };
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === '--help' || argv[i] === '-h') args.help = true;
    else if (argv[i] === '--allow-partial') args.allowPartial = true;
    else if (argv[i] === '--out') {
      if (i + 1 >= argv.length || argv[i + 1].startsWith('-')) {
        throw new Error('--out requires a value (see --help)');
      }
      args.release = resolve(argv[++i]);
    } else throw new Error(`unknown argument ${argv[i]} (see --help)`);
  }
  return args;
}

function main() {
  const { allowPartial, release: RELEASE, help } = parseArgs(process.argv.slice(2));
  if (help) {
    console.log(USAGE);
    return;
  }
  // Checked before anything is read or written: a refused folder loses nothing.
  const earlier = checkReleaseDir(RELEASE);
  const reportFile = join(OUT, 'report.json');
  if (!existsSync(reportFile)) throw new Error('no out/report.json: run `npm run build` first');
  let report;
  try {
    report = JSON.parse(readFileSync(reportFile, 'utf8'));
  } catch (err) {
    throw new Error(`out/report.json cannot be read (${err.message}): run \`npm run build\` again`, { cause: err });
  }
  const catalogue = JSON.parse(readFileSync(join(ROOT, 'pipeline', 'avatars.json'), 'utf8'));
  const anims = animations();
  const thumbs = thumbnails(report);
  const problems = [...incomplete(report, catalogue), ...anims.problems];
  if (existsSync(POSED_THUMBS)) problems.push(...thumbs.problems);
  else for (const p of thumbs.problems) console.warn(`warning: ${p}`);
  if (problems.length) {
    for (const p of problems) console.error(`${allowPartial ? 'warning' : 'error'}: ${p}`);
    if (!allowPartial) {
      console.error('Not packaging an incomplete release. Rebuild, or pass --allow-partial to package what is there.');
      process.exit(1);
    }
  }
  const pkg = JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8'));
  const notices = NOTICES.map((name) => ({ name, data: readFileSync(join(ROOT, name)) }));
  const levels = Object.keys(report.lods);

  const index = {
    name: PREFIX,
    version: pkg.version,
    upstream: { repository: report.upstream.repository, commit: report.upstream.commit },
    copyright: report.copyright,
    license: LICENSE,
    textureFormat: report.textureFormat,
    extensions: [...new Set(report.avatars.flatMap((a) => Object.values(a.lods).flatMap((l) => l.extensions)))].sort(),
    levels: Object.fromEntries(levels.map((lod) => [lod, {
      ...report.lods[lod],
      morphs: report.lods[lod].morphs ?? report.morphs,
      archive: `${PREFIX}-${lod}.zip`,
    }])),
    ...(anims.info ? { animations: anims.info } : {}),
    avatars: [],
  };

  const files = Object.fromEntries(levels.map((lod) => [lod, []]));
  const thumbEntries = [];
  for (const a of report.avatars) {
    checkId(a.name);
    const entry = {
      id: a.name,
      category: a.category,
      gender: a.gender,
      age: a.age,
      profession: a.profession,
      bones: a.raw.bones,
      thumbnail: null,
      levels: {},
    };
    const thumb = thumbs.source(a);
    if (thumb && existsSync(thumb)) {
      const data = readFileSync(thumb);
      const file = `thumbs/${a.name}.webp`;
      entry.thumbnail = { file, bytes: data.length, sha256: sha256(data) };
      thumbEntries.push({ name: file, data });
    }
    for (const lod of levels) {
      const s = a.lods[lod];
      const data = readFileSync(inside(OUT, s.file));
      requireCopyright(s.file, data, 'npm run build');
      if (data.length !== s.bytes) throw new Error(`${s.file} changed since the build (${data.length} bytes, report says ${s.bytes})`);
      entry.levels[lod] = {
        file: s.file,
        bytes: s.bytes,
        gzipBytes: s.gzipBytes,
        sha256: sha256(data),
        triangles: s.triangles,
        vertices: s.vertices,
        morphTargets: s.morphTargets,
        textures: s.textures.length,
      };
      files[lod].push({ name: s.file, data });
    }
    index.avatars.push(entry);
  }

  // Only the earlier release's own files go (checkReleaseDir listed them);
  // the folder itself, and anything put in it since, stays.
  mkdirSync(RELEASE, { recursive: true });
  for (const entry of earlier) unlinkSync(join(RELEASE, entry));
  // The manifest inside each zip lists the avatars; archive sizes and hashes
  // and the Node and zlib versions are only in the copy next to the zips (a
  // zip can't hash itself, and the versions would make every zip differ
  // between Node patch versions even when zlib deflates to the same bytes).
  const inner = Buffer.from(`${JSON.stringify(index, null, 2)}\n`);
  const archives = {};
  const parts = [...Object.entries(files), ['thumbs', thumbEntries]];
  if (anims.files) parts.push(['animations', anims.files]);
  for (const [lod, entries] of parts) {
    const name = `${PREFIX}-${lod}.zip`;
    const t0 = Date.now();
    // The animations zip carries the clips' own index.json (in its entries),
    // the layout of out/animations/; the other zips carry the manifest.
    const manifest = lod === 'animations' ? [] : [{ name: 'index.json', data: inner }];
    const data = zip([...entries, ...notices, ...manifest]);
    writeFileSync(join(RELEASE, name), data);
    archives[lod] = { file: name, bytes: data.length, sha256: sha256(data), entries: entries.length };
    console.log(`${name.padEnd(34)} ${(data.length / 2 ** 20).toFixed(1).padStart(7)} MB  ${entries.length} files  ${((Date.now() - t0) / 1000).toFixed(1)} s`);
  }
  index.archives = archives;
  index.nodeVersion = process.version;
  index.zlibVersion = process.versions.zlib;
  writeFileSync(join(RELEASE, 'index.json'), `${JSON.stringify(index, null, 2)}\n`);
  for (const n of notices) writeFileSync(join(RELEASE, n.name), n.data);
  const clipNote = anims.info ? `, ${anims.info.clips.length} clips per skeleton` : ', no animations';
  console.log(`wrote ${RELEASE.startsWith(ROOT) ? RELEASE.slice(ROOT.length + 1) : RELEASE}/ (${index.avatars.length} avatars, levels ${levels.join(', ')}${clipNote})`);
}

// Run as a command, not imported. Both paths are resolved with realpathSync:
// a checkout may sit behind a symlink (on macOS the temp folder does,
// /var -> /private/var), and comparing a symlinked argv[1] with the module's
// real path would silently do nothing and exit 0. argv[1] may also be
// undefined or name no file (a REPL, an import from a test): then this module
// was imported, and importing it must stay side-effect-free.
function isMain() {
  try {
    return process.argv[1] !== undefined && realpathSync(process.argv[1]) === realpathSync(fileURLToPath(import.meta.url));
  } catch {
    return false;
  }
}

if (isMain()) {
  try {
    main();
  } catch (err) {
    console.error(err instanceof Error ? err.message : err);
    process.exit(1);
  }
}
