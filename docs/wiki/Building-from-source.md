# Building from source

You only need this to change the pipeline or to build other selections of face shapes. The finished files for all 115 avatars come as zips with the GitHub release `v0.1.0` (see [[Getting started]]).

## Requirements

- **Node 22.12 or later** (the repository's `engines` field), for every script, including `pipeline/catalog.mjs`. The catalogue script also needs an authenticated `gh` CLI; you only need it to refresh `avatars.json` and `animations.json`.
- **Blender 4.2 or later**, tested with 5.3.1 (glTF exporter 5.3.43). It runs without its window. Set `BLENDER` to its executable if it is not at `/Applications/Blender.app/Contents/MacOS/Blender`.
- Disk space: 10.24 GB for the sources (GB of 2^30 bytes; 37 MB to 230 MB per avatar, median 90 MB), and about 6 GB for the build output, 4.7 GB of it in `out/raw/` (Blender's exports, logs and roughness maps).

The Node tools (glTF-Transform 4.5.1, meshoptimizer 1.3.0, sharp 0.35.6) come with `npm install`.

## Setup

```bash
git clone https://github.com/ch-bas/rocketbox-threejs.git
cd rocketbox-threejs
npm install
```

## Download the sources

```bash
npm run download                                      # all 115 avatars: 1,331 files, 10.24 GB
node pipeline/download.mjs --only Female_Adult_01     # one avatar
node pipeline/download.mjs --category children        # adults, children or professions
node pipeline/download.mjs --jobs 6                   # parallel downloads (default 6)
node pipeline/download.mjs --check                    # verify cache/, download nothing
node pipeline/download.mjs --no-space-check           # skip the free-space check
```

The downloader takes the files listed in `pipeline/avatars.json` from [microsoft/Microsoft-Rocketbox](https://github.com/microsoft/Microsoft-Rocketbox) at the pinned commit `0943055db6ec570bcef9f2c8b41c9e5467c808f9` (`pipeline/upstream.json`): each avatar's body and facial FBX, its TGA textures and its PNG preview. The animations are not downloaded; they have their own downloader (see [Build the animation clips](#build-the-animation-clips)).

Every file is checked against the catalogue by size and by content hash: the git blob sha1 that `catalog.mjs` read from the tree listing, or the sha256 of a file stored in Git LFS. A download is written to `<file>.part`, checked, then renamed. A file already in `cache/` is skipped when it matches and downloaded again when it does not, so the downloader can be stopped and run again at any time. Failed requests are retried with backoff from raw.githubusercontent.com; media.githubusercontent.com (the Git LFS host) is tried only for a file stored in Git LFS (an `lfsOid` in the catalogue), and a local error (a read-only `cache/`, a full disk) is reported as it is instead of retried. Before downloading, the free space is compared with the bytes still to download, estimated by size alone; `--no-space-check` skips that comparison, for a volume whose purgeable space the check cannot see. The whole download took about 24 minutes in phase 2; `--check` over all 1,331 files found every one matching.

### The cache layout

The files land in `cache/`, laid out as the upstream repository's `Assets/Avatars/` folder:

```
cache/
  Adults/
    Female_Adult_01/
      Female_Adult_01.png
      Export/
        Female_Adult_01.fbx
        Female_Adult_01_facial.fbx
      Textures/
        f001_body_color.tga
        f001_body_normal.tga
        f001_body_specular.tga
        f001_head_color.tga
        …
        f001_opacity_color.tga
  Professions/
    Business_Female_01/
      Export/ …
      Textures/ …
```

Neither `cache/` nor `out/` is committed.

## Build

```bash
npm run build                                         # every avatar in pipeline/avatars.json
node pipeline/build.mjs --only Male_Adult_01          # one avatar, any of the 115
node pipeline/build.mjs --category professions        # adults, children or professions
node pipeline/build.mjs --jobs 4                      # avatars built at once (default 4)
node pipeline/build.mjs --resume                      # only what changed
node pipeline/build.mjs --skip-blender                # optimise again from out/raw/, without Blender
node pipeline/build.mjs --morphs arkit,visemes,facs   # other face-shape sets (see Face shapes)
```

The build takes the whole catalogue, `pipeline/avatars.json`; `--only` and `--category` pick from it. Each avatar runs Blender in its own process, then the optimisation in a Node process of its own, `--jobs` at a time.

- `--resume` skips each step whose outputs are newer than its inputs: Blender's export against the FBX and TGA files and `convert.py`; the levels and the thumbnail against the export, the PNG preview and `build.mjs`. A missing output always counts as out of date.
- `--morphs` takes `all` or a comma-separated list of `arkit`, `visemes`, `facs`, `sranipal` and `extras`.
- One failing avatar does not stop the run. It is listed under `failed` in `out/report.json`, its old files are deleted, and the run exits with status 1. A run that succeeds while the report still lists failures from earlier runs prints a warning.

On an Apple M3 Pro (12 cores, 18 GB), a clean build of all 115 avatars with `--jobs 4` took 216 s of wall time (1,961 s of CPU), with at most 5.5 GB resident.

### What gets written

```
out/
  raw/
    <Name>.glb          Blender's export (2048 px PNG textures, 15.8 to 81.9 MB)
    <Name>.json         what convert.py found in the FBX, and the rig facts
    <Name>.tex/         the roughness PNGs made from the specular maps
    <Name>.blender.log  Blender's output
    <Name>.entry.json   the avatar's entry in the report
  <Name>.high.glb
  <Name>.mid.glb
  <Name>.low.glb
  <Name>.full.glb
  thumbs/<Name>.webp    the upstream preview, 256 x 144 (A-pose)
  report.json           sizes, triangles, bones, face shapes, textures, build times, failures
  LICENSE-ROCKETBOX.md  the avatars' licence, shipped next to the files
  CREDITS.md
```

The build prints the totals per level at the end, and a size table when it built six avatars or fewer. See [[How the conversion works]] for each step.

## Build the animation clips

The 25 shared clips (`pipeline/clips.json`) have their own two steps. Each clip is transferred onto the rig of a reference avatar, so the FBX files of `Female_Adult_01` and `Male_Adult_01` must be in `cache/` first. A full `npm run download` has them; otherwise:

```bash
npm run download -- --only Female_Adult_01
npm run download -- --only Male_Adult_01
node pipeline/download-anims.mjs     # 50 FBX clips, 133.8 MB, into cache/Animations/<variant>/
node pipeline/build-anims.mjs        # Blender, 4 at a time, then packing: out/animations/
```

`download-anims.mjs` checks each file's size against `pipeline/animations.json` and skips the files it already has (`--only <clip>`, `--jobs <n>`, `--no-space-check` to skip the free-space check). `build-anims.mjs` skips the clips whose raw export is newer than the source and whose report names the source `clips.json` asks for, so changing a clip's `source` converts it again (and `--pack-only`, which packs without Blender, refuses an export from another source); `--force` converts all of them again, `--only <clip>` converts one, `--jobs <n>` sets the number of Blender processes (default 4). It writes:

```
out/animations/rocketbox-anims-female.glb   the 25 female clips, 1.32 MB
out/animations/rocketbox-anims-male.glb     the 25 male clips, 1.46 MB
out/animations/index.json                   the copyright and licence, each clip's category, loop, root motion, duration, speed, size
out/animations/raw/<skeleton>/              Blender's export of each clip
```

The whole set takes about 2 minutes on an Apple M3 Pro. How the transfer works: [docs/phase3.md](https://github.com/ch-bas/rocketbox-threejs/blob/main/docs/phase3.md).

## Render the thumbnails

```bash
node scripts/readme-images.mjs thumbs   # out/thumbs-posed/<Name>.webp
```

The release's thumbnails are rendered, not the upstream previews: every avatar in the `idle_breathe` clip (the clip set of its skeleton, by gender for children), a three-quarter view head to toe, the studio light of the README pictures and a soft contact shadow, on a transparent background. One camera and one scale for all, so children stand smaller, and every figure stays inside the middle 144 x 144 square that the demo's cards show; the script fails if one leaves it. 256 x 144 WebP, like the previews they replace. It runs headless Chromium with the GPU (Playwright) and needs `out/` and `out/animations/`; all 115 take about 20 s. The demo serves `out/thumbs-posed/` in place of `out/thumbs/` when it is there.

## Package a release

```bash
npm run package                      # out/release/
node pipeline/package.mjs --out /tmp/release   # somewhere else
node pipeline/package.mjs --allow-partial
```

`pipeline/package.mjs` writes `out/release/`, or the folder given with `--out` (it empties it first, and refuses a folder that holds something other than a release):

| File | Content | Size |
| --- | --- | --: |
| `rocketbox-threejs-high.zip` | every avatar's `.high.glb` | 331.3 MB |
| `rocketbox-threejs-mid.zip` | every avatar's `.mid.glb` | 102.4 MB |
| `rocketbox-threejs-low.zip` | every avatar's `.low.glb` | 38.0 MB |
| `rocketbox-threejs-full.zip` | every avatar's `.full.glb` | 117.6 MB |
| `rocketbox-threejs-thumbs.zip` | the 256 x 144 WebP thumbnails: `out/thumbs-posed/`, else the upstream previews | 0.5 MB |
| `rocketbox-threejs-animations.zip` | the two clip files and their own `index.json`, from `out/animations/` | 1.7 MB |
| `index.json` | the manifest | |

Each zip also holds `LICENSE-ROCKETBOX.md` and `CREDITS.md`, and every zip but the animations zip holds the manifest as `index.json`. The clip sets go in a zip of their own, not as loose release files, so the licence travels with them and their `index.json` does not clash with the manifest's name. Unzipped into `animations/`, the zip gives the layout the demo and `clipSetUrl` expect. The manifest lists each avatar's id, category, gender, age, profession and bone count and, per level, the file name, size, gzip size, sha256, triangles, vertices, face-shape count and map count, and, under `animations`, the clip names and each clip file's size and sha256; the copy next to the zips adds each archive's size and sha256 and the `nodeVersion` and `zlibVersion` that packed the release, whose bundled zlib the deflated bytes depend on (the manifest inside the zips leaves the versions out, so the archives do not differ between Node patch versions with the same zlib). The zips are deterministic: fixed timestamps and entries sorted by code unit, never by locale.

The script refuses (exit 1) to package an incomplete build: when `report.json` lists failures, when its avatars differ from `pipeline/avatars.json`, when they were built with different `--morphs` sets, when a clip file is missing or `out/animations/index.json` does not match the files or `pipeline/clips.json`, when a `.glb` it packs lacks the Rocketbox `asset.copyright` notice, or when `out/thumbs-posed/` lacks an avatar (a release never mixes posed and A-pose thumbnails) or holds a posed thumbnail older than its avatar's `mid` file or its clip set (`out/animations/rocketbox-anims-<skeleton>.glb`), by modification time, so a copy of `out/` made without keeping the times can count as stale; the message names the newer input and the command that renders the thumbnails again (`node scripts/readme-images.mjs thumbs`). Without `out/thumbs-posed/` it packs the upstream previews and warns. `--allow-partial` packages what is there, with warnings (and leaves the animations zip out when the clips are not usable); an avatar `.glb` without the copyright notice still stops it.

## One avatar by hand in Blender

`convert.py` has options that `build.mjs` does not pass: `--alpha` and `--no-roughness` are only available this way.

```bash
"$BLENDER" -b --python-exit-code 1 -P pipeline/convert.py -- \
  --input cache/Adults/Male_Adult_01/Export \
  --name Male_Adult_01 \
  --output out/raw/Male_Adult_01.glb \
  --report out/raw/Male_Adult_01.json \
  --alpha clip \
  --no-roughness
```

- `--alpha blend|clip`: the hair and eyelash material as `BLEND` (default) or `MASK` with a cutoff of 0.5.
- `--no-roughness`: skip the specular-to-roughness maps; roughness is a flat 0.7.
- `--report`: write what was found in the FBX. `build.mjs --skip-blender` needs this file next to the GLB.
- `--python-exit-code 1`: without it, a Python error still exits Blender with status 0.

Then optimise without running Blender again:

```bash
node pipeline/build.mjs --skip-blender --only Male_Adult_01
```

## Refresh the catalogue

```bash
node pipeline/catalog.mjs   # needs Node 22.12+ and an authenticated gh
```

It reads one recursive git tree listing at the pinned commit through the GitHub API, downloads no asset, and writes `pipeline/avatars.json` (with each file's size and content hash) and `pipeline/animations.json`. See [[The avatar library]].

## The demo

```bash
npm run demo          # Vite on http://localhost:5173, serves out/
npm run screenshots   # headless screenshots of each avatar into docs/phase1/
```

The demo lists the avatars in `out/report.json` with the catalogue's metadata. The viewer's animation picker loads the clip sets from `out/animations/`.

## The loader library

```bash
npm run lint        # ESLint everywhere, Prettier on src/
npm run typecheck
npm test            # Vitest, no browser or GPU needed
npm run build:lib   # writes src/dist/
```

CI runs lint, typecheck, test and the library build on every push and pull request. It does not run Blender or the conversion.

## Troubleshooting

| Symptom | Cause and fix |
| --- | --- |
| `missing …/cache/<Category>/<Name>/Export: download the avatar first` | The sources are not in `cache/`: run `node pipeline/download.mjs --only <Name>`. |
| `mismatch: sha1 …, expected …` from `download.mjs --check` | A cached file differs from upstream. Run `npm run download` again: it downloads that file again. |
| `could not start Blender (…)` | Blender is not where the build looks. Set `BLENDER=/path/to/blender`. |
| `Blender exited with …` and a Python traceback | The last 15 lines of Blender's output are printed; the whole log is in `out/raw/<Name>.blender.log`. Check the Blender version (4.2 or later). The old export was deleted first, so nothing stale is reused. |
| `expected one armature and some meshes` | The FBX is not a Rocketbox avatar export, or the file is damaged. |
| `no colour texture for material(s) …` | A material found no colour map; it would render white, so the avatar fails. Check its `Textures/` folder. |
| `[convert] warning: material … has no … texture` | A normal or specular map is missing; the material is built without it (Medical_Male_03's stethoscope is the one known case). |
| `invalid avatar id` | `--only` takes an id such as `Female_Adult_01`: letters, digits, `_` and `-`. |
| `no avatar matches --only/--category` | The id is not in `pipeline/avatars.json`, or the category is not `adults`, `children` or `professions`. |
| `unknown argument …` | See the options above. |
| `--morphs takes "all" or a list of: …` | A set name is misspelt, or the list is empty. |
| `mesh …: N targets but no matching targetNames` | The raw GLB has morph targets without names. Run again without `--skip-blender`. |
| `ENOENT … out/raw/<Name>.json` with `--skip-blender` | There is no raw export yet. Run once without `--skip-blender`, or run `convert.py` with `--report`. |
| `Not packaging an incomplete release` | The build has failures, misses avatars, mixes `--morphs` sets, or a posed thumbnail is older than its avatar's `mid` file or its clip set. Rebuild or re-render the thumbnails, or pass `--allow-partial`. |
| The demo shows no avatars | It reads `out/report.json`; run the build first. |
