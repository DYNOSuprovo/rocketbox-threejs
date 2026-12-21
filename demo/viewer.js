// The 3D viewer: one renderer for the page's life, one avatar at a time,
// loaded and freed through the rocketbox-threejs library.

import { AvatarAnimator, EXPRESSIONS, FaceExpression, attachToHand, clipProps, clipSetUrl, clipSkeletonFor, loadAvatar, loadClipSet } from 'rocketbox-threejs';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { picture } from './picture.js';
import { TALK_SEQUENCE, animParams, faceWeights, fmtCount, groupMorphs, loadingFraction, lodNote, lodSummary, morphLabel, snippet, threeSnippet } from './avatars.js';

const $ = (id) => document.getElementById(id);
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const wide = matchMedia('(min-width: 861px)');

const LIGHTING = {
  studio: { bg: 0x23272c, ground: 0x363b42, key: [0xfff1e0, 2.2], rim: [0xc8dcff, 1.4], hemi: [0xdde6ff, 0x3a3229, 0.4], env: 0.55 },
  warm: { bg: 0x2b2420, ground: 0x41372f, key: [0xffd2a1, 2.4], rim: [0xffb27a, 0.9], hemi: [0xffe6cc, 0x3a2a1c, 0.45], env: 0.5 },
  cool: { bg: 0x1d242d, ground: 0x2f3946, key: [0xe4efff, 2.1], rim: [0x8fc0ff, 1.8], hemi: [0xcfe0ff, 0x1f2a36, 0.45], env: 0.6 },
  dusk: { bg: 0x17151f, ground: 0x28243a, key: [0xffb08a, 1.5], rim: [0x7f8cff, 2.2], hemi: [0x8f8fd0, 0x1a1420, 0.3], env: 0.3 },
};

const CATEGORIES = ['idle', 'walk', 'sit', 'gesture', 'action'];

/**
 * The objects some clips mime holding, from three's primitives, built as
 * the library's grips expect them (docs/api.md, HAND_GRIPS): centred on
 * their origin, upright, the front facing +Z.
 */
function makeProp(grip) {
  const group = new THREE.Group();
  const part = (geometry, color, [x, y, z] = [0, 0, 0]) => {
    const mesh = new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({ color, roughness: 0.5 }));
    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    group.add(mesh);
  };
  if (grip === 'phone' || grip === 'phone_screen') {
    part(new THREE.BoxGeometry(0.07, 0.14, 0.008), 0x202428);
    part(new THREE.BoxGeometry(0.064, 0.13, 0.001), 0x3a8ee6, [0, 0, 0.0045]);
  } else if (grip === 'cup') {
    part(new THREE.CylinderGeometry(0.035, 0.03, 0.1, 24), 0xd84a3a);
    part(new THREE.CylinderGeometry(0.032, 0.032, 0.002, 24), 0x3b2412, [0, 0.0505, 0]);
  } else if (grip === 'paper') {
    part(new THREE.BoxGeometry(0.22, 0.3, 0.01), 0xe8e4d8);
  } else {
    part(new THREE.CylinderGeometry(0.005, 0.005, 0.14, 8), 0x2050c0);
  }
  return group;
}

const fmtMB = (n) => `${(n / 1024 / 1024).toFixed(2)} MB`;

/**
 * Creates the viewer. `avatars` are the gallery's records, `navigate(href)`
 * changes the URL and re-routes.
 */
export function createViewer({ avatars, navigate, viewerHref }) {
  // The query of the page the viewer opened on: `shot` (screenshots) is read
  // once, for the renderer. Everything else comes from each load's own URL
  // (`params`, set by show), so it does not stick to later avatars.
  const firstParams = new URLSearchParams(location.search);
  let params = firstParams;
  let loadParams = firstParams; // the query of the load in progress or last shown
  const canvas = $('scene');
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, preserveDrawingBuffer: firstParams.has('shot') });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color();
  // A restored context has the textures again, but not the pixels rendered into them.
  let environment;
  function buildEnvironment() {
    environment?.dispose();
    const pmrem = new THREE.PMREMGenerator(renderer);
    const room = new RoomEnvironment();
    environment = pmrem.fromScene(room, 0.04);
    scene.environment = environment.texture;
    room.dispose();
    pmrem.dispose();
  }
  buildEnvironment();

  const key = new THREE.DirectionalLight();
  key.position.set(1.5, 3, 2.5);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  key.shadow.camera.left = key.shadow.camera.bottom = -1.5;
  key.shadow.camera.right = key.shadow.camera.top = 1.5;
  key.shadow.bias = -0.0005;
  key.shadow.normalBias = 0.02;
  const rim = new THREE.DirectionalLight();
  rim.position.set(-2, 2.5, -2.5);
  const hemi = new THREE.HemisphereLight();
  scene.add(key, rim, hemi);

  const ground = new THREE.Mesh(new THREE.CircleGeometry(1.6, 64), new THREE.MeshStandardMaterial({ roughness: 0.9 }));
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  scene.add(ground);

  function setLighting(name) {
    const p = LIGHTING[name] ?? LIGHTING.studio;
    scene.background.setHex(p.bg);
    ground.material.color.setHex(p.ground);
    key.color.setHex(p.key[0]);
    key.intensity = p.key[1];
    rim.color.setHex(p.rim[0]);
    rim.intensity = p.rim[1];
    hemi.color.setHex(p.hemi[0]);
    hemi.groundColor.setHex(p.hemi[1]);
    hemi.intensity = p.hemi[2];
    scene.environmentIntensity = p.env;
  }

  const camera = new THREE.PerspectiveCamera(30, 1, 0.05, 50);
  const controls = new OrbitControls(camera, canvas);
  controls.enableDamping = !reducedMotion.matches;
  reducedMotion.addEventListener('change', () => (controls.enableDamping = !reducedMotion.matches));
  controls.minDistance = 0.4;
  controls.maxDistance = 8;
  controls.autoRotateSpeed = 1.2;

  function showPictureSize() {
    $('picture-size').options[0].textContent = `As shown (${canvas.width} × ${canvas.height} px)`;
  }

  function resize() {
    const w = Math.max(1, canvas.clientWidth);
    const h = Math.max(1, canvas.clientHeight);
    renderer.setSize(w, h, false);
    showPictureSize();
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }
  new ResizeObserver(resize).observe(canvas);

  // ---------- state ----------

  let current = null; // { avatar, record, lod }
  let refreshSnippet = () => {}; // rewrites the code box for the avatar shown
  let shown = null; // { record, lod } last asked for
  let loadToken = 0;
  let morphNames = [];
  const weights = faceWeights(firstParams); // face slider values, kept across avatars
  let talking = false;
  let talkStart = 0;
  let face = null; // the Expression picker's FaceExpression on the current avatar
  const expressionShapes = [...new Set(Object.values(EXPRESSIONS).flatMap(Object.keys))];
  const seconds = () => performance.now() / 1000;
  let lastTick = seconds();

  // ---------- face ----------

  function applyWeights() {
    if (!current) return;
    current.avatar.resetMorphs();
    for (const [name, w] of weights) current.avatar.setMorph(name, w);
  }

  function buildSliders() {
    const groups = groupMorphs(morphNames);
    const box = $('morphs');
    box.replaceChildren();
    groups.forEach((group) => {
      const details = document.createElement('details');
      details.className = 'morph-group';
      // Visemes open; the 52 ARKit shapes too where there is room for them.
      details.open = group.key === 'visemes' || (group.key === 'arkit' && wide.matches);
      const summary = document.createElement('summary');
      summary.textContent = `${group.label} `;
      const count = document.createElement('span');
      count.className = 'muted';
      count.textContent = `(${group.names.length})`;
      summary.append(count);
      const list = document.createElement('div');
      list.className = 'morph-list';
      for (const name of group.names) {
        const id = `m-${name}`;
        const row = document.createElement('div');
        row.className = 'morph';
        const label = document.createElement('label');
        label.htmlFor = id;
        label.textContent = morphLabel(name);
        label.title = name;
        const input = document.createElement('input');
        input.type = 'range';
        input.id = id;
        input.min = '0';
        input.max = '1';
        input.step = '0.01';
        input.value = String(weights.get(name) ?? 0);
        input.dataset.morph = name;
        const out = document.createElement('output');
        out.htmlFor = id;
        out.textContent = Number(input.value).toFixed(2);
        input.addEventListener('input', () => {
          const w = Number(input.value);
          landFade(); // so the fade does not pull the slider back
          input.value = String(w);
          // a slider moved off the picked expression: the picker says Custom, and picking it again re-applies it
          if (expressionShapes.includes(name) && $('expression').value !== 'neutral') $('expression').value = 'custom';
          if (w === 0) weights.delete(name);
          else weights.set(name, w);
          out.textContent = w.toFixed(2);
          current?.avatar.setMorph(name, w);
        });
        row.append(label, input, out);
        list.append(row);
      }
      details.append(summary, list);
      box.append(details);
    });
    $('face-card').hidden = groups.length === 0;
  }

  // The Expression picker: fade to it, and move the sliders with the face.
  function setExpression(name, fade = reducedMotion.matches ? 0 : 0.4) {
    face?.set(name, { fade });
    syncSliders();
  }

  // Ends a running fade at once, so its values are where the sliders and the next avatar pick up.
  function landFade() {
    if (!face?.fading) return;
    face.update(Infinity);
    syncSliders();
  }

  function syncSliders() {
    for (const name of expressionShapes) {
      const w = current?.avatar.getMorph(name);
      if (w === undefined) continue;
      if (w === 0) weights.delete(name);
      else weights.set(name, w);
      const input = $(`m-${name}`);
      if (!input) continue;
      input.value = String(w);
      input.nextElementSibling.textContent = w.toFixed(2);
    }
  }

  function resetFace() {
    $('expression').value = 'neutral';
    face?.dispose();
    face = current ? new FaceExpression(current.avatar) : null;
    weights.clear();
    for (const input of document.querySelectorAll('#morphs input')) {
      input.value = '0';
      input.nextElementSibling.textContent = '0.00';
    }
    applyWeights();
  }

  // Fake lip sync: step through visemes, easing each in and out.
  const STEP = 0.11; // seconds per viseme
  function talkFrame(now) {
    if (!current) return;
    const visemes = morphNames.filter((n) => n.startsWith('AA_VI_'));
    const t = (now - talkStart) / STEP;
    const i = Math.floor(t);
    const f = t - i;
    const a = TALK_SEQUENCE[i % TALK_SEQUENCE.length];
    const b = TALK_SEQUENCE[(i + 1) % TALK_SEQUENCE.length];
    const ease = f * f * (3 - 2 * f);
    for (const name of visemes) {
      let w = 0;
      if (name === a) w += 1 - ease;
      if (name === b) w += ease;
      current.avatar.setMorph(name, name === 'AA_VI_00_Sil' ? 0 : w * 0.85);
    }
  }

  function setTalking(on) {
    talking = on && morphNames.some((n) => n.startsWith('AA_VI_'));
    $('talk').setAttribute('aria-pressed', String(talking));
    $('talk').textContent = talking ? 'Stop talking' : 'Talk';
    talkStart = seconds();
    if (!talking) applyWeights();
  }

  // ---------- animation ----------

  // The clips: one set per skeleton (female, male), loaded once each. An
  // avatar gets the set made on its own skeleton; children and anything else
  // get the set of their gender, with the pelvis track scaled to the body.
  const clipSets = new Map(); // skeleton -> Promise<ClipSet>
  const clipSet = (skeleton) => {
    if (!clipSets.has(skeleton)) {
      const p = loadClipSet(clipSetUrl(skeleton, './animations/'));
      p.catch(() => clipSets.delete(skeleton)); // so the next avatar retries
      clipSets.set(skeleton, p);
    }
    return clipSets.get(skeleton);
  };
  const anim = {
    category: 'idle',
    clip: 'idle',
    loop: true,
    inPlace: true,
    paused: false,
    /** The pause came from a URL's animTime: the next load without one lifts it. */
    pausedByUrl: false,
    /** The visitor pressed Play: with reduced motion, later loads keep playing. */
    startedByHand: false,
    fade: 0.3,
  };
  let names = []; // clip names of the loaded set, in file order

  // ---------- props ----------

  // One object per grip, made on first use and moved from avatar to avatar.
  const props = new Map();
  let showProps = true;
  let held = []; // { hand, grip, detach } in the current avatar's hands
  let heldFor = null; // the clip they are for

  function dropProps() {
    for (const { detach } of held) detach();
    held = [];
  }

  /** Puts in the avatar's hand what the playing clip mimes holding, when the Props switch is on. */
  function holdProps(clipName) {
    dropProps();
    heldFor = clipName;
    if (!showProps || !current?.animator) return;
    for (const { hand, grip } of clipProps(clipName)) {
      if (!props.has(grip)) props.set(grip, makeProp(grip));
      held.push({ hand, grip, detach: attachToHand(current.avatar, props.get(grip), hand, grip) });
    }
  }

  function animNote(record, set, skeleton, own) {
    const info = set.info(anim.clip);
    const parts = [];
    const scale = current ? set.scaleFor(current.avatar) : 1;
    if (own) parts.push(`${skeleton === 'female' ? 'Female' : 'Male'} clips, made on this skeleton.`);
    else if (record.age === 'child') parts.push(`No child clips: the ${skeleton} set, hips scaled to ${Math.round(scale * 100)} %.`);
    else parts.push(`The ${skeleton} set, hips scaled to ${Math.round(scale * 100)} %.`);
    if (info?.speed) parts.push(`Walks at ${(info.speed * scale).toFixed(2)} m/s.`);
    if (info?.rootMotion === 'xyz') parts.push('Moves the hips in height too.');
    $('anim-note').textContent = parts.join(' ');
  }

  /**
   * Radio chips. `onClick(value)`, when given, runs on every click (mouse,
   * Space, arrow keys), before the change event, so the state still holds
   * the old pick: a click on the chip already checked fires no change.
   */
  function buildChips(box, name, values, checked, label, onPick, onClick) {
    box.replaceChildren();
    for (const value of values) {
      const id = `${name}-${value}`;
      const input = document.createElement('input');
      input.type = 'radio';
      input.name = name;
      input.id = id;
      input.value = value;
      input.checked = value === checked;
      input.addEventListener('change', () => input.checked && onPick(value));
      if (onClick) input.addEventListener('click', () => onClick(value));
      const l = document.createElement('label');
      l.htmlFor = id;
      l.textContent = label(value);
      box.append(input, l);
    }
  }

  function buildAnimPanel(set) {
    names = set.names;
    const categories = $('anim-cats');
    buildChips(categories, 'anim-cat', CATEGORIES.filter((c) => names.some((n) => set.info(n)?.category === c)),
      anim.category, (c) => c[0].toUpperCase() + c.slice(1), (c) => {
        const hadFocus = categories.contains(document.activeElement);
        anim.category = c;
        buildAnimPanel(set);
        if (hadFocus) categories.querySelector('input:checked')?.focus();
        const first = names.find((n) => set.info(n)?.category === c);
        if (first) pickClip(first);
      });
    buildChips($('anim-clips'), 'clip', names.filter((n) => set.info(n)?.category === anim.category),
      anim.clip, (n) => n, (n) => pickClip(n), (n) => {
        // the clip playing, clicked again: a play-once clip plays again
        if (n === anim.clip && !anim.loop) playClip({ restart: true });
      });
  }

  /** Plays the chosen clip on the current avatar (crossfading from the last one). */
  async function playClip({ fade = anim.fade, restart = false } = {}) {
    if (!current?.animator) return;
    const { avatar, animator, set } = current;
    const clip = set.clipFor(anim.clip, avatar) ?? set.clipFor('idle', avatar);
    if (!clip) return;
    const action = animator.play(clip, { fade, loop: anim.loop, inPlace: anim.inPlace, restart });
    action.paused = anim.paused;
    holdProps(clip.name);
    animNote(current.record, set, current.skeleton, current.ownSkeleton);
  }

  /** Pauses or resumes the clip, with the Pause button's state; `byUrl` marks an animTime freeze. */
  function setPaused(on, byUrl = false) {
    anim.paused = on;
    anim.pausedByUrl = on && byUrl;
    $('anim-pause').setAttribute('aria-pressed', String(on));
    if (current?.animator?.current) current.animator.current.paused = on;
  }

  function pickClip(name) {
    if (!current?.set) return;
    anim.clip = name;
    const info = current.set.info(name);
    anim.category = info?.category ?? anim.category;
    anim.loop = info?.loop ?? true;
    $('anim-loop').setAttribute('aria-pressed', String(anim.loop));
    const radio = document.getElementById(`clip-${name}`);
    if (radio && !radio.checked) radio.checked = true;
    playClip({ restart: true });
    refreshSnippet();
  }

  /** Sets up the clips for a freshly loaded avatar. */
  async function attachAnimator(record, avatar, keepClip) {
    const own = clipSkeletonFor(avatar);
    const skeleton = own ?? (record.gender === 'male' ? 'male' : 'female');
    const set = await clipSet(skeleton);
    const animator = new AvatarAnimator(avatar, { fade: anim.fade });
    // this load's URL: a clip and the in-place switch when it names them
    const asked = animParams(loadParams);
    if (asked.anim !== null) anim.clip = asked.anim;
    else if (!keepClip) anim.clip = 'idle';
    if (asked.inPlace !== null) {
      anim.inPlace = asked.inPlace;
      $('anim-inplace').setAttribute('aria-pressed', String(anim.inPlace));
    }
    if (!set.get(anim.clip)) anim.clip = 'idle';
    const info = set.info(anim.clip);
    anim.category = info?.category ?? 'idle';
    anim.loop = info?.loop ?? true;
    $('anim-loop').setAttribute('aria-pressed', String(anim.loop));
    return { animator, set, skeleton, ownSkeleton: own !== null };
  }

  // ---------- panel ----------

  function showStats(record, lod, avatar, ms) {
    let tris = 0;
    avatar.scene.traverse((o) => {
      if (o.isMesh) tris += (o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count) / 3;
    });
    const s = record.report.lods[lod];
    const tex = s.textures?.[0];
    const rows = [
      ['File', s.file],
      ['File size', `${fmtMB(s.bytes)} (${fmtMB(s.gzipBytes)} gzipped)`],
      ['Textures', tex ? `${s.textures.length} × ${tex.width} px ${tex.mimeType.split('/')[1]}, ${fmtMB(s.textureBytes)}` : fmtMB(s.textureBytes)],
      ['Geometry', fmtMB(s.otherBytes)],
      ['Triangles', fmtCount(tris)],
      ['Bones', fmtCount(s.bones)],
      ['Face shapes', fmtCount(s.morphTargets)],
      ['Load time', `${fmtCount(ms)} ms`],
    ];
    $('stats').replaceChildren(
      ...rows.flatMap(([k, v]) => {
        const dt = document.createElement('dt');
        dt.textContent = k;
        const dd = document.createElement('dd');
        dd.textContent = v;
        return [dt, dd];
      }),
    );
  }

  function buildHeader(record, lod) {
    const seg = $('lods');
    const hadFocus = seg.contains(document.activeElement);
    seg.replaceChildren();
    // One column per level the avatar has, so three levels use the full row.
    seg.style.gridTemplateColumns = `repeat(${record.lods.length}, minmax(0, 1fr))`;
    for (const l of record.lods) {
      const s = record.report.lods[l];
      const id = `lod-${l}`;
      const input = document.createElement('input');
      input.type = 'radio';
      input.name = 'lod';
      input.id = id;
      input.value = l;
      input.checked = l === lod;
      const label = document.createElement('label');
      label.htmlFor = id;
      const name = document.createElement('span');
      name.className = 'seg-name';
      name.textContent = l;
      const size = document.createElement('span');
      size.className = 'seg-size';
      size.textContent = fmtMB(s.bytes);
      // What the level is, from the report, readable before it is loaded:
      // the compact line in the picker, the full words in the radio's name
      // and title, and the chosen level's sentence as its description.
      const detail = document.createElement('span');
      detail.className = 'seg-detail';
      detail.textContent = lodSummary(s, { compact: true });
      const summary = lodSummary(s);
      if (summary) {
        label.title = `${l}: ${summary}`;
        input.setAttribute('aria-label', `${l}, ${fmtMB(s.bytes)}, ${summary}`);
      }
      input.setAttribute('aria-describedby', 'lod-note');
      if (l === 'full') label.classList.add('seg-variant');
      label.append(name, size, detail);
      input.addEventListener('change', () => {
        if (input.checked) navigate(viewerHref(record.id, l), { replace: true });
      });
      seg.append(input, label);
    }
    $('lod-note').textContent = lodNote(record.report.lods, lod);
    if (hadFocus) seg.querySelector('input:checked')?.focus();
    const i = avatars.indexOf(record);
    const prev = avatars[(i - 1 + avatars.length) % avatars.length];
    const next = avatars[(i + 1) % avatars.length];
    $('prev').href = viewerHref(prev.id, lod);
    $('prev').setAttribute('aria-label', `Previous avatar: ${prev.name}`);
    $('next').href = viewerHref(next.id, lod);
    $('next').setAttribute('aria-label', `Next avatar: ${next.name}`);

    const { file, bytes } = record.report.lods[lod];
    const download = $('download');
    download.href = encodeURIComponent(file);
    download.download = file;
    download.textContent = `Download .glb (${fmtMB(bytes)})`;

    // The link resolves the file against the demo's own path, including on GitHub Pages.
    function updateSnippet() {
      const plain = $('loader-three').checked;
      const clip = current?.record === record && current.animator ? { clip: anim.clip, skeleton: current.skeleton, inPlace: anim.inPlace } : {};
      $('snippet').textContent = plain ? threeSnippet(download.href) : snippet(record.id, lod, clip);
      $('anim-hint').hidden = !clip.clip || clip.clip === 'idle';
      $('rocketbox-hint').hidden = plain;
      $('three-hint').hidden = !plain;
      $('copy').textContent = 'Copy';
    }
    $('loaders').onchange = updateSnippet;
    refreshSnippet = updateSnippet;
    updateSnippet();
  }

  // ---------- loading ----------

  function setLoading(fraction) {
    const box = $('loading');
    if (fraction === null) {
      box.hidden = true;
      return;
    }
    box.hidden = false;
    const pct = Math.round(Math.min(1, Math.max(0, fraction)) * 100);
    $('progress').setAttribute('aria-valuenow', String(pct));
    $('progress-bar').style.width = `${pct}%`;
    $('progress-text').textContent = pct > 0 ? `Loading… ${pct}%` : 'Loading…';
  }

  function frame(root) {
    const box = new THREE.Box3().setFromObject(root);
    const top = box.max.y;
    const view = loadParams.get('view');
    if (view === 'face') {
      controls.target.set(0, top - 0.12, 0);
      camera.position.set(0.12, top - 0.08, 0.72);
    } else if (view === 'back') {
      controls.target.set(0, top - 0.15, 0);
      camera.position.set(-0.35, top + 0.05, -0.85);
    } else if (view === 'side') {
      // Profile, for checking animation (sitting, stepping).
      controls.target.set(0, top * 0.5, 0);
      camera.position.set(4.2, top * 0.62, 0.35);
    } else {
      // Fit the whole body: further back on narrow (portrait) canvases.
      const fit = Math.max(1, 0.62 / Math.max(0.3, camera.aspect));
      controls.target.set(0, top * 0.53, 0);
      camera.position.set(0.9 * Math.min(fit, 1.4), top * 0.72, 3.9 * Math.min(fit, 1.4));
    }
    controls.update();
  }

  function clearAvatar() {
    landFade();
    face = null;
    dropProps();
    if (current) {
      current.animator?.dispose();
      current.avatar.dispose();
    }
    current = null;
  }

  async function load(record, lod) {
    $('picture').disabled = true;
    $('anim-error').hidden = true;
    const token = ++loadToken;
    loadParams = params;
    document.body.dataset.ready = '';
    $('error').hidden = true;
    setLoading(0);
    const t0 = performance.now();
    const size = record.report.lods[lod].bytes;
    let avatar;
    try {
      avatar = await loadAvatar(
        { id: record.id, lod, baseUrl: './' },
        {
          castShadow: true,
          receiveShadow: true,
          onProgress: (e) => {
            if (token === loadToken) setLoading(loadingFraction(e, size));
          },
        },
      );
    } catch (err) {
      if (token !== loadToken) return;
      shown = null; // so asking again retries
      setLoading(null);
      clearAvatar();
      $('stats').replaceChildren();
      $('anim-card').hidden = true;
      $('face-card').hidden = true;
      if (talking) setTalking(false);
      $('talk').disabled = true;
      const retry = document.createElement('button');
      retry.type = 'button';
      retry.className = 'btn btn-small';
      retry.textContent = 'Try again';
      retry.addEventListener('click', () => navigate(location.href, { replace: true }));
      const box = $('error');
      box.replaceChildren(`Could not load ${record.id} (${lod}): ${err?.message ?? err} `, retry);
      box.hidden = false;
      if (document.body.dataset.view === 'viewer') retry.focus({ preventScroll: true });
      document.body.dataset.ready = 'error';
      throw err;
    }
    if (token !== loadToken) {
      // A newer load started while this one ran: free it at once.
      avatar.dispose();
      return;
    }
    // A level change on the same avatar keeps the camera where it is.
    const sameAvatar = current?.record === record;
    avatar.scene.traverse((o) => {
      if (!o.isMesh || !o.material.transparent) return;
      // Hair cards and lashes (alpha blend; GLTFLoader leaves depthWrite off):
      // drop the fully clear texels and draw them after the opaque body.
      o.material.alphaTest = 0.02;
      o.renderOrder = 1;
    });
    let clips = null;
    try {
      clips = await attachAnimator(record, avatar, sameAvatar);
    } catch (err) {
      console.error('animations:', err);
    }
    if (token !== loadToken) {
      clips?.animator.dispose();
      avatar.dispose();
      return;
    }
    clearAvatar();
    scene.add(avatar.scene);
    current = { avatar, record, lod, ...clips };
    refreshSnippet();
    $('talk').disabled = false;
    $('anim-error').hidden = !!clips;
    $('anim-card').hidden = !clips;
    if (clips) {
      buildAnimPanel(clips.set);
      const { animTime } = animParams(loadParams);
      // an earlier URL's freeze ends with a load that asks for none
      if (animTime === null && anim.pausedByUrl) setPaused(false);
      await playClip({ fade: 0 });
      if (animTime !== null) {
        // screenshots: one frozen frame, the Pause button pressed with it
        clips.animator.mixer.setTime(animTime);
        setPaused(true, true);
      } else if (reducedMotion.matches && !anim.startedByHand) {
        // reduced motion: open on a posed frame, the Pause button pressed with it
        clips.animator.mixer.update(0);
        setPaused(true);
      }
    }
    morphNames = [...avatar.morphs.keys()];
    if (!sameAvatar) frame(avatar.scene);
    buildSliders();
    applyWeights();
    face = new FaceExpression(avatar);
    const picked = $('expression').value;
    if (picked !== 'neutral' && picked !== 'custom') setExpression(picked, 0);
    if (talking) setTalking(true);
    showStats(record, lod, avatar, performance.now() - t0);
    if (!interrupted) renderer.compile(scene, camera);
    $('picture').disabled = interrupted;
    setLoading(null);
    requestAnimationFrame(() =>
      requestAnimationFrame(() => {
        if (token === loadToken) document.body.dataset.ready = record.id;
      }),
    );
  }

  const dialog = $('picture-options');
  const link = $('open-png');
  const status = $('picture-status');
  const save = $('save-png');
  let pictureSession = 0;
  $('picture').onclick = () => {
    // A previous encoder can still be running when the dialog reopens.
    pictureSession++;
    clearPicture();
    save.removeAttribute('aria-disabled');
    dialog.showModal();
  };
  function clearPicture() {
    if (!link.hidden) URL.revokeObjectURL(link.href);
    link.hidden = true;
    link.removeAttribute('href');
    status.textContent = '';
  }
  dialog.onclose = () => {
    // The close event is queued and may arrive after a new showModal().
    if (!dialog.open) clearPicture();
  };
  save.onclick = async () => {
    if (save.getAttribute('aria-disabled') === 'true') return;
    const session = pictureSession;
    clearPicture();
    save.setAttribute('aria-disabled', 'true');
    status.textContent = 'Preparing PNG…';
    const filename = `${current.record.id}-${current.animator ? anim.clip : 'pose'}.png`;
    try {
      const png = await picture(renderer, scene, camera, ground, Number($('picture-size').value), $('transparent').checked);
      if (!dialog.open || session !== pictureSession) return;
      link.href = URL.createObjectURL(png);
      link.hidden = false;
      status.textContent = 'PNG ready.';
      // Keep a direct link for mobile browsers that block the download.
      const download = document.createElement('a');
      download.href = link.href;
      download.download = filename;
      download.click();
    } catch {
      if (dialog.open && session === pictureSession) status.textContent = 'Could not save the picture. Try a smaller size.';
    } finally {
      if (session === pictureSession) save.removeAttribute('aria-disabled');
    }
  };

  // ---------- loop ----------

  // Three.js installs its own handlers first, so the renderer is ready again on restore.
  let interrupted = false;
  canvas.addEventListener('webglcontextlost', (event) => {
    event.preventDefault();
    interrupted = true;
    $('context-lost').hidden = false;
    $('picture').disabled = true;
    dialog.close();
  });
  canvas.addEventListener('webglcontextrestored', () => {
    // The old target belonged to the lost context: drop it without disposing.
    environment = null;
    buildEnvironment();
    interrupted = false;
    $('context-lost').hidden = true;
    $('picture').disabled = !current || !$('loading').hidden || !$('error').hidden;
    lastTick = seconds();
  });

  function tick() {
    if (interrupted) return;
    // The display density can change without a resize event.
    const pixelRatio = Math.min(devicePixelRatio, 2);
    if (renderer.getPixelRatio() !== pixelRatio) {
      renderer.setPixelRatio(pixelRatio);
      showPictureSize();
    }
    const now = seconds();
    current?.animator?.update(Math.min(0.1, now - lastTick));
    if (face?.fading) {
      face.update(Math.min(0.1, now - lastTick));
      syncSliders();
    }
    lastTick = now;
    if (talking) talkFrame(now);
    controls.update();
    renderer.render(scene, camera);
  }

  // ---------- wiring ----------

  setLighting('studio');
  $('lighting').addEventListener('change', (e) => setLighting(e.target.value));
  $('reset').addEventListener('click', resetFace);
  $('expression').addEventListener('change', (e) => setExpression(e.target.value));
  $('anim-loop').addEventListener('click', () => {
    anim.loop = !anim.loop;
    $('anim-loop').setAttribute('aria-pressed', String(anim.loop));
    playClip({ restart: true });
  });
  $('anim-inplace').addEventListener('click', () => {
    anim.inPlace = !anim.inPlace;
    $('anim-inplace').setAttribute('aria-pressed', String(anim.inPlace));
    playClip({ restart: true });
  });
  $('anim-pause').addEventListener('click', () => {
    if (anim.paused) anim.startedByHand = true;
    setPaused(!anim.paused);
  });
  $('anim-props').addEventListener('click', () => {
    showProps = !showProps;
    $('anim-props').setAttribute('aria-pressed', String(showProps));
    if (current?.animator && heldFor) holdProps(heldFor);
  });
  $('anim-fade').addEventListener('change', (e) => (anim.fade = Number(e.target.value)));
  $('anim-inplace').setAttribute('aria-pressed', String(anim.inPlace));
  function setAutoRotate(on) {
    controls.autoRotate = on;
    $('rotate').setAttribute('aria-pressed', String(on));
  }

  $('talk').addEventListener('click', () => setTalking(!talking));
  $('rotate').addEventListener('click', () => setAutoRotate(!controls.autoRotate));
  for (const id of ['prev', 'next']) {
    $(id).addEventListener('click', (e) => {
      if (e.metaKey || e.ctrlKey || e.shiftKey) return;
      e.preventDefault();
      navigate($(id).getAttribute('href'));
    });
  }
  $('copy').addEventListener('click', async () => {
    const text = $('snippet').textContent;
    const button = $('copy');
    try {
      await navigator.clipboard.writeText(text);
      button.textContent = 'Copied';
    } catch {
      const range = document.createRange();
      range.selectNodeContents($('snippet'));
      getSelection().removeAllRanges();
      getSelection().addRange(range);
      button.textContent = 'Press Ctrl+C';
    }
    setTimeout(() => (button.textContent = 'Copy'), 1600);
  });
  // Keyboard: arrows step through avatars when the canvas has focus.
  canvas.tabIndex = 0;
  canvas.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      e.preventDefault();
      navigate($(e.key === 'ArrowLeft' ? 'prev' : 'next').getAttribute('href'));
    }
  });

  // For the headless leak check and screenshots.
  window.rocketboxDemo = {
    memory: () => ({ ...renderer.info.memory, programs: renderer.info.programs?.length ?? 0 }),
    current: () => (current ? { id: current.record.id, lod: current.lod } : null),
    animation: () =>
      current?.animator?.current
        ? { clip: anim.clip, skeleton: current.skeleton, time: current.animator.current.time, scale: current.set.scaleFor(current.avatar) }
        : null,
    props: () => held.map(({ hand, grip }) => ({ hand, grip })),
  };

  return {
    /** Shows an avatar; `query` is that URL's search parameters (the page's own when left out). */
    async show(record, lod, query = new URLSearchParams(location.search)) {
      params = query;
      resize();
      renderer.setAnimationLoop(tick);
      if (!params.has('shot') && reducedMotion.matches) setAutoRotate(false);
      buildHeader(record, lod);
      if (shown && shown.record === record && shown.lod === lod && current) return;
      shown = { record, lod };
      await load(record, lod);
    },
    hide() {
      dialog.close();
      renderer.setAnimationLoop(null);
      if (talking) setTalking(false);
    },
  };
}
