# Face shapes (blendshapes)

Every Rocketbox avatar's facial FBX carries 175 shape keys (plus the Basis), with the same names on every avatar. The pipeline exports them as glTF morph targets; three.js reads their names into `morphTargetDictionary`, and the loader's `avatar.setMorph(name, weight)` sets them by name.

![Male_Adult_01 with a smile and raised brows](https://raw.githubusercontent.com/ch-bas/rocketbox-threejs/main/docs/phase1/Male_Adult_01.mid-face.jpg)

## The five sets

| Set | Prefix | Count | First to last | What for |
| --- | --- | --: | --- | --- |
| ARKit | `AK_` | 52 | `AK_01_BrowDownLeft` to `AK_52_TongueOut` | face tracking (ARKit, MediaPipe and others use these names) |
| Visemes | `AA_VI_` | 15 | `AA_VI_00_Sil` to `AA_VI_14_U` | lip sync (the Oculus/OVR viseme set) |
| FACS | `AU_` | 48 | `AU_01_InnerBrowRaiser` to `AU_64_EyesDown` | FACS action units, some with `L`/`R` variants |
| SRanipal | `SR_` | 42 | `SR_01_Cheek_Puff_Left` to `SR_42_Tongue_LongStep1` | the Vive facial tracker |
| Headbox extras | `HB_` | 17 | `HB_01_L_Jaw` to `HB_14_NosetrilInflated` | jaw, tongue and nostril extras |

The 175th shape is `_Neutral`, a no-op. (`Nosetril` is the upstream spelling.)

The names carry a number after the prefix (`AK_25_JawOpen`); use the full name with `setMorph`. `[...avatar.morphs.keys()]` lists what a file has.

## Which files carry which

| File | Sets | Shapes |
| --- | --- | --: |
| `<Name>.mid.glb`, `.low.glb`, `.high.glb` | ARKit + visemes | 67 |
| `<Name>.full.glb` | all five, plus `_Neutral` | 175 |

The default keeps what web face tracking and lip sync use. `full` adds FACS, SRanipal and the Headbox extras for research and VR face trackers.

## Where the shapes live

Every avatar carries the same 175 shapes, including the three whose rigs lack face bones (Female_Adult_16, Police_Female_01, Police_Male_02). The shapes move only the head and the eyelashes, and on all but three avatars they never move the body: on Female_Adult_10 they move 34 body vertices by up to 5 mm, on Fire_Female_01 24 by up to 2.9 mm and on Fire_Female_03 16 by up to 1.3 mm (the collar under the chin). In three.js:

- the head and the hair/eyelash material are two primitives of one glTF mesh, so GLTFLoader makes two `SkinnedMesh` objects that both carry the full shape list (glTF gives all primitives of a mesh the same targets);
- the body is a separate mesh with no morph targets, which keeps the GPU morph data small (see [[How the conversion works]]). On Male_Adult_03 and Male_Adult_09 no shape moves the hair either, so the hair is in that mesh too.

On other avatars the split differs: Female_Adult_16's single material makes one mesh that carries the shapes, the bodies of Female_Adult_10, Fire_Female_01 and Fire_Female_03 keep them because they move them (the two Fire_Female avatars still have a `_static` mesh, holding other parts but not the body), and Police_Female_01's helmet primitive carries face shapes of its own. So one shape name can live on several meshes. `avatar.morphs` maps each name to every `{ mesh, index }` that has it, and `setMorph` sets them all.

```ts
avatar.setMorph('AK_09_EyeBlinkLeft', 1); // set on the head and on the hair/lash mesh
avatar.morphs.get('AK_09_EyeBlinkLeft'); // one { mesh, index } per mesh that has it
```

## Expressions

`FaceExpression` sets seven named expressions (`neutral`, `happy`, `sad`, `angry`, `surprised`, `afraid`, `disgusted`) and fades between them:

```ts
import { FaceExpression } from 'rocketbox-threejs';

const face = new FaceExpression(avatar);
face.set('happy'); // fades in over 0.3 s
face.set('sad', { fade: 0.8, weight: 0.6 }); // slower, and milder

// in the render loop
face.update(delta);
```

![The seven expressions on Female_Adult_01, Male_Adult_01 and Female_Child_01 at mid](https://raw.githubusercontent.com/ch-bas/rocketbox-threejs/main/docs/images/expressions.webp)

Each expression is a handful of ARKit shapes with tuned weights (`EXPRESSIONS.happy` and so on). The single shapes are subtle on these faces, a smile alone barely shows at a normal viewing size, so the expressions combine several: happy adds dimples, a little teeth, raised cheeks and squinted eyes to the smile; angry lowers the brows and presses the lips into a frown; disgusted wrinkles the nose and lifts one side of the upper lip more than the other. They were tuned by rendering a woman, a man and a child side by side at 256 px a face. The same weights read at `low`:

![The seven expressions at low, and on Police_Male_02](https://raw.githubusercontent.com/ch-bas/rocketbox-threejs/main/docs/images/expressions-low.webp)

They work on Female_Adult_16, Police_Female_01 and Police_Male_02 too, the three rigs without face bones: the shapes are all there. A burqa, a visor and a balaclava hide most of what they do.

Only the shapes an expression uses are written, so lip sync (below), blinks and your own `setMorph` calls on other shapes run on top. No expression uses the `EyeBlink` or `EyeLook` shapes, so blinking and eye gaze never fight an expression. Where both write the same shape (`surprised` and the visemes both open the jaw), the later write wins: `update` writes the expression's shapes only while a fade runs, so call it before your lip sync. `face.dispose()` sets the expression's shapes back to 0. The full reference is in [docs/api.md](https://github.com/ch-bas/rocketbox-threejs/blob/main/docs/api.md#face-expressions).

A table of your own works the same way. Shapes add up; `resetMorphs()` sets every shape back to 0.

```ts
face.set({ AK_44_MouthSmileLeft: 0.8, AK_45_MouthSmileRight: 0.8, AK_03_BrowInnerUp: 0.6 });
```

## Lip sync with visemes

The 15 visemes follow the Oculus/OVR set:

| Name | Sound |
| --- | --- |
| `AA_VI_00_Sil` | silence |
| `AA_VI_01_PP` | p, b, m |
| `AA_VI_02_FF` | f, v |
| `AA_VI_03_TH` | th |
| `AA_VI_04_DD` | t, d |
| `AA_VI_05_KK` | k, g |
| `AA_VI_06_CH` | ch, j, sh |
| `AA_VI_07_SS` | s, z |
| `AA_VI_08_nn` | n, l |
| `AA_VI_09_RR` | r |
| `AA_VI_10_aa` | a |
| `AA_VI_11_E` | e |
| `AA_VI_12_I` | i |
| `AA_VI_13_O` | o |
| `AA_VI_14_U` | u |

A lip-sync source (a TTS engine's viseme events, an audio analyser, a phoneme timeline) gives you a viseme and a time. Blend from one viseme to the next rather than switching, so the mouth does not snap:

```ts
const VISEMES = [...avatar.morphs.keys()].filter((name) => name.startsWith('AA_VI_'));

/** Blend from viseme `a` to viseme `b`; `t` runs from 0 to 1. */
function mouth(a: string, b: string, t: number, strength = 0.85): void {
  const ease = t * t * (3 - 2 * t);
  for (const name of VISEMES) {
    let weight = 0;
    if (name === a) weight += 1 - ease;
    if (name === b) weight += ease;
    avatar.setMorph(name, name === 'AA_VI_00_Sil' ? 0 : weight * strength);
  }
}
```

This is how the demo's "Talk" button animates the mouth (`demo/viewer.js`). Mapping your source's viseme ids or phonemes to these 15 names is up to you; sources that use other viseme sets need a table.

## ARKit face tracking (MediaPipe)

A complete, runnable version, with a webcam or a fake input, is in [examples/face-tracking](https://github.com/ch-bas/rocketbox-threejs/tree/main/examples/face-tracking).

The `AK_` names are the 52 ARKit blendshape names with a number and a capital first letter: ARKit's `jawOpen` is `AK_25_JawOpen`. Any tracker that reports ARKit names can drive the avatar through a lookup built from the file:

```ts
// 'jawOpen' -> 'AK_25_JawOpen', built from the shapes this file has
const fromArkit = new Map<string, string>();
for (const name of avatar.morphs.keys()) {
  const short = /^AK_\d+_(.+)$/.exec(name)?.[1];
  if (short) fromArkit.set(short.charAt(0).toLowerCase() + short.slice(1), name);
}
```

With MediaPipe's Face Landmarker (`@mediapipe/tasks-vision`, created with `outputFaceBlendshapes: true`):

```ts
const result = faceLandmarker.detectForVideo(video, performance.now());
for (const { categoryName, score } of result.faceBlendshapes[0]?.categories ?? []) {
  const morph = fromArkit.get(categoryName); // '_neutral' has no match and is skipped
  if (morph) avatar.setMorph(morph, score);
}
```

Notes:

- MediaPipe reports `_neutral` plus 51 of the 52 ARKit names; it has no `tongueOut`, so `AK_52_TongueOut` stays at 0.
- If the avatar mirrors you the wrong way round, swap `Left` and `Right` in the lookup.
- Raw tracker scores are noisy; smoothing them over a few frames before `setMorph` usually looks better.
- Face shapes do not turn the head. Head rotation from a tracker goes on the bones (`avatar.getBone('Bip01 Head')`, `'Bip01 Neck'`).

## Choosing sets at build time: `--morphs`

The pipeline keeps the ARKit and viseme sets in `high`, `mid` and `low` by default. `--morphs` picks other sets for those three levels; `full` always keeps everything.

```bash
node pipeline/build.mjs --morphs arkit,visemes        # the default
node pipeline/build.mjs --morphs arkit,visemes,facs   # add the FACS action units
node pipeline/build.mjs --morphs visemes              # lip sync only, smaller
node pipeline/build.mjs --morphs all                  # all 175 in every level
```

Set names: `arkit` (`AK_`), `visemes` (`AA_VI_`), `facs` (`AU_`), `sranipal` (`SR_`), `extras` (`HB_`), or `all`. An unknown name, or an empty list, stops the build with an error. `_Neutral` is only kept with `all`.

Fewer shapes mean a smaller file and less GPU morph data: going from 175 to 67 shapes took the geometry of a trial avatar's `mid` file from about 0.85 MB to 0.39 MB; over the whole library, the geometry is 46.7 MB at `mid` (67 shapes) against 102.9 MB at `full` (175). See [[Building from source]].
