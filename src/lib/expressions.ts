import type { Avatar } from './avatar.js';

/** The named expressions of `EXPRESSIONS`. */
export type ExpressionName = 'neutral' | 'happy' | 'sad' | 'angry' | 'surprised' | 'afraid' | 'disgusted';

/** Options for `FaceExpression.set`. */
export interface ExpressionSetOptions {
  /** Scales every shape of the expression: 0.5 is half a smile. Default 1; the result is clamped to 0 to 1. */
  weight?: number;
  /** Seconds to fade from the face as it is to the new expression. Default 0.3; 0 sets it at once. */
  fade?: number;
}

/** One weight on both sides of an ARKit left/right pair: `both(44, 'MouthSmile', 1)` is `AK_44_MouthSmileLeft` and `AK_45_MouthSmileRight`. */
const both = (number: number, shape: string, weight: number): Record<string, number> => {
  const name = (n: number, side: string): string => `AK_${String(n).padStart(2, '0')}_${shape}${side}`;
  return { [name(number, 'Left')]: weight, [name(number + 1, 'Right')]: weight };
};

/**
 * Seven expressions as ARKit face-shape weights (the `AK_` set every level
 * carries). Tuned by side-by-side renders on a woman, a man and a child at
 * `mid` (docs/images/expressions.webp). `neutral` holds no shapes: setting it
 * fades the last expression out.
 */
export const EXPRESSIONS: Readonly<Record<ExpressionName, Readonly<Record<string, number>>>> = {
  neutral: {},
  happy: {
    ...both(44, 'MouthSmile', 1),
    ...both(28, 'MouthDimple', 0.6),
    ...both(48, 'MouthUpperUp', 0.3),
    ...both(34, 'MouthLowerDown', 0.25),
    AK_25_JawOpen: 0.08,
    ...both(9, 'EyeBlink', 0.35),
    ...both(7, 'CheekSquint', 1),
    AK_03_BrowInnerUp: 0.15,
    ...both(4, 'BrowOuterUp', 0.35),
  },
  sad: {
    AK_03_BrowInnerUp: 0.9,
    ...both(1, 'BrowDown', 0.3),
    ...both(30, 'MouthFrown', 0.8),
    AK_42_MouthShrugLower: 0.4,
    ...both(11, 'EyeLookDown', 0.3),
    ...both(9, 'EyeBlink', 0.15),
  },
  angry: {
    ...both(1, 'BrowDown', 1),
    ...both(21, 'EyeWide', 0.3),
    ...both(50, 'NoseSneer', 0.6),
    ...both(36, 'MouthPress', 1),
    ...both(30, 'MouthFrown', 1),
    AK_42_MouthShrugLower: 0.5,
  },
  surprised: {
    AK_03_BrowInnerUp: 1,
    ...both(4, 'BrowOuterUp', 1),
    ...both(21, 'EyeWide', 1),
    AK_25_JawOpen: 0.5,
    AK_32_MouthFunnel: 0.2,
  },
  afraid: {
    AK_03_BrowInnerUp: 1,
    ...both(1, 'BrowDown', 0.25),
    ...both(4, 'BrowOuterUp', 0.5),
    ...both(21, 'EyeWide', 1),
    ...both(46, 'MouthStretch', 1),
    ...both(34, 'MouthLowerDown', 0.4),
    AK_25_JawOpen: 0.15,
  },
  disgusted: {
    AK_50_NoseSneerLeft: 1,
    AK_51_NoseSneerRight: 0.6,
    AK_48_MouthUpperUpLeft: 0.9,
    AK_49_MouthUpperUpRight: 0.4,
    AK_43_MouthShrugUpper: 0.3,
    ...both(30, 'MouthFrown', 0.5),
    ...both(1, 'BrowDown', 0.4),
    ...both(19, 'EyeSquint', 0.6),
    AK_07_CheekSquintLeft: 0.6,
    AK_08_CheekSquintRight: 0.3,
    AK_33_MouthLeft: 0.2,
  },
};

/** 0 to 1; NaN is 0. */
const clamp01 = (value: number): number => (value > 0 ? Math.min(1, value) : 0);

/**
 * Sets a named expression (or any table of face-shape weights) on one
 * avatar and fades to it. Only the shapes the expression uses are written,
 * so lip-sync visemes, blinks and your own `setMorph` calls on other shapes
 * keep their values. On a shape both write (`AK_25_JawOpen`), the later
 * write wins: while a fade runs, `update` writes the expression's shapes
 * each call; once it ends, it leaves them alone until the next `set`.
 */
export class FaceExpression {
  readonly avatar: Avatar;
  /** The shapes of the expression set last (and of one still fading out). */
  private readonly owned = new Set<string>();
  /** Each shape of the running fade: [start, target]. Empty between fades. */
  private fade = new Map<string, [number, number]>();
  private elapsed = 0;
  private duration = 0;
  private released = false;

  constructor(avatar: Avatar) {
    this.avatar = avatar;
  }

  /** True while a fade is running. */
  get fading(): boolean {
    return this.fade.size > 0;
  }

  /**
   * Fades to an expression: a name from `EXPRESSIONS` or a table of shape
   * weights by the file's own names (names the file lacks are skipped). Each
   * shape fades from the value it has now, so a second `set` during a fade
   * turns it round without a jump. Shapes of the last expression that the
   * new one does not use fade to 0 and are then left alone. Throws a
   * `RangeError` for an unknown name.
   */
  set(expression: ExpressionName | Readonly<Record<string, number>>, options: ExpressionSetOptions = {}): void {
    if (typeof expression === 'string' && !Object.hasOwn(EXPRESSIONS, expression)) {
      throw new RangeError(`rocketbox-threejs: unknown expression "${expression}"`);
    }
    if (this.released) return;
    const table = typeof expression === 'string' ? EXPRESSIONS[expression] : expression;
    const { weight = 1, fade = 0.3 } = options;
    const targets = new Map<string, number>();
    for (const name of this.owned) targets.set(name, 0);
    for (const [name, value] of Object.entries(table)) {
      if (this.avatar.morphs.has(name)) targets.set(name, clamp01(value * weight));
    }
    this.fade = new Map();
    for (const [name, target] of targets) this.fade.set(name, [this.avatar.getMorph(name) ?? 0, target]);
    this.owned.clear();
    for (const name of targets.keys()) this.owned.add(name);
    this.elapsed = 0;
    this.duration = fade > 0 ? fade : 0;
    this.write();
  }

  /** Moves the fade on by `delta` seconds. Call it each frame; it does nothing between fades. */
  update(delta: number): void {
    if (this.released || !this.fading || !(delta > 0)) return;
    this.elapsed += delta;
    this.write();
  }

  /** Sets the shapes this expression holds back to 0 at once and stops. `set` and `update` do nothing after it. */
  dispose(): void {
    if (this.released) return;
    for (const name of this.owned) this.avatar.setMorph(name, 0);
    this.owned.clear();
    this.fade.clear();
    this.released = true;
  }

  private write(): void {
    const t = this.elapsed < this.duration ? this.elapsed / this.duration : 1;
    const ease = t * t * (3 - 2 * t);
    for (const [name, [start, target]] of this.fade) {
      this.avatar.setMorph(name, start + (target - start) * ease);
      if (t === 1 && target === 0) this.owned.delete(name);
    }
    if (t === 1) this.fade.clear();
  }
}
