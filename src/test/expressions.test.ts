import { describe, expect, it, vi } from 'vitest';
import { type Avatar, EXPRESSIONS, type ExpressionName, FaceExpression } from '../lib/index.js';
import { loadFixture } from './fixture.js';

/** The 52 ARKit shapes and 15 visemes of a `mid` file, by their file names. */
const ARKIT = [
  'BrowDownLeft', 'BrowDownRight', 'BrowInnerUp', 'BrowOuterUpLeft', 'BrowOuterUpRight', 'CheekPuff',
  'CheekSquintLeft', 'CheekSquintRight', 'EyeBlinkLeft', 'EyeBlinkRight', 'EyeLookDownLeft', 'EyeLookDownRight',
  'EyeLookInLeft', 'EyeLookInRight', 'EyeLookOutLeft', 'EyeLookOutRight', 'EyeLookUpLeft', 'EyeLookUpRight',
  'EyeSquintLeft', 'EyeSquintRight', 'EyeWideLeft', 'EyeWideRight', 'JawForward', 'JawLeft', 'JawOpen', 'JawRight',
  'MouthClose', 'MouthDimpleLeft', 'MouthDimpleRight', 'MouthFrownLeft', 'MouthFrownRight', 'MouthFunnel',
  'MouthLeft', 'MouthLowerDownLeft', 'MouthLowerDownRight', 'MouthPressLeft', 'MouthPressRight', 'MouthPucker',
  'MouthRight', 'MouthRollLower', 'MouthRollUpper', 'MouthShrugLower', 'MouthShrugUpper', 'MouthSmileLeft',
  'MouthSmileRight', 'MouthStretchLeft', 'MouthStretchRight', 'MouthUpperUpLeft', 'MouthUpperUpRight',
  'NoseSneerLeft', 'NoseSneerRight', 'TongueOut',
].map((name, i) => `AK_${String(i + 1).padStart(2, '0')}_${name}`); // prettier-ignore
const VISEMES = ['Sil', 'PP', 'FF', 'TH', 'DD', 'KK', 'CH', 'SS', 'nn', 'RR', 'aa', 'E', 'I', 'O', 'U'].map(
  (name, i) => `AA_VI_${String(i).padStart(2, '0')}_${name}`,
);

/** An avatar with the 67 shapes of a `mid` file and nothing else: what FaceExpression uses of one. */
function midFace(): Avatar {
  const weights = new Map([...ARKIT, ...VISEMES].map((name) => [name, 0]));
  const morphs = new Map([...weights.keys()].map((name) => [name, []]));
  return {
    morphs,
    setMorph: (name: string, weight: number) => (weights.has(name) ? (weights.set(name, weight), true) : false),
    getMorph: (name: string) => weights.get(name),
  } as unknown as Avatar;
}

const NAMES: ExpressionName[] = ['neutral', 'happy', 'sad', 'angry', 'surprised', 'afraid', 'disgusted'];

describe('EXPRESSIONS', () => {
  it('has the seven expressions, in ARKit shapes from 0 to 1', () => {
    expect(Object.keys(EXPRESSIONS).sort()).toEqual([...NAMES].sort());
    expect(EXPRESSIONS.neutral).toEqual({});
    for (const name of NAMES.slice(1)) {
      const table = EXPRESSIONS[name];
      expect(Object.keys(table).length, name).toBeGreaterThan(4);
      for (const [shape, weight] of Object.entries(table)) {
        expect(ARKIT, `${name}: ${shape}`).toContain(shape);
        expect(weight, `${name}: ${shape}`).toBeGreaterThan(0);
        expect(weight, `${name}: ${shape}`).toBeLessThanOrEqual(1);
      }
    }
  });

  it('gives each expression its own shapes', () => {
    const keys = NAMES.slice(1).map((name) => JSON.stringify(EXPRESSIONS[name]));
    expect(new Set(keys).size).toBe(keys.length);
  });
});

describe('FaceExpression', () => {
  it('sets every named expression on a mid face, and only its shapes', () => {
    for (const name of NAMES) {
      const avatar = midFace();
      avatar.setMorph('AA_VI_10_aa', 0.4);
      const face = new FaceExpression(avatar);
      face.set(name, { fade: 0 });
      for (const shape of avatar.morphs.keys()) {
        const expected = shape === 'AA_VI_10_aa' ? 0.4 : (EXPRESSIONS[name][shape] ?? 0);
        expect(avatar.getMorph(shape), `${name}: ${shape}`).toBeCloseTo(expected, 6);
      }
    }
  });

  it('fades over `fade` seconds with an ease', () => {
    const avatar = midFace();
    const face = new FaceExpression(avatar);
    face.set('surprised', { fade: 0.4 });
    expect(face.fading).toBe(true);
    expect(avatar.getMorph('AK_21_EyeWideLeft')).toBe(0);
    face.update(0.1);
    const quarter = avatar.getMorph('AK_21_EyeWideLeft')!;
    expect(quarter).toBeGreaterThan(0);
    expect(quarter).toBeLessThan(0.25); // eased: slower than linear at the start
    face.update(0.1);
    expect(avatar.getMorph('AK_21_EyeWideLeft')).toBeCloseTo(0.5, 6);
    face.update(0.25);
    expect(avatar.getMorph('AK_21_EyeWideLeft')).toBe(1);
    expect(face.fading).toBe(false);
  });

  it('turns round without a jump when set again during a fade', () => {
    const avatar = midFace();
    const face = new FaceExpression(avatar);
    face.set('happy', { fade: 1 });
    face.update(0.5);
    const shapes = [...new Set([...Object.keys(EXPRESSIONS.happy), ...Object.keys(EXPRESSIONS.sad)])];
    const before = new Map(shapes.map((name) => [name, avatar.getMorph(name)!]));
    face.set('sad', { fade: 1 });
    for (const name of shapes) expect(avatar.getMorph(name), name).toBeCloseTo(before.get(name)!, 6);
    // and moves on smoothly from there: small steps make small changes
    let last = new Map(before);
    for (let i = 0; i < 20; i++) {
      face.update(0.05);
      for (const name of shapes) {
        expect(Math.abs(avatar.getMorph(name)! - last.get(name)!), name).toBeLessThan(0.1);
      }
      last = new Map(shapes.map((name) => [name, avatar.getMorph(name)!]));
    }
    for (const name of shapes) expect(avatar.getMorph(name), name).toBeCloseTo(EXPRESSIONS.sad[name] ?? 0, 6);
  });

  it('leaves the shapes it does not use alone, a viseme set during a fade included', () => {
    const avatar = midFace();
    const face = new FaceExpression(avatar);
    face.set('angry', { fade: 0.5 });
    face.update(0.2);
    avatar.setMorph('AA_VI_13_O', 0.7);
    avatar.setMorph('AK_25_JawOpen', 0.3); // angry does not use the jaw
    face.update(0.2);
    face.update(0.2);
    expect(avatar.getMorph('AA_VI_13_O')).toBe(0.7);
    expect(avatar.getMorph('AK_25_JawOpen')).toBe(0.3);
    expect(avatar.getMorph('AK_01_BrowDownLeft')).toBe(1);
  });

  it('fades the shapes of the last expression out, then lets go of them', () => {
    const avatar = midFace();
    const face = new FaceExpression(avatar);
    face.set('surprised', { fade: 0 });
    expect(avatar.getMorph('AK_25_JawOpen')).toBeCloseTo(EXPRESSIONS.surprised.AK_25_JawOpen!, 6);
    face.set('neutral', { fade: 0.2 });
    face.update(0.2);
    for (const shape of Object.keys(EXPRESSIONS.surprised)) expect(avatar.getMorph(shape), shape).toBe(0);
    // released: a lip-sync jaw is not pulled back by later updates or a new set
    avatar.setMorph('AK_25_JawOpen', 0.5);
    face.update(0.1);
    face.set('sad', { fade: 0 });
    expect(avatar.getMorph('AK_25_JawOpen')).toBe(0.5);
  });

  it('writes a shared shape only while fading: the later write wins', () => {
    const avatar = midFace();
    const face = new FaceExpression(avatar);
    face.set('surprised', { fade: 0.2 });
    face.update(0.1);
    avatar.setMorph('AK_25_JawOpen', 0.9); // lip sync, before the next update
    face.update(0.05);
    expect(avatar.getMorph('AK_25_JawOpen')).toBeLessThan(0.9); // the fade wrote over it
    face.update(0.05);
    avatar.setMorph('AK_25_JawOpen', 0.9); // the fade is over
    face.update(0.1);
    expect(avatar.getMorph('AK_25_JawOpen')).toBe(0.9);
  });

  it('starts a fade from the value a shape has', () => {
    const avatar = midFace();
    avatar.setMorph('AK_03_BrowInnerUp', 0.6); // a slider, say
    const face = new FaceExpression(avatar);
    face.set('sad', { fade: 1 });
    expect(avatar.getMorph('AK_03_BrowInnerUp')).toBe(0.6);
    face.update(0.5);
    expect(avatar.getMorph('AK_03_BrowInnerUp')).toBeCloseTo((0.6 + EXPRESSIONS.sad.AK_03_BrowInnerUp!) / 2, 6);
  });

  it('scales by `weight`, clamps to 0 to 1, and takes a table of its own', () => {
    const avatar = midFace();
    const face = new FaceExpression(avatar);
    face.set('happy', { weight: 0.5, fade: 0 });
    expect(avatar.getMorph('AK_44_MouthSmileLeft')).toBe(0.5);
    face.set({ AK_25_JawOpen: 0.8, AK_09_EyeBlinkLeft: 0.4, Missing_Shape: 1 }, { weight: 2, fade: 0 });
    expect(avatar.getMorph('AK_25_JawOpen')).toBe(1);
    expect(avatar.getMorph('AK_09_EyeBlinkLeft')).toBe(0.8);
    expect(avatar.getMorph('AK_44_MouthSmileLeft')).toBe(0);
    face.set({ AK_25_JawOpen: -1 }, { fade: 0 });
    expect(avatar.getMorph('AK_25_JawOpen')).toBe(0);
  });

  it('throws on an unknown name', () => {
    const face = new FaceExpression(midFace());
    expect(() => face.set('smug' as ExpressionName)).toThrow(RangeError);
    expect(() => face.set('constructor' as ExpressionName)).toThrow(RangeError);
  });

  it('dispose sets its own shapes to 0 at once and nothing else', () => {
    const avatar = midFace();
    const face = new FaceExpression(avatar);
    face.set('happy', { fade: 1 });
    face.update(0.5);
    avatar.setMorph('AA_VI_01_PP', 0.6);
    face.dispose();
    for (const shape of Object.keys(EXPRESSIONS.happy)) expect(avatar.getMorph(shape), shape).toBe(0);
    expect(avatar.getMorph('AA_VI_01_PP')).toBe(0.6);
    expect(face.fading).toBe(false);
    face.set('sad', { fade: 0 });
    face.update(1);
    expect(avatar.getMorph('AK_03_BrowInnerUp')).toBe(0);
    face.dispose();
  });

  it('works on a loaded avatar, on every mesh that carries a shape', async () => {
    const avatar = await loadFixture();
    const face = new FaceExpression(avatar);
    avatar.setMorph('Body_Only', 0.25);
    face.set({ AK_25_JawOpen: 0.6, AK_09_EyeBlinkLeft: 1 }, { fade: 0.2 });
    face.update(0.1);
    face.update(0.1);
    for (const { mesh, index } of avatar.morphs.get('AK_25_JawOpen') ?? []) {
      expect(mesh.morphTargetInfluences?.[index]).toBeCloseTo(0.6, 6);
    }
    expect(avatar.getMorph('AK_09_EyeBlinkLeft')).toBe(1);
    expect(avatar.getMorph('Body_Only')).toBe(0.25);
    // a named expression sets the shapes the file has and skips the others
    face.set('happy', { fade: 0 });
    expect(avatar.getMorph('AK_25_JawOpen')).toBeCloseTo(EXPRESSIONS.happy.AK_25_JawOpen!, 6);
    expect(avatar.getMorph('AK_09_EyeBlinkLeft')).toBe(0); // the custom table's blink fades out, happy has none
    expect(avatar.getMorph('Body_Only')).toBe(0.25);
    face.dispose();
  });
  it('uses no blink or gaze shapes, so a blinker and a look-at run on top', () => {
    for (const name of NAMES) {
      for (const shape of Object.keys(EXPRESSIONS[name])) expect(shape, name).not.toMatch(/EyeBlink|EyeLook/);
    }
    const avatar = midFace();
    const face = new FaceExpression(avatar);
    face.set('happy', { fade: 0 });
    avatar.setMorph('AK_09_EyeBlinkLeft', 1); // a blink closes the lids
    avatar.setMorph('AK_09_EyeBlinkLeft', 0); // and opens them
    face.set('sad', { fade: 1 });
    face.update(0.2);
    avatar.setMorph('AK_09_EyeBlinkLeft', 1);
    avatar.setMorph('AK_11_EyeLookDownLeft', 0.5);
    face.update(0.016);
    expect(avatar.getMorph('AK_09_EyeBlinkLeft')).toBe(1);
    expect(avatar.getMorph('AK_11_EyeLookDownLeft')).toBe(0.5);
  });

  it('treats a fade that is not a positive finite number as 0', () => {
    for (const fade of [Infinity, NaN, -1, 0]) {
      const avatar = midFace();
      const face = new FaceExpression(avatar);
      face.set('happy', { fade });
      expect(face.fading, String(fade)).toBe(false);
      expect(avatar.getMorph('AK_44_MouthSmileLeft'), String(fade)).toBe(1);
    }
  });

  it('ignores a delta that is not positive', () => {
    const avatar = midFace();
    const face = new FaceExpression(avatar);
    face.set('sad', { fade: 0.1 });
    face.update(NaN);
    face.update(-1);
    expect(face.fading).toBe(true);
    face.update(5);
    expect(face.fading).toBe(false);
    expect(avatar.getMorph('AK_03_BrowInnerUp')).toBe(EXPRESSIONS.sad.AK_03_BrowInnerUp);
  });

  it('clamps every weight to 0 to 1, a negative or NaN weight included', () => {
    for (const [weight, smile] of [
      [-2, 0],
      [NaN, 0],
      [5, 1],
    ] as const) {
      const avatar = midFace();
      avatar.setMorph('AK_44_MouthSmileLeft', 0.5);
      new FaceExpression(avatar).set('happy', { weight, fade: 0 });
      expect(avatar.getMorph('AK_44_MouthSmileLeft'), String(weight)).toBe(smile);
    }
  });

  it('skips inherited and unknown keys of a table, and throws on inherited names', () => {
    const avatar = midFace();
    const face = new FaceExpression(avatar);
    face.set(
      JSON.parse('{"__proto__": 1, "constructor": 1, "AK_99_Nope": 1, "AK_25_JawOpen": 0.4}') as Record<string, number>,
      {
        fade: 0,
      },
    );
    expect(avatar.getMorph('AK_25_JawOpen')).toBe(0.4);
    for (const name of ['toString', '__proto__', 'hasOwnProperty']) {
      expect(() => face.set(name as ExpressionName), name).toThrow(RangeError);
    }
  });

  it('dispose in the middle of a cross-fade zeroes both expressions', () => {
    const avatar = midFace();
    const face = new FaceExpression(avatar);
    face.set('happy', { fade: 1 });
    face.update(0.5);
    face.set('sad', { fade: 1 });
    face.update(0.5);
    face.dispose();
    for (const shape of [...Object.keys(EXPRESSIONS.happy), ...Object.keys(EXPRESSIONS.sad)]) {
      expect(avatar.getMorph(shape), shape).toBe(0);
    }
  });

  it('does not allocate in update while a fade runs', () => {
    const avatar = midFace();
    const face = new FaceExpression(avatar);
    face.set('disgusted', { fade: 1e9 });
    // A fade step must not build arrays or closures: count what forEach and
    // entries hand out by wrapping the Map the class iterates.
    const mapEntries = vi.spyOn(Map.prototype, 'entries');
    const mapIterator = vi.spyOn(Map.prototype, Symbol.iterator);
    const mapKeys = vi.spyOn(Map.prototype, 'keys');
    for (let i = 0; i < 100; i++) face.update(0.001);
    expect(mapEntries).not.toHaveBeenCalled();
    expect(mapIterator).not.toHaveBeenCalled();
    expect(mapKeys).not.toHaveBeenCalled();
    vi.restoreAllMocks();
  });
});
