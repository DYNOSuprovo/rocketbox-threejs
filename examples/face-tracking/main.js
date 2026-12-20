import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MEDIAPIPE_TO_AVATAR, otherSide } from './blendshapes.js';
import { faceFraming } from './framing.js';

// Where the .glb files are served from. Override with ?base=<url>.
const AVATAR_BASE = new URLSearchParams(location.search).get('base') ?? './avatars/';
const AVATAR = 'Male_Adult_01';

// Same rule as joinAssetUrl in src/lib/asset-url.ts: add the slash to the path and
// put a ?query/#hash suffix back after the file name.
function joinAssetUrl(base, file) {
  const suffix = base.search(/[?#]/);
  const path = suffix < 0 ? base : base.slice(0, suffix);
  const separator = path === '' || path.endsWith('/') ? '' : '/';
  return path + separator + file + base.slice(path.length);
}
// MediaPipe Tasks Vision from its CDN, pinned, loaded only when the camera starts.
const MEDIAPIPE_VERSION = '1.4.0';
const MEDIAPIPE = `https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@${MEDIAPIPE_VERSION}`;
const FACE_MODEL =
  'https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task';

const panel = document.getElementById('panel');
const status = document.getElementById('status');
const cameraButton = document.getElementById('camera');
const fakeButton = document.getElementById('fake');
const mirrorBox = document.getElementById('mirror');
const shapesText = document.getElementById('shapes');
const video = document.getElementById('video');

// --- scene --------------------------------------------------------------------

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.setSize(innerWidth, innerHeight);
renderer.toneMapping = THREE.NeutralToneMapping;
document.body.prepend(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x1c1f26);
scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;
scene.environmentIntensity = 0.6;
const sun = new THREE.DirectionalLight(0xffffff, 2);
sun.position.set(1, 2, 2);
scene.add(sun);

// The avatar is in metres, feet on y = 0, facing +Z: frame the face, right
// of the panel where it fits there and below it where it does not (a phone).
const camera = new THREE.PerspectiveCamera(30, innerWidth / innerHeight, 0.05, 20);
const controls = new OrbitControls(camera, renderer.domElement);
let userMovedCamera = false;
// OrbitControls sends 'start' on a plain tap too, so watch for the camera
// actually leaving the last framing instead: a tap then keeps reframing
// on resize, a drag or a zoom does not.
let framed = null;
controls.addEventListener('change', () => {
  if (!framed) return;
  const moved = (now, then) => Math.hypot(now.x - then[0], now.y - then[1], now.z - then[2]);
  if (moved(camera.position, framed.position) > 0.001 || moved(controls.target, framed.target) > 0.001) {
    userMovedCamera = true;
  }
});

function applyFraming() {
  if (userMovedCamera) return;
  const rect = panel.getBoundingClientRect();
  // Keep room under the panel for the shape list (up to six 13 px lines)
  // and for a status that wraps to a second line, so the face does not
  // slide under the panel when tracking starts.
  const shapeLines = shapesText.textContent ? shapesText.textContent.split('\n').length : 0;
  const clearBottom = rect.bottom + Math.max(0, 6 - shapeLines) * 13 + 20;
  const framing = faceFraming(innerWidth, innerHeight, { right: rect.right, bottom: clearBottom });
  framed = framing;
  camera.position.set(...framing.position);
  controls.target.set(...framing.target);
  controls.update();
}
applyFraming();

addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
  applyFraming();
});

// --- avatar -------------------------------------------------------------------

const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
const gltf = await loader.loadAsync(`${joinAssetUrl(AVATAR_BASE, `${AVATAR}.mid.glb`)}`).catch((error) => {
  status.textContent = `Could not load ${AVATAR}: ${error.message ?? error}`;
  throw error;
});
scene.add(gltf.scene);
gltf.scene.updateMatrixWorld(true);

const faceMeshes = [];
gltf.scene.traverse((object) => {
  if (object.morphTargetDictionary) faceMeshes.push(object);
  if (object.isMesh && object.material.transparent) {
    object.material.alphaTest = 0.02;
    object.renderOrder = 1;
  }
});

function setMorph(name, weight) {
  for (const mesh of faceMeshes) {
    const index = mesh.morphTargetDictionary[name];
    if (index !== undefined) mesh.morphTargetInfluences[index] = weight;
  }
}

// Head rotation goes on the head bone (face shapes do not turn the head).
// GLTFLoader names "Bip01 Head" "Bip01_Head".
const head = gltf.scene.getObjectByName('Bip01_Head');
const headRest = head.quaternion.clone();
const headRestWorld = head.getWorldQuaternion(new THREE.Quaternion());
const headRestWorldInverse = headRestWorld.clone().invert();

// --- from tracker output to the avatar ------------------------------------------

// Smoothed weights by avatar shape name, and the smoothed head rotation.
const weights = new Map();
const targets = new Map();
const headTarget = new THREE.Quaternion();
const headNow = new THREE.Quaternion();
const matrix = new THREE.Matrix4();
const turn = new THREE.Quaternion();

/**
 * Takes one frame of tracker output in MediaPipe's shape: a list of
 * { categoryName, score } and a 4x4 face transform (column-major), and sets
 * the targets the render loop eases towards.
 */
function applyTrackerFrame(categories, transform) {
  const mirror = mirrorBox.checked;
  targets.clear();
  for (const { categoryName, score } of categories) {
    const source = mirror ? otherSide(categoryName) : categoryName;
    const shape = MEDIAPIPE_TO_AVATAR[source];
    if (shape) targets.set(shape, score);
  }
  if (transform) {
    // MediaPipe's face space: x right, y up, z towards the camera, like the
    // avatar facing the viewer. Mirroring flips the turn and the tilt.
    matrix.fromArray(transform);
    headTarget.setFromRotationMatrix(matrix);
    if (mirror) headTarget.set(headTarget.x, -headTarget.y, -headTarget.z, headTarget.w);
    // Limit the turn to something a neck can do.
    const angle = 2 * Math.acos(Math.min(1, Math.abs(headTarget.w)));
    if (angle > 0.9) headTarget.slerp(new THREE.Quaternion(), 1 - 0.9 / angle);
  }
}

function updateAvatar(delta) {
  // Exponential smoothing: tracker scores are noisy.
  const ease = 1 - Math.exp(-delta * 18);
  for (const shape of Object.values(MEDIAPIPE_TO_AVATAR)) {
    const now = weights.get(shape) ?? 0;
    const next = now + ((targets.get(shape) ?? 0) - now) * ease;
    weights.set(shape, next);
    setMorph(shape, next);
  }
  headNow.slerp(headTarget, ease);
  // A world-space turn of the head, written in the bone's own frame.
  turn.copy(headRestWorldInverse).multiply(headNow).multiply(headRestWorld);
  head.quaternion.copy(headRest).multiply(turn);

  const top = [...weights].filter(([, w]) => w > 0.05).sort((a, b) => b[1] - a[1]);
  shapesText.textContent = top
    .slice(0, 6)
    .map(([name, w]) => `${name.padEnd(24)} ${w.toFixed(2)}`)
    .join('\n');
  window.__exampleInfo = { activeShapes: top.length };
}

// --- input 1: the webcam through MediaPipe Face Landmarker -----------------------

let source = null; // { next(time): void, stop(): void }
let pendingCamera = null;

function releaseCamera(stream) {
  for (const track of stream.getTracks()) track.stop();
  if (video.srcObject === stream) {
    video.srcObject = null;
    video.hidden = true;
  }
}

async function startCamera() {
  stopSource();
  const request = { stream: null };
  pendingCamera = request;
  cameraButton.disabled = true;
  status.textContent = 'Asking for the camera…';
  let failure = 'No camera';
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user', width: 640, height: 480 } });
    if (pendingCamera !== request) {
      releaseCamera(stream);
      return;
    }
    request.stream = stream;
    video.srcObject = stream;
    video.hidden = false;
    failure = 'The video did not start';
    await video.play();
    if (pendingCamera !== request) return;

    status.textContent = 'Loading MediaPipe…';
    failure = 'MediaPipe did not load';
    const { FaceLandmarker, FilesetResolver } = await import(`${MEDIAPIPE}/vision_bundle.mjs`);
    if (pendingCamera !== request) return;
    const fileset = await FilesetResolver.forVisionTasks(`${MEDIAPIPE}/wasm`);
    if (pendingCamera !== request) return;
    const landmarker = await FaceLandmarker.createFromOptions(fileset, {
      baseOptions: { modelAssetPath: FACE_MODEL, delegate: 'GPU' },
      runningMode: 'VIDEO',
      numFaces: 1,
      outputFaceBlendshapes: true,
      outputFacialTransformationMatrixes: true,
    });
    if (pendingCamera !== request) {
      landmarker.close();
      return;
    }

    let lastVideoTime = -1;
    source = {
      next(time) {
        if (video.readyState < 2 || video.currentTime === lastVideoTime) return;
        lastVideoTime = video.currentTime;
        const result = landmarker.detectForVideo(video, time);
        const categories = result.faceBlendshapes[0]?.categories;
        if (categories) applyTrackerFrame(categories, result.facialTransformationMatrixes[0]?.data);
      },
      stop() {
        releaseCamera(stream);
        landmarker.close();
      },
    };
    pendingCamera = null;
    status.textContent = 'Tracking your face. The video stays on this device.';
    cameraButton.textContent = 'Stop camera';
    cameraButton.disabled = false;
  } catch (error) {
    if (pendingCamera !== request) return;
    stopSource();
    status.textContent = `${failure}: ${error.message ?? error}. Try the fake input instead.`;
  }
}

// --- input 2: fake blendshapes, no camera ----------------------------------------

// Sine waves in MediaPipe's output shape, through the same mapping, so the
// page can be tried (and tested) without a camera.
function startFake() {
  stopSource();
  const names = Object.keys(MEDIAPIPE_TO_AVATAR);
  const euler = new THREE.Euler();
  const transform = new THREE.Matrix4();
  source = {
    next(time) {
      const t = time / 1000;
      const wave = (speed, phase = 0) => Math.max(0, Math.sin(t * speed + phase));
      const scores = {
        jawOpen: 0.6 * wave(2.1),
        mouthSmileLeft: 0.8 * wave(0.7, 1),
        mouthSmileRight: 0.8 * wave(0.7, 1),
        browInnerUp: 0.7 * wave(0.9, 2),
        browOuterUpLeft: 0.5 * wave(0.9, 2),
        browOuterUpRight: 0.5 * wave(0.9, 2),
        eyeBlinkLeft: (t % 3.5) < 0.15 ? 1 : 0,
        eyeBlinkRight: (t % 3.5) < 0.15 ? 1 : 0,
        mouthPucker: 0.7 * wave(1.3, 4),
        cheekSquintLeft: 0.4 * wave(0.7, 1),
        cheekSquintRight: 0.4 * wave(0.7, 1),
      };
      const categories = names.map((categoryName) => ({ categoryName, score: scores[categoryName] ?? 0 }));
      euler.set(0.12 * Math.sin(t * 0.8), 0.35 * Math.sin(t * 0.5), 0.08 * Math.sin(t * 0.6));
      applyTrackerFrame(categories, transform.makeRotationFromEuler(euler).toArray());
    },
    stop() {},
  };
  status.textContent = 'Fake input: sine-wave blendshapes, no camera.';
  document.body.dataset.ready = 'true';
}

function stopSource() {
  const pendingStream = pendingCamera?.stream;
  pendingCamera = null;
  if (pendingStream) releaseCamera(pendingStream);
  source?.stop();
  source = null;
  targets.clear();
  headTarget.identity();
  cameraButton.textContent = 'Start camera';
  cameraButton.disabled = false;
  status.textContent = `${AVATAR} is ready.`;
}

cameraButton.addEventListener('click', () => (source && !video.hidden ? stopSource() : startCamera()));
fakeButton.addEventListener('click', startFake);
cameraButton.disabled = false;
fakeButton.disabled = false;
status.textContent = `${AVATAR} is ready.`;
if (new URLSearchParams(location.search).has('fake')) startFake();
// The status text has its final height now: frame again for it.
applyFraming();

const timer = new THREE.Timer();
timer.connect(document);
renderer.setAnimationLoop((time) => {
  // The display density can change without a resize event.
  const pixelRatio = Math.min(devicePixelRatio, 2);
  if (renderer.getPixelRatio() !== pixelRatio) renderer.setPixelRatio(pixelRatio);
  timer.update(time);
  source?.next(time);
  updateAvatar(timer.getDelta());
  controls.update();
  renderer.render(scene, camera);
});
