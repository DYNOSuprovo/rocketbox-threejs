import type { BufferGeometry, Material, Object3D, Texture } from 'three';

/**
 * How many live resource sets hold each geometry, material and texture. Two
 * scenes that share textures (a caller's own `SkeletonUtils.clone`, wrapped
 * separately) get two sets: disposing one must not free what the other draws.
 */
const holders = new WeakMap<object, number>();

/** Textures whose decoded image was closed: they can never be uploaded again. */
const closedTextures = new WeakSet<Texture>();

/**
 * The GPU resources one loaded glTF owns. SkeletonUtils.clone shares
 * geometries, materials and textures between an avatar and its clones, so the
 * set is reference counted: it is freed when the last handle lets go.
 */
export class SharedResources {
  readonly geometries = new Set<BufferGeometry>();
  readonly materials = new Set<Material>();
  readonly textures = new Set<Texture>();
  private users = 0;
  private freed = false;

  static collect(root: Object3D): SharedResources {
    const res = new SharedResources();
    root.traverse((object) => {
      const { geometry, material } = object as Object3D & {
        geometry?: BufferGeometry;
        material?: Material | Material[];
      };
      if (geometry?.isBufferGeometry) res.geometries.add(geometry);
      if (!material) return;
      for (const m of Array.isArray(material) ? material : [material]) {
        res.materials.add(m);
        for (const texture of texturesOf(m)) res.textures.add(texture);
      }
    });
    return res;
  }

  /** Counts one more handle that uses these resources. */
  retain(): this {
    if (this.freed) throw new Error('rocketbox-threejs: these avatar resources were already disposed');
    if (this.users === 0) for (const r of this.all()) holders.set(r, (holders.get(r) ?? 0) + 1);
    this.users += 1;
    return this;
  }

  /**
   * Lets go of one handle; when it was the last, frees everything no other
   * set still holds. `keepImages` leaves the decoded images open, so the
   * scene can be wrapped again.
   */
  release(keepImages = false): void {
    if (this.freed || this.users === 0) return;
    this.users -= 1;
    if (this.users > 0) return;
    this.freed = true;
    for (const r of this.all()) {
      const left = (holders.get(r) ?? 1) - 1;
      holders.set(r, left);
      if (left > 0) continue;
      r.dispose();
      if ((r as Texture).isTexture && !keepImages && closeBitmap(r as Texture)) closedTextures.add(r as Texture);
    }
  }

  get disposed(): boolean {
    return this.freed;
  }

  /** True when a texture's image was closed by an earlier dispose: nothing here can be drawn again. */
  get consumed(): boolean {
    for (const t of this.textures) if (closedTextures.has(t)) return true;
    return false;
  }

  private *all(): Iterable<BufferGeometry | Material | Texture> {
    yield* this.geometries;
    yield* this.materials;
    yield* this.textures;
  }
}

/** Frees a loaded scene nobody was handed: a load that was cancelled. */
export function disposeLoaded(root: Object3D): void {
  SharedResources.collect(root).retain().release();
}

/**
 * Frees the decoded image behind a texture: GLTFLoader decodes into
 * ImageBitmaps in browsers that have them, and those hold memory until
 * closed, beyond the GPU copy that `dispose()` frees. Called only on the
 * final release, when nothing renders the texture any more. True when it
 * closed one.
 */
function closeBitmap(texture: Texture): boolean {
  const data = (texture.source?.data ?? texture.image) as { close?: () => void } | null | undefined;
  if (!data || typeof data.close !== 'function') return false;
  data.close();
  return true;
}

/** Every texture a material holds, in any slot (map, normalMap, uniforms, …). */
export function texturesOf(material: Material): Texture[] {
  const found: Texture[] = [];
  const visit = (value: unknown): void => {
    if (value && typeof value === 'object' && (value as Texture).isTexture) found.push(value as Texture);
  };
  for (const value of Object.values(material)) visit(value);
  const uniforms = (material as Material & { uniforms?: Record<string, { value: unknown }> }).uniforms;
  if (uniforms) for (const u of Object.values(uniforms)) visit(u?.value);
  return found;
}
