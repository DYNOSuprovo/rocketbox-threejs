import { AnimationClip, Matrix4, type Object3D, PropertyBinding, Quaternion, type SkinnedMesh, Vector3 } from 'three';
import type { GLTF, GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { loadGltf, peekDefaultAvatarLoader, resolveLoader, untilAborted } from './avatar.js';
import { avatarScene, type AvatarTarget } from './avatar-target.js';
import { boneKey } from './names.js';
import { joinAssetUrl } from './asset-url.js';
import { copyTrack } from './tracks.js';

/** The two skeletons the Rocketbox clips were made on. */
export type ClipSkeleton = 'female' | 'male';

/** How a clip's pelvis moves: in place, along the ground, or in height too (sitting down). */
export type RootMotion = 'none' | 'xy' | 'xyz';

/**
 * Where a clip has the pelvis (`Bip01 Pelvis`) at one frame, in the clip's
 * own space: the avatar's root, with the feet on y = 0 and the rest pose
 * facing +Z.
 */
export interface RootPose {
  /** In metres: x to the avatar's left, y up from the floor, z forward. */
  position: [number, number, number];
  /** Heading in radians, positive to the left (a turn about +Y); 0 is the rest pose's facing. */
  yaw: number;
}

/**
 * What the build stored with each clip, in the glTF extras. GLTFLoader puts
 * them in `clip.userData` from three r180; on older three `clipSetFromGltf`
 * does.
 */
export interface ClipInfo {
  category: string;
  /** Meant to loop (idles, walks) or to play once (sit down, wave). */
  loop: boolean;
  rootMotion: RootMotion;
  /** Ground speed in m/s on the clip's own skeleton (walk clips), else null. */
  speed: number | null;
  /** The upstream clip, e.g. `f_walk_neutral_01`. */
  source: string;
  /** The pelvis at the first frame; null when the file does not say (clip files before 0.2.0). */
  start: RootPose | null;
  /** The pelvis at the last frame of an `xy` or `xyz` clip; null for an in-place clip and when the file does not say. */
  end: RootPose | null;
}

/**
 * Where an avatar stands: its object's position, and its turn about +Y
 * (`rotation.y`, radians). In the space of the object's parent, at scale 1.
 */
export interface AvatarPlacement {
  position: Vector3;
  yaw: number;
}

export interface LoadClipSetOptions {
  /**
   * A loader of your own. Every converted clip file uses
   * `EXT_meshopt_compression`, so when your loader has no meshopt decoder,
   * `loadClipSet` sets `MeshoptDecoder` on it (this changes your loader; a
   * decoder you set yourself is kept). When left out, `defaultAvatarLoader()`
   * is used.
   */
  loader?: GLTFLoader;
  /**
   * Called as the shared download progresses. For a shared load, only callers
   * joining a download started with an `onProgress` callback receive events;
   * a call that finds the set already loaded gets no events, and an aborted
   * call stops receiving events. On a compressed response `event.total` is the
   * compressed Content-Length while `event.loaded` counts decoded bytes, so
   * `loaded / total` can reach 1 early; divide by the decoded size when you
   * know it.
   */
  onProgress?: (event: ProgressEvent) => void;
  /**
   * Cancels this call: it rejects with the signal's reason (an `AbortError`
   * unless you gave `abort()` one). The shared download stops only when
   * every call waiting on it was cancelled; the others still get the set.
   */
  signal?: AbortSignal;
}

const PELVIS = boneKey('Bip01 Pelvis');
const FOOT = boneKey('Bip01 L Foot');
const TOE = boneKey('Bip01 L Toe0');

/** The clip set URL, with the file name before any query string or fragment. */
export function clipSetUrl(
  skeleton: ClipSkeleton,
  base: string | { baseUrl?: string | undefined } = './animations/',
): string {
  const baseUrl = typeof base === 'string' ? base : (base.baseUrl ?? './animations/');
  return joinAssetUrl(baseUrl, `rocketbox-anims-${skeleton}.glb`);
}

/** A clip's `userData`; three before r180 has none on `AnimationClip`. */
function userDataOf(clip: AnimationClip): Record<string, unknown> {
  return (clip as { userData?: Record<string, unknown> }).userData ?? {};
}

/** A stored root pose, checked and copied; null unless it is three finite numbers and a finite yaw. */
function readRootPose(value: unknown): RootPose | null {
  if (!value || typeof value !== 'object') return null;
  const { position, yaw } = value as { position?: unknown; yaw?: unknown };
  if (!Array.isArray(position) || position.length !== 3) return null;
  const [x, y, z] = position as unknown[];
  if (![x, y, z, yaw].every((v) => typeof v === 'number' && Number.isFinite(v))) return null;
  return { position: [x as number, y as number, z as number], yaw: yaw as number };
}

/** The info the build stored on a clip, or null for a clip from elsewhere. */
export function clipInfo(clip: AnimationClip): ClipInfo | null {
  const data = userDataOf(clip) as Partial<Record<keyof ClipInfo, unknown>>;
  if (typeof data.category !== 'string') return null;
  const rootMotion = data.rootMotion === 'xy' || data.rootMotion === 'xyz' ? data.rootMotion : 'none';
  return {
    category: data.category,
    loop: data.loop !== false,
    rootMotion,
    speed: typeof data.speed === 'number' ? data.speed : null,
    source: typeof data.source === 'string' ? data.source : '',
    start: readRootPose(data.start),
    end: rootMotion === 'none' ? null : readRootPose(data.end),
  };
}

/** Turns (x, z) about +Y by `yaw`, as `Object3D.rotation.y` does. */
function turned(x: number, z: number, yaw: number): [number, number] {
  const c = Math.cos(yaw);
  const s = Math.sin(yaw);
  return [c * x + s * z, -s * x + c * z];
}

/** An angle in (-π, π]. */
function wrapAngle(a: number): number {
  const w = a - 2 * Math.PI * Math.floor((a + Math.PI) / (2 * Math.PI));
  return w === -Math.PI ? Math.PI : w;
}

/**
 * The pelvis pose a helper needs: the start, or the end (the start for an
 * in-place clip, which ends where it starts). Throws without it.
 */
function poseOf(clip: AnimationClip, which: 'start' | 'end', caller: string): RootPose {
  const info = clipInfo(clip);
  const pose = which === 'end' && info?.rootMotion !== 'none' ? info?.end : info?.start;
  if (pose) return pose;
  const why = !info
    ? 'it is not from a rocketbox-threejs clip set'
    : info.start || info.end
      ? `its ${which} pose is missing or malformed`
      : 'its clip file is older than rocketbox-threejs 0.2.0';
  throw new Error(`rocketbox-threejs: ${caller}: "${clip.name}" does not say where the pelvis is (${why}).`);
}

/**
 * Where to stand an avatar, and facing which way, so that playing `clip`
 * (not in place) ends with its pelvis at `target.position` and the avatar
 * facing `target.yaw`: the seat and its facing for `sit_down_chair` or
 * `sit_down_table`. Pass the clip `clipFor` fitted to the avatar, so the
 * travel is the body's own. The returned height is the target's less the
 * clip's pelvis height at the end; keep your floor's height instead when
 * the seat is not where the clip puts the hips. An in-place clip ends where
 * it starts. Throws for a clip that does not know where its pelvis ends.
 */
export function startForEnd(clip: AnimationClip, target: AvatarPlacement): AvatarPlacement {
  const end = poseOf(clip, 'end', 'startForEnd');
  const yaw = wrapAngle(target.yaw - end.yaw);
  const [x, z] = turned(end.position[0], end.position[2], yaw);
  return {
    position: new Vector3(target.position.x - x, target.position.y - end.position[1], target.position.z - z),
    yaw,
  };
}

/**
 * Where an avatar that stood at `placement` and played `done` to its end
 * must stand for `next`, so the pelvis carries on from where `done` left it:
 * the travel and the turn are moved onto the object. Call it when you switch
 * clips: `sit_down_chair` to `sit_chair_idle` to `stand_up_chair`, or a turn
 * to a walk. The height stays the placement's. Throws when either clip does
 * not know where its pelvis is.
 */
export function placementAfter(done: AnimationClip, placement: AvatarPlacement, next: AnimationClip): AvatarPlacement {
  const end = poseOf(done, 'end', 'placementAfter');
  const from = poseOf(next, 'start', 'placementAfter');
  const yaw = wrapAngle(placement.yaw + end.yaw - from.yaw);
  const [ex, ez] = turned(end.position[0], end.position[2], placement.yaw);
  const [sx, sz] = turned(from.position[0], from.position[2], yaw);
  return {
    position: new Vector3(placement.position.x + ex - sx, placement.position.y, placement.position.z + ez - sz),
    yaw,
  };
}

/** Body measures of a rig in its bind (rest) pose, in metres. */
export interface RestMeasures {
  /** `Bip01 Pelvis` to `Bip01 L Foot` (the ankle): tells the two clip skeletons apart. */
  legLength: number;
  /** Height of `Bip01 Pelvis` above `Bip01 L Toe0`: what the pelvis track is scaled by. */
  hipHeight: number;
}

const UP = new Vector3(0, 1, 0);

/** Measures from the pelvis's rest orientation and the foot and toe in the pelvis's frame. */
function measure(pelvisRotation: Quaternion, footInPelvis: Vector3, toeInPelvis: Vector3): RestMeasures {
  const up = UP.clone().applyQuaternion(pelvisRotation.clone().invert());
  return { legLength: footInPelvis.length(), hipHeight: -toeInPelvis.dot(up) };
}

/**
 * The avatar's rest measures, read from the skin, so they do not change while
 * it is animated. Each is taken from two bones' inverse bind matrices
 * combined, which cancels whatever mesh-space transform they share (the
 * build's quantization folds a scale and offset into them). Null without
 * `Bip01 Pelvis`, `Bip01 L Foot` and `Bip01 L Toe0`.
 */
export function restMeasures(target: AvatarTarget): RestMeasures | null {
  const root = avatarScene(target);
  let found: RestMeasures | null = null;
  root.traverse((object) => {
    if (found) return;
    const skeleton = (object as SkinnedMesh).isSkinnedMesh ? (object as SkinnedMesh).skeleton : null;
    if (!skeleton) return;
    const inverse = (key: string) => skeleton.boneInverses[skeleton.bones.findIndex((b) => boneKey(b.name) === key)];
    const pelvis = inverse(PELVIS);
    const foot = inverse(FOOT);
    const toe = inverse(TOE);
    if (!pelvis || !foot || !toe) return;
    // pelvis · bone⁻¹: the bone in the pelvis's frame, free of the shared mesh-space part
    const inPelvis = (bone: Matrix4) =>
      new Vector3().setFromMatrixPosition(new Matrix4().copy(pelvis).multiply(new Matrix4().copy(bone).invert()));
    // the rotation of the pelvis's bind matrix survives a uniform scale and an offset
    const rotation = new Quaternion();
    new Matrix4().copy(pelvis).invert().decompose(new Vector3(), rotation, new Vector3());
    found = measure(rotation, inPelvis(foot), inPelvis(toe));
  });
  return found;
}

/** The rest measures of a rig's nodes as loaded (the clip file's own rig). */
function nodeMeasures(root: Object3D): RestMeasures | null {
  const nodes = new Map<string, Object3D>();
  root.traverse((o) => {
    const key = boneKey(o.name);
    if (!nodes.has(key)) nodes.set(key, o);
  });
  const pelvis = nodes.get(PELVIS);
  const foot = nodes.get(FOOT);
  const toe = nodes.get(TOE);
  if (!pelvis || !foot || !toe) return null;
  root.updateWorldMatrix(true, true);
  const inPelvis = (o: Object3D) => pelvis.worldToLocal(o.getWorldPosition(new Vector3()));
  return measure(pelvis.getWorldQuaternion(new Quaternion()), inPelvis(foot), inPelvis(toe));
}

/**
 * Leg lengths of the two rigs the clips were made on (Female_Adult_01 and
 * Male_Adult_01 in the build), in metres; see `restMeasures`.
 */
export const CLIP_RIG_LEG_LENGTHS: Readonly<Record<ClipSkeleton, number>> = { female: 0.8344, male: 0.8023 };

/**
 * The clip set made on this avatar's own skeleton, or null when it matches
 * neither (children, for example: then choose by gender and let `clipFor`
 * scale the pelvis). A few women use the male skeleton (Police_Female_01,
 * for one); the male set fits them exactly.
 */
export function clipSkeletonFor(avatar: AvatarTarget): ClipSkeleton | null {
  const legs = restMeasures(avatar)?.legLength;
  if (!legs) return null;
  for (const skeleton of ['female', 'male'] as const) {
    if (Math.abs(legs / CLIP_RIG_LEG_LENGTHS[skeleton] - 1) < 0.005) return skeleton;
  }
  return null;
}

/**
 * A clip with the pelvis translation scaled by `scale`, so the hips ride at
 * the right height and the steps cover the right ground on a body of another
 * size; the speed and the pelvis's `start` and `end` in its info with it. Only the pelvis position track is new (its key times still shared);
 * every other track is the source's own object, so fitting a clip to a body
 * copies no rotation keys. Returns the clip itself when `scale` is 1.
 */
export function scaleRootMotion(clip: AnimationClip, scale: number): AnimationClip {
  if (Math.abs(scale - 1) < 1e-6) return clip;
  const tracks = clip.tracks.map((track) => {
    const parsed = PropertyBinding.parseTrackName(track.name);
    if (parsed.propertyName !== 'position' || boneKey(parsed.nodeName) !== PELVIS) return track;
    return copyTrack(
      track,
      track.name,
      track.values.map((v) => v * scale),
    );
  });
  const copy = new AnimationClip(clip.name, clip.duration, tracks, clip.blendMode);
  const data = { ...userDataOf(clip) };
  if (typeof data['speed'] === 'number') data['speed'] *= scale;
  for (const key of ['start', 'end'] as const) {
    const pose = readRootPose(data[key]);
    if (pose) data[key] = { position: pose.position.map((v) => v * scale), yaw: pose.yaw };
  }
  copy.userData = data;
  return copy;
}

/** The clips of one skeleton, loaded from a `rocketbox-anims-*.glb`. */
export class ClipSet {
  /** `female` or `male`, as the build wrote it (null for a file from elsewhere). */
  readonly skeleton: ClipSkeleton | null;
  /** Rest pelvis height of the rig the clips were transferred onto, in metres. */
  readonly restPelvisHeight: number;
  /** That rig's rest measures (see `restMeasures`); null when the file has no such bones. */
  readonly rest: RestMeasures | null;
  /** The clips by name (`idle`, `walk`, `sit_down_chair`, …). */
  readonly clips: ReadonlyMap<string, AnimationClip>;
  private readonly fitted = new Map<string, AnimationClip>();

  constructor(
    clips: readonly AnimationClip[],
    restPelvisHeight: number,
    rest: RestMeasures | null,
    skeleton: ClipSkeleton | null = null,
  ) {
    this.clips = new Map(clips.map((c) => [c.name, c]));
    this.restPelvisHeight = restPelvisHeight;
    this.rest = rest;
    this.skeleton = skeleton;
  }

  /** Clip names in file order. */
  get names(): string[] {
    return [...this.clips.keys()];
  }

  /** A clip as stored, or undefined. */
  get(name: string): AnimationClip | undefined {
    return this.clips.get(name);
  }

  /** The info stored with a clip, or null. */
  info(name: string): ClipInfo | null {
    const clip = this.clips.get(name);
    return clip ? clipInfo(clip) : null;
  }

  /**
   * How much the pelvis track must be scaled for this avatar: its hip height
   * (pelvis above the toes) over the clips' rig's, so the feet meet the
   * ground as they did on the rig. 1 when either is unknown.
   */
  scaleFor(avatar: AvatarTarget): number {
    const hips = restMeasures(avatar)?.hipHeight;
    const own = this.rest?.hipHeight;
    if (!hips || !own) return 1;
    const scale = hips / own;
    // the same skeleton within half a percent plays as stored
    return Math.abs(scale - 1) < 0.005 ? 1 : scale;
  }

  /**
   * The clip fitted to an avatar: the pelvis translation scaled to its body
   * (see `scaleFor`), so a child's hips are not lifted to an adult's height.
   * Cached per clip and scale, so `AvatarAnimator`'s own cache keeps working.
   */
  clipFor(name: string, avatar: AvatarTarget): AnimationClip | undefined {
    const clip = this.clips.get(name);
    if (!clip) return undefined;
    const scale = this.scaleFor(avatar);
    if (scale === 1) return clip;
    const key = `${name}@${scale.toFixed(4)}`;
    let fitted = this.fitted.get(key);
    if (!fitted) this.fitted.set(key, (fitted = scaleRootMotion(clip, scale)));
    return fitted;
  }
}

/** The part of a loaded GLTF that `clipSetFromGltf` reads. */
export interface ClipSetSource {
  scene: Object3D;
  animations: readonly AnimationClip[];
  /** GLTFLoader's parser: its JSON holds each clip's extras, which three before r180 leaves there. */
  parser?: { json?: { animations?: readonly { name?: string; extras?: unknown }[] } };
}

/**
 * Three before r180 does not copy an animation's glTF extras to the clip:
 * they are taken from the file's JSON for every clip that has no info yet.
 * A clip is matched by the name GLTFLoader gave it (the animation's own, or
 * `animation_<index>`): the one at the clip's own place when its name
 * agrees, else the first of that name, so a list the caller filtered or
 * reordered never gets another clip's info.
 */
function restoreClipExtras(gltf: ClipSetSource): void {
  const stored = gltf.parser?.json?.animations;
  if (!stored) return;
  const nameAt = (index: number) => stored[index]?.name ?? `animation_${index}`;
  gltf.animations.forEach((clip, place) => {
    const index = nameAt(place) === clip.name ? place : stored.findIndex((_, i) => nameAt(i) === clip.name);
    const extras = stored[index]?.extras;
    if (!extras || typeof extras !== 'object' || clipInfo(clip)) return;
    clip.userData = { ...extras, ...userDataOf(clip) };
  });
}

/**
 * A ClipSet from a loaded GLTF (`rocketbox-anims-*.glb`). Pass the whole
 * object GLTFLoader gives: on three before r180 the clips' info is read from
 * its `parser.json`.
 */
export function clipSetFromGltf(gltf: ClipSetSource | GLTF): ClipSet {
  restoreClipExtras(gltf as ClipSetSource);
  const extras = (gltf.scene.userData as { rocketbox?: { restPelvisHeight?: unknown; skeleton?: unknown } }).rocketbox;
  let height = typeof extras?.restPelvisHeight === 'number' ? extras.restPelvisHeight : null;
  if (height === null) {
    // no extras: the file's own rig tells
    let pelvis: Object3D | undefined;
    gltf.scene.traverse((o) => {
      if (!pelvis && boneKey(o.name) === PELVIS) pelvis = o;
    });
    height = pelvis ? pelvis.position.y : 0;
  }
  const skeleton = extras?.skeleton === 'female' || extras?.skeleton === 'male' ? extras.skeleton : null;
  return new ClipSet(gltf.animations, height, nodeMeasures(gltf.scene), skeleton);
}

/** One shared load, its progress listeners, and how to stop it when no call waits on it any more. */
interface SharedLoad {
  readonly promise: Promise<ClipSet>;
  /** Stops the download; null once the load settled or a call without a signal pinned it. */
  controller: AbortController | null;
  /** Calls with a signal still waiting, while the load can be stopped. */
  waiting: number;
  /** Active progress listeners for callers sharing this download. */
  progress: Set<(event: ProgressEvent) => void>;
  /** True once the load resolved or failed: later calls add no listener. */
  settled: boolean;
}

const clipSets = new WeakMap<GLTFLoader, Map<string, SharedLoad>>();

/**
 * Drop a shared set so the next load uses the loader again. Existing callers
 * keep their set, and a pending load is not cancelled.
 */
export function clearClipSetCache(url: string, options: LoadClipSetOptions = {}): void {
  const loader = options.loader ?? peekDefaultAvatarLoader();
  if (loader) clipSets.get(loader)?.delete(url);
}

/** Loads and shares a clip set per loader and URL. Treat shared clips as read-only. */
export async function loadClipSet(url: string, options: LoadClipSetOptions = {}): Promise<ClipSet> {
  if (!url) throw new Error('rocketbox-threejs: clip set URL must not be empty');
  const loader = resolveLoader(options.loader);
  let cache = clipSets.get(loader);
  if (!cache) clipSets.set(loader, (cache = new Map()));
  const { signal, onProgress } = options;
  if (signal?.aborted) throw signal.reason;

  let load = cache.get(url);
  if (!load) {
    // a first call without a signal can never cancel the load: load as usual
    const controller = signal ? new AbortController() : null;
    const progress = new Set<(event: ProgressEvent) => void>();
    // Only pass a progress callback when the initiating call asked for one,
    // avoiding unnecessary byte counting (and missing ProgressEvent in Node).
    const dispatchProgress = onProgress
      ? (event: ProgressEvent) => {
          for (const listener of [...progress]) listener(event);
        }
      : undefined;
    const entry: SharedLoad = {
      promise: parseClipSet(url, loader, controller?.signal, dispatchProgress),
      controller,
      waiting: 0,
      progress,
      settled: false,
    };
    entry.promise.then(
      () => {
        entry.settled = true;
        entry.controller = null;
        entry.progress.clear();
      },
      () => {
        entry.settled = true;
        entry.controller = null;
        entry.progress.clear();
        if (cache.get(url) === entry) cache.delete(url);
      },
    );
    cache.set(url, (load = entry));
  }
  const shared = load;
  // Wrap each callback so two calls passing the same function each get events
  // and aborting one only removes its own subscription.
  const listener = onProgress && !shared.settled ? (event: ProgressEvent) => onProgress(event) : undefined;
  if (listener) shared.progress.add(listener);
  if (!signal || !shared.controller) {
    if (!signal) shared.controller = null;
    if (!signal) return shared.promise;
    return untilAborted(shared.promise, signal, () => {
      if (listener) shared.progress.delete(listener);
    });
  }
  shared.waiting += 1;
  return untilAborted(shared.promise, signal, () => {
    if (listener) shared.progress.delete(listener);
    shared.waiting -= 1;
    if (shared.waiting > 0 || !shared.controller) return;
    // nobody wants it any more: stop the download and let the next call start afresh
    if (cache.get(url) === shared) cache.delete(url);
    shared.controller.abort();
  });
}

async function parseClipSet(
  url: string,
  loader: GLTFLoader,
  signal: AbortSignal | undefined,
  onProgress?: (event: ProgressEvent) => void,
): Promise<ClipSet> {
  const gltf: GLTF = await loadGltf(url, loader, signal, onProgress);
  if (!gltf.animations?.length) {
    throw new Error(
      `rocketbox-threejs: ${url} contains no clips, so it is not a clip set. Check the path: it may be an avatar file.`,
    );
  }
  return clipSetFromGltf(gltf);
}
