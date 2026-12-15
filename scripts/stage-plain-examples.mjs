// Set the avatar base in the staged plain examples after copying them.
// Usage: node scripts/stage-plain-examples.mjs <dist>

import { readFileSync, realpathSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const examples = ['plain-html/index.html', 'face-tracking/main.js'];
// Match only the local default, keeping the query override and quote style.
const declaration = /^([ \t]*const AVATAR_BASE = new URLSearchParams\(location\.search\)\.get\('base'\) \?\? )(['"])\.\/avatars\/\2;(?=\r?$)/gm;

// Validate both copies before writing either. The inputs under examples/ stay
// untouched; only the staged defaults move to the root of the Pages site.
export function stagePlainExamples(dist) {
  const staged = examples.map((example) => {
    const path = join(dist, 'examples', example);
    const html = readFileSync(path, 'utf8');
    const matches = [...html.matchAll(declaration)];
    if (matches.length !== 1) {
      throw new Error(`${path}: expected exactly one AVATAR_BASE default, found ${matches.length}`);
    }
    return [path, html.replace(declaration, '$1$2../../$2;')];
  });
  for (const [path, contents] of staged) writeFileSync(path, contents);
}

if (process.argv[1] && realpathSync(process.argv[1]) === realpathSync(fileURLToPath(import.meta.url))) {
  if (process.argv.length !== 3) throw new Error('Usage: node scripts/stage-plain-examples.mjs <dist>');
  stagePlainExamples(process.argv[2]);
}
