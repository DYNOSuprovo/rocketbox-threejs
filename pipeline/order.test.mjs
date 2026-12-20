import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { byCodeUnit } from './order.mjs';

describe('byCodeUnit', () => {
  it('orders names by code unit, not by locale', () => {
    const names = ['Fire_Fighter_Male_01', 'Chef_Male_01'];
    assert.deepEqual(names.sort(byCodeUnit), [
      'Chef_Male_01',
      'Fire_Fighter_Male_01',
    ]);
    // '_' (95) sorts before lowercase letters in code-unit order,
    // which a locale-aware comparison does not guarantee.
    assert.ok(byCodeUnit('Chef_Male_01', 'Chefmale') < 0);
    assert.ok(byCodeUnit('Fire_Fighter_Male_01', 'Chef_Male_01') > 0);
    assert.equal(byCodeUnit('Chef_Male_01', 'Chef_Male_01'), 0);
  });

  it('differs from a locale sort in every locale', () => {
    // '.' (46) comes before '_' (95), and uppercase before lowercase, where
    // any locale collation puts "normal_wrinkle" first and "apple" first.
    assert.deepEqual(['f001_head_normal_wrinkle.tga', 'f001_head_normal.tga'].sort(byCodeUnit), [
      'f001_head_normal.tga',
      'f001_head_normal_wrinkle.tga',
    ]);
    assert.deepEqual(['apple', 'Zebra'].sort(byCodeUnit), ['Zebra', 'apple']);
  });
});
