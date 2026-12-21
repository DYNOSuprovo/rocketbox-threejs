import { DataTexture, type Material, type Mesh, MeshStandardMaterial, Scene, type SkinnedMesh, Texture } from 'three';
import type { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { clone as cloneSkinned } from 'three/addons/utils/SkeletonUtils.js';
import { describe, expect, it, vi } from 'vitest';
import { Avatar, type AvatarLodLevel, avatarFromGltf, avatarUrl, boneKey, loadAvatar } from '../lib/index.js';
import { buildFixtureGlb, FIXTURE_BONES, loadFixture } from './fixture.js';

describe('avatarUrl', () => {
  it.each([' ', '   ', '\t', '\n'])('refuses an id that is only whitespace: %j', (id) => {
    expect(() => avatarUrl({ id })).toThrow(/non-empty avatar id/i);
  });

  it.each([
    ['Male_Adult_05.low.glb', '{ id: "Male_Adult_05", lod: "low" }'],
    ['X.mid.glb', '{ id: "X", lod: "mid" }'],
    ['X.HIGH.GLB', '{ id: "X", lod: "high" }'],
    ['X.full.glb', '{ id: "X", lod: "full" }'],
    ['X.glb', '{ id: "X" }'],
    ['X.GLB', '{ id: "X" }'],
    ['X.mid.glb ', '{ id: "X", lod: "mid" }'],
    [' X.low.glb\n', '{ id: "X", lod: "low" }'],
    ['.glb', '{ id: "Female_Adult_01" }'],
  ])('refuses the file name %j and says to pass %s', (id, suggestion) => {
    expect(() => avatarUrl({ id })).toThrow(
      `${JSON.stringify(id)} is a file name, not an avatar id; pass ${suggestion}`,
    );
  });

  it('keeps an id that only contains .glb', () => {
    expect(avatarUrl({ id: 'X.glb.backup' })).toBe('X.glb.backup.mid.glb');
  });

  it('refuses an empty id', () => {
    expect(() => avatarUrl({ id: '' })).toThrow(/id/i);
  });

  it('keeps the query and fragment after the file name', () => {
    expect(avatarUrl({ id: 'Name', baseUrl: '/avatars?token=1' })).toBe('/avatars/Name.mid.glb?token=1');
    expect(avatarUrl({ id: 'A b', baseUrl: 'https://x.test/a/?v=2#mesh' })).toBe(
      'https://x.test/a/A%20b.mid.glb?v=2#mesh',
    );
  });

  it('builds <base>/<id>.<lod>.glb', () => {
    expect(avatarUrl({ id: 'Male_Adult_01' })).toBe('Male_Adult_01.mid.glb');
    expect(avatarUrl({ id: 'Male_Adult_01', lod: 'low', baseUrl: '/avatars' })).toBe('/avatars/Male_Adult_01.low.glb');
    expect(avatarUrl({ id: 'A b', lod: 'mid', baseUrl: 'https://x.test/a/' })).toBe('https://x.test/a/A%20b.mid.glb');
    expect(avatarUrl({ id: 'Male_Adult_01', lod: 'full' })).toBe('Male_Adult_01.full.glb');
    expect(() => avatarUrl({ id: 'Male_Adult_01', lod: 'medium' as AvatarLodLevel })).toThrow(/unknown level "medium"/);
    expect(avatarUrl({ id: 'Male_Adult_01', lod: 'high', baseUrl: '/a' })).toBe('/a/Male_Adult_01.high.glb');
  });
});

describe('boneKey', () => {
  it('matches Biped names however they were written', () => {
    expect(boneKey('Bip01 L Thigh')).toBe(boneKey('Bip01_L_Thigh'));
    expect(boneKey('Armature|Bip01 Pelvis')).toBe('bip01 pelvis');
    expect(boneKey('Bip01 Head')).not.toBe(boneKey('Bip01 HeadNub'));
  });
});

describe('loadAvatar', () => {
  it('suggests { id } when a bare name fails to load', async () => {
    const cause = new SyntaxError('Unexpected token \'<\', "<!doctype "... is not valid JSON');
    const loader = { loadAsync: vi.fn().mockRejectedValue(cause) } as unknown as GLTFLoader;
    const error = await loadAvatar('Female_Adult_01', { loader }).catch((e: unknown) => e);

    expect((error as Error).message).toContain('could not load Female_Adult_01');
    expect((error as Error).message).toContain(
      "Female_Adult_01 looks like an avatar id: pass { id: 'Female_Adult_01', baseUrl } or avatarUrl(...)",
    );
    expect((error as Error).cause).toBe(cause);
  });

  it('does not suggest { id } for a file path', async () => {
    const cause = new SyntaxError('Unexpected token \'<\', "<!doctype "... is not valid JSON');
    const loader = { loadAsync: vi.fn().mockRejectedValue(cause) } as unknown as GLTFLoader;
    const error = await loadAvatar('./avatars/Female_Adult_01.mid.glb', { loader }).catch((e: unknown) => e);

    expect((error as Error).message).toContain('could not load ./avatars/Female_Adult_01.mid.glb');
    expect((error as Error).message).not.toContain('looks like an avatar id');
    expect((error as Error).cause).toBe(cause);
  });

  it('gives no { id } hint for a blank string, which avatarUrl would refuse', async () => {
    const loader = { loadAsync: vi.fn().mockRejectedValue(new Error('404')) } as unknown as GLTFLoader;
    const error = await loadAvatar('  ', { loader }).catch((e: unknown) => e);

    expect((error as Error).message).not.toContain('looks like an avatar id');
  });

  it('leaves an abort reason alone for a bare name', async () => {
    const controller = new AbortController();
    const reason = new Error('stopped');
    const loader = {
      loadAsync: vi.fn(() => {
        controller.abort(reason);
        return Promise.reject(new Error('aborted'));
      }),
    } as unknown as GLTFLoader;
    const error = await loadAvatar('Female_Adult_01', { loader, signal: controller.signal }).catch((e: unknown) => e);

    expect(error).toBe(reason);
    expect(reason.message).toBe('stopped');
  });
  it('names the file and preserves the parse error when the host returns HTML', async () => {
    const cause = new SyntaxError('Unexpected token \'<\', "<!doctype "... is not valid JSON');
    const loader = { loadAsync: vi.fn().mockRejectedValue(cause) } as unknown as GLTFLoader;
    await expect(loadAvatar('/missing.glb', { loader })).rejects.toMatchObject({
      message: expect.stringMatching(/\/missing\.glb.*Check the path.*HTML, not a glTF/),
      cause,
    });
  });

  it('names the file and points at the path on a 404', async () => {
    const cause = new Error('fetch for "http://x.test/missing.glb" responded with 404: Not Found');
    const loader = { loadAsync: vi.fn().mockRejectedValue(cause) } as unknown as GLTFLoader;
    await expect(loadAvatar('http://x.test/missing.glb', { loader })).rejects.toMatchObject({
      message: expect.stringMatching(
        /http:\/\/x\.test\/missing\.glb.*Check the path: the server answered with an error/,
      ),
      cause,
    });
  });

  it('blames the loader, not the path, when it has no meshopt decoder', async () => {
    const cause = new Error('THREE.GLTFLoader: setMeshoptDecoder must be called before loading compressed files');
    const loader = { loadAsync: vi.fn().mockRejectedValue(cause) } as unknown as GLTFLoader;
    const error = await loadAvatar('/avatars/Female_Adult_01.low.glb', { loader }).catch((e: unknown) => e);
    expect(error).toMatchObject({ cause });
    expect((error as Error).message).toContain('/avatars/Female_Adult_01.low.glb');
    expect((error as Error).message).toMatch(/no meshopt decoder.*setMeshoptDecoder/);
    expect((error as Error).message).not.toMatch(/Check the path/);
  });

  it('blames the loader when a real GLTFLoader without a decoder meets a compressed file', async () => {
    const { GLTFLoader: Loader } = await import('three/addons/loaders/GLTFLoader.js');
    const real = new Loader(); // no meshopt decoder set
    const glb = buildFixtureGlb({ meshoptCompressed: true });
    const loader = { loadAsync: vi.fn(() => real.parseAsync(glb, '')) } as unknown as GLTFLoader;
    const error = await loadAvatar('/avatars/Female_Adult_01.low.glb', { loader }).catch((e: unknown) => e);
    expect((error as Error).message).toContain('/avatars/Female_Adult_01.low.glb');
    expect((error as Error).message).toMatch(/no meshopt decoder.*setMeshoptDecoder/);
    expect((error as Error).message).not.toMatch(/Check the path/);
    expect(((error as Error).cause as Error).message).toMatch(/setMeshoptDecoder/);
  });

  it('refuses an empty URL and a file with no meshes', async () => {
    const loadAsync = vi.fn().mockResolvedValue({ scene: new Scene(), animations: [] });
    const loader = { loadAsync } as unknown as GLTFLoader;
    await expect(loadAvatar('', { loader })).rejects.toThrow(/URL must not be empty/);
    expect(loadAsync).not.toHaveBeenCalled();
    await expect(loadAvatar('/animations/rocketbox-anims-female.glb', { loader })).rejects.toThrow(
      /rocketbox-anims-female\.glb contains no meshes/,
    );
  });

  it('refuses a valid glTF with no scene as containing no meshes', async () => {
    const loader = {
      loadAsync: vi.fn().mockResolvedValue({ animations: [] }),
    } as unknown as GLTFLoader;
    await expect(loadAvatar('/animations/clips-only.glb', { loader })).rejects.toThrow(
      /clips-only\.glb contains no meshes/,
    );
  });

  it('resolves an id to a URL and passes it to the loader', async () => {
    const { GLTFLoader: Loader } = await import('three/addons/loaders/GLTFLoader.js');
    const real = new Loader();
    const loadAsync = vi.fn((_url: string) => real.parseAsync(buildFixtureGlb(), ''));
    const loader = { loadAsync } as unknown as GLTFLoader;
    const avatar = await loadAvatar(
      { id: 'Female_Adult_01', lod: 'low', baseUrl: 'assets' },
      { loader, castShadow: true },
    );
    expect(loadAsync.mock.calls[0]?.[0]).toBe('assets/Female_Adult_01.low.glb');
    expect(avatar.skinnedMeshes.every((m) => m.castShadow)).toBe(true);
  });

  it('rejects an unknown level before loading', async () => {
    const loadAsync = vi.fn();
    const loader = { loadAsync } as unknown as GLTFLoader;
    await expect(loadAvatar({ id: 'Male_Adult_01', lod: 'tiny' as AvatarLodLevel }, { loader })).rejects.toThrow();
    expect(loadAsync).not.toHaveBeenCalled();
  });

  it('attaches the meshopt decoder to a custom GLTFLoader that lacks one', async () => {
    const { GLTFLoader: Loader } = await import('three/addons/loaders/GLTFLoader.js');
    const custom = new Loader();
    const spy = vi.spyOn(custom, 'setMeshoptDecoder');
    const glb = buildFixtureGlb();
    vi.spyOn(custom, 'loadAsync').mockImplementation(() => custom.parseAsync(glb, ''));
    const avatar = await loadAvatar('/avatars/Female_Adult_01.low.glb', { loader: custom });
    expect(spy).toHaveBeenCalledOnce();
    expect((custom as GLTFLoader & { meshoptDecoder: unknown }).meshoptDecoder).toBeTruthy();
    expect(avatar.skinnedMeshes.length).toBeGreaterThan(0);
  });

  it('loads the meshopt decoder on first use of the lazily attached decoder', async () => {
    const { GLTFLoader: Loader } = await import('three/addons/loaders/GLTFLoader.js');
    const custom = new Loader();
    const glb = buildFixtureGlb();
    vi.spyOn(custom, 'loadAsync').mockImplementation(() => custom.parseAsync(glb, ''));
    await loadAvatar('/avatars/Female_Adult_01.low.glb', { loader: custom });
    const decoder = (
      custom as GLTFLoader & {
        meshoptDecoder: { supported: boolean; ready: Promise<void> } | null;
      }
    ).meshoptDecoder;
    expect(decoder?.supported).toBe(true);
    await expect(decoder?.ready).resolves.toBeUndefined();
  });

  it('keeps an existing meshopt decoder on a custom GLTFLoader', async () => {
    const { GLTFLoader: Loader } = await import('three/addons/loaders/GLTFLoader.js');
    const custom = new Loader();
    const existing = { supported: true };
    custom.setMeshoptDecoder(existing as never);
    const spy = vi.spyOn(custom, 'setMeshoptDecoder');
    const glb = buildFixtureGlb();
    vi.spyOn(custom, 'loadAsync').mockImplementation(() => custom.parseAsync(glb, ''));
    await loadAvatar('/avatars/Female_Adult_01.low.glb', { loader: custom });
    expect(spy).not.toHaveBeenCalled();
    expect((custom as GLTFLoader & { meshoptDecoder: unknown }).meshoptDecoder).toBe(existing);
  });
});

describe('Avatar', () => {
  it('exposes the scene, skeleton and bones', async () => {
    const avatar = await loadFixture();
    expect(avatar.skinnedMeshes).toHaveLength(2);
    expect(avatar.skeleton?.bones.map((b) => b.name)).toEqual(['Bip01', 'Bip01_Pelvis', 'Bip01_Spine']);
    for (const name of FIXTURE_BONES) expect(avatar.getBone(name)?.isBone).toBe(true);
    expect(avatar.getBone('Bip01 Head')).toBeUndefined();
  });

  it('maps each face shape to every mesh that has it', async () => {
    const avatar = await loadFixture();
    expect([...avatar.morphs.keys()].sort()).toEqual(['AK_09_EyeBlinkLeft', 'AK_25_JawOpen', 'Body_Only']);
    const jaw = avatar.morphs.get('AK_25_JawOpen') ?? [];
    expect(jaw.map((b) => b.mesh.name).sort()).toEqual(['Body', 'Head']);
    expect(avatar.morphs.get('AK_09_EyeBlinkLeft')).toEqual([
      { mesh: expect.objectContaining({ name: 'Head' }), index: 1 },
    ]);
  });

  it('setMorph sets the shape on all its meshes', async () => {
    const avatar = await loadFixture();
    expect(avatar.setMorph('AK_25_JawOpen', 0.75)).toBe(true);
    for (const { mesh, index } of avatar.morphs.get('AK_25_JawOpen') ?? []) {
      expect(mesh.morphTargetInfluences?.[index]).toBe(0.75);
    }
    expect(avatar.getMorph('AK_25_JawOpen')).toBe(0.75);
    expect(avatar.getMorph('Body_Only')).toBe(0);
    expect(avatar.setMorph('Missing', 1)).toBe(false);
    avatar.resetMorphs();
    expect(avatar.getMorph('AK_25_JawOpen')).toBe(0);
  });

  it.each([
    ['a string', '0.5', TypeError, 'setMorph("AK_25_JawOpen") needs a number, got the string "0.5"'],
    ['undefined', undefined, TypeError, 'setMorph("AK_25_JawOpen") needs a number, got undefined'],
    ['null', null, TypeError, 'setMorph("AK_25_JawOpen") needs a number, got null'],
    ['NaN', Number.NaN, RangeError, 'setMorph("AK_25_JawOpen") needs a number, got NaN'],
  ])('setMorph refuses %s and leaves the weights unchanged', async (_label, weight, error, message) => {
    const avatar = await loadFixture();
    avatar.setMorph('AK_25_JawOpen', 0.25);
    expect(() => avatar.setMorph('AK_25_JawOpen', weight as number)).toThrow(error);
    expect(() => avatar.setMorph('AK_25_JawOpen', weight as number)).toThrow(`rocketbox-threejs: ${message}`);
    for (const { mesh, index } of avatar.morphs.get('AK_25_JawOpen') ?? []) {
      expect(mesh.morphTargetInfluences?.[index]).toBe(0.25);
    }
  });

  it.each([1.5, -0.2])('setMorph keeps weights outside 0 to 1: %d', async (weight) => {
    const avatar = await loadFixture();
    expect(avatar.setMorph('AK_25_JawOpen', weight)).toBe(true);
    expect(avatar.getMorph('AK_25_JawOpen')).toBe(weight);
  });

  it('clone has its own bones and face weights', async () => {
    const avatar = await loadFixture();
    const copy = avatar.clone();
    expect(copy.scene).not.toBe(avatar.scene);
    expect(copy.skeleton).not.toBe(avatar.skeleton);
    const bone = copy.getBone('Bip01 Spine');
    expect(bone).toBeDefined();
    expect(bone).not.toBe(avatar.getBone('Bip01 Spine'));
    // the cloned meshes are bound to the cloned bones
    for (const mesh of copy.skinnedMeshes) expect(mesh.skeleton.bones).toContain(bone);

    copy.setMorph('AK_25_JawOpen', 1);
    expect(copy.getMorph('AK_25_JawOpen')).toBe(1);
    expect(avatar.getMorph('AK_25_JawOpen')).toBe(0);
    // geometry is shared, not copied
    expect(copy.skinnedMeshes[0]?.geometry).toBe(avatar.skinnedMeshes[0]?.geometry);
  });

  it('clone keeps one skeleton per source skeleton', async () => {
    const avatar = await loadFixture();
    const skeletons = (a: typeof avatar) => new Set(a.skinnedMeshes.map((m) => m.skeleton));
    expect(skeletons(avatar).size).toBe(1);
    const copy = avatar.clone();
    expect(skeletons(copy).size).toBe(1);
    expect(copy.skeleton).not.toBe(avatar.skeleton);
    expect(copy.skeleton?.bones[1]).toBe(copy.getBone('Bip01 Pelvis'));
    // the meshes keep their own bind matrices
    for (const [i, mesh] of copy.skinnedMeshes.entries()) {
      expect(mesh.bindMatrix.equals(avatar.skinnedMeshes[i]?.bindMatrix ?? mesh.bindMatrix)).toBe(true);
    }
  });

  it('dispose frees geometries, materials and textures, after the last clone', async () => {
    // edit the loaded scene before a handle collects what it owns
    const { GLTFLoader: Loader } = await import('three/addons/loaders/GLTFLoader.js');
    const gltf = await new Loader().parseAsync(buildFixtureGlb(), '');
    const meshes: Mesh[] = [];
    gltf.scene.traverse((object) => {
      if ((object as SkinnedMesh).isSkinnedMesh) meshes.push(object as Mesh);
    });
    const body = meshes[0] as Mesh;
    const material = body.material as MeshStandardMaterial;
    const texture = new DataTexture(new Uint8Array(4), 1, 1);
    material.map = texture;
    const multi = meshes[1] as Mesh;
    const extra = new MeshStandardMaterial();
    multi.material = [multi.material as Material, extra];
    const freed: string[] = [];
    body.geometry.addEventListener('dispose', () => freed.push('geometry'));
    material.addEventListener('dispose', () => freed.push('material'));
    texture.addEventListener('dispose', () => freed.push('texture'));

    const owner = avatarFromGltf(gltf);
    const extraFreed = vi.fn();
    extra.addEventListener('dispose', extraFreed);

    const scene = new Scene();
    const copy = owner.clone();
    scene.add(owner.scene, copy.scene);

    owner.dispose();
    expect(owner.disposed).toBe(true);
    expect(owner.scene.parent).toBeNull();
    expect(freed).toEqual([]); // the clone still uses them
    expect(owner.setMorph('AK_25_JawOpen', 1)).toBe(false);
    expect(() => owner.clone()).toThrow();

    copy.dispose();
    expect(freed.sort()).toEqual(['geometry', 'material', 'texture']);
    expect(extraFreed).toHaveBeenCalledOnce();
    expect(scene.children).toHaveLength(0);
    copy.dispose(); // twice is safe
  });

  it('closes image bitmaps when the last user lets go', async () => {
    const { GLTFLoader: Loader } = await import('three/addons/loaders/GLTFLoader.js');
    const gltf = await new Loader().parseAsync(buildFixtureGlb(), '');
    const close = vi.fn();
    const bitmap = { width: 1, height: 1, close };
    gltf.scene.traverse((object) => {
      const mesh = object as Mesh;
      if (mesh.isMesh) (mesh.material as MeshStandardMaterial).map = new Texture(bitmap as unknown as ImageBitmap);
    });
    const owner = avatarFromGltf(gltf);
    const copy = owner.clone();
    owner.dispose();
    expect(close).not.toHaveBeenCalled();
    copy.dispose();
    expect(close).toHaveBeenCalled();
  });

  it('is created by the library only', () => {
    // @ts-expect-error the constructor is protected; its declaration names no internal type
    expect(() => new Avatar(new Scene(), [])).toThrow(/loadAvatar/);
  });

  it('two handles on one scene share its resources', async () => {
    const avatar = await loadFixture();
    const freed: string[] = [];
    avatar.skinnedMeshes[0]?.geometry.addEventListener('dispose', () => freed.push('geometry'));
    const second = avatarFromGltf({ scene: avatar.scene });
    const copy = second.clone();
    const parent = new Scene();
    parent.add(avatar.scene);
    const skeletonDispose = vi.spyOn(avatar.skeleton as NonNullable<typeof avatar.skeleton>, 'dispose');
    avatar.dispose();
    // the second handle still uses this scene: it stays attached, skeletons intact
    expect(second.disposed).toBe(false);
    expect(avatar.scene.parent).toBe(parent);
    expect(skeletonDispose).not.toHaveBeenCalled();
    second.dispose();
    expect(avatar.scene.parent).toBeNull();
    expect(skeletonDispose).toHaveBeenCalledOnce();
    expect(freed).toEqual([]); // the clone still renders them
    copy.dispose();
    expect(freed).toEqual(['geometry']);
  });

  it('two handles on one scene: disposing the second first keeps the scene too', async () => {
    const avatar = await loadFixture();
    const second = avatarFromGltf({ scene: avatar.scene });
    const parent = new Scene();
    parent.add(avatar.scene);
    const skeletonDispose = vi.spyOn(avatar.skeleton as NonNullable<typeof avatar.skeleton>, 'dispose');
    second.dispose();
    second.dispose(); // repeated dispose must not count twice
    expect(avatar.disposed).toBe(false);
    expect(avatar.scene.parent).toBe(parent);
    expect(skeletonDispose).not.toHaveBeenCalled();
    avatar.dispose();
    expect(avatar.scene.parent).toBeNull();
    expect(skeletonDispose).toHaveBeenCalledOnce();
  });
});

describe('hair option', () => {
  async function withBlendedHead() {
    const { GLTFLoader: Loader } = await import('three/addons/loaders/GLTFLoader.js');
    const gltf = await new Loader().parseAsync(buildFixtureGlb(), '');
    const meshes: Mesh[] = [];
    gltf.scene.traverse((object) => {
      if ((object as Mesh).isMesh) meshes.push(object as Mesh);
    });
    const head = meshes.find((m) => (m.material as Material).name === 'HeadMat') as Mesh;
    const body = meshes.find((m) => (m.material as Material).name === 'BodyMat') as Mesh;
    (head.material as Material).transparent = true;
    return { gltf, head, body };
  }

  it('cuts clear texels and draws alpha-blended meshes last by default', async () => {
    const { gltf, head, body } = await withBlendedHead();
    const avatar = avatarFromGltf(gltf);
    expect((head.material as Material).alphaTest).toBe(0.02);
    expect(head.renderOrder).toBe(1);
    expect((body.material as Material).alphaTest).toBe(0);
    expect(body.renderOrder).toBe(0);
    // a clone keeps the order and shares the material
    const copy = avatar.clone();
    const copyHead = copy.skinnedMeshes.find((m) => (m.material as Material).name === 'HeadMat');
    expect(copyHead?.renderOrder).toBe(1);
    expect(copyHead?.material).toBe(head.material);
  });

  it('takes other values, or none', async () => {
    const custom = await withBlendedHead();
    avatarFromGltf(custom.gltf, { hair: { alphaTest: 0.5, renderOrder: 3 } });
    expect((custom.head.material as Material).alphaTest).toBe(0.5);
    expect(custom.head.renderOrder).toBe(3);

    const none = await withBlendedHead();
    avatarFromGltf(none.gltf, { hair: false });
    expect((none.head.material as Material).alphaTest).toBe(0);
    expect(none.head.renderOrder).toBe(0);
  });

  it('ignores undefined hair option values', async () => {
    const { gltf, head } = await withBlendedHead();
    avatarFromGltf(gltf, { hair: { alphaTest: undefined, renderOrder: undefined } });
    expect((head.material as Material).alphaTest).toBe(0.02);
    expect(head.renderOrder).toBe(1);
  });
});

describe('wrapping a glTF again', () => {
  async function withBitmaps() {
    const { GLTFLoader: Loader } = await import('three/addons/loaders/GLTFLoader.js');
    const gltf = await new Loader().parseAsync(buildFixtureGlb(), '');
    const close = vi.fn();
    const texture = new Texture({ width: 1, height: 1, close } as unknown as ImageBitmap);
    gltf.scene.traverse((object) => {
      const mesh = object as Mesh;
      if (mesh.isMesh) (mesh.material as MeshStandardMaterial).map = texture;
    });
    return { gltf, close, texture };
  }

  it('throws a clear error after its last avatar was disposed', async () => {
    const { gltf, close } = await withBitmaps();
    avatarFromGltf(gltf).dispose();
    expect(close).toHaveBeenCalled();
    expect(() => avatarFromGltf(gltf)).toThrow(/consumed/);
  });

  it('can be wrapped again after dispose({ keepImages: true })', async () => {
    const { gltf, close } = await withBitmaps();
    avatarFromGltf(gltf).dispose({ keepImages: true });
    expect(close).not.toHaveBeenCalled();
    const again = avatarFromGltf(gltf);
    expect(again.disposed).toBe(false);
    again.dispose();
    expect(close).toHaveBeenCalled();
  });

  it('two scenes that share textures, wrapped apart, free them with the last', async () => {
    const { gltf, close, texture } = await withBitmaps();
    const freed = vi.fn();
    texture.addEventListener('dispose', freed);
    const first = avatarFromGltf(gltf);
    const second = avatarFromGltf({ scene: cloneSkinned(gltf.scene) });
    first.dispose();
    expect(freed).not.toHaveBeenCalled();
    expect(close).not.toHaveBeenCalled();
    second.dispose();
    expect(freed).toHaveBeenCalledOnce();
    expect(close).toHaveBeenCalled();
  });

  it('two scenes whose textures share one image, wrapped apart, close it with the last', async () => {
    const { gltf, close, texture } = await withBitmaps();
    const other = cloneSkinned(gltf.scene);
    other.traverse((object) => {
      const mesh = object as Mesh;
      if (!mesh.isMesh) return;
      const material = (mesh.material as MeshStandardMaterial).clone();
      material.map = texture.clone(); // a new Texture on the same image
      mesh.material = material;
    });
    const first = avatarFromGltf(gltf);
    const second = avatarFromGltf({ scene: other });
    first.dispose();
    expect(close).not.toHaveBeenCalled();
    second.dispose();
    expect(close).toHaveBeenCalledOnce();
  });

  it('can be wrapped again once the closed image was replaced', async () => {
    const { gltf, texture } = await withBitmaps();
    avatarFromGltf(gltf).dispose();
    texture.image = { width: 1, height: 1, close: vi.fn() } as unknown as ImageBitmap;
    expect(() => avatarFromGltf(gltf).dispose()).not.toThrow();
  });
});
