// Pure helpers for App.jsx, kept apart so examples/examples.test.mjs can
// check them without a browser.

/** The camera the example has always used, framed for a landscape window. */
export const CAMERA_POSITION = [0.4, 1.6, 3.4];
export const CAMERA_FOV = 35;
/** Where OrbitControls looks: about chest height on the middle person. */
export const CAMERA_TARGET = [0, 1.45, 0];

// The three people stand at x = -0.85, 0 and 0.85 in the A-pose, so the
// outer hands reach about 1.4 m from the centre; allow a little past them
// so all of them stay in view.
const HALF_WIDTH = 1.5;

/**
 * How far from the target the camera sits for a window of this aspect ratio
 * (width / height): the usual distance in landscape, further back in a
 * narrower window until HALF_WIDTH fits across the horizontal field of view.
 */
export function cameraDistanceForAspect(aspect) {
  const offset = CAMERA_POSITION.map((value, i) => value - CAMERA_TARGET[i]);
  const distance = Math.hypot(...offset);
  if (!Number.isFinite(aspect) || aspect <= 0) return distance;
  const halfFovTan = Math.tan(((CAMERA_FOV / 2) * Math.PI) / 180);
  return Math.max(distance, HALF_WIDTH / (halfFovTan * aspect));
}

/**
 * Camera position for a window of this aspect ratio (width / height).
 * Landscape keeps CAMERA_POSITION unchanged. A narrower window pulls the
 * camera straight back from the target, so a portrait phone shows all three
 * people head to toe instead of cropping the outer two.
 */
export function cameraPositionForAspect(aspect) {
  const offset = CAMERA_POSITION.map((value, i) => value - CAMERA_TARGET[i]);
  const scale = cameraDistanceForAspect(aspect) / Math.hypot(...offset);
  return CAMERA_TARGET.map((value, i) => value + offset[i] * scale);
}

/** The ?base= value that loads the avatars from the project site. */
export const BASE_HINT = '?base=https://ch-bas.github.io/rocketbox-threejs/';

/**
 * One panel line for the avatar files that failed to load, naming each URL
 * that was tried and the ?base= shortcut that loads them from the site. When
 * the page URL already has a ?base=, the hint is to check that address
 * instead of adding another one.
 */
export function loadFailureLine(urls, hasBase = false) {
  if (urls.length === 0) return null;
  const hint = hasBase
    ? 'Check the address, or put the files where the URL points.'
    : `Add ${BASE_HINT} to the page URL, or put the files where the URL points.`;
  return `Could not load ${urls.join(' and ')}. ${hint}`;
}
