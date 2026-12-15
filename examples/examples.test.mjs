// node --test examples/examples.test.mjs
//
// The three Vite examples must run from a fresh clone (`npm install && npm
// run dev`, with rocketbox-threejs from npm), and must still build on the
// repository's own loader for the site (`--mode source`). Reads files only:
// no install, no network.

import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';

const here = import.meta.dirname;
const VITE_EXAMPLES = ['vite-library', 'react-three-fiber', 'react-avatar-table'];
const read = (...parts) => readFileSync(join(here, ...parts), 'utf8');

for (const name of VITE_EXAMPLES) {
  const pkg = JSON.parse(read(name, 'package.json'));
  const lock = JSON.parse(read(name, 'package-lock.json'));
  const wanted = pkg.dependencies['rocketbox-threejs'];

  test(`${name}: depends on a published rocketbox-threejs, not on a folder`, () => {
    assert.match(wanted, /^\d+\.\d+\.\d+$/, `package.json asks for "${wanted}"`);
  });

  test(`${name}: the lockfile installs that version from the npm registry`, () => {
    assert.equal(lock.packages[''].dependencies['rocketbox-threejs'], wanted);
    const entry = lock.packages['node_modules/rocketbox-threejs'];
    assert.ok(entry, 'no node_modules/rocketbox-threejs entry');
    assert.equal(entry.link, undefined, 'the lockfile links a folder');
    assert.equal(entry.version, wanted);
    assert.match(entry.resolved, /^https:\/\/registry\.npmjs\.org\/rocketbox-threejs\//);
    const folders = Object.keys(lock.packages).filter((key) => key !== '' && !key.startsWith('node_modules/'));
    assert.deepEqual(folders, [], 'the lockfile names folders outside node_modules');
  });

  test(`${name}: source mode points rocketbox-threejs at src/lib/index.ts`, async () => {
    assert.equal(pkg.scripts['dev:source'], 'vite --mode source');
    assert.match(pkg.scripts['build:source'], /vite build --mode source$/);
    const config = read(name, 'vite.config.js');
    assert.match(config, /mode !== 'source'/);
    assert.match(config, /'\.\.\/\.\.\/src\/lib\/index\.ts'/);
    // the file the alias names exists
    read('..', 'src', 'lib', 'index.ts');
  });
}

test('the Pages workflow builds every Vite example in source mode', () => {
  const workflow = read('..', '.github', 'workflows', 'pages.yml');
  const loop = workflow.match(/for name in ([a-z -]+); do\n\s+\(\n\s+cd "examples\/\$name"\n[\s\S]*?\n\s+\)\n/);
  assert.ok(loop, 'the loop over the Vite examples was not found');
  assert.deepEqual(loop[1].split(' ').sort(), [...VITE_EXAMPLES].sort());
  assert.match(loop[0], /npx vite build [^\n]*--mode source/);
});

test('CI runs this file and builds every Vite example both ways', () => {
  const ci = read('..', '.github', 'workflows', 'ci.yml');
  assert.match(ci, /node --test examples\/examples\.test\.mjs/);
  const matrix = ci.match(/example: \[([a-z, -]+)\]/);
  assert.ok(matrix, 'no matrix over the examples');
  assert.deepEqual(matrix[1].split(', ').sort(), [...VITE_EXAMPLES].sort());
  assert.match(ci, /working-directory: examples\/\$\{\{ matrix\.example \}\}/);
  for (const command of ['npm ci --no-audit --no-fund', 'npm run build', 'npm run build:source']) {
    assert.match(ci, new RegExp(`run: ${command}\n`), `CI does not run "${command}"`);
  }
  // the name branch protection requires
  assert.match(ci, /name: Library \(typecheck, test, build\)\n/);
});

test('Dependabot watches the three examples and leaves the rocketbox-threejs pin alone', () => {
  const dependabot = read('..', '.github', 'dependabot.yml');
  assert.doesNotMatch(dependabot, /file:\.\.\/\.\.\/src/);
  for (const name of VITE_EXAMPLES) {
    const entry = dependabot.split('- package-ecosystem:').find((block) => block.includes(`directory: /examples/${name}\n`));
    assert.ok(entry, `no entry for examples/${name}`);
    assert.match(entry, /ignore:\n(\s+#[^\n]*\n)*\s+- dependency-name: rocketbox-threejs\n/, `examples/${name} does not ignore rocketbox-threejs`);
  }
});

test('Dependabot watches every example with a lockfile', () => {
  const dependabot = read('..', '.github', 'dependabot.yml');
  const withLockfile = readdirSync(here, { withFileTypes: true })
    .filter((entry) => entry.isDirectory() && existsSync(join(here, entry.name, 'package-lock.json')))
    .map((entry) => entry.name);
  assert.ok(withLockfile.length > 0, 'no example with a lockfile was found');
  for (const name of withLockfile) {
    const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    assert.match(
      dependabot,
      new RegExp(`^\\s*directory:\\s*["']?/examples/${escaped}["']?\\s*$`, 'm'),
      `no Dependabot entry for examples/${name}`,
    );
  }
});

test('CONTRIBUTING says how to move the examples to a new release', () => {
  const contributing = read('..', 'CONTRIBUTING.md');
  assert.match(contributing, /npm install rocketbox-threejs@<version> --save-exact/);
  for (const name of VITE_EXAMPLES) assert.ok(contributing.includes(`examples/${name}`), `examples/${name} is not named`);
});

test('react-three-fiber: landscape framing is unchanged, portrait pulls back', async () => {
  const { CAMERA_POSITION, CAMERA_TARGET, cameraDistanceForAspect, cameraPositionForAspect } = await import(
    './react-three-fiber/src/framing.js'
  );
  // 1440 x 900 looks as it did before.
  assert.deepEqual(cameraPositionForAspect(1440 / 900), CAMERA_POSITION);
  // 390 x 844: far enough back that the outer people (x = +/-0.85, with
  // A-pose hands reaching about 1.4 m from the centre) fit across the
  // horizontal field of view, on the same line from the target.
  const portrait = cameraPositionForAspect(390 / 844);
  const distance = Math.hypot(...portrait.map((value, i) => value - CAMERA_TARGET[i]));
  const halfWidthAtTarget = distance * Math.tan(((35 / 2) * Math.PI) / 180) * (390 / 844);
  assert.ok(halfWidthAtTarget >= 1.5, `half width ${halfWidthAtTarget} crops the outer people`);
  assert.ok(portrait[2] > CAMERA_POSITION[2], 'the camera did not pull back');
  // A square window needs a smaller pull-back than a portrait phone.
  assert.ok(cameraPositionForAspect(1)[2] < portrait[2]);
  assert.deepEqual(cameraPositionForAspect(Number.NaN), CAMERA_POSITION);
  // Rotating that phone to landscape scales an orbited camera's distance
  // back by the framing change, instead of keeping the portrait distance.
  assert.ok(cameraDistanceForAspect(844 / 390) < cameraDistanceForAspect(390 / 844));
  assert.equal(cameraDistanceForAspect(844 / 390), cameraDistanceForAspect(1440 / 900));
});

test('react-three-fiber: a failed load names the URL tried and the ?base= shortcut', async () => {
  const { loadFailureLine } = await import('./react-three-fiber/src/framing.js');
  assert.equal(loadFailureLine([]), null);
  const line = loadFailureLine(['./avatars/Female_Adult_01.mid.glb', './avatars/Male_Adult_01.mid.glb']);
  assert.match(line, /\.\/avatars\/Female_Adult_01\.mid\.glb/);
  assert.match(line, /\.\/avatars\/Male_Adult_01\.mid\.glb/);
  assert.match(line, /\?base=https:\/\/ch-bas\.github\.io\/rocketbox-threejs\//);
  // With a ?base= already in the page URL, the hint is to check it.
  const withBase = loadFailureLine(['https://example.test/Female_Adult_01.mid.glb'], true);
  assert.match(withBase, /Check the address/);
  assert.doesNotMatch(withBase, /Add \?base=/);
});
