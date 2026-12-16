import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { gzipSync } from 'node:zlib';
import { lodNote, lodSummary, mergeAvatars } from './avatars.js';
import { slimGalleryReport } from './gallery-report.mjs';

const report = JSON.parse(readFileSync(new URL('./fixture/report.json', import.meta.url), 'utf8'));

test('gallery report omits build diagnostics and preserves the displayed data', () => {
  const slim = slimGalleryReport(report);
  const [original] = report.avatars;
  const [avatar] = slim.avatars;
  assert.deepEqual(Object.keys(slim).sort(), ['avatars', 'copyright', 'upstream']);
  assert.deepEqual(Object.keys(avatar).sort(), ['category', 'lods', 'name']);
  assert.equal(slim.copyright, report.copyright);
  assert.equal(avatar.name, original.name);
  assert.equal(avatar.category, original.category);
  assert.deepEqual(Object.keys(avatar.lods), Object.keys(original.lods));
  for (const [level, source] of Object.entries(original.lods)) {
    const stats = avatar.lods[level];
    for (const field of ['file', 'bytes', 'gzipBytes', 'textureBytes', 'otherBytes', 'bones', 'triangles', 'morphTargets']) {
      assert.equal(stats[field], source[field]);
    }
    assert.deepEqual(stats.textures, source.textures.map(({ width, mimeType }) => ({ width, mimeType })));
    assert.deepEqual(Object.keys(stats).sort(), [
      'bones', 'bytes', 'file', 'gzipBytes', 'morphTargets', 'otherBytes', 'textureBytes', 'textures', 'triangles',
    ]);
  }
  assert.ok(gzipSync(JSON.stringify(slim)).length < gzipSync(JSON.stringify(report)).length);
  const gallery = (data) => mergeAvatars([], data).map(({ id, name, category, gender, age, profession, lods }) => ({ id, name, category, gender, age, profession, lods }));
  assert.deepEqual(gallery(slim), gallery(report));
});

test('the slim report still feeds lodSummary and lodNote, triangles included', () => {
  const slim = slimGalleryReport(report);
  for (const [i, original] of report.avatars.entries()) {
    const lods = slim.avatars[i].lods;
    for (const [level, stats] of Object.entries(lods)) {
      // morphTargetNames stays out; everything the picker reads is kept.
      assert.equal('morphTargetNames' in stats, false);
      assert.equal(lodSummary(stats), lodSummary(original.lods[level]));
      assert.match(lodSummary(stats), new RegExp(`${stats.triangles} triangles`));
      assert.equal(lodNote(lods, level), lodNote(original.lods, level));
    }
  }
  // `full` without morphTargetNames: the note still compares triangles.
  const level = (width, triangles, morphTargets) => ({ textures: [{ width }], triangles, morphTargets });
  const synthetic = slimGalleryReport({
    avatars: [{
      name: 'X', category: 'Adults',
      lods: { mid: level(1024, 8732, 67), full: { ...level(1024, 8732, 175), morphTargetNames: ['AU_01_InnerBrowRaiser'] } },
    }],
  });
  assert.equal(
    lodNote(synthetic.avatars[0].lods, 'full'),
    'full is mid plus 108 face shapes, with the same 1024 px textures and the same 8,732 triangles, not higher texture or mesh detail.',
  );
});
