# Getting started

This page takes you from nothing to an animated avatar with face shapes and two levels of detail. Every call here is part of the `rocketbox-threejs` package; the full reference is [docs/api.md](https://github.com/ch-bas/rocketbox-threejs/blob/main/docs/api.md).

## 1. Install the loader

Install the loader from npm:

```bash
npm install rocketbox-threejs three
```

`three` is a peer dependency (r160 or later). The package is ES modules only and has no side effects on import. It imports `GLTFLoader`, `MeshoptDecoder` and `SkeletonUtils` from `three/addons/`.

To work on the loader itself, build it from the repository and depend on its `src/` folder:

```bash
git clone https://github.com/ch-bas/rocketbox-threejs.git
cd rocketbox-threejs
npm install
npm run build:lib   # writes src/dist/
```

A fresh checkout has no `src/dist/`: run `npm run build:lib` before using the library, and again after pulling changes. Then, in your app, add it as a local dependency (for example `npm install ../rocketbox-threejs/src`, or a `file:` or workspace dependency).

Such a linked install can resolve a second copy of three.js, the one in the repository's own `node_modules`, and two copies break `instanceof` checks and shared state. With Vite, dedupe it in `vite.config.js`:

```js
export default { resolve: { dedupe: ['three'] } };
```

## 2. Get the avatar files

The `.glb` files are not in git. They come with the GitHub release `v0.1.0` on the [releases page](https://github.com/ch-bas/rocketbox-threejs/releases), one zip per level with all 115 avatars (MB of 2^20 bytes):

| File | Content | Size |
| --- | --- | --: |
| `rocketbox-threejs-mid.zip` | `<Name>.mid.glb`, the default | 102.4 MB |
| `rocketbox-threejs-low.zip` | `<Name>.low.glb`, for crowds and phones | 38.0 MB |
| `rocketbox-threejs-high.zip` | `<Name>.high.glb`, 2048 px textures | 331.3 MB |
| `rocketbox-threejs-full.zip` | `<Name>.full.glb`, all 175 face shapes | 117.6 MB |
| `rocketbox-threejs-thumbs.zip` | `<Name>.webp`, 256 x 144 thumbnails (posed after v0.1.0) | 0.5 MB |
| `rocketbox-threejs-animations.zip` | the 25 shared clips: `rocketbox-anims-female.glb`, `rocketbox-anims-male.glb` and their `index.json` | 1.7 MB |
| `index.json` | every avatar's metadata, and each file's size and sha256 | |

Each zip also holds `LICENSE-ROCKETBOX.md` and `CREDITS.md`; ship the licence with the files. The avatar zips hold the release's `index.json`; the animations zip holds the clips' own `index.json` instead. Unzip the animations zip into its own folder, for example `/animations/`. You can also build them yourself (see [[Building from source]]).

Unzip the files you need into your app and serve them, for example from `/avatars/`:

```
public/avatars/Female_Adult_01.mid.glb
public/avatars/Female_Adult_01.low.glb
public/avatars/Female_Adult_01.full.glb
```

File names are always `<Name>.<level>.glb`. See [[Levels of detail and file sizes]] for what each level holds.

## 3. Load an avatar

```ts
import { loadAvatar } from 'rocketbox-threejs';

const avatar = await loadAvatar(
  { id: 'Female_Adult_01', lod: 'mid', baseUrl: '/avatars' },
  { castShadow: true, receiveShadow: true },
);
scene.add(avatar.scene);
```

- The first argument is either an `AvatarRef` (`{ id, lod?, baseUrl? }`) or a plain URL. `lod` is `'high'`, `'mid'`, `'low'` or `'full'`, and defaults to `'mid'`: `loadAvatar({ id: 'Female_Adult_01', lod: 'full', baseUrl: '/avatars' })` loads `/avatars/Female_Adult_01.full.glb`.
- `avatarUrl(ref)` gives you the URL without loading: `avatarUrl({ id: 'Male_Adult_01' })` is `'Male_Adult_01.mid.glb'`.
- Options: `castShadow` and `receiveShadow` (set on every mesh), `onProgress` (passed to `GLTFLoader.loadAsync`) and `loader`.
- To use your own `GLTFLoader` (with a `LoadingManager`, say), pass it as `{ loader }`; if it has no meshopt decoder, `loadAvatar` sets `MeshoptDecoder` on it for you (this changes your loader; a decoder you set yourself is kept):

```ts
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { loadAvatar } from 'rocketbox-threejs';

const loader = new GLTFLoader(manager).setMeshoptDecoder(MeshoptDecoder);
const avatar = await loadAvatar({ id: 'Male_Adult_01' }, { loader });
```

If you already loaded the glTF yourself, wrap it with `avatarFromGltf(gltf)`. It takes ownership: the returned `Avatar` then owns the scene's geometries, materials and textures and frees them in `dispose()`.

Wrap only a glTF that nothing else holds on to. A loader cache such as drei's `useGLTF` hands the same scene to every caller, and the avatar's `dispose()` would free textures and geometry that the cache, and everything else that took the scene from it, still use. Load with `loadAvatar` (or a `GLTFLoader` of your own) instead, and share copies with `clone()`.

The avatar is in metres, stands with its feet on y = 0 and faces +Z.

## 4. Set face shapes

```ts
avatar.setMorph('AK_44_MouthSmileLeft', 0.8);
avatar.setMorph('AK_45_MouthSmileRight', 0.8);
avatar.setMorph('AA_VI_13_O', 0.5); // viseme "O"

avatar.getMorph('AK_44_MouthSmileLeft'); // 0.8
console.log([...avatar.morphs.keys()]); // every shape in this file
avatar.resetMorphs(); // all back to 0
```

`setMorph` sets the shape on every mesh that carries it (the head and the eyelashes) and returns `false` when the file has no shape of that name. The default files carry the 52 ARKit shapes (`AK_…`) and 15 visemes (`AA_VI_…`); `full` carries all 175. See [Face shapes](Face-shapes).

## 5. Play an animation

The avatar files carry no clips (`avatar.animations` is empty). The 25 shared clips come in two separate files, one per skeleton: `rocketbox-anims-female.glb` and `rocketbox-anims-male.glb`, in the release's `rocketbox-threejs-animations.zip`. Serve them from your app, for example from `/animations/`. `AvatarAnimator` plays them with crossfades.

```ts
import { Timer } from 'three'; // r179 or later, see below
import { AvatarAnimator, clipSetUrl, clipSkeletonFor, loadClipSet } from 'rocketbox-threejs';

// the set made on this avatar's skeleton; children match neither: choose by gender
const clips = await loadClipSet(clipSetUrl(clipSkeletonFor(avatar) ?? (isMale ? 'male' : 'female'), '/animations/'));

const animator = new AvatarAnimator(avatar, { fade: 0.3 });
const idle = clips.clipFor('idle', avatar); // fitted to this body
if (idle) animator.play(idle);

// later: crossfade over 0.5 s to a walk that stays in place
const walk = clips.clipFor('walk', avatar);
if (walk) animator.play(walk, { inPlace: true, fade: 0.5 });

const timer = new Timer();
timer.connect(document); // no jump in time after the tab was hidden
renderer.setAnimationLoop((time) => {
  timer.update(time);
  animator.update(timer.getDelta());
  renderer.render(scene, camera);
});
```

`Timer` replaces `Clock`, which three.js deprecates since r183 (it logs a warning). It is part of `three` since r179: on r160 to r178, import it from `three/addons/misc/Timer.js` instead, and before r174 also leave out `timer.connect(document)`, which that version does by itself. `AvatarAnimator` also plays any other `AnimationClip` whose tracks use the Biped bone names (`Bip01 Pelvis` or `Bip01_Pelvis`, …). See [[Rig and animation]] for the clip list, why `clipFor` scales the hips, and which avatars use which set.

`play` options: `fade` (seconds, `0` cuts), `loop` (default: the clip's own flag, so `wave` plays once and `idle` loops; `false` plays once and holds the last frame), `inPlace`, `timeScale` and `restart`. `animator.stop(fade?)` fades the current clip out; `animator.current` is the action playing now.

## 6. Switch levels of detail

Load both levels, put them in one group, and let `avatarLod` show one of them each frame:

```ts
import { Group } from 'three';
import { avatarLod, loadAvatar } from 'rocketbox-threejs';

const [mid, low] = await Promise.all([
  loadAvatar({ id: 'Male_Adult_01', lod: 'mid', baseUrl: '/avatars' }),
  loadAvatar({ id: 'Male_Adult_01', lod: 'low', baseUrl: '/avatars' }),
]);
const person = new Group();
person.add(mid.scene, low.scene);
scene.add(person);

renderer.setAnimationLoop(() => {
  // low beyond 12 m, with a 10% band so it does not flicker at the threshold
  avatarLod(camera, person, { mid, low }, { low: 12, hysteresis: 0.1 });
  renderer.render(scene, camera);
});
```

`avatarLod` sets `visible` on the two copies and returns `'mid'` or `'low'`. It always switches between the two copies it is given; the near one may be another level, such as `high`, passed as `mid`. The distance can also be a plain number (`avatarLod(camera, person, { mid, low }, 12)`, hysteresis `0.1`). The 12 m above is an example, not a measured recommendation.

Each copy has its own skeleton. Give each its own `AvatarAnimator`, or animate only the one showing.

## 7. Copies and clean-up

```ts
const second = avatar.clone(); // own bones and face weights, shared GPU data
second.scene.position.x = 1;
scene.add(second.scene);

second.dispose(); // GPU data stays: the original still uses it
avatar.dispose(); // last user: geometries, materials and textures are freed
animator.dispose(); // stops the mixer; does not touch the avatar
```

`dispose()` removes the avatar's scene from its parent, frees its skeletons' bone textures and, when no clone still uses them, its geometries, materials and textures. Calling it twice does nothing. `clone()` on a disposed avatar throws.

## Without the loader

The files need nothing but three's meshopt decoder:

```js
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';

const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
const gltf = await loader.loadAsync('/avatars/Female_Adult_01.mid.glb');
scene.add(gltf.scene);

gltf.scene.traverse((object) => {
  const index = object.morphTargetDictionary?.AK_25_JawOpen;
  if (index !== undefined) object.morphTargetInfluences[index] = 0.4;
});
```

Things to know:

- GLTFLoader replaces spaces in node names with underscores: `Bip01 L Thigh` becomes `Bip01_L_Thigh` (the original is kept in `userData.name`).
- The hair and eyelash material is alpha-blended; see [[Materials and rendering tips]].
- The body is a separate mesh without morph targets; the head and hair carry the face shapes.

## Next

- The [examples](https://github.com/ch-bas/rocketbox-threejs/tree/main/examples) to copy from: a single HTML file with no build step, the loader with Vite (a crowd of 20 with two levels), React Three Fiber, and MediaPipe face tracking.
- [[Materials and rendering tips]] before you ship.
- The [demo](https://github.com/ch-bas/rocketbox-threejs/tree/main/demo) (`npm run demo`) shows the loader in a gallery and a viewer.
