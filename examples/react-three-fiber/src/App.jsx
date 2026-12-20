import { Canvas, extend, useFrame, useThree } from '@react-three/fiber';
import { useEffect, useRef, useState } from 'react';
import { avatarUrl, loadAvatar } from 'rocketbox-threejs';
import { NeutralToneMapping } from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import {
  BASE_HINT,
  CAMERA_FOV,
  CAMERA_TARGET,
  cameraDistanceForAspect,
  cameraPositionForAspect,
  loadFailureLine,
} from './framing.js';

extend({ OrbitControls });

// Where the .glb files are served from: ?base=<url>, else VITE_AVATAR_BASE,
// else ./avatars/ (public/avatars/ in this project).
const BASE_PARAM = new URLSearchParams(location.search).get('base');
const AVATAR_BASE = BASE_PARAM ?? import.meta.env.VITE_AVATAR_BASE ?? './avatars/';

/**
 * Loads one avatar file and keeps it as a template: it is never shown, only
 * cloned. Disposed when the component using the hook unmounts (or the id
 * changes). Clones share its GPU data, which is freed when the last user,
 * template or clone, is disposed, so the order does not matter.
 */
function useAvatarTemplate(id) {
  const [template, setTemplate] = useState(null);
  const [failedUrl, setFailedUrl] = useState(null);
  useEffect(() => {
    // Aborted on unmount or a new id: the download stops, and loadAvatar
    // frees whatever arrives after the abort.
    const abort = new AbortController();
    let loaded = null;
    loadAvatar({ id, lod: 'mid', baseUrl: AVATAR_BASE }, { signal: abort.signal })
      .then((avatar) => {
        if (abort.signal.aborted) return avatar.dispose(); // finished just as it was cancelled
        // The alpha-blended hair and lashes are already set up by loadAvatar
        // (its `hair` option, on by default); every clone shares them.
        loaded = avatar;
        setTemplate(avatar);
      })
      .catch((error) => {
        if (abort.signal.aborted) return; // cancelled, not failed
        console.error(`Could not load ${id}:`, error);
        setFailedUrl(avatarUrl({ id, lod: 'mid', baseUrl: AVATAR_BASE }));
      });
    return () => {
      abort.abort();
      loaded?.dispose();
      setTemplate(null);
      setFailedUrl(null);
    };
  }, [id]);
  return { template, failedUrl };
}

/** One copy of a template: its own bones and face weights, shared GPU data. */
function Person({ template, position, smile, jawOpen, blinkOffset }) {
  const [avatar, setAvatar] = useState(null);

  // Clone in an effect, not in useMemo: StrictMode runs effects twice, and the
  // cleanup must dispose exactly the copy that effect made.
  useEffect(() => {
    const copy = template.clone();
    setAvatar(copy);
    return () => copy.dispose();
  }, [template]);

  // Face shapes from React state.
  useEffect(() => {
    if (!avatar) return;
    avatar.setMorph('AK_44_MouthSmileLeft', smile);
    avatar.setMorph('AK_45_MouthSmileRight', smile);
    avatar.setMorph('AK_25_JawOpen', jawOpen);
  }, [avatar, smile, jawOpen]);

  // Per-frame motion (a blink) goes through useFrame, not state.
  useFrame(({ clock }) => {
    if (!avatar) return;
    const phase = (clock.elapsedTime + blinkOffset) % 4;
    const blink = phase < 0.15 ? Math.sin((phase / 0.15) * Math.PI) : 0;
    avatar.setMorph('AK_09_EyeBlinkLeft', blink);
    avatar.setMorph('AK_10_EyeBlinkRight', blink);
  });

  // dispose={null}: the Avatar frees its own resources (shared with the other
  // copies), so React Three Fiber must not dispose them on unmount.
  return avatar ? <primitive object={avatar.scene} position={position} dispose={null} /> : null;
}

function People({ smile, jawOpen, onLoadFailures }) {
  const { template: female, failedUrl: femaleFailedUrl } = useAvatarTemplate('Female_Adult_01');
  const { template: male, failedUrl: maleFailedUrl } = useAvatarTemplate('Male_Adult_01');
  useEffect(() => {
    if (female && male) document.body.dataset.ready = 'true';
  }, [female, male]);
  // The panel lives outside the Canvas, so report the failures up to App.
  useEffect(() => {
    onLoadFailures([femaleFailedUrl, maleFailedUrl].filter(Boolean));
  }, [femaleFailedUrl, maleFailedUrl, onLoadFailures]);
  useEffect(() => () => onLoadFailures([]), [onLoadFailures]);
  return (
    <>
      {female && <Person template={female} position={[-0.85, 0, -0.3]} smile={smile} jawOpen={jawOpen} blinkOffset={0} />}
      {male && <Person template={male} position={[0, 0, 0]} smile={smile} jawOpen={jawOpen} blinkOffset={1.3} />}
      {female && <Person template={female} position={[0.85, 0, -0.3]} smile={smile} jawOpen={jawOpen} blinkOffset={2.1} />}
    </>
  );
}

function Orbit() {
  const { camera, gl } = useThree();
  const controls = useRef(null);
  useFrame(() => controls.current?.update());
  return <orbitControls ref={controls} args={[camera, gl.domElement]} target={CAMERA_TARGET} />;
}

/**
 * Keeps all three people in view when the window is portrait: the camera
 * pulls back by aspect ratio (see framing.js). Once the visitor has orbited
 * or zoomed away from the framed position, a resize keeps their angle and
 * only scales the distance by the change in framing, so rotating a phone
 * from portrait to landscape does not leave the people tiny.
 */
function Framing() {
  const camera = useThree((state) => state.camera);
  const size = useThree((state) => state.size);
  const framed = useRef(null);
  const framedAspect = useRef(null);
  useEffect(() => {
    const aspect = size.width / size.height;
    const position = cameraPositionForAspect(aspect);
    const untouched =
      framed.current === null ||
      camera.position.distanceTo({ x: framed.current[0], y: framed.current[1], z: framed.current[2] }) < 1e-6;
    if (untouched) {
      camera.position.set(...position);
    } else if (framedAspect.current !== null) {
      const scale = cameraDistanceForAspect(aspect) / cameraDistanceForAspect(framedAspect.current);
      if (scale !== 1) {
        camera.position.set(
          ...CAMERA_TARGET.map((value, i) => value + (camera.position.getComponent(i) - value) * scale),
        );
      }
    }
    framed.current = position;
    framedAspect.current = aspect;
  }, [camera, size]);
  return null;
}

/** Puts the renderer's GPU memory counts on window.__exampleInfo, to check that unmounting frees them. */
function Stats() {
  const gl = useThree((state) => state.gl);
  useFrame(() => {
    window.__exampleInfo = { ...gl.info.memory };
  });
  return null;
}

export function App() {
  const [smile, setSmile] = useState(0.7);
  const [jawOpen, setJawOpen] = useState(0.15);
  const [shown, setShown] = useState(true);
  const [loadFailures, setLoadFailures] = useState([]);
  const failureLine = loadFailureLine(loadFailures, BASE_PARAM !== null);
  return (
    <>
      <main className="panel">
        <h1>Rocketbox avatars: React Three Fiber</h1>
        <label>
          Smile <input type="range" min="0" max="1" step="0.01" value={smile} onChange={(e) => setSmile(Number(e.target.value))} />
        </label>
        <label>
          Jaw open <input type="range" min="0" max="1" step="0.01" value={jawOpen} onChange={(e) => setJawOpen(Number(e.target.value))} />
        </label>
        <label>
          <input id="shown" type="checkbox" checked={shown} onChange={(e) => setShown(e.target.checked)} /> Show the people (unchecked:
          everything is disposed)
        </label>
        {failureLine && (
          <p className="error" role="alert">
            {failureLine.split(BASE_HINT).flatMap((part, i, parts) =>
              i < parts.length - 1 ? [part, <code key={i}>{BASE_HINT}</code>] : [part],
            )}
          </p>
        )}
        <p className="back">
          <a href="https://ch-bas.github.io/rocketbox-threejs/">rocketbox-threejs demo</a> ·{' '}
          <a href="https://github.com/ch-bas/rocketbox-threejs/tree/main/examples/react-three-fiber">Source</a>
        </p>
      </main>
      <Canvas
        camera={{ position: cameraPositionForAspect(innerWidth / innerHeight), fov: CAMERA_FOV }}
        onCreated={({ gl }) => {
          gl.toneMapping = NeutralToneMapping;
        }}
      >
        <color attach="background" args={['#1f232b']} />
        <hemisphereLight args={['#ffffff', '#40444c', 1.6]} />
        <directionalLight position={[1, 3, 2]} intensity={2.2} />
        <directionalLight position={[-2, 2, -2]} intensity={0.8} />
        {shown && <People smile={smile} jawOpen={jawOpen} onLoadFailures={setLoadFailures} />}
        <Framing />
        <Orbit />
        <Stats />
      </Canvas>
    </>
  );
}
