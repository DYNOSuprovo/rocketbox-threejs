// PNG tEXt uses a big-endian length and a CRC-32 over the type and data.
function textChunk(key, value) {
  const data = new TextEncoder().encode(`tEXt${key}\0${value}`);
  const chunk = new Uint8Array(data.length + 8);
  const view = new DataView(chunk.buffer);
  view.setUint32(0, data.length - 4);
  chunk.set(data, 4);
  let crc = -1;
  for (const byte of data) {
    crc ^= byte;
    for (let bit = 0; bit < 8; bit++) crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0);
  }
  view.setUint32(data.length + 4, ~crc);
  return chunk;
}

export async function picture(renderer, scene, camera, ground, size, transparent) {
  const canvas = renderer.domElement;
  const { width, height } = canvas;
  const ratio = renderer.getPixelRatio();
  const background = scene.background;
  const visible = ground.visible;
  const alpha = renderer.getClearAlpha();
  let snapshot;
  try {
    if (size) {
      const scale = size / Math.max(width, height);
      renderer.setDrawingBufferSize(Math.max(1, Math.round(width * scale)), Math.max(1, Math.round(height * scale)), 1);
    }
    if (transparent) {
      scene.background = null;
      ground.visible = false;
      renderer.setClearAlpha(0);
    }
    renderer.render(scene, camera);
    // Snapshot before the browser clears the buffer. Restore before awaiting encoding.
    snapshot = new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
  } finally {
    scene.background = background;
    ground.visible = visible;
    renderer.setClearAlpha(alpha);
    if (size) renderer.setDrawingBufferSize(canvas.clientWidth, canvas.clientHeight, ratio);
    renderer.render(scene, camera);
  }
  const png = await snapshot;
  if (!png) throw new Error('PNG encoding failed');
  // IEND is always the final 12 bytes.
  return new Blob([
    png.slice(0, -12),
    textChunk('Copyright', 'Microsoft Rocketbox, MIT License'),
    textChunk('Software', 'rocketbox-threejs'),
    png.slice(-12),
  ], { type: 'image/png' });
}
