# Vite + the loader library

A minimal Vite project that uses `rocketbox-threejs`:

- `loadAvatar` for the `mid` and `low` levels of one avatar;
- `clone()` for a crowd of 20 that shares one copy of the GPU data;
- `setMorph` for a different smile and brow on every copy;
- `AvatarAnimator` playing a shared clip loaded with `loadClipSet` (any clip using the Biped bone names plays the same way);
- `avatarLod` with two levels: `low` beyond 12 m, with a 10% band against flicker;
- `dispose()` on unmount: the "Dispose everything" button, and Vite's hot reload, free the animators, every clone and then the originals.
- `?renderer=webgpu` on the page URL draws the same scene with three's `WebGPURenderer` (see [On WebGPURenderer](#on-webgpurenderer)).

![Screenshot](screenshot.jpg)

## Run it

```bash
npm install
npm run dev                # or: npm run build && npm run preview
```

`npm install` takes `rocketbox-threejs` from npm, at the version pinned in `package.json`, as your own app would (`npm install rocketbox-threejs three`). Nothing has to be built at the repository root.

The avatars are not in git. Either add `?base=https://ch-bas.github.io/rocketbox-threejs/` to the page URL, which loads them from the project's site, or copy the two avatar files and the clip file this example uses from a build's `out/` folder or an unzipped [release zip](https://github.com/ch-bas/rocketbox-threejs/releases):

```bash
mkdir -p public/avatars/animations
cp ../../out/Male_Adult_01.mid.glb ../../out/Male_Adult_01.low.glb public/avatars/
cp ../../out/animations/rocketbox-anims-male.glb public/avatars/animations/
```

For animations, you can also unpack `rocketbox-threejs-animations.zip` from the [releases page](https://github.com/ch-bas/rocketbox-threejs/releases) into `public/avatars/animations/` (or build them into `out/animations/`).

### Against the loader in this repository

When you work on the loader (`src/`), run the example on its source instead of the npm package:

```bash
npm run dev:source         # or: npm run build:source
```

That is Vite's `--mode source`: `vite.config.js` then points `rocketbox-threejs` at `../../src/lib/index.ts`, so a change in `src/lib/` shows at once, with no `npm run build:lib` and no install at the repository root. `resolve.dedupe: ['three']` makes the loader's source use this project's copy of three.js. The project's site (the Pages workflow) builds the examples this way.

## On WebGPURenderer

Add `?renderer=webgpu` to the page URL (for example `http://localhost:5173/?renderer=webgpu`) and the example draws with `WebGPURenderer` from `three/webgpu`, which runs on WebGPU, or on WebGL 2 where the browser has no WebGPU. `?renderer=webgpu-webgl` forces the WebGL 2 backend. The status line says which one draws. Without the parameter nothing changes: `WebGLRenderer`, and `three/webgpu` is not downloaded.

Naming only `WebGPURenderer` and `PMREMGenerator` from the on-demand import keeps the WebGPU code out of the WebGL page; three's core becomes a chunk the two share, which adds about 6 KB (gzip) to the WebGL page. The library code is the same for both. What changes in `main.js`: `three/webgpu` is imported on demand, `await renderer.init()` runs before the first frame, and the environment map comes from `three/webgpu`'s own `PMREMGenerator`. Vite resolves `three` and `three/webgpu` to one copy of three, so the loader, GLTFLoader and the renderer share its classes. One visible difference: `WebGPURenderer` tone maps the background colour, so the backdrop is darker. More in the wiki's [Materials and rendering tips](../../docs/wiki/Materials-and-rendering-tips.md#webgpurenderer).

`node smoke-test.mjs`, after `npm run build:source`, opens the build under the three renderers in headless Chromium with the fixture avatars (it needs the repository's own `npm install` at the root, for Playwright). CI runs it on every push with `--no-webgpu`: the runners' software WebGPU fails, so CI tests `WebGPURenderer` on its WebGL 2 backend. On a machine with a GPU, `--require-webgpu` makes sure the WebGPU backend is the one tested.

## Where the files come from

The base URL is, in order: `?base=<url>` on the page URL, the `VITE_AVATAR_BASE` environment variable at build time, or `./avatars/` (`public/avatars/` in development, `dist/avatars/` after a build).

The `.glb` files and `animations/` clip files are in the [release zips](https://github.com/ch-bas/rocketbox-threejs/releases) and on the project's site: `https://ch-bas.github.io/rocketbox-threejs/` works as the base URL, from any origin.
