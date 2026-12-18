import {
  AvatarAnimator,
  avatarLod,
  clipSetUrl,
  clipSkeletonFor,
  loadAvatar,
  loadClipSet,
} from 'rocketbox-threejs';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

// Where the .glb files are served from: ?base=<url>, else VITE_AVATAR_BASE,
// else ./avatars/ (public/avatars/ in this project).
const AVATAR_BASE =
  new URLSearchParams(location.search).get('base') ?? import.meta.env.VITE_AVATAR_BASE ?? './avatars/';

// The renderer: WebGLRenderer, or with ?renderer=webgpu three's
// WebGPURenderer (which runs on WebGL 2 where the browser has no WebGPU).
// ?renderer=webgpu-webgl forces that WebGL 2 backend. three/webgpu shares
// three's core with 'three', so the loader, GLTFLoader and this file use one
// copy of three. It is only downloaded when asked for, and naming the two
// classes used lets the build leave the rest of it out.
const RENDERER = new URLSearchParams(location.search).get('renderer');
const GPU =
  RENDERER === 'webgpu' || RENDERER === 'webgpu-webgl'
    ? await import('three/webgpu').then(({ PMREMGenerator, WebGPURenderer }) => ({ PMREMGenerator, WebGPURenderer }))
    : null;

function buildAnimationsBase(base) {
  const qIndex = base.indexOf('?');
  const rawPath = qIndex === -1 ? base : base.slice(0, qIndex);
  const query = qIndex === -1 ? '' : base.slice(qIndex);
  const normalizedPath = rawPath.endsWith('/') ? rawPath : `${rawPath}/`;
  return new URL('animations/', new URL(normalizedPath, location.href)).href + query;
}

const ANIM_BASE = buildAnimationsBase(AVATAR_BASE);
const AVATAR = 'Male_Adult_01';
const CROWD = 20;
const LOW_BEYOND = 12; // metres: the low level shows beyond this distance

// --- renderer, scene, camera -------------------------------------------------

const renderer = GPU
  ? new GPU.WebGPURenderer({ antialias: true, forceWebGL: RENDERER === 'webgpu-webgl' })
  : new THREE.WebGLRenderer({ antialias: true });
// WebGPURenderer picks its backend here; it has to finish before the PMREM below.
if (GPU) {
  await renderer.init().catch((error) => {
    document.getElementById('status').textContent = `Could not start WebGPURenderer: ${error.message ?? error}`;
    throw error;
  });
}
const RENDERER_NAME = !GPU ? 'webgl' : renderer.backend.isWebGPUBackend ? 'webgpu' : 'webgpu-webgl';
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.setSize(innerWidth, innerHeight);
renderer.toneMapping = THREE.NeutralToneMapping;
document.body.append(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x20242c);
// Each renderer has its own PMREMGenerator.
const pmrem = GPU ? new GPU.PMREMGenerator(renderer) : new THREE.PMREMGenerator(renderer);
const room = new RoomEnvironment();
const environment = pmrem.fromScene(room, 0.04).texture;
scene.environment = environment;
scene.environmentIntensity = 0.6;
const sun = new THREE.DirectionalLight(0xffffff, 2);
sun.position.set(2, 4, 3);
scene.add(sun);
const ground = new THREE.Mesh(new THREE.CircleGeometry(40, 48), new THREE.MeshStandardMaterial({ color: 0x3a3f48 }));
ground.rotation.x = -Math.PI / 2;
scene.add(ground);

const camera = new THREE.PerspectiveCamera(40, innerWidth / innerHeight, 0.1, 200);
camera.position.set(2.5, 2.2, 5.5);
const controls = new OrbitControls(camera, renderer.domElement);
controls.target.set(0, 1.2, -4);
controls.update();

const status = document.getElementById('status');
const rendererNote = !GPU ? '' : `. WebGPURenderer on ${RENDERER_NAME === 'webgpu' ? 'WebGPU' : 'WebGL 2'}`;

// --- load, clone, animate ----------------------------------------------------

const people = []; // { group, mid, low, animators }
let templates = []; // the loaded originals, never shown: clones share their GPU data
let disposed = false;
let clipNote = '';

async function mount() {
  const [mid, low] = await Promise.all([
    loadAvatar({ id: AVATAR, lod: 'mid', baseUrl: AVATAR_BASE }),
    loadAvatar({ id: AVATAR, lod: 'low', baseUrl: AVATAR_BASE }),
  ]);
  templates = [mid, low];
  if (disposed) return unmount();
  // loadAvatar has already set up the alpha-blended hair and lashes (its
  // `hair` option, on by default); the clones share those materials.

  const skeleton = clipSkeletonFor(mid) ?? 'male';
  const clipUrl = clipSetUrl(skeleton, ANIM_BASE);
  let clipSet = null;
  try {
    clipSet = await loadClipSet(clipUrl);
  } catch (clipError) {
    const clipName = new URL(clipUrl, location.href).pathname.split('/').pop() || clipUrl;
    clipNote = `. Could not load clip file ${clipName}: ${clipError.message ?? clipError}`;
    console.error(clipError);
  }
  if (disposed) return unmount();

  for (let i = 0; i < CROWD; i++) {
    // Each clone has its own bones and face weights; geometry and textures are shared.
    const person = { group: new THREE.Group(), mid: mid.clone(), low: low.clone() };
    person.group.add(person.mid.scene, person.low.scene);
    const row = Math.floor(i / 4);
    const column = i % 4;
    person.group.position.set((column - 1.5) * 1.6 + (row % 2) * 0.5, 0, -row * 6);
    person.group.rotation.y = (Math.random() - 0.5) * 0.6;
    scene.add(person.group);

    // A different face on every copy.
    const smile = Math.random();
    for (const copy of [person.mid, person.low]) {
      copy.setMorph('AK_44_MouthSmileLeft', smile);
      copy.setMorph('AK_45_MouthSmileRight', smile);
      copy.setMorph('AK_03_BrowInnerUp', Math.random() * 0.6);
    }

    // One animator per copy: each level has its own skeleton.
    person.animators = [person.mid, person.low].map((copy) => {
      const clip = clipSet
        ? (clipSet.clipFor('idle_look_around', copy) ?? clipSet.clipFor('idle', copy))
        : null;
      const animator = new AvatarAnimator(copy, { fade: 0.3 });
      if (clip) {
        animator.play(clip).time = Math.random() * clip.duration;
      }
      return animator;
    });
    people.push(person);
  }
  document.body.dataset.ready = 'true';
}

const timer = new THREE.Timer();
timer.connect(document); // no jump in time after the tab was hidden
function frame(time) {
  // The display density can change without a resize event.
  const pixelRatio = Math.min(devicePixelRatio, 2);
  if (renderer.getPixelRatio() !== pixelRatio) renderer.setPixelRatio(pixelRatio);
  timer.update(time);
  const delta = timer.getDelta();
  const shown = { mid: 0, low: 0 };
  for (const person of people) {
    const level = avatarLod(camera, person.group, { mid: person.mid, low: person.low }, { low: LOW_BEYOND, hysteresis: 0.1 });
    shown[level]++;
    // Animate only the copy that shows.
    person.animators[level === 'mid' ? 0 : 1].update(delta);
  }
  if (people.length) {
    status.textContent = `${people.length} people: ${shown.mid} mid, ${shown.low} low (beyond ${LOW_BEYOND} m)${rendererNote}${clipNote}`;
  }
  controls.update();
  renderer.render(scene, camera);
  window.__exampleInfo = { ...shown, ...renderer.info.memory, renderer: RENDERER_NAME };
}

// --- clean-up ----------------------------------------------------------------

// Free everything: the animators, every clone, then the originals (the last
// users of the shared geometry and textures), then the renderer.
function unmount() {
  disposed = true;
  renderer.setAnimationLoop(null);
  for (const person of people) {
    for (const animator of person.animators) animator.dispose();
    person.mid.dispose();
    person.low.dispose();
    person.group.removeFromParent();
  }
  people.length = 0;
  for (const avatar of templates) avatar.dispose();
  templates = [];
  ground.geometry.dispose();
  ground.material.dispose();
  environment.dispose();
  room.dispose();
  pmrem.dispose();
  timer.dispose();
  controls.dispose();
  window.__exampleInfo = { ...renderer.info.memory, renderer: RENDERER_NAME, disposed: true };
  renderer.dispose();
  status.textContent = 'Disposed.';
}

document.getElementById('unmount').addEventListener('click', unmount, { once: true });
addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
});
// With Vite's hot reload, the old module cleans up before the new one runs.
import.meta.hot?.dispose(unmount);

renderer.setAnimationLoop(frame);
mount().catch((error) => {
  status.textContent = `Could not load ${AVATAR}: ${error.message ?? error}`;
  console.error(error);
});
