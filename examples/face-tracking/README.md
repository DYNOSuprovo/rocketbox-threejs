# Face tracking with MediaPipe

Drives an avatar's face from a webcam with [MediaPipe Face Landmarker](https://ai.google.dev/edge/mediapipe/solutions/vision/face_landmarker), which reports the 52 ARKit blendshapes (51 of them, without `tongueOut`) and a head transform. `blendshapes.js` maps every MediaPipe name to the avatar's `AK_…` shape in a table written out in full; `main.js` smooths the scores and turns the head bone.

No build step: three.js comes from a CDN through an import map, and MediaPipe (`@mediapipe/tasks-vision` 1.4.0) from jsDelivr, loaded only when the camera starts.

![Screenshot (fake input)](screenshot.jpg)

## Privacy

The camera starts only when you press **Start camera**. The video stays on the device: MediaPipe runs in the page (WebAssembly and WebGL), and no frame is uploaded or stored. Starting the camera downloads MediaPipe's code from jsDelivr and its face model from Google's storage (`storage.googleapis.com/mediapipe-models/…`); those requests carry no video.

## Try it without a camera

**Try without a camera** (or `?fake` on the URL) feeds sine-wave blendshapes and a swaying head through the same mapping and smoothing, in MediaPipe's output shape.

## Run it

```
face-tracking/
  index.html  main.js  blendshapes.js  framing.js
  avatars/Male_Adult_01.mid.glb
```

```bash
mkdir -p avatars && cp ../../out/Male_Adult_01.mid.glb avatars/
npx serve .        # any static server; the camera needs localhost or https
```

Download `.glb` files from the project's [GitHub releases](https://github.com/ch-bas/rocketbox-threejs/releases), or add `?base=<url>` to load them from another origin (cross-origin requests need `Access-Control-Allow-Origin: *`). You can also add `?base=https://ch-bas.github.io/rocketbox-threejs/` to the page URL.

## Check it

From the repository root, with Chromium installed for Playwright:

```bash
node --test examples/face-tracking/framing.test.mjs
FACE_AVATAR=/path/to/Male_Adult_01.mid.glb node examples/face-tracking/smoke.mjs
```

You can omit `FACE_AVATAR` if the avatar is in `out/`. The check runs the camera start, stop, and source switching with Chromium's fake camera and a local tracker stub. It doesn't use a webcam or send frames anywhere.

## Notes

- **Mirror** (on by default) swaps `Left` and `Right` and flips the head's turn and tilt, so the avatar moves like your reflection. Off, it moves like a person facing you.
- Face shapes do not turn the head: the head transform goes on the `Bip01 Head` bone (`Bip01_Head` after GLTFLoader), as a world-space turn expressed in the bone's own frame, limited to about 50°.
- The scores are smoothed exponentially; raw tracker output twitches.
- A real camera is still needed to check MediaPipe detection quality; the smoke test verifies the camera controls headlessly.
