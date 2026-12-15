// Tests for the showcase helpers: node --test demo/avatars.test.mjs

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync } from 'node:fs';
import { animParams, faceWeights, filterAvatars, groupMorphs, mergeAvatars, morphLabel, paramOff, pageMeta, resolveRequest, snippet, viewFor } from './avatars.js';

const catalog = [
  { id: 'Female_Adult_01', category: 'adults', gender: 'female', age: 'adult', profession: null },
  { id: 'Male_Child_01', category: 'children', gender: 'male', age: 'child', profession: null },
  { id: 'Police_Male_01', category: 'professions', gender: 'male', age: 'adult', profession: 'Police' },
];
const lods = (...names) => Object.fromEntries(names.map((n) => [n, { file: `x.${n}.glb` }]));
const report = {
  avatars: [
    { name: 'Police_Male_01', category: 'Professions', lods: lods('mid', 'low') },
    { name: 'Female_Adult_01', category: 'Adults', lods: lods('high', 'mid', 'low', 'full') },
    { name: 'Chef_Female_09', category: 'Professions', lods: lods('low') },
  ],
};

test('mergeAvatars keeps only converted avatars, in catalogue order, with metadata', () => {
  const avatars = mergeAvatars(catalog, report);
  assert.deepEqual(avatars.map((a) => a.id), ['Female_Adult_01', 'Police_Male_01', 'Chef_Female_09']);
  assert.equal(avatars[1].profession, 'Police');
  assert.deepEqual(avatars[0].lods, ['high', 'mid', 'low', 'full']);
  // Not in the catalogue: guessed from the name.
  assert.deepEqual(
    { gender: avatars[2].gender, profession: avatars[2].profession, category: avatars[2].category },
    { gender: 'female', profession: 'Chef', category: 'professions' },
  );
  assert.deepEqual(mergeAvatars(catalog, null), []);
});

test('filterAvatars matches facets and every search word', () => {
  const avatars = mergeAvatars(catalog, report);
  assert.deepEqual(filterAvatars(avatars, { gender: 'male' }).map((a) => a.id), ['Police_Male_01']);
  assert.deepEqual(filterAvatars(avatars, { q: 'police male' }).map((a) => a.id), ['Police_Male_01']);
  assert.deepEqual(filterAvatars(avatars, { q: 'police female' }), []);
  assert.equal(filterAvatars(avatars, { q: '', profession: '' }).length, 3);
  assert.deepEqual(filterAvatars(avatars, { profession: 'none' }).map((a) => a.id), ['Female_Adult_01']);
  assert.deepEqual(filterAvatars(avatars, { profession: 'Chef' }).map((a) => a.id), ['Chef_Female_09']);
  assert.deepEqual(filterAvatars(avatars, { age: 'child' }), []);
});

const fullCatalog = JSON.parse(readFileSync(new URL('../pipeline/avatars.json', import.meta.url), 'utf8')).avatars
  .map(({ id, category, gender, age, profession }) => ({ id, category, gender, age, profession }));
const gallery = mergeAvatars(fullCatalog, { avatars: fullCatalog.map((avatar) => ({ name: avatar.id, lods: lods('mid') })) });

test('search matches the beginning of a word without matching male inside female', () => {
  assert.equal(filterAvatars(gallery, { q: 'male' }).length, 74);
  assert.equal(filterAvatars(gallery, { q: 'female' }).length, 41);
  assert.ok(filterAvatars(gallery, { q: 'business male' }).length > 0);
  assert.ok(filterAvatars(gallery, { q: 'business male' }).every((a) => a.gender === 'male'));
  assert.deepEqual(filterAvatars(gallery, { q: 'bus' }), filterAvatars(gallery, { profession: 'Business' }));
  assert.deepEqual(filterAvatars(gallery, { q: 'male adult' }), filterAvatars(gallery, { gender: 'male', age: 'adult' }));
});

test('search recognizes everyday words for gallery facets', () => {
  const examples = [
    ['man', { gender: 'male', age: 'adult' }],
    ['woman', { gender: 'female', age: 'adult' }],
    ['boy', { gender: 'male', age: 'child' }],
    ['girl', { gender: 'female', age: 'child' }],
    ['kid', { age: 'child' }],
    ['doctor', { profession: 'Medical' }],
    ['nurse', { profession: 'Medical' }],
    ['nurses', { profession: 'Medical' }],
  ];
  for (const [q, facet] of examples) {
    assert.deepEqual(filterAvatars(gallery, { q }), filterAvatars(gallery, facet), q);
  }
});

test('resolveRequest falls back for unknown avatars and levels', () => {
  const avatars = mergeAvatars(catalog, report);
  assert.deepEqual(resolveRequest(avatars, 'Nope', 'mid'), { avatar: null, lod: null });
  assert.equal(resolveRequest(avatars, 'Female_Adult_01', 'zzz').lod, 'mid');
  assert.equal(resolveRequest(avatars, 'Female_Adult_01', 'full').lod, 'full');
  assert.equal(resolveRequest(avatars, 'Chef_Female_09', null).lod, 'low');
});

test('morph names group and read as labels', () => {
  assert.equal(morphLabel('AK_25_JawOpen'), 'Jaw open');
  assert.equal(morphLabel('AA_VI_10_aa'), 'aa');
  assert.equal(morphLabel('SR_01_Cheek_Puff_Left'), 'Cheek puff left');
  const groups = groupMorphs(['AK_25_JawOpen', 'AA_VI_13_O', '_Neutral', 'AU_01_InnerBrowRaiser']);
  assert.deepEqual(groups.map((g) => [g.key, g.names]), [
    ['visemes', ['AA_VI_13_O']],
    ['arkit', ['AK_25_JawOpen']],
    ['facs', ['AU_01_InnerBrowRaiser']],
  ]);
});

test('snippet uses the typed ref for every level', () => {
  assert.match(snippet('Male_Adult_01', 'low'), /loadAvatar\(\{ id: 'Male_Adult_01', lod: 'low'/);
  assert.match(snippet('Male_Adult_01', 'high'), /loadAvatar\(\{ id: 'Male_Adult_01', lod: 'high'/);
});

test('animParams reads the animation switches of one URL', () => {
  for (const off of ['0', 'false', 'off', 'no', 'OFF', ' No ']) assert.equal(paramOff(off), true, off);
  for (const on of ['1', 'true', 'on', 'yes', '']) assert.equal(paramOff(on), false, on);
  const q = (s) => animParams(new URLSearchParams(s));
  assert.deepEqual(q(''), { anim: null, inPlace: null, animTime: null });
  assert.deepEqual(q('anim=walk&inplace=false&animTime=0.5'), { anim: 'walk', inPlace: false, animTime: 0.5 });
  assert.equal(q('inplace=off').inPlace, false);
  assert.equal(q('inplace=1').inPlace, true);
  assert.equal(q('animTime=abc').animTime, null);
  assert.equal(q('animTime=').animTime, 0); // Number('') is 0: a bare animTime freezes the first frame
});

test('faceWeights clamps URL weights to 0–1 and ignores non-numbers', () => {
  const q = (s) => faceWeights(new URLSearchParams(s));
  assert.deepEqual([...q('AK_25_JawOpen=5')], [['AK_25_JawOpen', 1]]);
  assert.deepEqual([...q('AK_25_JawOpen=-1')], [['AK_25_JawOpen', 0]]);
  assert.deepEqual([...q('AK_25_JawOpen=0.5&AA_VI_13_O=2')], [
    ['AK_25_JawOpen', 0.5],
    ['AA_VI_13_O', 1],
  ]);
  assert.deepEqual([...q('AK_25_JawOpen=abc&AU_01_X=&avatar=Chef_Female_09')], []);
  assert.deepEqual([...q('AK_25_JawOpen=Infinity&AA_VI_13_O=-Infinity')], []);
  assert.deepEqual([...q('AK_25_JawOpen=5&AK_25_JawOpen=0.25')], [['AK_25_JawOpen', 0.25]]);
});

test('viewFor picks the view of a URL: viewer, examples or gallery', () => {
  assert.equal(viewFor('', ''), 'gallery');
  assert.equal(viewFor('', '#examples'), 'examples');
  assert.equal(viewFor('', '#Examples'), 'examples');
  assert.equal(viewFor('?lod=low', '#examples'), 'examples');
  assert.equal(viewFor('', '#main'), 'gallery'); // the skip link's target is not a view
  assert.equal(viewFor('', '#examples-list'), 'gallery');
  assert.equal(viewFor('?avatar=Male_Adult_01', ''), 'viewer');
  assert.equal(viewFor('?avatar=Male_Adult_01', '#examples'), 'viewer'); // the avatar wins
});

test('pasted IDs and display names select the exact avatar without bypassing facets', () => {
  const avatars = [
    { id: 'Male_Adult_01', name: 'Male Adult 01', gender: 'male', age: 'adult', profession: null },
    { id: 'Business_Male_01', name: 'Business Male 01', gender: 'male', age: 'adult', profession: 'Business' },
  ];
  for (const q of ['Male_Adult_01', 'male adult 01']) {
    assert.deepEqual(filterAvatars(avatars, { q }).map((avatar) => avatar.id), ['Male_Adult_01']);
    assert.deepEqual(filterAvatars(avatars, { q, profession: 'Business' }), []);
  }
});

test('pageMeta names the avatar address, else the home page', () => {
  assert.deepEqual(pageMeta(null), {
    canonical: 'https://ch-bas.github.io/rocketbox-threejs/',
    ogTitle: 'rocketbox-threejs: Rocketbox avatars for three.js',
  });
  assert.deepEqual(pageMeta({ id: 'Business_Female_01', name: 'Business Female 01' }), {
    canonical: 'https://ch-bas.github.io/rocketbox-threejs/?avatar=Business_Female_01',
    ogTitle: 'Business Female 01 · rocketbox-threejs',
  });
});
