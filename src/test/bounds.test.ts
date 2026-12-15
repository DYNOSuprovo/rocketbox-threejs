import {
  AnimationClip,
  Box3,
  Frustum,
  Group,
  Matrix4,
  type Object3D,
  PerspectiveCamera,
  Quaternion,
  QuaternionKeyframeTrack,
  Raycaster,
  type SkinnedMesh,
  Vector3,
  VectorKeyframeTrack,
} from 'three';
import { describe, expect, it } from 'vitest';
import { type Avatar, AvatarAnimator } from '../lib/index.js';
import { loadFixture } from './fixture.js';

const q = (angle: number) => new Quaternion().setFromAxisAngle(new Vector3(0, 0, 1), angle).toArray();

/** A walk that travels: the root goes 2 units along local X and 1 along local Y, and stays there. */
function walkClip(): AnimationClip {
  return new AnimationClip('walk', 1, [
    new VectorKeyframeTrack('Bip01.position', [0, 0.5, 1], [0, 0, 1, 1, 0.5, 1.1, 2, 1, 1]),
    new QuaternionKeyframeTrack('Bip01 Spine.quaternion', [0, 1], [...q(0), ...q(1)]),
  ]);
}

/** Where the skin puts a vertex now, in world space. */
function vertexWorld(mesh: SkinnedMesh, index: number): Vector3 {
  return mesh.getVertexPosition(index, new Vector3()).applyMatrix4(mesh.matrixWorld);
}

function pose(avatar: Avatar): void {
  avatar.scene.updateMatrixWorld(true);
  for (const mesh of avatar.skinnedMeshes) mesh.skeleton.update();
}

/** A 30° camera 6 units beside the avatar's vertices, looking at their middle; and its frustum. */
function sideFrustum(avatar: Avatar): Frustum {
  pose(avatar);
  const middle = new Vector3();
  let count = 0;
  for (const mesh of avatar.skinnedMeshes) {
    for (let i = 0; i < mesh.geometry.getAttribute('position').count; i++, count++) middle.add(vertexWorld(mesh, i));
  }
  middle.divideScalar(count);
  const camera = new PerspectiveCamera(30, 1, 0.05, 100);
  camera.position.copy(middle).add(new Vector3(0, 0, 6));
  camera.lookAt(middle);
  camera.updateMatrixWorld(true);
  return new Frustum().setFromProjectionMatrix(
    new Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse),
  );
}

/** What the renderer asks for every mesh it is about to draw. */
function drawn(avatar: Avatar, frustum: Frustum): boolean[] {
  return avatar.skinnedMeshes.map((mesh) => frustum.intersectsObject(mesh));
}

describe('AvatarAnimator bounds', () => {
  it.each([false, true])(
    'a walk that travels stays inside a side camera (Bip01 as armature: %s)',
    async (bip01AsArmature) => {
      const avatar = await loadFixture({ bip01AsArmature });
      const animator = new AvatarAnimator(avatar, { fade: 0 });
      // the first frame, at rest: three takes a skinned mesh's bounding sphere here
      expect(drawn(avatar, sideFrustum(avatar))).toEqual([true, true]);
      animator.play(walkClip(), { loop: false });
      animator.update(1);
      expect(avatar.scene.getObjectByName('Bip01')?.position.toArray()).toEqual([2, 1, 1]);
      expect(drawn(avatar, sideFrustum(avatar))).toEqual([true, true]);
    },
  );

  it('without the bounds, three keeps the spheres of the first frame and culls the avatar', async () => {
    const avatar = await loadFixture();
    const animator = new AvatarAnimator(avatar, { fade: 0, bounds: false });
    expect(avatar.skinnedMeshes.map((mesh) => mesh.boundingSphere)).toEqual([null, null]);
    expect(drawn(avatar, sideFrustum(avatar))).toEqual([true, true]);
    animator.play(walkClip(), { loop: false });
    animator.update(1);
    // the body's sphere stayed where the walk began
    expect(drawn(avatar, sideFrustum(avatar))).toContain(false);
  });

  it('follows an avatar that is moved, turned and scaled as a whole', async () => {
    const avatar = await loadFixture();
    avatar.scene.position.set(30, 2, -10);
    avatar.scene.rotation.y = 1;
    avatar.scene.scale.setScalar(2.5);
    const animator = new AvatarAnimator(avatar, { fade: 0 });
    expect(drawn(avatar, sideFrustum(avatar))).toEqual([true, true]);
    animator.play(walkClip(), { loop: false });
    animator.update(1);
    expect(drawn(avatar, sideFrustum(avatar))).toEqual([true, true]);
  });

  it.each([false, true])('holds every vertex in every pose (Bip01 as armature: %s)', async (bip01AsArmature) => {
    const avatar = await loadFixture({ bip01AsArmature });
    const animator = new AvatarAnimator(avatar);
    const bones: Object3D[] = [...(avatar.skeleton?.bones ?? [])];
    const root = avatar.scene.getObjectByName('Bip01');
    if (root && !bones.includes(root)) bones.push(root);
    // a fixed sequence, so a failure repeats
    let seed = 7;
    const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const vertex = new Vector3();
    let worst = 0;
    for (let round = 0; round < 200; round++) {
      for (const bone of bones) {
        bone.quaternion.set(random() - 0.5, random() - 0.5, random() - 0.5, random() - 0.5).normalize();
      }
      root?.position.set(random() * 8 - 4, random() * 8 - 4, random() * 8 - 4);
      animator.update(0);
      pose(avatar);
      for (const mesh of avatar.skinnedMeshes) {
        const sphere = mesh.boundingSphere;
        expect(sphere).not.toBeNull();
        for (let i = 0; i < mesh.geometry.getAttribute('position').count; i++) {
          mesh.getVertexPosition(i, vertex);
          worst = Math.max(worst, vertex.distanceTo(sphere.center) / sphere.radius);
        }
      }
    }
    expect(worst).toBeLessThanOrEqual(1);
    expect(worst).toBeGreaterThan(0.5); // and the spheres are no larger than they need to be
  });

  it('a Raycaster finds the avatar where the walk took it', async () => {
    const avatar = await loadFixture();
    const animator = new AvatarAnimator(avatar, { fade: 0 });
    const [body] = avatar.skinnedMeshes;
    if (!body) throw new Error('no mesh');
    const target = () => {
      pose(avatar);
      const middle = new Vector3();
      for (let i = 0; i < 3; i++) middle.add(vertexWorld(body, i));
      return middle.divideScalar(3);
    };
    const hits = () => {
      const aim = target();
      const from = aim.clone().add(new Vector3(0.3, 0.2, 5));
      return new Raycaster(from, aim.sub(from).normalize()).intersectObject(body).length;
    };
    // what a viewer does to frame an avatar: three computes each mesh's boundingBox here, in this pose,
    // and SkinnedMesh.raycast turns a ray away on a box once there is one
    pose(avatar);
    expect(new Box3().setFromObject(avatar.scene).isEmpty()).toBe(false);
    expect(body.boundingBox).not.toBeNull();
    expect(hits()).toBe(1); // three takes the sphere here when the animator does not keep it
    animator.play(walkClip(), { loop: false });
    animator.update(1);
    expect(hits()).toBe(1);
  });

  it('a box three computed is dropped, so the next one is taken in the pose of the moment', async () => {
    const avatar = await loadFixture();
    const animator = new AvatarAnimator(avatar, { fade: 0 });
    pose(avatar);
    const before = new Box3().setFromObject(avatar.scene);
    animator.play(walkClip(), { loop: false });
    animator.update(1);
    expect(avatar.skinnedMeshes.map((mesh) => mesh.boundingBox)).toEqual([null, null]);
    pose(avatar);
    const after = new Box3().setFromObject(avatar.scene).expandByScalar(1e-6);
    for (const mesh of avatar.skinnedMeshes) {
      for (let i = 0; i < 3; i++) {
        expect(after.containsPoint(vertexWorld(mesh, i))).toBe(true);
        expect(before.containsPoint(vertexWorld(mesh, i))).toBe(false);
      }
    }
    // left alone without the bounds
    const other = await loadFixture();
    const plain = new AvatarAnimator(other, { fade: 0, bounds: false });
    new Box3().setFromObject(other.scene);
    plain.update(1);
    expect(other.skinnedMeshes.every((mesh) => mesh.boundingBox !== null)).toBe(true);
  });

  /** The worst vertex distance / sphere radius over 200 random poses. */
  const worstOver = (avatar: Avatar, animator: AvatarAnimator): number => {
    const bones: Object3D[] = [...(avatar.skeleton?.bones ?? [])];
    const root = avatar.scene.getObjectByName('Bip01');
    if (root && !bones.includes(root)) bones.push(root);
    let seed = 11;
    const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const vertex = new Vector3();
    let worst = 0;
    for (let round = 0; round < 200; round++) {
      for (const bone of bones) {
        bone.quaternion.set(random() - 0.5, random() - 0.5, random() - 0.5, random() - 0.5).normalize();
      }
      animator.update(0);
      pose(avatar);
      for (const mesh of avatar.skinnedMeshes) {
        for (let i = 0; i < mesh.geometry.getAttribute('position').count; i++) {
          mesh.getVertexPosition(i, vertex);
          worst = Math.max(worst, vertex.distanceTo(mesh.boundingSphere.center) / mesh.boundingSphere.radius);
        }
      }
    }
    return worst;
  };

  it.each([
    ['Bip01', false],
    ['Bip01', true],
    ['Bip01 Pelvis', false],
    ['Bip01 Pelvis', true],
  ])(
    'grows with a scale set on %s after the animator is made (Bip01 as armature: %s)',
    async (name, bip01AsArmature) => {
      const avatar = await loadFixture({ bip01AsArmature });
      const animator = new AvatarAnimator(avatar);
      expect(worstOver(avatar, animator)).toBeLessThanOrEqual(1);
      const node = avatar.scene.getObjectByName(name.replace(' ', '_')) ?? avatar.scene.getObjectByName(name);
      if (!node) throw new Error(`no ${name}`);
      node.scale.setScalar(2.5);
      const worst = worstOver(avatar, animator);
      expect(worst).toBeLessThanOrEqual(1);
      expect(worst).toBeGreaterThan(0.4);
    },
  );

  it('a clone with another Bip01 scale gets a radius of its own from the shared measure', async () => {
    const avatar = await loadFixture({ bip01AsArmature: true });
    const first = new AvatarAnimator(avatar); // measures the reach, which the clone reuses
    const copy = avatar.clone();
    copy.scene.getObjectByName('Bip01')?.scale.setScalar(3);
    const second = new AvatarAnimator(copy);
    expect(worstOver(copy, second)).toBeLessThanOrEqual(1);
    expect(worstOver(avatar, first)).toBeLessThanOrEqual(1);
    const [mesh] = avatar.skinnedMeshes;
    const [copied] = copy.skinnedMeshes;
    // in the world: the meshes hang under Bip01, so their own space is scaled with it
    const worldRadius = (m: SkinnedMesh | undefined) =>
      m ? m.boundingSphere.radius * m.matrixWorld.getMaxScaleOnAxis() : NaN;
    expect(worldRadius(copied)).toBeCloseTo(worldRadius(mesh) * 3, 5);
  });

  it('gives each clone its own spheres', async () => {
    const avatar = await loadFixture();
    const copy = avatar.clone();
    const first = new AvatarAnimator(avatar, { fade: 0 });
    const second = new AvatarAnimator(copy, { fade: 0 });
    second.play(walkClip(), { loop: false });
    second.update(1);
    first.update(1);
    const [mesh] = avatar.skinnedMeshes;
    const [copied] = copy.skinnedMeshes;
    expect(copied?.boundingSphere).not.toBe(mesh?.boundingSphere);
    expect(copied?.boundingSphere.radius).toBeCloseTo(mesh?.boundingSphere.radius ?? NaN, 6);
    expect(copied?.boundingSphere.center.distanceTo(mesh?.boundingSphere.center ?? new Vector3())).toBeGreaterThan(2);
    expect(drawn(copy, sideFrustum(copy))).toEqual([true, true]);
  });

  it.each(['avatar', 'parent'])(
    'an animator made at scale 0 on the %s measures once the scale is back, clones included',
    async (where) => {
      const control = await loadFixture();
      new AvatarAnimator(control);
      const radii = control.skinnedMeshes.map((mesh) => mesh.boundingSphere.radius);
      expect(radii.every((radius) => radius > 0)).toBe(true);

      const avatar = await loadFixture();
      const parent = new Group();
      parent.add(avatar.scene);
      const scaled = where === 'parent' ? parent : avatar.scene;
      scaled.scale.setScalar(0);
      const animator = new AvatarAnimator(avatar);
      animator.update(0);
      // a clone made while the scale is still 0 shares the geometries, so a
      // reach of 0 cached now would poison it too
      const copy = avatar.clone();
      if (where === 'parent') parent.add(copy.scene);
      const copyAnimator = new AvatarAnimator(copy);

      scaled.scale.setScalar(1);
      // the clone copied the scene's scale 0; restoring the avatar does not restore it
      if (where === 'avatar') copy.scene.scale.setScalar(1);
      copyAnimator.update(0.016);
      animator.update(0.016);
      for (const radiiOf of [avatar, copy]) {
        radiiOf.skinnedMeshes.forEach((mesh, index) => {
          expect(mesh.boundingSphere.radius).toBeCloseTo(radii[index] ?? NaN, 6);
        });
      }
    },
  );

  it('an avatar growing back one axis at a time keeps the full radii', async () => {
    const control = await loadFixture();
    new AvatarAnimator(control);
    const radii = control.skinnedMeshes.map((mesh) => mesh.boundingSphere.radius);

    const avatar = await loadFixture();
    avatar.scene.scale.set(1, 0, 1);
    const animator = new AvatarAnimator(avatar);
    // y grows from 0 to 1 over a second: the reach measured on the first
    // frame, while the body is still flat, must not be the flat one
    for (let frame = 1; frame <= 60; frame++) {
      avatar.scene.scale.y = frame / 60;
      animator.update(1 / 60);
    }
    avatar.skinnedMeshes.forEach((mesh, index) => {
      expect(mesh.boundingSphere.radius).toBeCloseTo(radii[index] ?? NaN, 6);
    });
  });

  it('dispose hands the spheres back to three', async () => {
    const avatar = await loadFixture();
    const animator = new AvatarAnimator(avatar);
    expect(avatar.skinnedMeshes.every((mesh) => mesh.boundingSphere !== null)).toBe(true);
    animator.dispose();
    expect(avatar.skinnedMeshes.map((mesh) => mesh.boundingSphere)).toEqual([null, null]);
  });
});
