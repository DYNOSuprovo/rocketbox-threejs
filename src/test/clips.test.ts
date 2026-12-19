import {
  AnimationClip,
  Bone,
  BufferGeometry,
  Group,
  Matrix4,
  type Object3D,
  Quaternion,
  QuaternionKeyframeTrack,
  REVISION,
  Skeleton,
  SkinnedMesh,
  Vector3,
  VectorKeyframeTrack,
} from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { describe, expect, it, vi } from 'vitest';
import {
  AvatarAnimator,
  CLIP_RIG_LEG_LENGTHS,
  ClipSet,
  clearClipSetCache,
  clipInfo,
  clipSetFromGltf,
  clipSetUrl,
  clipSkeletonFor,
  defaultAvatarLoader,
  loadClipSet,
  restMeasures,
  scaleRootMotion,
} from '../lib/index.js';
import { CLIP_RIGS } from './clip-rigs.js';
import { buildFixtureGlb } from './fixture.js';

// The Biped pelvis rest orientation the converted rigs have (glTF, Y up).
const PELVIS_Q = new Quaternion(0.5, 0.5, 0.5, 0.5);

/**
 * A leg as the converter writes it, scaled by `size`: Bip01 (identity) →
 * Pelvis at `hip` → Thigh → Calf → Foot → Toe0, all of it times `k`. Node
 * names as GLTFLoader gives them (underscores).
 */
function leg(hip: number, size = 1, k = 1): { root: Group; bones: Bone[] } {
  const root = new Group();
  root.name = 'Bip01';
  const make = (name: string, parent: Object3D, world: Vector3): Bone => {
    const bone = new Bone();
    bone.name = name;
    parent.add(bone);
    root.updateWorldMatrix(true, true);
    bone.position.copy(parent.worldToLocal(world.clone().multiplyScalar(k)));
    if (name === 'Bip01_Pelvis') bone.quaternion.copy(PELVIS_Q);
    bone.updateMatrixWorld(true);
    return bone;
  };
  const pelvis = make('Bip01_Pelvis', root, new Vector3(0, hip, 0));
  const thigh = make('Bip01_L_Thigh', pelvis, new Vector3(0.1 * size, hip - 0.05 * size, 0));
  const calf = make('Bip01_L_Calf', thigh, new Vector3(0.1 * size, hip / 2, 0.01));
  const foot = make('Bip01_L_Foot', calf, new Vector3(0.1 * size, 0.08 * size, 0));
  const toe = make('Bip01_L_Toe0', foot, new Vector3(0.1 * size, 0.005, 0.12 * size));
  return { root, bones: [pelvis, thigh, calf, foot, toe] };
}

/** Skins the leg; `meshSpace` is folded into every inverse bind matrix, as quantization does. */
function skin(root: Group, bones: Bone[], meshSpace = new Matrix4()): SkinnedMesh {
  root.updateWorldMatrix(true, true);
  const inverses = bones.map((b) => new Matrix4().copy(b.matrixWorld).invert().multiply(meshSpace));
  const mesh = new SkinnedMesh(new BufferGeometry());
  root.add(mesh);
  mesh.bind(new Skeleton(bones, inverses), new Matrix4());
  return mesh;
}

function walk(): AnimationClip {
  const clip = new AnimationClip('walk', 1, [
    new VectorKeyframeTrack('Bip01_Pelvis.position', [0, 1], [0, 0.9, 0, 0, 0.88, 1.2]),
    new QuaternionKeyframeTrack('Bip01_L_Thigh.quaternion', [0, 1], [0, 0, 0, 1, 0, 0, 0, 1]),
  ]);
  clip.userData = { category: 'walk', loop: true, rootMotion: 'xy', speed: 1.2, source: 'f_walk_neutral_01' };
  return clip;
}

describe('clip info', () => {
  it('names the clip files', () => {
    expect(clipSetUrl('female')).toBe('./animations/rocketbox-anims-female.glb');
    expect(clipSetUrl('male', 'https://cdn.example/anims')).toBe('https://cdn.example/anims/rocketbox-anims-male.glb');
  });

  it.each([
    ['/animations?v=2', '/animations/rocketbox-anims-female.glb?v=2'],
    ['./animations/#pose', './animations/rocketbox-anims-female.glb#pose'],
    ['/animations/?v=2#pose', '/animations/rocketbox-anims-female.glb?v=2#pose'],
  ])('joins the clip file before the query or fragment in %s', (baseUrl, expected) => {
    expect(clipSetUrl('female', baseUrl)).toBe(expected);
  });

  it('uses a relative path for an explicitly empty clip base', () => {
    expect(clipSetUrl('male', '')).toBe('rocketbox-anims-male.glb');
  });

  it('accepts an options object with baseUrl', () => {
    expect(clipSetUrl('female', { baseUrl: '/anims/' })).toBe('/anims/rocketbox-anims-female.glb');
    expect(clipSetUrl('male', { baseUrl: '' })).toBe('rocketbox-anims-male.glb');
    expect(clipSetUrl('female', {})).toBe('./animations/rocketbox-anims-female.glb');
    expect(clipSetUrl('female', { baseUrl: undefined } as unknown as { baseUrl?: string })).toBe(
      './animations/rocketbox-anims-female.glb',
    );
  });

  it('reads the stored info and refuses clips from elsewhere', () => {
    expect(clipInfo(walk())).toEqual({
      category: 'walk',
      loop: true,
      rootMotion: 'xy',
      speed: 1.2,
      source: 'f_walk_neutral_01',
    });
    expect(clipInfo(new AnimationClip('x', 1, []))).toBeNull();
  });
});

describe('scaleRootMotion', () => {
  it('scales the pelvis translation and the speed, nothing else', () => {
    const clip = walk();
    const half = scaleRootMotion(clip, 0.5);
    expect(half).not.toBe(clip);
    expect([...(half.tracks[0]?.values ?? [])].map((v) => Math.round(v * 1e6) / 1e6)).toEqual([
      0, 0.45, 0, 0, 0.44, 0.6,
    ]);
    expect([...(half.tracks[1]?.values ?? [])]).toEqual([...(clip.tracks[1]?.values ?? [])]);
    expect(half.userData['speed']).toBeCloseTo(0.6);
    expect(clip.tracks[0]?.values[1]).toBeCloseTo(0.9); // the source is untouched
    expect(scaleRootMotion(clip, 1)).toBe(clip);
  });

  it('copies only the pelvis values: every other track and all key times are shared', () => {
    const clip = walk();
    clip.tracks.push(new VectorKeyframeTrack('Bip01_L_Thigh.position', [0, 1], [0, 0.1, 0, 0, 0.1, 0]));
    const half = scaleRootMotion(clip, 0.5);
    expect(half.tracks).toHaveLength(3);
    expect(half.tracks[1]).toBe(clip.tracks[1]); // rotation: the same track object
    expect(half.tracks[2]).toBe(clip.tracks[2]); // another bone's position: left alone
    expect(half.tracks[0]).not.toBe(clip.tracks[0]);
    expect(half.tracks[0]?.times).toBe(clip.tracks[0]?.times);
    expect(half.tracks[0]?.values).not.toBe(clip.tracks[0]?.values);
    expect(half.tracks[0]).toBeInstanceOf(VectorKeyframeTrack);
    expect(half.tracks[0]?.getInterpolation()).toBe(clip.tracks[0]?.getInterpolation());
    expect(half.duration).toBe(clip.duration);
    expect(half.name).toBe('walk');
    expect(half.userData['loop']).toBe(true);
  });
});

describe('rest measures', () => {
  it('reads hip height and leg length from the skin, whatever mesh space is folded in', () => {
    const { root, bones } = leg(0.92);
    const plain = restMeasures(skin(root, bones));
    const quantized = leg(0.92);
    const meshSpace = new Matrix4().makeScale(0.004, 0.004, 0.004).setPosition(-0.3, 0.8, 0.1);
    const folded = restMeasures(skin(quantized.root, quantized.bones, meshSpace));
    expect(plain?.hipHeight).toBeCloseTo(0.915, 4); // pelvis 0.92 above a toe at 0.005
    expect(folded?.hipHeight).toBeCloseTo(plain?.hipHeight ?? 0, 6);
    expect(folded?.legLength).toBeCloseTo(plain?.legLength ?? 0, 6);
  });

  it('does not change while the avatar is animated', () => {
    const { root, bones } = leg(0.92);
    skin(root, bones);
    const before = restMeasures(root);
    bones[0]?.position.set(0.3, 0.5, 1);
    bones[1]?.quaternion.setFromAxisAngle(new Vector3(1, 0, 0), 1);
    expect(restMeasures(root)?.hipHeight).toBeCloseTo(before?.hipHeight ?? 0, 6);
  });

  it('is null without the leg bones', () => {
    expect(restMeasures(new Group())).toBeNull();
  });
});

describe('ClipSet', () => {
  /** A clip file as GLTFLoader returns it: the rig's nodes and the clips. */
  function gltf() {
    const { root } = leg(0.92);
    const scene = new Group();
    scene.add(root);
    scene.userData = { rocketbox: { skeleton: 'female', restPelvisHeight: 0.92 } };
    return { scene, animations: [walk(), new AnimationClip('idle', 2, [])] };
  }

  it('loads the clips with the rig measures', () => {
    const set = clipSetFromGltf(gltf());
    expect(set.skeleton).toBe('female');
    expect(set.names).toEqual(['walk', 'idle']);
    expect(set.restPelvisHeight).toBe(0.92);
    expect(set.rest?.hipHeight).toBeCloseTo(0.915, 4);
    expect(set.info('walk')?.rootMotion).toBe('xy');
  });

  it('plays as stored on the same body and scales the pelvis for a smaller one', () => {
    const set = clipSetFromGltf(gltf());
    const adult = leg(0.92);
    skin(adult.root, adult.bones);
    expect(set.clipFor('walk', adult.root)).toBe(set.get('walk'));

    const child = leg(0.7, 0.76);
    skin(child.root, child.bones);
    const scale = set.scaleFor(child.root);
    expect(scale).toBeCloseTo((0.7 - 0.005) / 0.915, 4);
    const fitted = set.clipFor('walk', child.root);
    expect(fitted).not.toBe(set.get('walk'));
    expect(set.clipFor('walk', child.root)).toBe(fitted); // cached, so AvatarAnimator's cache holds
    expect(fitted?.tracks[0]?.values[1]).toBeCloseTo(0.9 * scale, 6);
    expect(set.clipFor('nope', child.root)).toBeUndefined();
  });

  it.each([undefined, new Group()])('treats a three.js object with a scene property as itself (%s)', (scene) => {
    const { root, bones } = leg(0.7, 0.76);
    skin(root, bones);
    const expected = restMeasures(root);
    const object = Object.assign(root, { scene });
    expect(restMeasures(object)).toEqual(expected);
    const animator = new AvatarAnimator(object);
    try {
      expect(animator.mixer.getRoot()).toBe(root);
    } finally {
      animator.dispose();
    }
  });

  it('accepts a scene handle from outside this package copy', () => {
    const { root, bones } = leg(0.7, 0.76);
    skin(root, bones);
    const otherCopy = { scene: root };
    const set = clipSetFromGltf(gltf());

    expect(restMeasures(otherCopy)).toEqual(restMeasures(root));
    expect(clipSkeletonFor(otherCopy)).toBe(clipSkeletonFor(root));
    expect(set.scaleFor(otherCopy)).toBe(set.scaleFor(root));
    const clip = set.clipFor('walk', otherCopy);
    expect(clip).toBe(set.clipFor('walk', root));
    expect(clip).toBeDefined();
    if (!clip) throw new Error('fixture is missing its walk clip');
    const animator = new AvatarAnimator(otherCopy);
    try {
      expect(animator.play(clip).isRunning()).toBe(true);
    } finally {
      animator.dispose();
    }
  });

  it('can be built by hand', () => {
    const set = new ClipSet([walk()], 0.9, null);
    expect(set.scaleFor(new Group())).toBe(1);
    expect(set.skeleton).toBeNull();
  });
});

describe('clipSkeletonFor', () => {
  it('matches a rig by leg length, and gives up on other bodies', () => {
    const probe = leg(0.92);
    skin(probe.root, probe.bones);
    const k = 0.8344 / (restMeasures(probe.root)?.legLength ?? 1);
    const female = leg(0.92, 1, k);
    skin(female.root, female.bones);
    expect(clipSkeletonFor(female.root)).toBe('female');
    const male = leg(0.92, 1, (0.8023 / 0.8344) * k);
    skin(male.root, male.bones);
    expect(clipSkeletonFor(male.root)).toBe('male');
    const child = leg(0.7, 0.76);
    skin(child.root, child.bones);
    expect(clipSkeletonFor(child.root)).toBeNull();
    expect(clipSkeletonFor(new Group())).toBeNull();
  });
});

describe('CLIP_RIG_LEG_LENGTHS', () => {
  it('equals the leg lengths the animation build measured', () => {
    expect(CLIP_RIG_LEG_LENGTHS).toEqual({ female: CLIP_RIGS.female.legLength, male: CLIP_RIGS.male.legLength });
  });

  // The committed copy against the build's own index.json, when out/ is there
  // (a local checkout after `node pipeline/build-anims.mjs`; not in CI).
  it('matches out/animations/index.json when it is there', async (context) => {
    const url = new URL('../../out/animations/index.json', import.meta.url).href;
    let index: { skeletons: Record<string, { rig: string; restPelvisHeight: number; legLength: number }> };
    try {
      index = ((await import(/* @vite-ignore */ url, { with: { type: 'json' } })) as { default: typeof index }).default;
    } catch {
      context.skip();
      return;
    }
    for (const skeleton of ['female', 'male'] as const) {
      const built = index.skeletons[skeleton];
      expect({ rig: built?.rig, restPelvisHeight: built?.restPelvisHeight, legLength: built?.legLength }).toEqual(
        CLIP_RIGS[skeleton],
      );
    }
  });
});

describe('clipFor with AvatarAnimator', () => {
  /** A walk on the rig: travel and a dip on the pelvis, a thigh swing, and a thigh position the animator must drop. */
  function walkSet(): ClipSet {
    const { root } = leg(0.92);
    const scene = new Group();
    scene.add(root);
    scene.userData = { rocketbox: { skeleton: 'female', restPelvisHeight: 0.92 } };
    const swing = new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), 0.6);
    const clip = new AnimationClip('walk', 1, [
      new VectorKeyframeTrack('Bip01_Pelvis.position', [0, 1], [0, 0.92, 0, 0.02, 0.9, 1.2]),
      new QuaternionKeyframeTrack('Bip01_L_Thigh.quaternion', [0, 1], [0, 0, 0, 1, ...swing.toArray()]),
      new VectorKeyframeTrack('Bip01_L_Thigh.position', [0, 1], [5, 5, 5, 5, 5, 5]),
    ]);
    clip.userData = { category: 'walk', loop: true, rootMotion: 'xy', speed: 1.2, source: 'f_walk_neutral_01' };
    const idle = new AnimationClip('idle', 2, [
      new VectorKeyframeTrack('Bip01_Pelvis.position', [0, 2], [0, 0.92, 0, 0, 0.92, 0]),
    ]);
    idle.userData = { category: 'idle', loop: true, rootMotion: 'none', speed: null, source: 'f_idle_neutral_01' };
    return clipSetFromGltf({ scene, animations: [clip, idle] });
  }

  function child() {
    const body = leg(0.7, 0.76);
    skin(body.root, body.bones);
    const [pelvis, thigh] = body.bones;
    if (!pelvis || !thigh) throw new Error('no leg');
    return { root: body.root, pelvis, thigh, thighRest: thigh.position.clone() };
  }

  it('plays the scaled clip in place: the pelvis keeps its spot and rides at the child height', () => {
    const set = walkSet();
    const body = child();
    const scale = set.scaleFor(body.root);
    expect(scale).toBeLessThan(0.8);
    const walk = set.clipFor('walk', body.root);
    if (!walk) throw new Error('no walk');
    const animator = new AvatarAnimator(body.root, { inPlace: true });
    animator.play(walk, { fade: 0 });
    animator.update(0.5);
    // horizontal travel held at the first key, the height scaled and interpolated
    expect(body.pelvis.position.x).toBeCloseTo(0, 6);
    expect(body.pelvis.position.z).toBeCloseTo(0, 6);
    expect(body.pelvis.position.y).toBeCloseTo(0.91 * scale, 6);
    // the pelvis is the only position track that plays: the thigh keeps the child's own length
    expect(body.thigh.position.toArray()).toEqual(body.thighRest.toArray());
    // rotations play unscaled
    expect(2 * Math.acos(Math.min(1, body.thigh.quaternion.w))).toBeCloseTo(0.3, 5);
    // the shared clip is not touched by the in-place binding
    expect(walk.tracks[0]?.values[5]).toBeCloseTo(1.2 * scale, 6);
    expect(clipInfo(walk)?.speed).toBeCloseTo(1.2 * scale, 6);
    animator.dispose();
  });

  it('plays the travel, scaled, without in place', () => {
    const set = walkSet();
    const body = child();
    const scale = set.scaleFor(body.root);
    const animator = new AvatarAnimator(body.root);
    animator.play(set.clipFor('walk', body.root) as AnimationClip, { fade: 0 });
    animator.update(0.5);
    expect(body.pelvis.position.z).toBeCloseTo(0.6 * scale, 6);
    expect(body.pelvis.position.x).toBeCloseTo(0.01 * scale, 6);
    animator.dispose();
  });

  it('crossfades between fitted clips, binds each once and frees them on dispose', () => {
    const set = walkSet();
    const body = child();
    const idle = set.clipFor('idle', body.root) as AnimationClip;
    const walk = set.clipFor('walk', body.root) as AnimationClip;
    expect(set.clipFor('walk', body.root)).toBe(walk);
    const animator = new AvatarAnimator(body.root, { fade: 0.4, inPlace: true });
    const idling = animator.play(idle, { fade: 0 });
    animator.update(0.2);
    const walking = animator.play(walk);
    animator.update(0.2);
    const sum = idling.getEffectiveWeight() + walking.getEffectiveWeight();
    expect(walking.getEffectiveWeight()).toBeCloseTo(0.5, 5);
    expect(sum).toBeCloseTo(1, 5);
    animator.update(0.3);
    expect(walking.getEffectiveWeight()).toBe(1);
    expect(idling.isRunning()).toBe(false); // faded out and stopped
    // playing the same fitted clip again reuses its action
    expect(animator.play(set.clipFor('walk', body.root) as AnimationClip)).toBe(walking);
    // the in-place binding shares the fitted clip's rotation keys
    expect(walking.getClip().tracks.find((t) => t.name.endsWith('.quaternion'))?.values).toBe(walk.tracks[1]?.values);
    animator.dispose();
    expect(animator.mixer.existingAction(walking.getClip())).toBeNull();
  });
});

describe('clip info on three before r180 (no AnimationClip.userData)', () => {
  /** A clip as three r160 to r179 makes it: no `userData` at all. */
  const bare = (clip: AnimationClip): AnimationClip => {
    delete (clip as { userData?: unknown }).userData;
    return clip;
  };

  it('runs on the three the run asked for', () => {
    const env = (globalThis as { process?: { env: Record<string, string | undefined> } }).process?.env ?? {};
    if (env['THREE'] === 'min') expect(REVISION).toBe('160');
    else expect(Number(REVISION)).toBeGreaterThanOrEqual(180);
  });

  it('reads the info a loaded file carries, on every supported three', async () => {
    const gltf = await new GLTFLoader().parseAsync(buildFixtureGlb({ clipExtras: true }), '');
    const set = clipSetFromGltf(gltf);
    expect(set.names).toEqual(['walk', 'wave']);
    expect(set.info('walk')).toEqual({
      category: 'walk',
      loop: true,
      rootMotion: 'xy',
      speed: 1.25,
      source: 'f_walk_neutral_01',
    });
    expect(set.info('wave')).toMatchObject({ category: 'actions', loop: false, speed: null });
    const wave = set.get('wave');
    expect(wave && clipInfo(wave)?.loop).toBe(false);
  });

  it('takes the info from the glTF JSON when the clips carry none', () => {
    const clips = [bare(walk()), bare(walk())];
    if (clips[1]) clips[1].name = 'idle';
    const json = {
      animations: [{ name: 'walk', extras: { category: 'walk', loop: false, speed: 2 } }, { name: 'idle' }],
    };
    clipSetFromGltf({ scene: new Group(), animations: clips, parser: { json } });
    const [first, second] = clips;
    expect(first && clipInfo(first)).toMatchObject({ category: 'walk', loop: false, speed: 2 });
    expect(second && clipInfo(second)).toBeNull();
  });

  it('matches a filtered or reordered list by name, never by place alone', () => {
    const named = (name: string) => {
      const clip = bare(walk());
      clip.name = name;
      return clip;
    };
    const json = {
      animations: [
        { name: 'idle', extras: { category: 'idle', source: 'f_idle' } },
        { name: 'walk', extras: { category: 'walk', source: 'f_walk' } },
        { extras: { category: 'actions', source: 'f_wave' } }, // unnamed: GLTFLoader calls it animation_2
        { name: 'sit', extras: { category: 'actions', source: 'f_sit' } },
      ],
    };
    // the caller kept three of the four, in another order, and added a clip of its own
    const clips = [named('walk'), named('animation_2'), named('sit'), named('mine')];
    clipSetFromGltf({ scene: new Group(), animations: clips, parser: { json } });
    expect(clips.map((clip) => clipInfo(clip)?.source ?? null)).toEqual(['f_walk', 'f_wave', 'f_sit', null]);
  });

  it('leaves the info a clip already has', () => {
    const clip = walk();
    const json = { animations: [{ name: 'walk', extras: { category: 'other', speed: 9 } }] };
    clipSetFromGltf({ scene: new Group(), animations: [clip], parser: { json } });
    expect(clipInfo(clip)).toMatchObject({ category: 'walk', speed: 1.2 });
  });

  it('fits and binds a clip without userData', async () => {
    const clip = bare(walk());
    expect(clipInfo(clip)).toBeNull();
    const scaled = scaleRootMotion(clip, 0.5);
    expect(scaled).not.toBe(clip);
    expect(clipInfo(scaled)).toBeNull();
    expect([...(scaled.tracks[0]?.values ?? [])].map((v) => Math.round(v * 1e6) / 1e6)).toEqual([
      0, 0.45, 0, 0, 0.44, 0.6,
    ]);
    const { root, bones } = leg(0.9);
    skin(root, bones);
    expect(() => new AvatarAnimator(root).bind(clip)).not.toThrow();
  });

  it('scales the speed of a fitted clip whose info came from the JSON', () => {
    const clip = bare(walk());
    const json = { animations: [{ name: 'walk', extras: { category: 'walk', rootMotion: 'xy', speed: 1.2 } }] };
    const { root, bones } = leg(0.9);
    skin(root, bones);
    const set = clipSetFromGltf({ scene: root, animations: [clip], parser: { json } });
    const child = leg(0.6, 2 / 3);
    skin(child.root, child.bones);
    const fitted = set.clipFor('walk', child.root);
    expect(fitted).not.toBe(clip);
    expect(fitted && clipInfo(fitted)?.speed).toBeCloseTo(1.2 * set.scaleFor(child.root), 6);
  });
});

describe('loadClipSet', () => {
  const url = 'http://x.test/animations/rocketbox-anims-female.glb';
  const failing = (cause: Error) => ({ loadAsync: vi.fn().mockRejectedValue(cause) }) as unknown as GLTFLoader;

  const result = () => ({ scene: new Group(), animations: [new AnimationClip('walk', 1, [])] });

  it('reuses a concurrent and completed load, but not across loaders or URLs', async () => {
    const loadAsync = vi.fn().mockImplementation(async () => result());
    const loader = { loadAsync } as unknown as GLTFLoader;
    const another = { loadAsync: vi.fn().mockImplementation(async () => result()) } as unknown as GLTFLoader;
    const [first, second] = await Promise.all([loadClipSet(url, { loader }), loadClipSet(url, { loader })]);
    expect(second).toBe(first);
    expect(await loadClipSet(url, { loader })).toBe(first);
    expect(loadAsync).toHaveBeenCalledTimes(1);
    expect(await loadClipSet(url + '?updated', { loader })).not.toBe(first);
    expect(await loadClipSet(url, { loader: another })).not.toBe(first);
  });

  it('retries after rejection and reloads after explicit invalidation', async () => {
    const loadAsync = vi
      .fn()
      .mockImplementation(async () => result())
      .mockRejectedValueOnce(new Error('offline'));
    const loader = { loadAsync } as unknown as GLTFLoader;
    await expect(loadClipSet(url, { loader })).rejects.toThrow();
    const first = await loadClipSet(url, { loader });
    clearClipSetCache(url, { loader });
    expect(await loadClipSet(url, { loader })).not.toBe(first);
    expect(loadAsync).toHaveBeenCalledTimes(3);
  });

  it('keeps the replacement entry when a cleared load later rejects', async () => {
    let rejectOld!: (cause: Error) => void;
    const pending = new Promise<ReturnType<typeof result>>((_, reject) => {
      rejectOld = reject;
    });
    const loadAsync = vi
      .fn()
      .mockImplementation(async () => result())
      .mockReturnValueOnce(pending);
    const loader = { loadAsync } as unknown as GLTFLoader;
    const old = loadClipSet(url, { loader });
    const cause = new Error('offline');
    const oldCheck = expect(old).rejects.toMatchObject({ cause });
    clearClipSetCache(url, { loader });
    const replacement = await loadClipSet(url, { loader });

    rejectOld(cause);
    await oldCheck;

    expect(await loadClipSet(url, { loader })).toBe(replacement);
    expect(loadAsync).toHaveBeenCalledTimes(2);
  });

  it('names the file and points at the path on a 404', async () => {
    const cause = new Error(`fetch for "${url}" responded with 404: Not Found`);
    await expect(loadClipSet(url, { loader: failing(cause) })).rejects.toMatchObject({
      message: expect.stringMatching(/rocketbox-anims-female\.glb.*Check the path/),
      cause,
    });
  });

  it('names the file when the host returns HTML instead of a glTF file', async () => {
    const cause = new SyntaxError('Unexpected token \'<\', "<!doctype "... is not valid JSON');
    await expect(loadClipSet(url, { loader: failing(cause) })).rejects.toMatchObject({
      message: expect.stringMatching(/rocketbox-anims-female\.glb.*Check the path.*HTML, not a glTF/),
      cause,
    });
  });

  it('blames the loader, not the path, when it has no meshopt decoder', async () => {
    const cause = new Error('THREE.GLTFLoader: setMeshoptDecoder must be called before loading compressed files');
    const error = await loadClipSet(url, { loader: failing(cause) }).catch((e: unknown) => e);
    expect(error).toMatchObject({ cause });
    expect((error as Error).message).toContain(url);
    expect((error as Error).message).toMatch(/no meshopt decoder.*setMeshoptDecoder/);
    expect((error as Error).message).not.toMatch(/Check the path/);
  });

  it('refuses an empty URL and a file with no clips', async () => {
    const loadAsync = vi.fn().mockResolvedValue({ scene: new Group(), animations: [] });
    const loader = { loadAsync } as unknown as GLTFLoader;
    await expect(loadClipSet('', { loader })).rejects.toThrow(/URL must not be empty/);
    expect(loadAsync).not.toHaveBeenCalled();
    await expect(loadClipSet('/avatars/Female_Adult_01.mid.glb', { loader })).rejects.toThrow(
      /Female_Adult_01\.mid\.glb contains no clips/,
    );
  });

  it('forwards onProgress to loader.loadAsync', async () => {
    const loadAsync = vi.fn().mockImplementation(async () => result());
    const loader = { loadAsync } as unknown as GLTFLoader;
    const onProgress = vi.fn();
    await loadClipSet(url, { loader, onProgress });
    expect(loadAsync).toHaveBeenCalledWith(url, onProgress);
  });

  it('uses defaultAvatarLoader when no loader is provided and attaches meshopt to custom loaders', async () => {
    const shared = defaultAvatarLoader();
    const sharedLoad = vi.spyOn(shared, 'loadAsync').mockImplementation(async () => result() as never);
    try {
      const clips = await loadClipSet('http://x.test/shared-default.glb');
      expect(clips.names).toEqual(['walk']);
      expect(sharedLoad).toHaveBeenCalledOnce();
      clearClipSetCache('http://x.test/shared-default.glb');
    } finally {
      sharedLoad.mockRestore();
    }

    const custom = new GLTFLoader();
    const setDecoder = vi.spyOn(custom, 'setMeshoptDecoder');
    vi.spyOn(custom, 'loadAsync').mockImplementation(async () => result() as never);
    await loadClipSet('http://x.test/custom-loader.glb', { loader: custom });
    expect(setDecoder).toHaveBeenCalledOnce();
  });
});
