#!/usr/bin/env node
// Renders the README's pictures headless from the converted avatars and the
// shared clips, on one stage (scripts/readme-images/stage.html): one floor,
// one light set-up, one backdrop.
//
//   node scripts/readme-images.mjs                 all of them
//   node scripts/readme-images.mjs hero clips      some of them
//
//   hero       docs/images/hero.webp         a posed line-up, under the title
//   clips      docs/images/clips.webp        an animated loop of five clips
//   avatars    docs/images/avatars.webp      all 115 avatars, labelled
//   social     docs/social/social-preview.png   the repository's social preview
//   thumbs     out/thumbs-posed/<Name>.webp  the release's 256 x 144 thumbnails, posed
//
// Needs out/ (npm run build) and out/animations/ (node pipeline/build-anims.mjs).
// Headless Chromium only (Playwright): nothing opens on screen.

import { mkdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import sharp from 'sharp';
import { createServer } from 'vite';
import { browserArgs } from '../demo/test-site.mjs';

const TARGETS = ['hero', 'clips', 'avatars', 'social', 'thumbs'];
const targets = process.argv.slice(2);
const unknown = targets.filter((name) => !TARGETS.includes(name));
if (unknown.length) {
  console.error(`unknown target ${unknown.join(', ')}: expected one or more of ${TARGETS.join(', ')} (or none for all of them)`);
  process.exit(1);
}
const wants = (name) => targets.length === 0 || targets.includes(name);

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const IMAGES = process.env.IMAGES_DIR ?? join(ROOT, 'docs', 'images');
const SOCIAL = process.env.SOCIAL_DIR ?? join(ROOT, 'docs', 'social');
const THUMBS = process.env.THUMBS_DIR ?? join(ROOT, 'out', 'thumbs-posed');
const SCALE = 2; // render at 2x, then downscale
const report = JSON.parse(readFileSync(join(ROOT, 'out', 'report.json'), 'utf8'));

// One camera height and target for every picture: eye level of a standing adult.
const EYE = 1.3;
const LOOK = 0.86;

// The hero line-up: two staggered rows, poses from the real clips at times
// where they read well (seconds into the clip).
const HERO = [
  // back row, in the gaps of the front row
  { id: 'Male_Adult_08', clip: 'talk', at: 3.2, x: -2.2, z: -0.95, turn: 16 },
  { id: 'Construction_Female_01', clip: 'idle', at: 2, x: -1.0, z: -1.0, turn: 8 },
  { id: 'Chef_Female_01', clip: 'drink', at: 3.4, x: 0.05, z: -1.05, turn: -6 },
  { id: 'Pilot_Male_01', clip: 'idle_breathe', at: 0.5, x: 1.1, z: -1.0, turn: -14 },
  { id: 'Fire_Male_01', clip: 'idle', at: 6, x: 2.15, z: -0.95, turn: -24 },
  // front row
  { id: 'Business_Female_01', clip: 'phone_talk', at: 6, x: -2.6, z: 0, turn: 30 },
  { id: 'Male_Adult_01', clip: 'walk', at: 0.35, x: -1.55, z: 0.05, turn: 38 },
  { id: 'Female_Child_01', clip: 'wave', at: 1.6, x: -0.42, z: 0.15, turn: 10 },
  { id: 'Female_Adult_04', clip: 'talk', at: 5, x: 0.55, z: 0.1, turn: -6 },
  { id: 'Police_Male_01', clip: 'idle', at: 1, x: 1.6, z: 0.05, turn: -18 },
  { id: 'Medical_Female_01', clip: 'listen', at: 4, x: 2.65, z: 0, turn: -30 },
];

// The animated preview: one clip each, a 4.8 s loop (four walk cycles).
const LOOP = 4.8;
const FPS = 20;
const CLIPS = [
  { id: 'Female_Adult_05', clip: 'walk', at: 0, x: -2.1, z: 0, turn: 62 },
  { id: 'Business_Male_04', clip: 'talk', at: 12.4, x: -1.05, z: 0, turn: 18 },
  { id: 'Male_Child_01', clip: 'wave', at: -1, once: true, x: 0, z: 0.1, turn: 0 },
  { id: 'Business_Female_02', clip: 'phone_talk', at: 11.6, x: 1.05, z: 0, turn: -18 },
  { id: 'Female_Adult_02', clip: 'drink', at: 2.6, timeScale: 1.1, x: 2.1, z: 0, turn: -30 },
];

const server = await createServer({
  configFile: false,
  root: join(ROOT, 'scripts', 'readme-images'),
  publicDir: join(ROOT, 'out'),
  resolve: { alias: { 'rocketbox-threejs': join(ROOT, 'src', 'lib', 'index.ts') } },
  server: { port: 0, host: '127.0.0.1' },
  logLevel: 'warn',
});
await server.listen();
const base = server.resolvedUrls.local[0];

// The GPU on macOS, SwiftShader elsewhere; DEMO_GL picks another backend
// (demo/test-site.mjs), as in the demo's browser checks.
const browser = await chromium.launch({
  headless: true,
  args: browserArgs(),
});

async function openStage(width, height, options = {}) {
  const page = await browser.newPage({ viewport: { width: width + 40, height: height + 40 }, deviceScaleFactor: SCALE });
  page.on('pageerror', (e) => console.error('page error:', e.message));
  page.on('console', (m) => m.type() === 'error' && console.error('console:', m.text()));
  await page.goto(`${base}stage.html`);
  await page.waitForFunction(() => document.body.dataset.ready === 'stage', null, { timeout: 60_000 });
  await page.evaluate((o) => window.stage.setup(o), { width, height, ...options });
  return page;
}

const shoot = (page) => page.locator('#frame').screenshot({ type: 'png', omitBackground: true, animations: 'disabled' });

function done(file) {
  console.log(`${file.slice(ROOT.length + 1)}  ${(statSync(file).size / 1024).toFixed(0)} KB`);
}

async function hero() {
  const [W, H] = [1600, 700];
  const page = await openStage(W, H, { radius: 18 });
  await page.evaluate((cast) => window.stage.setCast(cast.map((m) => ({ ...m, lod: 'high' }))), HERO);
  await page.evaluate(
    ([eye, look]) => window.stage.setCamera({ position: [0.7, eye, 8.1], target: [0.05, look, -0.4], fov: 20 }),
    [EYE, LOOK],
  );
  await page.evaluate(() => window.stage.pose(0));
  const png = await shoot(page);
  const file = join(IMAGES, 'hero.webp');
  await sharp(png).resize(W, H).webp({ quality: 88, alphaQuality: 90, effort: 6 }).toFile(file);
  done(file);
  await page.close();
}

async function clips() {
  const [W, H] = [960, 440];
  const page = await openStage(W, H, { radius: 14 });
  await page.evaluate((cast) => window.stage.setCast(cast.map((m) => ({ ...m, lod: 'mid' }))), CLIPS);
  await page.evaluate(
    ([eye, look]) => window.stage.setCamera({ position: [0.3, eye, 7.3], target: [0, look, 0], fov: 20 }),
    [EYE, LOOK],
  );
  // The clip names under the feet.
  await page.evaluate(() => window.stage.pose(0));
  const feet = await page.evaluate(() => window.stage.bounds());
  await page.evaluate(
    ([names, feet]) =>
      window.stage.setOverlay(
        names
          .map((name, i) => {
            const f = feet[i];
            return `<code style="position:absolute;left:${((f.x0 + f.x1) / 2).toFixed(1)}px;bottom:18px;transform:translateX(-50%);font:500 13px/1 ui-monospace,SFMono-Regular,Menlo,monospace;color:#aab4c0;letter-spacing:.02em">${name}</code>`;
          })
          .join(''),
      ),
    [CLIPS.map((c) => c.clip), feet],
  );
  const frames = [];
  const count = Math.round(LOOP * FPS);
  for (let i = 0; i < count; i++) {
    await page.evaluate(([t, loop]) => window.stage.pose(t, loop), [i / FPS, LOOP]);
    frames.push(await sharp(await shoot(page)).resize(W, H).png().toBuffer());
  }
  const file = join(IMAGES, 'clips.webp');
  await sharp(frames, { join: { animated: true } })
    .webp({ loop: 0, delay: Array(count).fill(Math.round(1000 / FPS)), quality: 78, alphaQuality: 90, effort: 6 })
    .toFile(file);
  done(file);
  await page.close();
}

// The catalogue: every avatar in the same relaxed idle pose, same camera,
// labelled with its id, nine to a row (the last row centred).
async function avatars() {
  const [CW, CH, COLS] = [180, 300, 9];
  const page = await openStage(CW, CH, { plain: true, floorShadow: 0 });
  await page.evaluate(
    ([eye, look]) => window.stage.setCamera({ position: [0.2, eye, 6.1], target: [0, look + 0.02, 0], fov: 20 }),
    [EYE, LOOK],
  );
  const cells = [];
  let worst = { left: Infinity, right: -Infinity, top: Infinity };
  for (const a of report.avatars) {
    await page.evaluate((id) => window.stage.setCast([{ id, lod: 'mid', clip: 'idle', at: 1.2, turn: 12 }]), a.name);
    await page.evaluate(() => window.stage.pose(0));
    const [b] = await page.evaluate(() => window.stage.bounds());
    worst = { left: Math.min(worst.left, b.x0), right: Math.max(worst.right, b.x1), top: Math.min(worst.top, b.y0) };
    cells.push({ id: a.name, png: (await shoot(page)).toString('base64') });
  }
  console.log(`  figure extents in a ${CW}x${CH} cell: x ${worst.left.toFixed(0)} to ${worst.right.toFixed(0)}, top ${worst.top.toFixed(0)}`);
  await page.close();

  const W = CW * COLS + 80;
  const label = (id) => id.replace(/_/g, '_<wbr>');
  const html = `<!doctype html><html><head><meta charset="utf-8"><style>
    * { box-sizing: border-box; margin: 0; }
    body { width: ${W}px; background: transparent; font-family: -apple-system, system-ui, 'Helvetica Neue', sans-serif; }
    #frame { border-radius: 18px; padding: 34px 40px 30px; background: linear-gradient(180deg, #161a20 0%, #1d222a 55%, #232933 100%); }
    .grid { display: flex; flex-wrap: wrap; justify-content: center; }
    figure { width: ${CW}px; margin: 0 0 8px; text-align: center; }
    img { display: block; width: ${CW}px; height: ${CH}px; }
    figcaption { height: 42px; margin-top: -10px; padding: 0 4px; font: 500 16px/1.2 ui-monospace, SFMono-Regular, Menlo, monospace; color: #b4bec9; text-wrap: balance; }
  </style></head><body><div id="frame"><div class="grid">${cells
    .map((c) => `<figure><img alt="" src="data:image/png;base64,${c.png}"><figcaption>${label(c.id)}</figcaption></figure>`)
    .join('')}</div></div></body></html>`;
  const sheet = await browser.newPage({ viewport: { width: W, height: 800 }, deviceScaleFactor: SCALE });
  await sheet.setContent(html, { waitUntil: 'load' });
  const png = await sheet.locator('#frame').screenshot({ type: 'png', omitBackground: true });
  await sheet.close();
  const file = join(IMAGES, 'avatars.webp');
  await sharp(png).resize({ width: W }).webp({ quality: 82, alphaQuality: 90, effort: 6 }).toFile(file);
  done(file);
}

// The social preview: the project's name over a posed line-up.
const SOCIAL_CAST = [
  { id: 'Female_Adult_01', clip: 'talk', at: 5, x: -2.75, turn: 26 },
  { id: 'Business_Male_04', clip: 'listen', at: 4, x: -1.95, turn: 18 },
  { id: 'Medical_Female_01', clip: 'idle', at: 2, x: -1.15, turn: 12 },
  { id: 'Fire_Male_01', clip: 'idle', at: 6, x: -0.35, turn: 4 },
  { id: 'Pilot_Female_01', clip: 'idle_breathe', at: 0.5, x: 0.45, turn: -4 },
  { id: 'Construction_Female_01', clip: 'idle', at: 2, x: 1.25, turn: -12 },
  { id: 'Chef_Female_01', clip: 'drink', at: 3.4, x: 2.05, turn: -18 },
  { id: 'Police_Male_01', clip: 'idle', at: 1, x: 2.85, turn: -26 },
];

async function social() {
  const [W, H] = [1280, 640];
  const page = await openStage(W, H);
  await page.evaluate((cast) => window.stage.setCast(cast.map((m) => ({ ...m, z: 0, lod: 'high' }))), SOCIAL_CAST);
  await page.evaluate((eye) => window.stage.setCamera({ position: [0, eye, 9.9], target: [0, 1.53, 0], fov: 20 }), EYE);
  await page.evaluate(() =>
    window.stage.setOverlay(`<style>
      .text { position: absolute; left: 80px; top: 64px; right: 80px; }
      .mark { display: inline-flex; width: 56px; height: 56px; padding: 9px; border-radius: 15px; background: #f3b04a; vertical-align: middle; margin-right: 22px; }
      .mark svg { width: 100%; height: 100%; fill: #1b1305; }
      h1 { display: inline-block; vertical-align: middle; font-size: 64px; font-weight: 750; letter-spacing: -0.025em; }
      p { margin-top: 20px; font-size: 30px; line-height: 1.35; color: #a7b1bc; }
      p b { color: #e8edf2; font-weight: 600; }
      .foot { position: absolute; right: 80px; bottom: 12px; font-size: 15px; color: #7d8894; }
    </style>
    <div class="text">
      <span class="mark"><svg viewBox="0 0 24 24"><circle cx="12" cy="6" r="3.2"/><path d="M5 21c0-4.4 3.1-8 7-8s7 3.6 7 8z"/></svg></span><h1>rocketbox-threejs</h1>
      <p>The <b>115 Microsoft Rocketbox avatars</b> as optimised glTF for three.js,<br>with ARKit and viseme face shapes and a small loader.</p>
    </div>
    <div class="foot">Avatars: Microsoft Rocketbox, MIT License. Not affiliated with Microsoft.</div>`),
  );
  await page.evaluate(() => window.stage.pose(0));
  const png = await shoot(page);
  await page.close();
  const file = join(SOCIAL, 'social-preview.png');
  await sharp(png).resize(W, H).flatten({ background: '#161a20' }).png({ compressionLevel: 9 }).toFile(file);
  done(file);
  // GitHub refuses social previews above 1 MB.
  if (statSync(file).size > 1024 * 1024) throw new Error(`${file}: over 1 MB`);
}

// The thumbnails: every avatar in the same relaxed idle pose, the same
// three-quarter camera and the hero's lighting, on a transparent background,
// 256 x 144 like the upstream previews they replace (out/thumbs/, from
// pipeline/build.mjs). One scale for all, so children stand smaller; the
// figure stays in the middle 144 x 144 square the demo's cards show.
const THUMB = { W: 256, H: 144, clip: 'idle_breathe', at: 0.6, turn: 22 };

async function thumbs() {
  const { W, H } = THUMB;
  mkdirSync(THUMBS, { recursive: true });
  const page = await openStage(W, H, { plain: true, floorShadow: 0 });
  await page.evaluate(() => window.stage.setCamera({ position: [0.25, 1.15, 12.2], target: [0, 0.94, 0], fov: 10 }));
  const worst = { left: Infinity, right: -Infinity, top: Infinity, bottom: -Infinity, feet: 0 };
  for (const a of report.avatars) {
    await page.evaluate(
      ([id, t]) => window.stage.setCast([{ id, lod: 'mid', clip: t.clip, at: t.at, turn: t.turn }]),
      [a.name, THUMB],
    );
    await page.evaluate(() => window.stage.pose(0));
    const [b] = await page.evaluate(() => window.stage.bounds());
    worst.left = Math.min(worst.left, b.x0);
    worst.right = Math.max(worst.right, b.x1);
    worst.top = Math.min(worst.top, b.y0);
    worst.bottom = Math.max(worst.bottom, b.y1);
    worst.feet = Math.max(worst.feet, Math.abs(b.minY));
    const file = join(THUMBS, `${a.name}.webp`);
    await sharp(await shoot(page)).resize(W, H).webp({ quality: 82, alphaQuality: 90, effort: 6 }).toFile(file);
  }
  await page.close();
  console.log(
    `${report.avatars.length} thumbnails in ${THUMBS.slice(ROOT.length + 1)}: x ${worst.left.toFixed(1)} to ${worst.right.toFixed(1)}, ` +
      `y ${worst.top.toFixed(1)} to ${worst.bottom.toFixed(1)} of ${W} x ${H}, lowest point ${worst.feet.toFixed(3)} m off the floor at most`,
  );
  if (worst.left < (W - H) / 2 || worst.right > (W + H) / 2 || worst.top < 1 || worst.bottom > H - 1) {
    throw new Error('a figure leaves the middle square of its thumbnail: move the camera');
  }
}

try {
  mkdirSync(IMAGES, { recursive: true });
  mkdirSync(SOCIAL, { recursive: true });
  if (wants('hero')) await hero();
  if (wants('clips')) await clips();
  if (wants('avatars')) await avatars();
  if (wants('social')) await social();
  if (wants('thumbs')) await thumbs();
} finally {
  await browser.close();
  await server.close();
}
