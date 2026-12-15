#!/usr/bin/env node
// What the demo's browser checks share when they run without out/: a static
// server for the built demo (dist/) with the fixture avatars (demo/fixture/)
// where the page looks for its avatars, the browser flags for a machine with
// or without a GPU, and the reading of a canvas's pixels.
//
//   node demo/test-site.mjs [--avatars <n|all>] [--port <n>]
//                                    serves until Ctrl-C, prints the URL
//   node demo/test-site.mjs [--avatars <n|all>] -- <command> [args]
//                                    serves, runs the command with DEMO_URL
//                                    set to the site, exits with its code
//
// The second form runs a check that takes DEMO_URL and finds its avatars on
// the page on the fixture, as it is:
//
//   node demo/test-site.mjs -- npm run demo:test:retry
//   node demo/test-site.mjs --avatars all -- npm run demo:test:scroll
//
// The fixture has two avatars. `--avatars` makes the gallery long: the first
// n avatars of pipeline/avatars.json (`all`: the whole catalogue), each one
// the fixture's female or male files under its own name. The list is made in
// memory when the server starts; nothing is written.
//
// Needs dist/ from `npm run demo:build`.

import { spawn } from 'node:child_process';
import { createReadStream, existsSync, readFileSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { dirname, extname, join, resolve, sep } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { slimGalleryReport } from './gallery-report.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(HERE, '..');

/** The committed avatar set (demo/make-fixture.mjs): the layout of out/. */
export const FIXTURE = join(HERE, 'fixture');
/** Where `npm run demo:build` writes the site. */
export const DIST = join(ROOT, 'dist');
/** The path GitHub Pages serves the demo under: the site is served there too, not at the root. */
export const SITE_PATH = '/rocketbox-threejs/';

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.md': 'text/markdown; charset=utf-8',
  '.glb': 'model/gltf-binary',
  '.webp': 'image/webp',
  '.jpg': 'image/jpeg',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.wasm': 'application/wasm',
};

/** A request path under `prefix`, decoded and without its query: `thumbs/A.webp`. Null outside the prefix. */
function relativePath(prefix, urlPath) {
  let path;
  try {
    path = decodeURIComponent(urlPath.split(/[?#]/)[0]);
  } catch {
    return null;
  }
  if (!path.startsWith(prefix) || path.includes('\0')) return null;
  return path.slice(prefix.length);
}

/**
 * The file a request path names under the first of `roots` that has it, or
 * null: nothing outside the roots, no folders (a folder gives its index.html).
 */
export function resolveFile(roots, prefix, urlPath) {
  const rel = relativePath(prefix, urlPath);
  if (rel === null) return null;
  for (const root of roots) {
    const base = resolve(root);
    let file = resolve(base, rel);
    if (file !== base && !file.startsWith(base + sep)) return null;
    if (existsSync(file) && statSync(file).isDirectory()) file = join(file, 'index.html');
    if (existsSync(file) && statSync(file).isFile()) return file;
  }
  return null;
}

/**
 * Serves static files on a free local port. `roots` are folders, searched in
 * order; `prefix` is the path they are served under. `virtual(path)`, asked
 * first with the path under the prefix, answers with `{ file }` (any file) or
 * `{ body, type }`, or null to leave it to the roots. Resolves with
 * `{ url, requests, close }`: `requests` lists every answer as `{ path, status }`.
 */
export function serveStatic({ roots, prefix = '/', port = 0, host = '127.0.0.1', virtual = null }) {
  if (!prefix.startsWith('/') || !prefix.endsWith('/')) throw new Error(`prefix must start and end with /, got ${prefix}`);
  const requests = [];
  const server = createServer((req, res) => {
    const answer = (status, headers, body) => {
      requests.push({ path: req.url, status });
      res.writeHead(status, { 'Cache-Control': 'no-store', ...headers });
      if (body === undefined || req.method === 'HEAD') res.end();
      else if (typeof body === 'string') res.end(body);
      else body.pipe(res);
    };
    if (req.method !== 'GET' && req.method !== 'HEAD') return answer(405, { Allow: 'GET, HEAD' });
    const rel = relativePath(prefix, req.url ?? '/');
    const made = rel === null ? null : (virtual?.(rel) ?? null);
    if (made && made.body !== undefined) {
      return answer(200, { 'Content-Type': made.type, 'Content-Length': Buffer.byteLength(made.body) }, made.body);
    }
    const file = made ? made.file : resolveFile(roots, prefix, req.url ?? '/');
    if (!file) return answer(404, { 'Content-Type': 'text/plain; charset=utf-8' }, 'Not found\n');
    answer(
      200,
      { 'Content-Type': TYPES[extname(file).toLowerCase()] ?? 'application/octet-stream', 'Content-Length': statSync(file).size },
      createReadStream(file),
    );
  });
  return new Promise((done, fail) => {
    server.once('error', fail);
    server.listen(port, host, () => {
      const address = server.address();
      done({
        url: `http://${host}:${address.port}${prefix}`,
        requests,
        close: () =>
          new Promise((closed) => {
            server.close(() => closed());
            server.closeAllConnections();
          }),
      });
    });
  });
}

/** The fixture's report.json: the avatars and levels the fixture site has. */
export function fixtureReport(fixture = FIXTURE) {
  return JSON.parse(readFileSync(join(fixture, 'report.json'), 'utf8'));
}

/** The pipeline's catalogue: every avatar's id and metadata, in gallery order. */
export function catalogue() {
  return JSON.parse(readFileSync(join(ROOT, 'pipeline', 'avatars.json'), 'utf8')).avatars;
}

/**
 * A long gallery from the fixture's few files: the first `count` avatars of
 * `avatars` (catalogue entries; `'all'` takes every one), each standing on
 * the fixture avatar of its gender. Returns the `report` that lists them
 * (report.json's shape, with the figures of the files they are) and `files`,
 * a Map from each made-up path (`<Name>.<level>.glb`, `thumbs/<Name>.webp`)
 * to the fixture's path. Nothing is written; `report` is a copy.
 */
export function fixtureGallery(report, avatars, count) {
  const n = count === 'all' ? avatars.length : count;
  if (!Number.isInteger(n) || n < 1) throw new RangeError(`the number of avatars must be a whole number from 1 or "all", got ${count}`);
  if (n > avatars.length) throw new RangeError(`the catalogue has ${avatars.length} avatars, ${n} asked for`);
  const own = new Map(report.avatars.map((a) => [a.name, a]));
  const stand = (gender) => report.avatars.find((a) => a.gender === gender) ?? report.avatars[0];
  const files = new Map();
  const listed = avatars.slice(0, n).map((entry) => {
    if (!/^[A-Za-z0-9_]+$/.test(entry.id ?? '')) throw new Error(`not an avatar id: ${JSON.stringify(entry.id)}`);
    if (own.has(entry.id)) return structuredClone(own.get(entry.id));
    const source = stand(entry.gender);
    const thumbnail = `thumbs/${entry.id}.webp`;
    files.set(thumbnail, source.thumbnail);
    const lods = Object.fromEntries(
      Object.entries(source.lods).map(([lod, s]) => {
        const file = `${entry.id}.${lod}.glb`;
        files.set(file, s.file);
        return [lod, { ...structuredClone(s), file }];
      }),
    );
    return {
      ...structuredClone(source),
      name: entry.id,
      category: entry.category,
      gender: entry.gender,
      age: entry.age,
      profession: entry.profession,
      thumbnail,
      lods,
    };
  });
  const totals = Object.fromEntries(
    Object.keys(report.lods).map((lod) => [lod, {
      avatars: listed.length,
      bytes: listed.reduce((sum, a) => sum + a.lods[lod].bytes, 0),
      gzipBytes: listed.reduce((sum, a) => sum + a.lods[lod].gzipBytes, 0),
    }]),
  );
  return { report: { ...structuredClone(report), totals, avatars: listed }, files };
}

/**
 * The built demo with the fixture avatars, as a deploy lays it out: the
 * fixture's files answer first (a slim report.json, the .glb files, thumbs/,
 * animations/), dist/ gives the rest. Nothing is copied and out/ is not read.
 * `avatars` (a number or `'all'`) serves a long gallery instead of the
 * fixture's two: see fixtureGallery. The fixture's index.json stays as it is.
 */
export async function serveFixtureSite({ dist = DIST, fixture = FIXTURE, port = 0, avatars = null } = {}) {
  if (!existsSync(join(dist, 'index.html'))) throw new Error(`no ${join(dist, 'index.html')}: run \`npm run demo:build\` first`);
  if (!existsSync(join(fixture, 'report.json'))) throw new Error(`no ${join(fixture, 'report.json')}: the fixture is missing`);
  const roots = [fixture, dist];
  const sourceReport = fixtureReport(fixture);
  const gallery = avatars === null ? null : fixtureGallery(sourceReport, catalogue(), avatars);
  const body = `${JSON.stringify(slimGalleryReport(gallery?.report ?? sourceReport))}\n`;
  const virtual = (path) => {
    if (path === 'report.json') return { body, type: TYPES['.json'] };
    const source = gallery?.files.get(path);
    return source ? { file: join(fixture, source) } : null;
  };
  const site = await serveStatic({ roots, prefix: SITE_PATH, port, virtual });
  return { ...site, report: JSON.parse(body) };
}

/**
 * Chromium's flags for WebGL: `DEMO_GL` when set (`metal`, `swiftshader`, or
 * any other ANGLE backend), else the GPU on macOS and SwiftShader, the
 * software renderer, elsewhere (a CI runner has no GPU).
 */
export function browserArgs(env = process.env, platform = process.platform) {
  const gl = env.DEMO_GL || (platform === 'darwin' ? 'metal' : 'swiftshader');
  if (!/^[a-z0-9-]+$/.test(gl)) throw new Error(`DEMO_GL must be an ANGLE backend name, got ${gl}`);
  if (gl === 'swiftshader') return ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'];
  return [`--use-angle=${gl}`, '--enable-gpu', '--ignore-gpu-blocklist'];
}

/**
 * What a canvas shows, from RGBA pixels (any sampling of it): `colours` it
 * has, the `drawn` share of pixels that differ from the commonest colour, and
 * `empty`: true when it is transparent, one flat colour, or nearly so (under
 * `minColours` colours or under `minDrawn` of the pixels drawn on).
 */
export function canvasVerdict(rgba, { minColours = 16, minDrawn = 0.01 } = {}) {
  const pixels = Math.floor(rgba.length / 4);
  if (pixels === 0) return { pixels: 0, colours: 0, drawn: 0, opaque: 0, empty: true };
  const counts = new Map();
  let opaque = 0;
  for (let i = 0; i < pixels * 4; i += 4) {
    const key = ((rgba[i] << 24) | (rgba[i + 1] << 16) | (rgba[i + 2] << 8) | rgba[i + 3]) >>> 0;
    counts.set(key, (counts.get(key) ?? 0) + 1);
    if (rgba[i + 3] > 0) opaque += 1;
  }
  const commonest = Math.max(...counts.values());
  const drawn = (pixels - commonest) / pixels;
  return {
    pixels,
    colours: counts.size,
    drawn,
    opaque: opaque / pixels,
    empty: opaque === 0 || counts.size < minColours || drawn < minDrawn,
  };
}

/**
 * The upper `share` of a pixel grid as WebGL reads it, bottom row first:
 * `cols` x `rows` RGBA pixels in, the top rows out.
 */
export function upperRows(rgba, cols, rows, share) {
  if (rgba.length !== cols * rows * 4) throw new RangeError(`${rgba.length} values for ${cols} x ${rows} pixels`);
  const keep = Math.max(0, Math.min(rows, Math.round(rows * share)));
  return rgba.slice((rows - keep) * cols * 4);
}

/** `[--port <n>] [--avatars <n|all>] [-- <command> [args]]`. */
export function parseArgs(argv) {
  const split = argv.indexOf('--');
  const own = split < 0 ? argv : argv.slice(0, split);
  const args = { port: 0, avatars: null, command: split < 0 ? [] : argv.slice(split + 1) };
  const avatars = (value) => {
    if (value === 'all') return 'all';
    if (!/^[1-9]\d*$/.test(value ?? '')) throw new Error(`--avatars takes a number or "all", got ${value}`);
    return Number(value);
  };
  for (let i = 0; i < own.length; i++) {
    if (own[i] === '--port' && own[i + 1]) args.port = Number(own[++i]);
    else if (own[i] === '--avatars') args.avatars = avatars(own[++i]);
    else if (own[i].startsWith('--avatars=')) args.avatars = avatars(own[i].slice('--avatars='.length));
    else throw new Error(`unknown argument ${own[i]}`);
  }
  return args;
}

async function main() {
  const { port, avatars, command } = parseArgs(process.argv.slice(2));
  const site = await serveFixtureSite({ port, avatars });
  if (!command.length) {
    console.log(`The built demo with ${site.report.avatars.length} fixture avatars: ${site.url}  (Ctrl-C stops it)`);
    return;
  }
  // npm is npm.cmd on Windows: found through the shell there
  const child = spawn(command[0], command.slice(1), { stdio: 'inherit', shell: process.platform === 'win32', env: { ...process.env, DEMO_URL: site.url } });
  const code = await new Promise((done) => {
    child.on('error', (err) => {
      console.error(err.message);
      done(1);
    });
    child.on('close', (status) => done(status ?? 1));
  });
  await site.close();
  process.exit(code);
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  main().catch((err) => {
    console.error(err.message ?? err);
    process.exit(1);
  });
}
