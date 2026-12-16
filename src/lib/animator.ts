import {
  type AnimationAction,
  AnimationClip,
  AnimationMixer,
  type Bone,
  type InterpolationModes,
  type KeyframeTrack,
  LoopOnce,
  LoopRepeat,
  type Object3D,
  PropertyBinding,
  Quaternion,
  Vector3,
} from 'three';
import { Avatar } from './avatar.js';
import { clipInfo } from './clips.js';
import { boneKey } from './names.js';
import { BodyBounds } from './skin-bounds.js';

export interface AvatarAnimatorOptions {
  /**
   * The node that carries the walk (root motion): `Bip01` when left out. It
   * may be a bone or, when the converter turned it into the armature, a
   * plain node. The skeleton's top bone counts as a root too.
   */
  rootBone?: string;
  /** Default for `play`: hold the root bone's horizontal travel so a walk stays in place. Default false. */
  inPlace?: boolean;
  /** Default crossfade, in seconds. Default 0.3. */
  fade?: number;
  /**
   * Keep position tracks only on the root bone (default true), so every bone
   * keeps the length of this avatar's own skeleton, not the one the clip was
   * made on. Set false to apply every position track.
   */
  rootPositionOnly?: boolean;
  /**
   * Keep the skinned meshes' bounding spheres around the body (default
   * true): one sphere per mesh, centred on `Bip01 Pelvis` and as large as the
   * mesh can reach from it, moved in `update`. Without it three keeps the
   * spheres of the first frame drawn, and a clip that carries the pelvis
   * away (a walk, sitting down) gets the avatar culled while it is in view.
   * Set false to manage the bounds yourself.
   */
  bounds?: boolean;
}

export interface PlayOptions {
  /** Crossfade from the clip playing now, in seconds. 0 cuts. Defaults to the animator's `fade`. */
  fade?: number;
  /**
   * `true` loops, `false` plays once and holds the last frame. Defaults to the
   * clip's own `loop` (see `clipInfo`), and to `true` when the clip carries none.
   */
  loop?: boolean;
  /** Hold the root bone's horizontal travel. Defaults to the animator's `inPlace`. */
  inPlace?: boolean;
  /** Playback speed; 1 by default. */
  timeScale?: number;
  /**
   * Start again from the first frame when this clip is already playing,
   * crossfading from the pose it is in over `fade`. Default false: playing
   * it again changes nothing, `loop` and `timeScale` included.
   */
  restart?: boolean;
}

/**
 * Throws when `clip` is not a clip, before three or a WeakMap does with a
 * message that says nothing about it. In plain JavaScript that is mostly a
 * mistyped clip name (`ClipSet.get` and `clipFor` return undefined) or the
 * name itself. Looks at the shape and not at the class, so a clip from a
 * second copy of three still plays.
 */
function assertClip(clip: unknown): asserts clip is AnimationClip {
  if (Array.isArray((clip as AnimationClip | null | undefined)?.tracks)) return;
  if (typeof clip === 'string') {
    throw new TypeError(
      `rocketbox-threejs: expected an AnimationClip, got the string "${clip}". Pass the clip itself, not its name: ` +
        'get it with clipFor(name, avatar) of a ClipSet; ClipSet.names lists the names it has.',
    );
  }
  const got = clip === null ? 'null' : typeof clip === 'object' ? 'an object without tracks' : typeof clip;
  throw new TypeError(
    `rocketbox-threejs: expected an AnimationClip, got ${got}. ClipSet.get and ClipSet.clipFor return undefined ` +
      'for a name the set does not have: check the spelling against ClipSet.names.',
  );
}

interface Bound {
  normal?: AnimationClip;
  inPlace?: AnimationClip;
}

interface Ramp {
  from: number;
  to: number;
  duration: number;
  elapsed: number;
}

/** The share of the pose (action weight) under which a fading run is not seen. */
const FAINT = 0.05;

type TrackConstructor = new (
  name: string,
  times: ArrayLike<number>,
  values: ArrayLike<number>,
  interpolation?: InterpolationModes,
) => KeyframeTrack;

/**
 * A track under a new name that shares the source's keyframe arrays (or
 * takes `values` of its own), so binding one clip for many avatars costs no
 * copies of the keyframes.
 */
function retarget(track: KeyframeTrack, name: string, values: ArrayLike<number> = track.values): KeyframeTrack {
  const Track = track.constructor as TrackConstructor;
  return new Track(name, track.times, values, track.getInterpolation());
}

/** The name a track uses for this node: its own, or its uuid when the name holds characters track paths reserve. */
function trackNodeName(node: Object3D): string {
  return /[[\].:/]/.test(node.name) ? node.uuid : node.name;
}

/**
 * Plays shared clips on one avatar, matched by bone name (Biped "Bip01 …"
 * names, with or without GLTFLoader's underscores), with crossfades. Call
 * `update(delta)` every frame.
 *
 * Tracks for bones the rig lacks are dropped, so one clip plays on every rig:
 * the 80-bone one, and those without face bones (53 or 64 bones).
 */
export class AvatarAnimator {
  readonly mixer: AnimationMixer;
  readonly root: Object3D;
  private readonly options: Required<Omit<AvatarAnimatorOptions, 'rootBone' | 'bounds'>>;
  /** The meshes' bounding spheres, kept around the pelvis; null when `bounds` is false or the target has no bones. */
  private readonly bounds: BodyBounds | null;
  /** Bones (and the root node) by `boneKey`. */
  private readonly nodes = new Map<string, Object3D>();
  /** Nodes whose position tracks carry the travel: the root node and the top bone(s). */
  private readonly motionNodes = new Set<Object3D>();
  /** Each motion node's "up", in its parent's space, captured at rest in the constructor. */
  private readonly restUp = new Map<Object3D, Vector3>();
  private readonly bound = new WeakMap<AnimationClip, Bound>();
  /**
   * A bound clip and its copies (the same tracks under another clip object).
   * The mixer keeps one action per clip, and an action cannot fade into its
   * own first frame: a restart plays a copy and fades the old run out.
   */
  private readonly copies = new WeakMap<AnimationClip, AnimationClip[]>();
  /**
   * Runs that fade out under a new run of the same clip. `update` holds one
   * where it is before it would end or wrap, so the mixer's `finished` and
   * `loop` events come from the new run only.
   */
  private readonly superseded = new Set<AnimationAction>();
  /** Weight ramps run by `update`: crossfades and fade-outs. */
  private readonly ramps = new Map<AnimationAction, Ramp>();
  private active: AnimationAction | null = null;

  constructor(target: Avatar | Object3D, options: AvatarAnimatorOptions = {}) {
    this.root = target instanceof Avatar ? target.scene : target;
    this.mixer = new AnimationMixer(this.root);
    this.options = {
      inPlace: options.inPlace ?? false,
      fade: options.fade ?? 0.3,
      rootPositionOnly: options.rootPositionOnly ?? true,
    };
    this.root.traverse((object) => {
      if (!(object as Bone).isBone) return;
      const key = boneKey(object.name);
      if (!this.nodes.has(key)) this.nodes.set(key, object);
      // the top bone: Bip01, or Bip01 Pelvis when the converter made Bip01 the armature
      if (!(object.parent as Bone | null)?.isBone) this.motionNodes.add(object);
    });
    const rootKey = boneKey(options.rootBone ?? 'Bip01');
    let rootNode = this.nodes.get(rootKey);
    if (!rootNode) {
      this.root.traverse((object) => {
        if (!rootNode && object !== this.root && boneKey(object.name) === rootKey) rootNode = object;
      });
      if (rootNode) this.nodes.set(rootKey, rootNode);
    }
    if (rootNode) this.motionNodes.add(rootNode);

    // "Up" for in-place travel: the avatar's up axis in each motion node's
    // parent space, from the pose the avatar is in now (its rest pose when
    // the animator is made on a freshly loaded avatar). Never read again
    // later, so a clip that turns the armature does not change it.
    this.root.updateWorldMatrix(true, true);
    const rootQ = this.root.getWorldQuaternion(new Quaternion());
    for (const node of this.motionNodes) {
      const up = new Vector3(0, 1, 0);
      if (node.parent) {
        const parentQ = node.parent.getWorldQuaternion(new Quaternion());
        // parent orientation relative to the avatar root, inverted: avatar up -> parent space
        const relative = rootQ.clone().invert().multiply(parentQ);
        up.applyQuaternion(relative.invert()).normalize();
      }
      this.restUp.set(node, up);
    }

    // The bone the bounds follow: the pelvis, or the top bone of a rig without one.
    const anchor =
      this.nodes.get(boneKey('Bip01 Pelvis')) ?? [...this.motionNodes].find((node) => (node as Bone).isBone);
    this.bounds = options.bounds !== false && anchor ? new BodyBounds(this.root, anchor) : null;
  }

  /** The action playing now (or fading in), if any. */
  get current(): AnimationAction | null {
    return this.active;
  }

  /**
   * The clip rewritten for this avatar: track names point at its bones,
   * tracks for bones it lacks are dropped, position tracks are kept only on
   * the root nodes (see `rootPositionOnly`), and with `inPlace` their
   * horizontal travel is held at the first frame (vertical bob kept).
   * Cached per clip. Throws when it is not given a clip.
   */
  bind(clip: AnimationClip, inPlace = this.options.inPlace): AnimationClip {
    assertClip(clip);
    let entry = this.bound.get(clip);
    if (!entry) this.bound.set(clip, (entry = {}));
    const slot = inPlace ? 'inPlace' : 'normal';
    const cached = entry[slot];
    if (cached) return cached;

    const tracks: KeyframeTrack[] = [];
    for (const track of clip.tracks) {
      const parsed = PropertyBinding.parseTrackName(track.name);
      // `.morphTargetInfluences[…]` and the like have no node name: they target the root as they are.
      const nodeName: string = parsed.nodeName ?? '';
      if (nodeName === '') {
        tracks.push(retarget(track, track.name));
        continue;
      }
      const bone = this.nodes.get(boneKey(nodeName));
      if (!bone) {
        // Not a bone: keep it only when something of that name exists (a face-shape track on a mesh).
        if (this.root.getObjectByName(nodeName)) tracks.push(retarget(track, track.name));
        continue;
      }
      const isRoot = this.motionNodes.has(bone);
      if (parsed.propertyName === 'position' && !isRoot && this.options.rootPositionOnly) continue;
      const index = parsed.propertyIndex === undefined ? '' : `[${parsed.propertyIndex}]`;
      const name = `${trackNodeName(bone)}.${parsed.propertyName}${index}`;
      if (inPlace && isRoot && parsed.propertyName === 'position') {
        // The only rewrite: this track gets its own copy of the values.
        const copy = retarget(track, name, track.values.slice());
        this.holdHorizontal(copy, bone);
        tracks.push(copy);
      } else {
        tracks.push(retarget(track, name));
      }
    }
    const out = new AnimationClip(clip.name, clip.duration, tracks, clip.blendMode);
    out.userData = { ...clip.userData };
    entry[slot] = out;
    return out;
  }

  /**
   * Plays a clip, crossfading from what plays now. A crossfade that
   * interrupts another starts from the weights each action has at that
   * moment, so nothing snaps; a clip that is still fading out is taken back
   * where it is, without starting over. Playing the clip that is already
   * playing changes nothing (not even `loop` or `timeScale`) unless
   * `restart` is set.
   *
   * A restart, and playing a play-once clip again after it has finished,
   * crossfade too: from the pose the clip is in to its first frame. The new
   * run is a second action on the same clip, so the action returned (and
   * `current`) is not always the one an earlier `play` of this clip gave.
   */
  play(clip: AnimationClip, options: PlayOptions = {}): AnimationAction {
    const fade = Math.max(0, options.fade ?? this.options.fade);
    const bound = this.bind(clip, options.inPlace ?? this.options.inPlace);
    const action = this.actionFor(bound, fade > 0, options.restart === true);
    const previous = this.active;
    if (previous === action && action.isRunning() && !options.restart) return action;

    const loop = options.loop ?? clipInfo(clip)?.loop ?? true;
    action.setLoop(loop ? LoopRepeat : LoopOnce, Infinity);
    action.clampWhenFinished = !loop;
    action.timeScale = options.timeScale ?? 1;

    // Taken back while fading out: keep its time and weight.
    const takeBack = !options.restart && this.ramps.has(action) && action.isRunning();
    const others: AnimationAction[] = [];
    for (const other of [...this.playing()]) {
      if (other === action) continue;
      // started in this very frame and never shown: nothing to fade from
      if (other.getEffectiveWeight() <= 0) this.halt(other);
      else others.push(other);
    }
    this.superseded.delete(action);
    if (!takeBack) {
      action.reset();
      action.setEffectiveWeight(fade > 0 && others.length ? 0 : 1);
      action.play();
      // the runs of this clip that fade out under the new one
      for (const other of others) if (this.copies.get(bound)?.includes(other.getClip())) this.superseded.add(other);
    }
    if (fade > 0) {
      this.rampTo(action, 1, fade);
      for (const other of others) this.rampTo(other, 0, fade);
    } else {
      this.ramps.delete(action);
      action.setEffectiveWeight(1);
      for (const other of others) this.halt(other);
    }
    this.active = action;
    return action;
  }

  /** Fades the current clip out (or stops it at once with 0). */
  stop(fade = this.options.fade): void {
    const action = this.active;
    this.active = null;
    if (!action) return;
    if (fade > 0) this.rampTo(action, 0, fade);
    else this.halt(action);
  }

  /**
   * Advances the animation; call once per frame with seconds since the last.
   * Runs the crossfades too, stops an action once it has faded out, and
   * moves the meshes' bounding spheres to where the pelvis is now (see the
   * `bounds` option). Fade durations use the magnitude of `mixer.timeScale`:
   * zero pauses a fade, at half speed a fade takes twice as long, and reverse
   * playback still fades toward the target weight.
   */
  update(delta: number): void {
    for (const action of this.superseded) {
      const next = action.time + delta * action.getEffectiveTimeScale() * this.mixer.timeScale;
      if (next >= action.getClip().duration || next < 0) action.paused = true;
    }
    const fadeDelta = delta * Math.abs(this.mixer.timeScale);
    for (const [action, ramp] of this.ramps) {
      ramp.elapsed += fadeDelta;
      const t = ramp.duration > 0 ? Math.min(1, ramp.elapsed / ramp.duration) : 1;
      action.setEffectiveWeight(ramp.from + (ramp.to - ramp.from) * t);
      if (t < 1) continue;
      this.ramps.delete(action);
      if (ramp.to === 0) this.halt(action);
    }
    this.mixer.update(delta);
    this.bounds?.update();
  }

  /**
   * Stops everything and frees the mixer's cached bindings. The avatar itself
   * is untouched, but for its bounding spheres: three computes them again
   * when it next draws the avatar.
   */
  dispose(): void {
    this.bounds?.dispose();
    this.ramps.clear();
    this.mixer.stopAllAction();
    this.mixer.uncacheRoot(this.root);
    this.active = null;
    this.superseded.clear();
  }

  /**
   * The action `play` uses for a bound clip. Without `restart`, the run that
   * is going on: the current action, or one that is fading out (it is taken
   * back). Otherwise an action that can start from the first frame. With a
   * fade that must be one that holds no part of the pose now, so the runs
   * that do can fade out under it: the clip's own action when it is free,
   * else a copy of the clip (made once, then reused).
   */
  private actionFor(bound: AnimationClip, fading: boolean, restart: boolean): AnimationAction {
    let copies = this.copies.get(bound);
    if (!copies) this.copies.set(bound, (copies = [bound]));
    const busy = new Set(this.playing());
    if (!restart) {
      let running: AnimationAction | null = null;
      for (const action of busy) {
        if (!copies.includes(action.getClip()) || !action.isRunning()) continue;
        if (action === this.active) return action;
        // fading out: the run that holds most of the pose is taken back
        if (this.ramps.has(action) && (!running || action.getEffectiveWeight() > running.getEffectiveWeight())) {
          running = action;
        }
      }
      if (running) return running;
    }
    if (!fading) return this.mixer.clipAction(bound);
    let faintest: AnimationAction | null = null;
    let heaviest: AnimationAction | null = null;
    for (const copy of copies) {
      const action = this.mixer.clipAction(copy);
      if (!busy.has(action)) return action;
      if (!faintest || action.getEffectiveWeight() < faintest.getEffectiveWeight()) faintest = action;
    }
    // Every copy still holds part of the pose (restarts faster than the fade).
    // A run that holds next to nothing hands its share to the heaviest run and
    // starts over, so the copies stay a handful and the weights still sum to 1.
    if (faintest && faintest.getEffectiveWeight() <= FAINT) {
      for (const action of busy) {
        if (action !== faintest && (!heaviest || action.getEffectiveWeight() > heaviest.getEffectiveWeight())) {
          heaviest = action;
        }
      }
      if (heaviest) {
        // `play` ramps every run again from the weight it has now
        heaviest.setEffectiveWeight(heaviest.getEffectiveWeight() + faintest.getEffectiveWeight());
        this.halt(faintest);
        return faintest;
      }
    }
    const copy = new AnimationClip(bound.name, bound.duration, bound.tracks, bound.blendMode);
    copy.userData = { ...bound.userData };
    copies.push(copy);
    return this.mixer.clipAction(copy);
  }

  /**
   * Actions that hold part of the pose now, or are about to: one that has
   * just been started fades in from weight 0, and counts.
   */
  private *playing(): Iterable<AnimationAction> {
    const seen = new Set<AnimationAction>();
    if (this.active) seen.add(this.active);
    for (const action of this.ramps.keys()) seen.add(action);
    for (const action of seen) {
      if (action.isScheduled() && (action.getEffectiveWeight() > 0 || this.ramps.has(action))) yield action;
    }
  }

  private rampTo(action: AnimationAction, to: number, duration: number): void {
    action.stopFading();
    this.ramps.set(action, { from: action.getEffectiveWeight(), to, duration, elapsed: 0 });
  }

  private halt(action: AnimationAction): void {
    this.ramps.delete(action);
    this.superseded.delete(action);
    action.setEffectiveWeight(0);
    action.stop();
  }

  /**
   * Holds the horizontal part of a root position track at its first value.
   * "Up" is the avatar's up axis expressed in the root bone's parent space at
   * rest, so a Biped rig under a rotated armature (Z up in Max) still works.
   */
  private holdHorizontal(track: KeyframeTrack, bone: Object3D): void {
    const values = track.values;
    if (values.length < 3) return;
    const up = this.restUp.get(bone) ?? new Vector3(0, 1, 0);
    const x0 = values[0] ?? 0;
    const y0 = values[1] ?? 0;
    const z0 = values[2] ?? 0;
    for (let i = 0; i + 2 < values.length; i += 3) {
      const dx = (values[i] ?? 0) - x0;
      const dy = (values[i + 1] ?? 0) - y0;
      const dz = (values[i + 2] ?? 0) - z0;
      const rise = dx * up.x + dy * up.y + dz * up.z;
      values[i] = x0 + rise * up.x;
      values[i + 1] = y0 + rise * up.y;
      values[i + 2] = z0 + rise * up.z;
    }
  }
}
