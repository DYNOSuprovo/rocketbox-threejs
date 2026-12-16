# Phase 2: all 115 avatars

Phase 2 downloads the whole upstream avatar set (no animations yet), converts all 115 avatars to glTF in four levels, checks the results by eye and packages them for a release.

![All 115 avatars at the mid level](phase2/contact-sheet.jpg)

All 115 at `mid`, rendered by the demo (headless Chromium on the GPU, ANGLE Metal, Apple M3 Pro).

```bash
npm run download                     # node pipeline/download.mjs: 1,331 files, 10.24 GB into cache/
node pipeline/download.mjs --check   # verify the size and hash of every file in cache/
npm run build                        # node pipeline/build.mjs --jobs 4: out/, out/report.json
npm run package                      # node pipeline/package.mjs: out/release/
node pipeline/build.mjs --resume     # only what changed; also --only <Name>, --category <cat>
```

**Result: 115 converted, 0 failed.** Tools as in phase 1: Blender 5.3.1, Node 24 (22.12 or later is enough), glTF-Transform 4.5.1, meshoptimizer 1.3.0, sharp 0.35.6, three.js r187.

Units: MB and GB in this report are binary, 2^20 and 2^30 bytes (MiB and GiB), as the scripts print them.

## Sizes

"gzip" is what a server that compresses `.glb` sends (level 9). Every level keeps all of an avatar's maps (3 to 24); `high` has 2048 textures, `mid` and `full` 1024, `low` 512 with the mesh simplified. The simplifier aims at half the triangles but stops at its error bound and at UV and material seams, so `low` keeps 50 to 75% of them (Female_Adult_16 50%, Police_Female_01 75%), 62% over all 115 avatars. `high`, `mid` and `low` keep the 67 ARKit and viseme face shapes, `full` all 175.

| Level | Avatars | Total | gzip | Average | Average gzip | Textures | Geometry + JSON |
|---|--:|--:|--:|--:|--:|--:|--:|
| high | 115 | 358.5 MB | 331.2 MB | 3.12 MB | 2.88 MB | 311.8 MB | 46.7 MB |
| mid | 115 | 129.1 MB | 102.4 MB | 1.12 MB | 0.89 MB | 82.4 MB | 46.7 MB |
| low | 115 | 59.0 MB | 37.9 MB | 0.51 MB | 0.33 MB | 23.2 MB | 35.8 MB |
| full | 115 | 185.3 MB | 117.6 MB | 1.61 MB | 1.02 MB | 82.4 MB | 102.9 MB |

Per category:

| Category | Avatars | high | high gzip | mid | mid gzip | low | low gzip | full | full gzip |
|---|--:|--:|--:|--:|--:|--:|--:|--:|--:|
| adults | 40 | 125.1 MB | 115.7 MB | 43.9 MB | 34.7 MB | 19.6 MB | 12.5 MB | 63.5 MB | 40.1 MB |
| children | 4 | 8.5 MB | 7.7 MB | 3.0 MB | 2.2 MB | 1.5 MB | 0.9 MB | 4.8 MB | 2.7 MB |
| professions | 71 | 225.0 MB | 207.9 MB | 82.2 MB | 65.5 MB | 37.9 MB | 24.6 MB | 117.0 MB | 74.8 MB |

Smallest, median and largest (ordered by `mid`):

| | Avatar | high | mid | low | full | Triangles | Maps | Bones |
|---|---|--:|--:|--:|--:|--:|--:|--:|
| Smallest | Female_Adult_16 | 1.16 MB | 0.37 MB | 0.16 MB | 0.47 MB | 4,344 | 3 | 53 |
| Median | Construction_Male_06 | 2.59 MB | 1.10 MB | 0.49 MB | 1.54 MB | 9,498 | 12 | 80 |
| Largest | Police_Female_01 | 7.24 MB | 2.15 MB | 0.80 MB | 2.45 MB | 13,514 | 24 | 64 |

The five largest at `mid` are all armed professions: Police_Female_01 2.15 MB, Military_Male_01 2.14 MB, Military_Male_03 1.95 MB, Military_Male_04 1.84 MB, Military_Female_02 1.83 MB. Triangles run from 4,344 to 15,517 (median 8,146). At `mid` the 115 avatars hold 972 maps: 841 at 1024 x 1024, 79 at 1024 x 512, 36 at 512 x 512, the rest smaller.

From 10.19 GB of FBX and TGA sources (4.17 GB as Blender's PNG export), `mid` is 129 MB and `low` 59 MB, close to the phase 1 estimate (130 and 60 MB), and `full` 185 MB against an estimated 180 MB. `docs/catalog.md`'s earlier range (250 to 500 MB at 1024) assumed 1 to 2 MB of mesh per avatar; the measured geometry is about 0.4 MB.

The release (`out/release/`, 590 MB, published as the GitHub release `v0.1.0`) holds one zip per level, each with every avatar's `.glb`, `index.json`, `LICENSE-ROCKETBOX.md` and `CREDITS.md`, a zip of the 256 px WebP previews, and `index.json`:

| File | Size | Files |
|---|--:|--:|
| `rocketbox-threejs-high.zip` | 331.3 MB | 115 `.glb` |
| `rocketbox-threejs-mid.zip` | 102.4 MB | 115 `.glb` |
| `rocketbox-threejs-low.zip` | 38.0 MB | 115 `.glb` |
| `rocketbox-threejs-full.zip` | 117.6 MB | 115 `.glb` |
| `rocketbox-threejs-thumbs.zip` | 0.5 MB | 115 `.webp` |

`index.json` lists each avatar's id, category, gender, age, profession, bone count, and per level the file name, size, gzip size, sha256, triangles, vertices, face-shape count and map count, plus, in the copy next to the zips, the archives' sizes and sha256 and the `nodeVersion` and `zlibVersion` that packed the release (the manifest inside each zip leaves the versions out, so the archives do not differ between Node patch versions whose zlib deflates to the same bytes). Every `.glb` carries `asset.copyright` = "Copyright (c) 2020 Microsoft. Microsoft Rocketbox, MIT License". Extensions used: `EXT_meshopt_compression`, `EXT_texture_webp`, `KHR_mesh_quantization`.

`npm run package` refuses to write a release (exit 1) when `report.json` lists failures or stale avatars (files kept from an earlier build after a failed rebuild), when its avatars differ from `pipeline/avatars.json`, when they were built with different `--morphs` sets, when a `.glb` it packs lacks the Rocketbox `asset.copyright` notice, or when a posed thumbnail in `out/thumbs-posed/` is older than its avatar's `mid` file or its clip set (`out/animations/rocketbox-anims-<skeleton>.glb`); the message names the newer input and the command that renders the thumbnails again. `--allow-partial` packages anyway, with warnings, unless an avatar `.glb` lacks the copyright notice. Every sha256 in `index.json` was checked against the files, and `unzip -t` passes on every zip.

## Build time

On an M3 Pro (12 cores, 18 GB), the clean build of everything with `--jobs 4` took **216 s** of wall time for all 115 avatars and four levels (1,961 s of CPU), measured on that run. The Blender and Node processes together peaked at 5.5 GB resident, with at least 4.9 GB left available, so four jobs are safe on this machine.

Per avatar, `out/report.json` keeps the time of each step's last run (`buildSeconds`; later `--resume` runs redid some steps): Blender 6.8 s on average (at most 13.5 s), the optimisation of the four levels plus the thumbnail and the gzip measurement 4.9 s (at most 8.7 s).

The download took 24 minutes (10.24 GB, about 7 MB/s, 6 connections), with no retries needed. The downloader checks every file's size and content hash against `avatars.json` (the git blob sha1 that `catalog.mjs` reads from the tree listing, or the LFS oid for a file in Git LFS): on the `.part` file before it is renamed, and on a file already in `cache/` before it is skipped. `node pipeline/download.mjs --check` hashed all 1,331 cached files in 5 s: all match.

## Failures and fixes

- **Female_Adult_16 failed** in Blender on the first run: `convert.py` reads the facing from the `Bip01 MNose` bone, and this avatar's 53-bone rig has no face bones. It now uses the foot-to-toe direction when there is no nose bone. Three avatars take that path (`rig.facingFrom` is `toe` in `out/raw/<Name>.json`): Female_Adult_16 (53 bones), Police_Female_01 and Police_Male_02 (64 bones each).
- **An extra `neutral_bone` joint** on five avatars (Female_Adult_04, Female_Party_02, Construction_Male_07, Construction_Male_08, Sports_Female_01): their meshes hold 2 to 5 loose vertices, outside any face and without skin weights, and Blender's exporter binds such vertices to a new joint (81 joints instead of 80). `convert.py` now deletes loose vertices, and would give any unweighted vertex left on a face the weights of its nearest weighted neighbour.
- **Texture names that differ from the material name** (26 files on 11 avatars): Military `*_color_acu`, Medical `*_body_color_blue`, Chef `f110_head_*_a`. `convert.py` used to load `<material>_<map>.tga` only, so these materials would have rendered white. It now uses the file names the FBX itself references (Max kept the right names, only the folder `D:/temp/...` is wrong), then `<material>_<map>[_<variant>].tga`. The references also cover a typo: Police_Male_03's material is named `m172_equpiment`, its maps `m172_equipment_*.tga`, so a lookup by material name finds nothing, and the FBX's own file names find all three maps. A material without a colour map is listed in the report (`missingColor`) and fails the avatar; every missing map is listed (`missingMaps`). After the fix only one map is missing (see below).
- **Glasses**: Business_Female_02's `f015_glasses` material uses an `*_opacity_color` map, so it is now transparent (alpha from the map) and keeps its normal and roughness maps.

Fixes from the review of the phase 1 pipeline, made before the mass build:

- **Morph normals were clamped.** `meshopt()` at level `medium` quantizes morph target normals as normalized integers, which clamps their deltas to [-1, 1]; the raw deltas reach about 1.95 (a normal that flips), which bent jaw and eyelid normals by up to 60 degrees on 17 to 27 ARKit shapes per avatar. The build now quantizes everything else as before and keeps morph normals as floats, rounded to a 2^-10 grid with deltas under 1e-3 zeroed so meshopt still compresses them. Measured against Blender's export, the worst normal error at weight 1 is now 0.13 degrees (Female_Adult_01, Male_Child_02, Police_Female_01), and the file did not grow: Female_Adult_01 `mid` is 1.22 MB (1.19 MB before).
- **A Python error in Blender exited with status 0**, so the build would have reused a stale export. Blender now runs with `--python-exit-code 1` and exports into temporary files, which replace the old export only when the conversion succeeded (at first the old export was deleted before Blender started, which cost the earlier build when Blender could not run).
- The MIT notice ships in every `.glb` (`asset.copyright`) and next to them (`out/LICENSE-ROCKETBOX.md`, `out/CREDITS.md`).
- `keepMorphs` refuses a mesh left without face shapes and filters node weights too; each report entry records its morph sets.

## Upstream problems found

Kept as they are unless noted:

1. **Stray folders** `Professions/Female_Party_01` and `Female_Party_02` hold only a facial FBX; the complete avatars are under `Adults/`. Not downloaded or converted.
2. **Female_Adult_16** (a burqa) is a different, simpler model: one material (`f204`), 4,344 triangles, a 53-bone rig without the 27 face bones, but the usual 175 face shapes. Code that expects the face bones (eye or jaw bones) must allow for their absence.
3. **Police_Female_01 and Police_Male_02** have a 64-bone rig: the 16 mouth and cheek bones are missing (`Bip01 MJaw`, the eye and brow bones are there). Their helmet primitive carries face shapes of its own.
4. **Loose vertices** in five meshes (fixed, see above).
5. **Texture names** with variant suffixes (fixed, see above). `m003_head_normal - wr.tga` (Male_Adult_02) has spaces in its name, and Police_Male_03's `m172_equpiment` material is misspelt against its `m172_equipment_*` maps (handled, see above).
6. **Medical_Male_03**: the FBX references `m153_stetoskop_specular.tga`, which is not in the repository; the stethoscope gets a constant roughness of 0.7. Logged as the only missing map.
7. **Police_Male_03** ships a second, unused texture set (12 `m156_*` maps, 94 MB of TGA) beside the `m172_*` set its FBX uses.
8. **Wrinkle normal maps** (Female_Adult_01, Male_Adult_02) are not used.
9. **Sports_Male_02 and Sports_Male_03** stand 16 mm into the ground (their lowest vertex is at y = -0.016, the others within 5 mm of 0).
10. **Hair shells.** Some hair (Female_Party_02, Male_Adult_02) is made of curved opaque strips with a cut-out edge, and their edges show as bands from behind. This is the geometry, not the alpha mode: `MASK` at 0.5 looks the same as `BLEND` (checked on both).

    ![Hair shells from behind](phase2/hair-shells.jpg)

11. **Visors and masks** (Police_Female_01, the Fire helmets, the Construction face shields) are opaque, with the face painted into the visor texture. They look right from the front; there is no real transparency to restore.
12. 62 avatars have no separate hair material: short hair is painted on the head, or a helmet or cap covers it. Male_Adult_19 and Male_Adult_21 have a keffiyeh material instead.

## What was checked by eye

Screenshots of the demo, headless Chromium on the GPU (`--use-angle=metal`): body, back of the head and face (smile, brows up) at `mid` for 28 avatars, and body and face at `low` for 8:

- one per category and gender, all four children;
- the anomalies: Female_Adult_01 (wrinkle map), Male_Adult_02, Female_Adult_04 and Sports_Female_01 (loose vertices), Female_Adult_16, Female_Party_01/02, Male_Adult_19, Business_Female_02 (glasses), Chef_Female_01, Medical_Female_03, Medical_Male_03, Military_Male_02, Police_Male_03, Sports_Male_02;
- the five largest; Fire_Female_01, Construction_Male_01, Business_Male_04, Male_Adult_11;
- every avatar's body at `mid` (the contact sheet above).

No broken material, no black, white or missing part, no hair or lash problem beyond the hair shells above. The `low` meshes keep helmets, visors, glasses and headwear intact.

| Faces: anomalies | Faces: the largest |
|---|---|
| ![](phase2/faces-anomalies.jpg) | ![](phase2/faces-largest.jpg) |

![The low level](phase2/low-faces.jpg)

## Normal-map precision

WebP normal maps at quality 90 have a median error of 1.3 degrees against the source, but a 99th percentile of 12 to 13 degrees and a maximum of 33 to 44 degrees (Female_Adult_01 at 1024). The cause is lossy WebP's 4:2:0 chroma subsampling: quality 100 is no better (p99 13.1), and `smartSubsample` or `sharpYuv` do not help. Near-lossless WebP brings the p99 down to 1.3 degrees but makes each normal map 3.5 times larger (468 KB against 132 KB at 1024), which would add about 75% to `mid` (normal maps are 30% of it). The errors sit on sharp creases (seams, buttons, wrinkles) and were not visible in the screenshots, so the maps stay lossy; near-lossless could be an option for `high` later.

## Problems left

- 3 avatars have 53 or 64 bones instead of 80. The loader allows for it: `getBone` returns `undefined` for a missing bone, and `AvatarAnimator` drops the tracks of bones a rig lacks (covered by a test). Code of your own that looks up face bones must check the result.
- Hair shells (above) and BLEND hair sorting (phase 1) are left as they are.
- `low` simplification was checked at face and body distance on 8 avatars, not with extreme face shapes on all of them.
