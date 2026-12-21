# Examples

Small, self-contained examples to copy from. Each folder runs on its own and has its own README.

| Example | Shows | Build step |
| --- | --- | --- |
| [`plain-html/`](plain-html/) | One HTML file: three.js from a CDN, `GLTFLoader` + `MeshoptDecoder`, face shapes moved by sliders | none |
| [`cdn-library/`](cdn-library/) | One HTML file: `rocketbox-threejs` and three.js from one CDN import map (`loadAvatar`, `loadClipSet`, `AvatarAnimator`), `idle` then `wave` button | none |
| [`vite-library/`](vite-library/) | The `rocketbox-threejs` loader: `loadAvatar`, `setMorph`, `AvatarAnimator`, `avatarLod` with two levels, a crowd of 20 from `clone()`, `dispose()`; `?renderer=webgpu` draws it with three's `WebGPURenderer` | Vite |
| [`react-three-fiber/`](react-three-fiber/) | React Three Fiber: load once, clone per instance, face shapes from React state, clean disposal under StrictMode | Vite |
| [`face-tracking/`](face-tracking/) | MediaPipe Face Landmarker blendshapes mapped to the avatar's `AK_…` shapes, from a webcam or a fake input | none |
| [`react-avatar-table/`](react-avatar-table/) | All 115 avatars in a searchable, sortable, paged table built with [FrontFamily](https://frontfamily.com), next to a three.js viewer with every control of the demo's: levels of detail, lip sync, lighting, all the clips, face shapes, stats and the code to copy; the previous avatar is disposed on every switch | Vite |

<p>
  <img src="plain-html/screenshot.jpg" alt="plain-html" width="240">
  <img src="vite-library/screenshot.jpg" alt="vite-library" width="240">
  <img src="react-three-fiber/screenshot.jpg" alt="react-three-fiber" width="240">
  <img src="face-tracking/screenshot.jpg" alt="face-tracking" width="240">
  <img src="react-avatar-table/screenshot.jpg" alt="react-avatar-table" width="240">
</p>

## The avatar files

The `.glb` files are not in git. Every example loads them from a base URL that defaults to a local `./avatars/` folder:

- `plain-html/avatars/` and `face-tracking/avatars/`, next to `index.html`;
- `vite-library/public/avatars/` and `react-three-fiber/public/avatars/` (Vite serves `public/` at the root);
- `react-avatar-table/` needs no copy in development: its dev server serves the repository's `out/` folder as `./avatars/`.

Copy the files each example names from a build's `out/` folder (see "Building from source" in the main README) or from an unzipped release zip. Those `avatars/` folders are ignored by git.

To load from somewhere else, add `?base=<url>` to the page URL, or set `VITE_AVATAR_BASE` when building the Vite examples. The files are in the [release zips](https://github.com/ch-bas/rocketbox-threejs/releases), and every example also runs live on the [demo site](https://ch-bas.github.io/rocketbox-threejs/#examples), which serves them from its root. GitHub Pages allows cross-origin requests, so `?base=https://ch-bas.github.io/rocketbox-threejs/` works from your own page too.

## Running them

The two HTML examples need any static server, because module scripts do not load from `file://`:

```bash
cd examples/plain-html      # or examples/face-tracking
npx serve .
```

The Vite examples take `rocketbox-threejs` from npm, at the version pinned in their `package.json`, so they run from a fresh clone with nothing built at the repository root:

```bash
cd examples/vite-library            # or examples/react-three-fiber, examples/react-avatar-table
npm install
npm run dev                         # or: npm run build && npm run preview
```

To run one on the loader in this repository instead (`src/lib/`, read as source: no `npm run build:lib` needed), use Vite's `source` mode. The Pages workflow builds the site's copies this way:

```bash
npm run dev:source                  # or: npm run build:source
```

`node --test examples/examples.test.mjs` checks that the three examples keep both ways.

`vite-library` also has a browser smoke test, which CI runs on its source build: it opens the page with `WebGLRenderer`, with `WebGPURenderer` (`?renderer=webgpu`) and with `WebGPURenderer` on its WebGL 2 backend (`?renderer=webgpu-webgl`), using the fixture avatars in `demo/fixture/`, and fails on an error, an empty canvas, a crowd that does not move or geometry left after "Dispose everything". It needs the repository's own `npm install` (for Playwright) at the root:

```bash
cd examples/vite-library
npm run build:source
node smoke-test.mjs                 # --require-webgpu on a machine with a GPU, --no-webgpu as CI runs it
```

Each example installs into its own `node_modules/`; neither those nor `dist/` are committed.

## Versions

Pinned in each example:

- three.js 0.187.0 (CDN import maps and `package.json`)
- Vite 8.4.2
- React 19.3.1, React DOM 19.3.1, React Three Fiber 9.8.2, `@vitejs/plugin-react` 6.3.1
- TypeScript 7.0.2 (`react-avatar-table` only)
- `@mediapipe/tasks-vision` 1.4.0 (jsDelivr), with the `float16/1` Face Landmarker model

## How they were checked

Each example was run in headless Chromium against the converted files: the screenshots above are from those runs. The Vite and React Three Fiber examples were built, and their clean-up was checked through `renderer.info.memory` (geometries back to 0 after disposing); the avatar table's GPU counts stay the same after switching between ten avatars and back. The `vite-library` renderer smoke test runs in CI on every push (see above); the runners have no GPU and their software WebGPU fails, so CI hides WebGPU (`--no-webgpu`) and `?renderer=webgpu` tests `WebGPURenderer` on its WebGL 2 backend. The WebGPU backend itself was checked on a Mac with `--require-webgpu`. The face tracking smoke test checks camera start, stop and source switching using Chromium's fake camera; checking actual tracking quality still needs a webcam.
