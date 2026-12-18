import type { BufferGeometry, Material, Object3D, Texture } from 'three';

/**
 * How many live resource sets hold each geometry, material, texture and
 * decoded image. Two scenes that share them (a caller's own
 * `SkeletonUtils.clone`, or `texture.clone()`, which shares the image,
 * wrapped separately) get two sets: disposing one must not free what the
 * other draws.
 */
const holders = new WeakMap<object, number>();

/** Adds `by` to an object's holder count; returns what is left. */
function hold(item: object, by: number): number {
  const left = (holders.get(item) ?? 0) + by;
  holders.set(item, left);
  return left;
}

/** A decoded image that holds memory until closed (an ImageBitmap). */
type Closable = { close(): void };

/** Images that were closed: they can never be uploaded again. */
const closedImages = new WeakSet<object>();

/** The image a texture draws now, if it can be closed. */
function closable(texture: Texture): Closable | undefined {
  const data = (texture.source?.data ?? texture.image) as Partial<Closable> | null | undefined;
  return data && typeof data.close === 'function' ? (data as Closable) : undefined;
}

/**
 * The GPU resources one loaded glTF owns. SkeletonUtils.clone shares
 * geometries, materials and textures between an avatar and its clones, so the
 * set is reference counted: it is freed when the last handle lets go.
 */
export class SharedResources {
  readonly geometries = new Set<BufferGeometry>();
  readonly materials = new Set<Material>();
  readonly textures = new Set<Texture>();
  /** The decoded images behind the textures that can be closed. */
  readonly images = new Set<Closable>();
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
        for (const texture of texturesOf(m)) {
          res.textures.add(texture);
          const image = closable(texture);
          if (image) res.images.add(image);
        }
      }
    });
    return res;
  }

  /** Counts one more handle that uses these resources. */
  retain(): this {
    if (this.freed) throw new Error('rocketbox-threejs: these avatar resources were already disposed');
    if (this.users === 0) {
      for (const set of [this.geometries, this.materials, this.textures, this.images]) {
        for (const item of set) hold(item, 1);
      }
    }
    this.users += 1;
    return this;
  }

  /**
   * Lets go of one handle; when it was the last, frees everything no other
   * set still holds. GLTFLoader decodes into ImageBitmaps in browsers that
   * have them, and those hold memory until closed, beyond the GPU copy that
   * `dispose()` frees: they are closed too, unless `keepImages`, which lets
   * the scene be wrapped again.
   */
  release(keepImages = false): void {
    if (this.freed || this.users === 0) return;
    this.users -= 1;
    if (this.users > 0) return;
    this.freed = true;
    for (const set of [this.geometries, this.materials, this.textures]) {
      for (const item of set) if (hold(item, -1) === 0) item.dispose();
    }
    for (const image of this.images) {
      if (hold(image, -1) > 0 || keepImages) continue;
      image.close();
      closedImages.add(image);
    }
  }

  get disposed(): boolean {
    return this.freed;
  }

  /** True when a texture draws an image an earlier dispose closed: it can never be drawn again. */
  get consumed(): boolean {
    for (const t of this.textures) {
      const image = closable(t);
      if (image && closedImages.has(image)) return true;
    }
    return false;
  }
}

/** Frees a loaded scene nobody was handed: a load that was cancelled. */
export function disposeLoaded(root: Object3D): void {
  SharedResources.collect(root).retain().release();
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
