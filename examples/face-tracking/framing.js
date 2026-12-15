// Where the camera sits for the face, for a viewport and the panel over it.
//
// The avatar is in metres, feet on y = 0, facing +Z, and its face centre is
// at about y = 1.62: the top of the hair is 0.20 m above that, the chin
// 0.13 m below it, and the face is about 0.10 m from its centre to an ear.
//
// On a wide screen the face sits right of the panel, as it always has. When
// that framing would put the face under the panel or off the right edge (a
// phone in portrait), the face is centred below the panel instead, further
// back when that is what it takes to fit the head and shoulders under it.
// That only works when the screen is tall enough for the face under the
// panel at all: a small phone on its side is not, so there the face stays
// beside the panel, as it did before.

const FACE_Y = 1.62;
const CAMERA_Y = 1.66;
const DESKTOP_X = -0.12; // the face sits right of the panel
const DESKTOP_DISTANCE = 1.15;
const MAX_DISTANCE = 1.6;
const HEAD_TOP = 0.2; // above the face centre
const CHIN = 0.13; // below it
const SHOULDERS = 0.15; // below the chin, kept in frame under the panel
const FACE_HALF = 0.1; // centre to ear
const HAIR_HALF = 0.11;
const TAN_HALF_FOV = Math.tan((15 * Math.PI) / 180); // the camera's 30° fov

/**
 * @param {number} width viewport width in pixels
 * @param {number} height viewport height in pixels
 * @param {{ right: number, bottom: number }} panel the panel's right edge,
 *   and the bottom of the space to keep clear for it (its own bottom, plus
 *   room for the shape list that appears under the buttons), in pixels
 * @returns {{ position: number[], target: number[] }} camera position and
 *   orbit target, in metres
 */
export function faceFraming(width, height, panel) {
  const pxPerMetre = height / (2 * TAN_HALF_FOV * DESKTOP_DISTANCE);
  const desktopCentreX = width / 2 + -DESKTOP_X * pxPerMetre;
  const faceHalfPx = FACE_HALF * pxPerMetre;
  const besidePanel = {
    position: [DESKTOP_X, CAMERA_Y, DESKTOP_DISTANCE],
    target: [DESKTOP_X, FACE_Y, 0],
  };
  if (desktopCentreX - faceHalfPx > panel.right + 8 && desktopCentreX + faceHalfPx < width - 8) {
    return besidePanel;
  }

  // Below the panel needs room for the face itself, hair to chin, even at
  // the furthest distance. Without it (568 by 320, where the space kept
  // clear for the panel is taller than the screen) centring below would
  // leave half the face under the panel, so stay beside it instead.
  const minPxPerMetre = height / (2 * TAN_HALF_FOV * MAX_DISTANCE);
  if (height - panel.bottom < (HEAD_TOP + CHIN) * minPxPerMetre) {
    return besidePanel;
  }

  // Below the panel: fit the head and shoulders in the height left under it
  // and the hair in the width, never closer than the desktop framing and
  // never so far back that the face is lost.
  const belowPanel = height - panel.bottom - 24;
  const fitPxPerMetre = Math.min(
    pxPerMetre,
    belowPanel / (HEAD_TOP + CHIN + SHOULDERS),
    (width / 2 - 8) / HAIR_HALF,
  );
  const narrowPxPerMetre = Math.max(fitPxPerMetre, minPxPerMetre);
  const distance = height / (2 * TAN_HALF_FOV * narrowPxPerMetre);

  // The top of the hair just below the panel, unless the screen is too short
  // for that and the chin would leave the bottom: then the chin wins.
  const centreY = Math.min(
    panel.bottom + 12 + HEAD_TOP * narrowPxPerMetre,
    height - 8 - CHIN * narrowPxPerMetre,
  );
  const lift = (centreY - height / 2) / narrowPxPerMetre;
  return {
    position: [0, CAMERA_Y + lift, distance],
    target: [0, FACE_Y + lift, 0],
  };
}
