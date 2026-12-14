// Pure helpers for App.jsx, kept apart so examples/examples.test.mjs can
// check them without a browser.

/** The camera the example has always used, framed for a landscape window. */
export const CAMERA_POSITION = [0.4, 1.6, 3.4];
export const CAMERA_FOV = 35;
/** Where OrbitControls looks: about chest height on the middle person. */
export const CAMERA_TARGET = [0, 1.45, 0];

// The three people stand at x = -0.85, 0 and 0.85; allow 0.35 m past the
// outer two for shoulders and arms, so all of them stay in view.
const HALF_WIDTH = 1.2;

/**
 * Camera position for a window of this aspect ratio (width / height).
 * Landscape keeps CAMERA_POSITION unchanged. A narrower window pulls the
 * camera straight back from the target until HALF_WIDTH fits across the
 * horizontal field of view, so a portrait phone shows all three people
 * head to toe instead of cropping the outer two.
 */
export function cameraPositionForAspect(aspect) {
  if (!Number.isFinite(aspect) || aspect <= 0) return [...CAMERA_POSITION];
  const offset = CAMERA_POSITION.map((value, i) => value - CAMERA_TARGET[i]);
  const distance = Math.hypot(...offset);
  const halfFovTan = Math.tan(((CAMERA_FOV / 2) * Math.PI) / 180);
  const needed = HALF_WIDTH / (halfFovTan * aspect);
  const scale = Math.max(1, needed / distance);
  return CAMERA_TARGET.map((value, i) => value + offset[i] * scale);
}

/** The URL loadAvatar fetches for this id: `<base>/<id>.mid.glb`. */
export function avatarUrl(base, id) {
  const suffix = base.search(/[?#]/);
  const path = suffix < 0 ? base : base.slice(0, suffix);
  const separator = path === '' || path.endsWith('/') ? '' : '/';
  return `${path}${separator}${id}.mid.glb${base.slice(path.length)}`;
}

/**
 * One panel line for the avatar files that failed to load, naming each URL
 * that was tried and the ?base= shortcut that loads them from the site.
 */
export function loadFailureLine(urls) {
  if (urls.length === 0) return null;
  return `Could not load ${urls.join(' and ')}. Add ?base=https://ch-bas.github.io/rocketbox-threejs/ to the page URL, or put the files where the URL points.`;
}
