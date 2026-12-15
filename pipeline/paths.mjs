// Guards for names and paths that come from data files (avatars.json,
// report.json) or the command line, so a bad entry can never read or write
// outside cache/ or out/.

import { realpathSync } from 'node:fs';
import { isAbsolute, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const ID = /^[\w-]+$/;

/** Throws unless `id` is a plain avatar id: letters, digits, `_` and `-`. */
export function checkId(id, what = 'avatar id') {
  if (typeof id !== 'string' || !ID.test(id)) throw new Error(`invalid ${what}: ${JSON.stringify(id)}`);
  return id;
}

/** `path` resolved, after checking that it stays inside `root`. */
export function inside(root, ...parts) {
  const full = resolve(root, ...parts);
  const rel = relative(root, full);
  if (rel === '' || rel === '..' || rel.startsWith(`..${sep}`) || isAbsolute(rel)) {
    throw new Error(`path escapes ${root}: ${parts.join('/')}`);
  }
  return full;
}

/**
 * True when the module at `moduleUrl` is the script Node was started with.
 * Both paths are resolved, so a checkout or script reached through a symlink
 * still runs instead of silently exiting 0.
 */
export function isMain(moduleUrl) {
  if (!process.argv[1]) return false;
  try {
    return realpathSync(process.argv[1]) === realpathSync(fileURLToPath(moduleUrl));
  } catch {
    return false;
  }
}
