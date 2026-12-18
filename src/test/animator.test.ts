import {
  type AnimationAction,
  AnimationClip,
  Bone,
  Group,
  LoopRepeat,
  NumberKeyframeTrack,
  Quaternion,
  QuaternionKeyframeTrack,
  Vector3,
  VectorKeyframeTrack,
} from 'three';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { sharedBindingCount } from '../lib/animator.js';
import { AvatarAnimator } from '../lib/index.js';
import { loadFixture } from './fixture.js';

const q = (angle: number) => new Quaternion().setFromAxisAngle(new Vector3(0, 0, 1), angle).toArray();

/** A clip as a shared animation file would carry it: Max names with spaces. */
function walkClip(): AnimationClip {
  return new AnimationClip('walk', 1, [
    // root travels 2 units along local X and Y (horizontal under the rotated armature) and bobs on Z (up)
    new VectorKeyframeTrack('Bip01.position', [0, 0.5, 1], [0, 0, 1, 1, 0.5, 1.1, 2, 1, 1]),
    new QuaternionKeyframeTrack('Bip01 Spine.quaternion', [0, 1], [...q(0), ...q(1)]),
    new VectorKeyframeTrack('Bip01 Pelvis.position', [0, 1], [0, 0, 5, 0, 0, 5]),
    new QuaternionKeyframeTrack('Bip01 L Thigh.quaternion', [0, 1], [...q(0), ...q(1)]),
  ]);
}

function idleClip(): AnimationClip {
  return new AnimationClip('idle', 2, [
    new QuaternionKeyframeTrack('Bip01_Spine.quaternion', [0, 2], [...q(0), ...q(0.2)]),
  ]);
}

describe('AvatarAnimator.bind', () => {
  it('points tracks at the avatar bones and drops the ones it lacks', async () => {
    const animator = new AvatarAnimator(await loadFixture());
    const bound = animator.bind(walkClip());
    expect(bound.tracks.map((t) => t.name)).toEqual(['Bip01.position', 'Bip01_Spine.quaternion']);
    expect(bound.duration).toBe(1);
    expect(animator.bind(walkClip())).not.toBe(bound); // a different clip object
  });

  it('caches per clip and keeps non-root position tracks when asked', async () => {
    const clip = walkClip();
    const animator = new AvatarAnimator(await loadFixture(), { rootPositionOnly: false });
    const bound = animator.bind(clip);
    expect(animator.bind(clip)).toBe(bound);
    expect(bound.tracks.map((t) => t.name)).toContain('Bip01_Pelvis.position');
  });

  it('in place holds horizontal travel and keeps the vertical bob', async () => {
    const clip = walkClip();
    const animator = new AvatarAnimator(await loadFixture());
    const inPlace = animator.bind(clip, true);
    const values = [...(inPlace.tracks[0]?.values ?? [])];
    expect(values.map((v) => Math.round(v * 1e6) / 1e6 + 0)).toEqual([0, 0, 1, 0, 0, 1.1, 0, 0, 1]);
    // the source clip is untouched
    expect([...(clip.tracks[0]?.values ?? [])].map((v) => Math.round(v * 1e6) / 1e6)).toEqual([
      0, 0, 1, 1, 0.5, 1.1, 2, 1, 1,
    ]);
  });
});

describe('AvatarAnimator given something that is not a clip', () => {
  it('names the problem and points to ClipSet.names, in play and bind', async () => {
    const animator = new AvatarAnimator(await loadFixture());
    // as plain JavaScript calls it, without the types
    const { play, bind } = animator as unknown as Record<'play' | 'bind', (clip?: unknown) => unknown>;
    for (const call of [play, bind]) {
      for (const [clip, got] of [
        [undefined, 'got undefined'],
        [null, 'got null'],
        ['walk', 'got the string "walk"'],
        [{ name: 'walk' }, 'got an object without tracks'],
        [3, 'got number'],
      ] as const) {
        const error = (() => {
          try {
            call.call(animator, clip);
          } catch (thrown) {
            return thrown as Error;
          }
          return null;
        })();
        expect(error?.message).toMatch(/^rocketbox-threejs: expected an AnimationClip/);
        expect(error?.message).toContain(got);
        expect(error?.message).toContain('ClipSet.names');
      }
    }
  });

  it('leaves what plays now alone, and still takes a clip of another copy of three', async () => {
    const animator = new AvatarAnimator(await loadFixture());
    const idle = animator.play(idleClip());
    expect(() => animator.play(undefined as unknown as AnimationClip)).toThrow(/ClipSet\.names/);
    expect(animator.current).toBe(idle);
    const { name, duration, tracks, blendMode, userData } = walkClip();
    const foreign = { name, duration, tracks, blendMode, userData } as unknown as AnimationClip; // not `instanceof` ours
    expect(animator.play(foreign).getClip().name).toBe('walk');
  });
});

describe('AvatarAnimator with Bip01 as the armature', () => {
  it('treats the Bip01 node and the top bone as roots', async () => {
    const avatar = await loadFixture({ bip01AsArmature: true });
    expect(avatar.getBone('Bip01')).toBeUndefined();
    const animator = new AvatarAnimator(avatar, { inPlace: true, fade: 0 });
    const clip = new AnimationClip('walk', 1, [
      new VectorKeyframeTrack('Bip01.position', [0, 1], [0, 0, 0, 3, 3, 0.5]),
      new VectorKeyframeTrack('Bip01 Pelvis.position', [0, 1], [0, 0, 1, 2, 2, 1.2]),
      new VectorKeyframeTrack('Bip01 Spine.position', [0, 1], [0, 0, 9, 0, 0, 9]),
    ]);
    const bound = animator.bind(clip);
    expect(bound.tracks.map((t) => t.name)).toEqual(['Bip01.position', 'Bip01_Pelvis.position']);
    animator.play(clip, { loop: false });
    animator.update(1);
    const armature = avatar.scene.getObjectByName('Bip01');
    const pelvis = avatar.getBone('Bip01 Pelvis');
    // the armature is unrotated relative to the avatar: Y is up
    expect(armature?.position.x).toBeCloseTo(0);
    expect(armature?.position.y).toBeCloseTo(3);
    expect(armature?.position.z).toBeCloseTo(0);
    // the pelvis sits under the rotated armature: its Z is up
    expect(pelvis?.position.x).toBeCloseTo(0);
    expect(pelvis?.position.y).toBeCloseTo(0);
    expect(pelvis?.position.z).toBeCloseTo(1.2);
  });
});

describe('AvatarAnimator.play', () => {
  it('moves the bones by name', async () => {
    const avatar = await loadFixture();
    const animator = new AvatarAnimator(avatar);
    animator.play(walkClip(), { fade: 0 });
    animator.update(0.5);
    const p = avatar.getBone('Bip01')?.position;
    expect([p?.x, p?.y]).toEqual([1, 0.5]);
    expect(p?.z).toBeCloseTo(1.1);
    expect(avatar.getBone('Bip01 Spine')?.quaternion.z).toBeGreaterThan(0);
  });

  it('crossfades from one clip to the next', async () => {
    const animator = new AvatarAnimator(await loadFixture());
    const walk = animator.play(walkClip(), { fade: 0 });
    animator.update(0.1);
    const idle = animator.play(idleClip(), { fade: 0.4 });
    expect(animator.current).toBe(idle);
    animator.update(0.2);
    expect(walk.getEffectiveWeight()).toBeCloseTo(0.5, 5);
    expect(idle.getEffectiveWeight()).toBeCloseTo(0.5, 5);
    animator.update(0.3);
    expect(walk.getEffectiveWeight()).toBe(0);
    expect(idle.getEffectiveWeight()).toBe(1);
  });

  it('holds a crossfade while the mixer is paused and resumes from the same weights', async () => {
    const animator = new AvatarAnimator(await loadFixture());
    const walk = animator.play(walkClip(), { fade: 0 });
    animator.update(0.1);
    const idle = animator.play(idleClip(), { fade: 0.4 });
    animator.update(0.1);
    const time = walk.time;
    animator.mixer.timeScale = 0;
    animator.update(0.5);
    expect(walk.time).toBe(time);
    expect(walk.getEffectiveWeight()).toBeCloseTo(0.75);
    expect(idle.getEffectiveWeight()).toBeCloseTo(0.25);
    animator.mixer.timeScale = 1;
    animator.update(0.1);
    expect(walk.getEffectiveWeight()).toBeCloseTo(0.5);
    expect(idle.getEffectiveWeight()).toBeCloseTo(0.5);
  });

  it.each([0.5, -0.5])('uses mixer speed %s for the crossfade duration', async (speed) => {
    const animator = new AvatarAnimator(await loadFixture());
    const walk = animator.play(walkClip(), { fade: 0 });
    animator.update(0.1);
    const idle = animator.play(idleClip(), { fade: 0.4 });
    animator.mixer.timeScale = speed;
    animator.update(0.4);
    expect(walk.getEffectiveWeight()).toBeCloseTo(0.5);
    expect(idle.getEffectiveWeight()).toBeCloseTo(0.5);
    animator.update(0.4);
    expect(walk.isScheduled()).toBe(false);
    expect(idle.getEffectiveWeight()).toBe(1);
  });

  it('replaying the current clip is a no-op unless restarted', async () => {
    const animator = new AvatarAnimator(await loadFixture());
    const clip = walkClip();
    const a = animator.play(clip);
    animator.update(0.4);
    expect(animator.play(clip)).toBe(a);
    expect(a.time).toBeCloseTo(0.4);
    // a restart fades from the run that is going on to a new one
    const b = animator.play(clip, { restart: true });
    expect(b.time).toBe(0);
    expect(animator.current).toBe(b);
    expect(a.time).toBeCloseTo(0.4);
  });

  it('plays once and holds the last frame', async () => {
    const avatar = await loadFixture();
    const animator = new AvatarAnimator(avatar, { fade: 0 });
    const action = animator.play(walkClip(), { loop: false });
    animator.update(5);
    expect(action.isRunning()).toBe(false);
    expect(avatar.getBone('Bip01')?.position.toArray()).toEqual([2, 1, 1]);
  });

  it('a play-once clip holds the last frame without the loop option', async () => {
    const avatar = await loadFixture();
    const animator = new AvatarAnimator(avatar, { fade: 0 });
    const clip = walkClip();
    clip.userData = { category: 'actions', loop: false, rootMotion: 'xyz', speed: null, source: 'sit_down_chair' };
    const action = animator.play(clip);
    animator.update(5);
    expect(action.isRunning()).toBe(false);
    expect(avatar.getBone('Bip01')?.position.toArray()).toEqual([2, 1, 1]);
  });

  it('in place keeps a walk on the spot', async () => {
    const avatar = await loadFixture();
    const animator = new AvatarAnimator(avatar, { inPlace: true, fade: 0 });
    animator.play(walkClip());
    animator.update(0.5);
    const p = avatar.getBone('Bip01')?.position;
    expect(p?.x).toBeCloseTo(0);
    expect(p?.y).toBeCloseTo(0);
    expect(p?.z).toBeCloseTo(1.1);
  });

  it('works on a clone and on its own bones only', async () => {
    const avatar = await loadFixture();
    const copy = avatar.clone();
    const animator = new AvatarAnimator(copy, { fade: 0 });
    animator.play(walkClip());
    animator.update(0.5);
    expect(copy.getBone('Bip01')?.position.x).toBeCloseTo(1);
    expect(avatar.getBone('Bip01')?.position.x).toBe(0);
  });

  it('stop fades out and dispose stops everything', async () => {
    const animator = new AvatarAnimator(await loadFixture());
    const action = animator.play(walkClip(), { fade: 0 });
    animator.stop(0.2);
    expect(animator.current).toBeNull();
    animator.update(0.3);
    expect(action.getEffectiveWeight()).toBe(0);
    animator.play(idleClip());
    animator.dispose();
    expect(animator.current).toBeNull();
  });
});

describe('AvatarAnimator on a rig without face bones', () => {
  // Female_Adult_16 (53 bones) and Police_Female_01 / Police_Male_02 (64) lack
  // some or all face bones; the fixture has none either.
  const talkClip = () =>
    new AnimationClip('talk', 1, [
      new QuaternionKeyframeTrack('Bip01 Spine.quaternion', [0, 1], [...q(0), ...q(1)]),
      new QuaternionKeyframeTrack('Bip01 MJaw.quaternion', [0, 1], [...q(0), ...q(0.3)]),
      new VectorKeyframeTrack('Bip01 MNose.position', [0, 1], [0, 0, 0, 0, 0.01, 0]),
      new QuaternionKeyframeTrack('Bip01_LEye.quaternion', [0, 1], [...q(0), ...q(0.1)]),
    ]);

  it.each([false, true])(
    'drops the missing bones and plays the rest (Bip01 as armature: %s)',
    async (bip01AsArmature) => {
      const avatar = await loadFixture({ bip01AsArmature });
      expect(avatar.getBone('Bip01 MNose')).toBeUndefined();
      expect(avatar.getBone('Bip01 MJaw')).toBeUndefined();
      const animator = new AvatarAnimator(avatar, { fade: 0 });
      expect(animator.bind(talkClip()).tracks.map((t) => t.name)).toEqual(['Bip01_Spine.quaternion']);
      expect(() => {
        animator.play(talkClip());
        animator.update(0.5);
      }).not.toThrow();
      expect(avatar.getBone('Bip01 Spine')?.quaternion.z).toBeGreaterThan(0);
    },
  );

  it('accepts a root bone the rig does not have', async () => {
    const avatar = await loadFixture();
    const animator = new AvatarAnimator(avatar, { rootBone: 'Bip01 MNose', fade: 0 });
    animator.play(talkClip());
    expect(() => animator.update(0.5)).not.toThrow();
  });
});

describe('AvatarAnimator.bind, review fixes', () => {
  it('keeps tracks without a node name as they are', async () => {
    const animator = new AvatarAnimator(await loadFixture());
    const clip = new AnimationClip('face', 1, [
      new NumberKeyframeTrack('.morphTargetInfluences[AK_25_JawOpen]', [0, 1], [0, 1]),
      new QuaternionKeyframeTrack('Bip01 Spine.quaternion', [0, 1], [...q(0), ...q(1)]),
    ]);
    expect(animator.bind(clip).tracks.map((t) => t.name)).toEqual([
      '.morphTargetInfluences[AK_25_JawOpen]',
      'Bip01_Spine.quaternion',
    ]);
  });

  it('shares the keyframe arrays; only an in-place root track gets its own values', async () => {
    const clip = walkClip();
    const animator = new AvatarAnimator(await loadFixture());
    const [rootTrack, spineTrack] = clip.tracks;
    const normal = animator.bind(clip);
    expect(normal.tracks[0]?.times).toBe(rootTrack?.times);
    expect(normal.tracks[0]?.values).toBe(rootTrack?.values);
    expect(normal.tracks[1]?.values).toBe(spineTrack?.values);
    const inPlace = animator.bind(clip, true);
    expect(inPlace.tracks[0]?.values).not.toBe(rootTrack?.values);
    expect(inPlace.tracks[0]?.times).toBe(rootTrack?.times);
    expect(inPlace.tracks[1]?.values).toBe(spineTrack?.values);
    // twenty avatars, one copy of the spine keyframes
    for (let i = 0; i < 20; i++) {
      const other = new AvatarAnimator((await loadFixture()).scene).bind(clip);
      expect(other.tracks[1]?.values).toBe(spineTrack?.values);
    }
  });

  it('binds bones whose names hold characters track paths reserve', () => {
    const root = new Group();
    const bone = new Bone();
    bone.name = 'rig:Bip01 Spine';
    root.add(bone);
    const animator = new AvatarAnimator(root, { fade: 0 });
    animator.play(
      new AnimationClip('s', 1, [new QuaternionKeyframeTrack('Bip01 Spine.quaternion', [0, 1], [...q(0), ...q(1)])]),
    );
    animator.update(0.5);
    expect(bone.quaternion.z).toBeGreaterThan(0);
  });
});

describe('AvatarAnimator in place, review fixes', () => {
  it('takes "up" from the rest pose, not from the pose at bind time', async () => {
    const avatar = await loadFixture({ bip01AsArmature: true });
    const animator = new AvatarAnimator(avatar, { fade: 0 });
    const walk = () =>
      new AnimationClip('walk', 1, [new VectorKeyframeTrack('Bip01 Pelvis.position', [0, 1], [0, 0, 1, 2, 2, 1.2])]);
    const fresh = [...(animator.bind(walk(), true).tracks[0]?.values ?? [])];
    // a clip that turns the armature (Bip01) away from its rest rotation
    const level = new AnimationClip('level', 1, [
      new QuaternionKeyframeTrack('Bip01.quaternion', [0, 1], [0, 0, 0, 1, 0, 0, 0, 1]),
    ]);
    animator.play(level);
    animator.update(0.5);
    const later = [...(animator.bind(walk(), true).tracks[0]?.values ?? [])];
    expect(later.map((v) => v.toFixed(6))).toEqual(fresh.map((v) => v.toFixed(6)));
    expect(fresh.map((v) => Math.round(v * 1e6) / 1e6 + 0)).toEqual([0, 0, 1, 0, 0, 1.2]);
  });
});

describe('AvatarAnimator crossfades, review fixes', () => {
  const hold = (name: string, angle: number, duration = 9) =>
    new AnimationClip(name, duration, [
      new QuaternionKeyframeTrack('Bip01 Spine.quaternion', [0, duration], [...q(angle), ...q(angle)]),
    ]);

  it('a crossfade that interrupts a crossfade does not snap', async () => {
    const avatar = await loadFixture();
    const animator = new AvatarAnimator(avatar, { fade: 0.3 });
    animator.play(hold('A', 0), { fade: 0 });
    animator.update(1);
    animator.play(hold('B', 1));
    animator.update(0.1);
    const spine = avatar.getBone('Bip01 Spine');
    const before = spine?.quaternion.clone();
    animator.play(hold('C', 1));
    animator.update(1e-6);
    expect(before && spine ? before.angleTo(spine.quaternion) : NaN).toBeLessThan(0.01);
    animator.update(0.3);
    expect(spine?.quaternion.z).toBeCloseTo(Math.sin(0.5), 5);
  });

  it('takes back a clip that is fading out where it is', async () => {
    const avatar = await loadFixture();
    const animator = new AvatarAnimator(avatar, { fade: 0.4 });
    const A = new AnimationClip('A', 10, [
      new QuaternionKeyframeTrack('Bip01 Spine.quaternion', [0, 10], [...q(0), ...q(1)]),
    ]);
    const a = animator.play(A, { fade: 0 });
    animator.update(2);
    animator.play(hold('B', -1, 10));
    animator.update(0.2);
    const spine = avatar.getBone('Bip01 Spine');
    const before = spine?.quaternion.clone();
    expect(animator.play(A)).toBe(a);
    animator.update(1e-6);
    expect(a.time).toBeGreaterThan(2);
    expect(before && spine ? before.angleTo(spine.quaternion) : NaN).toBeLessThan(0.01);
    animator.update(0.4);
    expect(a.getEffectiveWeight()).toBe(1);
  });

  it('replaying the running clip changes nothing, not even loop or speed', async () => {
    const animator = new AvatarAnimator(await loadFixture());
    const clip = hold('A', 1, 5);
    const action = animator.play(clip);
    animator.update(1);
    animator.play(clip, { timeScale: 0, loop: false });
    expect(action.timeScale).toBe(1);
    expect(action.loop).toBe(LoopRepeat);
    expect(action.isRunning()).toBe(true);
  });

  it('stops actions once they have faded out', async () => {
    const animator = new AvatarAnimator(await loadFixture(), { fade: 0.1 });
    for (let i = 0; i < 20; i++) {
      animator.play(hold(`c${i}`, i / 20));
      animator.update(0.5);
    }
    expect(animator.mixer.stats.actions.inUse).toBe(1);
  });
});

describe('AvatarAnimator restarts, review fixes', () => {
  /** A clip that turns the spine from 0 to `angle` over `duration` seconds. */
  const turn = (name: string, angle: number, duration = 1) =>
    new AnimationClip(name, duration, [
      new QuaternionKeyframeTrack('Bip01 Spine.quaternion', [0, duration], [...q(0), ...q(angle)]),
      new VectorKeyframeTrack('Bip01.position', [0, duration], [0, 0, 1, 0, 0, 1 + angle]),
    ]);
  const hold = (name: string, angle: number) =>
    new AnimationClip(name, 9, [
      new QuaternionKeyframeTrack('Bip01 Spine.quaternion', [0, 9], [...q(angle), ...q(angle)]),
    ]);
  /** The summed weight of everything the mixer is blending. */
  const weightSum = (animator: AvatarAnimator, clips: AnimationClip[]): number => {
    const names = new Set(clips.map((c) => c.name));
    const actions = (animator.mixer as unknown as { _actions: AnimationAction[] })._actions;
    return actions
      .filter((a) => a.isScheduled() && names.has(a.getClip().name))
      .reduce((sum, a) => sum + a.getEffectiveWeight(), 0);
  };

  it('replaying a finished play-once clip fades from its last frame to its first', async () => {
    const avatar = await loadFixture();
    const animator = new AvatarAnimator(avatar, { fade: 0.4 });
    const sit = turn('sit_down_chair', 1);
    animator.play(sit, { loop: false, fade: 0 });
    animator.update(2); // finished: holds the last frame
    const root = avatar.getBone('Bip01');
    const spine = avatar.getBone('Bip01 Spine');
    expect(root?.position.z).toBeCloseTo(2, 5);
    const held = spine?.quaternion.clone();

    const again = animator.play(sit, { loop: false });
    expect(animator.current).toBe(again);
    animator.update(1e-6);
    // no jump in the first frame: still (almost) the held pose
    expect(root?.position.z).toBeCloseTo(2, 3);
    expect(held && spine ? held.angleTo(spine.quaternion) : NaN).toBeLessThan(0.01);
    expect(weightSum(animator, [sit])).toBeCloseTo(1, 6);
    animator.update(0.2);
    // halfway: between the held last frame (z 2) and the new run (z 1.2 at 0.2 s)
    expect(root?.position.z).toBeCloseTo((2 + 1.2) / 2, 3);
    expect(weightSum(animator, [sit])).toBeCloseTo(1, 6);
    animator.update(0.2);
    expect(again.getEffectiveWeight()).toBe(1);
    expect(root?.position.z).toBeCloseTo(1.4, 3);
    animator.update(1);
    expect(again.isRunning()).toBe(false);
    expect(animator.mixer.stats.actions.inUse).toBe(1);
  });

  it('a restart that interrupts a crossfade keeps the weights at 1', async () => {
    const avatar = await loadFixture();
    const animator = new AvatarAnimator(avatar, { fade: 0.4 });
    const wave = hold('wave', 0.8);
    const talk = hold('talk', 0.8);
    animator.play(wave, { fade: 0 });
    animator.update(1);
    animator.play(talk);
    animator.update(0.2);
    expect(weightSum(animator, [wave, talk])).toBeCloseTo(1, 6);
    const spine = avatar.getBone('Bip01 Spine');
    const restarted = animator.play(talk, { restart: true });
    expect(restarted.time).toBe(0);
    for (let step = 0; step < 10; step++) {
      animator.update(0.05);
      expect(weightSum(animator, [wave, talk])).toBeCloseTo(1, 6);
      // both clips hold the same angle: the spine never dips toward its bind pose
      expect(spine?.quaternion.z).toBeCloseTo(Math.sin(0.4), 5);
    }
    expect(animator.current).toBe(restarted);
    expect(restarted.getEffectiveWeight()).toBe(1);
    expect(animator.mixer.stats.actions.inUse).toBe(1);
  });

  it('restarting the running clip fades to its first frame', async () => {
    const avatar = await loadFixture();
    const animator = new AvatarAnimator(avatar, { fade: 0.4 });
    const clip = turn('walk', 1, 10);
    const first = animator.play(clip, { fade: 0 });
    animator.update(5);
    const root = avatar.getBone('Bip01');
    expect(root?.position.z).toBeCloseTo(1.5, 5);
    const second = animator.play(clip, { restart: true });
    expect(second).not.toBe(first);
    expect(second.time).toBe(0);
    expect(animator.current).toBe(second);
    animator.update(1e-6);
    expect(root?.position.z).toBeCloseTo(1.5, 3);
    animator.update(0.4);
    expect(first.isRunning()).toBe(false);
    expect(root?.position.z).toBeCloseTo(1.04, 3);
    // playing it again without restart still changes nothing
    expect(animator.play(clip)).toBe(second);
  });

  it('restarts again and again without a jump or a pile of actions', async () => {
    const avatar = await loadFixture();
    const animator = new AvatarAnimator(avatar, { fade: 0.2 });
    const clip = hold('wave', 0.8);
    animator.play(clip, { fade: 0 });
    animator.update(1);
    const spine = avatar.getBone('Bip01 Spine');
    for (let i = 0; i < 30; i++) {
      animator.play(clip, { restart: true });
      animator.update(0.1); // every restart interrupts the one before
      expect(weightSum(animator, [clip])).toBeCloseTo(1, 6);
      expect(spine?.quaternion.z).toBeCloseTo(Math.sin(0.4), 5);
    }
    animator.update(1);
    expect(animator.mixer.stats.actions.inUse).toBe(1);
    // the copies are reused: a handful, not one per restart
    expect(animator.mixer.stats.actions.total).toBeLessThanOrEqual(7);
  });

  it('a restart with no fade cuts to the first frame on the same action', async () => {
    const animator = new AvatarAnimator(await loadFixture(), { fade: 0 });
    const clip = turn('walk', 1, 10);
    const first = animator.play(clip);
    animator.update(5);
    expect(animator.play(clip, { restart: true })).toBe(first);
    expect(first.time).toBe(0);
    expect(first.getEffectiveWeight()).toBe(1);
  });
});

describe('AvatarAnimator restarts, second review', () => {
  const hold = (name: string, angle: number, duration = 9) =>
    new AnimationClip(name, duration, [
      new QuaternionKeyframeTrack('Bip01 Spine.quaternion', [0, duration], [...q(angle), ...q(angle)]),
    ]);
  /** Every action the mixer is blending, as `name:weight`. */
  const runs = (animator: AvatarAnimator): string[] =>
    (animator.mixer as unknown as { _actions: AnimationAction[] })._actions
      .filter((a) => a.isScheduled())
      .map((a) => `${a.getClip().name}:${a.getEffectiveWeight().toFixed(3)}`);

  it('playing a clip again right after its restart keeps the restart and one run', async () => {
    const animator = new AvatarAnimator(await loadFixture(), { fade: 0.4 });
    const A = hold('A', 0.8);
    const first = animator.play(A, { fade: 0 });
    animator.update(0.5);
    const restarted = animator.play(A, { restart: true });
    expect(animator.play(A)).toBe(restarted); // in the same frame: the new run is the one playing
    expect(animator.current).toBe(restarted);
    animator.update(0.2);
    expect(runs(animator).sort()).toEqual(['A:0.500', 'A:0.500']);
    animator.update(0.3);
    expect(runs(animator)).toEqual(['A:1.000']);
    expect(first.isRunning()).toBe(false);
    expect(restarted.time).toBeCloseTo(0.5);
    // and nothing of A is left behind once another clip has taken over
    animator.play(hold('C', 0.1));
    animator.update(0.5);
    expect(runs(animator)).toEqual(['C:1.000']);
  });

  it('a clip played and replaced in one frame leaves no ghost', async () => {
    const animator = new AvatarAnimator(await loadFixture(), { fade: 0.4 });
    const A = hold('A', 0.8);
    const B = hold('B', 0.2);
    const a = animator.play(A, { fade: 0 });
    animator.update(0.5);
    animator.play(B);
    expect(animator.play(A)).toBe(a); // B never got to show
    expect(runs(animator)).toEqual(['A:1.000']);
    animator.update(1);
    expect(runs(animator)).toEqual(['A:1.000']);
    animator.play(hold('C', 0.1));
    animator.update(0.2);
    expect(runs(animator).sort()).toEqual(['A:0.500', 'C:0.500']);
    animator.update(0.5);
    expect(runs(animator)).toEqual(['C:1.000']);
  });

  it('a restart just before the end of a play-once clip finishes once, for the current action', async () => {
    const animator = new AvatarAnimator(await loadFixture(), { fade: 0.4 });
    const wave = hold('wave', 0.8, 1);
    animator.play(wave, { loop: false, fade: 0 });
    animator.update(0.9);
    const finished: AnimationAction[] = [];
    animator.mixer.addEventListener('finished', (event) => finished.push(event.action));
    const again = animator.play(wave, { loop: false, restart: true });
    for (let step = 0; step < 40; step++) animator.update(0.05);
    expect(finished).toEqual([again]);
    expect(animator.current).toBe(again);
    expect(runs(animator)).toEqual(['wave:1.000']);
  });

  it('a restart just before a looping clip wraps fires no loop event for the old run', async () => {
    const animator = new AvatarAnimator(await loadFixture(), { fade: 0.4 });
    const walk = hold('walk', 0.8, 1);
    animator.play(walk, { fade: 0 });
    animator.update(0.9);
    const looped: AnimationAction[] = [];
    animator.mixer.addEventListener('loop', (event) => looped.push(event.action));
    const again = animator.play(walk, { restart: true });
    for (let step = 0; step < 10; step++) animator.update(0.05);
    expect(looped).toEqual([]);
    for (let step = 0; step < 12; step++) animator.update(0.05);
    expect(looped).toEqual([again]);
  });
});

describe('AvatarAnimator with a clip from another rig', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  /** A Mixamo clip: no track names a Biped bone. Each call is a new clip object. */
  const danceClip = () =>
    new AnimationClip('dance', 1, [
      new QuaternionKeyframeTrack('mixamorig:Hips.quaternion', [0, 1], [...q(0), ...q(1)]),
      new QuaternionKeyframeTrack('mixamorigLeftArm.quaternion', [0, 1], [...q(0), ...q(1)]),
      new QuaternionKeyframeTrack('mixamorigRightArm.quaternion', [0, 1], [...q(0), ...q(1)]),
      new QuaternionKeyframeTrack('mixamorigSpine.quaternion', [0, 1], [...q(0), ...q(1)]),
    ]);
  const faceClip = () =>
    new AnimationClip('talk', 1, [
      new QuaternionKeyframeTrack('Bip01 Spine.quaternion', [0, 1], [...q(0), ...q(1)]),
      new QuaternionKeyframeTrack('Bip01 MJaw.quaternion', [0, 1], [...q(0), ...q(0.3)]),
      new VectorKeyframeTrack('Bip01 Pelvis.position', [0, 1], [0, 0, 1, 0, 0, 1]),
    ]);

  it('warns once per clip, says why, and names the rig', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const avatar = await loadFixture();
    const animator = new AvatarAnimator(avatar, { fade: 0 });
    const clip = danceClip();
    const action = animator.play(clip);
    expect(action.isRunning()).toBe(true);
    expect(warn).toHaveBeenCalledTimes(1);
    const message = String(warn.mock.calls[0]?.[0]);
    expect(message).toContain('clip "dance" matches no bone and plays as nothing');
    expect(message).toContain('mixamorig:Hips.quaternion, mixamorigLeftArm.quaternion');
    expect(message).toContain('(+1)');
    expect(message).toContain('bones like "Bip01_Pelvis"');
    expect(message).toContain('bindReport');
    expect(message).toContain('warnUnmatched');
    // again, and in a crowd: still once
    animator.play(idleClip());
    animator.play(clip, { restart: true });
    new AvatarAnimator(avatar.clone()).play(clip);
    expect(warn).toHaveBeenCalledTimes(1);
    animator.play(danceClip());
    expect(warn).toHaveBeenCalledTimes(2);
  });

  it('reports what it kept and dropped, without a warning', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const animator = new AvatarAnimator(await loadFixture());
    const dance = animator.bindReport(danceClip());
    expect(dance.unmatched).toBe(true);
    expect(dance.kept).toEqual([]);
    expect(dance.clip.tracks).toEqual([]);
    expect(dance.missing).toHaveLength(4);
    const talk = animator.bindReport(faceClip());
    expect(talk).toMatchObject({
      unmatched: false,
      kept: ['Bip01 Spine.quaternion'],
      missing: ['Bip01 MJaw.quaternion'],
      positionsDropped: ['Bip01 Pelvis.position'],
    });
    const face = faceClip();
    expect(animator.bindReport(face).clip).toBe(animator.bind(face));
    expect(warn).not.toHaveBeenCalled();
  });

  it('stays silent for a clip that only lacks the face bones', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const animator = new AvatarAnimator(await loadFixture(), { fade: 0 });
    animator.play(faceClip());
    // face-shape tracks only, by mesh name or none: those match too
    animator.play(
      new AnimationClip('blink', 1, [new NumberKeyframeTrack('.morphTargetInfluences[0]', [0, 1], [0, 1])]),
    );
    animator.play(new AnimationClip('empty', 1, []));
    expect(warn).not.toHaveBeenCalled();
  });

  it('a track on another node is no match, a face shape on a mesh is', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const animator = new AvatarAnimator(await loadFixture(), { fade: 0 });
    const armature = new AnimationClip('dance', 1, [
      new QuaternionKeyframeTrack('Armature.quaternion', [0, 1], [...q(0), ...q(1)]),
      ...danceClip().tracks,
    ]);
    const report = animator.bindReport(armature);
    expect(report.unmatched).toBe(true);
    expect(report.kept).toEqual(['Armature.quaternion']);
    animator.play(armature);
    expect(warn).toHaveBeenCalledTimes(1);
    // a face clip on a rig without face bones: the shapes still play
    const face = new AnimationClip('smile', 1, [
      new NumberKeyframeTrack('Body.morphTargetInfluences[AK_25_JawOpen]', [0, 1], [0, 1]),
      new QuaternionKeyframeTrack('Bip01 MJaw.quaternion', [0, 1], [...q(0), ...q(0.3)]),
    ]);
    expect(animator.bindReport(face)).toMatchObject({ unmatched: false, missing: ['Bip01 MJaw.quaternion'] });
    animator.play(face);
    expect(warn).toHaveBeenCalledTimes(1);
  });

  it('stays silent with warnUnmatched: false', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const animator = new AvatarAnimator(await loadFixture(), { warnUnmatched: false });
    animator.play(danceClip());
    expect(warn).not.toHaveBeenCalled();
  });
});

describe('AvatarAnimator bound clips and their memory', () => {
  it('two clones that play one clip share the bound clip and its tracks', async () => {
    const avatar = await loadFixture();
    const clip = walkClip();
    const a = new AvatarAnimator(avatar);
    const b = new AvatarAnimator(avatar.clone());
    const c = new AvatarAnimator(await loadFixture()); // another load, the same bone names
    const bound = a.play(clip).getClip();
    expect(b.play(clip).getClip()).toBe(bound);
    expect(c.bind(clip)).toBe(bound);
    expect(b.bind(clip).tracks[0]).toBe(bound.tracks[0]);
    // the in-place binding is shared too, and differs from the normal one
    const held = a.bind(clip, true);
    expect(b.bind(clip, true)).toBe(held);
    expect(held).not.toBe(bound);
    // each avatar still moves its own bones
    a.update(0.5);
    b.update(0.25);
    expect(avatar.getBone('Bip01')?.position.x).toBeCloseTo(1);
  });

  it('clones turned and placed anywhere share their in-place bound clip', async () => {
    const base = await loadFixture();
    const clip = walkClip();
    const held = new AvatarAnimator(base).bind(clip, true);
    for (let i = 0; i < 50; i++) {
      const avatar = base.clone();
      avatar.scene.rotation.set(i * 0.01, i * 0.37, 0);
      avatar.scene.position.set(i, 0, -i);
      const parent = new Group();
      parent.rotation.set(0.3 * i, 0.7 * i, 0);
      parent.add(avatar.scene);
      parent.updateMatrixWorld(true);
      expect(new AvatarAnimator(avatar).bind(clip, true)).toBe(held);
    }
    // and the walk is still held in place, the bob kept
    const values = [...(held.tracks[0]?.values ?? [])].map((v) => Math.round(v * 1e6) / 1e6 + 0);
    expect(values).toEqual([0, 0, 1, 0, 0, 1.1, 0, 0, 1]);
  });

  it('keeps the shared bound clips bounded however many animators come and go', async () => {
    const base = await loadFixture();
    const clip = walkClip();
    const plainRig = () => {
      const root = new Group();
      const armature = new Group();
      armature.name = 'Armature';
      const top = new Bone();
      top.name = 'Bip01';
      const spine = new Bone();
      spine.name = 'Bip01 Spine';
      root.add(armature);
      armature.add(top);
      top.add(spine);
      return root;
    };
    // bones named with characters track paths reserve are bound by uuid: never shared
    const uuidRig = () => {
      const root = plainRig();
      root.traverse((o) => (o.name = o.name && `rig:${o.name}`));
      return root;
    };
    for (let i = 0; i < 1000; i++) {
      const avatar = base.clone();
      avatar.scene.rotation.y = i * 0.37;
      avatar.scene.updateMatrixWorld(true);
      for (const animator of [new AvatarAnimator(avatar), new AvatarAnimator(uuidRig())]) {
        animator.play(clip, { fade: 0, inPlace: i % 2 === 0 });
        animator.bind(clip, true);
        animator.stop(0);
        animator.release(clip);
        animator.dispose();
      }
    }
    expect(sharedBindingCount(clip)).toBe(2); // the fixture rig, normal and in place
    // armatures turned for real: a cap, not one entry each
    for (let i = 0; i < 1000; i++) {
      const root = plainRig();
      root.children[0]!.rotation.x = i * 0.001;
      new AvatarAnimator(root).bind(clip, true);
    }
    expect(sharedBindingCount(clip)).toBe(32);
  });

  it('does not share between animators that would bind differently', async () => {
    const clip = walkClip();
    const plain = new AvatarAnimator(await loadFixture()).bind(clip);
    const every = new AvatarAnimator(await loadFixture(), { rootPositionOnly: false }).bind(clip);
    const armature = new AvatarAnimator(await loadFixture({ bip01AsArmature: true })).bind(clip);
    expect(every).not.toBe(plain);
    expect(armature).not.toBe(plain);
    expect(every.tracks.map((t) => t.name)).toContain('Bip01_Pelvis.position');
  });

  it('releases a clip it no longer plays, and the mixer drops its action', async () => {
    const animator = new AvatarAnimator(await loadFixture(), { fade: 0 });
    const walk = walkClip();
    const idle = idleClip();
    animator.play(walk);
    animator.play(idle);
    expect(animator.mixer.stats.actions.total).toBe(2);
    expect(animator.release(walk)).toBe(true);
    expect(animator.mixer.stats.actions.total).toBe(1);
    expect(animator.release(walk)).toBe(false); // nothing left of it
    expect(animator.release(idle)).toBe(false); // it plays now
    expect(animator.mixer.stats.actions.total).toBe(1);
    animator.stop(0);
    expect(animator.release(animator.bind(idle))).toBe(true); // by its bound clip
    expect(animator.mixer.stats.actions.total).toBe(0);
    // and it plays again
    animator.play(walk);
    animator.update(0.5);
    expect(animator.mixer.stats.actions.total).toBe(1);
  });

  it('keeps a clip that fades out or holds its last frame', async () => {
    const animator = new AvatarAnimator(await loadFixture(), { fade: 0.2 });
    const walk = walkClip();
    const wave = idleClip();
    animator.play(wave, { loop: false });
    animator.update(3); // finished, holding the last frame
    expect(animator.release(wave)).toBe(false);
    animator.play(walk);
    animator.update(0.1); // the wave fades out
    expect(animator.release(wave)).toBe(false);
    animator.update(0.2);
    expect(animator.releaseIdle()).toBe(1);
    expect(animator.mixer.stats.actions.total).toBe(1);
  });

  it('releases a clip by the clip of a restarted action', async () => {
    const animator = new AvatarAnimator(await loadFixture(), { fade: 0.3 });
    const walk = walkClip();
    animator.play(walk);
    animator.update(0.5);
    animator.play(walk, { restart: true });
    const copy = animator.current!.getClip();
    expect(copy).not.toBe(animator.bind(walk));
    animator.update(1);
    expect(animator.release(copy)).toBe(false); // it plays
    animator.stop(0);
    expect(animator.release(copy)).toBe(true);
    expect(animator.mixer.stats.actions.total).toBe(0);
  });

  it('releaseIdle lets go of restart copies too', async () => {
    const animator = new AvatarAnimator(await loadFixture(), { fade: 0.2 });
    const walk = walkClip();
    animator.play(walk);
    animator.update(0.1);
    animator.play(walk, { restart: true }); // a second action, on a copy
    animator.update(0.1);
    animator.play(walk, { restart: true });
    animator.update(0.5);
    animator.play(idleClip());
    animator.update(0.5);
    expect(animator.mixer.stats.actions.total).toBeGreaterThan(2);
    expect(animator.releaseIdle()).toBe(1);
    expect(animator.mixer.stats.actions.total).toBe(1);
    expect(animator.mixer.stats.bindings.total).toBe(1);
  });
});
