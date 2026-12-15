// The three.js side of the viewer, without React: one renderer for the
// component's life, one avatar at a time. It mirrors the main demo's
// demo/viewer.js: studio lights with four presets, orbit controls with
// auto-rotate, the clips played with AvatarAnimator, the face shapes and the
// fake lip sync. React calls its methods and gets plain data back.

import {
  type Avatar,
  AvatarAnimator,
  type ClipSet,
  type ClipSkeleton,
  avatarFromGltf,
  avatarUrl,
  clipSetUrl,
  clipSkeletonFor,
  defaultAvatarLoader,
  loadClipSet,
} from 'rocketbox-threejs';
import {
  Box3,
  CircleGeometry,
  Color,
  DirectionalLight,
  HemisphereLight,
  type Material,
  Mesh,
  MeshStandardMaterial,
  NeutralToneMapping,
  PCFShadowMap,
  PerspectiveCamera,
  PMREMGenerator,
  Scene,
  type Texture,
  Timer,
  WebGLRenderer,
} from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { AVATAR_BASE, type AvatarRow, type Lod, TALK_SEQUENCE, type View } from './avatars';

export const LIGHTING = {
  studio: { label: 'Studio', bg: 0x23272c, ground: 0x363b42, key: [0xfff1e0, 2.2], rim: [0xc8dcff, 1.4], hemi: [0xdde6ff, 0x3a3229, 0.4], env: 0.55 },
  warm: { label: 'Warm', bg: 0x2b2420, ground: 0x41372f, key: [0xffd2a1, 2.4], rim: [0xffb27a, 0.9], hemi: [0xffe6cc, 0x3a2a1c, 0.45], env: 0.5 },
  cool: { label: 'Cool', bg: 0x1d242d, ground: 0x2f3946, key: [0xe4efff, 2.1], rim: [0x8fc0ff, 1.8], hemi: [0xcfe0ff, 0x1f2a36, 0.45], env: 0.6 },
  dusk: { label: 'Dusk', bg: 0x17151f, ground: 0x28243a, key: [0xffb08a, 1.5], rim: [0x7f8cff, 2.2], hemi: [0x8f8fd0, 0x1a1420, 0.3], env: 0.3 },
} as const;
export type LightingName = keyof typeof LIGHTING;
export const isLighting = (v: string | null): v is LightingName => v !== null && Object.hasOwn(LIGHTING, v);

/** What plays, and how: the Animation card's state. */
export interface AnimState {
  clip: string;
  category: string;
  loop: boolean;
  inPlace: boolean;
  paused: boolean;
  /** Crossfade, in seconds. */
  fade: number;
}

export interface ClipEntry {
  name: string;
  category: string;
  loop: boolean;
  /** Walking speed of the stored clip, in m/s. */
  speed: number | null;
  rootMotion: string | null;
}

/** The clip set an avatar plays and why (the demo's animation note). */
export interface ClipsInfo {
  clips: ClipEntry[];
  skeleton: ClipSkeleton;
  /** True when the set was made on this avatar's own skeleton. */
  own: boolean;
  /** The pelvis track scale clipFor applies to this body. */
  scale: number;
}

export interface LoadStats {
  file: string;
  bytes: number;
  gzipBytes: number | null;
  textureCount: number;
  textureWidth: number | null;
  textureType: string | null;
  textureBytes: number;
  geometryBytes: number;
  triangles: number;
  bones: number;
  morphTargets: number;
  ms: number;
}

export interface Loaded {
  id: string;
  lod: Lod;
  morphNames: string[];
  clips: ClipsInfo | null;
  /** The animation state after the load: the clip falls back to idle when the set lacks it. */
  anim: AnimState;
  stats: LoadStats;
}

export interface LoadOptions {
  anim: AnimState;
  view: View;
  /** Keep the camera where it is (a level change on the same avatar). */
  keepCamera: boolean;
  /** Freeze the clip at this time, in seconds (screenshots). */
  animTime: number | null;
}

// The two clip sets are animation data only (no GPU memory): loaded once,
// shared by every avatar of that skeleton.
const clipSets = new Map<ClipSkeleton, Promise<ClipSet>>();
function clipSet(skeleton: ClipSkeleton): Promise<ClipSet> {
  let set = clipSets.get(skeleton);
  if (!set) {
    set = loadClipSet(clipSetUrl(skeleton, `${AVATAR_BASE}animations/`));
    set.catch(() => clipSets.delete(skeleton)); // try again next time
    clipSets.set(skeleton, set);
  }
  return set;
}

interface Shown {
  row: AvatarRow;
  lod: Lod;
  avatar: Avatar;
  animator: AvatarAnimator | null;
  set: ClipSet | null;
  morphNames: string[];
}

const TALK_STEP = 0.11; // seconds per viseme

export class ViewerEngine {
  private readonly renderer: WebGLRenderer;
  private readonly scene = new Scene();
  private readonly camera = new PerspectiveCamera(30, 1, 0.05, 50);
  private readonly controls: OrbitControls;
  private readonly key = new DirectionalLight();
  private readonly rim = new DirectionalLight();
  private readonly hemi = new HemisphereLight();
  private readonly ground: Mesh<CircleGeometry, MeshStandardMaterial>;
  private readonly background = new Color();
  private readonly environment: Texture;
  private readonly observer: ResizeObserver;
  private readonly timer = new Timer();
  private shown: Shown | null = null;
  private token = 0;
  private weights = new Map<string, number>();
  private talking = false;
  private talkStart = 0;
  private lastAnim: AnimState | null = null;

  constructor(
    private readonly canvas: HTMLCanvasElement,
    private readonly onProgress: (fraction: number | null) => void,
    shot = false,
  ) {
    const renderer = new WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: shot });
    this.renderer = renderer;
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    renderer.toneMapping = NeutralToneMapping;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = PCFShadowMap;

    const scene = this.scene;
    scene.background = this.background;
    const pmrem = new PMREMGenerator(renderer);
    const room = new RoomEnvironment();
    this.environment = pmrem.fromScene(room, 0.04).texture;
    scene.environment = this.environment;
    room.dispose();
    pmrem.dispose();

    // A warm key that casts the shadow, a cool rim, a soft fill.
    const key = this.key;
    key.position.set(1.5, 3, 2.5);
    key.castShadow = true;
    key.shadow.mapSize.set(1024, 1024);
    key.shadow.camera.left = key.shadow.camera.bottom = -1.5;
    key.shadow.camera.right = key.shadow.camera.top = 1.5;
    key.shadow.bias = -0.0005;
    key.shadow.normalBias = 0.02;
    this.rim.position.set(-2, 2.5, -2.5);
    scene.add(key, this.rim, this.hemi);

    this.ground = new Mesh(new CircleGeometry(1.6, 64), new MeshStandardMaterial({ roughness: 0.9 }));
    this.ground.rotation.x = -Math.PI / 2;
    this.ground.receiveShadow = true;
    scene.add(this.ground);
    this.setLighting('studio');

    this.camera.position.set(0.9, 1.3, 3.9);
    const controls = new OrbitControls(this.camera, canvas);
    this.controls = controls;
    controls.enableDamping = true;
    controls.minDistance = 0.4;
    controls.maxDistance = 8;
    controls.autoRotateSpeed = 1.2;
    controls.target.set(0, 0.95, 0);

    this.observer = new ResizeObserver(() => this.resize());
    this.observer.observe(canvas);
    this.resize();

    this.timer.connect(document); // no jump in time after the tab was hidden
    renderer.setAnimationLoop((time) => this.tick(time));
  }

  private resize() {
    const w = Math.max(1, this.canvas.clientWidth);
    const h = Math.max(1, this.canvas.clientHeight);
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }

  private tick(time: number) {
    // The display density can change without a resize event.
    const pixelRatio = Math.min(devicePixelRatio, 2);
    if (this.renderer.getPixelRatio() !== pixelRatio) this.renderer.setPixelRatio(pixelRatio);
    this.timer.update(time);
    this.shown?.animator?.update(Math.min(0.1, this.timer.getDelta()));
    if (this.talking) this.talkFrame(this.timer.getElapsed());
    this.controls.update();
    this.renderer.render(this.scene, this.camera);
  }

  // ---------- look ----------

  setLighting(name: LightingName) {
    const p = LIGHTING[name];
    this.background.setHex(p.bg);
    this.ground.material.color.setHex(p.ground);
    this.key.color.setHex(p.key[0]);
    this.key.intensity = p.key[1];
    this.rim.color.setHex(p.rim[0]);
    this.rim.intensity = p.rim[1];
    this.hemi.color.setHex(p.hemi[0]);
    this.hemi.groundColor.setHex(p.hemi[1]);
    this.hemi.intensity = p.hemi[2];
    this.scene.environmentIntensity = p.env;
  }

  setAutoRotate(on: boolean) {
    this.controls.autoRotate = on;
  }

  /** Points the camera at the body, the face, the back or the side (the demo's `?view=`). */
  frame(view: View) {
    const shown = this.shown;
    if (!shown) return;
    const { camera, controls } = this;
    const top = new Box3().setFromObject(shown.avatar.scene).max.y;
    if (view === 'face') {
      controls.target.set(0, top - 0.12, 0);
      camera.position.set(0.12, top - 0.08, 0.72);
    } else if (view === 'back') {
      controls.target.set(0, top - 0.15, 0);
      camera.position.set(-0.35, top + 0.05, -0.85);
    } else if (view === 'side') {
      controls.target.set(0, top * 0.5, 0);
      camera.position.set(4.2, top * 0.62, 0.35);
    } else {
      // The whole body: further back on narrow (portrait) canvases.
      const fit = Math.min(1.4, Math.max(1, 0.62 / Math.max(0.3, camera.aspect)));
      controls.target.set(0, top * 0.53, 0);
      camera.position.set(0.9 * fit, top * 0.72, 3.9 * fit);
    }
    controls.update();
  }

  // ---------- face ----------

  /** The slider values; kept across avatars, applied to each. */
  setWeights(weights: ReadonlyMap<string, number>) {
    this.weights = new Map(weights);
    this.applyWeights();
  }

  private applyWeights() {
    const avatar = this.shown?.avatar;
    if (!avatar) return;
    avatar.resetMorphs();
    for (const [name, w] of this.weights) avatar.setMorph(name, w);
  }

  /** Starts or stops the lip-sync loop; false when the avatar has no visemes. */
  setTalking(on: boolean): boolean {
    const can = this.shown?.morphNames.some((n) => n.startsWith('AA_VI_')) ?? false;
    const next = on && can;
    if (next && !this.talking) this.talkStart = this.timer.getElapsed();
    this.talking = next;
    if (!next) this.applyWeights();
    return next;
  }

  // Fake lip sync: step through visemes, easing each in and out.
  private talkFrame(now: number) {
    const shown = this.shown;
    if (!shown) return;
    const t = (now - this.talkStart) / TALK_STEP;
    const i = Math.floor(t);
    const f = t - i;
    const a = TALK_SEQUENCE[i % TALK_SEQUENCE.length];
    const b = TALK_SEQUENCE[(i + 1) % TALK_SEQUENCE.length];
    const ease = f * f * (3 - 2 * f);
    for (const name of shown.morphNames) {
      if (!name.startsWith('AA_VI_')) continue;
      let w = 0;
      if (name === a) w += 1 - ease;
      if (name === b) w += ease;
      shown.avatar.setMorph(name, name === 'AA_VI_00_Sil' ? 0 : w * 0.85);
    }
  }

  // ---------- animation ----------

  /** Plays `anim.clip` on the avatar shown, crossfading from the clip before. */
  play(anim: AnimState, { fade = anim.fade, restart = false }: { fade?: number; restart?: boolean } = {}) {
    this.lastAnim = anim;
    const shown = this.shown;
    if (!shown?.animator || !shown.set) return;
    const clip = shown.set.clipFor(anim.clip, shown.avatar) ?? shown.set.clipFor('idle', shown.avatar);
    if (!clip) return;
    const action = shown.animator.play(clip, { fade, loop: anim.loop, inPlace: anim.inPlace, restart });
    action.paused = anim.paused;
  }

  setPaused(paused: boolean) {
    const action = this.shown?.animator?.current;
    if (action) action.paused = paused;
  }

  // ---------- loading ----------

  /**
   * Loads an avatar at a level, gives it its clip set and swaps it in. The
   * previous avatar stays on screen until then, and is disposed with its
   * animator. Resolves null when a newer load started meanwhile (this one is
   * freed at once).
   */
  async load(row: AvatarRow, lod: Lod, options: LoadOptions): Promise<Loaded | null> {
    const token = ++this.token;
    const t0 = performance.now();
    const level = row.levels[lod];
    const size = level?.bytes ?? 0;
    this.onProgress(0);
    let avatar: Avatar;
    let json: GltfJson;
    try {
      // loadAvatar in two steps, to read the file's own JSON for the stats.
      const gltf = await defaultAvatarLoader().loadAsync(avatarUrl({ id: row.id, lod, baseUrl: AVATAR_BASE }), (e) => {
        // Divide by the decoded size from the report, not e.total: on a host
        // that gzip-encodes .glb files e.total is the compressed
        // Content-Length while e.loaded counts decoded bytes, so the bar
        // read 100 % early. e.total is only the fallback for no known size.
        if (token === this.token) {
          const total = size > 0 ? size : e.total;
          this.onProgress(total > 0 ? Math.min(1, Math.max(0, e.loaded / total)) : 0);
        }
      });
      json = gltf.parser.json as GltfJson;
      avatar = avatarFromGltf(gltf, { castShadow: true, receiveShadow: true });
    } catch (err) {
      if (token === this.token) this.onProgress(null);
      throw err;
    }
    if (token !== this.token) {
      avatar.dispose(); // a newer load started while this one ran
      return null;
    }

    // The clips: the set made on this skeleton; children and anything else
    // get the set of their gender, with the pelvis track scaled to the body.
    let set: ClipSet | null = null;
    let clips: ClipsInfo | null = null;
    const own = clipSkeletonFor(avatar);
    const skeleton: ClipSkeleton = own ?? (row.gender === 'male' ? 'male' : 'female');
    try {
      set = await clipSet(skeleton);
    } catch (err) {
      console.error('animations:', err);
    }
    if (token !== this.token) {
      avatar.dispose();
      return null;
    }

    const anim = { ...options.anim };
    let animator: AvatarAnimator | null = null;
    if (set) {
      const s = set;
      clips = {
        skeleton,
        own: own !== null,
        scale: s.scaleFor(avatar),
        clips: s.names.map((name) => {
          const info = s.info(name);
          return {
            name,
            category: info?.category ?? 'idle',
            loop: info?.loop ?? true,
            speed: info?.speed ?? null,
            rootMotion: info?.rootMotion ?? null,
          };
        }),
      };
      if (!s.get(anim.clip)) anim.clip = 'idle';
      const info = s.info(anim.clip);
      anim.category = info?.category ?? 'idle';
      anim.loop = info?.loop ?? true;
      animator = new AvatarAnimator(avatar, { fade: anim.fade });
    }

    const previous = this.shown;
    const morphNames = [...avatar.morphs.keys()];
    this.shown = { row, lod, avatar, animator, set, morphNames };
    this.scene.add(avatar.scene);
    if (previous) {
      previous.animator?.dispose();
      previous.avatar.dispose(); // also takes it out of the scene
    }
    if (animator) {
      this.play(anim, { fade: 0 });
      if (options.animTime !== null) {
        animator.mixer.setTime(options.animTime);
        anim.paused = true;
        this.setPaused(true);
      }
      animator.update(0); // pose before the first frame, so the rest pose never shows
    }
    if (!options.keepCamera) this.frame(options.view);
    this.applyWeights();
    if (this.talking) this.setTalking(true);
    this.renderer.compile(this.scene, this.camera);
    this.onProgress(null);

    return { id: row.id, lod, morphNames, clips, anim, stats: stats(row, lod, avatar, json, performance.now() - t0) };
  }

  // ---------- for checks ----------

  memory() {
    return { ...this.renderer.info.memory, programs: this.renderer.info.programs?.length ?? 0 };
  }

  current() {
    return this.shown ? { id: this.shown.row.id, lod: this.shown.lod } : null;
  }

  animation() {
    const action = this.shown?.animator?.current;
    const shown = this.shown;
    if (!action || !shown?.set) return null;
    return {
      clip: this.lastAnim?.clip ?? null,
      time: action.time,
      paused: action.paused,
      loop: this.lastAnim?.loop ?? null,
      inPlace: this.lastAnim?.inPlace ?? null,
      skeleton: shown.set.skeleton,
      scale: shown.set.scaleFor(shown.avatar),
    };
  }

  morph(name: string) {
    return this.shown?.avatar.getMorph(name);
  }

  dispose() {
    this.token++;
    this.renderer.setAnimationLoop(null);
    this.observer.disconnect();
    this.timer.dispose();
    if (this.shown) {
      this.shown.animator?.dispose();
      this.shown.avatar.dispose();
      this.shown = null;
    }
    this.controls.dispose();
    this.ground.geometry.dispose();
    this.ground.material.dispose();
    this.environment.dispose();
    this.renderer.dispose();
  }
}

interface GltfJson {
  images?: { bufferView?: number; mimeType?: string }[];
  bufferViews?: { byteLength: number }[];
}

/** The Stats card: the manifest's numbers, and what only the loaded file tells. */
function stats(row: AvatarRow, lod: Lod, avatar: Avatar, json: GltfJson, ms: number): LoadStats {
  let triangles = 0;
  let textureWidth: number | null = null;
  avatar.scene.traverse((o) => {
    const mesh = o as Mesh;
    if (!mesh.isMesh) return;
    const g = mesh.geometry;
    triangles += (g.index ? g.index.count : g.attributes['position']!.count) / 3;
    const materials: Material[] = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    for (const m of materials) {
      const image = (m as MeshStandardMaterial).map?.image as { width?: number } | undefined;
      if (textureWidth === null && image?.width) textureWidth = image.width;
    }
  });
  const images = json.images ?? [];
  const textureBytes = images.reduce((sum, img) => sum + (json.bufferViews?.[img.bufferView ?? -1]?.byteLength ?? 0), 0);
  const level = row.levels[lod];
  const bytes = level?.bytes ?? 0;
  return {
    file: level?.file ?? `${row.id}.${lod}.glb`,
    bytes,
    gzipBytes: level?.gzipBytes ?? null,
    textureCount: images.length,
    textureWidth,
    textureType: images[0]?.mimeType?.split('/')[1] ?? null,
    textureBytes,
    geometryBytes: Math.max(0, bytes - textureBytes),
    triangles,
    bones: row.bones ?? avatar.skeleton?.bones.length ?? 0,
    morphTargets: level?.morphTargets ?? avatar.morphs.size,
    ms,
  };
}
