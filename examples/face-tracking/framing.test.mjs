// node --test examples/face-tracking/framing.test.mjs
//
// The panel is 284 px wide at the top left (260 px plus its padding, 12 px
// from the edge), so its right edge is at 296. The bottom passed in is the
// space kept clear for it: about 228 px of panel, six 13 px shape lines and
// a status line more, 326 in all at a phone's width.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { faceFraming } from './framing.js';

const PANEL = { right: 296, bottom: 326 };
const DESKTOP = { position: [-0.12, 1.66, 1.15], target: [-0.12, 1.62, 0] };

// Where the face lands on screen, in pixels: its centre, the top of the
// hair (0.20 m above the centre), the chin (0.13 m below) and an ear
// (0.10 m to the side), at the framing's distance with a 30° fov.
function project({ position, target }, width, height) {
  const pxPerMetre = height / (2 * Math.tan((15 * Math.PI) / 180) * position[2]);
  const centreX = width / 2 + (0 - target[0]) * pxPerMetre;
  const centreY = height / 2 + (target[1] - 1.62) * pxPerMetre;
  return {
    centreX,
    hairTop: centreY - 0.2 * pxPerMetre,
    chin: centreY + 0.13 * pxPerMetre,
    earLeft: centreX - 0.1 * pxPerMetre,
    earRight: centreX + 0.1 * pxPerMetre,
  };
}

test('the desktop framing is unchanged where the face fits beside the panel', () => {
  assert.deepEqual(faceFraming(1100, 760, PANEL), DESKTOP);
  assert.deepEqual(faceFraming(1440, 900, PANEL), DESKTOP);
  // A tablet in portrait: the face still fits right of the panel.
  assert.deepEqual(faceFraming(768, 1024, PANEL), DESKTOP);
});

test('on a phone the whole face is centred below the panel', () => {
  const framing = faceFraming(390, 844, PANEL);
  assert.equal(framing.position[0], 0);
  assert.equal(framing.target[0], 0);
  const face = project(framing, 390, 844);
  assert.equal(face.centreX, 195);
  assert.ok(face.earLeft > 0, `left ear at ${face.earLeft}`);
  assert.ok(face.earRight < 390, `right ear at ${face.earRight}`);
  assert.ok(face.hairTop >= PANEL.bottom + 12, `hair top at ${face.hairTop}, panel clears to ${PANEL.bottom}`);
  assert.ok(face.chin < 844, `chin at ${face.chin}`);
});

test('a short narrow screen keeps the chin and ears on screen', () => {
  // Too short for the hair to clear the panel as well: the face itself,
  // forehead to chin, still fits under it and between the edges.
  const panel = { right: 296, bottom: 343 };
  const face = project(faceFraming(320, 568, panel), 320, 568);
  assert.equal(face.centreX, 160);
  assert.ok(face.earLeft > 0 && face.earRight < 320, `ears at ${face.earLeft} and ${face.earRight}`);
  assert.ok(face.chin <= 568 - 8, `chin at ${face.chin}`);
});

test('a small phone on its side keeps the face beside the panel', () => {
  // 568 by 320: the face just misses fitting beside the panel, and the
  // space kept clear for the panel is taller than the screen, so there is
  // no room below it either. Beside the panel is where it was visible.
  assert.deepEqual(faceFraming(568, 320, PANEL), DESKTOP);
});
