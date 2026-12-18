import { AnimationMixer } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { expect, it } from 'vitest';
import { AvatarAnimator, scaleRootMotion } from '../lib/index.js';

const data = new Float32Array([
  0,
  1,
  // in-tangent, value, out-tangent, then the same for the second key.
  0,
  0,
  0,
  0,
  0,
  0,
  0,
  1,
  0,
  0,
  0,
  0,
  0,
  0,
  0,
  0,
  0,
  0,
  Math.SQRT1_2,
  Math.SQRT1_2,
  0,
  0,
  0,
  0,
  0,
  0,
  0,
  0,
  0,
  0,
  0,
  0,
  0,
  0,
  0,
  0,
  2,
  4,
  6,
  0,
  0,
  0,
]);
const gltf = {
  asset: { version: '2.0' },
  scene: 0,
  scenes: [{ nodes: [0] }],
  nodes: [{ name: 'Bip01', children: [1] }, { name: 'Bip01 Pelvis', children: [2] }, { name: 'Bip01 Spine' }],
  buffers: [{ byteLength: data.byteLength }],
  bufferViews: [
    { buffer: 0, byteOffset: 0, byteLength: 8 },
    { buffer: 0, byteOffset: 8, byteLength: 96 },
    { buffer: 0, byteOffset: 104, byteLength: 72 },
  ],
  accessors: [
    { bufferView: 0, componentType: 5126, count: 2, type: 'SCALAR', min: [0], max: [1] },
    { bufferView: 1, componentType: 5126, count: 6, type: 'VEC4' },
    { bufferView: 2, componentType: 5126, count: 6, type: 'VEC3' },
  ],
  animations: [
    {
      samplers: [
        { input: 0, output: 1, interpolation: 'CUBICSPLINE' },
        { input: 0, output: 2, interpolation: 'CUBICSPLINE' },
      ],
      channels: [
        { sampler: 0, target: { node: 2, path: 'rotation' } },
        { sampler: 1, target: { node: 1, path: 'translation' } },
      ],
    },
  ],
};
function load(keys = data) {
  const json = new TextEncoder().encode(JSON.stringify(gltf));
  const jsonLength = Math.ceil(json.length / 4) * 4;
  const binOffset = 20 + jsonLength;
  const buffer = new ArrayBuffer(binOffset + 8 + data.byteLength);
  const header = new DataView(buffer);
  for (const [offset, value] of [
    [0, 0x46546c67],
    [4, 2],
    [8, buffer.byteLength],
    [12, jsonLength],
    [16, 0x4e4f534a],
    [binOffset, data.byteLength],
    [binOffset + 4, 0x004e4942],
  ] as const)
    header.setUint32(offset, value, true);
  new Uint8Array(buffer, 20, jsonLength).fill(0x20);
  new Uint8Array(buffer, 20, json.length).set(json);
  new Float32Array(buffer, binOffset + 8).set(keys);
  return new GLTFLoader().parseAsync(buffer, '');
}

it('binds a GLTFLoader cubic rotation with the same pose as the plain mixer', async () => {
  const plain = await load();
  const bound = await load();
  const mixer = new AnimationMixer(plain.scene);
  mixer.clipAction(plain.animations[0]!).play();
  mixer.update(0.5);
  const animator = new AvatarAnimator(bound.scene, { fade: 0 });
  animator.play(bound.animations[0]!);
  animator.update(0.5);
  const original = plain.scene.getObjectByName('Bip01_Spine')!.quaternion;
  const actual = bound.scene.getObjectByName('Bip01_Spine')!.quaternion;
  expect(original.z).toBeCloseTo(0.382683);
  expect(actual.toArray()).toEqual(original.toArray());
});

it('fits cubic pelvis translation without losing the spline', async () => {
  const plain = await load();
  const fit = await load();
  const mixer = new AnimationMixer(plain.scene);
  mixer.clipAction(plain.animations[0]!).play();
  mixer.update(0.5);
  const fitMixer = new AnimationMixer(fit.scene);
  fitMixer.clipAction(scaleRootMotion(fit.animations[0]!, 2)).play();
  fitMixer.update(0.5);
  const original = plain.scene.getObjectByName('Bip01_Pelvis')!.position;
  expect(original.toArray()).toEqual([1, 2, 3]);
  expect(fit.scene.getObjectByName('Bip01_Pelvis')!.position.toArray()).toEqual([2, 4, 6]);
});

it('keeps the first horizontal position and removes horizontal cubic tangents in place', async () => {
  const keys = data.slice();
  keys.set([0, 0, 0, 3, 0, 5, 8, 0, 4, 4, 0, 8, 5, 4, 11, 0, 0, 0], 26);
  const rig = await load(keys);
  const clip = rig.animations[0]!;
  const source = clip.tracks.find((track) => track.name.endsWith('.position'))!;
  const before = source.values.slice();
  const animator = new AvatarAnimator(rig.scene, { rootBone: 'Bip01 Pelvis', fade: 0, inPlace: true });
  animator.play(clip);
  animator.update(0.5);
  expect(rig.scene.getObjectByName('Bip01_Pelvis')!.position.toArray()).toEqual([3, 2, 5]);
  expect(source.values).toEqual(before);
});
