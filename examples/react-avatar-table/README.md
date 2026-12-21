# React avatar table

All 115 Rocketbox avatars in a table, next to a three.js viewer with every control of the main demo's: level of detail, lip sync, lighting, the full animation set, face shapes, stats and the code to copy. The UI is built with [FrontFamily](https://frontfamily.com).

![Screenshot](screenshot.jpg)

## What it shows

- **The table** (left): a thumbnail, the name, gender, age, profession ("Everyday" for avatars in everyday clothes) and the size of the `mid` file for every avatar, with search, sorting on every column and ten rows per page. Clicking a row (or its name, from the keyboard) shows that avatar.
- **The viewer** (middle): the selected avatar under studio lights (a warm key that casts the shadow, a cool rim, a soft fill and a room environment), with orbit controls. The ‹ › buttons, or the left and right arrows when the canvas has focus, step to the previous and next avatar in the table's order (search and sort applied), and the table turns to that row's page.
- **Go to avatar** (header): ⌘K or Ctrl+K opens a search over all avatars; Enter shows the one picked. Before you type it lists the avatars viewed last.
- **View settings** (the panel, right): the level of detail (`high`, `mid`, `low`, `full`, each with its download size), Talk (a viseme lip-sync loop), Auto-rotate, the lighting presets of the main demo (Studio, Warm, Cool, Dusk) and the camera (body, face, back or side).
- **Animation tab**: the category chips (Idle, Walk, Sit, Gesture, Action), every clip of the category, Loop, In place, Pause and the crossfade (none, 0.3 s, 0.8 s). The line below says which clip set plays and why: the set made on the avatar's own skeleton, or, for the children, the set of their gender with the hips scaled to the body, and the walking speed after that scaling.
- **Face tab**: a slider per face shape, grouped like the demo's (Visemes, ARKit, and FACS, SRanipal and Extras at the `full` level), with Reset face. The values stay when you switch avatars.
- **Stats tab**: the file, the download (and gzipped), the textures, the geometry, the triangles, the bones, the face shapes, the load time, and the download of every level.
- **Code tab**: the snippet that loads the avatar shown at its level (the main demo's, word for word) and one that plays the clip shown with the options set, each with a Copy button that says when it copied.
- **Clips**: `loadClipSet(clipSetUrl(skeleton, …))` loads each of the two clip sets once; `clipSkeletonFor(avatar)` picks the set, and the children, who match neither skeleton, take the set of their gender. `clipFor` fits the clip to the body and `AvatarAnimator` plays it.
- **No leaks**: the previous avatar stays on screen until the next one has loaded, then its animator and the avatar are disposed; a load overtaken by a newer one is freed at once. Ten avatar switches and a round of level switches leave `renderer.info.memory` where it was (checked headless).

The three.js side (`src/viewer-engine.ts`) has no React in it: the components call its methods. It loads with `defaultAvatarLoader()` and `avatarFromGltf()`, the two halves of `loadAvatar()`, so that the Stats tab can read the texture sizes from the file's own JSON.

## URL parameters

The page keeps its URL in step with what it shows, so a link opens the same view:

| Parameter | Example | Effect |
| --- | --- | --- |
| `avatar` | `Business_Female_01` | the avatar shown first (default `Female_Adult_01`) |
| `lod` | `high`, `low`, `full` | the level of detail (default `mid`) |
| `anim` | `walk`, `wave`, `sit_down_chair` | the clip (default `idle`); `clip` is accepted too |
| `inplace` | `off` | let a walk travel instead of holding it in place |
| `view` | `face`, `back`, `side` | the camera |
| `lighting` | `warm`, `cool`, `dusk` | the lighting preset |
| `AK_25_JawOpen`, … | `0.4` | a face shape's weight (any `AK_`, `AA_VI_`, `AU_`, `SR_` or `HB_` name) |
| `animTime` | `1.2` | freeze the clip at that time, in seconds (for screenshots) |
| `tab` | `face`, `stats`, `code` | the tab open first |

## Built with FrontFamily

[FrontFamily](https://frontfamily.com) ejects ready-made UI pattern components into your project, as files that are yours to change. Three files here are FrontFamily output, adapted; each keeps a header that says how it was ejected and what changed.

| File | Pattern | Eject command |
| --- | --- | --- |
| `src/DataGridPattern.tsx` | the avatar table | `npx @frontfamily/cli eject data-grid -f react-mui` |
| `src/StatsPattern.tsx` | the Stats tab | `npx @frontfamily/cli eject dashboard-stats -f react-mui` |
| `src/AvatarPalette.tsx` | Go to avatar (⌘K) | `npx @frontfamily/cli eject command-palette -f react-mui` |

- **data-grid**: kept the sortable headers with `aria-sort`, the sort itself, paging with page numbers, the live region and the loading and error states. Changed: the avatar columns, a search field, one selected row in place of the checkboxes, bulk delete and cell editing, and the colours. It also reports its order for previous and next, and turns to the page of a row selected from outside.
- **dashboard-stats**: kept the grid of KPI cards (label, large value, a bar with `role="progressbar"`), the breakdown card of labelled bars and the loading skeletons. Changed: the numbers are the loaded file's, the trend badge became a sub-label, some cards have no bar, and the breakdown is the download of each level with the one shown marked.
- **command-palette**: kept the trigger with its shortcut hint, the global ⌘K / Ctrl+K, the blurred overlay, the search field, the result list moved by the arrow keys, Enter and Escape, the empty state and the key hints. Changed: the results are avatars, "Recent searches" became the avatars viewed last, and the dialog is modal with focus returned to the trigger.

The `tabs` and `settings-panel` patterns were looked at too: under `-f react-mui` both are built on MUI components (`Tabs`, `Switch`, `Slider`, …), which this example does not use, so the tab strip and the view settings are written by hand (an ARIA tablist with arrow keys). The ejected files used here are plain React with inline styles; each eject also writes a `frontfamily-shared/` folder that they no longer use, so it is not here. All of them take the colours of the main demo's dark theme.

## Run it

`npm install` takes `rocketbox-threejs` from npm, at the version pinned in `package.json`, as your own app would (`npm install rocketbox-threejs three`). Nothing has to be built at the repository root.

The avatars come from the repository's `out/` folder: build it (see "Building from source" in the main README), or unzip the release zips into it (`rocketbox-threejs-mid.zip` and `rocketbox-threejs-thumbs.zip` into `out/`, `rocketbox-threejs-animations.zip` into `out/animations/`). Then, in this folder:

```bash
npm install && npm run dev
```

In development, `vite.config.js` serves `out/` as `./avatars/`: `index.json`, the `.glb` files of every level, `thumbs/` and `animations/`. Files you put in `public/avatars/` win. The avatar list is the first of these that exists (`avatar-manifest.js`; `npm test` checks the order):

1. `out/index.json`, which the release zips unpack;
2. `out/release/index.json`, which `npm run package` writes;
3. `out/report.json`, from a pipeline build, slimmed to the same shape.

So a release unzipped into `out/` leaves an `out/index.json` that keeps winning over a later `npm run build` or `npm run package`: delete it to see the build's list.

The list offers only the levels whose `.glb` is there, so with the `mid` zip alone the level switch shows `mid` only. With none of the three files, `./avatars/index.json` answers 404 and the page says where it looked; a file that is cut short answers 500 and the page names it. Any other file missing under `./avatars/` answers 404.

`npm run build` type-checks and writes `dist/`; it copies no avatars.

### Against the loader in this repository

When you work on the loader (`src/`), run the example on its source instead of the npm package:

```bash
npm run dev:source         # or: npm run build:source
```

That is Vite's `--mode source`: `vite.config.js` then points `rocketbox-threejs` at `../../src/lib/index.ts`, so a change in `src/lib/` shows at once, with no `npm run build:lib` and no install at the repository root. `resolve.dedupe: ['three']` makes the loader's source use this project's copy of three.js. `npm run build:source` type-checks against that source too (`tsconfig.source.json`). The project's site (the Pages workflow) builds the examples this way.

## Where the files come from

The base URL is, in order: `?base=<url>` on the page URL, the `VITE_AVATAR_BASE` environment variable at build time, or `./avatars/`. That folder holds what the unzipped release zips hold: `index.json`, `<Name>.<level>.glb`, `thumbs/<Name>.webp` and `animations/rocketbox-anims-{female,male}.glb`. The page reads the avatar list, and the levels each avatar has, from `index.json`: the level switch offers only the levels listed there.

## Checking the layout

`node screenshots.mjs` opens the page in headless Chromium at nine sizes from 390 × 844 to 1440 × 900 (the first and last width of each layout among them) and exits with an error when the 3D view is not as wide as its column, the page scrolls sideways, or (above 600 px; narrower, the table scrolls in its own box) a table column is cut off; `--out <folder>` also saves a screenshot of each size, and `--base https://ch-bas.github.io/rocketbox-threejs/` runs it on the avatars of the project's site, with no `out/` folder. It needs Playwright, which `npm install` at the repository root installs.

## Versions

React 19.3.1, three.js 0.187.0, Vite 8.4.4, `@vitejs/plugin-react` 6.3.1, TypeScript 7.0.2. No UI library: the ejected FrontFamily files are plain React with inline styles, and the rest is plain CSS (`src/styles.css`).
