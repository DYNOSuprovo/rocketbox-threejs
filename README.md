<p align="center"><b>English</b> · <a href="README.de.md">Deutsch</a> · <a href="README.tr.md">Türkçe</a> · <a href="README.fr.md">Français</a> · <a href="README.zh-Hans.md">中文</a> · <a href="README.ja.md">日本語</a> · <a href="README.id.md">Bahasa Indonesia</a> · <a href="README.es.md">Español</a> · <a href="README.pt-BR.md">Português</a> · <a href="README.hi.md">हिन्दी</a></p>

# rocketbox-threejs

The Microsoft Rocketbox avatars, converted to optimised glTF for three.js.

[![CI](https://github.com/ch-bas/rocketbox-threejs/actions/workflows/ci.yml/badge.svg)](https://github.com/ch-bas/rocketbox-threejs/actions/workflows/ci.yml) [![Licence: MIT](https://img.shields.io/badge/licence-MIT-blue.svg)](LICENSE) [![npm](https://img.shields.io/npm/v/rocketbox-threejs.svg)](https://www.npmjs.com/package/rocketbox-threejs)

<p align="center">
  <a href="https://ch-bas.github.io/rocketbox-threejs/"><img src="docs/images/hero.webp" alt="Eleven Rocketbox avatars on one floor, posed with the shared clips: on the phone, walking, waving, talking and drinking" width="100%"></a>
</p>

[Microsoft Rocketbox](https://github.com/microsoft/Microsoft-Rocketbox) is a library of 115 rigged, MIT-licensed human avatars with facial blendshapes, made for research and VR. Its sources are FBX files and uncompressed TGA textures, about 10 GB in all. This project turns them into small `.glb` files that three.js loads directly, and adds a small loader for face shapes, animation and detail levels. [Live demo](https://ch-bas.github.io/rocketbox-threejs/).

> **Status:** phases 1, 2 and 3 are done. All 115 avatars convert, none
> fails, in four levels:
>
> | Level  | 115 avatars | gzip     | Per avatar |
> | ------ | ----------: | -------: | ---------: |
> | `high` |    358.5 MB | 331.2 MB |    3.12 MB |
> | `mid`  |    129.1 MB | 102.4 MB |    1.12 MB |
> | `low`  |     59.0 MB |  37.9 MB |    0.51 MB |
> | `full` |    185.3 MB | 117.6 MB |    1.61 MB |
>
> 25 shared animation clips play on every avatar: one file per skeleton,
> 1.32 MB for the female clips and 1.46 MB for the male clips. The loader
> library is written and tested. Findings:
> [docs/phase1.md](docs/phase1.md), [docs/phase2.md](docs/phase2.md),
> [docs/phase3.md](docs/phase3.md).

<table>
  <tr>
    <td width="50%"><a href="https://ch-bas.github.io/rocketbox-threejs/"><img src="docs/demo/gallery-desktop.jpg" alt="The demo's gallery: avatar cards with search and filters for age, gender and profession" width="100%"></a></td>
    <td width="50%"><a href="https://ch-bas.github.io/rocketbox-threejs/"><img src="docs/demo/viewer-desktop.jpg" alt="The demo's viewer: Business_Female_01 waving, with the level switch, the animation picker and file stats" width="100%"></a></td>
  </tr>
  <tr>
    <td align="center"><sub>Gallery: search and filter the 115 avatars</sub></td>
    <td align="center"><sub>Viewer: detail levels, clips, face shapes and file stats</sub></td>
  </tr>
</table>

<p align="center">
  <a href="https://ch-bas.github.io/rocketbox-threejs/"><img src="docs/demo/gallery-phone.jpg" alt="The gallery on a phone" width="180"></a>&nbsp;&nbsp;
  <a href="https://ch-bas.github.io/rocketbox-threejs/"><img src="docs/demo/viewer-phone.jpg" alt="The viewer on a phone" width="180"></a>&nbsp;&nbsp;
  <a href="https://ch-bas.github.io/rocketbox-threejs/"><img src="docs/demo/viewer-phone-controls.jpg" alt="The animation picker on a phone" width="180"></a>
  <br><sub>On a phone</sub>
</p>

## Download

The converted files are published as zips on the [releases page](https://github.com/ch-bas/rocketbox-threejs/releases), from release `v0.1.0` on. Each zip holds every avatar at one level, plus `index.json` (each avatar's metadata, file sizes and sha256), `LICENSE-ROCKETBOX.md` and `CREDITS.md`:

| File                           |     Size |
| ------------------------------ | -------: |
| `rocketbox-threejs-mid.zip`    | 102.4 MB |
| `rocketbox-threejs-low.zip`    |  38.0 MB |
| `rocketbox-threejs-full.zip`   | 117.6 MB |
| `rocketbox-threejs-high.zip`   | 331.3 MB |
| `rocketbox-threejs-thumbs.zip` |   0.5 MB |
| `rocketbox-threejs-animations.zip` | 1.7 MB |

The thumbs zip holds a 256 × 144 WebP thumbnail of each avatar, on a transparent background. After v0.1.0 they are posed: a relaxed idle from the shared clips, a three-quarter view head to toe and the studio light of the picture at the top, all at one scale, so children stand smaller. v0.1.0 has the upstream A-pose previews. The animations zip holds the two clip files and their own `index.json` (see [Animations](#animations)); unzip it into an `animations/` folder. A copy of `index.json` next to the zips also lists their sizes and sha256. MB here is 2^20 bytes. To use one avatar, unzip a level and copy its `.glb` files to your app.

## Contents

- [Download](#download)
- [Features](#features)
- [The avatars](#the-avatars)
- [Animations](#animations)
- [Quick start](#quick-start)
- [Use the files directly](#use-the-files-directly)
- [Examples](examples/)
- [Building from source](#building-from-source)
- [Project layout](#project-layout)
- [Roadmap](#roadmap)
- [Contributing](#contributing)
- [Credits and licence](#credits-and-licence)

## Features

- **Small files.** WebP textures and meshopt-compressed geometry: 1.12 MB per avatar at `mid` and 0.51 MB at `low` on average, from 37 to 230 MB of source files per avatar.
- **Plain glTF.** Standard `.glb` files that load with three.js's own `GLTFLoader` and `MeshoptDecoder`, or in any glTF viewer that reads `EXT_meshopt_compression` and `EXT_texture_webp`.
- **Clean rigs.** Metres, feet on y = 0, facing +Z, an identity root, and the original 3ds Max Biped bone names and axes, so Rocketbox animations still match bone for bone.
- **Face shapes.** ARKit blendshapes and visemes in every file, for face tracking and lip sync; all 175 upstream shapes in a separate file.
- **Fixed materials.** Colour maps no longer tinted, hair cards that do not shine like glass, body and head never transparent, roughness derived from the specular maps.
- **Shared animations.** 25 clips (idles, walks, sitting, gestures, everyday actions) for both skeletons, in two files of 1.32 and 1.46 MB. They play on all 115 avatars, children included.
- **A small loader** (`rocketbox-threejs`, TypeScript, no dependencies beyond three.js): load by name, set face shapes by name, play clips with crossfades and in-place walking, fit clips to each body, switch detail levels by distance, and dispose shared GPU resources safely.
- **[Expressions, props and seating](#expressions-props-and-seating).** Fade between seven expressions, put a cup in a moving hand or line up a sitting animation with a chair in your scene.

## The avatars

115 avatars at the pinned upstream commit ([docs/catalog.md](docs/catalog.md)), all converted:

| Category    | Female |   Male |   Total |
| ----------- | -----: | -----: | ------: |
| Adults      |     19 |     21 |      40 |
| Children    |      2 |      2 |       4 |
| Professions |     20 |     51 |      71 |
| **All**     | **41** | **74** | **115** |

Professions: business 11, fire 10, construction 9, medical 8, military 8, police 8, sports 6, pilot 5, security 2, and one each of chef, delivery, gardener and wood (names from the upstream prefixes).

<details>
<summary><b>All 115 avatars</b></summary>
<br>
<img src="docs/images/avatars.webp" alt="All 115 avatars in the same idle pose, each labelled with its name" width="100%">
</details>

### Levels

Each avatar is written as `<Name>.<level>.glb`, in all four levels:

| Level  | Textures | Mesh                                          | Face shapes | Size per avatar |
| ------ | -------- | --------------------------------------------- | ----------: | --------------: |
| `mid`  | 1024 px  | full, 4,344 to 15,517 triangles               |          67 | 0.37 to 2.15 MB |
| `low`  | 512 px   | simplified: 50 to 75% of the triangles kept   |          67 | 0.16 to 0.96 MB |
| `full` | 1024 px  | full                                          |         175 | 0.47 to 2.79 MB |
| `high` | 2048 px  | full                                          |          67 | 1.16 to 7.24 MB |

`mid` is the default; `low` is meant for crowds and phones; over all 115 avatars it keeps 62% of the triangles. A server that gzips `.glb` files saves another 21% at `mid` and 36% at `low` (totals over all avatars). Sizes in MB of 2^20 bytes, from `out/report.json`.

### Face shapes

The default files keep 67 of the 175 upstream shapes:

- **ARKit** (52): `AK_01_BrowDownLeft` to `AK_52_TongueOut`, the set web face tracking uses;
- **visemes** (15): `AA_VI_00_Sil` to `AA_VI_14_U`, the Oculus lip-sync set.

`full` adds the FACS action units (`AU_…`, 48), SRanipal (`SR_…`, 42) and the Headbox jaw, tongue and nostril extras (`HB_…`, 17), for research and VR face trackers. Other selections can be built with `--morphs` (see [Building from source](#building-from-source)).

## Animations

<p align="center">
  <img src="docs/images/clips.webp" alt="Five avatars playing five clips in a loop: walk, talk, wave, phone_talk and drink">
</p>

The Rocketbox animations were made on two skeletons, one female and one male. 25 clips of the [shortlist](docs/catalog.md#shortlist-for-a-house-or-walkthrough-app) are converted for both, one file per skeleton:

| File                         | Clips |    Size |    gzip |
| ---------------------------- | ----: | ------: | ------: |
| `rocketbox-anims-female.glb` |    25 | 1.32 MB | 0.81 MB |
| `rocketbox-anims-male.glb`   |    25 | 1.46 MB | 0.94 MB |
| `index.json`                 |       |   30 KB |         |

The source FBX files of these clips are 133.8 MB, so the glTF files are 48 times smaller. Both files have the same 25 clip names:

| Category | Clips |
| -------- | ----- |
| idle     | `idle`, `idle_breathe`, `idle_look_around`, `yawn` |
| walk     | `walk`, `stroll`, `walk_start`, `walk_stop`, `turn_left_90`, `turn_right_90` |
| sit      | `sit_down_chair`, `sit_chair_idle`, `stand_up_chair`, `sit_down_table`, `sit_table_idle`, `stand_up_table` |
| gesture  | `talk`, `listen`, `wave` |
| action   | `phone_talk`, `phone_text`, `drink`, `newspaper`, `knock_door`, `work_table` |

`index.json` lists every clip with its category, loop flag, root motion, duration, walking speed and size. The files hold only animation data: no mesh and no skin. The clips play on the avatars of the other skeleton too, and on the children, whose hips the loader scales to their size. Details, measurements and known problems: [docs/phase3.md](docs/phase3.md).

## Quick start

Runnable examples to copy from are in [`examples/`](examples/): a single HTML file without a build step, the loader with Vite (a crowd with two levels of detail), React Three Fiber, MediaPipe face tracking, and an avatar table built with FrontFamily next to a three.js viewer ([`examples/react-avatar-table/`](examples/react-avatar-table/)). You can also [try them live on the demo site](https://ch-bas.github.io/rocketbox-threejs/#examples).

Install the loader from npm; three.js is a peer dependency. The package is ESM-only (there is no CommonJS build), so load it with `import`, or with `require()` on Node 22.12+ and 20.19+; on older versions use `await import('rocketbox-threejs')`:

```bash
npm install rocketbox-threejs three
```

To work on the loader itself, build it from this repository and depend on the `src/` folder:

```bash
npm install
npm run build:lib   # writes src/dist/; a fresh checkout has no dist/ until then
```

In your app, `npm install ../rocketbox-threejs/src` (or a `file:` or workspace dependency). Unlike the npm package, a linked install like this can resolve a second copy of three.js, the one in the repository's own `node_modules`, and two copies break `instanceof` checks and shared state. With Vite, dedupe it:

```js
// vite.config.js
export default { resolve: { dedupe: ['three'] } };
```

The loader also works with three's `WebGPURenderer`: tested with three r187, on WebGPU and on its WebGL 2 fallback. Import from `three/webgpu`, call `await renderer.init()` before the first frame, and make sure `three` and `three/webgpu` are one copy of three. See [Renderers](docs/api.md#renderers).

The `.glb` files are not in git. Take them from the [release zips](#download), or build them (see [Building from source](#building-from-source)), and serve them from your app, for example from `/avatars/`.

### Load an avatar

```ts
import { loadAvatar } from 'rocketbox-threejs';

const avatar = await loadAvatar({ id: 'Female_Adult_01', lod: 'mid', baseUrl: '/avatars' }, { castShadow: true });
scene.add(avatar.scene);
```

`lod` is `'high'`, `'mid'` (the default), `'low'` or `'full'`. Use a nonempty `id`. A query on `baseUrl` stays at the end of the file URL. `loadAvatar` also takes a plain URL (`'/avatars/Female_Adult_01.full.glb'`) and an optional `GLTFLoader` of your own; if your loader has no meshopt decoder, `loadAvatar` sets `MeshoptDecoder` on it (this changes your loader; a decoder you set yourself is kept).

When a newer choice overtakes a load (an avatar picker, say), cancel it with an `AbortSignal`: the load rejects with an `AbortError`, the download stops, and the library frees what it had already loaded. `loadClipSet` takes a `signal` too.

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

### Set a face shape

```ts
avatar.setMorph('AK_44_MouthSmileLeft', 0.8);
avatar.setMorph('AK_45_MouthSmileRight', 0.8);
avatar.setMorph('AA_VI_13_O', 0.5); // viseme "O"

console.log([...avatar.morphs.keys()]); // every shape in the file
avatar.resetMorphs();
```

`setMorph` sets the shape on every mesh that carries it (head, eyelashes) and returns `false` when the file has no shape of that name.

### Play an animation

Serve the clip files from your app, for example from `/animations/`, and load the set that fits the avatar. `clipFor` returns a clip fitted to that avatar's body; `AvatarAnimator` plays it with crossfades. Both accept an avatar or a scene handle from another copy of the package.

```ts
import { Timer } from 'three'; // r179 or later, see below
import { AvatarAnimator, clipInfo, clipSetUrl, clipSkeletonFor, loadClipSet } from 'rocketbox-threejs';

// The clip set made on this avatar's skeleton. Children match neither
// skeleton: for them, choose the set of their gender.
const skeleton = clipSkeletonFor(avatar) ?? (isMale ? 'male' : 'female');
const clips = await loadClipSet(clipSetUrl(skeleton, '/animations/'));
console.log(clips.names); // ['idle', 'idle_breathe', …, 'work_table']

const animator = new AvatarAnimator(avatar, { fade: 0.3 });
const idle = clips.clipFor('idle', avatar); // hip track scaled to this body
if (idle) animator.play(idle);

let speed = 0; // m/s
const timer = new Timer();
timer.connect(document); // no jump in time after the tab was hidden
renderer.setAnimationLoop((time) => {
  timer.update(time);
  const delta = timer.getDelta();
  avatar.scene.position.addScaledVector(direction, speed * delta);
  animator.update(delta);
  renderer.render(scene, camera);
});

// later: crossfade to a walk that stays in place, and move the
// avatar at the clip's own speed, so the feet do not slide
const walk = clips.clipFor('walk', avatar);
if (walk) {
  animator.play(walk, { inPlace: true, fade: 0.5 });
  speed = clipInfo(walk)?.speed ?? 0; // already scaled to this body
}
```

`direction` is a unit `Vector3` on the ground; the avatars face +Z. `clipSkeletonFor` returns `'female'`, `'male'` or `null`. Four women are built on the male skeleton, and it finds the right set for them. The clip files need the meshopt decoder: `loadClipSet` uses `defaultAvatarLoader()`, or takes your own as `{ loader }` (setting `MeshoptDecoder` on it if it has none; a decoder you set yourself is kept). Calls with the same URL and loader share one set; treat its clips as read-only. Use [`clearClipSetCache`](docs/api.md#clearclipsetcacheurl-options) to release a cached entry.

`AvatarAnimator` also plays any other `AnimationClip` whose tracks use the Biped bone names (`Bip01 Pelvis` or `Bip01_Pelvis`, …). `Timer` replaces `Clock`, which three.js deprecates since r183 (it logs a warning). It is part of `three` since r179: on r160 to r178, import it from `three/addons/misc/Timer.js` instead, and before r174 also leave out `timer.connect(document)`, which that version does by itself.

The animator also keeps each mesh's bounding sphere around the body while a clip moves it, so an avatar that walks away from where it started is still drawn and picked there; `bounds: false` turns that off ([how](docs/api.md#bounds-and-culling)).

### Expressions, props and seating

[`FaceExpression`](docs/api.md#face-expressions) sets a named expression and fades between them:

```ts
import { FaceExpression } from 'rocketbox-threejs';
const face = new FaceExpression(avatar);
face.set('happy', { fade: 0 });
```

To fade into the smile, omit `{ fade: 0 }` and call `face.update(delta)` alongside `animator.update(delta)` in the loop above.

- [Objects in the hand](docs/wiki/Rig-and-animation.md#objects-in-the-hand) shows how `clipProps` picks the hand and grip for a clip and `attachToHand` makes your prop follow the hand.
- [Sit at a chair](docs/wiki/Rig-and-animation.md#sit-at-a-chair) shows how `startForEnd` finds where the avatar should stand so its hips land on the seat when the clip ends, and `placementAfter` starts the next clip (getting up) where that one ended.

### Switch detail levels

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

// each frame: low beyond 12 m, with a 10% band against flicker
avatarLod(camera, person, { mid, low }, { low: 12, hysteresis: 0.1 });
```

Each copy has its own skeleton, so give each its own `AvatarAnimator`, or animate only the one showing.

### Bones

```ts
avatar.getBone('Bip01 Head'); // GLTFLoader's Bip01_Head
avatar.getBone('Bip01'); // undefined: Bip01 is the root node, not a bone
avatar.scene.getObjectByName('Bip01'); // the root node
```

112 avatars have 80 bones. Female_Adult_16 has 53 (no face bones), Police_Female_01 and Police_Male_02 have 64 (no `Bip01 MNose`): `getBone` returns `undefined` for a bone the rig lacks, and `AvatarAnimator` drops the tracks of missing bones.

### Copies and clean-up

```ts
const second = avatar.clone(); // own bones and face weights, shared GPU data
scene.add(second.scene);

second.dispose(); // the GPU data stays: the original still uses it
avatar.dispose(); // last user: geometries, materials and textures are freed
```

The whole API, checked against the source: [docs/api.md](docs/api.md).

## Use the files directly

No loader library is needed to show an avatar; the files only need three's meshopt decoder:

```js
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';

const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
const gltf = await loader.loadAsync('/avatars/Female_Adult_01.mid.glb');
scene.add(gltf.scene);

// face shapes are morph targets on the head and hair meshes
gltf.scene.traverse((object) => {
  const index = object.morphTargetDictionary?.AK_25_JawOpen;
  if (index !== undefined) object.morphTargetInfluences[index] = 0.4;
});
```

Things to know:

- GLTFLoader replaces the spaces in node names with underscores: `Bip01 L Thigh` becomes `Bip01_L_Thigh` (the original is kept in `userData.name`).
- The hair and eyelash material is alpha-blended. Setting `material.alphaTest = 0.02` and drawing the hair after the body (`renderOrder`) avoids most sorting artefacts; the loader does this by default (its `hair` option).
- The body is a separate mesh without morph targets, which keeps the GPU morph data small; the head and hair carry the face shapes.

## Building from source

Requirements:

- Node 22.12 or later;
- [Blender](https://www.blender.org/) 4.2 or later (tested with 5.3.1), run without its window. Set `BLENDER` to its executable if it is not in one of the usual places (`/Applications/Blender.app/Contents/MacOS/Blender`, `/usr/bin/blender`, `/usr/local/bin/blender`, `/snap/bin/blender`);
- disk space: 10.24 GB for the sources and about 6 GB for the build output (4.7 GB of it Blender's raw exports in `out/raw/`).

```bash
npm install
npm run download                   # the original FBX, TGA and PNG files, into cache/
npm run build                      # Blender, then optimise: every avatar, every level, into out/
node pipeline/download-anims.mjs   # the animation FBX files, into cache/Animations/
node pipeline/build-anims.mjs      # the two clip sets, into out/animations/
npm run package                    # the release zips and index.json, into out/release/
```

`npm run download` (`pipeline/download.mjs`) takes the 1,331 source files (10.24 GB) of the 115 avatars from the archived Rocketbox repository at a fixed commit (`pipeline/upstream.json`) and lays them out in `cache/` as upstream does: `cache/<Category>/<Name>/Export/*.fbx`, `cache/<Category>/<Name>/Textures/*.tga` and the PNG preview. It checks every file's size and content hash against `pipeline/avatars.json`: a file already in `cache/` is skipped when both match and fetched again when not, so the download can be stopped and run again. Options: `--only <Name>`, `--category adults|children|professions`, `--jobs <n>` (default 6), and `--check`, which verifies `cache/` without downloading. Neither the sources nor the converted files are committed.

The build has two steps:

1. `pipeline/convert.py` (Blender): FBX to glTF. Rebuilds the materials from the textures on disk, applies the armature's scale and turn so the rest pose stands in metres on the ground, limits skin weights to 4 per vertex and exports the shape keys as morph targets.
2. `pipeline/build.mjs` (glTF-Transform, meshoptimizer, sharp): per level, moves the body into a mesh without morph targets, keeps the chosen face shapes, simplifies the `low` mesh, resizes the textures and encodes them as WebP, then quantises and compresses the geometry with meshopt.

The build runs several avatars at once; one that fails makes the run exit 1, without stopping the others. A build never deletes output it cannot replace: an avatar whose sources are missing is skipped, and one whose rebuild fails keeps its earlier files. The report lists avatars without output under `failed` and avatars whose files are from an earlier build under `stale`; `npm run package` refuses both, and any avatar `.glb` without the Rocketbox `asset.copyright` notice. The whole library takes about 4 minutes with `--jobs 4` on an Apple M3 Pro. Options:

```bash
npm run build -- --only Male_Adult_01          # one avatar, any of the 115
npm run build -- --category children           # adults, children or professions
npm run build -- --jobs 6                      # avatars at once (default 4)
npm run build -- --resume                      # skip the steps whose outputs are newer than their inputs
npm run build -- --skip-blender                # optimise again from out/raw/
npm run build -- --morphs arkit,visemes,facs   # sets: arkit, visemes, facs, sranipal, extras; or all
```

What it writes:

```
out/<Name>.<level>.glb    high, mid, low and full
out/thumbs/<Name>.webp    the upstream preview, 256 x 144 (A-pose)
out/raw/                  Blender's export, what convert.py found, logs
out/report.json           sizes, triangles, bones, face shapes, textures, failures
```

The release's thumbnails are posed instead: `node scripts/readme-images.mjs thumbs` renders every avatar headless in the `idle_breathe` clip (Playwright and a GPU, about 20 s for all 115) to `out/thumbs-posed/<Name>.webp`, 256 x 144 like the previews they replace. The demo serves them when they are there.

`npm run package` (`pipeline/package.mjs`) then writes `out/release/` (or `--out <dir>`): one zip per level, the thumbnails zip, the animations zip and `index.json` (see [Download](#download)). It refuses an incomplete set: a report with failures, a different number of avatars than `pipeline/avatars.json`, avatars built with different `--morphs` sets, clip files that are missing or do not match `out/animations/index.json` (see the animation steps below), a `.glb` without the Rocketbox `asset.copyright` notice, or an `out/thumbs-posed/` that lacks an avatar or holds a posed thumbnail older than its avatar's `mid` file or its clip set (`out/animations/rocketbox-anims-<skeleton>.glb`); the message names the newer input and the command that renders the thumbnails again. Without `out/thumbs-posed/` it packs the upstream previews and warns. `--allow-partial` packages anyway, unless an avatar `.glb` lacks the copyright notice. The target folder is emptied first only when it is an earlier release: `out/`, the repository root, a parent of either, and a non-empty folder holding anything the packager does not write (unzipped archives included) are refused and left untouched, while `.DS_Store`, `Thumbs.db` and `desktop.ini` are left alone.

One avatar by hand in Blender, for the options only `convert.py` has (`--alpha clip` for alpha-clipped hair, `--no-roughness` for a flat roughness); then optimise it with `--skip-blender`:

```bash
Blender -b -P pipeline/convert.py -- --input cache/Adults/Male_Adult_01/Export \
  --name Male_Adult_01 --output out/raw/Male_Adult_01.glb \
  --report out/raw/Male_Adult_01.json [--alpha clip] [--no-roughness]
npm run build -- --skip-blender --only Male_Adult_01
```

The animation clips have their own two steps. They need the FBX files of the two reference avatars, `Female_Adult_01` and `Male_Adult_01`, in `cache/`, because each clip is transferred onto their rigs. A full `npm run download` has them; otherwise download only these two:

```bash
npm run download -- --only Female_Adult_01
npm run download -- --only Male_Adult_01
node pipeline/download-anims.mjs   # the 50 FBX clips (133.8 MB) into cache/Animations/<variant>/
node pipeline/build-anims.mjs      # Blender, then packing: out/animations/
```

`download-anims.mjs` checks each file's size and skips the files it already has, so it can be stopped and run again. `build-anims.mjs` runs 4 Blender processes at a time (`--jobs <n>`) and skips the clips whose raw export is newer than the source and whose report names the source `clips.json` asks for, so changing a clip's `source` converts it again (and `--pack-only`, which packs without Blender, refuses an export from another source); `--force` converts all of them again and `--only <clip>` converts one. It writes the two clip files and `index.json` to `out/animations/`. `npm run package` adds them to the release as `rocketbox-threejs-animations.zip` and refuses to package when a clip file is missing, does not match `index.json`, or lacks the Rocketbox `asset.copyright` notice.

The demo page browses what the build wrote:

```bash
npm run demo          # http://localhost:5173, serves out/
npm run screenshots   # headless screenshots to docs/phase1/
```

The viewer has an animation picker: choose a category and a clip, and switch Loop, In place, Pause and the crossfade time. It loads the clip set that fits the avatar and says which one it plays.

The loader library:

```bash
npm run lint       # ESLint everywhere, Prettier on src/
npm run typecheck
npm test           # Vitest
npm run build:lib  # writes src/dist/
```

## Project layout

```
pipeline/   download (download.mjs), Blender conversion (convert.py),
            optimisation (build.mjs), release zips (package.mjs),
            upstream catalogue (catalog.mjs, avatars.json, animations.json),
            animation clips (clips.json, download-anims.mjs,
            convert-anim.py, build-anims.mjs)
src/        the rocketbox-threejs loader: lib/ (source), test/ (Vitest)
demo/       a Vite page to browse the converted avatars
examples/   runnable examples: plain HTML, Vite, React Three Fiber, face tracking, avatar table
docs/       phase reports, the upstream catalogue, the API reference
cache/      downloaded sources (not committed)
out/        build output: .glb files, thumbs/, animations/, raw/, report.json,
            release/ (not committed)
```

## Roadmap

- **Phase 1, done:** three trial avatars converted and measured, levels of detail, face-shape sets, the loader library and the demo. [docs/phase1.md](docs/phase1.md)
- **Phase 2, done:** all 115 avatars converted in four levels (129 MB at `mid`, 59 MB at `low` for all of them), the downloader with hash checks, the parallel build and the release zips. [docs/phase2.md](docs/phase2.md)
- **Phase 3, done:** 25 shared animation clips for both skeletons, 2.8 MB in all, fitted to each body by the loader, and an animation picker in the demo. [docs/phase3.md](docs/phase3.md)
- **Next:** more clips from the Rocketbox animation files ([docs/catalog.md](docs/catalog.md#animations) lists all 471), a KTX2 texture option for scenes with many avatars, and TypeScript types for the release `index.json`.

## Used in

[![Rocketbox people walking, texting and standing in a room of the Three.js House Builder](docs/images/used-in-house-builder.webp)](https://ch-bas.github.io/threejs-sims-house-builder/)

**[Three.js House Builder](https://ch-bas.github.io/threejs-sims-house-builder/)** ([source](https://github.com/ch-bas/threejs-sims-house-builder)): a house builder that runs in the browser, where people walk, sit and live in the homes you build. rocketbox-threejs was started to give it realistic people.

## Contributing

Bug reports, avatar problems and pull requests are welcome: see [CONTRIBUTING.md](CONTRIBUTING.md) and the [code of conduct](CODE_OF_CONDUCT.md). Security issues: [SECURITY.md](SECURITY.md). Changes are listed in [CHANGELOG.md](CHANGELOG.md).

## Privacy

The demo page counts visits with [GoatCounter](https://www.goatcounter.com/): no cookies and no personal data. It records which pages and avatars are viewed, at which level, and which controls are used (Talk, Copy, lighting, filters, face sliders by shape name). Text typed in the search box is never sent. The loader library and the `.glb` files contain no tracking.

## Credits and licence

The avatars and animations are from the [Microsoft Rocketbox](https://github.com/microsoft/Microsoft-Rocketbox) library, MIT License, Copyright (c) 2020 Microsoft. Their licence is kept in [LICENSE-ROCKETBOX.md](LICENSE-ROCKETBOX.md); credits and the paper to cite are in [CREDITS.md](CREDITS.md).

The code in this repository (pipeline, loader, demo) is MIT licensed; see [LICENSE](LICENSE).

This project is not affiliated with or endorsed by Microsoft.
