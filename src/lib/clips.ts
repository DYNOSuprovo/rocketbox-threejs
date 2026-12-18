import { AnimationClip, Matrix4, type Object3D, PropertyBinding, Quaternion, type SkinnedMesh, Vector3 } from 'three';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { type GLTF, GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { loadGltf, untilAborted } from './avatar.js';
import { avatarScene, type AvatarTarget } from './avatar-target.js';
import { boneKey } from './names.js';
import { joinAssetUrl } from './asset-url.js';
import { copyTrack } from './tracks.js';

/** The two skeletons the Rocketbox clips were made on. */
export type ClipSkeleton = 'female' | 'male';

/** How a clip's pelvis moves: in place, along the ground, or in height too (sitting down). */
export type RootMotion = 'none' | 'xy' | 'xyz';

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
}

export interface LoadClipSetOptions {
  /** Your own GLTFLoader; it needs the meshopt decoder. One with it is made when left out. */
  loader?: GLTFLoader;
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
export function clipSetUrl(skeleton: ClipSkeleton, baseUrl = './animations/'): string {
  return joinAssetUrl(baseUrl, `rocketbox-anims-${skeleton}.glb`);
}

/** A clip's `userData`; three before r180 has none on `AnimationClip`. */
function userDataOf(clip: AnimationClip): Record<string, unknown> {
  return (clip as { userData?: Record<string, unknown> }).userData ?? {};
}

/** The info the build stored on a clip, or null for a clip from elsewhere. */
export function clipInfo(clip: AnimationClip): ClipInfo | null {
  const data = userDataOf(clip) as Partial<ClipInfo>;
  if (typeof data.category !== 'string') return null;
  return {
    category: data.category,
    loop: data.loop !== false,
    rootMotion: data.rootMotion === 'xy' || data.rootMotion === 'xyz' ? data.rootMotion : 'none',
    speed: typeof data.speed === 'number' ? data.speed : null,
    source: typeof data.source === 'string' ? data.source : '',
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
 * size. Only the pelvis position track is new (its key times still shared);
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

let sharedLoader: GLTFLoader | undefined;

/** One shared load, and how to stop it when no call waits on it any more. */
interface SharedLoad {
  readonly promise: Promise<ClipSet>;
  /** Stops the download; null once the load settled or a call without a signal pinned it. */
  controller: AbortController | null;
  /** Calls with a signal still waiting, while the load can be stopped. */
  waiting: number;
}

const clipSets = new WeakMap<GLTFLoader, Map<string, SharedLoad>>();

/**
 * Drop a shared set so the next load uses the loader again. Existing callers
 * keep their set, and a pending load is not cancelled.
 */
export function clearClipSetCache(url: string, options: LoadClipSetOptions = {}): void {
  const loader = options.loader ?? sharedLoader;
  if (loader) clipSets.get(loader)?.delete(url);
}

/** Loads and shares a clip set per loader and URL. Treat shared clips as read-only. */
export async function loadClipSet(url: string, options: LoadClipSetOptions = {}): Promise<ClipSet> {
  if (!url) throw new Error('rocketbox-threejs: clip set URL must not be empty');
  const loader = options.loader ?? (sharedLoader ??= new GLTFLoader().setMeshoptDecoder(MeshoptDecoder));
  let cache = clipSets.get(loader);
  if (!cache) clipSets.set(loader, (cache = new Map()));
  const { signal } = options;
  if (signal?.aborted) throw signal.reason;

  let load = cache.get(url);
  if (!load) {
    // a first call without a signal can never cancel the load: load as usual
    const controller = signal ? new AbortController() : null;
    const entry: SharedLoad = { promise: parseClipSet(url, loader, controller?.signal), controller, waiting: 0 };
    entry.promise.then(
      () => (entry.controller = null),
      () => {
        entry.controller = null;
        if (cache.get(url) === entry) cache.delete(url);
      },
    );
    cache.set(url, (load = entry));
  }
  const shared = load;
  if (!signal || !shared.controller) {
    if (!signal) shared.controller = null;
    return signal ? untilAborted(shared.promise, signal, () => {}) : shared.promise;
  }
  shared.waiting += 1;
  return untilAborted(shared.promise, signal, () => {
    shared.waiting -= 1;
    if (shared.waiting > 0 || !shared.controller) return;
    // nobody wants it any more: stop the download and let the next call start afresh
    if (cache.get(url) === shared) cache.delete(url);
    shared.controller.abort();
  });
}

async function parseClipSet(url: string, loader: GLTFLoader, signal: AbortSignal | undefined): Promise<ClipSet> {
  const gltf: GLTF = await loadGltf(url, loader, signal);
  if (!gltf.animations?.length) {
    throw new Error(
      `rocketbox-threejs: ${url} contains no clips, so it is not a clip set. Check the path: it may be an avatar file.`,
    );
  }
  return clipSetFromGltf(gltf);
}
