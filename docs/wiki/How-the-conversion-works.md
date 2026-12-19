# How the conversion works

The pipeline has two programs:

1. `pipeline/convert.py` runs inside Blender, without its window, and turns one avatar's FBX and TGA files into a raw GLB.
2. `pipeline/build.mjs` runs in Node. It calls Blender for each avatar, then optimises the raw GLB into the four levels with glTF-Transform, meshoptimizer and sharp, makes a 256 px WebP thumbnail and writes a size report. It builds every avatar in `pipeline/avatars.json`, several at once.

Around them, `pipeline/download.mjs` fetches the sources and `pipeline/package.mjs` zips the result for a release (see [[Building from source]]). This page covers the conversion itself, as it built all 115 avatars in phase 2.

```mermaid
flowchart TD
    subgraph SRC["Sources: cache/Category/Name/"]
        FBX["Export/Name_facial.fbx<br/>or Name.fbx"]
        TGA["Textures/*.tga<br/>2048 px colour, normal, specular"]
    end

    subgraph BL["convert.py (Blender)"]
        B1["Import the FBX<br/>Biped bone axes kept"]
        B2["Clean the rig<br/>drop the take, apply scale 0.01 and the -90 degree turn"]
        B3["Limit skin weights to 4, normalise<br/>remove unused vertex colours"]
        B4["Rebuild the materials from the TGAs<br/>specular map to roughness"]
        B5["Export GLB<br/>skin, morph targets with normals"]
        B1 --> B2 --> B3 --> B4 --> B5
    end

    RAW["out/raw/Name.glb + Name.json"]

    subgraph GT["build.mjs (glTF-Transform), once per level"]
        G1["Keep the chosen face-shape sets"]
        G2["dedup, prune"]
        G3["Split the body into a mesh without morph targets"]
        G4["low only: weld, simplify"]
        G5["Resize textures, encode WebP"]
        G6["meshopt: reorder, quantise (morph normals stay float), compress"]
        G1 --> G2 --> G3 --> G4 --> G5 --> G6
    end

    OUT["out/Name.high, .mid, .low, .full.glb"]
    REP["out/report.json"]

    FBX --> B1
    TGA --> B4
    B5 --> RAW --> G1
    G6 --> OUT --> REP
```

## 1. FBX import

Each avatar ships two FBX files (FBX 7700, from 3ds Max) in `Export/`:

| File | Size (Female_Adult_01) | Content |
| --- | --: | --- |
| `<Name>.fbx` | 0.6 MB | armature, one mesh, a `Bip01 Footsteps` helper, a two-frame "Take 001" |
| `<Name>_facial.fbx` | 2.2 MB | the same armature and mesh, plus 175 shape keys; a one-frame "Take 001" |

The meshes in both are identical, so the script imports the facial file and falls back to the plain one only when there is no facial file. It imports with `automatic_bone_orientation=False`, which keeps the Biped's own bone axes, so the skeleton still matches the Rocketbox animation files bone for bone. Animation import is off, and the importer's image search is off (see below).

The script checks that it got exactly one armature and at least one mesh, and records what it found (objects, meshes, vertex and triangle counts, materials, shape keys, bones, mesh LOD names) for the report.

## 2. The 3ds Max material fixes

The FBX materials do not survive the trip to glTF as they are. Every material is rebuilt from the textures on disk:

| Problem in the FBX | What the script does | Why |
| --- | --- | --- |
| Texture paths point at `D:/temp/Humans/with_opacity_version/…` | Looks up the file names the FBX references in the avatar's `Textures/` folder, then `<material>_<map>[_<variant>].tga` | The importer finds nothing at those paths, but the names are right; some differ from the material name (`*_color_acu`, `*_body_color_blue`, Police_Male_03's material `m172_equpiment` with maps `m172_equipment_*`) |
| The colour map is multiplied by the diffuse colour Max stored | Base colour factor is white | Otherwise every texture comes out tinted |
| Hair cards shine like glass | The `_opacity` material takes colour and alpha from its RGBA map, is double-sided, metallic 0 and roughness 1 | Hair cards and lashes should be matte |
| Glasses use an `*_opacity_color` map | The material takes its alpha from that map and keeps its normal and roughness maps | Business_Female_02's glasses are see-through |
| Body and head use "fade" settings and go transparent | Body and head are opaque with alpha 1; the colour map's alpha is never wired | Nothing on the body should fade out |
| No roughness map | Specular map turned into roughness (below) | Matte skin and cloth, glossier lips and eyes |

**Missing maps.** A material without a colour map would render white, so it is listed in the report (`missingColor`) and the build fails the avatar. Other missing maps are logged (`missingMaps`); on the whole library the only one is Medical_Male_03's stethoscope specular map, which upstream lacks.

**Hair alpha.** The `_opacity` material is `BLEND` by default. With `--alpha clip` it becomes `MASK` with a cutoff of 0.5. That option exists only on `convert.py`: `build.mjs` does not pass it, so run `convert.py` by hand and then `build.mjs --skip-blender` (see [[Building from source]]). See [[Materials and rendering tips]] for the trade-off.

**Normal maps** are wired as tangent-space normal maps. They are OpenGL Y+, as glTF expects, so no flip is needed. No tangents are exported: three.js derives them in the shader.

**Specular to roughness.** The specular maps hold specular reflectance: mean 0.04 (the usual F0 of skin and cloth), up to 0.4 to 1.0 in small areas such as lips, eyes and buttons. The script turns them into roughness:

```
roughness = clamp(0.85 - 1.1 × specular, 0.3, 0.9)
```

written to the G channel of a metallicRoughness map per material (B, the metallic channel, is 0). It costs 14 to 28 KB per map at 1024 px. The formula is a heuristic tuned by eye on the three trial avatars. `--no-roughness` (again a `convert.py` option only) skips it and sets a flat roughness of 0.7 instead.

Specular stays at the glTF default. Lowering it through `KHR_materials_specular` would turn the material into a `MeshPhysicalMaterial` in three.js for little visible gain.

## 3. Rest pose and units

The FBX armature imports with scale 0.01 (centimetres), a -90 degree turn about Z, and an offset at the pelvis height. The script:

1. clears all animation data and actions (the one-frame take equals the bind pose, with a largest bone deviation of 3e-4), and removes the `Bip01 Footsteps` helper;
2. resets every pose bone, so the rest pose is the bind pose: the Biped A-pose;
3. unparents the meshes, applies the armature's and the meshes' scale, rotation and location, then reparents the meshes without a parent inverse;
4. checks the result: deformed vertices moved at most 5e-7 m through all of this.

The root node is then an identity transform, units are metres, the feet are on y = 0 and the avatar faces +Z in glTF. The facing is checked from the nose bone; Female_Adult_16, Police_Female_01 and Police_Male_02 have no `Bip01 MNose`, so for them it comes from the foot to the toe.

Loose vertices (outside any face, without skin weights; 2 to 5 on five avatars) are deleted, because Blender's exporter would bind them to an extra `neutral_bone` joint; an unweighted vertex left on a face would take the weights of its nearest weighted neighbour. The skin weights are limited to 4 per vertex and normalised, and the two unused vertex-colour layers Max exports are removed.

## 4. GLB export

Blender's glTF exporter writes the GLB with:

- Y up, the skin from the armature modifier, 4 influences per vertex, no extra leaf bones, the armature in its rest position;
- the shape keys as morph targets **with normals** (no tangents), and their names in `mesh.extras.targetNames`, which three.js reads into `morphTargetDictionary`;
- no animations, cameras, lights or tangents;
- the textures as 2048 px PNG.

This raw file is 15.84 to 81.93 MB per avatar (MB of 2^20 bytes). A JSON file next to it records what was found in the FBX, the materials and their maps, and the rig facts (arm angle, height, facing).

`build.mjs` runs Blender with `--python-exit-code 1`, because otherwise a Python error still exits with status 0, and deletes the previous export first, so a failed conversion can never reuse a stale file.

## 5. glTF-Transform, per level

`build.mjs` reads the raw GLB once per level (`high`, `mid`, `low`, `full`) and runs these steps.

### Keep the chosen face shapes

`high`, `mid` and `low` keep the sets chosen with `--morphs` (ARKit and visemes by default); `full` keeps all 175. Targets are removed on every primitive, with the mesh's `targetNames` and weights kept in step. See [Face shapes](Face-shapes).

### `dedup`, `prune`

Remove duplicate accessors, textures and materials, and anything unused.

### Split the static body

The face shapes never move the body primitive. But glTF gives every primitive of a mesh the same morph-target list, so the body carries 175 targets of zeros. three.js would upload a morph texture for the body's ~3,000 vertices × 175 targets: about 16 MB of GPU memory per avatar, plus 0.25 MB of file.

The pipeline finds the primitives whose targets are all still (no position delta of 0.01 mm or more), moves them into a second mesh without targets, and puts that mesh on a new node with the same skin and transform. Normal deltas do not count: a primitive whose vertices do not move keeps its faces, and the few normal deltas such primitives carry are export noise (the same delta on two or three vertices in every ARKit shape, on Business_Male_07's and Female_Adult_08's bodies and on Male_Adult_03's and Male_Adult_09's hair). In the output, `<code>_hipoly_…` holds the head and the hair/lashes with face shapes, and `…_static` holds the body. Four avatars differ. Female_Adult_16 is one primitive, and the shapes move 34 vertices of Female_Adult_10's body (up to 5 mm), so neither has a `_static` mesh. The shapes also move the collar under the chin on Fire_Female_01 (24 body vertices, up to 2.9 mm) and Fire_Female_03 (16, up to 1.3 mm): their bodies keep the shapes, and their `_static` mesh holds the flashlight and one more part but not the body.

### `weld` and `simplify` (`low` only)

meshoptimizer simplification with a ratio of 0.5 and an error of 0.002. It stops at the error bound and at UV and material seams, so `low` keeps 50 to 75% of the triangles, 62% over the whole library. Skin weights and morph targets follow. Upstream has no lower mesh levels to use instead.

### WebP textures

Textures are resized to the level's size (2048, 1024 or 512 px) and encoded as WebP with sharp: quality 90 for normal maps, 85 for colour and roughness. Why WebP and not KTX2 is in the [[FAQ]].

### meshopt and quantisation

The last step is glTF-Transform's `meshopt()` with one change. At level `medium`, `meshopt()` also quantises the morph-target normals, as normalised integers, which clamps their deltas to [-1, 1]; the raw deltas reach about 2 (a normal that flips), which bent jaw and eyelid normals by up to 60 degrees. So the build runs the same steps itself:

1. round the morph normal deltas to a grid of 2^-10 and zero deltas shorter than 1e-3 (export noise), so the floats compress well;
2. `reorder` the geometry for size;
3. `quantize` every attribute and the morph positions and UVs, leaving the morph normals as floats:

   | Attribute | Bits |
   | --- | --: |
   | positions | 14 (in 16-bit integers) |
   | normals | 10 (in 16-bit integers) |
   | UVs | 12 |
   | skin weights | 8 |

4. compress with `EXT_meshopt_compression`.

glTF-Transform compensates for the quantisation in the node and skin transforms, and the file declares `KHR_mesh_quantization`. Measured against Blender's export, the worst morph normal error at weight 1 is 0.13 degrees. A final `prune` removes what the steps left unused.

Sparse accessors were tried for the mostly-zero morph targets and dropped: they made the uncompressed file bigger (11.2 MB against 8.8 MB, because the normal deltas are tiny noise everywhere) and gained nothing after meshopt.

Every output file uses three extensions: `EXT_meshopt_compression`, `EXT_texture_webp` and `KHR_mesh_quantization`.

## 6. The report

`out/report.json` records, for each avatar, what was found in the FBX and, for the raw file and each level:

- `bytes`, and for each level `gzipBytes` (gzip level 9, what a server that gzips `.glb` sends; the raw file is never served, so its gzip size is not measured);
- `textureBytes` and `otherBytes` (geometry and JSON);
- `triangles`, `vertices`, `bones`, `morphTargets` and `morphTargetNames`;
- every texture with its name, format, size in pixels and bytes;
- the glTF extensions used.

Each entry also has the avatar's category, gender, age and profession, its thumbnail, the face-shape sets it was built with and the seconds each step took. The report lists every avatar with a current entry on disk, so a run with `--only` or `--category` keeps the others, and it lists failed avatars under `failed`. The build prints the totals per level. Measured sizes are on [[Levels of detail and file sizes]].

## Time

Per avatar, from `out/report.json` (the last run of each step, on an Apple M3 Pro): Blender 6.8 s on average (at most 13.5 s), and 4.9 s (at most 8.7 s) to optimise all four levels, make the thumbnail and measure the gzip sizes. That optimise figure predates the raw export's gzip measurement being dropped and `full` reusing the textures `mid` encoded at the same size, so current runs are faster. A clean build of all 115 avatars with `--jobs 4` took 216 s of wall time.
