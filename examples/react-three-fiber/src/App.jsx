import { Canvas, extend, useFrame, useThree } from '@react-three/fiber';
import { useEffect, useRef, useState } from 'react';
import { loadAvatar } from 'rocketbox-threejs';
import { NeutralToneMapping } from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { avatarUrl, CAMERA_FOV, CAMERA_TARGET, cameraPositionForAspect, loadFailureLine } from './framing.js';

extend({ OrbitControls });

// Where the .glb files are served from: ?base=<url>, else VITE_AVATAR_BASE,
// else ./avatars/ (public/avatars/ in this project).
const AVATAR_BASE =
  new URLSearchParams(location.search).get('base') ?? import.meta.env.VITE_AVATAR_BASE ?? './avatars/';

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
    let cancelled = false;
    let loaded = null;
    loadAvatar({ id, lod: 'mid', baseUrl: AVATAR_BASE })
      .then((avatar) => {
        if (cancelled) return avatar.dispose(); // unmounted while loading
        // The alpha-blended hair and lashes are already set up by loadAvatar
        // (its `hair` option, on by default); every clone shares them.
        loaded = avatar;
        setTemplate(avatar);
      })
      .catch((error) => {
        console.error(`Could not load ${id}:`, error);
        if (!cancelled) setFailedUrl(avatarUrl(AVATAR_BASE, id));
      });
    return () => {
      cancelled = true;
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
 * or zoomed away from the framed position, a resize leaves the camera alone.
 */
function Framing() {
  const camera = useThree((state) => state.camera);
  const size = useThree((state) => state.size);
  const framed = useRef(null);
  useEffect(() => {
    const position = cameraPositionForAspect(size.width / size.height);
    const untouched =
      framed.current === null ||
      camera.position.distanceTo({ x: framed.current[0], y: framed.current[1], z: framed.current[2] }) < 1e-6;
    if (untouched) camera.position.set(...position);
    framed.current = position;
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
  const failureLine = loadFailureLine(loadFailures);
  return (
    <>
      <div className="panel">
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
            {failureLine}
          </p>
        )}
      </div>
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
