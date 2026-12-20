import { Group, PerspectiveCamera } from 'three';
import { describe, expect, it } from 'vitest';
import { avatarLod } from '../lib/index.js';
import { loadFixture } from './fixture.js';

describe('avatarLod', () => {
  it('accepts scene wrappers without a shared Avatar constructor', () => {
    const mid = { scene: new Group() };
    const low = { scene: new Group() };
    mid.scene.position.z = -30;
    expect(avatarLod(new PerspectiveCamera(), mid, { mid, low }, 20)).toBe('low');
    expect(mid.scene.visible).toBe(false);
    expect(low.scene.visible).toBe(true);
  });

  it('swaps between mid and low by distance, with a band against flicker', async () => {
    const mid = await loadFixture();
    const low = await loadFixture();
    const anchor = new Group();
    anchor.add(mid.scene, low.scene);
    anchor.position.set(0, 0, -1);
    const camera = new PerspectiveCamera();
    const at = (z: number) => {
      camera.position.set(0, 0, z - 1);
      camera.updateMatrixWorld();
      anchor.updateMatrixWorld();
      return avatarLod(camera, anchor, { mid, low }, { low: 10 });
    };

    expect(at(5)).toBe('mid');
    expect(mid.scene.visible).toBe(true);
    expect(low.scene.visible).toBe(false);
    expect(at(10.5)).toBe('mid'); // inside the band: no change
    expect(at(11.5)).toBe('low');
    expect(mid.scene.visible).toBe(false);
    expect(low.scene.visible).toBe(true);
    expect(at(9.5)).toBe('low'); // inside the band: no change
    expect(at(8.5)).toBe('mid');
  });

  it('takes a plain number and plain objects', () => {
    const mid = new Group();
    const low = new Group();
    const camera = new PerspectiveCamera();
    camera.position.set(0, 0, 30);
    camera.updateMatrixWorld();
    expect(avatarLod(camera, mid, { mid, low }, 20)).toBe('low');
    expect(avatarLod(camera, mid, { mid, low }, { low: 50, hysteresis: 0 })).toBe('mid');
  });

  it.each([
    ['5', 'the string "5"'],
    [undefined, 'undefined'],
    [null, 'null'],
    [{}, 'an object without low'],
  ] as const)('identifies an invalid distance argument: %j', (value, description) => {
    const mid = new Group();
    const low = new Group();
    // @ts-expect-error JavaScript callers may supply an invalid distance.
    const call = () => avatarLod(new PerspectiveCamera(), mid, { mid, low }, value);
    expect(call).toThrow(TypeError);
    expect(call).toThrow(`rocketbox-threejs: avatarLod expected a number or an object with low, got ${description}`);
  });

  it.each([
    ['5', 'the string "5"'],
    [null, 'null'],
    [undefined, 'undefined'],
  ] as const)('refuses a low that is not a number: %j', (value, description) => {
    const mid = new Group();
    const low = new Group();
    // @ts-expect-error JavaScript callers may supply an invalid low.
    const call = () => avatarLod(new PerspectiveCamera(), mid, { mid, low }, { low: value });
    expect(call).toThrow(TypeError);
    expect(call).toThrow(`rocketbox-threejs: avatarLod expected low to be a number, got ${description}`);
  });

  it('rejects a negative or NaN distance and clamps the band', () => {
    const mid = new Group();
    const low = new Group();
    const camera = new PerspectiveCamera();
    camera.position.set(0, 0, 100);
    camera.updateMatrixWorld();
    expect(() => avatarLod(camera, mid, { mid, low }, -1)).toThrow(RangeError);
    expect(() => avatarLod(camera, mid, { mid, low }, Number.NaN)).toThrow(RangeError);
    expect(avatarLod(camera, mid, { mid, low }, Infinity)).toBe('mid');
    // a band of 1.5 would never let the low copy go: it is clamped to 0.9
    expect(avatarLod(camera, mid, { mid, low }, { low: 10, hysteresis: 1.5 })).toBe('low');
    camera.position.set(0, 0, 0.5);
    camera.updateMatrixWorld();
    expect(avatarLod(camera, mid, { mid, low }, { low: 10, hysteresis: 1.5 })).toBe('mid');
  });
});
