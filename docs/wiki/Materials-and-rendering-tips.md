# Materials and rendering tips

## What is in a file

Most adults have three glTF materials, all `MeshStandardMaterial` in three.js:

| Material | Covers | Maps | Alpha | Sides |
| --- | --- | --- | --- | --- |
| `<code>_body` | clothes, hands, legs | colour, normal, roughness | `OPAQUE` | front |
| `<code>_head` | face, scalp, eyes, mouth | colour, normal, roughness | `OPAQUE` | front |
| `<code>_opacity` | hair cards and eyelashes | one RGBA colour map | `BLEND` (default build) | double |

All are metallic 0 with a white base colour factor. Across the library:

- profession avatars add materials for helmets, equipment, tools, weapons, masks and hats, converted the same way (opaque, colour, normal and roughness maps); up to 24 maps per avatar;
- 62 avatars have no separate hair material: short hair is painted on the head, or a helmet or cap covers it (Male_Adult_19 and Male_Adult_21 have a keffiyeh material instead);
- Business_Female_02's glasses take their alpha from an `*_opacity_color` map, so they are see-through;
- visors and face shields (Police_Female_01, the Fire helmets, the Construction face shields) are opaque, with the face painted into the visor texture: there is no transparency to restore;
- Female_Adult_16 has a single material for the whole body.

GLTFLoader makes one `SkinnedMesh` per material, so an avatar draws one call per material.

The demo's viewer (`demo/viewer.js`) is a working example of everything on this page.

## Hair transparency: BLEND or clip

GLTFLoader turns the `BLEND` hair material into `transparent: true` with `depthWrite: false`. three.js sorts transparent objects by object, not by hair card, so from some angles cards can be drawn in the wrong order.

**Option 1: keep BLEND, cut the clear texels, draw the hair last.** The loader does this by default: `loadAvatar` and `avatarFromGltf` give each alpha-blended material `alphaTest = 0.02` and each mesh that uses one `renderOrder = 1` (after the opaque body). The `hair` option changes the values or turns it off:

```ts
const avatar = await loadAvatar({ id: 'Female_Adult_01', baseUrl: '/avatars' }, { hair: { alphaTest: 0.05 } });
const asLoaded = await loadAvatar({ id: 'Female_Adult_01', baseUrl: '/avatars' }, { hair: false });
```

Clones share the materials, so a later change to one copy's hair material shows on every copy. Without the loader, the same by hand:

```ts
gltf.scene.traverse((object) => {
  const mesh = object as THREE.Mesh;
  if (!mesh.isMesh || !(mesh.material as THREE.Material).transparent) return;
  (mesh.material as THREE.Material).alphaTest = 0.02;
  mesh.renderOrder = 1; // after the opaque body
});
```

Soft edges, and most sorting artefacts gone. The hair and lashes share one glTF mesh with the head; GLTFLoader turns its two primitives into two `SkinnedMesh` objects under one group, so pick the hair by its material, not by the object's name.

**Option 2: alpha clip.** Hard, order-free edges. At runtime:

```ts
material.transparent = false;
material.depthWrite = true;
material.alphaTest = 0.5;
material.needsUpdate = true;
```

or build the files that way: `convert.py --alpha clip` writes the hair as `MASK` with a cutoff of 0.5. The option exists only on `convert.py`; `build.mjs` does not pass it, so run `convert.py` by hand and then `build.mjs --skip-blender --only <Name>` (see [[Building from source]]).

With MSAA on (`antialias: true`), `material.alphaToCoverage = true` on the clipped material softens the hard edges.

The released files keep `BLEND`. On the whole library, the one visible hair problem is hair made of curved opaque strips with a cut-out edge (Female_Party_02, Male_Adult_02): their edges show as bands from behind. That is the geometry, not the alpha mode: `MASK` at 0.5 looks the same as `BLEND` there.

![Hair shells from behind](https://raw.githubusercontent.com/ch-bas/rocketbox-threejs/main/docs/phase2/hair-shells.jpg)

## Colour spaces

GLTFLoader already does the right thing: the base colour maps are sRGB, and normal and roughness maps are linear. Keep three's defaults:

```ts
renderer.outputColorSpace = THREE.SRGBColorSpace; // the default since r152
```

If you replace a texture yourself, set `texture.colorSpace = THREE.SRGBColorSpace` on colour maps only, and `texture.flipY = false` for glTF UVs.

## Lighting and tone mapping

The materials are physically based and roughness carries most of the look (matte skin and cloth, glossier lips and eyes), so they look best with an environment map as well as lights. The demo uses:

```ts
renderer.toneMapping = THREE.NeutralToneMapping;

const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
```

plus a key light, a rim light and a hemisphere light. `NeutralToneMapping` (Khronos PBR Neutral) is made to keep base colours close to their textures, which suits skin and clothing; other tone mappers work too, with a different look. Without any environment map the avatars still render, lit by your lights alone.

## Shadows

```ts
const avatar = await loadAvatar({ id: 'Female_Adult_01' }, { castShadow: true, receiveShadow: true });
```

`castShadow` and `receiveShadow` are set on every mesh. The demo's key light uses a 1024 px shadow map over a 3 m square around the avatar, with `shadow.bias = -0.0005` and `shadow.normalBias = 0.02` against acne on the skinned surfaces.

Hair cards cast shadows too. When the hair material has an `alphaTest` above 0, three.js's shadow pass cuts the cards by the texture's alpha; without one, each card casts a shadow as a whole quad.

## Many avatars

**Clone instead of loading again.** `avatar.clone()` gives a copy with its own bones and face weights that shares the geometries, materials and textures, and so the GPU uploads. The shared resources are reference-counted and freed when the last copy is disposed.

```ts
const crowd = Array.from({ length: 20 }, () => {
  const copy = template.clone();
  scene.add(copy.scene);
  return { copy, animator: new AvatarAnimator(copy) };
});
```

Each copy still costs:

- its own skeleton, so its own bone texture and skinning work per frame;
- its own `AvatarAnimator`, updated every frame;
- one draw call per material (three for most adults: body, head, hair and lashes; more for profession avatars), more with shadows on.

**Use levels of detail.** `low` has 512 px textures and keeps 50 to 75% of the triangles (62% over the library). `avatarLod` switches `mid` and `low` copies by distance; see [[Getting started]]. Copies with `visible = false` cost no draw calls, but their animators still run if you update them: update only the one showing.

**Watch GPU memory, not just file size.** At `mid`, the seven 1024 px textures take about 39 MB of VRAM uncompressed (RGBA8 with mipmaps); `low`'s 512 px maps take a quarter of that. The morph texture three.js builds for the face was about 15 MB per avatar with all 175 shapes; the default files keep 67 of them, and the morph data shrinks in that ratio. Use `full` only when you need the extra shape sets. All of this is per distinct avatar file: clones share it.

Different avatars do not share anything, so 20 different people cost 20 times the textures and morph data. A KTX2 texture option, which would cut texture memory four to eight times, is planned for later (see [[Roadmap]]).

**Check for leaks.** `renderer.info.memory` reports live geometries and textures. The repository's `demo/leak-test.mjs` switches avatars and levels ten times in a headless browser and checks that these counts, and the live WebGL textures and buffers, come back to where they were.

## Clean-up

`avatar.dispose()` removes the avatar from its parent, frees its skeletons' bone textures and, after the last copy is disposed, the shared geometries, materials and textures. Dispose every `AvatarAnimator` too (`animator.dispose()`); it stops the mixer and uncaches its bindings.

## WebGPURenderer

The avatars work with three's `WebGPURenderer` as they are: tested with three r187, on WebGPU and on its WebGL 2 backend, in Chromium on macOS. Import from `three/webgpu`, wait for `init()`, and keep one copy of three:

```js
import * as THREE from 'three/webgpu';

const renderer = new THREE.WebGPURenderer({ antialias: true }); // forceWebGL: true for the WebGL 2 backend
await renderer.init();
renderer.toneMapping = THREE.NeutralToneMapping;
const pmrem = new THREE.PMREMGenerator(renderer); // from three/webgpu, not three's WebGL one
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
```

With npm and a bundler, `three` and `three/webgpu` share three's core already. With an import map, point both at the same three folder (three's own WebGPU examples map `"three"` to `build/three.webgpu.js`). Two copies log "Multiple instances of Three.js being imported" and break `instanceof` checks between your code and the loader's objects.

Compared side by side with `WebGLRenderer` (`Female_Adult_01` at `mid` and `full`, close up, from behind, full length, with a shadow-casting light):

- **The same:** skinning, all 67 (`mid`) and 175 (`full`) face shapes, the animator, the hair's `alphaTest` and draw order, hair and body shadows, colour spaces. The animator's bounds work too: an avatar whose pelvis a clip carries 3 m away is still drawn there.
- **A `scene.background` colour is tone mapped.** `WebGPURenderer` passes a background colour through `renderer.toneMapping`; `WebGLRenderer` clears to it as given. With `NeutralToneMapping`, `0x20242c` shows as `0x040e1d`. Pick the colour again, or draw the backdrop with a mesh, if it has to match.
- **`renderer.info.memory` counts the renderer's own resources.** After an empty frame it already holds one geometry (and two textures, four after a `PMREMGenerator`); compare leak counts with that, not with 0.
- **`renderAsync()` is deprecated** in r187 (it logs a warning): `await renderer.init()` once, then `render()`.

[`examples/vite-library`](https://github.com/ch-bas/rocketbox-threejs/tree/main/examples/vite-library) runs on `WebGPURenderer` with `?renderer=webgpu` (`?renderer=webgpu-webgl` forces the WebGL 2 backend). CI opens it under all three set-ups in headless Chromium and fails on an error, an empty canvas, people that do not move or GPU memory left after clean-up. The runners have no GPU, and the software WebGPU adapter Chromium offers there fails (buffer limits, a lost instance), so CI hides WebGPU and tests `WebGPURenderer` on its WebGL 2 backend in every run. The WebGPU backend is checked on a machine with a GPU: `node smoke-test.mjs --require-webgpu` fails when three falls back.
