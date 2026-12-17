// Headless smoke test of the built demo: opens the gallery, opens an avatar
// from its card, waits for the viewer's first frame, steps to the next avatar,
// and fails on a console error, a page error, a failed or refused request, a
// missing thumbnail or an empty canvas (its pixels are read back).
//
//   npm run demo:build && node demo/smoke-test.mjs
//
// serves dist/ with the fixture avatars (demo/fixture/, see demo/test-site.mjs)
// itself: no out/ needed. Runs on the GPU on macOS and on SwiftShader, the
// software renderer, elsewhere; DEMO_GL picks another (demo/test-site.mjs).
//
//   DEMO_URL=http://localhost:5173/ node demo/smoke-test.mjs
//
// tests a demo that is already served, with whatever avatars it has.
// CHROMIUM_PATH names another Chromium than Playwright's own. Exits 1 when a
// check fails.

/* global document, window, requestAnimationFrame */

import { readFile } from 'node:fs/promises';
import { chromium } from 'playwright';
import { browserArgs, canvasVerdict, serveFixtureSite, upperRows } from './test-site.mjs';

// The viewer frames the whole body, the ground under its feet: the upper part
// of the canvas holds the background and the avatar only.
const ABOVE_GROUND = 0.4;

const TIMEOUT = 60_000;

const problems = [];
const fail = (what) => {
  problems.push(what);
  console.log(`FAIL ${what}`);
};
const ok = (what) => console.log(`ok   ${what}`);
const check = (what, passed, detail) => (passed ? ok(what) : fail(detail === undefined ? what : `${what}: ${detail}`));

let site = null;
let base = process.env.DEMO_URL;
if (!base) {
  site = await serveFixtureSite();
  base = site.url;
}
const origin = new URL(base).origin;

const browser = await chromium.launch({
  headless: true,
  args: browserArgs(),
  ...(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {}),
});

// The canvas's own pixels, a grid of about 100 x 100 of them: read in the
// frame the viewer drew them in, before the browser clears the buffer. The
// best of a few frames, so one caught between two draws does not count.
function readCanvas(page) {
  return page.evaluate(async () => {
    const canvas = document.getElementById('scene');
    const gl = canvas.getContext('webgl2') ?? canvas.getContext('webgl');
    if (!gl) return { error: 'the canvas has no WebGL context' };
    if (gl.isContextLost()) return { error: 'the WebGL context is lost' };
    const w = gl.drawingBufferWidth;
    const h = gl.drawingBufferHeight;
    if (w < 2 || h < 2) return { error: `the drawing buffer is ${w} x ${h}` };
    const step = Math.max(1, Math.floor(Math.min(w, h) / 100));
    let best = null;
    for (let frame = 0; frame < 4; frame += 1) {
      await new Promise((done) => requestAnimationFrame(done));
      const all = new Uint8Array(w * h * 4);
      gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, all);
      const sample = [];
      const seen = new Set();
      let rows = 0;
      for (let y = 0; y < h; y += step, rows += 1) {
        for (let x = 0; x < w; x += step) {
          const i = (y * w + x) * 4;
          sample.push(all[i], all[i + 1], all[i + 2], all[i + 3]);
          seen.add(`${all[i]},${all[i + 1]},${all[i + 2]},${all[i + 3]}`);
        }
      }
      if (!best || seen.size > best.colours) best = { colours: seen.size, sample, rows, cols: sample.length / 4 / rows };
    }
    return { width: w, height: h, rgba: best.sample, cols: best.cols, rows: best.rows };
  });
}

try {
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  // Nothing leaves the machine: the analytics script and anything else from
  // another origin gets an empty answer.
  await context.route(
    (url) => url.origin !== origin,
    (route) => route.fulfill({ status: 200, contentType: 'text/javascript', body: '' }),
  );
  const page = await context.newPage();
  page.on('console', (m) => {
    if (m.type() === 'error') fail(`console error: ${m.text()}`);
  });
  page.on('pageerror', (e) => fail(`page error: ${e.message}`));
  page.on('requestfailed', (r) => fail(`request failed: ${r.url()} (${r.failure()?.errorText ?? 'no reason given'})`));
  page.on('response', (r) => {
    if (r.status() >= 400) fail(`request refused: ${r.url()} (HTTP ${r.status()})`);
  });

  // ---------- the gallery ----------
  await page.goto(base, { waitUntil: 'load' });
  await page.waitForFunction(() => document.body.dataset.app === 'ready', null, { timeout: TIMEOUT });
  const cards = await page.evaluate(() => [...document.querySelectorAll('#grid a.avatar-card')].map((a) => a.dataset.id));
  const expected = site ? site.report.avatars.map((a) => a.name) : null;
  if (expected) check(`the gallery lists the fixture's avatars (${expected.join(', ')})`, expected.every((id) => cards.includes(id)) && cards.length === expected.length, `it lists ${cards.join(', ') || 'none'}`);
  else check(`the gallery lists avatars (${cards.length})`, cards.length > 0);
  if (cards.length === 0) throw new Error('no avatar card to open');
  const id = cards[0];
  const card = page.locator(`#grid a.avatar-card[data-id="${id}"]`);
  const thumb = card.locator('img');
  await thumb.evaluate((img) => (img.complete ? null : new Promise((done) => {
    img.addEventListener('load', done, { once: true });
    img.addEventListener('error', done, { once: true });
  })));
  check(`${id}: its thumbnail loaded`, await thumb.evaluate((img) => img.naturalWidth > 0));

  // ---------- the viewer ----------
  const shown = async (name) => {
    // the first frame, or the page's own error message
    await page.waitForFunction(
      (n) => document.body.dataset.ready === n || document.body.dataset.ready === 'error' || !document.getElementById('error').hidden,
      name,
      { timeout: TIMEOUT },
    );
    const state = await page.evaluate(() => ({
      ready: document.body.dataset.ready,
      view: document.body.dataset.view,
      error: document.getElementById('error').hidden ? null : document.getElementById('error').textContent,
      current: window.rocketboxDemo?.current() ?? null,
      animation: window.rocketboxDemo?.animation() ?? null,
      title: document.getElementById('viewer-title').textContent,
    }));
    check(`${name}: the viewer drew its first frame`, state.ready === name && state.view === 'viewer' && state.current?.id === name, JSON.stringify(state));
    check(`${name}: no error shown`, state.error === null, state.error);
    if (state.ready !== name) return false;
    check(`${name}: a clip plays`, state.animation !== null && typeof state.animation.clip === 'string', JSON.stringify(state.animation));
    const read = await readCanvas(page);
    if (read.error) {
      fail(`${name}: ${read.error}`);
      return false;
    }
    const verdict = canvasVerdict(read.rgba);
    check(
      `${name}: the canvas is drawn on (${read.width} x ${read.height}, ${verdict.colours} colours, ${(verdict.drawn * 100).toFixed(1)} % of it off the background)`,
      !verdict.empty,
    );
    // the ground alone would pass the check above
    const above = canvasVerdict(upperRows(read.rgba, read.cols, read.rows, ABOVE_GROUND));
    check(
      `${name}: the avatar stands in view (${above.colours} colours, ${(above.drawn * 100).toFixed(1)} % of the canvas's upper part off the background)`,
      !above.empty,
    );
    return true;
  };

  await card.click();
  const opened = await shown(id);

  if (opened) {
    const dimensions = () => page.locator('#scene').evaluate((canvas) => [canvas.width, canvas.height].join('x'));
    const before = await dimensions();
    const downloads = [];
    const recordDownload = (file) => downloads.push(file);
    page.on('download', recordDownload);
    await page.locator('#picture').click();
    // Hold the first real PNG until the next dialog has finished its download.
    await page.evaluate(() => {
      const canvas = document.getElementById('scene');
      const encode = canvas.toBlob.bind(canvas);
      canvas.toBlob = (done, type) => {
        delete canvas.toBlob;
        const encoded = new Promise((resolve) => encode(resolve, type));
        window.finishOldPicture = async () => done(await encoded);
      };
      document.getElementById('picture-size').value = '2048';
      document.getElementById('save-png').click();
      document.getElementById('picture-options').close();
      document.getElementById('picture').click();
    });
    if (await page.locator('#save-png').isDisabled()) throw new Error('The old export blocked the reopened dialog');
    await page.locator('#picture-size').selectOption('1024');
    await page.locator('#transparent').check();
    const pending = page.waitForEvent('download');
    await page.locator('#save-png').click();
    const download = await pending;
    const png = await readFile(await download.path());
    await page.evaluate(async () => {
      await window.finishOldPicture();
      delete window.finishOldPicture;
    });
    check('only the new export downloads', downloads.length === 1 && Math.max(png.readUInt32BE(16), png.readUInt32BE(20)) === 1024);
    page.off('download', recordDownload);
    check('PNG carries the avatar credit and software name',
      png.includes('tEXtCopyright\0Microsoft Rocketbox, MIT License') && png.includes('tEXtSoftware\0rocketbox-threejs'));
    const image = await page.locator('#open-png').evaluate(async (link) => {
      const img = document.createElement('img');
      img.src = link.href;
      await img.decode();
      const canvas = document.createElement('canvas');
      canvas.width = canvas.height = 64;
      const ctx = canvas.getContext('2d');
      ctx.drawImage(img, 0, 0, 64, 64);
      const alpha = ctx.getImageData(0, 0, 64, 64).data.filter((_, i) => i % 4 === 3);
      return Math.max(img.width, img.height) === 1024 && alpha.includes(0) && alpha.some((a) => a > 0);
    });
    check('the 1024 px PNG contains an avatar and transparent pixels', image);
    await page.keyboard.press('Escape');
    check('Escape closes only the picture dialog', await page.locator('#picture').isVisible() && !await page.locator('#picture-options').isVisible());
    check('saving restores the viewer size', await dimensions() === before);
  }

  // The OS palette removes author colors unless selected controls deliberately
  // use the paired system colors. Check the actual built viewer and its toggles.
  if (opened) {
    await page.emulateMedia({ forcedColors: 'active' });
    const palette = await page.evaluate(() => {
      const sample = document.createElement('span');
      sample.style.cssText = 'forced-color-adjust:none;background:Highlight;color:HighlightText';
      document.body.append(sample);
      const style = window.getComputedStyle(sample);
      const colors = [style.backgroundColor, style.color].join('/');
      sample.remove();
      return colors;
    });
    const colors = (selector) => page.locator(selector).first().evaluate(async (node) => {
      // Read the final palette, not an intermediate frame of a button transition.
      await Promise.allSettled(node.getAnimations().map((animation) => animation.finished));
      const style = window.getComputedStyle(node);
      return [style.backgroundColor, style.color].join('/');
    });
    for (const [group, name] of [['#lods', 'level'], ['#anim-cats', 'category'], ['#anim-clips', 'clip']]) {
      const selected = await colors(`${group} input:checked + label`);
      const unselected = `${group} input:not(:checked) + label`;
      const other = (await page.locator(unselected).count()) ? await colors(unselected) : null;
      check(`forced colours distinguish the selected ${name}`, selected === palette && other !== palette, JSON.stringify({ selected, other, palette }));
    }
    const size = await page.locator('#lods input:checked + label .seg-size').evaluate((node) =>
      window.getComputedStyle(node).color === window.getComputedStyle(node.parentElement).color,
    );
    check('forced colours keep the selected level size legible', size);
    const loop = await colors('#anim-loop');
    const inPlace = await colors('#anim-inplace');
    const unpressed = await colors('#anim-pause');
    check('forced colours distinguish pressed toggles', loop === palette && inPlace === palette && unpressed !== palette, JSON.stringify({ loop, inPlace, unpressed, palette }));
    const pause = page.locator('#anim-pause');
    await pause.click();
    check('forced colours follow the Pause toggle after clicking it', (await pause.getAttribute('aria-pressed')) === 'true' && (await colors('#anim-pause')) === palette);
    await pause.click();
    await page.emulateMedia({ forcedColors: 'none' });
  }

  // Without a viewer there is no Next to press.
  if (opened && cards.length > 1) {
    // The next avatar: in the fixture, the other skeleton and its clip set.
    const next = cards[1];
    await page.locator('#next').click();
    await shown(next);
  }

  // ---------- back ----------
  await page.keyboard.press('Escape');
  await page.waitForFunction(() => document.body.dataset.view === 'gallery', null, { timeout: TIMEOUT });
  ok('Escape returns to the gallery');
  // a late console message or request still counts
  await page.waitForTimeout(250);
} catch (err) {
  fail(`the test stopped: ${err.message}`);
} finally {
  await browser.close();
  await site?.close();
}

console.log(problems.length ? `\nSMOKE TEST FAILED (${problems.length}):\n${problems.map((p) => `- ${p}`).join('\n')}` : '\nSmoke test passed');
process.exit(problems.length ? 1 : 0);
