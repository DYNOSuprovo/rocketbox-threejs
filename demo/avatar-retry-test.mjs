// Run after npm run demo:build. Block one request at a time on the fixture site.
/* global document, getComputedStyle, window */
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { browserArgs, serveFixtureSite } from './test-site.mjs';

const site = await serveFixtureSite();
const browser = await chromium.launch({ args: browserArgs() });
const page = await browser.newPage({ reducedMotion: 'reduce' });
const ready = (id) => page.waitForFunction((name) => document.body.dataset.ready === name, id);
const blockOnce = (pattern) => page.route(pattern, (route) => route.fulfill({ status: 503 }), { times: 1 });

try {
  await page.goto(site.url);
  const [first, second] = await page.locator('#grid a.avatar-card').evaluateAll((links) => links.map((a) => a.dataset.id));
  await page.locator('#grid a.avatar-card').first().click();
  await ready(first);

  const height = await page.locator('#stats').evaluate((stats) => stats.offsetHeight);
  const pattern = `**/${second}.mid.glb`;
  let duringLoad;
  await page.route(pattern, async (route) => {
    duringLoad = await page.locator('#stats').evaluate((stats) => ({
      height: stats.offsetHeight,
      visibility: getComputedStyle(stats).visibility,
    }));
    await route.fulfill({ status: 503 });
  }, { times: 1 });
  await page.locator('#next').click();
  await ready('error');
  assert.deepEqual(duringLoad, { height, visibility: 'hidden' });
  assert.equal(await page.evaluate(() => window.rocketboxDemo.current()), null);
  assert.equal(await page.locator('#stats').textContent(), '');
  assert.equal(await page.locator('#picture').isDisabled(), true);
  assert.equal(await page.locator('#anim-card').isVisible(), false);
  assert.equal(await page.locator('#error button').evaluate((el) => el === document.activeElement), true);
  await page.keyboard.press('Enter');
  await ready(second);
  assert.equal(await page.locator('#stats').isVisible(), true);
  assert.ok((await page.locator('#stats').textContent()).includes(second));
  assert.equal(await page.locator('#error').isVisible(), false);

  // A failed report must leave the requested avatar in the URL for the retry.
  await blockOnce('**/report.json');
  await page.reload();
  await page.locator('#count button').waitFor();
  assert.equal(new URL(page.url()).searchParams.get('avatar'), second);
  assert.equal(await page.locator('#empty').isVisible(), false);
  await blockOnce('**/animations/*.glb');
  await page.locator('#count button').click();
  await ready(second);
  assert.equal(await page.locator('#anim-card').isVisible(), false);
  assert.match(await page.locator('#anim-error').innerText(), /animation/i);
  assert.equal(await page.locator('#picture').isEnabled(), true);

  await page.locator('#prev').click();
  await ready(first);
  assert.equal(await page.locator('#anim-error').isVisible(), false);
  assert.equal(await page.locator('#anim-card').isVisible(), true);
  console.log('Avatar, gallery and animation recovery passed');
} finally {
  await browser.close();
  await site.close();
}
