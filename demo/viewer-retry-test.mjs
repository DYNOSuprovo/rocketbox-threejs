// Headless check of a viewer that does not open, at a phone, a phone on its
// side, a tablet and a desktop size:
//
// - the viewer script answers 404 once (a network blip): the stage says so in
//   plain words and offers "Try again", with focus on the button and without
//   the panel or Previous/Next; Try again, or the next avatar, asks for the
//   script again (by a new URL: WebKit remembers a failed one) and the viewer opens;
// - it answers 404 twice (a tab kept open across a deploy, after which the
//   hashed file is gone): the second error offers "Reload the page", and the
//   button reloads;
// - offline: the error says so and offers "Try again", never a reload;
// - the viewer cannot start (no WebGL): its own message, and Try again starts
//   it without loading the script a second time.
//
//   npm run demo:test:retry                     starts Vite on a free port itself
//   DEMO_URL=http://localhost:5173/ npm run demo:test:retry
//   BROWSER=webkit npm run demo:test:retry      chromium (default) or webkit
//   CHROMIUM_PATH=…                             another Chromium than Playwright's own
//
// Exits 1 when a check fails. Needs out/ from `npm run build`.

/* global document, window, getComputedStyle, HTMLCanvasElement */

import { join, resolve } from 'node:path';
import { chromium, webkit } from 'playwright';
import { browserArgs } from './test-site.mjs';

const ROOT = resolve(import.meta.dirname, '..');
const SIZES = [
  { width: 390, height: 844 },
  { width: 844, height: 390 },
  { width: 768, height: 1024 },
  { width: 1440, height: 900 },
];
// The viewer script: /viewer.js from Vite's server, assets/viewer-<hash>.js in a build.
const VIEWER_SCRIPT = /\/viewer(-[\w-]+)?\.js(\?.*)?$/;
const ENGINE = process.env.BROWSER === 'webkit' ? 'webkit' : 'chromium';

let failed = false;
function check(size, what, ok, detail) {
  if (!ok) failed = true;
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${ENGINE} ${size.width}x${size.height} ${what}${ok ? '' : `: ${JSON.stringify(detail)}`}`);
}

let server = null;
let browser = null;

// A page whose first `failures` requests for the viewer script answer 404.
async function open(size, failures) {
  const context = await browser.newContext({ viewport: size, hasTouch: size.width < 900, isMobile: size.width < 900 });
  const page = await context.newPage();
  const seen = { requests: 0, served: 0, urls: [] };
  await page.route(VIEWER_SCRIPT, (route) => {
    seen.requests += 1;
    seen.urls.push(new URL(route.request().url()).search);
    if (seen.requests <= failures) return route.fulfill({ status: 404, contentType: 'text/plain', body: 'Not found' });
    seen.served += 1;
    return route.continue();
  });
  // WebGL can be switched off (window.noWebGL) for the viewer that cannot start.
  await page.addInitScript(() => {
    const getContext = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (type, ...rest) {
      return window.noWebGL && /webgl/.test(type) ? null : getContext.call(this, type, ...rest);
    };
  });
  await page.goto(process.env.DEMO_URL ?? server.resolvedUrls.local[0]);
  await page.waitForFunction(() => document.body.dataset.app === 'ready');
  const ids = await page.evaluate(() => [...document.querySelectorAll('#grid a.avatar-card')].slice(0, 2).map((a) => a.dataset.id));
  const click = (id) => page.locator(`#grid a.avatar-card[data-id="${id}"]`).click();
  // The error once it shows with `button` (or without one, for null).
  const error = async (button) => {
    await page
      .waitForFunction(
        (label) => !document.getElementById('error').hidden && (document.querySelector('#error button')?.textContent ?? null) === label,
        button,
        { timeout: 15_000 },
      )
      .catch(() => {});
    return page.evaluate(() => {
      const box = document.getElementById('error');
      const el = box.querySelector('button');
      const at = el?.getBoundingClientRect();
      const style = el ? getComputedStyle(el) : null;
      const visible = (node) => node.getClientRects().length > 0;
      return {
        shown: !box.hidden,
        text: box.firstChild?.textContent.trim(),
        button: el?.textContent ?? null,
        buttonInView: !!at && at.top >= 0 && at.bottom <= window.innerHeight && at.left >= 0 && at.right <= window.innerWidth,
        focus: document.activeElement === el ? 'button' : document.activeElement?.id || document.activeElement?.tagName,
        ring: !!style && style.outlineStyle === 'solid' && parseFloat(style.outlineWidth) >= 2,
        shell: ['.panel', '#prev', '#next', '#loading'].filter((sel) => visible(document.querySelector(sel))),
        back: visible(document.getElementById('back')),
      };
    });
  };
  // The error is in plain words, has `button` with focus and a focus ring on screen, and no dead controls.
  const plain = (e, button) =>
    e.shown &&
    e.button === button &&
    !/https?:|\.js|module|fetch/i.test(e.text) &&
    e.focus === 'button' &&
    e.ring &&
    e.buttonInView &&
    e.shell.length === 0 &&
    e.back;
  // Back to the gallery; the id of the card that has the focus once `id`'s card took it (or did not).
  const backToGallery = async (id) => {
    await page.goBack();
    await page.waitForFunction(() => document.body.dataset.view === 'gallery');
    await page.waitForFunction((name) => document.activeElement?.dataset?.id === name, id, { timeout: 5_000 }).catch(() => {});
    return page.evaluate(() => document.activeElement?.dataset?.id);
  };
  // True once the avatar shows, with the panel back and the error gone.
  const opened = async (id) => {
    const ready = await page
      .waitForFunction((n) => document.body.dataset.ready === n, id, { timeout: 30_000 })
      .then(() => true, () => false);
    const state = await page.evaluate(() => ({
      error: !document.getElementById('error').hidden,
      panel: document.querySelector('.panel').getClientRects().length > 0,
      next: document.getElementById('next').getClientRects().length > 0,
      focus: document.activeElement?.id || document.activeElement?.tagName,
    }));
    return { ready, ...state, ok: ready && !state.error && state.panel && state.next };
  };
  return { context, page, seen, ids, click, error, plain, backToGallery, opened };
}

async function failsOnceThenNextAvatar(size) {
  const { context, seen, ids, click, error, plain, backToGallery, opened } = await open(size, 1);
  await click(ids[0]);
  const e = await error('Try again');
  check(size, 'a failed load of the viewer script: plain words, Try again with focus, no dead controls', plain(e, 'Try again') && e.text === 'The viewer did not load.', e);
  let focus = await backToGallery(ids[0]);
  check(size, 'back from the failed viewer lands on the card', focus === ids[0], { focus });
  await click(ids[1]);
  const o = await opened(ids[1]);
  check(size, 'the next avatar click asks for the script again, by a new URL', seen.requests === 2 && seen.urls[0] !== seen.urls[1], seen);
  check(size, 'and the viewer opens, with its panel and focus on the avatar name', o.ok && o.focus === 'viewer-title', o);
  focus = await backToGallery(ids[1]);
  check(size, 'back from the viewer lands on the card', focus === ids[1], { focus });
  await context.close();
}

async function failsOnceThenTryAgain(size) {
  const { context, page, seen, ids, click, error, opened } = await open(size, 1);
  await click(ids[0]);
  await error('Try again');
  await page.locator('#error button').click();
  const o = await opened(ids[0]);
  check(size, 'Try again asks for the script again and opens the avatar, focus on its name', seen.requests === 2 && o.ok && o.focus === 'viewer-title', { ...o, ...seen });
  // Later avatars use the script that loaded: no further request.
  await page.evaluate(() => document.getElementById('next').click());
  await page.waitForFunction((n) => document.body.dataset.ready && document.body.dataset.ready !== n, ids[0], { timeout: 30_000 }).catch(() => {});
  check(size, 'the script is served once', seen.served === 1 && seen.requests === 2, seen);
  await context.close();
}

async function failsTwice(size) {
  const { context, page, seen, ids, click, error, plain, backToGallery, opened } = await open(size, 2);
  await click(ids[0]);
  await error('Try again');
  await backToGallery(ids[0]);
  await click(ids[1]);
  const e = await error('Reload the page');
  check(size, 'second failure: the script was asked for again', seen.requests === 2, seen);
  check(size, 'second failure: plain words and "Reload the page" with focus', plain(e, 'Reload the page') && /out of date/.test(e.text), e);
  if (e.button === 'Reload the page') {
    await Promise.all([page.waitForEvent('load'), page.locator('#error button').click()]);
    const o = await opened(ids[1]);
    check(size, 'the button reloads the page, which opens the avatar', o.ok, { ...o, ...seen });
  }
  await context.close();
}

async function offline(size) {
  const { context, page, ids, click, error, plain, opened } = await open(size, 0);
  await context.setOffline(true);
  await click(ids[0]);
  let e = await error('Try again');
  check(size, 'offline: the error says so and offers Try again', plain(e, 'Try again') && /offline/.test(e.text), e);
  await page.locator('#error button').click();
  await page.waitForTimeout(500);
  e = await error('Try again');
  check(size, 'offline a second time: still Try again, no reload', plain(e, 'Try again') && /offline/.test(e.text), e);
  await context.setOffline(false);
  await page.locator('#error button').click();
  const o = await opened(ids[0]);
  check(size, 'back online, Try again opens the avatar', o.ok && o.focus === 'viewer-title', o);
  await context.close();
}

async function cannotStart(size) {
  const { context, page, seen, ids, click, error, opened } = await open(size, 0);
  await page.evaluate(() => (window.noWebGL = true));
  await click(ids[0]);
  let e = await error('Try again');
  const own = (x) => x.shown && x.button === 'Try again' && /could not start/.test(x.text) && x.focus === 'button' && x.ring && x.shell.length === 0;
  check(size, 'a viewer that cannot start explains why, with Try again', own(e) && /WebGL is unavailable/.test(e.text) && !/THREE/.test(e.text), e);
  for (const id of ['viewer-title', 'viewer-tags']) {
    const element = page.locator(`#${id}`);
    check(size, `${id} still shows without WebGL`, (await element.isVisible()) && !!(await element.innerText()).trim(), e);
  }
  await page.locator('#error button').click();
  await page.waitForTimeout(500);
  e = await error('Try again');
  check(size, 'and says the same the second time, not "out of date"', own(e), e);
  await page.evaluate(() => (window.noWebGL = false));
  await page.locator('#error button').click();
  const o = await opened(ids[0]);
  check(size, 'once it can start, Try again opens the avatar', o.ok, o);
  check(size, 'without loading the script a second time', seen.requests === 1, seen);
  await context.close();
}

try {
  if (!process.env.DEMO_URL) {
    const { createServer } = await import('vite');
    server = await createServer({ configFile: join(ROOT, 'demo', 'vite.config.js'), server: { port: 0 }, logLevel: 'warn' });
    await server.listen();
  }
  browser =
    ENGINE === 'webkit'
      ? await webkit.launch({ headless: true })
      : await chromium.launch({
          headless: true,
          // The GPU on macOS, SwiftShader elsewhere (a CI runner has no GPU); DEMO_GL picks another.
          args: browserArgs(),
          ...(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {}),
        });
  for (const size of SIZES) {
    for (const scenario of [failsOnceThenNextAvatar, failsOnceThenTryAgain, failsTwice, offline, cannotStart]) await scenario(size);
  }
} catch (err) {
  console.error(err);
  failed = true;
} finally {
  await browser?.close();
  await server?.close();
}
console.log(failed ? 'VIEWER RETRY CHECK FAILED' : 'Viewer retry check passed');
process.exit(failed ? 1 : 0);
