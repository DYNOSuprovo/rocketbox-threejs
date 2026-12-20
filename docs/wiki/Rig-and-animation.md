# Rig and animation

## The Biped skeleton

Every Rocketbox avatar is rigged with a 3ds Max Biped, with the same bone names on every avatar. 112 of the 115 have the full rig of 80 bones:

| Part | Bones |
| --- | --: |
| Spine and head: `Bip01 Pelvis`, `Bip01 Spine`, `Spine1`, `Spine2`, `Neck`, `Head` | 6 |
| Face: `Bip01 REye`, `LEye`, `MJaw`, `MTongue`, `MUpperLip`, `RMouthCorner`, `REyeBlinkTop`, `RInnerEyebrow`, `MNose`, … | 28 |
| Each arm: `Clavicle`, `UpperArm`, `Forearm`, `Hand`, and 15 finger bones (`Bip01 L Finger0` to `Finger42`) | 2 × 19 |
| Each leg: `Thigh`, `Calf`, `Foot`, `Toe0` | 2 × 4 |
| **Total** | **80** |

Side bones are named `Bip01 L …` and `Bip01 R …`; the face bones use `L`, `R` and `M` (middle) run into the name (`Bip01 LEye`, `Bip01 MJaw`). Each vertex has at most 4 bone weights.

### Rigs without face bones

Three avatars have fewer bones:

| Avatar | Bones | Missing |
| --- | --: | --- |
| Female_Adult_16 | 53 | the face bones (no eye, jaw or nose bones) |
| Police_Female_01 | 64 | 16 mouth and cheek bones, `Bip01 MNose` among them; `Bip01 MJaw` and the eye and brow bones are there |
| Police_Male_02 | 64 | as Police_Female_01 |

All three still carry the usual face shapes, so `setMorph` works on them. Code that looks up face bones must allow for their absence: `avatar.getBone(name)` returns `undefined` for a bone the rig lacks, and `AvatarAnimator` drops the tracks of a clip that animate missing bones and plays the rest (the loader's tests cover this).

```ts
const jaw = avatar.getBone('Bip01 MJaw');
if (jaw) jaw.rotation.z += 0.1; // undefined on Female_Adult_16
```

### `Bip01` is a node, not a bone

The mesh name says 81 bones. The 81st, `Bip01` itself, became the armature object in Blender and is the root node of the converted file: a plain `Object3D` with an identity transform. The bones start at `Bip01 Pelvis`. As usual for a Biped, the thighs hang from `Bip01 Spine`, not from the pelvis.

```
Bip01                         (root node, identity)
├── Bip01 Pelvis              (first bone)
│   └── Bip01 Spine
│       ├── Bip01 Spine1 → Bip01 Spine2 → Bip01 Neck
│       │       ├── Bip01 Head → face bones
│       │       ├── Bip01 L Clavicle → arm → hand → fingers
│       │       └── Bip01 R Clavicle → …
│       ├── Bip01 L Thigh → Calf → Foot → Toe0
│       └── Bip01 R Thigh → …
├── <code>_hipoly_81_bones_opacity          (head + hair/lashes, with face shapes)
└── <code>_hipoly_81_bones_opacity_static   (body, no face shapes)
```

Because of this, `avatar.getBone('Bip01')` returns `undefined`; use `avatar.scene.getObjectByName('Bip01')` for the root node. `AvatarAnimator` handles both layouts on its own.

### Spaces become underscores

GLTFLoader sanitises node names: `Bip01 L Thigh` becomes `Bip01_L_Thigh`, and the original is kept in `userData.name`. FBXLoader and other tools may keep the space or add a prefix (`Armature|Bip01 Pelvis`, `mixamorig:Hips`).

The loader matches names through `boneKey`, which drops a prefix up to the last `|` or `:`, lowercases, and treats runs of spaces, underscores and dashes alike:

```ts
import { boneKey } from 'rocketbox-threejs';

boneKey('Bip01_L_Thigh'); // 'bip01 l thigh'
boneKey('Armature|Bip01 L Thigh'); // 'bip01 l thigh'

avatar.getBone('Bip01 Head'); // finds the node GLTFLoader named Bip01_Head
```

If you write animation tracks or look bones up by hand with `getObjectByName`, use the underscore names.

### Axes and units

The bones keep the Biped's own axes: the conversion does not reorient them. That is deliberate, so the skeleton matches the Rocketbox animation FBX files bone for bone. The model as a whole is in metres, with the feet on y = 0, the avatar facing +Z, and an identity root.

## The rest pose

The rest (bind) pose is the Biped A-pose. The upper arms hang 40.9 to 43.9 degrees below horizontal across the 115 avatars (`upperArmBelowHorizontalDeg` in `out/raw/<Name>.json`). Bone lengths also differ from body to body.

So clips should be applied as local bone rotations, as the Rocketbox clips are, and not by forcing every avatar into one common rest pose. That is what `AvatarAnimator` does by default (see `rootPositionOnly` below).

## AvatarAnimator

`AvatarAnimator` wraps an `AnimationMixer` for one avatar and plays clips with crossfades.

```ts
import { AvatarAnimator } from 'rocketbox-threejs';

const animator = new AvatarAnimator(avatar, {
  fade: 0.3, // default crossfade, seconds
  inPlace: false, // default for play()
  rootPositionOnly: true, // position tracks only on the root nodes
  rootBone: 'Bip01', // the node that carries the walk
});

animator.play(clip, { fade: 0.5, loop: true, inPlace: true, timeScale: 1, restart: false });
// each frame:
animator.update(delta);
```

What it does to a clip (`animator.bind(clip)`, cached per clip and per `inPlace` value; the source clip is not changed):

1. **Retargets by name.** Each track's node name is matched to the avatar's bones with `boneKey`, so `Bip01 L Thigh.quaternion` (3ds Max, FBXLoader) plays on the `Bip01_L_Thigh` node. Tracks for bones the avatar lacks are dropped, so one clip plays on the 80-bone rig and on the 53- and 64-bone ones. A track for a non-bone node is kept when a node of that name exists (a face-shape track on a mesh, for example).
2. **Keeps this avatar's proportions.** With `rootPositionOnly` (the default), position tracks stay only on the root nodes: the `rootBone` node (`Bip01`) and the skeleton's top bone (`Bip01 Pelvis` in the converted files). Every other bone keeps its own length. Set it to `false` to apply every position track.
3. **Holds the walk in place** with `inPlace`: the root's horizontal travel is held at the first frame while its vertical bob is kept. "Up" is worked out in the root's parent space, so a rig that is Z-up inside (as in 3ds Max) still works.

Playing the clip that is already playing does nothing unless you pass `restart: true`. `loop: false` plays once and holds the last frame. `stop(fade?)` fades out; `dispose()` stops everything and uncaches the mixer's bindings.

What retargeting by name does **not** do: it does not convert between different skeletons (a Mixamo clip has other bones and other rest axes), and it does not convert units. It is meant for clips made on the Rocketbox Biped.

## In-place locomotion

For walking around a scene you usually want the clip to animate the legs while your code moves the avatar:

```ts
animator.play(walkClip, { inPlace: true });

const timer = new Timer(); // from 'three' since r179; older: see Getting started, step 5
renderer.setAnimationLoop((time) => {
  timer.update(time);
  const delta = timer.getDelta();
  avatar.scene.position.addScaledVector(direction, speed * delta); // your path
  animator.update(delta);
  renderer.render(scene, camera);
});
```

To stop the feet sliding, move the avatar at the speed the clip was made for. The converted walk clips carry it: `clipInfo(clip)?.speed`, in m/s, already scaled to the body when the clip comes from `clipFor` (see below). For a clip from elsewhere, measure the root's travel between the first and last keyframe, divided by the clip's duration.

## The upstream animations

The Rocketbox repository has 471 FBX clips, authored per rig (`f_` for the female skeleton, `m_` for the male one), in three variants. Each clip exists in exactly one variant:

| Variant | Clips | Root motion | Main contents |
| --- | --: | --- | --- |
| `static` | 326 | extracted on all axes: the clip plays in place | idle 74, sit 70, interaction 58, listen 42, talk 36, gesture 31, dance 9, crouch 6 |
| `xy` | 71 | horizontal motion kept, vertical extracted | locomotion 68, crouch 2, gesture 1 |
| `xyz` | 74 | full motion kept, height too | locomotion 30, sit 24, talk 14, interaction 3, idle 2, dance 1 |

The categories are guessed from file names. Walking and running exist only in `xy`; sitting down, standing up and turns only in `xyz`. There is no lying-down or sleeping clip.

How the variants fit three.js:

- **`static`** for idles, gestures, conversations, props and sitting loops: they loop without drifting, and your code places the avatar.
- **`xy`** for walks and runs: play with `inPlace: true`, move the avatar in code at the clip's own speed.
- **`xyz`** for sit-down, stand-up and turns: either let the root move and commit its final offset to the object when the clip ends (then switch to the matching `static` loop), or hold only the horizontal part so the hips lower onto the seat.

[docs/catalog.md](https://github.com/ch-bas/rocketbox-threejs/blob/main/docs/catalog.md#shortlist-for-a-house-or-walkthrough-app) has a shortlist of 25 clips for a house or walkthrough app. Those 25 are converted (see below).

## The converted clips

25 clips of the shortlist are converted for both skeletons, one file per skeleton (sizes in MB of 2^20 bytes):

| File | Clips | Size | gzip |
| --- | --: | --: | --: |
| `rocketbox-anims-female.glb` | 25 | 1.32 MB | 0.81 MB |
| `rocketbox-anims-male.glb` | 25 | 1.46 MB | 0.94 MB |
| `index.json` | | 30 KB | |

| Category | Clips |
| --- | --- |
| idle | `idle`, `idle_breathe`, `idle_look_around`, `yawn` |
| walk | `walk`, `stroll`, `walk_start`, `walk_stop`, `turn_left_90`, `turn_right_90` |
| sit | `sit_down_chair`, `sit_chair_idle`, `stand_up_chair`, `sit_down_table`, `sit_table_idle`, `stand_up_table` |
| gesture | `talk`, `listen`, `wave` |
| action | `phone_talk`, `phone_text`, `drink`, `newspaper`, `knock_door`, `work_table` |

Each clip was transferred in Blender onto the rig of a reference avatar (`Female_Adult_01` for the female set, `Male_Adult_01` for the male set) and exported as plain glTF animation: a rotation track per body bone at 30 fps, one translation track on `Bip01 Pelvis`, no scale tracks, and face bones only when they move. So the tracks bind by bone name, with nothing to convert, and every other bone keeps the avatar's own length. The files hold no mesh and no skin, and they need the meshopt decoder. In the release they are in `rocketbox-threejs-animations.zip`. The full report, with every clip's duration, speed and size, and the known problems: [docs/phase3.md](https://github.com/ch-bas/rocketbox-threejs/blob/main/docs/phase3.md).

Each clip's `userData` (from the glTF extras) holds `category`, `loop`, `rootMotion` (`'none'`, `'xy'` or `'xyz'`, from the upstream variant), `speed` (m/s, walks only), `source` (the upstream clip), and since 0.2.0 where the pelvis is at the first and the last frame: `start` and `end`, each `{ position: [x, y, z], yaw }` in the clip's own space (`end` only for a clip that travels). `clipInfo(clip)` reads them with types.

### Playing them: `ClipSet` and `clipFor`

```ts
import { AvatarAnimator, clipInfo, clipSetUrl, clipSkeletonFor, loadClipSet } from 'rocketbox-threejs';

// the set made on this avatar's skeleton; children match neither: choose by gender
const clips = await loadClipSet(clipSetUrl(clipSkeletonFor(avatar) ?? (isMale ? 'male' : 'female'), '/animations/'));

clips.names; // ['idle', 'idle_breathe', …, 'work_table']
clips.info('sit_down_chair'); // { category: 'sit', loop: false, rootMotion: 'xyz', … }

const animator = new AvatarAnimator(avatar, { fade: 0.3 });
const walk = clips.clipFor('walk', avatar); // fitted to this body; undefined for an unknown name
if (walk) {
  animator.play(walk, { inPlace: true });
  const speed = clipInfo(walk)?.speed ?? 0; // m/s for this body: move the avatar at this speed
}
```

- `loadClipSet(url, { loader? })` loads a file; `clipSetFromGltf(gltf)` does the same for a file you loaded yourself.
- `clips.get(name)` is the clip as stored; `clips.clipFor(name, avatar)` is the clip fitted to the avatar. Use `clipFor` for anything you play.
- `clipFor` caches each fitted clip, so `AvatarAnimator`'s own per-clip cache still works when you call it again.

### The pelvis track is scaled per body

The pelvis translation track is in absolute metres for the rig the clip was made on. Played as stored on a smaller body, it lifts the hips to an adult's height: on the children (pelvis at 0.71 to 0.76 m instead of 0.92 m) the feet floated 16 to 19 cm above the ground.

So `clipFor` scales the pelvis translation, and the clip's `speed`, by the avatar's hip height over the rig's hip height (`clips.scaleFor(avatar)`). Hip height is the height of `Bip01 Pelvis` above `Bip01 L Toe0` in the bind pose. For example, `Male_Child_01` plays the male set at 79 %. A body within 0.5 % of the rig plays the clip as stored. Rotations are never changed. `scaleRootMotion(clip, scale)` does the same scaling by hand.

Leg length (pelvis to ankle) was tried first, but it left the girls 1.7 to 2 cm above the ground, because their legs are long for their hip height.

### Sit at a chair

A sit-down clip carries the hips onto a seat that is not where the avatar stands: `sit_down_chair` sits 0.45 m back, and `sit_down_table` steps 0.65 m forward while it turns the avatar a quarter to its right. Guess the start and the avatar sits in the air beside the chair. Each clip knows where it leaves the pelvis (`clipInfo(clip).end`, measured by the build on the clip files' own rigs and scaled to the body by `clipFor`), and two functions use it:

- `startForEnd(clip, seat)`: where to stand the avatar, and facing which way, so that playing `clip` to its end puts the pelvis on `seat.position`, facing `seat.yaw`.
- `placementAfter(done, placement, next)`: where the avatar must stand for `next` once `done` has finished, so the pelvis carries on from where `done` left it. Switch between frames, after `animator.update`, and with `fade: 0`, because the object moves at that moment.

```ts
import { Vector3 } from 'three';
import { AvatarAnimator, type AvatarPlacement, placementAfter, startForEnd } from 'rocketbox-threejs';

// `clips` is the avatar's clip set, `chair` your chair; `renderer`, `scene`, `camera` and `timer` are your own
const clip = (name: string) => clips.clipFor(name, avatar)!; // fitted to this body
const animator = new AvatarAnimator(avatar);
const seat = { position: new Vector3(2, 0.6, -1), yaw: chair.rotation.y }; // the hips' spot, the chair's facing
const place = (at: AvatarPlacement) => {
  avatar.scene.position.copy(at.position);
  avatar.scene.rotation.y = at.yaw;
};

// 1. Stand where sitting down ends on the seat, on the floor, and sit down.
let at = startForEnd(clip('sit_down_chair'), seat);
at.position.y = 0; // the floor: the clip lowers the hips by its own amount
place(at);
animator.play(clip('sit_down_chair')); // plays once and holds its last frame

// 2. Switch clips between frames, from where the last one left the avatar.
let playing = 'sit_down_chair';
let pending: string | null = null;
const switchTo = (next: string) => {
  at = placementAfter(clip(playing), at, clip(next));
  place(at);
  animator.play(clip(next), { fade: 0 });
  playing = next;
};
animator.mixer.addEventListener('finished', () => {
  // only note it: the switch happens after the update (see below)
  if (playing === 'sit_down_chair') pending = 'sit_chair_idle'; // sit there, looping
  else if (playing === 'stand_up_chair') pending = 'idle';
});

renderer.setAnimationLoop(() => {
  animator.update(timer.getDelta()); // `timer` as in your loop
  if (pending) {
    switchTo(pending);
    pending = null;
    animator.update(0); // pose the new clip before this frame is drawn
  }
  renderer.render(scene, camera);
});

// 3. Later, to stand up again:
pending = 'stand_up_chair';
```

Do not switch inside the `finished` listener itself. The mixer sends it from within `update`, after it has stopped the finished clip, and a clip played there is first posed by the next `update`. So the frame in between is drawn in the bind pose, at the new spot, with the hips about 0.3 m up. Switching after `update`, then `update(0)`, poses the new clip in the same frame.

On the real clips and avatars (a woman, a man, a woman on the male skeleton, a boy and a girl), the pelvis ends within 0.3 mm of the seat and the switch to the seated idle moves it by 0.2 mm. A table works the same with `sit_down_table`, `sit_table_idle` and `stand_up_table`; the turns and `walk_start` and `walk_stop` chain the same way. Played `inPlace`, a clip keeps its horizontal travel to itself, and neither function applies. Clip files from releases before 0.2.0 do not carry the poses: both functions then throw and say so. The travel of each clip is in the [API reference](https://github.com/ch-bas/rocketbox-threejs/blob/main/docs/api.md#sitting-on-a-chair).

### Four women use the male skeleton

`Police_Female_01`, `Fire_Female_01`, `Fire_Female_02` and `Fire_Female_03` are built on the male skeleton (pelvis at 0.895 m, the arms of the male rest pose). With the female set, `Police_Female_01`'s feet went 2.7 cm into the floor when seated. So do not choose the set by gender alone: `clipSkeletonFor(avatar)` compares the avatar's leg length with the two reference rigs and returns `'female'` or `'male'` when it is within 0.5 % of one of them, else `null` (the children). Use it first and fall back to the gender, as the demo does.

### Objects in the hand

Five clips mime holding something: `phone_talk` and `phone_text` a phone, `drink` a cup, `newspaper` a folded paper (in the left hand) and `work_table` a pen. The rig has no prop bone, and the hand bone's axes are the Biped's (x along the fingers, y out of the palm, z towards the right thumb), so `attachToHand` puts the object on a palm frame measured once on the two reference rigs, scaled to the hand's length:

```ts
import { attachToHand, clipProps } from 'rocketbox-threejs';

const [held] = clipProps('phone_talk'); // { hand: 'right', grip: 'phone' }
// phone: a 7 × 14 cm box; detach() takes it out again, and the phone is yours to dispose
const detach = held ? attachToHand(avatar, phone, held.hand, held.grip) : () => {};
```

The clips' fingers do not close around an object, so the grips were set by eye per clip: the phone covers the ear in `phone_talk` and the cup's rim reaches the lips in `drink` on women, men and children; in `work_table` the pen sits right only while the hand pinches. `clone()` leaves held objects out, and each detail level has its own skeleton: attach an object to each copy. The grips and the object sizes they expect are in the [API reference](https://github.com/ch-bas/rocketbox-threejs/blob/main/docs/api.md#hands-and-props).

### Inverse bind matrices are not rest poses

The build quantizes the meshes and folds the dequantization transform into every inverse bind matrix. So `skeleton.boneInverses[i]`, inverted, is not the bone's rest pose: read that way, the pelvis of an adult comes out at 0.09 m. Combining two bones' inverse bind matrices cancels the shared part. `restMeasures(avatar)` does this and returns `{ legLength, hipHeight }`. The values come from the skin, so they do not change while the avatar plays. Code that reads rest poses from `boneInverses` must do the same.

### Known problems

- Seated female clips put the toes about 1 cm into the floor; this is in the source clips.
- Sitting needs a seat in your scene, 0.45 m behind the avatar's start. The turns end turned by 90°: rotate the object when you switch clips. `startForEnd` and `placementAfter` work both out (see [Sit at a chair](#sit-at-a-chair)).
- There are no child clips upstream: children play the adult clips of their gender, scaled.
- A talk clip moves the jaw and eyes through bones; it does not drive the visemes.

Details and the fixes for each: [docs/phase3.md](https://github.com/ch-bas/rocketbox-threejs/blob/main/docs/phase3.md#known-problems).

The other 446 upstream clips are not converted. More clips may come later. Loading the upstream animation FBX files directly (with `FBXLoader`) is not tested and not recommended: their sources are in centimetres under a scaled and turned armature, while the converted avatars are in metres with an identity root.

See [[Roadmap]].
