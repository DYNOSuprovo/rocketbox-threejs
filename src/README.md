# rocketbox-threejs

[![npm](https://img.shields.io/npm/v/rocketbox-threejs.svg)](https://www.npmjs.com/package/rocketbox-threejs) [![CI](https://github.com/ch-bas/rocketbox-threejs/actions/workflows/ci.yml/badge.svg)](https://github.com/ch-bas/rocketbox-threejs/actions/workflows/ci.yml) [![types: included](https://img.shields.io/npm/types/rocketbox-threejs.svg)](https://github.com/ch-bas/rocketbox-threejs/blob/main/docs/api.md) [![Licence: MIT](https://img.shields.io/badge/licence-MIT-blue.svg)](LICENSE)

![Rocketbox avatars posed with the converted clips](https://raw.githubusercontent.com/ch-bas/rocketbox-threejs/main/docs/images/hero.webp)

Load the [Microsoft Rocketbox](https://github.com/microsoft/Microsoft-Rocketbox) avatars in three.js: 115 rigged people, converted to optimised glTF, with face shapes, shared animations and detail levels.

**[Try the live demo](https://ch-bas.github.io/rocketbox-threejs/)**: browse the avatars, play the clips and move the face shapes in the browser.

## Features

- **Load by name**: `loadAvatar({ id, lod, baseUrl })` returns the scene, the bones and the face shapes.
- **Face shapes by name**: the 52 ARKit shapes (`AK_…`), ready for face tracking.
- **Expressions**: [`FaceExpression`](https://github.com/ch-bas/rocketbox-threejs/blob/main/docs/api.md#face-expressions) fades between seven named expressions or custom mixes of shapes.
- **25 shared clips**: idle, walk, sit, talk, wave, phone and more, fitted to each body, with crossfades and in-place walking.
- **Hand props**: [`attachToHand`](https://github.com/ch-bas/rocketbox-threejs/blob/main/docs/api.md#hands-and-props) keeps a phone or cup in the avatar's hand as it moves.
- **Seating**: [`startForEnd`](https://github.com/ch-bas/rocketbox-threejs/blob/main/docs/api.md#startforendclip-target) finds where the avatar should stand and which way to face so it sits on your chair.
- **Detail levels**: `high`, `mid`, `low` and `full`, switched by distance with `avatarLod`.
- **Copies and clean-up**: `clone()` shares the GPU data, `dispose()` frees it with the last user.
- **Small and typed**: TypeScript types included, no dependencies beyond three.js (r160 or later).

## Install

```bash
npm install rocketbox-threejs three
```

The package is ESM-only (there is no CommonJS build), so load it with `import`, or with `require()` on Node 22.12+ and 20.19+; on older versions use `await import('rocketbox-threejs')`.

TypeScript users also need `@types/three` (`npm install --save-dev @types/three`): without it, `tsc` reports TS7016 in this package's own `.d.ts` files, or, with `skipLibCheck: true`, quietly treats the three.js types as `any` instead.

The package holds the loader only. The `.glb` files (the avatars in each level, and the two clip sets) are zips on the [releases page](https://github.com/ch-bas/rocketbox-threejs/releases): download the ones you need and serve them from your own host, for example under `/avatars` and `/animations`.

## Use

Load an avatar and move its face:

```ts
import { loadAvatar } from 'rocketbox-threejs';

const avatar = await loadAvatar({ id: 'Female_Adult_01', lod: 'mid', baseUrl: '/avatars' });
scene.add(avatar.scene);
avatar.setMorph('AK_44_MouthSmileLeft', 0.8);
```

Play a clip:

```ts
import { AvatarAnimator, clipSetUrl, clipSkeletonFor, loadClipSet } from 'rocketbox-threejs';

// Children match neither skeleton: give them the set of their gender
// ('male' for a boy, 'female' for a girl). `record` is the avatar's entry
// in the release's index.json.
const isMale = record.gender === 'male';
const skeleton = clipSkeletonFor(avatar) ?? (isMale ? 'male' : 'female');
const clips = await loadClipSet(clipSetUrl(skeleton, '/animations/'));
const animator = new AvatarAnimator(avatar, { fade: 0.3 });
const wave = clips.clipFor('wave', avatar);
if (wave) animator.play(wave);
// every frame: animator.update(delta);
```

Free it when you are done:

```ts
animator.dispose();
avatar.dispose(); // last user: geometries, materials and textures are freed
```

## Learn more

- [Guide and quick start](https://github.com/ch-bas/rocketbox-threejs#readme): detail levels, bones, copies, the avatar list.
- [API reference](https://github.com/ch-bas/rocketbox-threejs/blob/main/docs/api.md)
- [Examples](https://github.com/ch-bas/rocketbox-threejs/tree/main/examples): plain HTML, Vite, React Three Fiber, MediaPipe face tracking and an avatar table. They also run [on the demo site](https://ch-bas.github.io/rocketbox-threejs/#examples).
- [Changelog](https://github.com/ch-bas/rocketbox-threejs/blob/main/CHANGELOG.md)
- [Wiki](https://github.com/ch-bas/rocketbox-threejs/wiki)

## Licence

The loader is MIT licensed ([LICENSE](LICENSE)). The avatars are Microsoft's, MIT License, Copyright (c) 2020 Microsoft; ship their licence with the files. This project is not affiliated with or endorsed by Microsoft.
