// Run with FACE_AVATAR=/path/to/Male_Adult_01.mid.glb node examples/face-tracking/smoke.mjs.
// Uses Chromium's fake camera and locally controlled tracker startup; no real camera or CDN traffic.
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { mkdir, readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const here = fileURLToPath(new URL('.', import.meta.url));
const root = resolve(here, '../..');
let avatar;
try {
  avatar = await readFile(process.env.FACE_AVATAR ?? resolve(root, 'out/Male_Adult_01.mid.glb'));
} catch (error) {
  if (error?.code !== 'ENOENT') throw error;
  console.error('No avatar: build one (npm run build) or set FACE_AVATAR=/path/to/Male_Adult_01.mid.glb');
  process.exit(1);
}
const mediaOrigin = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@1.4.0';
const threeOrigin = 'https://cdn.jsdelivr.net/npm/three@0.187.0';
const tracker = `
export const FilesetResolver = { forVisionTasks: async () => ({}) };
export const FaceLandmarker = {
  async createFromOptions() {
    window.trackerRequested = true;
    await new Promise((resolve) => { window.finishTracker = resolve; });
    return {
      detectForVideo: () => ({ faceBlendshapes: [], facialTransformationMatrixes: [] }),
      close: () => { window.closedTrackers = (window.closedTrackers ?? 0) + 1; },
    };
  },
};
`;
const staticFiles = new Map([
  ['/', ['text/html', await readFile(resolve(here, 'index.html'))]],
  ['/main.js', ['text/javascript', await readFile(resolve(here, 'main.js'))]],
  ['/blendshapes.js', ['text/javascript', await readFile(resolve(here, 'blendshapes.js'))]],
  ['/framing.js', ['text/javascript', await readFile(resolve(here, 'framing.js'))]],
  ['/avatars/Male_Adult_01.mid.glb', ['model/gltf-binary', avatar]],
]);
const server = createServer((request, response) => {
  const file = staticFiles.get(new URL(request.url, 'http://localhost').pathname);
  if (!file) return response.writeHead(404).end();
  response.writeHead(200, { 'Content-Type': file[0] }).end(file[1]);
});
await new Promise((done) => server.listen(0, '127.0.0.1', done));
let browser;
try {
  browser = await chromium.launch({
    executablePath: process.env.CHROMIUM_PATH || undefined,
    args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream',
      '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
  });
  const page = await browser.newPage({ viewport: { width: 1100, height: 760 } });
  await page.route(`${threeOrigin}/**`, async (route) => {
    const path = route.request().url().slice(threeOrigin.length + 1);
    await route.fulfill({
      contentType: 'text/javascript',
      headers: { 'Access-Control-Allow-Origin': '*' },
      path: resolve(root, 'node_modules/three', path),
    });
  });
  await page.route(`${mediaOrigin}/vision_bundle.mjs`, (route) => route.fulfill({
    contentType: 'text/javascript',
    headers: { 'Access-Control-Allow-Origin': '*' },
    body: tracker,
  }));
  await page.addInitScript(() => {
    const getUserMedia = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
    navigator.mediaDevices.getUserMedia = async (constraints) => {
      const stream = await getUserMedia(constraints);
      (window.testStreams ??= []).push(stream);
      return stream;
    };
  });
  const camera = page.locator('#camera');
  const status = page.locator('#status');
  const ready = 'Male_Adult_01 is ready.';
  const noCamera = 'Fake input: sine-wave blendshapes, no camera.';
  await page.goto(`http://127.0.0.1:${server.address().port}/`);
  await page.getByText(ready, { exact: true }).waitFor();

  await camera.click();
  await page.waitForFunction(() => window.trackerRequested);
  await page.evaluate(() => window.finishTracker());
  await page.getByRole('button', { name: 'Stop camera', exact: true }).waitFor();
  await camera.click();
  assert.equal(await status.textContent(), ready, 'Stop returns the status to ready');
  await page.waitForFunction(() => window.testStreams[0].getTracks().every((track) => track.readyState === 'ended'));
  assert.equal(await page.evaluate(() => window.closedTrackers), 1);
  if (process.env.FACE_SMOKE_SHOTS) {
    await mkdir(process.env.FACE_SMOKE_SHOTS, { recursive: true });
    await page.screenshot({ path: resolve(process.env.FACE_SMOKE_SHOTS, 'camera-stopped.png') });
  }

  await page.evaluate(() => { window.trackerRequested = false; });
  await camera.click();
  await page.waitForFunction(() => window.trackerRequested);
  await page.locator('#fake').click();
  await page.getByText(noCamera, { exact: true }).waitFor();
  await page.evaluate(() => window.finishTracker());
  await page.waitForFunction(() => window.closedTrackers === 2 || document.querySelector('#camera').textContent === 'Stop camera');
  assert.equal(await status.textContent(), noCamera, 'a late camera start must not replace fake input');
  assert.equal(await camera.textContent(), 'Start camera');
  assert.equal(await camera.isEnabled(), true);
  assert.equal(await page.locator('#video').isHidden(), true);
  await page.waitForFunction(() => window.testStreams[1].getTracks().every((track) => track.readyState === 'ended'));
  if (process.env.FACE_SMOKE_SHOTS) {
    await page.screenshot({ path: resolve(process.env.FACE_SMOKE_SHOTS, 'fake-input-wins.png') });
  }
  console.log('Face tracking camera-stop and source-switch checks passed.');
} finally {
  await browser?.close();
  server.close();
}
