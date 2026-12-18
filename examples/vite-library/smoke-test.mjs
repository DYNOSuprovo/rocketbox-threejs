#!/usr/bin/env node
// Browser smoke test of this example's build under each renderer it offers:
//
//   webgl         WebGLRenderer (no ?renderer=)
//   webgpu        WebGPURenderer (?renderer=webgpu): WebGPU when three gets
//                 an adapter, else it falls back to WebGL 2 by itself; the
//                 summary says which backend three chose
//   webgpu-webgl  WebGPURenderer forced onto its WebGL 2 backend
//                 (?renderer=webgpu-webgl): node materials, always testable
//
// For each, it loads the page with the fixture avatars (demo/fixture/), waits
// for the crowd, and fails on a console error, a page error, a failed or
// refused request, an empty canvas, a crowd that does not move between two
// frames (the animator, skinning and the bounds the culling reads), or GPU
// geometry left after "Dispose everything".
//
//   cd examples/vite-library && npm run build:source && node smoke-test.mjs
//
// Options:
//   --require-webgpu   fail when three chose its WebGL 2 fallback in the
//                      webgpu run (for a machine with a GPU)
//   --no-webgpu        hide navigator.gpu, as a browser without WebGPU:
//                      the webgpu run must fall back to WebGL 2. CI passes
//                      it: the Linux runners' software WebGPU adapter fails
//                      (buffer limits, a lost instance), so CI tests
//                      WebGPURenderer on its WebGL 2 backend only
//   --avatars <dir>    serve the avatars from <dir> (out/'s layout) instead
//   --shots <dir>      save a screenshot of each run there
//   --port <n>         serve on this port (default: any free one)
//
// Runs Playwright from the repository root's node_modules. Uses the GPU on
// macOS and SwiftShader elsewhere, as the demo's smoke test does; DEMO_GL
// picks another ANGLE backend (demo/test-site.mjs). Chromium's WebGPU flag
// is on only on macOS or with --require-webgpu. Exits 1 when a check fails.

/* global document, window */

import { appendFileSync, existsSync, mkdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { chromium } from 'playwright';
import sharp from 'sharp';
import { browserArgs, canvasVerdict, FIXTURE, resolveFile, serveStatic } from '../../demo/test-site.mjs';

const HERE = import.meta.dirname;
const DIST = join(HERE, 'dist');
// The page links ../../favicon.svg: the site's icon, the demo's.
const FAVICON = join(HERE, '..', '..', 'demo', 'favicon.svg');
const TIMEOUT = 60_000;

const argv = process.argv.slice(2);
const option = (name) => {
  const i = argv.indexOf(name);
  return i < 0 ? null : (argv[i + 1] ?? null);
};
const requireWebGPU = argv.includes('--require-webgpu');
const noWebGPU = argv.includes('--no-webgpu');
const avatarDir = resolve(option('--avatars') ?? FIXTURE);
const shots = option('--shots');
if (shots) mkdirSync(shots, { recursive: true });

if (!existsSync(join(DIST, 'index.html'))) {
  console.error(`no ${join(DIST, 'index.html')}: run \`npm run build:source\` (or \`npm run build\`) first`);
  process.exit(1);
}

const problems = [];
const fail = (what) => {
  problems.push(what);
  console.log(`FAIL ${what}`);
};
const check = (what, passed, detail) =>
  passed ? console.log(`ok   ${what}`) : fail(detail === undefined ? what : `${what}: ${detail}`);

// dist/ at the root, the avatar files under ./avatars/, where the page looks
// by default. A file that is not there (or outside the folder) is left to
// dist/, which answers 404, and the page's response handler reports it.
const virtual = (path) => {
  if (path === 'favicon.svg') return { file: FAVICON };
  if (!path.startsWith('avatars/')) return null;
  const file = resolveFile([avatarDir], '/', `/${path.slice('avatars/'.length)}`);
  return file ? { file } : null;
};

/** The page's pixels as RGBA, from a screenshot: the same way for a WebGL and a WebGPU canvas. */
async function pixels(page) {
  const { data } = await sharp(await page.screenshot({ type: 'png' }))
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  return data;
}

/** The share of pixels that differ by more than a little between two shots. */
function changed(a, b) {
  let moved = 0;
  for (let i = 0; i < a.length; i += 4) {
    if (Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]) > 24) moved += 1;
  }
  return moved / (a.length / 4);
}

const summary = [];

async function run(browser, site, mode) {
  const origin = new URL(site.url).origin;
  const context = await browser.newContext({ viewport: { width: 960, height: 600 } });
  if (noWebGPU) {
    await context.addInitScript(() => {
      Object.defineProperty(window.Navigator.prototype, 'gpu', { get: () => undefined });
    });
  }
  // Nothing leaves the machine.
  await context.route(
    (url) => url.origin !== origin,
    (route) => route.fulfill({ status: 404, body: '' }),
  );
  const page = await context.newPage();
  const label = (what) => `${mode}: ${what}`;
  page.on('console', (m) => {
    if (m.type() === 'error') fail(label(`console error: ${m.text()}`));
  });
  page.on('pageerror', (e) => fail(label(`page error: ${e.message}`)));
  page.on('requestfailed', (r) => fail(label(`request failed: ${r.url()} (${r.failure()?.errorText ?? 'no reason'})`)));
  page.on('response', (r) => {
    if (r.status() >= 400) fail(label(`request refused: ${r.url()} (HTTP ${r.status()})`));
  });
  try {
    await page.goto(mode === 'webgl' ? site.url : `${site.url}?renderer=${mode}`, { waitUntil: 'load' });
    const gpuApi = await page.evaluate(() => 'gpu' in window.navigator && Boolean(window.navigator.gpu));
    const ready = await page
      .waitForFunction(() => document.body.dataset.ready === 'true' && window.__exampleInfo?.mid >= 0, null, {
        timeout: TIMEOUT,
      })
      .then(() => true)
      .catch(() => false);
    check(label('the crowd loaded'), ready, await page.locator('#status').innerText());
    if (!ready) return;

    // The backend three chose, not a guess from navigator.gpu: three asks for
    // its adapter with its own options, and falls back to WebGL 2 without one.
    const info = await page.evaluate(() => window.__exampleInfo);
    const allowed = mode === 'webgpu' && !noWebGPU ? ['webgpu', 'webgpu-webgl'] : mode === 'webgpu' ? ['webgpu-webgl'] : [mode];
    check(label(`it draws with ${allowed.join(' or ')}`), allowed.includes(info.renderer), `it draws with ${info.renderer}`);
    if (mode === 'webgpu' && requireWebGPU) {
      check(label('three chose its WebGPU backend'), info.renderer === 'webgpu', `it chose ${info.renderer}`);
    }
    check(label('20 people show'), info.mid + info.low === 20, JSON.stringify(info));

    // The status line changes as the crowd animates: out of the shots.
    await page.locator('#panel').evaluate((panel) => (panel.style.visibility = 'hidden'));
    await page.waitForTimeout(300);
    const first = await pixels(page);
    await page.waitForTimeout(1000);
    const second = await pixels(page);
    const verdict = canvasVerdict(second);
    check(
      label('the canvas shows a scene'),
      !verdict.empty,
      `${verdict.colours} colours, ${(verdict.drawn * 100).toFixed(1)}% drawn`,
    );
    const moved = changed(first, second);
    check(label('the people move from frame to frame'), moved > 0.0005, `${(moved * 100).toFixed(3)}% of pixels changed`);
    if (shots) await page.screenshot({ path: join(shots, `${mode}.png`) });

    await page.locator('#panel').evaluate((panel) => (panel.style.visibility = ''));
    await page.locator('#unmount').click();
    const after = await page.evaluate(() => window.__exampleInfo);
    // WebGPURenderer (three r187) counts one geometry of its own from its
    // first frame, even of an empty scene, until renderer.dispose().
    const own = mode === 'webgl' ? 0 : 1;
    check(
      label(`dispose frees every geometry (the renderer's own ${own} left)`),
      after.disposed === true && after.geometries === own,
      JSON.stringify(after),
    );
    summary.push(
      `| ${mode} | ${info.renderer} | ${gpuApi ? 'yes' : 'no'} | ${verdict.colours} | ${(moved * 100).toFixed(2)}% | ${info.geometries} to ${after.geometries} |`,
    );
  } finally {
    await context.close();
  }
}

let site = null;
let browser = null;
try {
  site = await serveStatic({ roots: [DIST], port: Number(option('--port') ?? 0), virtual });
  // The WebGL flags of the demo's checks, plus WebGPU, which Chromium keeps
  // behind a flag in headless mode: on macOS (the GPU) or when asked for.
  const webgpuFlag = !noWebGPU && (process.platform === 'darwin' || requireWebGPU);
  browser = await chromium.launch({
    headless: true,
    args: [...browserArgs(), ...(webgpuFlag ? ['--enable-unsafe-webgpu'] : [])],
    ...(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {}),
  });
  for (const mode of ['webgl', 'webgpu', 'webgpu-webgl']) await run(browser, site, mode);
} catch (error) {
  fail(`the test stopped: ${error.stack ?? error}`);
} finally {
  await browser?.close();
  await site?.close();
}

const table = [
  `WebGPU in the browser: ${noWebGPU ? 'hidden (--no-webgpu), so the webgpu run tests the WebGL 2 fallback' : 'available where Chromium offers it'}.`,
  '',
  '| Run | Renderer used | navigator.gpu | Colours | Pixels moved | Geometries |',
  '| --- | --- | --- | --- | --- | --- |',
  ...summary,
].join('\n');
console.log(`\n${table}\n`);
if (process.env.GITHUB_STEP_SUMMARY) {
  appendFileSync(process.env.GITHUB_STEP_SUMMARY, `### vite-library under each renderer\n\n${table}\n\n`);
}
if (problems.length) {
  console.log(`${problems.length} check(s) failed`);
  process.exit(1);
}
console.log('All checks passed');
