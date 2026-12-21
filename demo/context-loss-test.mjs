// Run after npm run demo:build. Compare the same frozen pose on both sides of a real context reset.
/* global document, requestAnimationFrame, window */
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { browserArgs, serveFixtureSite } from './test-site.mjs';

const site = await serveFixtureSite();
const browser = await chromium.launch({ args: browserArgs() });
const page = await browser.newPage({ viewport: { width: 1000, height: 640 }, reducedMotion: 'reduce' });
const canvas = page.locator('#scene');

async function frame() {
  await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))));
  return canvas.screenshot();
}

try {
  const id = site.report.avatars[0].name;
  await page.goto(`${site.url}?avatar=${id}&animTime=0`);
  await page.waitForFunction((name) => document.body.dataset.ready === name, id);
  const before = await frame();
  await canvas.evaluate((el) => {
    window.loss = el.getContext('webgl2').getExtension('WEBGL_lose_context');
    window.loss.loseContext();
  });
  const notice = page.getByText(/3D view was interrupted/);
  await notice.waitFor();
  assert.equal(await page.locator('#picture').isDisabled(), true);
  await page.evaluate(() => window.loss.restoreContext());
  await notice.waitFor({ state: 'hidden' });
  assert.equal(await page.locator('#picture').isEnabled(), true);
  const after = await frame();
  assert.doesNotMatch(await page.locator('.stage').innerText(), /3D view was interrupted/);
  assert.ok(after.equals(before), 'the lighting changed after WebGL was restored');
  await page.locator('#next').click();
  await page.waitForFunction((name) => document.body.dataset.ready === name, site.report.avatars[1].name);
  assert.equal(await page.locator('#error').isVisible(), false);
  console.log('Context loss, restored lighting and navigation passed');
} finally {
  await browser.close();
  await site.close();
}
