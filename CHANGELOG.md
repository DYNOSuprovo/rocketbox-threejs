# Changelog

All notable changes to this project are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Added

- The demo site has an SVG favicon from the brand mark and a `404.html` in the site's look, linking to the gallery and the examples. Each live example links back to the demo and to its source and carries a description; the four small ones have a heading and a main landmark. An avatar address now names itself in `canonical`, `og:url` and `og:title` instead of the home page ([#43](https://github.com/ch-bas/rocketbox-threejs/issues/43)).

### Changed

- The demo downloads a smaller gallery report without build diagnostics. The gallery and viewer still show the same stats, and the full report remains in the release assets ([#88](https://github.com/ch-bas/rocketbox-threejs/issues/88)).
- The Vite examples (`vite-library`, `react-three-fiber`, `react-avatar-table`) install `rocketbox-threejs` 0.1.3.

### Fixed

- `node scripts/readme-images.mjs` with a mistyped target (such as `thumb` for `thumbs`) exits with an error listing the valid targets instead of rendering nothing and succeeding, and it picks the graphics backend per platform (the GPU on macOS, SwiftShader elsewhere, `DEMO_GL` to override) instead of always passing the macOS-only `--use-angle=metal`. `npm run package` refuses a posed thumbnail older than its avatar's `mid` file, so a rebuilt avatar cannot ship with the previous picture ([#26](https://github.com/ch-bas/rocketbox-threejs/issues/26)).
- The clip sets (`rocketbox-anims-female.glb`, `rocketbox-anims-male.glb`) carry the Rocketbox copyright notice in `asset.copyright`, like the avatar files, and their `index.json` names the copyright and licence. `npm run package` refuses any `.glb` without the notice; existing clip sets need repacking with `node pipeline/build-anims.mjs --pack-only` before it accepts them ([#77](https://github.com/ch-bas/rocketbox-threejs/issues/77)).
- The React Three Fiber example says so in its panel when an avatar file fails to load, naming the URL it tried and the `?base=` shortcut, instead of showing an empty canvas with the error only in the console; and it pulls the camera back by aspect ratio, so on a portrait phone all three people are in view head to toe ([#98](https://github.com/ch-bas/rocketbox-threejs/issues/98)).
- Disposing one of two handles on the same scene no longer removes the avatar for the other handle: the scene stays attached, with its skeletons, until the last handle on it is disposed ([#8](https://github.com/ch-bas/rocketbox-threejs/issues/8)).
- Demo: selected levels, animation chips and pressed buttons stay visible in forced colours. Thanks to [@RiyanshJaiswal](https://github.com/RiyanshJaiswal) ([#143](https://github.com/ch-bas/rocketbox-threejs/pull/143), [#90](https://github.com/ch-bas/rocketbox-threejs/issues/90)).
- The release zips no longer depend on the machine's locale: `pipeline/package.mjs` sorts zip entries by code unit instead of `localeCompare` (under `LANG=cs_CZ.UTF-8`, "Chef" sorted after "Fire", changing the archive and its sha256). The entry order of the zips changes from this release on, in every locale: collation ignores case first and code units do not, so `CREDITS.md` and `LICENSE-ROCKETBOX.md` move up and `index.json` moves to the end of each level zip. The copy of `index.json` next to the zips records the `nodeVersion` and `zlibVersion` that packed the release, whose bundled zlib the deflated bytes depend on; the manifest inside the zips leaves them out, so the archives do not differ between Node patch versions with the same zlib ([#22](https://github.com/ch-bas/rocketbox-threejs/issues/22)).
- The pipeline downloaders (`pipeline/download.mjs`, `pipeline/download-anims.mjs`) report a local error (a read-only cache folder, a full disk) as it is instead of retrying it and reporting an HTTP 404 from the Git LFS host, which is now tried only for a file with an `lfsOid`. The free space is compared with the bytes still to download before starting, and `--no-space-check` skips that comparison ([#67](https://github.com/ch-bas/rocketbox-threejs/issues/67)).
- Demo: a face weight in the address (`?AK_25_JawOpen=5`) is limited to 0–1, like the sliders, and a value that is not a finite number is ignored. Thanks to [@kanalia7355](https://github.com/kanalia7355) ([#144](https://github.com/ch-bas/rocketbox-threejs/pull/144), [#85](https://github.com/ch-bas/rocketbox-threejs/issues/85)).
- CI: pull requests get their area labels again. GitHub refuses the `pull_request_target` trigger on a public repository by default, so the Labeler workflow never started; it now starts from a pull request's CI run, and can be run by hand ([#157](https://github.com/ch-bas/rocketbox-threejs/pull/157)).
- CI: the Pages deploy asks a second time when Pages refuses a deployment because the one before is still in progress ([#157](https://github.com/ch-bas/rocketbox-threejs/pull/157)).
- The pipeline downloaders no longer stop with a stack trace when the free space cannot be read (`statfs` failing, as on some network mounts, containers and FUSE filesystems): they print one warning that the free space could not be checked and carry on. Too little free space is still refused up front, naming `--no-space-check` ([#158](https://github.com/ch-bas/rocketbox-threejs/issues/158)).

## [0.1.3] - 2026-12-13

Fixes to the animator, the clips, the build pipeline, the demo and the examples, checks in CI for the npm package, the demo, the docs and a release, and more fixes from outside contributors. A few defaults and checks are stricter than in 0.1.2: read **Changed** before you update.

### Added

- CI packs the npm package on every pull request and checks its file list, `publint`, `@arethetypeswrong/cli` and an import of the installed tarball with types (`scripts/check-package.mjs`, the Package workflow) ([#123](https://github.com/ch-bas/rocketbox-threejs/issues/123)).
- CI measures the raw and gzip size of the built library and of a bundle that imports only `loadAvatar`, and reports the difference from a committed budget in the job summary (`scripts/size-budget.mjs`, the Size workflow; report only for now) ([#124](https://github.com/ch-bas/rocketbox-threejs/issues/124)).
- A release is checked against the versions in `package.json`, `src/package.json` and the lockfile, the newest changelog heading and its links, and the version the examples pin (`scripts/check-release.mjs`). `scripts/publish-release.sh` runs the check before it creates anything, and CI repeats it on the pushed tag (the Release check workflow) ([#125](https://github.com/ch-bas/rocketbox-threejs/issues/125)).
- CI checks the Markdown files: relative links and anchors on every pull request, the nine translated READMEs against the English one (headings, code blocks, image and link targets), and external links every Monday, which open one issue when they fail (`scripts/check-docs.mjs`) ([#126](https://github.com/ch-bas/rocketbox-threejs/issues/126)).
- A daily check of the live site and the release: the home page, `index.json`, an avatar, a thumbnail, the clip set and every example page must answer, the site's version must be the latest release's tag and the release must hold all its assets (`scripts/check-live.mjs`, also Actions > Live check > Run workflow) ([#127](https://github.com/ch-bas/rocketbox-threejs/issues/127)).
- CI lints the workflow files with actionlint and `scripts/*.sh` with ShellCheck, and labels pull requests by the paths they change (`.github/labeler.yml`) ([#128](https://github.com/ch-bas/rocketbox-threejs/issues/128)).
- CI builds the demo on every push and pull request ([#121](https://github.com/ch-bas/rocketbox-threejs/issues/121)).
- CI opens the built demo in headless Chromium with a small committed avatar fixture (`npm run demo:smoke`), and runs the viewer's leak, retry and scroll checks on it ([#122](https://github.com/ch-bas/rocketbox-threejs/issues/122)).

### Changed

- `AvatarAnimator.play` without a `loop` option follows the clip's own loop flag: a play-once clip of a clip set, such as `sit_down_chair`, plays once and holds its last frame, where it looped forever. A clip without the flag still loops; pass `loop: true` to loop a play-once clip. Thanks to [@Dani-Google](https://github.com/Dani-Google) ([#52](https://github.com/ch-bas/rocketbox-threejs/pull/52), [#9](https://github.com/ch-bas/rocketbox-threejs/issues/9)).
- After a restart (`restart: true`, or a finished play-once clip played again), `AvatarAnimator.play` and `current` may give another action than an earlier `play` of the same clip did, and its `getClip()` may be a copy of the bound clip: the new run is a second action on the same clip. The mixer's `finished` and `loop` events fire once, for the current run; the old run fires none while it fades out. With `fade: 0` a restart still cuts on the clip's own action ([#56](https://github.com/ch-bas/rocketbox-threejs/issues/56)).
- `AvatarAnimator` keeps the bounding spheres of the avatar's skinned meshes by default: it sets each mesh's `boundingSphere`, moves it in `update`, drops a stale `boundingBox` and hands the spheres back to three in `dispose`. The new `bounds: false` option leaves the bounds to you, as before ([#53](https://github.com/ch-bas/rocketbox-threejs/issues/53)).
- `npm run build` fails before it touches `out/` when `BLENDER` is set but does not start: a wrong `BLENDER` is no longer replaced by another install ([#19](https://github.com/ch-bas/rocketbox-threejs/issues/19), [#66](https://github.com/ch-bas/rocketbox-threejs/issues/66)).
- `npm run package` and `scripts/publish-release.sh` refuse a `report.json` that lists stale avatars, whose files are from an earlier build ([#66](https://github.com/ch-bas/rocketbox-threejs/issues/66)).
- `scripts/publish-release.sh` refuses a release whose npm package version (`src/package.json`) is not the release version; it only warned. `--files-only` is for a release of the avatar files without a new npm package ([#125](https://github.com/ch-bas/rocketbox-threejs/issues/125)).
- `npm run demo:build` fails when Vite warns of a missing export or file, not only on an error ([#121](https://github.com/ch-bas/rocketbox-threejs/issues/121)).
- The Vite examples (`vite-library`, `react-three-fiber`, `react-avatar-table`) install the published `rocketbox-threejs` (0.1.2) by default instead of linking `src/`. `npm run dev:source` and `npm run build:source` (Vite's `--mode source`) run them on the repository's `src/lib/`, and the Pages workflow builds them that way ([#94](https://github.com/ch-bas/rocketbox-threejs/issues/94)).

### Fixed

- `AvatarAnimator.play` crossfades when a clip starts over: `restart: true`, and playing a finished play-once clip again (a "wave again" button), fade from the pose on screen to the first frame instead of jumping (the pelvis moved 0.55 m in one frame on `sit_down_chair`). A restart during a crossfade keeps the weights at 1; they dropped to 0.5, which dipped the body toward its bind pose ([#56](https://github.com/ch-bas/rocketbox-threejs/issues/56)).
- A walking or seated avatar seen from close by no longer loses its head or vanishes, and a `Raycaster` finds it where it is. three keeps a skinned mesh's bounding sphere where the first frame was drawn; `AvatarAnimator` now keeps one sphere per mesh around the pelvis and moves it in `update` (0.05 ms a frame for 200 avatars) ([#53](https://github.com/ch-bas/rocketbox-threejs/issues/53)).
- On three r160 to r179, clips loaded with `loadClipSet` or `clipSetFromGltf` keep their info (`clipInfo` returned null for every clip), and `clips.clipFor()` no longer throws for an avatar that needs the pelvis scaled, such as a child. CI runs the tests on three r160 as well as on the latest ([#5](https://github.com/ch-bas/rocketbox-threejs/issues/5)).
- `clipSetUrl` keeps a query string or fragment after the animation file name. An empty base produces a relative URL, like `avatarUrl`. Thanks to [@RiyanshJaiswal](https://github.com/RiyanshJaiswal) ([#137](https://github.com/ch-bas/rocketbox-threejs/pull/137), [#57](https://github.com/ch-bas/rocketbox-threejs/issues/57)).
- `npm run build` no longer deletes output it cannot replace. It checks the inputs of every selected avatar (the sources in `cache/`, or the export in `out/raw/` with `--skip-blender`) before it touches `out/`, skips an avatar without them and says what is missing, keeps an avatar's files when its conversion fails and lists it under `stale` in `report.json`, and keeps the `report.json` entry of every avatar it did not rebuild, also in an `out/` filled from a release ([#66](https://github.com/ch-bas/rocketbox-threejs/issues/66)).
- `npm run build` starts Blender once (`--version`) before it touches `out/` and stops with an error when that fails or gives no answer in 30 s, instead of deleting the earlier build. `build.mjs` now looks for Blender where `build-anims.mjs` does: `BLENDER`, else the usual macOS and Linux install paths ([#19](https://github.com/ch-bas/rocketbox-threejs/issues/19)).
- `scripts/publish-release.sh --dry-run` exits 1 when a check failed, so it can gate a script or a CI job. A release without levels or avatars is a failed check, and so is any answer from `gh` or `origin` other than "there is no such release or tag" (not signed in, no network) ([#68](https://github.com/ch-bas/rocketbox-threejs/issues/68)).
- The changelog's `[0.1.2]` link is defined, `[Unreleased]` compares from the newest release, and the 0.1.1 section says that it was not published to npm. A release is refused when the newest version heading has no link definition (the check is now part of `scripts/check-release.mjs`). Thanks to [@rishav-raj-genx](https://github.com/rishav-raj-genx) ([#111](https://github.com/ch-bas/rocketbox-threejs/pull/111), [#105](https://github.com/ch-bas/rocketbox-threejs/issues/105)).
- Demo: gallery search matches word prefixes and common facet terms, and a pasted avatar ID selects the exact avatar. Thanks to [@RiyanshJaiswal](https://github.com/RiyanshJaiswal) ([#138](https://github.com/ch-bas/rocketbox-threejs/pull/138), [#81](https://github.com/ch-bas/rocketbox-threejs/issues/81)).
- Demo: an avatar opened from far down the gallery shows at the top of the page, with the stage in view, instead of scrolled past it (on a phone the avatar was off screen). Back and forward return the gallery to the scroll position it was left at ([#80](https://github.com/ch-bas/rocketbox-threejs/issues/80)).
- Demo: after a failed load of the viewer script, the next avatar asks for it again instead of repeating the error until a reload. The error is in plain words and offers "Try again"; when the script fails twice in a row (the file is gone after a newer deploy) it offers "Reload the page", offline it says so, and a viewer that cannot start (no WebGL) has its own message ([#84](https://github.com/ch-bas/rocketbox-threejs/issues/84)).
- The Vite examples run from a fresh clone with `npm install && npm run dev`: the link to `src/` they depended on had no `dist/` until the library was built at the root. CI builds each example on the published package and on the source ([#94](https://github.com/ch-bas/rocketbox-threejs/issues/94)).
- React avatar table example: release zips unzipped into `out/`, as its README says, gave a 500 in development, because the dev server never read the `out/index.json` they unpack. It now takes `out/index.json` first, then `out/release/index.json`, then `out/report.json`; with none, the request answers 404 and the page names the three places, and a list that cannot be read is named instead of ending in a stack trace. The list offers only the levels whose `.glb` is on disk, and any file missing under `./avatars/` answers 404 instead of the page's HTML ([#95](https://github.com/ch-bas/rocketbox-threejs/issues/95)).
- React avatar table example: the 3D view was 0 px wide on phones and tablets (up to 900 px) and the page scrolled sideways; the viewer now takes the full width of the column. The table pane is 576 px wide from 1000 px up (16 px more on desktop, with cells 2 px tighter on each side), so the "Mid size" column is no longer cut off, and the one-column layout now runs up to 999 px. `node screenshots.mjs` in the example checks the stage and table widths at nine sizes ([#33](https://github.com/ch-bas/rocketbox-threejs/issues/33)).
- Face tracking example: stopping the camera resets the status, and switching to fake input cancels a camera that is still starting. Thanks to [@RiyanshJaiswal](https://github.com/RiyanshJaiswal) ([#140](https://github.com/ch-bas/rocketbox-threejs/pull/140), [#96](https://github.com/ch-bas/rocketbox-threejs/issues/96)).

## [0.1.2] - 2026-12-12

The first fixes from outside contributors.

### Fixed

- Avatar loading rejects an empty id, keeps a query string or fragment of `baseUrl` after the file name, and reports the URL and the original cause when a load fails. `avatarLod` also accepts avatars from another copy of the package. Thanks to [@Tejaa11](https://github.com/Tejaa11) ([#49](https://github.com/ch-bas/rocketbox-threejs/pull/49)).
- On Windows the pipeline report named each level by its whole path instead of its bare file name; it now uses `path.basename`. Thanks to [@Furox-Art](https://github.com/Furox-Art) ([#48](https://github.com/ch-bas/rocketbox-threejs/pull/48)).
- The demo keeps keyboard focus on the selected animation category when it rebuilds its controls. Thanks to [@daichunghy](https://github.com/daichunghy) ([#47](https://github.com/ch-bas/rocketbox-threejs/pull/47)).

## [0.1.1] - 2026-12-12

This release was not published to npm.

### Added

- The React avatar table example (`examples/react-avatar-table/`) has every control of the demo's viewer: detail levels, Talk, auto-rotate, lighting, every clip with loop, in place, pause and crossfade, face-shape sliders, stats, the copyable code, previous and next, a ⌘K avatar search and the demo's URL parameters. Its table, stats and search are ejected with FrontFamily (`data-grid`, `dashboard-stats`, `command-palette`).
- The demo lists the five examples in an Examples view, each with a screenshot, Open live and Source, and the header links to them. The Pages workflow builds the examples and hosts them under `examples/<name>/`, on the avatars and clips the site already serves; the READMEs link to them.

### Changed

- Demo home page: the gallery comes first, under a one-line intro, with search and filters and two rows of avatars in the first screen at 1440 × 900. The examples have a view of their own at `#examples` (the header link, a line under the intro and the README links open it; back and forward work, and it counts as `examples`). Text runs the full content width, capped at about 110 characters a line.
- Posed thumbnails: the 256 × 144 thumbnails are rendered from the converted avatars instead of the upstream A-pose previews. Every avatar stands in the `idle_breathe` clip (the clip set of its skeleton, by gender for children), seen three-quarter on from head to toe, in the studio light of the README pictures with a soft contact shadow, on a transparent background, all at one scale, so children stand smaller (`node scripts/readme-images.mjs thumbs`, into `out/thumbs-posed/`). Same file names, size and aspect, so the demo, `index.json` and the examples work unchanged. `npm run package` packs them when they are there and refuses a set that lacks one, and takes `--out <dir>`; the demo serves them in development and copies them into its build; the React avatar table crops a child's thumbnail lower.

## [0.1.0] - 2026-12-12

The first release: all 115 Microsoft Rocketbox avatars as optimised glTF, in four levels, 25 shared animation clips, and a loader for three.js.

### Added

- Conversion pipeline: Blender turns the Rocketbox FBX files into glTF with rebuilt materials (untinted colour maps, matte hair cards, opaque body and head, roughness from the specular maps), a clean rest pose in metres and the facial shape keys as morph targets (`pipeline/convert.py`). Texture maps are found by the file names the FBX references, so variant names (`*_color_acu`, `*_body_color_blue`) and a misspelt material (`m172_equpiment`) convert; a material without a colour map fails the avatar. Loose vertices are deleted, and rigs without a nose bone take their facing from the feet.
- Optimisation into four levels with glTF-Transform, for every avatar: `high` (2048 px WebP textures), `mid` (1024 px), `low` (512 px, mesh simplified to 50 to 75% of the triangles) and `full` (1024 px, all 175 face shapes); meshopt compression with morph normals kept as floats, the body split into a mesh without morph targets, 256 px WebP thumbnails, and a size report (`pipeline/build.mjs`). Several avatars build at once (`--jobs`), `--resume` skips what is up to date, `--category` and `--only` pick from the whole catalogue, and a failing avatar is reported without stopping the others.
- Face-shape sets: the default files keep the ARKit shapes (52) and the visemes (15); `--morphs` builds other selections.
- A catalogue of the upstream avatars and animations, read from the GitHub API without downloading assets, with each file's content hash ([docs/catalog.md](docs/catalog.md)).
- A downloader for the sources at the pinned commit (`npm run download`): 1,331 files, 10.24 GB, each checked against its size and git blob hash, resumable, with `--check` to verify `cache/`.
- Release packaging (`npm run package`): one deterministic zip per level (`rocketbox-threejs-<level>.zip`), a thumbnails zip, an animations zip (`rocketbox-threejs-animations.zip`) and `index.json` with each avatar's metadata, the clip files, and every file's size and sha256. It refuses an incomplete set, missing or mismatched clip files included, unless given `--allow-partial`.
- Animation clip sets: 25 clips of the Rocketbox animation shortlist (idles, walks, turns, sitting down and standing up, seated loops, talk, listen, wave, phone, drink, newspaper, knock, desk work), converted for both skeletons and packed as `rocketbox-anims-female.glb` (1.32 MB) and `rocketbox-anims-male.glb` (1.46 MB), with an `index.json` of each clip's category, loop flag, root motion, duration, speed and size. Each clip is transferred onto the reference avatar's own rig in Blender, so the tracks bind by bone name with nothing to convert; 133.8 MB of FBX became 2.8 MB of glTF (`pipeline/download-anims.mjs`, `pipeline/convert-anim.py`, `pipeline/build-anims.mjs`, [docs/phase3.md](docs/phase3.md)).
- Phase 1: three trial avatars converted and measured ([docs/phase1.md](docs/phase1.md)). Phase 2: all 115 avatars, 0 failures; 129.1 MB at `mid` and 59.0 MB at `low` for all of them ([docs/phase2.md](docs/phase2.md)). Phase 3: 50 clips (25 per skeleton), 0 failures, checked on six bodies ([docs/phase3.md](docs/phase3.md)).
- The `rocketbox-threejs` loader for three.js: `loadAvatar` by URL or by name and level (`high`, `mid`, `low`, `full`), `Avatar` with face shapes by name, bone lookup and reference-counted disposal of shared GPU resources, `AvatarAnimator` with crossfades, in-place root motion and bone-name matching across tools (tracks for bones a rig lacks are dropped), and `avatarLod` for distance-based level switching with hysteresis ([docs/api.md](docs/api.md)). After a review of the library: crossfades start from the current weights, so an interrupted fade no longer snaps; bound clips share the source keyframes instead of copying them per avatar; clones share one skeleton per source skeleton; disposal is safe with several handles on one scene and closes ImageBitmaps; a `hair` option sets up the alpha-blended hair materials; the npm package carries its LICENSE and a README.
- Clip sets in the loader (`src/lib/clips.ts`): `loadClipSet` and `clipSetFromGltf` give a `ClipSet` (`names`, `get`, `info`, `clipFor`, `scaleFor`); `clipFor` scales the pelvis track to the avatar's hip height, so children's feet stay on the ground. `clipSkeletonFor` picks the set made on the avatar's skeleton (four women use the male one), and `clipSetUrl`, `clipInfo`, `restMeasures` and `scaleRootMotion` cover the rest.
- A demo page to browse the converted avatars: a gallery filtered by category, gender, age and profession, and a viewer with level switching, face-shape sliders, lighting presets and a copyable code snippet; headless screenshots and a leak check. An animation picker in the viewer: clips by category, Loop, In place, Pause and the crossfade time, with the clip set chosen for the avatar's skeleton and a line saying which set plays. Visits are counted with GoatCounter, without cookies or personal data.
- Examples (`examples/`): a single HTML file with no build step, the loader with Vite (a crowd of 20 with two levels of detail), React Three Fiber, and MediaPipe face tracking.
- Documentation: the README, the API reference and the wiki pages (`docs/wiki/`).
- CI for the loader (lint, typecheck, tests, build) and a GitHub Pages workflow for the demo, which deploys the clip sets from the release too.

### Fixed

- Looping clips close: their last frame matched the first only within 1.4° (female `walk`, at the pelvis). The build spreads the seam over the last 4 frames and records it in the clips' `index.json` (`loopSeamDeg`).
- `scaleRootMotion` (and so `clipFor` on a body of another size) shares every track but the pelvis position instead of copying the whole clip.
- The animation download checks each file's content hash, and its paths.
- Demo: URL parameters (`anim`, `inplace`, `animTime`, `view`) apply to the avatar they open, not to every later one; `inplace` takes 0, false, off or no; a finished play-once clip replays on a second click.
- Samples fall back to the child's gender for the clip set.

[Unreleased]: https://github.com/ch-bas/rocketbox-threejs/compare/v0.1.3...HEAD
[0.1.3]: https://github.com/ch-bas/rocketbox-threejs/compare/v0.1.2...v0.1.3
[0.1.2]: https://github.com/ch-bas/rocketbox-threejs/compare/v0.1.1...v0.1.2
[0.1.1]: https://github.com/ch-bas/rocketbox-threejs/compare/v0.1.0...v0.1.1
[0.1.0]: https://github.com/ch-bas/rocketbox-threejs/releases/tag/v0.1.0
