// node --test viewer-panel.test.mjs   (or: npm test)

import assert from 'node:assert/strict';
import { join } from 'node:path';
import { after, before, test } from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { createServer } from 'vite';

const TABS = ['animation', 'face', 'stats', 'code'];

const sampleRow = {
  id: 'Female_Adult_01',
  name: 'Female Adult 01',
  gender: 'female',
  age: 'adult',
  profession: 'Everyday',
  lods: ['mid'],
  levels: {
    mid: { file: 'Female_Adult_01.mid.glb', bytes: 1024, gzipBytes: 512, triangles: 1000, morphTargets: 67, textures: 2 },
  },
  bones: 80,
  midBytes: 1024,
  thumbnail: 'thumbs/Female_Adult_01.webp',
};

const noop = () => {};

function baseProps(tab) {
  return {
    row: sampleRow,
    lod: 'mid',
    onLod: noop,
    talking: false,
    canTalk: true,
    onTalk: noop,
    autoRotate: false,
    onAutoRotate: noop,
    lighting: 'studio',
    onLighting: noop,
    view: 'body',
    onView: noop,
    loaded: null,
    loading: false,
    anim: { clip: 'idle', category: 'idle', loop: true, inPlace: true, paused: false, fade: 0.3 },
    onCategory: noop,
    onClip: noop,
    onLoop: noop,
    onInPlace: noop,
    onPause: noop,
    onFade: noop,
    weights: new Map(),
    onWeight: noop,
    onResetFace: noop,
    tab,
    onTab: noop,
  };
}

function attrs(tag) {
  const map = new Map();
  for (const [, name, value] of tag.matchAll(/([a-zA-Z0-9:-]+)="([^"]*)"/g)) {
    map.set(name, value);
  }
  return map;
}

let server;
let ViewerPanel;
let hadLocation;
let prevLocation;
let hadMatchMedia;
let prevMatchMedia;

before(async () => {
  hadLocation = 'location' in globalThis;
  prevLocation = globalThis.location;
  if (!hadLocation) globalThis.location = { search: '' };

  hadMatchMedia = 'matchMedia' in globalThis;
  prevMatchMedia = globalThis.matchMedia;
  if (!hadMatchMedia) globalThis.matchMedia = () => ({ matches: true });

  const root = import.meta.dirname;
  server = await createServer({
    root,
    configFile: join(root, 'vite.config.js'),
    server: { middlewareMode: true },
    appType: 'custom',
    logLevel: 'silent',
  });
  ({ ViewerPanel } = await server.ssrLoadModule('/src/ViewerPanel.tsx'));
});

after(async () => {
  await server?.close();
  if (!hadLocation) delete globalThis.location;
  else globalThis.location = prevLocation;
  if (!hadMatchMedia) delete globalThis.matchMedia;
  else globalThis.matchMedia = prevMatchMedia;
});

for (const selected of TABS) {
  test(`tab "${selected}": every aria-controls references an existing element`, () => {
    const html = renderToStaticMarkup(createElement(ViewerPanel, baseProps(selected)));

    const ids = new Set([...html.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]));
    for (const [, target] of html.matchAll(/\saria-controls="([^"]+)"/g)) {
      assert.ok(ids.has(target), `aria-controls="${target}" does not match any element id`);
    }

    const tabs = [...html.matchAll(/<button\b[^>]*role="tab"[^>]*>/g)].map((m) => attrs(m[0]));
    const panels = [...html.matchAll(/<div\b[^>]*role="tabpanel"[^>]*>/g)].map((m) => attrs(m[0]));

    assert.equal(tabs.length, TABS.length);
    assert.equal(panels.length, 1);

    const panel = panels[0];
    const panelId = panel.get('id');
    assert.ok(panelId, 'tabpanel has an id');

    for (const tab of tabs) {
      const tabName = tab.get('data-tab');
      if (tabName === selected) {
        assert.equal(tab.get('aria-selected'), 'true');
        assert.equal(tab.get('tabindex'), '0');
        assert.equal(tab.get('aria-controls'), panelId);
        assert.equal(panel.get('aria-labelledby'), tab.get('id'));
      } else {
        assert.equal(tab.get('aria-selected'), 'false');
        assert.equal(tab.get('tabindex'), '-1');
        assert.equal(tab.has('aria-controls'), false, `unselected tab "${tabName}" should not set aria-controls`);
      }
    }
  });
}
