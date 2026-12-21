// The showcase shell: a gallery of avatar cards, the examples (#examples) and,
// for ?avatar=…, the 3D viewer. The viewer (and three.js) loads only when first opened.

import catalog from 'virtual:catalog';
import { DEFAULT_LOD, EXAMPLES_HASH, NO_PROFESSION, facets, filterAvatars, mergeAvatars, pageMeta, resolveRequest, viewFor } from './avatars.js';

const $ = (id) => document.getElementById(id);
const FILTER_KEYS = ['q', 'age', 'gender', 'profession'];

let avatars = [];
let viewer = null; // the viewer module's handle, once loaded
let viewerLoading = null;
let viewerFailures = 0; // loads of the viewer script that failed in a row
let lastCardId = null;
let examplesOpener = null; // the link that opened the examples, focused again on the way back

const cap = (s) => (s ? s.charAt(0).toUpperCase() + s.slice(1) : s);

function viewerHref(id, lod) {
  const params = new URLSearchParams();
  params.set('avatar', id);
  if (lod && lod !== DEFAULT_LOD) params.set('lod', lod);
  return `?${params}`;
}

// ---------- gallery ----------

function fillSelect(select, values, label = cap) {
  for (const v of values) select.append(new Option(label(v), v));
}

function tag(text, kind) {
  const span = document.createElement('span');
  span.className = `tag tag-${kind}`;
  span.textContent = text;
  return span;
}

function avatarTags(a) {
  const tags = [tag(cap(a.age), 'age')];
  if (a.gender) tags.push(tag(cap(a.gender), 'gender'));
  if (a.profession) tags.push(tag(a.profession, 'profession'));
  return tags;
}

function card(a) {
  const li = document.createElement('li');
  li.dataset.id = a.id;
  const link = document.createElement('a');
  link.className = 'avatar-card';
  link.href = viewerHref(a.id);
  link.dataset.id = a.id;

  const frame = document.createElement('div');
  frame.className = 'thumb';
  const img = document.createElement('img');
  img.loading = 'lazy';
  img.decoding = 'async';
  img.width = 256;
  img.height = 144;
  img.alt = '';
  img.addEventListener('error', () => frame.classList.add('thumb-missing'), { once: true });
  img.src = `./thumbs/${encodeURIComponent(a.id)}.webp`;
  frame.append(img);

  const body = document.createElement('div');
  body.className = 'card-body';
  const title = document.createElement('h2');
  title.className = 'card-title';
  title.textContent = a.name;
  const id = document.createElement('p');
  id.className = 'card-id';
  id.textContent = a.id;
  const tags = document.createElement('p');
  tags.className = 'tags';
  tags.append(...avatarTags(a));
  body.append(title, id, tags);
  link.append(frame, body);
  li.append(link);
  return li;
}

function readFilter() {
  const form = $('filters');
  return Object.fromEntries(FILTER_KEYS.map((k) => [k, form.elements[k].value.trim()]));
}

function applyFilter() {
  const shown = new Set(filterAvatars(avatars, readFilter()).map((a) => a.id));
  for (const li of $('grid').children) li.hidden = !shown.has(li.dataset.id);
  const n = shown.size;
  $('count').textContent =
    n === avatars.length ? `${n} avatars` : `${n} of ${avatars.length} avatars`;
  $('empty').hidden = n > 0;
}

function buildGallery() {
  const f = facets(avatars);
  fillSelect($('f-age'), f.age);
  fillSelect($('f-gender'), f.gender);
  if (avatars.some((a) => !a.profession)) $('f-profession').append(new Option('Everyday (none)', NO_PROFESSION));
  fillSelect($('f-profession'), f.profession, (v) => v);
  $('grid').replaceChildren(...avatars.map(card));
  const form = $('filters');
  form.addEventListener('input', applyFilter);
  form.addEventListener('submit', (e) => e.preventDefault());
  form.addEventListener('reset', () => setTimeout(applyFilter));
  $('empty-clear').addEventListener('click', () => {
    form.reset();
    $('q').focus();
  });
  $('grid').addEventListener('click', (e) => {
    const link = e.target.closest('a.avatar-card');
    if (!link || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    navigate(link.getAttribute('href'));
  });
  applyFilter();
}

// The canonical and Open Graph tags follow the view, so an avatar address
// names itself instead of the home page.
function setPageMeta(avatar) {
  const { canonical, ogTitle } = pageMeta(avatar);
  document.querySelector('link[rel="canonical"]')?.setAttribute('href', canonical);
  document.querySelector('meta[property="og:url"]')?.setAttribute('content', canonical);
  document.querySelector('meta[property="og:title"]')?.setAttribute('content', ogTitle);
  document.querySelector('meta[name="twitter:title"]')?.setAttribute('content', ogTitle);
}

// ---------- routing ----------

// The gallery's scroll position. Opening an avatar scrolls the page to the top,
// and back or forward to the gallery returns to where the visitor left it. Its
// history entry carries the position (`galleryScroll`), written when a link
// leaves the gallery, when the page is hidden, and at most once a second while
// it scrolls. An entry left by back or forward can no longer be written, so
// that position is kept here by the entry's key (`galleryKey`).
let galleryY = 0; // the last position seen while the gallery showed
let galleryKey = null; // the key of the gallery entry on screen
const leftAt = new Map(); // key → position, for entries left by back or forward
let scrollSaver = 0;

const onGallery = () => document.body.dataset.view === 'gallery' && viewFor(location.search, location.hash) === 'gallery';

// Browsers cap how often the history may be written (Safari: 100 times in
// 30 s) and throw past it: false then.
function writeHistory(push, state, href) {
  try {
    if (push) history.pushState(state, '', href);
    else if (href === undefined) history.replaceState(state, '');
    else history.replaceState(state, '', href);
    return true;
  } catch {
    return false;
  }
}

function saveGalleryScroll() {
  clearTimeout(scrollSaver);
  scrollSaver = 0;
  if (!onGallery()) return;
  galleryY = window.scrollY;
  writeHistory(false, { ...history.state, galleryKey, galleryScroll: galleryY });
}
addEventListener(
  'scroll',
  () => {
    if (!onGallery()) return;
    galleryY = window.scrollY;
    scrollSaver ||= setTimeout(saveGalleryScroll, 1000);
  },
  { passive: true },
);
addEventListener('pagehide', saveGalleryScroll);

// Back or forward away from the gallery (called before the new view shows).
function leaveGalleryByTraversal() {
  clearTimeout(scrollSaver);
  scrollSaver = 0;
  if (document.body.dataset.view === 'gallery' && galleryKey) leftAt.set(galleryKey, galleryY);
}

// The gallery entry now on screen: its key (a new entry gets one) and position.
function enterGallery() {
  galleryKey = history.state?.galleryKey ?? null;
  if (!galleryKey) {
    galleryKey = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
    writeHistory(false, { ...history.state, galleryKey });
  }
  galleryY = window.scrollY;
}

// Changes the URL and shows what it asks for. `replace` swaps the history
// entry (level changes); the returned promise settles when the view is shown.
// When the history cannot be written, the browser loads the URL instead.
function navigate(href, { replace = false } = {}) {
  if (!replace) saveGalleryScroll();
  if (!writeHistory(!replace, null, href)) {
    if (replace) location.replace(href);
    else location.assign(href);
    return Promise.resolve();
  }
  return route();
}

// The viewer script. A browser may remember a module that failed to load by
// its URL and never ask for it again (WebKit does), so each attempt after a
// failure adds a query to the URL of the same file. That URL is read from the
// import below as the build wrote it (./viewer-<hash>.js); if it cannot be
// read, the plain import runs again. The script's own imports are relative, so
// it shares every other module with the page whatever its query. The query
// changes only with a failure: once the script has loaded, asking again (a
// viewer that could not start) gets the same module, not a second copy.
const importViewer = () => import('./viewer.js');
let viewerRetry = 0; // failed loads of the script so far
function importViewerAgain() {
  const specifier = /\bimport\(\s*["'`]([^"'`]+)["'`]\s*\)/.exec(String(importViewer))?.[1];
  if (!specifier) return importViewer();
  const url = new URL(specifier, import.meta.url);
  url.searchParams.set('retry', String(viewerRetry));
  return import(/* @vite-ignore */ url.href);
}

// Loads the script and starts the viewer. A failure is not kept: the next
// avatar (or Try again) starts over. A script that did not load (a network
// blip, or a hashed file that a newer deploy removed) is marked `viewerScript`;
// a viewer that could not start (no WebGL, say) is marked `viewerStart`.
async function loadViewer() {
  let module;
  try {
    module = await (viewerRetry === 0 ? importViewer() : importViewerAgain());
  } catch (err) {
    viewerRetry += 1;
    if (navigator.onLine !== false) viewerFailures += 1; // offline says nothing about the file
    throw Object.assign(err, { viewerScript: true });
  }
  viewerFailures = 0;
  try {
    return module.createViewer({ avatars, navigate, viewerHref });
  } catch (err) {
    throw Object.assign(err, { viewerStart: true });
  }
}

async function ensureViewer() {
  viewerLoading ??= loadViewer().catch((err) => {
    viewerLoading = null;
    throw err;
  });
  viewer = await viewerLoading;
  return viewer;
}

// Without a viewer the stage shows alone, with the error and the way back:
// the panel and Previous/Next have nothing behind them (style.css).
function setViewerFailed(on) {
  $('viewer').classList.toggle('viewer-failed', on);
  // Keep the avatar's name and tags visible even when the controls are unavailable.
  const head = $('viewer').querySelector('.panel-head');
  $('viewer').querySelector(on ? '.stage' : '.panel').prepend(head);
}

// The stage's error when there is no viewer, with the one thing to do about
// it, which gets the keyboard. Offline: try again. The script failed once: try
// again. Twice in a row: taken for a file that is gone, which only a reload
// gets past. The viewer could not start: its own message.
function showViewerError(err) {
  const offline = navigator.onLine === false;
  const gone = !!err.viewerScript && !offline && viewerFailures >= 2;
  const text = err.viewerStart
    ? /webgl/i.test(err.message)
      ? 'The 3D viewer could not start because WebGL is unavailable in this browser.'
      : `The 3D viewer could not start in this browser: ${err.message}`
    : offline
      ? 'You are offline: the viewer could not load.'
      : gone
        ? 'The viewer did not load again. This page may be out of date.'
        : 'The viewer did not load.';
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'btn btn-small';
  button.textContent = gone ? 'Reload the page' : 'Try again';
  button.addEventListener('click', () => (gone ? location.reload() : route()));
  const box = $('error');
  box.replaceChildren(`${text} `, button);
  setViewerFailed(true);
  $('loading').hidden = true;
  box.hidden = false;
  if (document.body.dataset.view === 'viewer') button.focus({ preventScroll: true });
}

// Analytics (GoatCounter, no cookies, no personal data). GoatCounter counts
// the first visit to the gallery or examples page automatically. For direct
// avatar links we wait for resolveRequest to pick the avatar and level.
// countVisit also handles later navigation between these views.
// Buttons, filters, face sliders and animation
// picks (`anim:<clip>`, also when a category chip starts its first clip,
// which counts `anim-cat:<category>` too) count as events.
// Free text (the search box) is never sent, only that a search happened.
let countedPath = null;
function countVisit(view, avatar, lod) {
  const path =
    view === 'viewer' ? `${location.pathname}?avatar=${avatar.id}&lod=${lod}` : view === 'examples' ? 'examples' : location.pathname;
  const title =
    view === 'viewer' ? `${avatar.name} (${lod}) · rocketbox-threejs` : view === 'examples' ? 'Examples · rocketbox-threejs' : 'Gallery · rocketbox-threejs';
  if (path === countedPath) return;
  if (countedPath !== null || window.goatcounter?.no_onload) {
    const count = () => window.goatcounter?.count?.({ path, title });
    // The async counter script can finish before or after the catalogue.
    if (window.goatcounter?.count) count();
    else document.querySelector('script[data-goatcounter]')?.addEventListener('load', count, { once: true });
  }
  countedPath = path;
}

function countEvent(name) {
  window.goatcounter?.count?.({ path: name, title: name, event: true });
}

const EVENT_BUTTONS = {
  talk: 'talk',
  rotate: 'auto-rotate',
  reset: 'reset-face',
  copy: 'copy-code',
  prev: 'previous',
  next: 'next',
  'anim-loop': 'anim-loop',
  'anim-inplace': 'anim-in-place',
  'anim-pause': 'anim-pause',
};
document.addEventListener('click', (e) => {
  const el = e.target.closest('button[id], a[id]');
  if (el && Object.hasOwn(EVENT_BUTTONS, el.id)) countEvent(EVENT_BUTTONS[el.id]);
});
document.addEventListener('change', (e) => {
  const el = e.target;
  if (el.id === 'lighting') countEvent(`lighting:${el.value}`);
  else if (el.name === 'clip') countEvent(`anim:${el.value}`);
  else if (el.name === 'anim-cat') {
    // A category chip plays its first clip: the viewer's own change handler
    // (on the chip, so before this one) has checked that clip's chip.
    countEvent(`anim-cat:${el.value}`);
    const clip = document.querySelector('input[name="clip"]:checked');
    if (clip) countEvent(`anim:${clip.value}`);
  }
  else if (el.id === 'anim-fade') countEvent(`anim-fade:${el.value}`);
  else if (el.dataset.morph) countEvent(`face:${el.dataset.morph}`);
  else if (el.closest('#filters')) countEvent(el.name === 'q' ? 'search' : `filter:${el.name}:${el.value || 'all'}`);
});

// `traversal`: the visitor went back or forward (popstate), not through a link.
async function route({ traversal = false } = {}) {
  const params = new URLSearchParams(location.search);
  const wanted = params.get('avatar');
  const { avatar, lod } = resolveRequest(avatars, wanted, params.get('lod'));
  if (!avatar) {
    if (wanted !== null) {
      // An unknown avatar: back to the gallery (or the examples), without the bad parameter.
      history.replaceState(null, '', location.pathname + (viewFor('', location.hash) === 'examples' ? EXAMPLES_HASH : ''));
    }
    const view = viewFor(location.search, location.hash);
    countVisit(view, null, null);
    if (view === 'examples') showExamples();
    else showGallery(traversal);
    return;
  }
  countVisit('viewer', avatar, lod);
  if (params.get('lod') !== null && params.get('lod') !== lod) {
    params.set('lod', lod);
    history.replaceState(null, '', `?${params}`);
  }
  const fromList = document.body.dataset.view !== 'viewer';
  $('gallery').hidden = true;
  $('examples').hidden = true;
  setExamplesCurrent(false);
  $('viewer').hidden = false;
  $('viewer-title').textContent = avatar.name;
  $('viewer-tags').replaceChildren(...avatarTags(avatar));
  if (fromList && document.body.dataset.app === 'ready') {
    // The viewer is a shorter page than the gallery: left alone, the browser
    // keeps what it can of the gallery's offset and the stage is off screen.
    // Forward to a viewer is the browser's to place: where that entry was left.
    if (!traversal) window.scrollTo(0, 0);
    $('viewer-title').focus({ preventScroll: true });
  }
  document.body.dataset.view = 'viewer';
  document.title = `${avatar.name} · rocketbox-threejs`;
  setPageMeta(avatar);
  lastCardId = avatar.id;
  try {
    if (!viewer) {
      // No viewer yet. After a failure the stage says so while it is asked for again.
      $('error').hidden = true;
      $('loading').hidden = !$('viewer').classList.contains('viewer-failed');
    }
    const v = await ensureViewer();
    if ($('viewer').classList.contains('viewer-failed')) {
      // Back from a failure: the panel shows again, and its title takes the
      // focus that the error's button had.
      setViewerFailed(false);
      if (document.body.dataset.view === 'viewer') $('viewer-title').focus({ preventScroll: true });
    }
    await v.show(avatar, lod, params);
  } catch (err) {
    console.error(err);
    const box = $('error');
    if (err?.viewerScript || err?.viewerStart) showViewerError(err);
    else if (box.hidden) {
      box.textContent = `Could not open the viewer: ${err.message}`;
      box.hidden = false;
    }
  }
}

// The header's Examples link says so while the examples show.
function setExamplesCurrent(on) {
  if (on) $('examples-link').setAttribute('aria-current', 'page');
  else $('examples-link').removeAttribute('aria-current');
}

function showExamples() {
  const from = document.body.dataset.view;
  viewer?.hide();
  $('viewer').hidden = true;
  $('gallery').hidden = true;
  $('examples').hidden = false;
  setExamplesCurrent(true);
  document.body.dataset.view = 'examples';
  document.title = 'Examples · rocketbox-threejs';
  setPageMeta(null);
  if (from !== 'examples' && document.body.dataset.app === 'ready') {
    window.scrollTo(0, 0);
    $('examples-title').focus({ preventScroll: true });
  }
}

// True when enough of the element shows under the sticky header to find it.
function inView(el) {
  const box = el.getBoundingClientRect();
  const top = document.querySelector('.site-header').getBoundingClientRect().bottom;
  const shown = Math.min(box.bottom, window.innerHeight) - Math.max(box.top, top);
  return shown >= Math.min(box.height, window.innerHeight - top) / 2;
}

function showGallery(traversal = false) {
  const from = document.body.dataset.view;
  viewer?.hide();
  $('viewer').hidden = true;
  $('examples').hidden = true;
  setExamplesCurrent(false);
  $('gallery').hidden = false;
  document.body.dataset.view = 'gallery';
  document.title = 'rocketbox-threejs: Rocketbox avatars for three.js';
  setPageMeta(null);
  const link = lastCardId && from === 'viewer' ? $('grid').querySelector(`a[data-id="${CSS.escape(lastCardId)}"]`) : null;
  if (from === 'examples' && document.body.dataset.app === 'ready') {
    // Back from the examples: to the top, on the link that opened them (or the title).
    const target = examplesOpener?.isConnected && !examplesOpener.closest('[hidden]') ? examplesOpener : $('gallery-title');
    examplesOpener = null;
    window.scrollTo(0, 0);
    target.focus({ preventScroll: true });
  } else if (traversal && from === 'viewer') {
    // Back or forward from the viewer: the scroll position the gallery was
    // left at. The card that opened the viewer takes the focus only if that
    // position shows it (checked a frame later, when a scroll the browser
    // restores itself has landed): focus on a card far off screen would make
    // the next Tab jump the page.
    lastCardId = null;
    const key = history.state?.galleryKey;
    const left = leftAt.get(key) ?? history.state?.galleryScroll;
    leftAt.delete(key);
    if (typeof left === 'number') window.scrollTo(0, left);
    const active = document.activeElement;
    if (active instanceof HTMLElement && $('viewer').contains(active)) active.blur();
    requestAnimationFrame(() => {
      if (link && onGallery() && document.activeElement === document.body && inView(link)) link.focus({ preventScroll: true });
    });
  } else if (link) {
    // All avatars or Escape: on the card of the avatar that was showing, centred.
    lastCardId = null;
    link.focus({ preventScroll: true });
    link.scrollIntoView({ block: 'center' });
  }
  enterGallery();
}

// ---------- start ----------

const examplesLink = $('examples-link');
const fallbackExamplesHref = examplesLink.getAttribute('href');

async function init() {
  examplesLink.setAttribute('href', `./${EXAMPLES_HASH}`);
  let report;
  try {
    const res = await fetch('./report.json');
    if (!res.ok) throw new Error(`report.json: HTTP ${res.status}`);
    report = await res.json();
  } catch (err) {
    console.error(err);
    // Keep the address intact: a failed fetch says nothing about the requested avatar.
    $('filters').hidden = true;
    const retry = document.createElement('button');
    retry.type = 'button';
    retry.className = 'btn btn-small';
    retry.textContent = 'Try again';
    retry.addEventListener('click', () => {
      retry.disabled = true;
      init().catch(startupError);
    });
    $('count').replaceChildren('Could not load the avatar list. ', retry);
    return;
  }
  $('filters').hidden = false;
  avatars = mergeAvatars(catalog, report);
  if (avatars.length === 0) {
    $('count').textContent = 'No converted avatars found. Run "npm run build" to make them.';
  }
  buildGallery();
  for (const id of ['home-link', 'back', 'examples-back']) {
    $(id).addEventListener('click', (e) => {
      if (e.metaKey || e.ctrlKey || e.shiftKey) return;
      e.preventDefault();
      if (document.body.dataset.view !== 'gallery') navigate(location.pathname);
    });
  }
  // The Examples links (header and intro): the examples view, without a reload.
  for (const id of ['examples-link', 'examples-intro-link']) {
    $(id).addEventListener('click', (e) => {
      if (e.metaKey || e.ctrlKey || e.shiftKey) return;
      e.preventDefault();
      if (document.body.dataset.view === 'examples') {
        $('examples-title').focus();
        return;
      }
      lastCardId = null; // coming back lands on the gallery's top, not on the card that opened the viewer
      examplesOpener = document.body.dataset.view === 'gallery' ? e.currentTarget : null;
      navigate(`${location.pathname}${EXAMPLES_HASH}`);
    });
  }
  // The skip link moves focus only: a #main in the URL would leave the examples view.
  document.querySelector('.skip').addEventListener('click', (e) => {
    e.preventDefault();
    $('main').focus();
  });
  addEventListener('popstate', () => {
    leaveGalleryByTraversal();
    return route({ traversal: true });
  });
  addEventListener('keydown', (e) => {
    if (e.key !== 'Escape' || document.body.dataset.view !== 'viewer' || e.defaultPrevented || $('picture-options').open) return;
    const t = e.target;
    if (t instanceof HTMLElement && t.closest('input:not([type=range]):not([type=radio]), select, textarea')) return;
    navigate(location.pathname);
  });
  await route();
  document.body.dataset.app = 'ready';
}

function startupError(err) {
  document.documentElement.classList.remove('js');
  examplesLink.setAttribute('href', fallbackExamplesHref);
  console.error(err);
  $('count').textContent = `Something went wrong: ${err.message}`;
}

init().catch(startupError);
