#!/usr/bin/env node
// Download the upstream Rocketbox avatar sources listed in pipeline/avatars.json
// (body and facial FBX, TGA textures, PNG preview) at the pinned commit.
//
//   node pipeline/download.mjs [--only Female_Adult_01] [--category adults] [--jobs 6]
//   node pipeline/download.mjs --check          # verify what is in cache/, download nothing
//   node pipeline/download.mjs --no-space-check # skip the free-space check below
//
// Output: cache/<Category>/<Name>/{Export/*.fbx, Textures/*.tga, <Name>.png},
// laid out as upstream. Each file is written to `<file>.part`, its size and
// content hash are checked against the catalogue, then it is renamed.
// Resumable: a file already in cache/ is skipped when its size and hash match,
// and downloaded again when they do not. The hash is the git blob sha1
// (sha1 of "blob <size>\0" + content) or, for a file in Git LFS, the sha256 of
// the content (`lfsOid`). Failed requests are retried with backoff from
// raw.githubusercontent.com; media.githubusercontent.com (the Git LFS host)
// is tried only for a file with an `lfsOid`. Local errors are not retried,
// and the free space is compared with the bytes still to download (by size
// alone) first; --no-space-check skips that comparison, for a volume whose
// purgeable space the check cannot see.
// The animations are not downloaded.

import { createHash } from 'node:crypto';
import { createReadStream, readFileSync } from 'node:fs';
import { mkdir, stat } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { assertFreeSpace, downloadFile, pendingBytes, topLevelError } from './download-file.mjs';
import { checkId, inside, isMain } from './paths.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const CACHE = join(ROOT, 'cache');
const catalogue = JSON.parse(readFileSync(join(ROOT, 'pipeline', 'avatars.json'), 'utf8'));
const { repository, commit } = catalogue;
const HOSTS = [
  `https://raw.githubusercontent.com/${repository}/${commit}/`,
  `https://media.githubusercontent.com/media/${repository}/${commit}/`,
];

const USAGE = `Usage: node pipeline/download.mjs [options]

Download avatar source assets into cache/.
--only <id>        Download a single avatar by id.
--category <name>  Download only avatars in this category.
--jobs <n>         Parallel downloads (default: 6).
--check            Verify cached files without downloading.
--no-space-check   Skip free disk space check.
--help, -h         Show this message without reading or writing.`;

function requireValue(argv, i, flag) {
  if (i + 1 >= argv.length || argv[i + 1].startsWith('-')) {
    throw new Error(`${flag} requires a value (see --help)`);
  }
  return argv[i + 1];
}

function parseArgs(argv) {
  const args = { only: null, category: null, jobs: 6, check: false, noSpaceCheck: false, help: false };
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === '--help' || argv[i] === '-h') args.help = true;
    else if (argv[i] === '--only') args.only = checkId(requireValue(argv, i++, '--only'));
    else if (argv[i] === '--check') args.check = true;
    else if (argv[i] === '--no-space-check') args.noSpaceCheck = true;
    else if (argv[i] === '--category') args.category = requireValue(argv, i++, '--category').toLowerCase();
    else if (argv[i] === '--jobs') args.jobs = Math.max(1, Number(requireValue(argv, i++, '--jobs')) || 1);
    else throw new Error(`unknown argument ${argv[i]} (see --help)`);
  }
  return args;
}

// Every file of an avatar, as { url path, local path, size, hash }. The id and
// every local path are checked: nothing outside cache/ is ever written.
export function avatarFiles(avatar) {
  checkId(avatar.id);
  if (!avatar.path.startsWith('Assets/Avatars/')) throw new Error(`unexpected avatar path ${avatar.path}`);
  const folder = avatar.path.slice('Assets/Avatars/'.length);
  const files = [avatar.body, avatar.facial, avatar.thumbnail].filter(Boolean)
    .map((f) => ({ rel: f.path, size: f.size, sha: f.sha, lfsOid: f.lfsOid }));
  for (const t of avatar.textures) files.push({ rel: `Textures/${t.file}`, size: t.size, sha: t.sha, lfsOid: t.lfsOid });
  return files.map((f) => ({
    remote: `${avatar.path}/${f.rel}`,
    local: inside(CACHE, folder, f.rel),
    size: f.size,
    lfsOid: f.lfsOid,
    hash: f.lfsOid ? { algorithm: 'sha256', expected: f.lfsOid, git: false }
      : f.sha ? { algorithm: 'sha1', expected: f.sha, git: true }
        : null,
  }));
}

// The file's content hash as the catalogue records it; null when the catalogue
// has none (an avatars.json written before hashes were added).
export async function hashFile(path, file) {
  if (!file.hash) return null;
  const h = createHash(file.hash.algorithm);
  if (file.hash.git) h.update(`blob ${file.size}\0`);
  for await (const chunk of createReadStream(path)) h.update(chunk);
  return h.digest('hex');
}

// Throws unless the file at `path` has the catalogue's size and hash.
async function verify(path, file) {
  const got = await sizeOf(path);
  if (got !== file.size) throw new Error(`size ${got}, expected ${file.size}: ${file.remote}`);
  const hash = await hashFile(path, file);
  if (hash !== null && hash !== file.hash.expected) {
    throw new Error(`${file.hash.algorithm} ${hash}, expected ${file.hash.expected}: ${file.remote}`);
  }
}

const isValid = (path, file) => verify(path, file).then(() => true, () => false);

async function sizeOf(path) {
  try {
    return (await stat(path)).size;
  } catch {
    return -1;
  }
}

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

// GB of 2^30 bytes, as the docs give them.
const gb = (n) => `${(n / 2 ** 30).toFixed(2)} GB`;

// --check: hash every selected file in cache/; download nothing.
async function check(files, jobs) {
  const counts = { ok: 0, missing: 0, bad: 0 };
  const t0 = Date.now();
  await mapLimit(files, jobs, async (file) => {
    if ((await sizeOf(file.local)) < 0) {
      counts.missing++;
      console.error(`  missing: ${file.remote}`);
      return;
    }
    try {
      await verify(file.local, file);
      counts.ok++;
    } catch (err) {
      counts.bad++;
      console.error(`  mismatch: ${err.message}`);
    }
  });
  console.log(`checked ${files.length} files in ${((Date.now() - t0) / 1000).toFixed(0)} s: ${counts.ok} match, ${counts.bad} differ, ${counts.missing} missing`);
  if (counts.bad || counts.missing) process.exitCode = 1;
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
  const avatars = catalogue.avatars
    .filter((a) => !args.only || a.id === args.only)
    .filter((a) => !args.category || a.category === args.category);
  if (!avatars.length) throw new Error('no avatar matches the filters');
  const files = avatars.flatMap(avatarFiles);
  const total = files.reduce((s, f) => s + f.size, 0);
  const unhashed = files.filter((f) => !f.hash).length;
  console.log(`${avatars.length} avatars, ${files.length} files, ${gb(total)}`);
  if (unhashed) console.warn(`warning: ${unhashed} files have no hash in avatars.json (run pipeline/catalog.mjs); only their size is checked`);
  if (args.check) return check(files, args.jobs);
  await mkdir(CACHE, { recursive: true });
  await assertFreeSpace(CACHE, await pendingBytes(files), { skip: args.noSpaceCheck });

  let done = 0;
  let bytes = 0;
  const counts = { skipped: 0, downloaded: 0 };
  const failed = [];
  const t0 = Date.now();
  await mapLimit(files, args.jobs, async (file) => {
    try {
      counts[await downloadFile(file, { hosts: HOSTS, verify, isValid })]++;
    } catch (err) {
      failed.push({ file: file.remote, error: String(err.message ?? err) });
    }
    done++;
    bytes += file.size;
    if (done % 25 === 0 || done === files.length) {
      const s = (Date.now() - t0) / 1000;
      console.log(`${done}/${files.length} files, ${gb(bytes)}, ${s.toFixed(0)} s`);
    }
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
