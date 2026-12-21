# React Three Fiber

A minimal [React Three Fiber](https://r3f.docs.pmnd.rs/) project: two avatar files loaded once with the library's `loadAvatar` inside a `useEffect`, three people cloned from them, face shapes set from React state (two sliders), a blink in `useFrame`, and a checkbox that unmounts everything to show the clean-up.

![Screenshot](screenshot.jpg)

## Run it

```bash
npm install
npm run dev                # or: npm run build && npm run preview
```

`npm install` takes `rocketbox-threejs` from npm, at the version pinned in `package.json`, as your own app would (`npm install rocketbox-threejs three`). Nothing has to be built at the repository root.

The avatars are not in git. Either add `?base=https://ch-bas.github.io/rocketbox-threejs/` to the page URL, which loads them from the [demo site](https://ch-bas.github.io/rocketbox-threejs/), or copy the two files this example shows from a build's `out/` folder or an unzipped [release zip](https://github.com/ch-bas/rocketbox-threejs/releases):

```bash
mkdir -p public/avatars
cp ../../out/Female_Adult_01.mid.glb ../../out/Male_Adult_01.mid.glb public/avatars/
```

### Against the loader in this repository

When you work on the loader (`src/`), run the example on its source instead of the npm package:

```bash
npm run dev:source         # or: npm run build:source
```

That is Vite's `--mode source`: `vite.config.js` then points `rocketbox-threejs` at `../../src/lib/index.ts`, so a change in `src/lib/` shows at once, with no `npm run build:lib` and no install at the repository root. `resolve.dedupe: ['three']` makes the loader's source use this project's copy of three.js. The project's site (the Pages workflow) builds the examples this way.

## The pattern

- **Load once, clone per instance.** `useAvatarTemplate(id)` loads a file and keeps the `Avatar` as a template that is never shown. Each `<Person>` makes its own `template.clone()`: own bones and face weights, shared geometry and textures.
- **Create and dispose in the same effect.** The clone is made in a `useEffect` whose cleanup disposes it, not in `useMemo`, so React's StrictMode (which runs effects twice in development) never leaves a disposed copy on screen.
- **`dispose={null}` on the `<primitive>`.** The `Avatar` frees its own resources, reference counted across clones; React Three Fiber must not.
- **State for settings, `useFrame` for motion.** Slider values go through React state into `setMorph`; per-frame changes (the blink) do not.

Unchecking "Show the people" drops the renderer's geometry count to 0 (checked headless through `renderer.info.memory`).

## With drei's `useGLTF` instead

`useGLTF(url, false, true)` loads with drei's meshopt decoder. drei caches the result and shares it between components, so clone it with `SkeletonUtils.clone(gltf.scene)` per instance and do not dispose the cached original yourself; wrapping it with the library's `avatarFromGltf` would make the `Avatar` the owner and free resources drei still holds.

## Where the files come from

The base URL is, in order: `?base=<url>` on the page URL, the `VITE_AVATAR_BASE` environment variable at build time, or `./avatars/` (`public/avatars/` in development, `dist/avatars/` after a build).

The `.glb` files are in the [release zips](https://github.com/ch-bas/rocketbox-threejs/releases) and on the project's site: `https://ch-bas.github.io/rocketbox-threejs/` works as the base URL, from any origin.

## Versions

React 19.3.1, React Three Fiber 9.8.2, three.js 0.187.0, Vite 8.4.4. React Three Fiber 9.8 still uses `THREE.Clock` internally, so three 0.187 logs a deprecation warning once; it is harmless.
