#!/usr/bin/env node
// Download the shortlisted Rocketbox animation FBX files (pipeline/clips.json,
// the shortlist of docs/catalog.md), the female and the male clip of each, at
// the commit pinned in pipeline/animations.json.
//
//   node pipeline/download-anims.mjs [--only walk] [--jobs 4]
//   node pipeline/download-anims.mjs --check          # verify cache/Animations, download nothing
//   node pipeline/download-anims.mjs --no-space-check # skip the free-space check below
//
// Output: cache/Animations/<variant>/<f|m>_<clip>.max.fbx (variant is static,
// xy or xyz). Resumable: a file whose size and content hash match
// animations.json is skipped, and downloaded again when they do not. The hash
// is the git blob sha1 (sha1 of "blob <size>\0" + content), as for the
// avatars. Each file is written to `<file>.part`, its size and hash checked,
// then renamed; failed requests are retried with backoff from
// raw.githubusercontent.com (no animation file is in Git LFS, so the LFS
// host is never tried). Local errors are not retried, and the free space
// is compared with the bytes still to download (by size alone) first;
// --no-space-check skips that comparison, for a volume whose purgeable
// space the check cannot see. Ids, variants and file names from
// animations.json are checked, so nothing is written outside
// cache/Animations.

import { readFileSync } from 'node:fs';
import { mkdir, stat } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { assertFreeSpace, downloadFile, pendingBytes, topLevelError } from './download-file.mjs';
import { hashFile } from './download.mjs';
import { checkId, inside, isMain } from './paths.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const CACHE = join(ROOT, 'cache', 'Animations');
const catalogue = JSON.parse(readFileSync(join(ROOT, 'pipeline', 'animations.json'), 'utf8'));
const shortlist = JSON.parse(readFileSync(join(ROOT, 'pipeline', 'clips.json'), 'utf8'));
const { repository, commit } = catalogue;
const HOSTS = [
  `https://raw.githubusercontent.com/${repository}/${commit}/`,
  `https://media.githubusercontent.com/media/${repository}/${commit}/`,
];
export const SKELETONS = { female: 'f', male: 'm' };

const USAGE = `Usage: node pipeline/download-anims.mjs [options]

Download animation FBX files into cache/.
--only <clip>     Download a single animation clip.
--jobs <n>        Parallel downloads (default: 4).
--check           Verify cached files without downloading.
--no-space-check  Skip free disk space check.
--help, -h        Show this message without reading or writing.`;

function requireValue(argv, i, flag) {
  if (i + 1 >= argv.length || argv[i + 1].startsWith('-')) {
    throw new Error(`${flag} requires a value (see --help)`);
  }
  return argv[i + 1];
}

function parseArgs(argv) {
  const args = { only: null, jobs: 4, check: false, noSpaceCheck: false, help: false };
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === '--help' || argv[i] === '-h') args.help = true;
    else if (argv[i] === '--only') args.only = requireValue(argv, i++, '--only');
    else if (argv[i] === '--check') args.check = true;
    else if (argv[i] === '--no-space-check') args.noSpaceCheck = true;
    else if (argv[i] === '--jobs') args.jobs = Math.max(1, Number(requireValue(argv, i++, '--jobs')) || 1);
    else throw new Error(`unknown argument ${argv[i]} (see --help)`);
  }
  return args;
}

/** Every catalogue entry by id (f_walk_neutral_01), with its variant and folder. */
function catalogueById(cat) {
  const byId = new Map();
  for (const v of cat.variants) {
    for (const f of v.files) byId.set(f.id, { ...f, variant: v.variant, folder: v.folder });
  }
  return byId;
}

/**
 * The FBX files of the shortlist: one per clip and skeleton, as
 * { clip, skeleton, variant, remote, local, size, hash }. Throws when a clip
 * is not in the catalogue, so a typo in clips.json fails loudly, and when an
 * id, variant, folder or file name would lead outside cache/Animations.
 */
export function animationFiles(clips = shortlist.clips, cat = catalogue) {
  const byId = catalogueById(cat);
  const files = [];
  for (const clip of clips) {
    for (const [skeleton, prefix] of Object.entries(SKELETONS)) {
      const id = checkId(`${prefix}_${clip.source}`, 'animation id');
      const entry = byId.get(id);
      if (!entry) throw new Error(`${id} is not in animations.json`);
      checkId(entry.variant, 'animation variant');
      if (entry.file !== `${id}.max.fbx` && entry.file !== `${id}.fbx`) {
        throw new Error(`unexpected file name ${JSON.stringify(entry.file)} for ${id}`);
      }
      if (!/^Assets\/Animations\/[\w-]+$/.test(entry.folder)) {
        throw new Error(`unexpected animation folder ${JSON.stringify(entry.folder)}`);
      }
      files.push({
        clip,
        skeleton,
        variant: entry.variant,
        remote: `${entry.folder}/${entry.file}`,
        local: inside(CACHE, entry.variant, entry.file),
        size: entry.size,
        hash: entry.sha ? { algorithm: 'sha1', expected: entry.sha, git: true } : null,
      });
    }
  }
  return files;
}

async function sizeOf(path) {
  try {
    return (await stat(path)).size;
  } catch {
    return -1;
  }
}

// Throws unless the file at `path` has the catalogue's size and content hash.
export async function verify(path, file) {
  const got = await sizeOf(path);
  if (got !== file.size) throw new Error(`size ${got}, expected ${file.size}: ${file.remote}`);
  if (!file.hash) throw new Error(`no content hash in animations.json for ${file.remote}: node pipeline/catalog.mjs`);
  const hash = await hashFile(path, file);
  if (hash !== file.hash.expected) {
    throw new Error(`${file.hash.algorithm} ${hash}, expected ${file.hash.expected}: ${file.remote}`);
  }
}

const isValid = (path, file) => verify(path, file).then(() => true, () => false);

async function mapLimit(items, limit, fn) {
  let next = 0;
  const workers = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (next < items.length) {
      const i = next++;
      await fn(items[i], i);
    }
  });
  await Promise.all(workers);
}

async function main() {
  let args;
  try {
    args = parseArgs(process.argv.slice(2));
  } catch (err) {
    console.error(err instanceof Error ? err.message : err);
    process.exit(1);
  }
  if (args.help) {
    console.log(USAGE);
    return;
  }
  const clips = shortlist.clips.filter((c) => !args.only || c.name === args.only || c.source === args.only);
  if (!clips.length) throw new Error('no clip matches --only');
  const files = animationFiles(clips);
  const total = files.reduce((s, f) => s + f.size, 0);
  console.log(`${clips.length} clips, ${files.length} files, ${(total / 1e6).toFixed(1)} MB`);

  if (args.check) {
    const bad = [];
    for (const file of files) {
      try {
        await verify(file.local, file);
      } catch (err) {
        bad.push(String(err.message ?? err));
      }
    }
    console.log(`checked ${files.length} files: ${files.length - bad.length} match, ${bad.length} do not`);
    for (const b of bad) console.error(`  ${b}`);
    if (bad.length) process.exit(1);
    return;
  }

  await mkdir(CACHE, { recursive: true });
  await assertFreeSpace(CACHE, await pendingBytes(files), { skip: args.noSpaceCheck });
  const counts = { skipped: 0, downloaded: 0 };
  const failed = [];
  let done = 0;
  await mapLimit(files, args.jobs, async (file) => {
    try {
      counts[await downloadFile(file, { hosts: HOSTS, verify, isValid })]++;
    } catch (err) {
      failed.push({ file: file.remote, error: String(err.message ?? err) });
    }
    done++;
    if (done % 10 === 0 || done === files.length) console.log(`${done}/${files.length} files`);
  });
  console.log(`downloaded ${counts.downloaded}, already there ${counts.skipped}, failed ${failed.length}`);
  for (const f of failed) console.error(`  failed: ${f.file}: ${f.error}`);
  if (failed.length) process.exit(1);
}

if (isMain(import.meta.url)) {
  main().catch((err) => {
    console.error(topLevelError(err));
    process.exit(1);
  });
}
