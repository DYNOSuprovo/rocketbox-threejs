import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { gzipSync } from 'node:zlib';
import { mergeAvatars } from './avatars.js';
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
    for (const field of ['file', 'bytes', 'gzipBytes', 'textureBytes', 'otherBytes', 'bones', 'morphTargets']) {
      assert.equal(stats[field], source[field]);
    }
    assert.deepEqual(stats.textures, source.textures.map(({ width, mimeType }) => ({ width, mimeType })));
    assert.deepEqual(Object.keys(stats).sort(), [
      'bones', 'bytes', 'file', 'gzipBytes', 'morphTargets', 'otherBytes', 'textureBytes', 'textures',
    ]);
  }
  assert.ok(gzipSync(JSON.stringify(slim)).length < gzipSync(JSON.stringify(report)).length);
  const gallery = (data) => mergeAvatars([], data).map(({ id, name, category, gender, age, profession, lods }) => ({ id, name, category, gender, age, profession, lods }));
  assert.deepEqual(gallery(slim), gallery(report));
});
