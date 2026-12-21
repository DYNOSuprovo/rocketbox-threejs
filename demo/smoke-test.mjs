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
  // The unenhanced document also has to work when script loading is blocked
  // while the browser's JavaScript setting is still on.
  for (const mode of ['JavaScript disabled', 'scripts blocked by CSP', 'external scripts blocked']) {
    const fallback = await browser.newContext({ javaScriptEnabled: mode !== 'JavaScript disabled' });
    try {
      await fallback.route('**/*', async (route) => {
        if (mode === 'scripts blocked by CSP' && route.request().isNavigationRequest()) {
          const response = await route.fetch();
          return route.fulfill({ response, headers: { ...response.headers(), 'content-security-policy': "script-src 'none'" } });
        }
        return route.request().resourceType() === 'script' ? route.abort() : route.continue();
      });
      const page = await fallback.newPage();
      await page.goto(base, { waitUntil: 'load' });
      const notice = page.locator('#gallery-fallback');
      check(`${mode}: gallery explains that it needs JavaScript`, await notice.isVisible() && /need JavaScript/i.test(await notice.innerText()));
      check(`${mode}: filters are hidden`, !(await page.locator('#filters').isVisible()));
      const destinations = await notice.getByRole('link').evaluateAll((links) => links.map((link) => link.href));
      check(`${mode}: links lead to the repository, avatar list and release downloads`,
        ['https://github.com/ch-bas/rocketbox-threejs', 'https://github.com/ch-bas/rocketbox-threejs#the-avatars',
          'https://github.com/ch-bas/rocketbox-threejs/releases'].every((url) => destinations.includes(url)));
      check(`${mode}: the header links to working example source`,
        await page.getByRole('link', { name: 'Examples', exact: true }).getAttribute('href') ===
          'https://github.com/ch-bas/rocketbox-threejs/tree/main/examples');
    } finally {
      await fallback.close();
    }
  }
  // Keep the report request in flight until we inspect the actual rendered page.
  const delayed = await browser.newContext();
  try {
    await delayed.route((url) => url.origin !== origin, (route) => route.fulfill({ body: '' }));
    let resumeReport;
    const pendingReport = new Promise((resolve) => { resumeReport = resolve; });
    await delayed.route('**/report.json', async (route) => {
      await pendingReport;
      await route.continue();
    });
    try {
      const page = await delayed.newPage();
      const reportStarted = page.waitForRequest('**/report.json');
      await page.goto(base, { waitUntil: 'domcontentloaded' });
      await reportStarted;
      check('with report.json pending, only the interactive gallery chrome is visible',
        !(await page.locator('#gallery-fallback').isVisible()) &&
        await page.locator('#gallery-hello').isVisible() && await page.locator('#filters').isVisible());
      check('with report.json pending, Examples already points to the in-page view',
        await page.locator('#examples-link').getAttribute('href') === './#examples');
    } finally {
      resumeReport();
    }
  } finally {
    await delayed.close();
  }
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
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
  check('the interactive gallery shows filters instead of the JavaScript notice',
    await page.locator('#filters').isVisible() && !(await page.locator('#gallery-fallback').isVisible()));
  check('the enhanced Examples link opens the in-page view',
    await page.getByRole('link', { name: 'Examples', exact: true }).getAttribute('href') === './#examples');
  const cards = await page.evaluate(() => [...document.querySelectorAll('#grid a.avatar-card')].map((a) => a.dataset.id));
  const expected = site ? site.report.avatars.map((a) => a.name) : null;
  if (expected) check(`the gallery lists the fixture's avatars (${expected.join(', ')})`, expected.every((id) => cards.includes(id)) && cards.length === expected.length, `it lists ${cards.join(', ') || 'none'}`);
  else check(`the gallery lists avatars (${cards.length})`, cards.length > 0);
  if (cards.length === 0) throw new Error('no avatar card to open');
  const id = cards[0];
  const direct = await browser.newContext();
  try {
    await direct.route((url) => url.origin !== origin, (route) => route.fulfill({ body: '' }));
    // Capture visits locally. Simulate the automatic page view unless the
    // app defers it until the avatar and its level have been resolved.
    await direct.route('https://gc.zgo.at/count.js', (route) => route.fulfill({
      contentType: 'application/javascript',
      body: `
        window.visits = [];
        window.goatcounter.count = (visit) => window.visits.push(visit);
        if (!window.goatcounter.no_onload) window.goatcounter.count({});
      `,
    }));
    let resumeModel;
    const pendingModel = new Promise((resolve) => { resumeModel = resolve; });
    await direct.route('**/*.glb', async (route) => {
      await pendingModel;
      await route.continue();
    });
    try {
      const page = await direct.newPage();
      const modelStarted = page.waitForRequest('**/*.glb');
      await page.goto(new URL(`?avatar=${encodeURIComponent(id)}`, base).href, { waitUntil: 'domcontentloaded' });
      await modelStarted;
      await page.waitForLoadState('load');
      const visits = await page.evaluate(() => window.visits);
      const path = new URL(base).pathname + `?avatar=${id}&lod=mid`;
      const title = `${id.replace(/_/g, ' ')} (mid) · rocketbox-threejs`;
      check('a direct link counts the resolved avatar once', visits.length === 1 &&
        visits[0].path === path && visits[0].title === title, JSON.stringify(visits));
      await page.locator('#home-link').click();
      await page.waitForFunction(() => document.body.dataset.view === 'gallery');
      check('returning to the gallery while a direct-linked model loads keeps the interactive chrome',
        !(await page.locator('#gallery-fallback').isVisible()) && await page.locator('#filters').isVisible());
    } finally {
      resumeModel();
    }
  } finally {
    await direct.close();
  }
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
    check('As shown reports the drawing buffer size',
      (await page.locator('#picture-size option').first().textContent()).includes(before.replace('x', ' × ')));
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
    // Playwright receives download events asynchronously, after the encoder callback returns.
    await page.waitForTimeout(500);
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

  // Use the actual sequential focus order, not a programmatic jump to Copy
  // or a CSS ordering check. The fixture has both Viseme and ARKit sliders.
  if (opened) {
    await page.locator('#lods input:checked').focus();
    let copyReached = false;
    let crossedSlider = false;
    let presses = 0;
    while (presses < 30 && !copyReached) {
      await page.keyboard.press('Tab');
      presses += 1;
      const focused = await page.evaluate(() => ({
        copy: document.activeElement?.id === 'copy',
        slider: document.activeElement?.matches('#morphs input[type="range"]'),
      }));
      copyReached = focused.copy;
      crossedSlider ||= focused.slider;
    }
    check('Copy is within 30 Tabs of the level picker, before the face sliders',
      copyReached && !crossedSlider,
      `after ${presses} Tabs: Copy reached = ${copyReached}; passed a slider = ${crossedSlider}`);

    const sliders = page.locator('#morphs input[type="range"]');
    const total = await sliders.count();
    if (site) check('the fixture supplies face sliders', total > 0);
    if (total > 0) {
      await page.locator('#face-card > summary').focus();
      const reached = new Set();
      const changed = new Set();
      const groups = await page.locator('#morphs details').count();
      for (let steps = 0; reached.size < total && steps < total + groups + 2; steps += 1) {
        await page.keyboard.press('Tab');
        const focused = await page.evaluate(() => {
          const el = document.activeElement;
          return {
            slider: el?.matches('#morphs input[type="range"]') ? el.id : null,
            closed: el?.matches('#morphs details:not([open]) > summary'),
          };
        });
        if (focused.closed) await page.keyboard.press('Enter');
        if (!focused.slider) continue;
        reached.add(focused.slider);
        const slider = page.locator('#morphs input:focus');
        const before = Number(await slider.inputValue());
        await page.keyboard.press('ArrowRight');
        const after = Number(await slider.inputValue());
        const output = await slider.evaluate((el) => el.nextElementSibling.textContent);
        if (after > before) {
          await page.keyboard.press('ArrowLeft');
          if (Number(await slider.inputValue()) === before && output === after.toFixed(2)) changed.add(focused.slider);
        }
      }
      check('all face sliders remain reachable and adjustable by keyboard',
        reached.size === total && changed.size === total,
        `reached ${reached.size}/${total}, adjusted ${changed.size}/${total}`);
    }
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

  // The Props switch: on from the start; a clip that mimes holding something
  // gets its object in the hand, and the switch takes it away and gives it
  // back. On the fixture (three clips that hold nothing) this only proves
  // the switch's state: the prop path runs only with DEMO_URL against a full
  // site, whose clip set has phone_talk.
  if (opened) {
    const button = page.locator('#anim-props');
    const held = () => page.evaluate(() => JSON.stringify(window.rocketboxDemo.props()));
    check('the Props switch starts on', (await button.getAttribute('aria-pressed')) === 'true');
    const phone = JSON.stringify([{ hand: 'right', grip: 'phone' }]);
    if (await page.locator('#clip-phone_talk').count() === 0 && await page.locator('#anim-cat-action').count()) {
      await page.locator('label[for="anim-cat-action"]').click();
    }
    const withPhone = (await page.locator('#clip-phone_talk').count()) > 0;
    if (withPhone) await page.locator('label[for="clip-phone_talk"]').click();
    const before = await held();
    check(withPhone ? 'phone_talk puts a phone in the right hand' : 'a clip that holds nothing gets no props', before === (withPhone ? phone : '[]'), before);
    await button.click();
    const off = await held();
    check('the Props switch takes the props away', (await button.getAttribute('aria-pressed')) === 'false' && off === '[]', off);
    await button.click();
    const on = await held();
    check('the Props switch gives them back', (await button.getAttribute('aria-pressed')) === 'true' && on === before, on);
  }

  // The fixture starts at mid and also has low. Leave the plain example
  // selected while changing level so a stale URL in either control fails.
  if (opened && site) {
    const code = page.locator('#snippet');
    const download = page.locator('#download');
    await page.locator('label[for="loader-three"]').click();
    for (const lod of ['mid', 'low']) {
      if (lod === 'low') {
        await page.locator('label[for="lod-low"]').click();
        await page.waitForFunction(() => window.rocketboxDemo.current()?.lod === 'low', null, { timeout: TIMEOUT });
      }
      const file = `${id}.${lod}.glb`;
      const url = new URL(file, base).href;
      const size = await page.locator('#lods input:checked + label .seg-size').textContent();
      check(`${lod}: the download matches the selected file and size`,
        await download.getAttribute('download') === file && await download.evaluate((a) => a.href) === url &&
        await download.textContent() === `Download .glb (${size})`);
      check(`${lod}: plain three.js uses the full download URL`, (await code.textContent()).includes(url));
    }
    await page.locator('label[for="loader-rocketbox"]').click();
    check('the Rocketbox example follows the level too', (await code.textContent()).includes("lod: 'low'"));
  }

  // Without a viewer there is no Next to press.
  if (opened && cards.length > 1) {
    // The next avatar: in the fixture, the other skeleton and its clip set.
    const next = cards[1];
    // Pick an expression and step on while a second one is still fading in:
    // the next avatar must show the second expression whole, nothing of the first.
    await page.selectOption('#expression', 'happy');
    await page.waitForTimeout(500);
    await page.selectOption('#expression', 'surprised');
    await page.waitForTimeout(100);
    await page.locator('#next').click();
    await shown(next);
    const slider = (name) => page.locator(`#m-${name}`).inputValue().then(Number);
    const face = { select: await page.inputValue('#expression'), smile: await slider('AK_44_MouthSmileLeft'), jaw: await slider('AK_25_JawOpen') };
    check('an expression fading when the avatar changes lands whole on the next one',
      face.select === 'surprised' && face.smile === 0 && face.jaw === 0.5, JSON.stringify(face));
    // A slider moved off the expression: the picker says Custom, and picking the expression again re-applies it.
    await page.locator('#m-AK_25_JawOpen').fill('0.2');
    const custom = await page.inputValue('#expression');
    await page.selectOption('#expression', 'surprised');
    await page.waitForFunction(() => document.getElementById('m-AK_25_JawOpen').value === '0.5', null, { timeout: 5000 }).catch(() => {});
    check('a slider tweak makes the picker say Custom, and the expression re-applies',
      custom === 'custom' && (await slider('AK_25_JawOpen')) === 0.5, JSON.stringify({ custom, jaw: await slider('AK_25_JawOpen') }));

    // Without reduced motion, an active auto-rotate carries on across avatars.
    const canvasMoves = async (targetPage) => {
      const first = await targetPage.locator('#scene').screenshot();
      await targetPage.waitForTimeout(800);
      const second = await targetPage.locator('#scene').screenshot();
      return !first.equals(second);
    };
    await page.locator('#rotate').click();
    await page.locator('#prev').click();
    await shown(id);
    await page.locator('#anim-pause').click();
    check('without reduced motion, auto-rotate stays pressed and keeps turning on the next avatar',
      (await page.locator('#rotate').getAttribute('aria-pressed')) === 'true' && await canvasMoves(page));
    await page.locator('#rotate').click();
    await page.locator('#anim-pause').click();

    // Under reduced motion, stepping to another avatar stops auto-rotate and clears the button's pressed state.
    const reduced = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' });
    try {
      await reduced.route(
        (url) => url.origin !== origin,
        (route) => route.fulfill({ status: 200, contentType: 'text/javascript', body: '' }),
      );
      const rpage = await reduced.newPage();
      await rpage.goto(new URL(`?avatar=${encodeURIComponent(id)}`, base).href, { waitUntil: 'load' });
      await rpage.waitForFunction((n) => document.body.dataset.ready === n, id, { timeout: TIMEOUT });
      const rotate = rpage.locator('#rotate');
      await rotate.click();
      check('reduced motion: clicking Auto-rotate presses the button', (await rotate.getAttribute('aria-pressed')) === 'true');
      await rpage.locator('#next').click();
      await rpage.waitForFunction((n) => document.body.dataset.ready === n, next, { timeout: TIMEOUT });
      check('reduced motion: Next clears Auto-rotate pressed state and stops rotation',
        (await rotate.getAttribute('aria-pressed')) === 'false' && !(await canvasMoves(rpage)));
      await rotate.click();
      check('reduced motion: one click on Auto-rotate starts rotation and presses the button',
        (await rotate.getAttribute('aria-pressed')) === 'true' && await canvasMoves(rpage));
      await rpage.locator('#prev').click();
      await rpage.waitForFunction((n) => document.body.dataset.ready === n, id, { timeout: TIMEOUT });
      check('reduced motion: Previous clears Auto-rotate pressed state and stops rotation',
        (await rotate.getAttribute('aria-pressed')) === 'false' && !(await canvasMoves(rpage)));
    } finally {
      await reduced.close();
    }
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
