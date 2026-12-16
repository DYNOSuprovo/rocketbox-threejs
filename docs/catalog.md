# Upstream catalogue

What the archived Microsoft Rocketbox repository holds at the pinned commit (`0943055d`, see `pipeline/upstream.json`), measured without downloading any asset: `pipeline/catalog.mjs` reads one recursive git tree listing through the GitHub API (and the text of any Git LFS pointer, for its real size) and writes `pipeline/avatars.json` and `pipeline/animations.json`.

```bash
node pipeline/catalog.mjs          # regenerate; needs Node 22.12 or later and an authenticated gh
node pipeline/catalog.mjs --check  # compare against upstream without writing
```

The check exits nonzero if either catalogue is stale or missing. Run `node pipeline/catalog.mjs --help` to see the available options without contacting GitHub.

No file under `Assets/` is stored in Git LFS at this commit: every size in the tree listing is the real size (the script still resolves pointers if any appear).

Every avatar file in `avatars.json` carries its content hash, which `pipeline/download.mjs` checks: `sha`, the git blob sha1 from the tree listing (sha1 of `"blob <size>\0"` followed by the content), or `lfsOid`, the sha256 of the content, for a file stored in Git LFS.

MB and GB on this page are binary: 2^20 and 2^30 bytes (MiB and GiB).

## Avatars

115 avatars, each with a body FBX, a facial FBX (body plus facial blendshapes), a PNG preview and its TGA textures.

| Category    | Female | Male | Total |
| ----------- | -----: | ---: | ----: |
| Adults      |     19 |   21 |    40 |
| Children    |      2 |    2 |     4 |
| Professions |     20 |   51 |    71 |
| **All**     | **41** | **74** | **115** |

Age group: 111 adults, 4 children (only the `Children` folder).

Professions (from the name prefix): Business 11, Fire 10, Construction 9, Medical 8, Military 8, Police 8, Sports 6, Pilot 5, Security 2, Chef 1, Delivery 1, Gardener 1, Wood 1.

Upstream oddities:

- `Professions/Female_Party_01` and `Professions/Female_Party_02` hold only a stray `<Name>_facial.fbx` (the size of the body FBX, no textures). The complete avatars are under `Adults/`; the catalogue lists them once, there. These two folders are the only entries under `anomalies` in `avatars.json`.

The others are complete avatars, listed as usual in `avatars.json`:

- `Adults/Female_Adult_16` has a single material (`f204_color/normal/specular`) instead of the usual body/head/opacity split, and a 53-bone rig without face bones (measured in phase 2).
- `Adults/Female_Adult_01` has an extra `head_normal_wrinkle` map plus a Unity shader and material; `Male_Adult_02` has a similar `m003_head_normal - wr.tga`.

Phase 2 found more on conversion ([phase2.md](phase2.md#upstream-problems-found)).

## Source sizes

| What                         | Files | Size      |
| ---------------------------- | ----: | --------: |
| Body FBX                     |   115 |   64.7 MB |
| Facial FBX                   |   115 |  225.5 MB |
| **FBX total**                |   230 | **290.2 MB** |
| TGA textures                 |   986 | **9.91 GB** (10,145 MB) |
| PNG previews                 |   115 |   50.0 MB |
| Animations (all variants)    |   471 |  1,395 MB |

Body FBX: 0.36–0.87 MB; facial FBX: 0.98–2.73 MB. One avatar's sources run from 37 MB to 230 MB (median 90 MB), almost all of it textures.

The TGAs are uncompressed (size = 44 bytes of header and footer + pixels), so their dimensions follow from their size (`inferred` in `avatars.json`):

| Dimensions | Count |
| ---------- | ----: |
| 2048×2048  |   774 |
| 2048×1024  |    71 |
| 1024×1024  |    82 |
| 1024×512   |     8 |
| 512×512    |    41 |
| 512×256    |    10 |

Per avatar: 3 to 24 maps (median 7). Ordinary avatars have body, head and opacity (hair, lashes) materials, each with colour, normal and specular maps; professions add helmets, equipment, tools, weapons, masks and so on.

## Converted size

Measured in phase 2 on all 115 avatars ([phase2.md](phase2.md)); this replaces the estimate made from the catalogue alone (250–500 MB at 1024), which assumed 1–2 MB of mesh per avatar. The mesh with the 67 default face shapes is about 0.4 MB; the textures make the rest.

| Level | Textures | Total | gzip | Per avatar |
| ----- | -------- | ----: | ---: | ---------: |
| high  | 2048     | 358.5 MB | 331.2 MB | 3.12 MB |
| mid   | 1024     | 129.1 MB | 102.4 MB | 1.12 MB |
| low   | 512, 50–75% of the triangles (62% overall) | 59.0 MB | 37.9 MB | 0.51 MB |
| full  | 1024, all 175 face shapes | 185.3 MB | 117.6 MB | 1.61 MB |

At `mid` one avatar is 0.37 MB (Female_Adult_16) to 2.15 MB (Police_Female_01), median 1.10 MB: from 10.19 GB of FBX and TGA sources, an 81× reduction.

## Animations

471 FBX clips, each in exactly one variant folder (no clip appears in two). Clips are authored per skeleton: `f_` for the female rig, `m_` for the male one.

| Variant  | Clips | Size     | Root motion | Categories |
| -------- | ----: | -------: | ----------- | ---------- |
| `static` |   326 | 1,101 MB | extracted on all axes (in place) | idle 74, sit 70, interaction 58, listen 42, talk 36, gesture 31, dance 9, crouch 6 |
| `xy`     |    71 |    71 MB | horizontal motion kept | locomotion 68, crouch 2, gesture 1 |
| `xyz`    |    74 |   223 MB | full motion kept, height too | locomotion 30, sit 24, talk 14, interaction 3, idle 2, dance 1 |

Categories are guessed from the file names (`animationCategory` in the script): locomotion (walk, run, turn), idle, sit (sitting loops and sit-down/stand-up transitions), talk, listen, gesture (wave, cheer, clap, shrug, laugh), dance, crouch, interaction (phone, documents, drink, newspaper, bag, umbrella, trolley, doors, work).

### Which variant for three.js

`static` is the natural default. With the root motion extracted the clip plays in place: an `AnimationMixer` loops it without the avatar drifting, and the app moves the `Object3D` itself, which is what a walkthrough or a house simulation needs (positions come from paths and seats, not from the clip). It is also the largest set: every idle, gesture, conversation, prop and sitting loop.

The variants are not alternatives of the same clips, though: walking and running exist only in `xy`, and sit-down/stand-up and turns only in `xyz`. So:

- **locomotion** from `xy`: strip the X/Z (ground-plane) translation of the hip (`Bip01`) track at load, keep the vertical bob, and move the avatar in code at the speed the stripped track implied (measure it once from the first and last keyframe, so feet don't slide);
- **sit down / stand up and turns** from `xyz`: these change the root height and heading on purpose. Either play them as root motion and commit the final root offset to the object when the clip ends (then switch to the matching `static` sitting loop), or strip the ground-plane part only and keep the height so the hips lower onto the seat;
- **everything else** from `static`.

## Shortlist for a house or walkthrough app

Twenty-odd clips that cover walking around, sitting, and everyday life. Each exists for both rigs (`f_` and `m_`) unless noted; sizes are the source FBX of the female and male clip.

| # | Clip (without `f_`/`m_`) | Variant | Use | Size f / m |
| -: | ------------------------- | ------- | --- | ---------: |
|  1 | `idle_neutral_01`          | static | default standing loop | 2.8 / 2.3 MB |
|  2 | `idle_breathe_01`          | static | short calm idle | 1.3 / 1.3 MB |
|  3 | `idle_look_around_01`      | static | idle variety | 1.5 / 1.6 MB |
|  4 | `idle_yawn_01`             | static | tired / bedtime | 1.9 / 2.0 MB |
|  5 | `walk_neutral_01`          | xy     | walk cycle | 0.9 / 0.9 MB |
|  6 | `walk_stroll_01`           | xy     | slow indoor walk | 1.0 / 1.0 MB |
|  7 | `walk_start`               | xy     | idle to walk | 0.9 / 0.9 MB |
|  8 | `walk_stop`                | xy     | walk to idle | 1.1 / 1.2 MB |
|  9 | `turn_left_90`             | xyz    | turn on the spot | 1.2 / 1.2 MB |
| 10 | `turn_right_90`            | xyz    | turn on the spot | 1.2 / 1.2 MB |
| 11 | `sit_down_chair_01`        | xyz    | sit on a chair or sofa | 1.6 / 1.4 MB |
| 12 | `sit_chair_idle_neutral_01`| static | seated loop | 5.3 / 5.6 MB |
| 13 | `sit_stand_up_chair_01`    | xyz    | get up | 1.5 / 1.3 MB |
| 14 | `sit_down_table_left`      | xyz    | sit at a dining table | 1.7 / 1.7 MB |
| 15 | `sit_table_idle_neutral_01`| static | seated at a table | 4.3 / 6.9 MB |
| 16 | `sit_stand_up_table_left`  | xyz    | leave the table | 1.7 / 1.5 MB |
| 17 | `gestic_talk_neutral_01`   | static | conversation, speaker | 4.5 / 5.7 MB |
| 18 | `gestic_listen_neutral_01` | static | conversation, listener | 3.6 / 5.2 MB |
| 19 | `wave_01`                  | static | greet the player | 1.8 / 1.4 MB |
| 20 | `cell_phone_talk_01`       | f: xyz, m: static | phone call | 6.5 / 5.1 MB |
| 21 | `cell_phone_textmessage`   | static | texting | 3.5 / 5.4 MB |
| 22 | `drink_drinking`           | static | kitchen, meals | 2.4 / 5.6 MB |
| 23 | `newspaper_hand_idle`      | static | reading on the sofa or at a table | 5.4 / 5.0 MB |
| 24 | `knock_door`               | static | at a closed door | 1.4 / 2.2 MB |
| 25 | `work_table`               | static | desk work, cooking at a counter | 4.7 / 2.3 MB |

Both rigs of all 25 come to 133.8 MB of FBX (140,292,112 bytes). Measured in phase 3, the converted glTF is 2.8 MB (2,912,172 bytes): 1.32 MB for the female file and 1.46 MB for the male file, 48 times smaller, with every bone rotation sampled at 30 fps and no mesh. So all 25 ship ([phase3.md](phase3.md)). Good second picks: `idle_waiting_01`, `gestic_laugh_low`, `invite_sit`, `try_door_inwards`, `walk_neutral_02`, and the `turn_*_to_walk` transitions.

Note there is no lying-down or sleeping clip in the set; a bed pose would have to be made separately.
