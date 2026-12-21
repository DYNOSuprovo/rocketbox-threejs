// Pure helpers for the showcase: avatar records, filters, face shape names.
// No DOM and no three.js here.

export const LOD_ORDER = ['high', 'mid', 'low', 'full'];
export const DEFAULT_LOD = 'mid';

// The profession filter's value for avatars in everyday clothes.
export const NO_PROFESSION = 'none';

/** "Business_Female_01" → "Business Female 01". */
export const displayName = (id) => id.replace(/_/g, ' ');

/** Best guess at the metadata of an avatar the catalogue does not list. */
function guess(id, reportCategory) {
  const lower = id.toLowerCase();
  const gender = /(^|_)female(_|$)/.test(lower) ? 'female' : /(^|_)male(_|$)/.test(lower) ? 'male' : null;
  const age = /(^|_)child(_|$)/.test(lower) ? 'child' : 'adult';
  const category = (reportCategory ?? (age === 'child' ? 'children' : 'adults')).toLowerCase();
  const profession = category === 'professions' ? id.split('_')[0] : null;
  return { id, category, gender, age, profession };
}

/**
 * The avatars the page can show: every avatar in report.json (the converted
 * ones), with the catalogue's metadata, in catalogue order.
 */
export function mergeAvatars(catalog, report) {
  const order = new Map(catalog.map((a, i) => [a.id, i]));
  const byId = new Map(catalog.map((a) => [a.id, a]));
  return (report?.avatars ?? [])
    .map((entry) => {
      const meta = byId.get(entry.name) ?? guess(entry.name, entry.category);
      const lods = LOD_ORDER.filter((lod) => entry.lods?.[lod]);
      return { ...meta, id: entry.name, name: displayName(entry.name), lods, report: entry };
    })
    .filter((a) => a.lods.length > 0)
    .sort((a, b) => (order.get(a.id) ?? 1e9) - (order.get(b.id) ?? 1e9));
}

// Upstream sorts avatars into folders (Adults, Children, Professions), which
// mix age and clothing. The page filters on three independent facets instead:
// age, gender and profession ("none" = everyday clothes).
export function facets(avatars) {
  const uniq = (key) => [...new Set(avatars.map((a) => a[key]).filter(Boolean))].sort();
  return { gender: uniq('gender'), age: uniq('age'), profession: uniq('profession') };
}

const EVERYDAY = Symbol('everyday');
const SEARCH_ALIASES = new Map([
  ['man', ['male', 'adult']], ['men', ['male', 'adult']],
  ['woman', ['female', 'adult']], ['women', ['female', 'adult']],
  ['boy', ['male', 'child']], ['boys', ['male', 'child']],
  ['girl', ['female', 'child']], ['girls', ['female', 'child']],
  ['kid', ['child']], ['kids', ['child']], ['children', ['child']],
  ['doctor', ['medical']], ['doctors', ['medical']],
  ['nurse', ['medical']], ['nurses', ['medical']],
  ['firefighter', ['fire']], ['fireman', ['fire']], ['firemen', ['fire']],
  ['soldier', ['military']], ['army', ['military']],
  ['officer', ['police']], ['cop', ['police']], ['guard', ['security']],
  ['businessman', ['business', 'male']], ['businesswoman', ['business', 'female']],
  ['athlete', ['sports']], ['cook', ['chef']], ['lumberjack', ['wood']], ['courier', ['delivery']],
  ['everyday', [EVERYDAY]], ['casual', [EVERYDAY]],
]);
const searchWords = (text) => text.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [];

const normalizeNumber = (word) => /^\d+$/.test(word) ? word.replace(/^0+(?=\d)/, '') : word;
function matchesWord(term, word) {
  if (!/^\d+$/.test(word)) return term.startsWith(word);
  if (!/^\d+$/.test(term)) return false;
  return normalizeNumber(term) === normalizeNumber(word) || (word.startsWith('0') && term.startsWith(word));
}

/** Avatars matching a filter `{ q, gender, age, profession }` (empty fields match all). */
export function filterAvatars(avatars, filter) {
  const query = searchWords(filter.q ?? '');
  const phrase = query.map(normalizeNumber).join(' ');
  const tokens = query.join(' ').replace(/\bfire fighters?\b/g, 'firefighter').split(' ').filter(Boolean);
  const exact = phrase
    ? avatars.filter((a) => [a.id, a.name ?? ''].some((name) => searchWords(name).map(normalizeNumber).join(' ') === phrase))
    : [];
  const candidates = exact.length ? exact : avatars;
  const entries = candidates.map((avatar) => ({
    avatar,
    terms: tokens.length && !exact.length
      ? searchWords([avatar.id, avatar.name, avatar.gender, avatar.age, avatar.profession].join(' '))
      : [],
  }));
  const words = exact.length ? [] : tokens.flatMap((word) => {
    const alias = SEARCH_ALIASES.get(word);
    if (alias) return alias;
    if (word.length > 2 && word.endsWith('s') && !entries.some(({ terms }) => terms.some((term) => matchesWord(term, word)))) {
      const singular = word.slice(0, -1);
      return SEARCH_ALIASES.get(singular) ?? [{ whole: singular }];
    }
    return word;
  });
  return entries.filter(({ avatar: a, terms }) => {
    for (const key of ['gender', 'age']) {
      if (filter[key] && a[key] !== filter[key]) return false;
    }
    if (filter.profession === NO_PROFESSION ? a.profession : filter.profession && a.profession !== filter.profession) {
      return false;
    }
    return words.every((word) => word === EVERYDAY ? !a.profession : terms.some((term) => typeof word === 'string' ? matchesWord(term, word) : term === word.whole));
  }).map(({ avatar }) => avatar);
}

/** The avatar and level a URL asks for, falling back to what exists. */
export function resolveRequest(avatars, avatarParam, lodParam) {
  const avatar = avatars.find((a) => a.id === avatarParam) ?? null;
  if (!avatar) return { avatar: null, lod: null };
  const lod = avatar.lods.includes(lodParam) ? lodParam : avatar.lods.includes(DEFAULT_LOD) ? DEFAULT_LOD : avatar.lods[0];
  return { avatar, lod };
}

// The site's own address, as the canonical and Open Graph tags name it.
export const SITE_URL = 'https://ch-bas.github.io/rocketbox-threejs/';
const HOME_TITLE = 'rocketbox-threejs: Rocketbox avatars for three.js';

/**
 * The canonical address and social title for a view: an avatar's own address
 * (without the level, so the levels share one), else the home page's.
 */
export function pageMeta(avatar) {
  if (!avatar) return { canonical: SITE_URL, ogTitle: HOME_TITLE };
  return { canonical: `${SITE_URL}?avatar=${encodeURIComponent(avatar.id)}`, ogTitle: `${avatar.name} · rocketbox-threejs` };
}

/**
 * How much of an avatar file has arrived, as a fraction in [0, 1]. `size` is
 * the file's decoded size from the report, and `event.loaded` counts decoded
 * bytes, so the two divide cleanly. `event.total` does not: it is the
 * response's Content-Length, which on a host that gzip-encodes `.glb` files
 * (GitHub Pages does) is the compressed size, so loaded / total read 100 %
 * with a fifth of the file still to come (#174). The report size also keeps
 * the bar moving on a host that sends no Content-Length at all; `event.total`
 * is only the fallback for a report without a size.
 */
export function loadingFraction(event, size) {
  const total = size > 0 ? size : event.total;
  if (!(total > 0)) return 0;
  return Math.min(1, Math.max(0, event.loaded / total));
}

// The page's views: the gallery, the examples (#examples) and the viewer
// (?avatar=…). An avatar in the query wins over the hash.
export const EXAMPLES_HASH = '#examples';

/** The view a URL's query and hash ask for: 'viewer', 'examples' or 'gallery'. */
export function viewFor(search, hash) {
  if (new URLSearchParams(search).has('avatar')) return 'viewer';
  return typeof hash === 'string' && hash.toLowerCase() === EXAMPLES_HASH ? 'examples' : 'gallery';
}

/** True for a switch parameter that says off: 0, false, off or no (any case). */
export const paramOff = (value) => typeof value === 'string' && /^(0|false|off|no)$/i.test(value.trim());

/**
 * The viewer's options from one URL's query: `anim` (a clip name or null),
 * `inPlace` (true, false, or null when the URL does not say) and `animTime`
 * (seconds to freeze at, or null).
 */
export function animParams(params) {
  const inplace = params.get('inplace');
  const time = params.has('animTime') ? Number(params.get('animTime')) : NaN;
  return {
    anim: params.get('anim'),
    inPlace: inplace === null ? null : !paramOff(inplace),
    animTime: Number.isFinite(time) ? time : null,
  };
}

/**
 * Face weights from one URL's query (`AK_25_JawOpen=0.5`): clamped to the
 * sliders' 0–1 range, so the face, the slider and its read-out agree.
 * Values that are not numbers are ignored.
 */
export function faceWeights(params) {
  const weights = new Map();
  for (const [name, value] of params) {
    if (!/^(AK|AA_VI|AU|SR|HB)_/.test(name) || value.trim() === '') continue;
    const weight = Number(value);
    if (Number.isFinite(weight)) weights.set(name, Math.min(1, Math.max(0, weight)));
  }
  return weights;
}

// Face shape sets by name prefix, in the order the panel shows them.
export const MORPH_GROUPS = [
  { key: 'visemes', label: 'Visemes', test: (n) => n.startsWith('AA_VI_') },
  { key: 'arkit', label: 'ARKit', test: (n) => n.startsWith('AK_') },
  { key: 'facs', label: 'FACS', test: (n) => n.startsWith('AU_') },
  { key: 'sranipal', label: 'SRanipal', test: (n) => n.startsWith('SR_') },
  { key: 'extras', label: 'Extras', test: (n) => n.startsWith('HB_') },
];

export const fmtCount = (n) => Math.round(n).toLocaleString('en-GB');
// Texture sizes stay ungrouped ("1024 px"), as in the Stats card.
const fmtPx = (n) => `${Math.round(n)}`;
const faceShapes = (n) => `${fmtCount(n)} face shape${Math.round(n) === 1 ? '' : 's'}`;

/**
 * What one level is, from its report.json entry: "2048 px · 8,732 triangles
 * · 67 face shapes", or compactly "2048px · 8,732 tris · 67 shapes" for the
 * picker label. Fields the report does not carry are left out.
 */
export function lodSummary(stats, { compact = false } = {}) {
  if (!stats) return '';
  const parts = [];
  const width = stats.textures?.[0]?.width;
  if (Number.isFinite(width)) parts.push(compact ? `${fmtPx(width)}px` : `${fmtPx(width)} px`);
  if (Number.isFinite(stats.triangles)) {
    parts.push(`${fmtCount(stats.triangles)} ${compact ? 'tris' : 'triangles'}`);
  }
  if (Number.isFinite(stats.morphTargets)) {
    parts.push(
      compact
        ? `${fmtCount(stats.morphTargets)} shape${Math.round(stats.morphTargets) === 1 ? '' : 's'}`
        : faceShapes(stats.morphTargets),
    );
  }
  return parts.join(' · ');
}

/**
 * One sentence on how a level differs from `mid`, from the report alone.
 * `full` is a variant of `mid` with more face shapes, not a step up in
 * texture or mesh detail, and the sentence says so in the report's numbers.
 * That claim is made only when the report shows both figures equal to
 * `mid`'s; otherwise the plain comparison below is used.
 */
export function lodNote(lods, lod) {
  const stats = lods?.[lod];
  if (!stats) return '';
  const summary = lodSummary(stats);
  const mid = lods?.mid;
  if (lod === 'mid' || !mid) return summary ? `${lod}: ${summary}.` : '';
  const width = stats.textures?.[0]?.width;
  const midWidth = mid.textures?.[0]?.width;
  const extraShapes = (stats.morphTargets ?? NaN) - (mid.morphTargets ?? NaN);
  const sameTextures = Number.isFinite(width) && Number.isFinite(midWidth) && width === midWidth;
  const sameTriangles =
    Number.isFinite(stats.triangles) && Number.isFinite(mid.triangles) && stats.triangles === mid.triangles;
  if (lod === 'full' && extraShapes > 0 && sameTextures && sameTriangles) {
    const known = new Set(mid.morphTargetNames ?? []);
    const added = (stats.morphTargetNames ?? []).filter((n) => !known.has(n));
    const groups = groupMorphs(added).map((g) => g.label);
    const sets = groups.length ? ` (${groups.join(', ')})` : '';
    return (
      `full is mid plus ${faceShapes(extraShapes)}${sets}, with the same ${fmtPx(width)} px textures ` +
      `and the same ${fmtCount(stats.triangles)} triangles, not higher texture or mesh detail.`
    );
  }
  const diffs = [];
  if (Number.isFinite(width) && Number.isFinite(midWidth)) {
    diffs.push(sameTextures ? 'the same textures as mid' : `${fmtPx(width)} px textures (mid: ${fmtPx(midWidth)} px)`);
  }
  if (Number.isFinite(stats.triangles) && Number.isFinite(mid.triangles)) {
    diffs.push(
      sameTriangles
        ? 'the same triangles as mid'
        : `${fmtCount(stats.triangles)} triangles (mid: ${fmtCount(mid.triangles)})`,
    );
  }
  if (Number.isFinite(extraShapes)) {
    diffs.push(
      extraShapes === 0
        ? 'the same face shapes as mid'
        : `${faceShapes(stats.morphTargets)} (mid: ${fmtCount(mid.morphTargets)})`,
    );
  }
  return diffs.length ? `${lod}: ${diffs.join(', ')}.` : summary ? `${lod}: ${summary}.` : '';
}

/** "AK_25_JawOpen" → "Jaw open", "AA_VI_10_aa" → "aa", "SR_01_Cheek_Puff_Left" → "Cheek puff left". */
export function morphLabel(name) {
  const bare = name.replace(/^(AA_VI|AK|AU|SR|HB)_\d+_?/, '');
  if (name.startsWith('AA_VI_')) return bare;
  const words = bare
    .replace(/_/g, ' ')
    .replace(/([a-z])([A-Z])/g, '$1 $2')
    .trim()
    .toLowerCase();
  return words.charAt(0).toUpperCase() + words.slice(1);
}

/** Groups morph target names into the sets above; names in no set are left out. */
export function groupMorphs(names) {
  return MORPH_GROUPS.map((g) => ({ ...g, names: names.filter(g.test) })).filter((g) => g.names.length > 0);
}

// A fake lip sync: viseme names per "syllable" of a short phrase, looped.
export const TALK_SEQUENCE = [
  'AA_VI_09_RR', 'AA_VI_13_O', 'AA_VI_05_KK', 'AA_VI_11_E', 'AA_VI_03_TH', 'AA_VI_08_nn',
  'AA_VI_00_Sil', 'AA_VI_01_PP', 'AA_VI_10_aa', 'AA_VI_07_SS', 'AA_VI_12_I', 'AA_VI_02_FF',
  'AA_VI_14_U', 'AA_VI_04_DD', 'AA_VI_06_CH', 'AA_VI_10_aa', 'AA_VI_00_Sil',
];

const q = (s) => `'${s}'`;

/**
 * A copy-paste snippet that loads this avatar with the library. With a `clip`
 * other than idle it also plays that clip, from the clip set of `skeleton`
 * (the set the viewer chose: children get the one of their gender), held in
 * place when `inPlace` is set, as the viewer's In place switch does.
 */
export function snippet(id, lod, { clip = 'idle', skeleton = 'female', inPlace = false } = {}) {
  const load = `const avatar = await loadAvatar({ id: ${q(id)}, lod: ${q(lod)}, baseUrl: '/avatars/' });`;
  const playing = clip !== 'idle';
  const names = playing ? 'AvatarAnimator, clipSetUrl, loadAvatar, loadClipSet' : 'loadAvatar';
  const play = playing
    ? `

// The clip shown in the viewer.
const clips = await loadClipSet(clipSetUrl(${q(skeleton)}, '/animations/'));
const animator = new AvatarAnimator(avatar);
animator.play(clips.clipFor(${q(clip)}, avatar)${inPlace ? ', { inPlace: true }' : ''});
// every frame: animator.update(delta);`
    : '';
  const free = playing ? 'animator.dispose();\navatar.dispose();' : 'avatar.dispose();';
  return `import * as THREE from 'three';
import { ${names} } from 'rocketbox-threejs';

const scene = new THREE.Scene();
${load}
scene.add(avatar.scene);

// Face shapes: ARKit and visemes, by name.
avatar.setMorph('AK_25_JawOpen', 0.3);
avatar.setMorph('AA_VI_13_O', 0.6);${play}

// When you are done: frees its geometry, materials and textures.
${free}`;
}

/** The same avatar straight from the demo, with no rocketbox-threejs dependency. */
export function threeSnippet(url) {
  return `import { Scene } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';

const scene = new Scene();
const loader = new GLTFLoader();
loader.setMeshoptDecoder(MeshoptDecoder);
const gltf = await loader.loadAsync(
  ${JSON.stringify(url)}
);
scene.add(gltf.scene);`;
}
