# API reference

The `rocketbox-threejs` package (source in `src/lib/`) loads the converted Rocketbox avatars into three.js, drives their face shapes, plays clips on their Biped skeleton and switches between detail levels.

```ts
import {
  Avatar,
  AvatarAnimator,
  CLIP_PROPS,
  CLIP_RIG_LEG_LENGTHS,
  ClipSet,
  EXPRESSIONS,
  FaceExpression,
  HAND_GRIPS,
  HAND_RIGS,
  attachToHand,
  avatarFromGltf,
  avatarLod,
  avatarUrl,
  boneKey,
  clearClipSetCache,
  clipInfo,
  clipProps,
  clipSetFromGltf,
  clipSetUrl,
  clipSkeletonFor,
  defaultAvatarLoader,
  loadAvatar,
  loadClipSet,
  placementAfter,
  restMeasures,
  scaleRootMotion,
  startForEnd,
} from 'rocketbox-threejs';
```

`three` (r160 or later) is a peer dependency. The package is ES modules only and declares `sideEffects: false`, so a bundler can drop the exports you do not import. Importing the package compiles nothing: three's `MeshoptDecoder`, whose module instantiates its WebAssembly decoder as soon as it is loaded, is loaded with a dynamic `import()` the first time the default loader decodes a compressed file.

- [Loading](#loading): `loadAvatar`, `avatarFromGltf`, `avatarUrl`, `defaultAvatarLoader`
- [`Avatar`](#avatar)
- [`AvatarAnimator`](#avataranimator)
- [Face expressions](#face-expressions): `FaceExpression`, `EXPRESSIONS`
- [`avatarLod`](#avatarlod)
- [`boneKey`](#bonekey)
- [Clip sets](#clip-sets): `loadClipSet`, `clearClipSetCache`, `clipSetFromGltf`, `clipSetUrl`, `clipSkeletonFor`, `ClipSet`, `clipInfo`, `restMeasures`, `scaleRootMotion`, `startForEnd`, `placementAfter`, `CLIP_RIG_LEG_LENGTHS`
- [Hands and props](#hands-and-props): `attachToHand`, `clipProps`, `CLIP_PROPS`, `HAND_GRIPS`, `HAND_RIGS`
- [Types](#types)
- [Renderers](#renderers): `WebGLRenderer` and `WebGPURenderer`

## Renderers

The library draws nothing itself: it loads, poses and bounds ordinary `SkinnedMesh` objects, so it works with `WebGLRenderer` (three r160 or later) and with three's `WebGPURenderer`. `WebGPURenderer` is tested with three r187, on WebGPU and on its WebGL 2 backend (`forceWebGL: true`, which it also falls back to when the browser has no WebGPU): loading, clones, face shapes, the animator with its bounds, hair and shadows look the same as under `WebGLRenderer`. CI runs the WebGL 2 backend on every push; the WebGPU backend is checked on a machine with a GPU. It is not promised on older versions of three.

```js
import * as THREE from 'three/webgpu';
import { AvatarAnimator, loadAvatar } from 'rocketbox-threejs';

const renderer = new THREE.WebGPURenderer({ antialias: true });
await renderer.init(); // before the first frame and before a PMREMGenerator
const pmrem = new THREE.PMREMGenerator(renderer); // three/webgpu's own

const avatar = await loadAvatar({ id: 'Female_Adult_01', baseUrl: '/avatars' });
scene.add(avatar.scene);
const animator = new AvatarAnimator(avatar);
renderer.setAnimationLoop(() => {
  animator.update(timer.getDelta());
  renderer.render(scene, camera);
});
```

`three/webgpu` and `three` must be one copy of three, the one the loader and GLTFLoader import: with npm and a bundler they are (both build on `three.core.js`); with an import map, point both at the same folder, as three's WebGPU examples do (`"three": ".../build/three.webgpu.js"`). The differences found, and how CI checks this, are in the wiki's [Materials and rendering tips](wiki/Materials-and-rendering-tips.md#webgpurenderer) and [`examples/vite-library`](../examples/vite-library/) (`?renderer=webgpu`).

## Loading

### `loadAvatar(source, options?)`

```ts
function loadAvatar(source: string | AvatarRef, options?: LoadAvatarOptions): Promise<Avatar>;
```

Loads an avatar file and wraps it in an [`Avatar`](#avatar).

- `source`: a URL, or an [`AvatarRef`](#avatarref) (`{ id, lod?, baseUrl? }`) that resolves through [`avatarUrl`](#avatarurlref).
- `options.loader`: a `GLTFLoader` of your own, for example one with a `LoadingManager`. Every converted file uses `EXT_meshopt_compression`, so when your loader has no meshopt decoder, `loadAvatar` sets `MeshoptDecoder` on it (this changes your loader; a decoder you set yourself is kept). When left out, [`defaultAvatarLoader()`](#defaultavatarloader) is used.
- `options.onProgress`: passed to `GLTFLoader.loadAsync`; with a `signal`, called as the bytes arrive, as three's `FileLoader` does (where there is no `ProgressEvent`, as in Node, with a plain object carrying the same `type`, `lengthComputable`, `loaded` and `total`). On a compressed response (a host that gzip-encodes `.glb` files, as GitHub Pages does) the event's `total` is the compressed `Content-Length` while `loaded` counts decoded bytes, so `loaded / total` reaches 1 before the file has arrived; divide `loaded` by the file's decoded size when you know it.
- `options.signal`: an `AbortSignal` that cancels the load. See [Cancelling a load](#cancelling-a-load).
- `options.castShadow`, `options.receiveShadow`, `options.hair`: see [`AvatarOptions`](#avataroptions).

If loading fails, the error names the URL and keeps the loader's error as `cause`. Its hint follows the cause: a 404 or an HTML page served for a missing file points at the path, while a loader without the meshopt decoder is told to set one. A plain name with no `/`, `.` or `:`, such as `'Female_Adult_01'`, is also told to pass `{ id: 'Female_Adult_01' }` instead. An empty URL is refused before loading, and a file with no meshes (a clip set, say) is refused instead of giving an avatar with nothing in it.

```ts
const avatar = await loadAvatar({ id: 'Female_Adult_01', lod: 'mid', baseUrl: '/avatars' });
scene.add(avatar.scene);

// The `full` level, with all 175 face shapes:
const full = await loadAvatar({ id: 'Female_Adult_01', lod: 'full', baseUrl: '/avatars' });

// Any file by URL:
const same = await loadAvatar('/avatars/Female_Adult_01.full.glb');
```

#### Cancelling a load

When `options.signal` aborts, the promise rejects with the signal's reason: a `DOMException` named `AbortError`, unless you passed `abort()` a reason of your own. An already aborted signal rejects before anything is fetched. The download stops, and a file that was already being parsed is freed when the parse ends (three cannot stop a parse half way), so an overtaken load never hands you an avatar to dispose.

With a signal, a stock `GLTFLoader` fetches the file through `fetch` instead of three's `FileLoader`, which cannot cancel one load on its own. The loader's `path`, `resourcePath`, `requestHeader` and `withCredentials` are honoured, and so is its `LoadingManager`: the URL modifier applies, the manager sees one item (the resolved URL), and on three r179 and later `manager.abort()` stops the fetch too (the load then fails as it would without a signal). An aborted load ends its manager item without calling `onError`. A failed response throws an error shaped like three's `HttpError` (with `response`), kept as the `cause`. Two differences from a load without a signal: three's `Cache` is not used, and two loads of one URL at the same time download it twice, where `FileLoader` shares one request.

A loader that is not a stock `GLTFLoader` (a subclass with its own `load` or `loadAsync`, adding auth or a cache, say, or an object of another shape) loads through its own `loadAsync` as usual: the call still rejects at once on abort, but the download runs to its end, and the file is freed when it arrives.

```ts
let latest: AbortController | undefined;
let shown: Avatar | undefined;

async function show(id: string) {
  latest?.abort(); // the overtaken load stops, and what it loaded is freed
  latest = new AbortController();
  try {
    const avatar = await loadAvatar({ id, baseUrl: '/avatars' }, { signal: latest.signal });
    shown?.dispose(); // also takes it out of the scene
    shown = avatar;
    scene.add(avatar.scene);
  } catch (error) {
    if ((error as Error).name !== 'AbortError') throw error;
  }
}
```

### `avatarFromGltf(gltf, options?)`

```ts
function avatarFromGltf(
  gltf: { scene: Object3D; animations?: readonly AnimationClip[] } | GLTF,
  options?: AvatarOptions,
): Avatar;
```

Wraps a glTF you loaded yourself (or anything with a `scene`). It takes ownership: from then on the returned `Avatar` owns the scene's geometries, materials and textures and frees them in `dispose()`. A second handle on the same scene shares them with the first: they are freed when the last handle or clone is disposed, and the scene stays in place until the last handle on it is disposed.

Disposing the last handle consumes the glTF: it closes the decoded images (the `ImageBitmap`s GLTFLoader makes in browsers), which can never be uploaded again, so wrapping the same glTF, or a copy of its scene that shares its textures, then throws. To wrap a glTF again later (React StrictMode mounts, cleans up and mounts again; React Three Fiber's `useLoader` caches the glTF), dispose with [`{ keepImages: true }`](#disposeoptions). Resources are counted across handles: two scenes that share geometries, materials, textures or the images behind them (a `SkeletonUtils.clone` of the scene, or `texture.clone()`, which shares the image), each wrapped on its own, free and close them only when the last of the two is disposed. The check looks at the image a texture draws now: once you give it a new image, the glTF can be wrapped again.

Wrap only a glTF that nothing else holds on to. A loader cache such as drei's `useGLTF` hands the same scene to every caller, and the avatar's `dispose()` would free textures and geometry that the cache, and everything else that took the scene from it, still use. Load with `loadAvatar` (or a `GLTFLoader` of your own) instead, and share copies with `clone()`.

### `avatarUrl(ref)`

```ts
function avatarUrl(ref: AvatarRef): string;
```

The file URL for an avatar: `<baseUrl>/<id>.<lod>.glb`. `lod` defaults to `mid`, and any other value than `high`, `mid`, `low` or `full` throws (so `loadAvatar` rejects before loading anything); the `id` is URL-encoded and must not be empty or only whitespace. An id that ends in `.glb` throws too, with the id and level to pass instead: `avatarUrl({ id: 'Male_Adult_05.low.glb' })` says to pass `{ id: "Male_Adult_05", lod: "low" }`. A missing or empty `baseUrl` gives a relative file name. The file name goes after the directory and before any query or fragment.

```ts
avatarUrl({ id: 'Male_Adult_01' }); // 'Male_Adult_01.mid.glb'
avatarUrl({ id: 'Male_Adult_01', lod: 'low', baseUrl: 'https://cdn.example.com/rb/' });
// 'https://cdn.example.com/rb/Male_Adult_01.low.glb'
```

### `defaultAvatarLoader()`

```ts
function defaultAvatarLoader(): GLTFLoader;
```

The loader `loadAvatar` and `loadClipSet` use when none is given: one shared `GLTFLoader` with a meshopt decoder set. It is created on first use. The decoder set on it is a stand-in that loads three's `MeshoptDecoder` on first use, so `loader.meshoptDecoder` is not three's object; compare against `MeshoptDecoder` itself only after setting that decoder yourself.

## `Avatar`

One avatar in the scene. Create it with `loadAvatar` or `avatarFromGltf`, or copy one with `clone()`; the constructor is protected and throws when called any other way.

| Property | Type | |
|---|---|---|
| `scene` | `Object3D` | The avatar's root object. Add it to your scene. |
| `skeleton` | `Skeleton \| null` | The first skinned mesh's skeleton; `null` when the file has no skin. |
| `skinnedMeshes` | `readonly SkinnedMesh[]` | Every skinned mesh, one per material, on one set of bones: usually the body (no face shapes), the head and the hair/eyelashes; profession avatars add their equipment. |
| `morphs` | `ReadonlyMap<string, readonly MorphBinding[]>` | Face shapes by name, each with every mesh and morph index that carries it. |
| `animations` | `readonly AnimationClip[]` | Clips stored in the file itself. The converted avatars have none. |
| `disposed` | `boolean` (getter) | `true` after `dispose()`. |

### `getBone(name)`

```ts
getBone(name: string): Bone | undefined;
```

The bone of that name, matched through [`boneKey`](#bonekey): spaces, underscores and dashes count alike, case is ignored, and a `prefix:` or `prefix|` is dropped. `avatar.getBone('Bip01 Head')` finds the node GLTFLoader names `Bip01_Head`.

It returns `undefined` when the rig has no such bone. Not every rig has the face bones: Female_Adult_16 has 53 bones and no face bones, Police_Female_01 and Police_Male_02 have 64 and no `Bip01 MNose`; the other 112 avatars have
80. Check the result before using it.

`getBone('Bip01')` returns `undefined` on every converted avatar: `Bip01` is the root node of the file, a plain `Object3D`, not a bone (the bones start at `Bip01 Pelvis`). Get the root with `avatar.scene.getObjectByName('Bip01')`.

### `setMorph(name, weight)`

```ts
setMorph(name: string, weight: number): boolean;
```

Sets a face shape on every mesh that has it (head, hair/eyelashes, …). Returns `false` when no mesh has a shape of that name, or the avatar is disposed. Names are the file's own, such as `AK_25_JawOpen` or `AA_VI_13_O`; the list is `[...avatar.morphs.keys()]`.

Throws a `TypeError` when `weight` is not a number (a string, `undefined`, `null`) and a `RangeError` when it is `NaN`, naming the shape, and leaves the weights as they were: `rocketbox-threejs: setMorph("AK_25_JawOpen") needs a number, got the string "0.5"`. Weights below 0 or above 1 are kept, to exaggerate a shape.

### `getMorph(name)`

```ts
getMorph(name: string): number | undefined;
```

A face shape's weight, read from the first mesh that has it, or `undefined` when there is no such shape.

### `resetMorphs()`

```ts
resetMorphs(): void;
```

Sets every face shape to 0.

### `clone()`

```ts
clone(): Avatar;
```

A second copy with its own bones and face weights (three's `SkeletonUtils.clone`). Geometries, materials and textures are shared and reference counted: they are freed when the last copy is disposed. Objects put in a hand with [`attachToHand`](#attachtohandavatar-object-hand-grip) are left out of the copy. Throws when the avatar is already disposed.

### `dispose(options?)`

```ts
dispose(options?: { keepImages?: boolean }): void;
```

Removes `scene` from its parent and disposes the skeletons' bone textures. The geometries, materials and textures are disposed too, unless a clone still uses them. When another handle shares this scene, the scene stays in place with its skeletons until that handle is disposed too. Calling it twice does nothing.

The last handle's dispose also closes the decoded images, which consumes the glTF (see [`avatarFromGltf`](#avatarfromgltfgltf-options)). With `keepImages: true` the images stay open, so the glTF can be wrapped again; their memory is then freed only when nothing references them.

## `AvatarAnimator`

Plays clips on one avatar with crossfades. Tracks are matched to bones by [`boneKey`](#bonekey), so a clip whose tracks say `Bip01 L Thigh` (3ds Max, FBXLoader) plays on the `Bip01_L_Thigh` node GLTFLoader created.

```ts
new AvatarAnimator(target: AvatarTarget, options?: AvatarAnimatorOptions);
```

`target` is a scene handle (see [`AvatarTarget`](#avatartarget)) or a three.js object whose descendants are the bones.

Quaternion tracks set a bone's rotation outright; they are not added to the rest pose. A hand-made clip must therefore start from the bones' rest quaternions and turn them from there (for example `bone.quaternion.clone().multiply(turn)`, read before anything plays), or the bones snap to the identity rotation, which on a Biped rig twists the limbs. Clips converted from the Rocketbox animation files already hold full rotations. A rig that lacks some bones (the face bones on Female_Adult_16, Police_Female_01 and Police_Male_02) works too: tracks for the missing bones are dropped (see `bind`), and a `rootBone` the rig does not have is ignored.

[`AvatarAnimatorOptions`](#avataranimatoroptions):

| Option | Default | |
|---|---|---|
| `rootBone` | `'Bip01'` | The node that carries the walk (root motion). It may be a bone or a plain node. The skeleton's top bone counts as a root too. |
| `inPlace` | `false` | Default for `play`: hold the root's horizontal travel, keep its vertical bob. |
| `fade` | `0.3` | Default crossfade, in seconds. |
| `rootPositionOnly` | `true` | Keep position tracks only on the root nodes, so every bone keeps this avatar's own lengths. `false` applies every position track. |
| `bounds` | `true` | Keep the skinned meshes' bounding spheres around the body, so the avatar is culled and picked where it is; see [Bounds and culling](#bounds-and-culling). `false` leaves the bounds to you. |
| `warnUnmatched` | `true` | Warn once per clip when `play` is given a clip that matches no bone of the avatar (see [`bindReport`](#bindreportclip-inplace)). `false` turns the warning off. |

| Property | Type | |
|---|---|---|
| `mixer` | `AnimationMixer` | The mixer, on `root`. |
| `root` | `Object3D` | `avatar.scene`, or the object given. |
| `current` | `AnimationAction \| null` (getter) | The action playing (or fading in) now. |

### `play(clip, options?)`

```ts
play(clip: AnimationClip, options?: PlayOptions): AnimationAction;
```

Binds the clip (see `bind`) and plays it, crossfading from what plays now. Given anything but a clip it throws: `undefined` from a name the [`ClipSet`](#clipset) does not have, or the name itself instead of the clip; the message points to `ClipSet.names`. The animator runs the crossfades itself, in `update`: each action fades from the weight it has at that moment, so a crossfade that interrupts another does not snap, and a clip that is still fading out is taken back where it is, without starting over. Actions are stopped once they have faded out.

Starting a clip over crossfades as well: with `restart`, or when a play-once clip that has finished is played again, the pose on screen fades to the clip's first frame over `fade`, and the weights of the running actions keep adding up to 1. The mixer has one action per clip, and an action cannot fade into its own first frame, so the new run is a second action on a copy of the bound clip (same tracks, no keyframes copied; the copies are reused). The action `play` returns, and `current`, is therefore not always the one an earlier `play` of the same clip returned, and its `getClip()` may be a copy of what `bind` returns. With `fade: 0` a restart cuts, on the clip's own action. The mixer's `finished` and `loop` events come from the new run only: the old run is held where it is if it would reach its end or wrap while it fades out.

| [`PlayOptions`](#playoptions) | Default | |
|---|---|---|
| `fade` | the animator's `fade` | Crossfade time in seconds; `0` cuts. |
| `loop` | the clip's own `loop` (`true` when the clip carries none) | `false` plays once and holds the last frame. |
| `inPlace` | the animator's `inPlace` | Hold the root's horizontal travel. |
| `timeScale` | `1` | Playback speed. |
| `restart` | `false` | Start from the first frame when this clip is already playing, crossfading from the pose it is in; otherwise playing it again changes nothing, `loop` and `timeScale` included. |

### `bind(clip, inPlace?)`

```ts
bind(clip: AnimationClip, inPlace?: boolean): AnimationClip;
```

The clip rewritten for this avatar: track names point at its bones (by uuid when a bone's name holds a character track paths reserve, `[ ] . : /`), tracks for bones it lacks are dropped (a track for a non-bone node is kept when a node of that name exists, such as a face-shape track on a mesh), position tracks stay only on the root nodes unless `rootPositionOnly` is `false`, and with `inPlace` the root's horizontal travel is held at the first frame. Tracks without a node name (`.morphTargetInfluences[…]`) are kept as they are. The rewritten tracks share the source clip's keyframe arrays; only an in-place root position track gets values of its own. "Up" for `inPlace` is taken from the pose the avatar is in when the animator is made, its rest pose on a freshly loaded avatar. The result is cached per clip and per `inPlace` value; the source clip is not changed. Throws when it is not given a clip, as `play` does.

The bound clip is shared: every animator whose avatar would get exactly the same tracks (its clones, wherever they stand and however they are turned, and avatars that name their bones alike) gets the same `AnimationClip` object, so a crowd that plays one clip holds its track objects once, not once per avatar. The in-place "up" is read from the rotations below the avatar's root, so an armature turned differently at rest gets its own bound clip. The shared bound clips last as long as the source clip; at most 32 rig kinds share those of one clip (more bind for themselves), and a rig whose bones are bound by uuid never shares. Treat it as read-only, like the clips of a [`ClipSet`](#clipset). Each animator's mixer still makes its own action for it; [`release`](#releaseclip) lets go of those.

To see what was dropped and why, use `bindReport`.

### `bindReport(clip, inPlace?)`

```ts
bindReport(clip: AnimationClip, inPlace?: boolean): BindReport;
```

Binds the clip as `bind` does and says what it made of it: the source track names it kept, those it dropped because the avatar has no node of that name (`missing`), the position tracks it dropped because of `rootPositionOnly` (`positionsDropped`), and `unmatched` when the clip names nodes the avatar lacks and matches neither a bone nor a face shape on a mesh, so it plays as nothing. A track on another node of the avatar, such as `Armature.quaternion`, is kept but is no match. That is what a clip made for another rig does (`mixamorig:Hips`, `mixamorigLeftArm`, …): the Rocketbox rigs name their bones `Bip01 …` (`Bip01_Pelvis` once GLTFLoader has loaded them). A clip that only lacks some bones, such as the face bones on the 53- and 64-bone rigs, or that only has face-shape tracks, is not unmatched. `bindReport` never warns.

`play` warns about an unmatched clip with `console.warn`, once per clip however many animators play it, naming the first three dropped tracks and a bone of the avatar:

```text
rocketbox-threejs: clip "dance" matches no bone and plays as nothing. It names mixamorig:Hips.quaternion, mixamorigLeftArm.quaternion, mixamorigRightArm.quaternion (+1); the avatar has bones like "Bip01_Pelvis". See bindReport(clip); warnUnmatched: false silences this.
```

 The action still plays (and stands still), as before. The `warnUnmatched` option turns the warning off.

```ts
const report = animator.bindReport(dance);
if (report.unmatched) console.log('dropped', report.missing);
```

| [`BindReport`](#bindreport) | Type | |
|---|---|---|
| `clip` | `AnimationClip` | The bound clip, as `bind` returns it. |
| `kept` | `readonly string[]` | Source track names that were kept, in the source clip's order. |
| `missing` | `readonly string[]` | Source track names dropped because the avatar has no node of that name. |
| `positionsDropped` | `readonly string[]` | Position tracks dropped because their bone is not a root (see `rootPositionOnly`). |
| `unmatched` | `boolean` | True when tracks name nodes the avatar lacks and none matches a bone or a face shape on a mesh. |

### `release(clip)`

```ts
release(clip: AnimationClip): boolean;
```

Lets go of a clip this animator has played or bound: its bound clips (normal and in place), the copies a restart made, and the mixer's actions and bindings for them, so `mixer.stats.actions.total` goes down. Give the clip you passed to `play` or `bind`, the bound clip, or the clip of an action `play` returned (after a restart, a copy of the bound clip). A clip that holds part of the pose now (playing, fading in or out, or holding the last frame of a play-once clip) is not released, and `release` returns `false`: `stop` it first. It returns `true` when it released something. Playing the clip again later binds it again, from the shared bound clip.

Without it, an animator keeps one action per clip it has ever played until `dispose`, so an avatar that goes through all 25 clips of a set holds 25 actions with one in use.

### `releaseIdle()`

```ts
releaseIdle(): number;
```

Releases every clip that holds no part of the pose now (see `release`) and returns how many. Call it now and then on avatars that go through many clips, for example after each crossfade has ended.

### `stop(fade?)`

```ts
stop(fade?: number): void;
```

Fades the current action out over `fade` seconds (the animator's `fade` when left out), or stops it at once with `0`.

### `update(delta)`

```ts
update(delta: number): void;
```

Runs the crossfades, advances the mixer and moves the meshes' bounding spheres to the pelvis (see [Bounds and culling](#bounds-and-culling)). Fade durations use the magnitude of `mixer.timeScale`: zero pauses a fade, at half speed a fade takes twice as long, and reverse playback still fades toward the target weight. Call it once per frame with the seconds since the last. three's `Timer` measures them (`Clock` is deprecated since r183):

```ts
import { Timer } from 'three'; // r179 or later, see below

const timer = new Timer();
timer.connect(document); // no jump in time after the tab was hidden
renderer.setAnimationLoop((time) => {
  timer.update(time);
  animator.update(timer.getDelta());
  renderer.render(scene, camera);
});
```

`Timer` is part of `three` since r179. On r160 to r178, import it from `three/addons/misc/Timer.js` instead. Before r174, also leave out `timer.connect(document)`: there the timer watches the tab by itself and has no `connect`. With `@types/three` 0.160 or 0.161, call `timer.update()` without the argument: those typings do not know it.

### `dispose()`

```ts
dispose(): void;
```

Stops every action, uncaches the mixer's bindings and forgets every clip the animator bound. The avatar is not touched, except that its meshes' bounding spheres are handed back to three (set to `null`), which computes them again in the pose of the next frame it draws.

### Bounds and culling

three computes a skinned mesh's bounding sphere once, in the pose of the first frame it draws, and never moves it. A clip that carries the pelvis away from there (`walk` not in place travels 1.46 m, `sit_down_table` 0.72 m) leaves the sphere behind: seen from close by, the avatar's meshes are culled while they are on screen, and a `Raycaster` misses them.

The animator therefore keeps the bounds itself (the `bounds` option, on by default):

- Each skinned mesh gets one sphere, centred on `Bip01 Pelvis` (the skeleton's top bone on a rig without one).
- Its radius is how far the mesh can get from the pelvis in any pose: for every vertex and every bone that moves it, the length of the bone chain from the pelvis to that bone plus the vertex's distance from the bone, the largest of these, plus 5 % for the face shapes. It is measured once per geometry, when the first animator on it is made (1.2 ms for a `mid` avatar), and shared by clones. On `Female_Adult_01.mid` the spheres are 0.87 m (head), 0.88 m (hair and lashes) and 1.48 m (body); over its 25 clips no vertex comes nearer than 5 % of the radius to the surface.
- `update` moves each sphere's centre to where the pelvis is, from the positions, rotations and scales of the nodes between the avatar's root and the pelvis. It reads no matrices and no vertices.

Moving, turning or scaling `avatar.scene` needs nothing: the spheres are in each mesh's own space. The radius assumes the bones keep their lengths, which they do unless you scale bones below the pelvis or play clips that move or scale them (`rootPositionOnly: false`); in that case, or when you pose bones far outside a body's reach yourself, pass `bounds: false` and set `mesh.boundingSphere` or `mesh.frustumCulled` on `avatar.skinnedMeshes`. An avatar without an animator keeps three's own spheres, which are right as long as it stays where it was first drawn. A mesh's `boundingBox` is dropped in `update` when there is one (`Box3.setFromObject(avatar.scene)` computes it, in the pose of that moment, and `SkinnedMesh.raycast` then turns rays away on it): without a box three uses the sphere, and computes a fresh box the next time one is asked for. With `bounds: false` the box is left alone. A scale on `Bip01`, on the pelvis or on a node between them and `avatar.scene` is read in `update` and scales the radius, so it may change at any time and differ between clones.

Why this and not something simpler, measured in Chromium on an Apple M3 Pro, `Female_Adult_01.mid` (5,563 vertices in 3 meshes) walking, per frame:

| | 1 avatar | 200 avatars, all on screen | 200 avatars, one head close up |
|---|---|---|---|
| Spheres follow the pelvis (the default) | 0.0003 ms | 0.05 ms | 0.05 ms, 9 draw calls, 5.8 ms a frame |
| `computeBoundingSphere()` on every mesh each frame | 0.83 ms | 137 ms | 139 ms, 5 draw calls, 147 ms a frame |
| One sphere 3 m larger, never moved | 0 | 0 | 0, 31 draw calls, 8.9 ms a frame; wrong once a clip travels further than the margin |
| `frustumCulled = false` | 0 | 0 | 0, 801 draw calls, 19.7 ms a frame; a `Raycaster` still misses the avatar |

The first column of numbers is the cost of keeping the bounds; a whole frame (update and draw) takes 0.8 ms for one avatar and 16 to 18 ms for 200 on screen whichever way the bounds are kept, except for the 137 ms of recomputing them.

## Face expressions

Seven named expressions, made of ARKit face shapes, and a class that fades between them. The shapes are on every avatar at every level, including the three rigs without face bones.

![Seven expressions on Female_Adult_01, Male_Adult_01 and Female_Child_01 at mid, 256 px a face](images/expressions.webp)

```ts
import { FaceExpression } from 'rocketbox-threejs';

const face = new FaceExpression(avatar);
face.set('happy'); // fades in over 0.3 s
face.set('surprised', { fade: 0.15, weight: 0.7 });

// each frame
face.update(delta);
```

### `FaceExpression`

```ts
class FaceExpression {
  constructor(avatar: Avatar);
  readonly avatar: Avatar;
  readonly fading: boolean;
  set(expression: ExpressionName | Readonly<Record<string, number>>, options?: ExpressionSetOptions): void;
  update(delta: number): void;
  dispose(): void;
}
```

Sets an expression on one avatar. It writes only the shapes the expression uses, so visemes from lip sync, blinks and your own `setMorph` calls on other shapes keep their values. `fading` is `true` while a fade runs.

#### `set(expression, options?)`

Fades from the face as it is to `expression`: a name from [`EXPRESSIONS`](#expressions) or a table of weights by the file's own shape names (`{ AK_25_JawOpen: 0.4 }`; names the file does not have are skipped). Each shape starts from the value it has, so a second `set` during a fade turns it round without a jump. Shapes of the last expression that the new one does not use fade to 0, and are then left alone. `neutral` holds no shapes, so it fades the last expression out. The options are [`ExpressionSetOptions`](#expressionsetoptions): `weight` scales every shape (the result is clamped to 0 to 1), `fade` is in seconds (default 0.3; 0, a negative number, `NaN` or `Infinity` set the expression at once). Throws a `RangeError` for an unknown name.

#### `update(delta)`

Moves a fade on by `delta` seconds; call it each frame. Between fades it writes nothing.

**A shape two things write:** an expression and lip sync can both use a shape (`surprised` opens the jaw with `AK_25_JawOpen`, and so do the visemes' mouths). The later write wins. While a fade runs, `update` writes the expression's shapes each call, so call it before your lip sync if the mouth should win; once the fade is over, it leaves them alone until the next `set`.

#### `dispose()`

Sets the shapes it holds back to 0 at once, without a fade, and stops: `set` and `update` do nothing after it. Other shapes keep their values. Calling it twice does nothing. It does not dispose the avatar.

#### One face, one `FaceExpression`

Use one `FaceExpression` per avatar. Two on the same avatar each think they hold their shapes, so they write over each other and neither fades the other's shapes out. The same goes for a copy: `avatar.clone()` taken during a fade keeps the half-faded weights, and a new `FaceExpression` on the clone holds nothing, so setting `neutral` there does not clear them; call `resetMorphs()` on the clone first, or set the expression you want with `fade: 0`.

### `EXPRESSIONS`

```ts
const EXPRESSIONS: Readonly<Record<ExpressionName, Readonly<Record<string, number>>>>;
```

The weights of each named expression, by ARKit shape name (`AK_44_MouthSmileLeft: 1`). They were tuned by renders like the one above, on a woman, a man and a child at `mid`, and checked at `low` (the cut-down faces show the same expressions) and on Female_Adult_16, Police_Female_01 and Police_Male_02, whose rigs lack the face bones: the shapes are there and move, though a burqa, a visor or a balaclava hides most of the face. No expression uses the blink or gaze shapes (`AK_09_EyeBlinkLeft`, `AK_11_EyeLookDownLeft` and the other `EyeBlink` and `EyeLook` shapes), so a blinker and a look-at can run on top at any time: happy narrows the eyes with `EyeSquint`, not with a half blink. Copy a table and change it to make your own:

```ts
face.set({ ...EXPRESSIONS.happy, AK_25_JawOpen: 0.3 }); // a broader smile
```

### `ExpressionName`

```ts
type ExpressionName = 'neutral' | 'happy' | 'sad' | 'angry' | 'surprised' | 'afraid' | 'disgusted';
```

### `ExpressionSetOptions`

```ts
interface ExpressionSetOptions {
  weight?: number;
  fade?: number;
}
```

## `avatarLod`

```ts
function avatarLod(
  camera: Camera,
  avatar: AvatarTarget,
  levels: { mid: AvatarTarget; low: AvatarTarget },
  distances: AvatarLodDistances | number,
): 'mid' | 'low';
```

Shows the `mid` or the `low` copy of an avatar by its distance to the camera and hides the other (it sets `visible`). Call it each frame, or less often. It returns the level that is showing. It always switches between the two copies it is given; the near copy may be any level (`high` or `full`, say) passed as `mid`.

- `avatar`: what the distance is measured to, usually the group both copies sit in, or the `mid` copy.
- `distances`: the distance beyond which `low` shows (world units; the avatars are in metres), or [`AvatarLodDistances`](#avatarloddistances) `{ low, hysteresis? }`. `hysteresis` (default `0.1`) is a band around `low`, as a fraction of it, inside which the level does not change, so an avatar at the threshold does not flicker.

Each copy keeps its own skeleton: animate both, or the one showing.

`avatarLod` sets `visible` on both copies on every call, so to hide the avatar, hide the group they sit in, not the copies. Passing neither a number nor an object with a numeric `low` (a string from an input field, say) throws a `TypeError`. A negative or NaN distance throws a `RangeError` (`Infinity` keeps the `mid` copy), and `hysteresis` is clamped to 0 to 0.9.

## `boneKey`

```ts
function boneKey(name: string): string;
```

One key for a bone name, whatever wrote it. Drops a prefix up to the last `|` or `:` (`mixamorig:Hips`, `Armature|Bip01 Pelvis`), trims, lowercases, and turns runs of spaces, underscores and dashes into one space.

```ts
boneKey('Bip01_L_Thigh'); // 'bip01 l thigh'
boneKey('Armature|Bip01 L Thigh'); // 'bip01 l thigh'
```

## Clip sets

The shared animation clips (phase 3, [phase3.md](phase3.md)) come as one GLB per skeleton: `rocketbox-anims-female.glb` and `rocketbox-anims-male.glb`.

```ts
import { AvatarAnimator, clipSetUrl, clipSkeletonFor, loadClipSet } from 'rocketbox-threejs';

// Children match neither skeleton: fall back to their gender. `record` is
// the avatar's entry in the release's index.json.
const isMale = record.gender === 'male';
const clips = await loadClipSet(clipSetUrl(clipSkeletonFor(avatar) ?? (isMale ? 'male' : 'female'), '/animations/'));
new AvatarAnimator(avatar).play(clips.clipFor('idle', avatar)!);
```

### `loadClipSet(url, options?)`

```ts
function loadClipSet(url: string, options?: LoadClipSetOptions): Promise<ClipSet>;
```

Loads a clip file and returns a [`ClipSet`](#clipset). `options.loader` is your own `GLTFLoader`; every converted clip file uses `EXT_meshopt_compression`, so when your loader has no meshopt decoder, `loadClipSet` sets `MeshoptDecoder` on it (this changes your loader; a decoder you set yourself is kept). When left out, [`defaultAvatarLoader()`](#defaultavatarloader) is used. `options.onProgress` is called as a shared download progresses when the call that started the download passed an `onProgress` callback; a call that finds the set already loaded gets no events, and an aborted call stops receiving events (see [`loadAvatar`](#loadavatarsource-options) for the compressed-response note). See [`LoadClipSetOptions`](#loadclipsetoptions). A failed load throws as `loadAvatar` does: the error names the URL, keeps the loader's error as `cause`, and hints at the path or at the missing decoder, as the cause says. An empty URL is refused before loading, and a file with no clips (an avatar, say) is refused instead of giving an empty set.

`options.signal` cancels this call as it does for [`loadAvatar`](#cancelling-a-load): it rejects with the signal's reason (an `AbortError` by default). The load is shared, so one cancelled call never breaks the others: the download stops only when every call waiting on it was cancelled, and then the entry is dropped so the next call starts afresh. A call without a signal keeps the load going. The fetch can be stopped only when the first call had a signal and no call without one joined; otherwise the load runs to its end (through the loader as before when the first call had no signal). A call whose signal aborts after the set arrived changes nothing.

Calls with the same URL string and loader share one set, including concurrent calls. Different loaders do not share sets. Treat the shared set and its clips as read-only; clone a clip before editing it. Failed loads are not cached. The cache key is the exact URL string passed in: `'./x.glb'` and `'x.glb'` are separate entries, and a cached relative URL is not resolved again if the page address changes. Sets loaded by the default loader stay cached for the life of the page unless cleared with [`clearClipSetCache`](#clearclipsetcacheurl-options); a load that never settles also stays cached until cleared.

### `clearClipSetCache(url, options?)`

```ts
function clearClipSetCache(url: string, options?: LoadClipSetOptions): void;
```

Drops one cache entry. Pass the same URL and, if applicable, the same custom loader. The next load parses a new set. This does not mutate sets already held by callers or cancel a pending load. Clear an entry before reloading if you changed the custom loader's settings for the same URL.

### `clipSetFromGltf(gltf)`

```ts
function clipSetFromGltf(gltf: ClipSetSource | GLTF): ClipSet;
```

The same for a file you loaded yourself: pass the whole object `GLTFLoader` returns (on three before r180 the clips' info is read from its `parser.json`; see [`clipInfo`](#clipinfoclip) and [`ClipSetSource`](#clipsetsource)).

The build stores the set's skeleton and rest pelvis height in the scene's extras. Without them (a file from elsewhere, or one whose extras were stripped), `skeleton` is `null`, `restPelvisHeight` falls back to the `Bip01 Pelvis` node's own `position.y` (`0` when the scene has no such node), and `rest` is still measured from the scene's rig (or `null` when it lacks the bones [`restMeasures`](#restmeasuresavatar) needs). The clips' info is unaffected: it comes from each animation's own extras, not the scene's (see [`clipInfo`](#clipinfoclip)).

### `clipSetUrl(skeleton, base?)`

```ts
function clipSetUrl(skeleton: ClipSkeleton, base?: string | { baseUrl?: string | undefined }): string;
```

Joins the base path and `rocketbox-anims-<skeleton>.glb`, keeping any query string or fragment after the file name. `base` accepts a string or `{ baseUrl }` and defaults to `./animations/`; an empty base gives a relative file name.

```ts
clipSetUrl('female'); // './animations/rocketbox-anims-female.glb'
clipSetUrl('male', '/animations/?v=2'); // '/animations/rocketbox-anims-male.glb?v=2'
clipSetUrl('male', { baseUrl: '/animations/' }); // '/animations/rocketbox-anims-male.glb'
```

### `clipSkeletonFor(avatar)`

```ts
function clipSkeletonFor(avatar: AvatarTarget): ClipSkeleton | null;
```

`'female'` or `'male'` when the avatar is built on that clip set's skeleton (leg length within 0.5 % of the reference rig's, see [`CLIP_RIG_LEG_LENGTHS`](#clip_rig_leg_lengths)), else `null` (children: choose by gender, as in the example above). Four women use the male skeleton (`Police_Female_01`, `Fire_Female_01` to `03`), and this finds the male set for them.

### `ClipSet`

The clips of one skeleton. `loadClipSet` and `clipSetFromGltf` return one; the constructor is public for a set you assemble yourself:

```ts
new ClipSet(
  clips: readonly AnimationClip[],
  restPelvisHeight: number,
  rest: RestMeasures | null,
  skeleton?: ClipSkeleton | null,
);
```

`clips` is keyed by clip name, so a later clip with the same name replaces an earlier one. `skeleton` defaults to `null`.

| Property | Type | |
|---|---|---|
| `clips` | `ReadonlyMap<string, AnimationClip>` | The clips by name (`idle`, `walk`, `sit_down_chair`, …). |
| `names` | `string[]` (getter) | Clip names in file order. |
| `skeleton` | `ClipSkeleton \| null` | `female` or `male`, as the build wrote it; `null` for a file from elsewhere. |
| `restPelvisHeight` | `number` | Rest pelvis height of the rig the clips were made on, in metres. |
| `rest` | `RestMeasures \| null` | That rig's rest measures (see [`restMeasures`](#restmeasuresavatar)); `null` when the file has no such bones. |

#### `get(name)`

```ts
get(name: string): AnimationClip | undefined;
```

The clip as stored, or `undefined` when the set has no clip of that name.

#### `info(name)`

```ts
info(name: string): ClipInfo | null;
```

The clip's [`ClipInfo`](#clipinfo), or `null` when there is no such clip or it carries no info.

#### `scaleFor(avatar)`

```ts
scaleFor(avatar: AvatarTarget): number;
```

How much the pelvis track must be scaled for this avatar: its hip height over the clips' rig's, so the feet meet the ground as they did on the rig. `1` when either height is unknown, and also when the scale is within 0.5 % of 1 (the same skeleton plays as stored).

#### `clipFor(name, avatar)`

```ts
clipFor(name: string, avatar: AvatarTarget): AnimationClip | undefined;
```

The clip with its pelvis track scaled to the avatar (see `scaleFor`), cached per clip and scale; the stored clip itself when no scaling is needed, and `undefined` when there is no clip of that name.

### `clipInfo(clip)`

```ts
function clipInfo(clip: AnimationClip): ClipInfo | null;
```

What the build stored on a clip (`clip.userData`): `category`, `loop`, `rootMotion` (`'none'`, `'xy'` or `'xyz'`), `speed` (m/s, `xy` clips), `source`, and where the pelvis is at the first and the last frame (`start`, `end`); see [`ClipInfo`](#clipinfo). `null` for a clip from elsewhere (no `category` string in its `userData`). Fields the file left out take defaults: `loop` is `true` unless stored `false`, `rootMotion` is `'none'`, `speed` is `null`, `source` is `''`, and `start` and `end` are `null`. `end` is `null` for an in-place clip (`rootMotion` `'none'`) too, and a pose that is not three finite numbers and a finite yaw reads as `null`. Clip files from releases before 0.2.0 carry no `start` or `end`.

The info is in the file as glTF extras. GLTFLoader copies them to `clip.userData` from three r180; on r160 to r179 `loadClipSet` and `clipSetFromGltf` copy them, so the result is the same on every supported three. A clip you take from a `GLTFLoader` result yourself on those versions has no info until it has been through `clipSetFromGltf`.

### `restMeasures(avatar)`

```ts
function restMeasures(target: AvatarTarget): RestMeasures | null;
```

The [`RestMeasures`](#restmeasures) of the bind pose, in metres, read from the skin (unchanged while the avatar plays), or `null` without `Bip01 Pelvis`, `Bip01 L Foot` and `Bip01 L Toe0`. `target` is a scene handle (see [`AvatarTarget`](#avatartarget)) or a three.js object whose descendants hold the skinned mesh.

### `scaleRootMotion(clip, scale)`

```ts
function scaleRootMotion(clip: AnimationClip, scale: number): AnimationClip;
```

A copy of the clip with the `Bip01 Pelvis` translation (and, in its info, `speed` and the `start` and `end` positions) scaled; the headings stay. Only that track is new: the copy shares every other track, and the key times, with the source. When `scale` is 1 (within 1e-6) the clip itself is returned.

### `startForEnd(clip, target)`

```ts
function startForEnd(clip: AnimationClip, target: AvatarPlacement): AvatarPlacement;
```

Where to stand the avatar, and facing which way, so that playing `clip` to its end (not `inPlace`) leaves its pelvis at `target.position`, with the avatar facing `target.yaw`. For `sit_down_chair` and `sit_down_table` the target is the seat: where the hips go, and the way the seat faces. The result is in the same space as the target: set it on the avatar's object (`avatar.scene.position`, `avatar.scene.rotation.y`), which must be unscaled and turned about +Y only. Pass the clip `clipFor` fitted to the avatar, so the travel is this body's own.

The returned height is the target's less the clip's pelvis height at the end. A clip lowers the hips by its own amount (0.31 m on the female rig) whatever the seat, so most scenes keep their floor's height instead (`position.y = floorY`): the hips then end over the seat, at the clip's own sitting height. An in-place clip ends where it starts, so for one of those the result is where to stand it to begin with. See [Sitting on a chair](#sitting-on-a-chair).

Throws when the clip does not know where its pelvis ends: a clip from elsewhere (no [`ClipInfo`](#clipinfo)), one from a clip file older than 0.2.0 (no `start` or `end`), and a clip that travels but has no valid `end` (its start is never used in its place). The message says which.

### `placementAfter(done, placement, next)`

```ts
function placementAfter(done: AnimationClip, placement: AvatarPlacement, next: AnimationClip): AvatarPlacement;
```

Where the avatar must stand for `next` after it stood at `placement` and played `done` to its end, so the pelvis carries on from where `done` left it: the travel and the turn `done` made are moved onto the object. Call it when you switch clips, between frames (after `animator.update`, not inside the mixer's `finished` listener; see the recipe below), and switch with `fade: 0`: the object moves at that moment, so a crossfade would blend two poses that are in different places. The clips were made to follow each other (`sit_down_chair` ends in the first pose of `sit_chair_idle`, which starts like `stand_up_chair`), so the cut does not show. The height stays the placement's. Throws as `startForEnd` does, when `done` does not know where its pelvis ends or `next` where it starts.

### Sitting on a chair

The sit clips carry the hips onto a seat behind the avatar (`sit_down_chair`, 0.45 m back) or beside a table (`sit_down_table`, 0.65 m forward while the avatar turns a quarter to its right). [`startForEnd`](#startforendclip-target) says where to stand the avatar so the hips land on your seat, and [`placementAfter`](#placementafterdone-placement-next) moves the avatar onto the spot each clip left it, so the next one starts there.

```ts
import { Vector3 } from 'three';
import { AvatarAnimator, type AvatarPlacement, placementAfter, startForEnd } from 'rocketbox-threejs';

// `clips` is the avatar's clip set (see the top of this section), `chair` your chair's object;
// `renderer`, `scene`, `camera` and `timer` (three's `Timer`) are your own.

const clip = (name: string) => clips.clipFor(name, avatar)!; // fitted to this body
const animator = new AvatarAnimator(avatar);

// The seat: where the hips go, and the way the chair faces (its rotation.y; 0 faces +Z).
const seat = { position: new Vector3(2, 0.6, -1), yaw: chair.rotation.y };

const place = (at: AvatarPlacement) => {
  avatar.scene.position.copy(at.position);
  avatar.scene.rotation.y = at.yaw;
};

// 1. Stand where sitting down ends on the seat, on the floor, and sit down.
let at = startForEnd(clip('sit_down_chair'), seat);
at.position.y = 0; // the floor
place(at);
animator.play(clip('sit_down_chair')); // plays once and holds its last frame

// 2. Switch clips between frames, from where the last one left the avatar.
let playing = 'sit_down_chair';
let pending: string | null = null;
const switchTo = (next: string) => {
  at = placementAfter(clip(playing), at, clip(next));
  place(at);
  animator.play(clip(next), { fade: 0 });
  playing = next;
};
animator.mixer.addEventListener('finished', () => {
  // only note it: the switch happens after the update (see below)
  if (playing === 'sit_down_chair') pending = 'sit_chair_idle'; // sit there, looping
  else if (playing === 'stand_up_chair') pending = 'idle';
});

renderer.setAnimationLoop(() => {
  animator.update(timer.getDelta()); // `timer` as in your loop
  if (pending) {
    switchTo(pending);
    pending = null;
    animator.update(0); // pose the new clip before this frame is drawn
  }
  renderer.render(scene, camera);
});

// 3. Later, to stand up:
pending = 'stand_up_chair';
```

Do not switch inside the `finished` listener itself. The mixer sends it from within `update`, after it has stopped the finished clip, and a clip played there is first posed by the next `update`. So the frame in between is drawn in the bind pose, at the new spot, with the hips about 0.3 m up. Switching after `update`, then `update(0)`, poses the new clip in the same frame.

For a table, play `sit_down_table`, `sit_table_idle` and `stand_up_table` the same way. The turns (`turn_left_90`, `turn_right_90`) and `walk_start` and `walk_stop` chain the same: `placementAfter` turns the object by the 90° the clip turned the body. Played `inPlace`, a clip keeps its horizontal travel to itself, so neither helper applies.

The pelvis travel of each clip, measured on the two rigs the clips were made on (forward is +Z, left is +X, the heading positive to the left):

| Clip | Female: travel, heading | Male: travel, heading |
| --- | --- | --- |
| `sit_down_chair` | 0.45 m back, 0.31 m down, -6° | 0.46 m back, 0.30 m down, 0° |
| `sit_down_table` | 0.65 m forward, 0.31 m down, -96° | 0.65 m forward, 0.32 m down, -90° |
| `stand_up_chair` | 0.40 m forward, 0.31 m up, +6° | 0.42 m forward, 0.30 m up, 0° |
| `stand_up_table` | 0.39 m left, 0.16 m forward, 0.31 m up, +96° | 0.55 m left, 0.25 m forward, 0.32 m up, +90° |
| `turn_left_90` | 0.06 m left, +90° | no travel, +90° |
| `turn_right_90` | 0.15 m right, -90° | no travel, -90° |

`clipInfo(clip).start` and `.end` hold the exact values, scaled to the body in a clip from `clipFor`.

### `CLIP_RIG_LEG_LENGTHS`

```ts
const CLIP_RIG_LEG_LENGTHS: Readonly<Record<ClipSkeleton, number>>;
```

The leg lengths of the two rigs the clips were made on (`Female_Adult_01` and `Male_Adult_01` in the build), in metres: `{ female: 0.8344, male: 0.8023 }`. `clipSkeletonFor` compares an avatar's leg length (see `restMeasures`) with these.

### Clip-set types

#### `ClipSkeleton`

```ts
type ClipSkeleton = 'female' | 'male';
```

The two skeletons the Rocketbox clips were made on.

#### `RootMotion`

```ts
type RootMotion = 'none' | 'xy' | 'xyz';
```

How a clip's pelvis moves: in place, along the ground, or in height too (sitting down).

#### `ClipInfo`

```ts
interface ClipInfo {
  category: string;
  loop: boolean; // meant to loop (idles, walks) or to play once (sit down, wave)
  rootMotion: RootMotion;
  speed: number | null; // ground speed in m/s on the clip's own skeleton (walk clips), else null
  source: string; // the upstream clip, e.g. 'f_walk_neutral_01'
  start: RootPose | null; // the pelvis at the first frame
  end: RootPose | null; // the pelvis at the last frame of an 'xy' or 'xyz' clip; null for an in-place clip
}
```

What the build stored with each clip, in the glTF extras; read it with [`clipInfo`](#clipinfoclip) or `ClipSet.info`. `start` and `end` are `null` in clip files from releases before 0.2.0.

#### `RootPose`

```ts
interface RootPose {
  position: [number, number, number]; // metres: x to the avatar's left, y up from the floor, z forward
  yaw: number; // heading in radians, positive to the left (a turn about +Y); 0 is the rest pose's facing
}
```

Where a clip has the pelvis (`Bip01 Pelvis`) at one frame, in the clip's own space: the avatar's root, with the feet on y = 0 and the rest pose facing +Z. The heading is the turn of the pelvis's left-right axis about the vertical, so tipping the hips back to sit does not change it. Every clip starts at x = z = 0. The seated clips and the stand-up clips start at the same heading (-6° on the female set, 0.4° on the male set). `sit_down_chair` ends at that heading too, so it follows on without a turn; `sit_down_table` ends a quarter further right (-96° and -90°), and `placementAfter` turns the object by that quarter.

#### `AvatarPlacement`

```ts
interface AvatarPlacement {
  position: Vector3;
  yaw: number; // the object's rotation.y, in radians
}
```

Where an avatar stands, in the space of its object's parent: what [`startForEnd`](#startforendclip-target) takes and returns, and [`placementAfter`](#placementafterdone-placement-next) too.

#### `RestMeasures`

```ts
interface RestMeasures {
  legLength: number; // Bip01 Pelvis to Bip01 L Foot (the ankle), in metres
  hipHeight: number; // height of Bip01 Pelvis above Bip01 L Toe0, in metres
}
```

Body measures of a rig in its bind (rest) pose. `legLength` tells the two clip skeletons apart; `hipHeight` is what the pelvis track is scaled by.

#### `LoadClipSetOptions`

```ts
interface LoadClipSetOptions {
  loader?: GLTFLoader; // your own; MeshoptDecoder is set if missing (changes your loader)
  onProgress?: (event: ProgressEvent) => void; // receives progress for shared downloads started with onProgress; none for cached sets
  signal?: AbortSignal; // cancels this call
}
```

#### `ClipSetSource`

What [`clipSetFromGltf`](#clipsetfromgltfgltf) reads of a loaded glTF; the object GLTFLoader returns fits. On three before r180 the clips' info comes from `parser.json`, matched to each clip by name, so a filtered or reordered `animations` list is fine; without `parser` those clips have no info there.

```ts
interface ClipSetSource {
  scene: Object3D;
  animations: readonly AnimationClip[];
  parser?: { json?: { animations?: readonly { name?: string; extras?: unknown }[] } };
}
```

## Hands and props

Five clips mime holding something: `phone_talk`, `phone_text`, `drink`, `newspaper` and `work_table`. The rig has no prop bone, so the library puts the object under the hand bone itself, on a palm frame measured once on the two reference rigs.

```ts
import * as THREE from 'three';
import { attachToHand, clipProps } from 'rocketbox-threejs';

const phone = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.14, 0.008), new THREE.MeshStandardMaterial({ color: 0x202428 }));
let detach = () => {};

function play(name: string) {
  detach();
  animator.play(clips.clipFor(name, avatar)!);
  const [held] = clipProps(name); // phone_talk: { hand: 'right', grip: 'phone' }
  detach = held?.grip === 'phone' ? attachToHand(avatar, phone, held.hand, held.grip) : () => {};
}
```

### `attachToHand(avatar, object, hand, grip?)`

```ts
function attachToHand(avatar: AvatarTarget, object: Object3D, hand: Hand, grip?: Grip | HandGrip): () => void;
```

Adds `object` under a small `Object3D` (named `right hand prop` or `left hand prop`) on `Bip01 R Hand` or `Bip01 L Hand`, placed on the palm with the grip's offset, so the object follows the hand through any clip. `grip` is a name from [`HAND_GRIPS`](#hand_grips) or a [`HandGrip`](#handgrip) of your own; without one the object's origin sits in the middle of the palm, with its axes on the palm frame.

The palm frame has its origin in the middle of the palm's skin, +Y along the thumb and +Z out of the palm; +X runs towards the wrist on the right hand and towards the fingers on the left, because the left hand is the mirror image of the right: a grip is written for the right hand and mirrored for the left. The palm is placed from the nearer of the two reference rigs ([`HAND_RIGS`](#hand_rigs)) and scaled by the hand's own length (hand bone to the middle finger's base), so it fits a child's hand too; the grip's offset and the object are not scaled, since a phone is as big in any hand. An avatar you scale scales the object with it.

It returns `detach`, which takes the object out of the holder and removes the holder from the bone, leaving the avatar as it was. `detach` does not dispose the object (you own it, and `Avatar.dispose()` does not free it either) and can be called twice; when the object was moved elsewhere meanwhile, it stays there. `attachToHand` throws when the avatar has no such hand bone, and a `RangeError` for a hand or grip name it does not know, `null`, or a `HandGrip` whose `position` or `rotation` is not an array of three finite numbers.

[`clone()`](#clone) leaves what a hand holds out of the copy, so an avatar used as a template for a crowd gives clones with empty hands: attach to each copy with an object of its own (one object can sit in only one hand). The same goes for detail levels: each level's copy has its own skeleton, so an object attached to the `mid` copy is hidden with it when [`avatarLod`](#avatarlod) shows `low`. Attach an object to each level's copy.

The grips were set by eye on the clips that use them, on women, men and children. The clips' fingers do not close around an object, so a grip can only come close. In `work_table` the hand opens, pinches and closes while it works: the pen sits right only while the hand pinches, and rests loosely between the thumb and the fingers the rest of the time.

### `clipProps(clip)`

```ts
function clipProps(clip: AnimationClip | string): readonly HandProp[];
```

What a clip mimes holding, by the clip or its name: the hand and the grip for each object, from [`CLIP_PROPS`](#clip_props). Empty for every other clip.

| Clip | Hand | Grip |
|---|---|---|
| `phone_talk` | right | `phone` |
| `phone_text` | right | `phone_screen` |
| `drink` | right | `cup` |
| `newspaper` | left | `paper` |
| `work_table` | right | `pen` |

### `CLIP_PROPS`

```ts
const CLIP_PROPS: Readonly<Record<string, readonly HandProp[]>>;
```

The table `clipProps` reads, by clip name.

### `HAND_GRIPS`

```ts
const HAND_GRIPS: Readonly<Record<Grip, HandGrip>>;
```

Where each grip puts an object in the right hand's palm frame (see `attachToHand`). Each expects the object built centred on its own origin and upright, as the demo builds them from three's primitives:

| Grip | Object | Held |
|---|---|---|
| `phone` | a 7 × 14 × 0.8 cm box, its top at +Y, the screen facing +Z | to the ear |
| `phone_screen` | the same phone | lying in the palm, the screen up |
| `cup` | a cylinder 10 cm high and 3.5 cm in radius, the rim at +Y | the rim reaching the lips in `drink` |
| `paper` | a folded newspaper, 22 × 30 × 1 cm, the fold at +Y | hanging from the hand |
| `pen` | a 14 cm stick, the tip at +Y | between the thumb and the index finger |

An object of another size or shape needs a grip of its own: pass a [`HandGrip`](#handgrip), starting from one of these.

### `HAND_RIGS`

```ts
const HAND_RIGS: {
  readonly female: { readonly length: 0.0939; readonly palm: readonly [0.0516, 0.025, -0.0123] };
  readonly male: { readonly length: 0.0956; readonly palm: readonly [0.0526, 0.029, -0.0087] };
};
```

The right palm of the two rigs the clips were made on (`Female_Adult_01` and `Male_Adult_01`), in metres, in the hand bone's space: `length` from the hand bone to the middle finger's base, and `palm`, the middle of the palm's skin. In that space x runs along the fingers, y out of the palm and z towards the thumb; every Rocketbox rig, children's too, shares these axes, and the left hand is the mirror image (z negated).

### Hand types

#### `Hand`

```ts
type Hand = 'left' | 'right';
```

The avatar's own left or right hand.

#### `Grip`

```ts
type Grip = 'phone' | 'phone_screen' | 'cup' | 'paper' | 'pen';
```

The names of [`HAND_GRIPS`](#hand_grips).

#### `HandGrip`

```ts
interface HandGrip {
  readonly position: readonly [number, number, number]; // metres, in the palm frame
  readonly rotation: readonly [number, number, number]; // radians, XYZ order
}
```

Where a grip puts an object, written for the right hand.

#### `HandProp`

```ts
interface HandProp {
  readonly hand: Hand;
  readonly grip: Grip;
}
```

One object a clip mimes holding; see [`clipProps`](#clippropsclip).

## Types

### `AvatarLodLevel`

```ts
type AvatarLodLevel = 'high' | 'mid' | 'low' | 'full';
```

The levels the pipeline writes for every avatar, as `<id>.<lod>.glb`:

| Level | Textures | Mesh | Face shapes |
|---|---|---|--:|
| `high` | 2048 px | full | 67 |
| `mid` | 1024 px | full | 67 |
| `low` | 512 px | simplified (50 to 75% of the triangles) | 67 |
| `full` | 1024 px | full | 175 |

`AvatarRef.lod` takes any of them; `mid` is the default.

### `AvatarTarget`

```ts
type AvatarTarget = Object3D | { readonly scene: Object3D };
```

The animator, clip helpers and LOD accept a bare three.js object or a scene handle, including an avatar from another copy of the package.

### `AvatarRef`

```ts
interface AvatarRef {
  id: string; // file name without the suffix, such as 'Business_Female_01'
  lod?: AvatarLodLevel; // 'high' | 'mid' | 'low' | 'full'; 'mid' when left out
  baseUrl?: string; // folder or URL the files are served from; the page's own folder when left out
}
```

### `AvatarOptions`

```ts
interface AvatarOptions {
  castShadow?: boolean; // set on every mesh; left as loaded when undefined
  receiveShadow?: boolean; // set on every mesh; left as loaded when undefined
  hair?: HairOptions | false; // see below; false leaves the materials as loaded
}

interface HairOptions {
  alphaTest?: number; // default 0.02
  renderOrder?: number; // default 1
}
```

`hair` sets up the alpha-blended materials (hair cards, eyelashes, glasses) when the avatar is wrapped: each gets `material.alphaTest` (the clear texels are cut, so they no longer hide what is behind), and each mesh that uses one gets `renderOrder` (drawn after the opaque body). It is on by default; pass `hair: false` to keep the files' own settings, or other values. Clones share the materials, so changing `alphaTest` on one copy later changes it on all.

### `LoadAvatarOptions`

```ts
interface LoadAvatarOptions extends AvatarOptions {
  loader?: GLTFLoader;
  onProgress?: (event: ProgressEvent) => void;
  signal?: AbortSignal; // see "Cancelling a load"
}
```

### `MorphBinding`

```ts
interface MorphBinding {
  readonly mesh: Mesh;
  readonly index: number; // index into mesh.morphTargetInfluences
}
```

### `AvatarAnimatorOptions`

```ts
interface AvatarAnimatorOptions {
  rootBone?: string;
  inPlace?: boolean;
  fade?: number;
  rootPositionOnly?: boolean;
  bounds?: boolean;
  warnUnmatched?: boolean;
}
```

### `BindReport`

```ts
interface BindReport {
  readonly clip: AnimationClip;
  readonly kept: readonly string[];
  readonly missing: readonly string[];
  readonly positionsDropped: readonly string[];
  readonly unmatched: boolean;
}
```

What [`bindReport`](#bindreportclip-inplace) returns.

### `PlayOptions`

```ts
interface PlayOptions {
  fade?: number;
  loop?: boolean;
  inPlace?: boolean;
  timeScale?: number;
  restart?: boolean;
}
```

### `AvatarLodDistances`

```ts
interface AvatarLodDistances {
  low: number;
  hysteresis?: number;
}
```
