#!/usr/bin/env node
// Check the npm package before it is published.
//
//   node scripts/check-package.mjs            all the checks
//   node scripts/check-package.mjs --update   rewrite scripts/package-files.txt from the pack
//   node scripts/check-package.mjs --keep     keep the temporary project and print its path
//
// 1. `npm pack --dry-run` in src/: the file list must equal scripts/package-files.txt.
// 2. `npm pack`, then publint and @arethetypeswrong/cli on the tarball.
// 3. The tarball is installed into an empty project, with `three` (a peer
//    dependency) beside it. There `import { loadAvatar } from 'rocketbox-threejs'`
//    and `require('rocketbox-threejs')` must run in Node, the import must
//    bundle with esbuild, and the types must check under the `nodenext` and
//    the `bundler` module resolution.
//
// The tools (publint, attw, esbuild, TypeScript) and the project's three and
// @types/three come from scripts/package-check/: a package.json with exact
// versions and its package-lock.json, so every run installs the same tree,
// transitive dependencies included. It is installed with
// `npm ci --ignore-scripts`: no install script of a dependency runs.

import { execFileSync } from 'node:child_process';
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SRC = path.join(ROOT, 'src');
const EXPECTED = path.join(ROOT, 'scripts', 'package-files.txt');
export const TOOL_PROJECT = path.join(ROOT, 'scripts', 'package-check');

/** The paths of a file list: one per line, `#` comments and blank lines dropped. */
export function parseFileList(text) {
  return text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line && !line.startsWith('#'));
}

/** What the pack has that the list lacks (`unexpected`) and the other way round (`missing`). */
export function compareFileLists(expected, actual) {
  const want = new Set(expected);
  const got = new Set(actual);
  return {
    unexpected: [...got].filter((f) => !want.has(f)).sort(),
    missing: [...want].filter((f) => !got.has(f)).sort(),
  };
}

/** The lines to print for a comparison; empty when the lists agree. */
export function describeDifference({ unexpected, missing }) {
  return [
    ...unexpected.map((f) => `in the package, not in scripts/package-files.txt: ${f}`),
    ...missing.map((f) => `in scripts/package-files.txt, not in the package: ${f}`),
  ];
}

/** What to print when the lists differ: the differences, then what to do about them. */
export function fileListFailure(difference) {
  const lines = describeDifference(difference);
  if (!lines.length) return [];
  return [
    ...lines,
    '',
    'This is expected when a source file was added, removed or renamed in src/lib/. Then run',
    '  node scripts/check-package.mjs --update',
    'and commit scripts/package-files.txt with the change.',
    'If nothing was meant to change in the package, a file is shipped or left out by mistake:',
    'look at "files" in src/package.json and at the build.',
  ];
}

/** The files written into the consumer project, beside the tool project's package.json and lockfile. */
export function consumerFiles() {
  const tsconfig = (module, moduleResolution) =>
    JSON.stringify(
      {
        compilerOptions: {
          target: 'ES2022',
          lib: ['ES2022', 'DOM'],
          module,
          moduleResolution,
          strict: true,
          noEmit: true,
          skipLibCheck: false,
          types: [],
        },
        files: ['types.ts'],
      },
      null,
      2,
    );
  return {
    'run.mjs': [
      "import { loadAvatar } from 'rocketbox-threejs';",
      "if (typeof loadAvatar !== 'function') throw new Error('loadAvatar is ' + typeof loadAvatar);",
      "console.log('loadAvatar is a function');",
      '',
    ].join('\n'),
    // The package is ESM only, but its exports map resolves through
    // `default`, so Node versions that can require() an ES module (and
    // resolvers that set no `import` condition) find the entry too.
    'require.cjs': [
      "const { loadAvatar } = require('rocketbox-threejs');",
      "if (typeof loadAvatar !== 'function') throw new Error('loadAvatar is ' + typeof loadAvatar);",
      "console.log('loadAvatar is a function');",
      '',
    ].join('\n'),
    // The @ts-expect-error line fails the typecheck if the import resolved
    // without types: an `any` would accept the wrong assignment.
    'types.ts': [
      "import { loadAvatar, type Avatar } from 'rocketbox-threejs';",
      "export const avatar: Promise<Avatar> = loadAvatar('/avatars/Male_Adult_01.mid.glb');",
      '// @ts-expect-error loadAvatar is a function, not a number',
      'export const wrong: number = loadAvatar;',
      '',
    ].join('\n'),
    'tsconfig.node.json': tsconfig('NodeNext', 'NodeNext'),
    'tsconfig.bundler.json': tsconfig('ESNext', 'Bundler'),
  };
}

function run(cmd, args, cwd, { capture = false } = {}) {
  console.log(`$ ${cmd} ${args.join(' ')}`);
  return execFileSync(cmd, args, {
    cwd,
    encoding: 'utf8',
    stdio: capture ? ['ignore', 'pipe', 'inherit'] : 'inherit',
    env: { ...process.env, npm_config_audit: 'false', npm_config_fund: 'false', npm_config_update_notifier: 'false' },
  });
}

function step(title) {
  console.log(`\n== ${title}`);
}

function main(argv) {
  const update = argv.includes('--update');
  const keep = argv.includes('--keep');
  const unknown = argv.filter((a) => !['--update', '--keep'].includes(a));
  if (unknown.length) {
    console.error(`unknown option: ${unknown.join(' ')}`);
    return 2;
  }
  const npm = process.platform === 'win32' ? 'npm.cmd' : 'npm';

  step('File list (npm pack --dry-run)');
  const dry = JSON.parse(run(npm, ['pack', '--dry-run', '--json'], SRC, { capture: true }));
  const actual = dry[0].files.map((f) => f.path).sort();
  if (update) {
    const header = [
      '# The files of the rocketbox-threejs npm package, one per line.',
      '# scripts/check-package.mjs compares `npm pack --dry-run` in src/ with this list;',
      '# `node scripts/check-package.mjs --update` rewrites it.',
    ];
    writeFileSync(EXPECTED, [...header, ...actual, ''].join('\n'));
    console.log(`wrote ${actual.length} paths to scripts/package-files.txt`);
  }
  const lines = fileListFailure(compareFileLists(parseFileList(readFileSync(EXPECTED, 'utf8')), actual));
  if (lines.length) {
    const difference = describeDifference(compareFileLists(parseFileList(readFileSync(EXPECTED, 'utf8')), actual)).length;
    lines.forEach((line, i) => console.error(i < difference ? `  FAIL  ${line}` : line));
    return 1;
  }
  console.log(`  ok    ${actual.length} files, as listed in scripts/package-files.txt`);

  const dir = mkdtempSync(path.join(process.env.RUNNER_TEMP || tmpdir(), 'rocketbox-pack-'));
  try {
    step('Pack');
    const packed = JSON.parse(run(npm, ['pack', '--json', '--pack-destination', dir], SRC, { capture: true }));
    const tarball = path.join(dir, packed[0].filename);
    console.log(`  ok    ${packed[0].filename}, ${packed[0].size} bytes packed, ${packed[0].unpackedSize} unpacked`);

    step('Install the tools and an empty project from scripts/package-check (npm ci --ignore-scripts)');
    const project = path.join(dir, 'consumer');
    mkdirSync(project);
    for (const name of ['package.json', 'package-lock.json']) copyFileSync(path.join(TOOL_PROJECT, name), path.join(project, name));
    for (const [name, text] of Object.entries(consumerFiles())) writeFileSync(path.join(project, name), text);
    run(npm, ['ci', '--ignore-scripts'], project);
    const tool = (name) => path.join(project, 'node_modules', '.bin', process.platform === 'win32' ? `${name}.cmd` : name);

    step('publint');
    run(tool('publint'), ['--strict', tarball], project);

    // The package is ESM only, so the one resolution attw may not flag is
    // `require` from CommonJS under node16; `--profile esm-only` leaves it out.
    step('@arethetypeswrong/cli');
    run(tool('attw'), ['--profile', 'esm-only', tarball], project);

    // The library has no dependencies of its own and its peers are already
    // there, so this adds the one package and resolves nothing else.
    step('Install the tarball into the project');
    run(npm, ['install', '--no-save', '--ignore-scripts', tarball], project);

    step('Node ESM: import and run');
    run(process.execPath, ['run.mjs'], project);

    // Relies on the Node from `engines` (>= 22.12), which can require() an ES module.
    step('Node CommonJS: require and run');
    run(process.execPath, ['require.cjs'], project);

    step('Bundler: esbuild');
    run(tool('esbuild'), ['run.mjs', '--bundle', '--format=esm', '--external:three', '--outfile=bundle.mjs', '--log-level=warning'], project);
    run(process.execPath, ['bundle.mjs'], project);

    step('Types: moduleResolution nodenext');
    run(tool('tsc'), ['-p', 'tsconfig.node.json'], project);
    console.log('  ok');

    step('Types: moduleResolution bundler');
    run(tool('tsc'), ['-p', 'tsconfig.bundler.json'], project);
    console.log('  ok');

    console.log('\nThe package is fine.');
    return 0;
  } catch (error) {
    console.error(`\n  FAIL  ${error.message.split('\n')[0]}`);
    return 1;
  } finally {
    if (keep) console.log(`kept ${dir}`);
    else rmSync(dir, { recursive: true, force: true });
  }
}

// Run as a command, not imported. Both paths are resolved: a checkout may sit behind a symlink.
if (process.argv[1] && realpathSync(process.argv[1]) === realpathSync(fileURLToPath(import.meta.url))) {
  process.exitCode = main(process.argv.slice(2));
}
