// The Rocketbox licence notice, shared by every script that writes or packs
// a .glb: the avatars (build.mjs), the clip sets (build-anims.mjs) and the
// release packager (package.mjs), which refuses a file without it. The MIT
// licence asks for the notice in every copy, so it travels inside each file
// (asset.copyright), not only in the zip next to it.

export const COPYRIGHT = 'Copyright (c) 2020 Microsoft. Microsoft Rocketbox, MIT License';
export const LICENSE = 'MIT (see LICENSE-ROCKETBOX.md)';

/** The asset.copyright of a .glb's JSON chunk, or null when it has none. */
export function glbCopyright(data) {
  // Header (magic, version, length), then the JSON chunk (length, type).
  if (data.length < 20 || data.toString('ascii', 0, 4) !== 'glTF') return null;
  const chunkLength = data.readUInt32LE(12);
  if (data.toString('ascii', 16, 20) !== 'JSON' || 20 + chunkLength > data.length) return null;
  try {
    return JSON.parse(data.toString('utf8', 20, 20 + chunkLength))?.asset?.copyright ?? null;
  } catch {
    return null;
  }
}

/**
 * Why the .glb may not be packed, or null when it carries the notice. The
 * match is exact, so a notice that is there but differs is printed as found;
 * `rebuild` names the command that writes the file again.
 */
export function copyrightProblem(name, data, rebuild) {
  const found = glbCopyright(data);
  if (found === COPYRIGHT) return null;
  const what = found === null
    ? `has no asset.copyright notice ("${COPYRIGHT}")`
    : `has asset.copyright ${JSON.stringify(found)}, not the Rocketbox notice ("${COPYRIGHT}")`;
  return `${name} ${what}: run \`${rebuild}\` before packaging`;
}

/** Throws unless the .glb carries the Rocketbox copyright notice. */
export function requireCopyright(name, data, rebuild) {
  const problem = copyrightProblem(name, data, rebuild);
  if (problem) throw new Error(problem);
}
