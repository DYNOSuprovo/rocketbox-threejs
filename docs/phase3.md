# Phase 3: making the avatars move

Phase 3 converts the 25 clips of the [animation shortlist](catalog.md#shortlist-for-a-house-or-walkthrough-app) for both Rocketbox skeletons, packs them into one GLB per skeleton, checks them on several bodies, and adds an animation picker to the demo.

![walk, female set, profile](phase3/walk-female.jpg)

```bash
node pipeline/download-anims.mjs     # 50 FBX files, 133.8 MB into cache/Animations/<variant>/
node pipeline/build-anims.mjs        # Blender, 4 at a time: out/animations/
node demo/anim-screenshots.mjs       # the frame strips in docs/phase3/
```

**Result: 50 clips converted (25 per skeleton), 0 failed, in 107 s** on an Apple M3 Pro with 4 Blender processes. Tools as in phases 1 and 2 (Blender 5.3.1, Node 24, glTF-Transform 4.5.1, meshoptimizer 1.3.0, three.js r187).

| File | Clips | Size | gzip |
| --- | --: | --: | --: |
| `out/animations/rocketbox-anims-female.glb` | 25 | 1.32 MB | 0.81 MB |
| `out/animations/rocketbox-anims-male.glb` | 25 | 1.46 MB | 0.94 MB |
| `out/animations/index.json` | | 30 KB | |

From 133.8 MB of FBX to 2.8 MB of glTF (MB of 2^20 bytes, as in the other reports): a 48× reduction, with every body rotation sampled at 30 fps. No mesh, no skin.

## The approach

### What the FBX files hold

Blender's FBX importer (same options as `convert.py`: no automatic bone orientation, leaf bones kept) reads a Rocketbox clip as an armature object named `Bip01` with 121 bones (the avatar's 80 plus the `…Nub` end bones), plus the `Bip01 Footsteps`, `ExposeTransformHelper` and `MotionExtractionHelper` empties. The Biped's centre of mass lives on the armature object, not on a bone: `Bip01` is keyed in location and heading, under a 0.01 scale and a -90° turn. `Bip01 Pelvis` sits at its origin. The clips run at 30 fps and their first and last frames match, except for the travel, so the loops close.

### Transfer onto the avatar's own rig

The converted avatars bake that object transform into the rest pose: `Bip01` is an identity node in metres and `Bip01 Pelvis` carries the -90° turn and the hip height. A clip has to come out in the same frame, or every rotation and the hip position are off. Three ways were possible:

1. play the FBX with three's FBXLoader and convert at runtime: centimetres, a rotated armature, root motion on a non-bone node, and a 1 to 7 MB file per clip;
2. apply the transform to the animated armature in Blender: Blender keeps pose keys relative to the rest pose, so the hip translation keys would stay in centimetres and the heading on the object, and would need fixing by hand;
3. **transfer the clip onto the avatar's own rig and export only the action.** This is the one chosen.

`pipeline/convert-anim.py` imports the reference avatar's FBX (`Female_Adult_01` for the `f_` clips, `Male_Adult_01` for the `m_` clips) and cleans its rig exactly as `convert.py` does: meshes removed, the armature's import transform applied, so `Bip01` is the identity in metres. It imports the animation FBX next to it. Every bone of the reference rig gets a world-space Copy Rotation constraint to the bone of the same name, and `Bip01 Pelvis` also gets a world-space Copy Location constraint. Then `nla.bake` keys every frame (visual keying) and the glTF exporter writes the rig with its action, sampled, with nothing optimised away.

Why it works. World to world, each bone ends up with the same world orientation as on the animation rig. So its local rotation (relative to its parent, which is what a glTF node and a three.js track hold) is the animation's, whatever the rest poses of the two rigs. The pelvis position comes out in metres in the avatar's frame, and the heading of the `Bip01` object folds into the pelvis rotation. The bone names, local frames and exporter are the ones the avatars went through, so the tracks bind by name with nothing to convert: `Bip01_Pelvis.position`, `Bip01_L_Thigh.quaternion`, and so on.

The animation rigs are the reference avatars' skeletons. Standing (`idle`), the clip's pelvis is at 0.9194 m (female) and 0.8952 m (male); walking, it starts at 0.9167 m and 0.8979 m. The reference rigs have 0.9233 m and 0.8952 m at rest.

### Packing (`pipeline/build-anims.mjs`)

The build rebuilds each skeleton's GLB from scratch: the reference rig's node tree (names and rest transforms), then each clip as one animation:

- **rotation tracks for every body bone** (52), one key per frame at 30 fps;
- **one translation track, on `Bip01 Pelvis`.** It is the travel. Every other bone keeps the avatar's own length, and there is no `Bip01` track, so nothing lifts the avatar off the ground;
- **no scale tracks**;
- **looping clips closed**: the seam between the last frame and the first is spread over the last 4 frames (see Loop seams below);
- **face bones only when they move**, more than 0.5° from their first key: 0 to 8 per clip (eyes, jaw, eyelids in the yawn, the talk and the seated idles), 97 in all for the female set;
- **compression:** `EXT_meshopt_compression` with its filters. Rotations are 16-bit quaternions (error well under 0.01°), the pelvis translation uses a 12-bit exponential filter (under 0.4 mm on a 1.5 m walk), and key times stay float. This is safe for rotations: the strips below are rendered from the compressed files.

Each animation's `extras` (which GLTFLoader copies to `clip.userData`) hold `category`, `loop`, `rootMotion` and `speed`, plus the upstream `source` and, since 0.2.0, the pelvis at the first and last frame (`start`, `end`: position and heading; `end` only for a clip that travels). The scene's extras hold `rocketbox: { skeleton, rig, restPelvisHeight, legLength, fps }`. `index.json` repeats it all per clip and skeleton, with the duration, the size each clip adds to its file, the track counts and the pelvis path, and names the copyright and licence (`copyright`, `license`) at the top.

`rootMotion` comes from the upstream variant:

- `none` (static): in place;
- `xy`: the hips travel along the ground (walks);
- `xyz`: they move in height too (sit down, stand up, turns).

`speed` is the ground speed of `xy` clips, from the first to the last frame.

## Clips

f / m: the female and the male clip. Size is what the clip adds to its GLB (meshopt-compressed, before gzip).

| Clip | Category | Loop | Root motion f / m | Duration f / m | Speed f / m | Size f / m | Source |
| --- | --- | :-: | --- | --: | --: | --: | --- |
| `idle` | idle | yes | none | 15.5 / 11.7 s |  | 55 / 47 KB | `idle_neutral_01` |
| `idle_breathe` | idle | yes | none | 2.7 / 2.7 s |  | 18 / 20 KB | `idle_breathe_01` |
| `idle_look_around` | idle | yes | none | 4.5 / 4.6 s |  | 30 / 30 KB | `idle_look_around_01` |
| `yawn` | idle | no | none | 6.5 / 9.2 s |  | 38 / 39 KB | `idle_yawn_01` |
| `walk` | walk | yes | xy | 1.2 / 1.2 s | 1.21 / 1.01 m/s | 17 / 16 KB | `walk_neutral_01` |
| `stroll` | walk | yes | xy | 1.4 / 1.6 s | 0.93 / 0.69 m/s | 17 / 18 KB | `walk_stroll_01` |
| `walk_start` | walk | no | xy | 0.9 / 1.0 s | 0.82 / 0.63 m/s | 17 / 16 KB | `walk_start` |
| `walk_stop` | walk | no | xy | 1.8 / 2.0 s | 0.38 / 0.70 m/s | 20 / 18 KB | `walk_stop` |
| `turn_left_90` | walk | no | xyz | 2.3 / 2.3 s |  | 19 / 23 KB | `turn_left_90` |
| `turn_right_90` | walk | no | xyz | 2.3 / 2.2 s |  | 19 / 19 KB | `turn_right_90` |
| `sit_down_chair` | sit | no | xyz | 4.9 / 2.9 s |  | 37 / 24 KB | `sit_down_chair_01` |
| `sit_chair_idle` | sit | yes | none | 33.2 / 36.1 s |  | 110 / 105 KB | `sit_chair_idle_neutral_01` |
| `stand_up_chair` | sit | no | xyz | 3.3 / 2.5 s |  | 28 / 23 KB | `sit_stand_up_chair_01` |
| `sit_down_table` | sit | no | xyz | 5.0 / 4.2 s |  | 38 / 33 KB | `sit_down_table_left` |
| `sit_table_idle` | sit | yes | none | 26.2 / 45.7 s |  | 81 / 126 KB | `sit_table_idle_neutral_01` |
| `stand_up_table` | sit | no | xyz | 5.1 / 3.4 s |  | 33 / 29 KB | `sit_stand_up_table_left` |
| `talk` | gesture | yes | none | 27.3 / 35.6 s |  | 132 / 165 KB | `gestic_talk_neutral_01` |
| `listen` | gesture | yes | none | 21.4 / 32.5 s |  | 78 / 130 KB | `gestic_listen_neutral_01` |
| `wave` | gesture | no | none | 5.5 / 2.8 s |  | 33 / 26 KB | `wave_01` |
| `phone_talk` | action | yes | xyz / none | 41.2 / 31.9 s |  | 160 / 125 KB | `cell_phone_talk_01` |
| `phone_text` | action | yes | none | 20.5 / 34.5 s |  | 70 / 120 KB | `cell_phone_textmessage` |
| `drink` | action | yes | none | 11.9 / 35.0 s |  | 50 / 120 KB | `drink_drinking` |
| `newspaper` | action | yes | none | 34.6 / 31.4 s |  | 94 / 105 KB | `newspaper_hand_idle` |
| `knock_door` | action | no | none | 3.2 / 8.0 s |  | 25 / 50 KB | `knock_door` |
| `work_table` | action | yes | none | 28.3 / 11.3 s |  | 123 / 63 KB | `work_table` |

**Loop seams.** Rocketbox's loops do not close exactly: on some bone, the last frame is a little away from the first, and a loop would jump there once per cycle. The build measures the seam of each looping clip (the largest over the kept rotation tracks) and spreads the correction over the last 4 frames: each of them turns by a growing share (¼, ½, ¾, all) of the rotation from the last key to the first, so the last key is the first again and the motion before it is the clip's own. Pelvis position closes the same way (its height only for `walk` and `stroll`, whose travel is the point); it was already within 0.01 mm. Both numbers are in `index.json` (`loopSeamDeg`, `loopSeamMm`), and the build fails if a packed loop is still more than 0.05° off.

| Seam (largest bone) | Female, source | Male, source | Packed |
| --- | --: | --: | --: |
| `walk` | 1.38° (pelvis) | 0.87° (R UpperArm) | 0.00° |
| `idle_look_around` | 0.06° | 0.97° (LEye) | 0.00° |
| `sit_chair_idle` | 0.06° | 0.62° (L UpperArm) | 0.00° |
| `phone_text` | 0.00° | 0.22° | 0.00° |
| the other 10 loops | under 0.10° | under 0.06° | 0.00° |

The names, categories and loop flags are in `pipeline/clips.json`.

## Checked on several bodies

Six bodies, every clip, in three.js through `AvatarAnimator` and the new `ClipSet` (headless Chromium on the GPU):

| Body | Bones | Skeleton | Clip set | Pelvis scale |
| --- | --: | --- | --- | --: |
| `Female_Adult_01` | 80 | female (reference) | female | 1 |
| `Male_Adult_01` | 80 | male (reference) | male | 1 |
| `Female_Child_01` | 80 | its own | female (by gender) | 0.82 |
| `Male_Child_01` | 80 | its own | male (by gender) | 0.79 |
| `Female_Adult_16` | 53, no face bones | female | female | 1 |
| `Police_Female_01` | 64 | **male** | male | 1 |

What was measured or looked at:

- **Limb twists.** A contact sheet of all 25 clips at mid-clip on a woman, a man and a child, plus front and profile views of walk, sit and wave on all six bodies. No twisted forearm, wrist, thigh or calf; fingers follow. The 53-bone and 64-bone rigs play every clip: the tracks for bones they lack are dropped, and the bones they have move as on the full rig.
- **Feet sinking or floating.** The lowest toe joint over each whole clip, every clip, every body: within ±13 mm everywhere after the fix below. Standing clips sit at +1 to +7 mm, walks dip to -5 mm at heel strike.
- **Feet sliding.** Walk and stroll with root motion on: a planted toe drifts at most 6 to 18 mm over a whole stance. It is the same on the reference adult and the scaled children, so it comes from the source. Played in place, move the avatar at the clip's `speed` (scaled to the body) and the feet stay planted.
- **Female and male sets.** Same 25 names, same tracks, but separate takes: durations differ (`drink` is 11.9 s for her and 35 s for him, `sit_down_chair` 4.9 s and 2.9 s), and the female `phone_talk` comes from the `xyz` folder (it returns to its start, so it still loops). Crossing the sets works: the male set on women and the female set on men play without twists, with feet within 3 cm once scaled.

![sit_chair_idle on five bodies](phase3/sit-chair-idle-bodies.jpg)

`sit_chair_idle` at 2 s on `Female_Adult_01`, `Male_Adult_01`, `Male_Child_01`, `Female_Adult_16` and `Police_Female_01` (no chair: the clips have none).

![walk on five bodies](phase3/walk-bodies.jpg)

### Fixed: children floated

The pelvis track is in absolute metres for the clip's rig. On a child (pelvis 0.71 to 0.76 m instead of 0.92) it lifted the body: the feet floated 16 to 19 cm above the ground in every clip. The fix is in the library, not the files: `ClipSet.clipFor(name, avatar)` scales the pelvis translation (and `speed`) by the avatar's hip height over the rig's. Hip height is the pelvis above the toe, read from the skin's bind pose, so it holds while the avatar plays.

Leg length (pelvis to ankle) was tried first. It left the female children 1.7 to 2 cm high, because their legs are long for their hip height. Hip height brings them to +1.4 mm. One catch made the bind pose harder to read than expected: the build's quantization folds the mesh's dequantization transform into every inverse bind matrix, so `boneInverses[i]` inverted is not the bone's rest pose (the pelvis came out at 0.09 m). Combining two bones' inverse bind matrices cancels the shared part, which is what `restMeasures` does.

### Fixed: a few women have the male skeleton

`Police_Female_01`, `Fire_Female_01`, `Fire_Female_02` and `Fire_Female_03` (pelvis 0.895 m, upper arm 43.9° below horizontal, like the men) are built on the male skeleton. With the female set, Police_Female_01's feet went 2.7 cm into the floor when seated. `clipSkeletonFor(avatar)` picks the set by leg length: it returns `female` or `male` when the avatar is within 0.5 % of a reference rig, else null (the children). The demo uses it first and falls back to gender.

### Known problems

- **Seated female clips sink the toes about 1 cm** (`sit_chair_idle` -10 mm, `sit_down_table` -13 mm at the lowest), on the reference body too: it is in the source.
- **Sitting needs a seat in your scene.** In place (`inPlace: true`), the `xyz` sit-downs lower the hips straight down, 0.45 m in front of where the clip puts the seat. With root motion on, the hips travel 0.45 m back (-Z) onto the seat. Place the avatar 0.45 m in front of the seat, play the clip once with `inPlace: false`, then move the object by the pelvis's end offset (`index.json`: `pelvis.end`) and switch to `sit_chair_idle`.
- **Turns end turned.** `turn_left_90` and `turn_right_90` put the 90° heading in the pelvis rotation. Played once, the avatar ends facing the side. The next clip starts facing +Z again, so rotate the object by 90° when you switch.
- **`walk_start` and `walk_stop` change speed** over the clip; their `speed` is the average. Moving at a constant speed slides the feet a little at the ends.
- **No child clips upstream.** Children play the adult set of their gender, scaled. The motion is an adult's, on a child's proportions.
- **Crossfades** between clips with root motion blend the pelvis height too, so a crossfade from `sit_chair_idle` straight to `walk` lifts the body over 0.3 s. Use `stand_up_chair` between them.
- **Face clips.** Only the moving face bones are kept, so a talk clip moves the jaw and eyes through bones. It does not drive the face shapes (visemes); the demo's Talk button still does.

## Using the clips

The library adds `src/lib/clips.ts` (exported from the index):

- `loadClipSet(url)` and `clipSetFromGltf(gltf)` give a `ClipSet` with `names`, `get(name)`, `info(name)`, `clipFor(name, avatar)` and `scaleFor(avatar)`;
- `clipSetUrl(skeleton, baseUrl?)` gives the file URL;
- `clipSkeletonFor(avatar)` returns `'female'`, `'male'` or `null`;
- `clipInfo(clip)` reads the stored info, `restMeasures(avatar)` the body measures, and `scaleRootMotion(clip, scale)` scales the pelvis track by hand.

`AvatarAnimator` was reworked for the clip sets: it binds a clip once per avatar and shares the keyframe arrays, takes the in-place up axis from the rest pose, and crossfades from the current weights, stopping the actions that faded out. `clipFor` caches each fitted clip, so that per-clip binding cache holds across calls.

```ts
import { type Camera, type Scene, Timer, Vector3, type WebGLRenderer } from 'three';
import { AvatarAnimator, clipInfo, clipSetUrl, clipSkeletonFor, loadAvatar, loadClipSet } from 'rocketbox-threejs';

export async function walkAcross(scene: Scene, renderer: WebGLRenderer, camera: Camera): Promise<void> {
  const avatar = await loadAvatar({ id: 'Male_Child_01', lod: 'mid', baseUrl: '/avatars/' });
  scene.add(avatar.scene);

  // The clips made on this avatar's skeleton; children match neither, so
  // fall back to the set of their gender.
  const clips = await loadClipSet(clipSetUrl(clipSkeletonFor(avatar) ?? 'male', '/animations/'));
  const animator = new AvatarAnimator(avatar, { fade: 0.3 });

  // clipFor scales the pelvis track to this body (79 % for this boy).
  const idle = clips.clipFor('idle', avatar);
  const walk = clips.clipFor('walk', avatar);
  if (!idle || !walk) throw new Error('clip set without idle or walk');
  const speed = clipInfo(walk)?.speed ?? 1; // m/s, already scaled

  // Walk in place and move the avatar at the clip's own speed: no foot sliding.
  animator.play(walk, { inPlace: true });
  const direction = new Vector3(0, 0, 1); // the avatars face +Z
  const timer = new Timer();
  timer.connect(document);
  renderer.setAnimationLoop((time) => {
    timer.update(time);
    const delta = timer.getDelta();
    if (avatar.scene.position.z < 3) avatar.scene.position.addScaledVector(direction, speed * delta);
    else if (animator.current?.getClip().name !== 'idle') animator.play(idle, { fade: 0.5 });
    animator.update(delta);
    renderer.render(scene, camera);
  });
}
```

This sample is type-checked against `src/` (with the import pointed at `src/lib/index.ts`). `Timer` is part of `three` since r179; for older versions see [`update`](api.md#updatedelta). The clip files need the meshopt decoder: `loadClipSet` makes a GLTFLoader with it, or pass your own as `{ loader }`.

## Demo

The viewer has an **Animation** card:

- category chips (idle, walk, sit, gesture, action) and the clips of the chosen category; every avatar starts on `idle`;
- toggles for Loop (set from the clip's own flag on each pick), In place (default on: walks stay at the centre) and Pause, and a crossfade of none, 0.3 s or 0.8 s;
- a line saying which set plays and why ("Male clips, made on this skeleton." or "No child clips: the male set, hips scaled to 79 %."), plus the walking speed.

Picks count as GoatCounter events: `anim:<clip>`, `anim-fade:<s>`, `anim-loop`, `anim-in-place`, `anim-pause`. The URL takes `anim=<clip>` and, for screenshots, `animTime=<s>` (frozen), `inplace=0` and the new `view=side`. The demo build copies `out/animations/*.glb` and `index.json` (not `raw/`). The GPU memory check (`demo/leak-test.mjs`) still passes with an animator per avatar.

| Strip | |
| --- | --- |
| ![](phase3/sit-down-chair-male.jpg) | `sit_down_chair`, `Male_Adult_01`, in place, 0 to 2.9 s |
| ![](phase3/wave-child.jpg) | `wave`, `Female_Child_01` (female set, scaled) |
| ![](phase3/phone-talk-male.jpg) | `phone_talk`, `Male_Adult_02` |

## Files

| File | What |
| --- | --- |
| `pipeline/clips.json` | the shortlist: upstream id, clip name, category, loop |
| `pipeline/download-anims.mjs` | downloads the 50 FBX files, resumable, sizes and git blob sha1 checked against `animations.json`; `--check` verifies the cache |
| `pipeline/convert-anim.py` | Blender: one FBX clip onto the reference rig, baked, exported |
| `pipeline/build-anims.mjs` | converts (4 Blender processes at most, skips outputs newer than the clip, the rig and the script whose report names the asked-for source; `--force`, `--only <clip>`) and packs; `--pack-only` packs the raw exports without Blender, refusing one whose report names another source |
| `pipeline/loop-seam.mjs` | measures and closes the loop seams (tests: `node --test 'pipeline/*.test.mjs'`) |
| `src/lib/clips.ts` | `ClipSet`, `loadClipSet`, `clipSkeletonFor`, `restMeasures`, `scaleRootMotion` |
| `src/test/clips.test.ts` | unit tests, including a quantized skin, and `clipFor` with `AvatarAnimator` on a child-sized rig |
| `demo/anim-screenshots.mjs` | the frame strips in `docs/phase3/` |
