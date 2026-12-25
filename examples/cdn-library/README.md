# CDN library example

One plain HTML file that uses the `rocketbox-threejs` package directly from jsDelivr via an import map, with **no install and no build step**.

## Important: one copy of three.js

Keep `three`, `three/addons/`, and `rocketbox-threejs` in the same `<script type="importmap">`. Do **not** use the `+esm` bundle (`rocketbox-threejs@…/+esm`): it imports its own separate copy of `three` alongside the page's.

## Running it

Module scripts do not load from `file://`, so serve the folder with any static server:

```bash
cd examples/cdn-library
npx serve .
```

Place the two required asset files next to `index.html`:

- `avatars/Female_Adult_01_mid.glb`
- `avatars/animations/female.glb` (loaded from `<base>/animations/`)

Or pass `?base=https://ch-bas.github.io/rocketbox-threejs/` in the URL to load them from the demo site.
