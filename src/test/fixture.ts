import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { avatarFromGltf, type Avatar } from '../lib/index.js';

/**
 * A tiny Biped-like avatar, built as a GLB in memory:
 *
 *   Armature (rotated -90° about X: its local Z points up, as in 3ds Max)
 *     Bip01 → Bip01 Pelvis → Bip01 Spine
 *     Body (skinned, face shapes: AK_25_JawOpen, Body_Only)
 *     Head (skinned, face shapes: AK_25_JawOpen, AK_09_EyeBlinkLeft)
 */
export const FIXTURE_BONES = ['Bip01', 'Bip01 Pelvis', 'Bip01 Spine'] as const;

interface Accessor {
  bufferView: number;
  componentType: number;
  count: number;
  type: string;
  min?: number[];
  max?: number[];
}

/**
 * With `bip01AsArmature`, the layout the current converter writes: the
 * armature node is named `Bip01` and is not a bone; the bones start at
 * `Bip01 Pelvis` (Bip01 Pelvis → Bip01 Spine → Bip01 Neck).
 *
 * With `clipExtras`, the file carries two clips as the animation build
 * writes them: `walk` and `wave`, each with its info in the glTF extras.
 *
 * With `meshoptCompressed`, the file declares `EXT_meshopt_compression`
 * as required and marks the first buffer view as compressed, so a
 * GLTFLoader without a meshopt decoder refuses it. The bytes are the
 * plain fixture's; nothing ever decodes them.
 */
export function buildFixtureGlb({
  bip01AsArmature = false,
  clipExtras = false,
  meshoptCompressed = false,
} = {}): ArrayBuffer {
  const chunks: Uint8Array[] = [];
  const bufferViews: {
    buffer: 0;
    byteOffset: number;
    byteLength: number;
    extensions?: Record<string, unknown>;
  }[] = [];
  const accessors: Accessor[] = [];
  let offset = 0;

  const add = (
    data: Float32Array | Uint8Array,
    componentType: number,
    type: string,
    count: number,
    bounds = false,
  ): number => {
    const bytes = new Uint8Array(data.buffer, data.byteOffset, data.byteLength);
    const padded = new Uint8Array(Math.ceil(bytes.length / 4) * 4);
    padded.set(bytes);
    chunks.push(padded);
    bufferViews.push({ buffer: 0, byteOffset: offset, byteLength: bytes.length });
    offset += padded.length;
    const accessor: Accessor = { bufferView: bufferViews.length - 1, componentType, count, type };
    if (bounds && data instanceof Float32Array) {
      const min = [Infinity, Infinity, Infinity];
      const max = [-Infinity, -Infinity, -Infinity];
      for (let i = 0; i < data.length; i++) {
        const axis = i % 3;
        min[axis] = Math.min(min[axis] ?? 0, data[i] ?? 0);
        max[axis] = Math.max(max[axis] ?? 0, data[i] ?? 0);
      }
      accessor.min = min;
      accessor.max = max;
    }
    accessors.push(accessor);
    return accessors.length - 1;
  };
  const FLOAT = 5126;
  const UBYTE = 5121;

  const triangle = (y: number) => new Float32Array([0, y, 0, 0.1, y, 0, 0, y + 0.1, 0]);
  const delta = (d: number) => new Float32Array([0, d, 0, 0, d, 0, 0, d, 0]);
  const joints = add(new Uint8Array([0, 0, 0, 0, 1, 0, 0, 0, 2, 0, 0, 0]), UBYTE, 'VEC4', 3);
  const weights = add(new Float32Array([1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0]), FLOAT, 'VEC4', 3);

  const bodyPos = add(triangle(0), FLOAT, 'VEC3', 3, true);
  const headPos = add(triangle(1.6), FLOAT, 'VEC3', 3, true);
  const t1 = add(delta(0.01), FLOAT, 'VEC3', 3, true);
  const t2 = add(delta(0.02), FLOAT, 'VEC3', 3, true);
  const t3 = add(delta(0.03), FLOAT, 'VEC3', 3, true);
  const t4 = add(delta(0.04), FLOAT, 'VEC3', 3, true);
  const identity = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
  const ibm = add(new Float32Array([...identity, ...identity, ...identity]), FLOAT, 'MAT4', 3);

  // one moving track (node 2's translation), shared by both clips
  const clipTimes = add(new Float32Array([0, 1]), FLOAT, 'SCALAR', 2);
  const clipValues = add(new Float32Array([0, 0, 0.1, 0, 0.5, 0.1]), FLOAT, 'VEC3', 2);
  const timesAccessor = accessors[clipTimes];
  if (timesAccessor) Object.assign(timesAccessor, { min: [0], max: [1] });
  const clip = (name: string, extras: Record<string, unknown>) => ({
    name,
    extras,
    samplers: [{ input: clipTimes, output: clipValues, interpolation: 'LINEAR' }],
    channels: [{ sampler: 0, target: { node: 2, path: 'translation' } }],
  });

  if (meshoptCompressed) {
    const first = bufferViews[0];
    if (first) {
      first.extensions = {
        EXT_meshopt_compression: {
          buffer: 0,
          byteOffset: 0,
          byteLength: first.byteLength,
          byteStride: 4,
          count: 3,
          mode: 'ATTRIBUTES',
        },
      };
    }
  }

  const s = Math.SQRT1_2;
  const names = bip01AsArmature
    ? ['Bip01', 'Bip01 Pelvis', 'Bip01 Spine', 'Bip01 Neck']
    : ['Armature', 'Bip01', 'Bip01 Pelvis', 'Bip01 Spine'];
  const json = {
    asset: { version: '2.0', generator: 'rocketbox-threejs test fixture' },
    ...(meshoptCompressed
      ? { extensionsUsed: ['EXT_meshopt_compression'], extensionsRequired: ['EXT_meshopt_compression'] }
      : {}),
    scene: 0,
    scenes: [{ nodes: [0] }],
    nodes: [
      { name: names[0], rotation: [-s, 0, 0, s], children: [1, 4, 5] },
      { name: names[1], translation: [0, 0, 1], children: [2] },
      { name: names[2], translation: [0, 0, 0.1], children: [3] },
      { name: names[3], translation: [0, 0, 0.2] },
      { name: 'Body', mesh: 0, skin: 0 },
      { name: 'Head', mesh: 1, skin: 0 },
    ],
    skins: [{ joints: [1, 2, 3], inverseBindMatrices: ibm, skeleton: 1 }],
    materials: [{ name: 'BodyMat' }, { name: 'HeadMat' }],
    meshes: [
      {
        name: 'Body',
        primitives: [
          {
            attributes: { POSITION: bodyPos, JOINTS_0: joints, WEIGHTS_0: weights },
            targets: [{ POSITION: t1 }, { POSITION: t2 }],
            material: 0,
          },
        ],
        weights: [0, 0],
        extras: { targetNames: ['AK_25_JawOpen', 'Body_Only'] },
      },
      {
        name: 'Head',
        primitives: [
          {
            attributes: { POSITION: headPos, JOINTS_0: joints, WEIGHTS_0: weights },
            targets: [{ POSITION: t3 }, { POSITION: t4 }],
            material: 1,
          },
        ],
        weights: [0, 0],
        extras: { targetNames: ['AK_25_JawOpen', 'AK_09_EyeBlinkLeft'] },
      },
    ],
    ...(clipExtras
      ? {
          animations: [
            clip('walk', {
              category: 'walk',
              loop: true,
              rootMotion: 'xy',
              speed: 1.25,
              source: 'f_walk_neutral_01',
              start: { position: [0, 0.9167, 0], yaw: -0.0524 },
              end: { position: [0, 0.9167, 1.4565], yaw: -0.0524 },
            }),
            clip('wave', {
              category: 'actions',
              loop: false,
              rootMotion: 'none',
              speed: null,
              source: 'f_wave_01',
              start: { position: [0, 0.9194, 0], yaw: 0 },
              end: null,
            }),
          ],
        }
      : {}),
    accessors,
    bufferViews,
    buffers: [{ byteLength: offset }],
  };

  const bin = new Uint8Array(offset);
  let at = 0;
  for (const chunk of chunks) {
    bin.set(chunk, at);
    at += chunk.length;
  }
  const jsonBytes = new TextEncoder().encode(JSON.stringify(json));
  const jsonLength = Math.ceil(jsonBytes.length / 4) * 4;
  const total = 12 + 8 + jsonLength + 8 + bin.length;
  const glb = new ArrayBuffer(total);
  const view = new DataView(glb);
  const bytes = new Uint8Array(glb);
  view.setUint32(0, 0x46546c67, true); // "glTF"
  view.setUint32(4, 2, true);
  view.setUint32(8, total, true);
  view.setUint32(12, jsonLength, true);
  view.setUint32(16, 0x4e4f534a, true); // "JSON"
  bytes.fill(0x20, 20, 20 + jsonLength);
  bytes.set(jsonBytes, 20);
  const binStart = 20 + jsonLength;
  view.setUint32(binStart, bin.length, true);
  view.setUint32(binStart + 4, 0x004e4942, true); // "BIN\0"
  bytes.set(bin, binStart + 8);
  return glb;
}

export async function loadFixture(options: { bip01AsArmature?: boolean } = {}): Promise<Avatar> {
  const gltf = await new GLTFLoader().parseAsync(buildFixtureGlb(options), '');
  return avatarFromGltf(gltf);
}
