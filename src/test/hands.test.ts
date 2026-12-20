import {
  AnimationClip,
  Bone,
  BoxGeometry,
  BufferAttribute,
  Group,
  Matrix4,
  Mesh,
  Object3D,
  Quaternion,
  QuaternionKeyframeTrack,
  Skeleton,
  SkinnedMesh,
  Vector3,
} from 'three';
import { describe, expect, it, vi } from 'vitest';
import {
  attachToHand,
  avatarFromGltf,
  AvatarAnimator,
  CLIP_PROPS,
  clipProps,
  HAND_GRIPS,
  HAND_RIGS,
  type HandGrip,
} from '../lib/index.js';

/**
 * Two hands as the converted rigs have them (node names as GLTFLoader gives
 * them): each hand bone with its middle finger's base `length` along x.
 */
function rig(length: number = HAND_RIGS.female.length) {
  const root = new Group();
  const hands = { right: new Bone(), left: new Bone() };
  for (const [hand, side] of [
    ['right', 'R'],
    ['left', 'L'],
  ] as const) {
    const bone = hands[hand];
    bone.name = `Bip01_${side}_Hand`;
    const finger = new Bone();
    finger.name = `Bip01_${side}_Finger2`;
    finger.position.set(length, 0, 0);
    bone.add(finger);
    root.add(bone);
  }
  root.updateMatrixWorld(true);
  return { root, hands };
}

/** The object's matrix in its hand bone's space. */
function inHand(object: Object3D, hand: Object3D): Matrix4 {
  hand.updateMatrixWorld(true);
  return hand.matrixWorld.clone().invert().multiply(object.matrixWorld);
}

const position = (m: Matrix4) => new Vector3().setFromMatrixPosition(m);
const axis = (m: Matrix4, i: 0 | 1 | 2) => new Vector3().setFromMatrixColumn(m, i);
const close = (a: Vector3, b: Vector3) => expect(a.distanceTo(b)).toBeLessThan(1e-6);

describe('attachToHand', () => {
  it('puts the object on the middle of the palm, Y along the thumb and Z out of the palm', () => {
    const { root, hands } = rig();
    const object = new Object3D();
    attachToHand(root, object, 'right');
    const m = inHand(object, hands.right);
    close(position(m), new Vector3(...HAND_RIGS.female.palm));
    close(axis(m, 1), new Vector3(0, 0, 1)); // the thumb
    close(axis(m, 2), new Vector3(0, 1, 0)); // out of the palm
    close(axis(m, 0), new Vector3(-1, 0, 0)); // towards the wrist

    const left = new Object3D();
    attachToHand(root, left, 'left');
    const l = inHand(left, hands.left);
    const [x, y, z] = HAND_RIGS.female.palm;
    close(position(l), new Vector3(x, y, -z));
    close(axis(l, 1), new Vector3(0, 0, -1));
    close(axis(l, 2), new Vector3(0, 1, 0));
    close(axis(l, 0), new Vector3(1, 0, 0)); // towards the fingers
  });

  it('places a grip in the palm frame, and mirrors it on the left hand', () => {
    const { root, hands } = rig();
    const grip: HandGrip = { position: [0.01, 0.02, 0.03], rotation: [0.3, -0.5, 0.7] };
    const right = new Object3D();
    const left = new Object3D();
    attachToHand(root, right, 'right', grip);
    attachToHand(root, left, 'left', grip);
    const r = inHand(right, hands.right);
    const l = inHand(left, hands.left);

    // right: palm + basis · grip
    const palm = new Vector3(...HAND_RIGS.female.palm);
    close(position(r), palm.clone().add(new Vector3(-0.01, 0.03, 0.02)));
    const turn = new Quaternion().setFromRotationMatrix(new Matrix4().extractRotation(r));
    const basis = new Quaternion().setFromRotationMatrix(
      new Matrix4().makeBasis(new Vector3(-1, 0, 0), new Vector3(0, 0, 1), new Vector3(0, 1, 0)),
    );
    const expected = basis.clone().multiply(new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), 0.3));
    expected.multiply(new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), -0.5));
    expected.multiply(new Quaternion().setFromAxisAngle(new Vector3(0, 0, 1), 0.7));
    expect(Math.abs(turn.dot(expected))).toBeCloseTo(1, 6);

    // left: the right hand's placement seen in a mirror (the bone's z negated)
    const mirror = (v: Vector3) => new Vector3(v.x, v.y, -v.z);
    close(position(l), mirror(position(r)));
    close(axis(l, 1), mirror(axis(r, 1)));
    close(axis(l, 2), mirror(axis(r, 2)));
    close(axis(l, 0), mirror(axis(r, 0)).negate()); // a mirror image flips one axis
  });

  it('uses the named grips of HAND_GRIPS', () => {
    const { root, hands } = rig();
    const named = new Object3D();
    const given = new Object3D();
    attachToHand(root, named, 'right', 'cup');
    attachToHand(root, given, 'right', HAND_GRIPS.cup);
    expect(inHand(named, hands.right).equals(inHand(given, hands.right))).toBe(true);
  });

  it('scales the palm to the hand, from the nearer reference rig, and leaves the grip offset as it is', () => {
    const child = rig(0.0755);
    const object = new Object3D();
    attachToHand(child.root, object, 'right');
    // 7.55 cm is nearer the female rig's hand (9.39 cm) than the male's (9.56 cm)
    const k = 0.0755 / HAND_RIGS.female.length;
    close(position(inHand(object, child.hands.right)), new Vector3(...HAND_RIGS.female.palm).multiplyScalar(k));

    const male = rig(HAND_RIGS.male.length);
    const onMale = new Object3D();
    attachToHand(male.root, onMale, 'right');
    close(position(inHand(onMale, male.hands.right)), new Vector3(...HAND_RIGS.male.palm));

    // a 1 cm offset stays 1 cm on a small hand: the object keeps its size
    const offset = new Object3D();
    attachToHand(child.root, offset, 'right', { position: [0, 0, 0.01], rotation: [0, 0, 0] });
    const lift = position(inHand(offset, child.hands.right)).sub(position(inHand(object, child.hands.right)));
    close(lift, new Vector3(0, 0.01, 0));
    expect(offset.getWorldScale(new Vector3()).x).toBeCloseTo(1, 9);
  });

  it('follows the hand bone as it turns', () => {
    const { root, hands } = rig();
    const object = new Object3D();
    attachToHand({ scene: root }, object, 'right', 'phone');
    const before = position(inHand(object, hands.right));
    hands.right.rotation.set(0.4, 1.2, -0.3);
    hands.right.position.set(0.2, 1.4, 0.1);
    root.updateMatrixWorld(true);
    close(position(inHand(object, hands.right)), before);
    close(object.getWorldPosition(new Vector3()), before.clone().applyMatrix4(hands.right.matrixWorld));
  });

  it('detaches without disposing the object and leaves the avatar as it was', () => {
    const { root } = rig();
    const nodes = () => {
      let n = 0;
      root.traverse(() => (n += 1));
      return n;
    };
    const count = nodes();
    const geometry = new BoxGeometry(0.07, 0.14, 0.008);
    const dispose = vi.spyOn(geometry, 'dispose');
    const phone = new Mesh(geometry);
    const detach = attachToHand(root, phone, 'right', 'phone');
    expect(nodes()).toBe(count + 2); // the holder and the phone
    detach();
    expect(nodes()).toBe(count);
    expect(phone.parent).toBeNull();
    expect(dispose).not.toHaveBeenCalled();
    detach(); // twice: nothing happens
    expect(nodes()).toBe(count);

    // moved elsewhere before the detach: it stays there
    const table = new Group();
    const again = attachToHand(root, phone, 'left', 'phone');
    table.add(phone);
    again();
    expect(phone.parent).toBe(table);
    expect(nodes()).toBe(count);
  });

  it('refuses an unknown hand or grip, and an avatar without the hand bone', () => {
    const { root } = rig();
    expect(() => attachToHand(root, new Object3D(), 'middle' as 'left')).toThrow(RangeError);
    expect(() => attachToHand(root, new Object3D(), 'right', 'umbrella' as 'cup')).toThrow(RangeError);
    expect(() => attachToHand(root, new Object3D(), 'right', 'constructor' as 'cup')).toThrow(RangeError);
    expect(() => attachToHand(new Group(), new Object3D(), 'right')).toThrow(/no Bip01 R Hand bone/);
  });

  it('refuses a malformed, incomplete, null, or non-finite grip without attaching', () => {
    const { root } = rig();
    const bad = (grip: unknown) => () => attachToHand(root, new Object3D(), 'right', grip as HandGrip);
    expect(bad({ position: [0, Number.NaN, 0], rotation: [0, 0, 0] })).toThrow(RangeError);
    expect(bad({ position: [0, 0, 0], rotation: [0, Infinity, 0] })).toThrow(RangeError);
    expect(bad({ position: [0, 0, 0] })).toThrow(RangeError);
    expect(bad({ rotation: [0, 0, 0] })).toThrow(RangeError);
    expect(bad({ position: [0, 0], rotation: [0, 0, 0] })).toThrow(RangeError);
    expect(bad({ position: [0, 0, 0, 0], rotation: [0, 0, 0] })).toThrow(RangeError);
    expect(bad({ position: [0, 0, 0], rotation: [0, 0] })).toThrow(RangeError);
    expect(bad({ position: [0, 0, 0], rotation: [0, 0, 0, 0] })).toThrow(RangeError);
    expect(bad({ position: ['0', 0, 0], rotation: [0, 0, 0] })).toThrow(RangeError);
    expect(bad({ position: new Array(3), rotation: [0, 0, 0] })).toThrow(RangeError);
    // eslint-disable-next-line no-sparse-arrays
    expect(bad({ position: [0, 0, 0], rotation: [0, , 0] })).toThrow(RangeError);
    expect(bad(null)).toThrow(RangeError);
    expect(root.getObjectByName('right hand prop')).toBeUndefined();
  });
});

/** A skinned avatar with a pelvis and a right hand, wrapped like a loaded one. */
function skinnedAvatar() {
  const scene = new Group();
  const pelvis = new Bone();
  pelvis.name = 'Bip01_Pelvis';
  const hand = new Bone();
  hand.name = 'Bip01_R_Hand';
  hand.position.set(0.3, 0.5, 0);
  const finger = new Bone();
  finger.name = 'Bip01_R_Finger2';
  finger.position.set(HAND_RIGS.female.length, 0, 0);
  hand.add(finger);
  pelvis.add(hand);
  const geometry = new BoxGeometry(0.1, 0.1, 0.1);
  const count = geometry.attributes.position!.count;
  geometry.setAttribute('skinIndex', new BufferAttribute(new Uint16Array(count * 4), 4));
  geometry.setAttribute(
    'skinWeight',
    new BufferAttribute(
      new Float32Array(count * 4).map((_, i) => (i % 4 ? 0 : 1)),
      4,
    ),
  );
  const mesh = new SkinnedMesh(geometry);
  mesh.name = 'Body';
  scene.add(pelvis, mesh);
  scene.updateMatrixWorld(true);
  mesh.bind(new Skeleton([pelvis, hand, finger]));
  return avatarFromGltf({ scene });
}

describe('attachToHand and Avatar.clone', () => {
  it('leaves what the hand holds out of a clone, and the clone still animates', () => {
    const avatar = skinnedAvatar();
    const phone = new Mesh(new BoxGeometry(0.07, 0.14, 0.008));
    attachToHand(avatar, phone, 'right', 'phone');
    const copy = avatar.clone();
    expect(copy.scene.getObjectByName('right hand prop')).toBeUndefined();
    let meshes = 0;
    copy.scene.traverse((o) => ((o as Mesh).isMesh ? (meshes += 1) : 0));
    expect(meshes).toBe(1); // the body only
    expect(phone.parent?.name).toBe('right hand prop');
    expect(avatar.scene.getObjectByName('right hand prop')).toBeDefined();
    expect(copy.skinnedMeshes).toHaveLength(1);
    expect(copy.getBone('Bip01 R Hand')).not.toBe(avatar.getBone('Bip01 R Hand'));

    // the clone animates its own hand, and a phone attached to it follows
    const turn = new Quaternion().setFromAxisAngle(new Vector3(0, 0, 1), Math.PI / 2);
    const clip = new AnimationClip('turn', 1, [
      new QuaternionKeyframeTrack('Bip01_R_Hand.quaternion', [0, 1], [...turn.toArray(), ...turn.toArray()]),
    ]);
    const animator = new AvatarAnimator(copy);
    animator.play(clip, { fade: 0 });
    animator.update(0.5);
    const own = new Object3D();
    attachToHand(copy, own, 'right');
    copy.scene.updateMatrixWorld(true);
    expect(copy.getBone('Bip01 R Hand')!.quaternion.angleTo(turn)).toBeLessThan(1e-3);
    const hand = copy.getBone('Bip01 R Hand')!;
    close(own.getWorldPosition(new Vector3()), new Vector3(...HAND_RIGS.female.palm).applyMatrix4(hand.matrixWorld));
    expect(avatar.getBone('Bip01 R Hand')!.quaternion.angleTo(turn)).toBeGreaterThan(1);
  });
});

describe('clipProps', () => {
  it('names the hand and the grip for the five clips that mime holding something', () => {
    expect(clipProps('phone_talk')).toEqual([{ hand: 'right', grip: 'phone' }]);
    expect(clipProps('phone_text')).toEqual([{ hand: 'right', grip: 'phone_screen' }]);
    expect(clipProps('drink')).toEqual([{ hand: 'right', grip: 'cup' }]);
    expect(clipProps('newspaper')).toEqual([{ hand: 'left', grip: 'paper' }]);
    expect(clipProps(new AnimationClip('work_table', 1, []))).toEqual([{ hand: 'right', grip: 'pen' }]);
    expect(Object.keys(CLIP_PROPS)).toHaveLength(5);
    for (const props of Object.values(CLIP_PROPS)) {
      for (const { grip } of props) expect(Object.hasOwn(HAND_GRIPS, grip)).toBe(true);
    }
  });

  it('is empty for every other clip', () => {
    expect(clipProps('walk')).toEqual([]);
    expect(clipProps('constructor')).toEqual([]);
    expect(clipProps(new AnimationClip('idle', 1, []))).toEqual([]);
  });
});
