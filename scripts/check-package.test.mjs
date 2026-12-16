// node --test scripts/check-package.test.mjs
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, symlinkSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { TOOL_PROJECT, compareFileLists, consumerFiles, describeDifference, fileListFailure, parseFileList } from './check-package.mjs';

test('parseFileList drops comments, blank lines and trailing spaces', () => {
  assert.deepEqual(parseFileList('# the files\n\nLICENSE\r\ndist/index.js  \n  # more\npackage.json\n'), [
    'LICENSE',
    'dist/index.js',
    'package.json',
  ]);
});

test('equal lists give no difference, whatever the order', () => {
  const diff = compareFileLists(['a.js', 'b.js'], ['b.js', 'a.js']);
  assert.deepEqual(diff, { unexpected: [], missing: [] });
  assert.deepEqual(describeDifference(diff), []);
});

test('a stray file in the package is reported', () => {
  const diff = compareFileLists(['dist/index.js'], ['dist/index.js', 'test/fixture.ts', 'dist/a.test.js']);
  assert.deepEqual(diff, { unexpected: ['dist/a.test.js', 'test/fixture.ts'], missing: [] });
  assert.deepEqual(describeDifference(diff), [
    'in the package, not in scripts/package-files.txt: dist/a.test.js',
    'in the package, not in scripts/package-files.txt: test/fixture.ts',
  ]);
});

test('a file the package lost is reported', () => {
  const diff = compareFileLists(['dist/index.js', 'dist/index.d.ts'], ['dist/index.js']);
  assert.deepEqual(diff, { unexpected: [], missing: ['dist/index.d.ts'] });
  assert.match(describeDifference(diff)[0], /not in the package: dist\/index\.d\.ts$/);
});

test('the file-list failure says what to run and that a new source file makes it expected', () => {
  assert.deepEqual(fileListFailure({ unexpected: [], missing: [] }), []);
  const text = fileListFailure(compareFileLists(['dist/index.js'], ['dist/index.js', 'dist/new.js', 'lib/new.ts'])).join('\n');
  assert.match(text, /in the package, not in scripts\/package-files\.txt: dist\/new\.js/);
  assert.match(text, /expected when a source file was added, removed or renamed in src\/lib\//);
  assert.match(text, /^ {2}node scripts\/check-package\.mjs --update$/m);
  assert.match(text, /commit scripts\/package-files\.txt/);
});

test('the tool project pins exact versions, and its lockfile holds the same ones', () => {
  const pkg = JSON.parse(readFileSync(path.join(TOOL_PROJECT, 'package.json'), 'utf8'));
  const lock = JSON.parse(readFileSync(path.join(TOOL_PROJECT, 'package-lock.json'), 'utf8'));
  const all = { ...pkg.dependencies, ...pkg.devDependencies };
  assert.deepEqual(Object.keys(all).sort(), ['@arethetypeswrong/cli', '@types/three', 'esbuild', 'publint', 'three', 'typescript']);
  for (const [name, version] of Object.entries(all)) {
    assert.match(version, /^\d+\.\d+\.\d+$/, `${name} is pinned`);
    assert.equal(lock.packages[`node_modules/${name}`]?.version, version, `${name} in the lockfile`);
  }
  assert.deepEqual({ ...lock.packages[''].dependencies, ...lock.packages[''].devDependencies }, all, 'the lockfile was made from this package.json');
  assert.equal(all['rocketbox-threejs'], undefined, 'the library comes from the tarball');
  for (const [where, entry] of Object.entries(lock.packages)) {
    if (where) assert.match(entry.resolved ?? '', /^https:\/\/registry\.npmjs\.org\//, `${where} comes from the npm registry`);
    if (where) assert.ok(entry.integrity, `${where} has an integrity hash`);
  }
});

test('the consumer files import loadAvatar by the package name and check its types strictly', () => {
  const files = consumerFiles();
  assert.deepEqual(Object.keys(files), ['run.mjs', 'require.cjs', 'types.ts', 'tsconfig.node.json', 'tsconfig.bundler.json']);
  for (const name of ['run.mjs', 'types.ts']) assert.match(files[name], /import \{ loadAvatar.*\} from 'rocketbox-threejs';/);
  assert.match(files['require.cjs'], /const \{ loadAvatar \} = require\('rocketbox-threejs'\);/);
  assert.match(files['types.ts'], /@ts-expect-error/);
  assert.equal(JSON.parse(files['tsconfig.node.json']).compilerOptions.moduleResolution, 'NodeNext');
  assert.equal(JSON.parse(files['tsconfig.bundler.json']).compilerOptions.moduleResolution, 'Bundler');
  assert.equal(JSON.parse(files['tsconfig.bundler.json']).compilerOptions.skipLibCheck, false);
});

test('the package entry resolves through default, so require() finds it too', () => {
  const pkg = JSON.parse(readFileSync(new URL('../src/package.json', import.meta.url), 'utf8'));
  assert.deepEqual(Object.keys(pkg.exports['.']), ['types', 'default']);
  assert.equal(pkg.exports['.'].default, './dist/index.js');
});

test('the command runs when started through a symlinked path', () => {
  const dir = mkdtempSync(path.join(tmpdir(), 'linked-scripts-'));
  try {
    symlinkSync(path.dirname(fileURLToPath(import.meta.url)), path.join(dir, 'scripts'), 'dir');
    const res = spawnSync(process.execPath, [path.join(dir, 'scripts', 'check-package.mjs'), '--no-such-option'], { encoding: 'utf8' });
    assert.equal(res.status, 2, 'a silent exit 0 would mean nothing was checked');
    assert.match(res.stderr, /unknown option: --no-such-option/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
