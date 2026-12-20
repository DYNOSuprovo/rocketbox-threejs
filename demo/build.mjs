// The demo's production build, strict: `npm run demo:build`.
//
//   node demo/build.mjs [--base <path>]
//
// Builds the demo into dist/ like `vite build demo`, and exits 1 when the
// build fails or when Vite warned that something the page needs is missing.
// Vite stops on a module it cannot find and on a named import the module does
// not export, but only warns (exit 0) about a member of a namespace import
// that is not there (`THREE.Gone` after `import * as THREE`: "will always be
// undefined") and about a file a stylesheet points at that it cannot find.
// Both break the page, so here they fail the build.
//
// Every other warning is advice (a chunk over build.chunkSizeWarningLimit,
// for one): it is printed, on GitHub Actions as a warning annotation too, and
// the build passes.

import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { stripVTControlCharacters } from 'node:util';
import { build, createLogger } from 'vite';
import { isMain } from '../pipeline/paths.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));

// Rolldown's codes for a name or a module that is not there, and Vite's
// message for a file it could not find (a stylesheet's url(), an HTML asset).
const BROKEN = [/^\[(IMPORT_IS_UNDEFINED|MISSING_EXPORT|UNRESOLVED_IMPORT|UNRESOLVED_ENTRY)\]/, /didn't resolve at build time/];

/** True for a warning that means the built page is broken: something it needs is missing. */
export const breaksTheBuild = (warning) => BROKEN.some((kind) => kind.test(warning));

/** A GitHub Actions warning annotation for a warning's text: one line, its data escaped. */
export function annotation(text) {
  const data = text.trim().replace(/%/g, '%25').replace(/\r/g, '%0D').replace(/\n/g, '%0A');
  return `::warning title=Demo build::${data}`;
}

/**
 * Runs `vite build` with the given inline config and collects the warnings it
 * logs (plain text, in order): all of them in `warnings`, split into `broken`
 * (see breaksTheBuild) and `advisory`. Rejects when the build itself fails.
 */
export async function strictBuild(inline = {}) {
  const logger = createLogger(inline.logLevel ?? 'info');
  const warnings = [];
  const note = (message) => warnings.push(stripVTControlCharacters(String(message)).trim());
  const { warn, warnOnce } = logger;
  logger.warn = (message, options) => {
    note(message);
    warn(message, options);
  };
  logger.warnOnce = (message, options) => {
    if (!warnings.includes(stripVTControlCharacters(String(message)).trim())) note(message);
    warnOnce(message, options);
  };
  await build({ ...inline, customLogger: logger });
  return { warnings, broken: warnings.filter(breaksTheBuild), advisory: warnings.filter((w) => !breaksTheBuild(w)) };
}

/** `--base <path>` or `--base=<path>` (as `vite build --base`), nothing else. */
export function parseArgs(argv) {
  const args = { base: null };
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === '--base' && argv[i + 1] !== undefined) args.base = argv[++i];
    else if (argv[i].startsWith('--base=')) args.base = argv[i].slice('--base='.length);
    else throw new Error(`unknown argument ${argv[i]}`);
  }
  return args;
}

async function main() {
  const { base } = parseArgs(process.argv.slice(2));
  const { broken, advisory } = await strictBuild({
    root: HERE,
    configFile: join(HERE, 'vite.config.js'),
    ...(base === null ? {} : { base }),
  });
  if (process.env.GITHUB_ACTIONS === 'true') for (const w of advisory) console.log(annotation(w));
  if (broken.length) {
    console.error(`\nThe demo built, but ${broken.length === 1 ? 'a warning says' : `${broken.length} warnings say`} something it needs is missing; that fails this build:`);
    for (const w of broken) console.error(`\n${w}`);
    process.exit(1);
  }
}

if (isMain(import.meta.url)) {
  main().catch((err) => {
    console.error(err);
    process.exit(1);
  });
}
