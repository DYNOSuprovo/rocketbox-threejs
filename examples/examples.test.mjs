// node --test examples/examples.test.mjs
//
// The three Vite examples must run from a fresh clone (`npm install && npm
// run dev`, with rocketbox-threejs from npm), and must still build on the
// repository's loader for the site (`--mode source`).
// Reads files and stages temporary copies of the plain examples.
// No install or network access is required.

import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import {
  cpSync,
  existsSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { runInNewContext } from 'node:vm';
import { stagePlainExamples } from '../scripts/stage-plain-examples.mjs';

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

// The "## Versions" section of a README, the versions it names, by package.
// "React 19.3.1" is react; "React Three Fiber" and "React DOM" are not.
const README_VERSIONS = [
  ['vite', /\bVite (\d+\.\d+\.\d+)/g],
  ['react', /\bReact (\d+\.\d+\.\d+)/g],
  ['three', /\bthree\.js (\d+\.\d+\.\d+)/g],
  ['@vitejs/plugin-react', /`@vitejs\/plugin-react` (\d+\.\d+\.\d+)/g],
];
const readmeVersions = (...parts) => {
  const section = read(...parts).match(/^## Versions\r?\n([\s\S]*?)(?=^## |(?![\s\S]))/m);
  if (!section) return null;
  return README_VERSIONS.flatMap(([name, pattern]) =>
    [...section[1].matchAll(pattern)].map((match) => [name, match[1]]),
  );
};
const pinned = (name) => {
  const pkg = JSON.parse(read(name, 'package.json'));
  return { ...pkg.dependencies, ...pkg.devDependencies };
};

// Dependabot bumps package.json and the lockfile, not the README.
for (const name of VITE_EXAMPLES) {
  test(`${name}: the README's Versions section names the versions package.json pins`, () => {
    const named = readmeVersions(name, 'README.md');
    if (named === null) return; // no Versions section
    assert.ok(named.length > 0, 'no versions found in its Versions section');
    for (const [dependency, version] of named) {
      assert.equal(version, pinned(name)[dependency], `README.md names ${dependency} ${version}`);
    }
  });
}

test('examples/README.md names the versions the Vite examples pin', () => {
  const named = readmeVersions('README.md');
  assert.ok(named?.length > 0, 'no versions found in its Versions section');
  for (const [dependency, version] of named) {
    for (const name of VITE_EXAMPLES) {
      const wanted = pinned(name)[dependency];
      if (wanted !== undefined) assert.equal(version, wanted, `README.md names ${dependency} ${version}, ${name} pins ${wanted}`);
    }
  }
});

test('the Pages workflow builds every Vite example in source mode', () => {
  const workflow = read('..', '.github', 'workflows', 'pages.yml');
  const loop = workflow.match(/for name in ([a-z -]+); do\n\s+\(\n\s+cd "examples\/\$name"\n[\s\S]*?\n\s+\)\n/);
  assert.ok(loop, 'the loop over the Vite examples was not found');
  assert.deepEqual(loop[1].split(' ').sort(), [...VITE_EXAMPLES].sort());
  assert.match(loop[0], /npx vite build [^\n]*--mode source/);
});

test('Pages copies start at the site root; local copies and explicit overrides are unchanged', () => {
  const workflow = read('..', '.github', 'workflows', 'pages.yml');
  assert.match(workflow, /paths:\n(?:[ \t]+- [^\n]+\n)*[ \t]+- 'scripts\/stage-plain-examples\.mjs'/);
  assert.match(workflow, /node scripts\/stage-plain-examples\.mjs dist/);
  const root = mkdtempSync(join(tmpdir(), 'rocketbox-pages-'));
  try {
    for (const name of ['plain-html', 'face-tracking']) {
      cpSync(join(here, name), join(root, 'dist', 'examples', name), { recursive: true });
    }
    stagePlainExamples(join(root, 'dist'));

    const base = (file, search) => {
      const declaration = readFileSync(file, 'utf8').match(/^\s*const AVATAR_BASE = (.+);$/m);
      assert.ok(declaration, `no AVATAR_BASE declaration in ${file}`);
      return runInNewContext(declaration[1], { URLSearchParams, location: { search } });
    };
    for (const example of ['plain-html/index.html', 'face-tracking/main.js']) {
      const deployed = `dist/examples/${example}`;
      assert.equal(base(join(root, deployed), ''), '../../', example);
      assert.equal(base(join(here, example), ''), './avatars/', example);
      assert.equal(base(join(root, deployed), '?base=custom%2F'), 'custom/', example);
    }
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('the staging CLI runs from a symlinked checkout path', () => {
  const root = mkdtempSync(join(tmpdir(), 'rocketbox-pages-'));
  try {
    for (const name of ['plain-html', 'face-tracking']) {
      cpSync(join(here, name), join(root, 'dist', 'examples', name), { recursive: true });
    }
    const checkout = join(root, 'checkout');
    symlinkSync(join(here, '..'), checkout, 'junction');
    execFileSync(process.execPath, [join(checkout, 'scripts', 'stage-plain-examples.mjs'), join(root, 'dist')]);
    for (const example of ['plain-html/index.html', 'face-tracking/main.js']) {
      assert.match(readFileSync(join(root, 'dist', 'examples', example), 'utf8'), /\?\? '\.\.\/\.\.\/';/);
    }
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('staging rejects a missing or duplicate default before writing either file', () => {
  const root = mkdtempSync(join(tmpdir(), 'rocketbox-pages-'));
  try {
    for (const name of ['plain-html', 'face-tracking']) {
      cpSync(join(here, name), join(root, 'examples', name), { recursive: true });
    }
    const plain = join(root, 'examples', 'plain-html', 'index.html');
    const face = join(root, 'examples', 'face-tracking', 'main.js');
    const original = readFileSync(face, 'utf8');
    const declaration = original.match(/^const AVATAR_BASE = .+;$/m)[0];
    for (const broken of [original.replace(declaration, ''), `${original}\n${declaration}\n`]) {
      writeFileSync(face, broken);
      assert.throws(() => stagePlainExamples(root), /face-tracking.*exactly one/);
      assert.equal(readFileSync(plain, 'utf8'), read('plain-html', 'index.html'));
    }
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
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

test('vite-library: ?renderer=webgpu switches to WebGPURenderer, the WebGL path stays as it was', () => {
  const main = read('vite-library', 'main.js');
  // three/webgpu only when asked for, so the WebGL page does not download it
  assert.match(main, /RENDERER === 'webgpu' \|\| RENDERER === 'webgpu-webgl'\n\s+\? await import\('three\/webgpu'\)\.then\(/);
  assert.doesNotMatch(main, /^import .* from 'three\/webgpu';$/m);
  assert.match(main, /new GPU\.WebGPURenderer\(\{ antialias: true, forceWebGL: RENDERER === 'webgpu-webgl' \}\)/);
  assert.match(main, /: new THREE\.WebGLRenderer\(\{ antialias: true \}\);/);
  assert.match(main, /await renderer\.init\(\)\.catch\(/);
  // each renderer's own PMREMGenerator
  assert.match(main, /GPU \? new GPU\.PMREMGenerator\(renderer\) : new THREE\.PMREMGenerator\(renderer\)/);
  // the smoke test reads which renderer drew
  assert.match(main, /renderer: RENDERER_NAME/);
});

test('CI runs the renderer smoke test on the vite-library build', () => {
  const ci = read('..', '.github', 'workflows', 'ci.yml');
  const smoke = read('vite-library', 'smoke-test.mjs');
  for (const mode of ['webgl', 'webgpu', 'webgpu-webgl']) assert.ok(smoke.includes(`'${mode}'`), `the smoke test skips ${mode}`);
  const step = ci.match(
    /- name: Renderer smoke test \(WebGLRenderer, WebGPURenderer\)\n\s+if: matrix\.example == 'vite-library'\n\s+timeout-minutes: \d+\n\s+run: node smoke-test\.mjs --no-webgpu\n/,
  );
  assert.ok(step, 'no smoke test step for vite-library');
  // after the source build, which the smoke test serves
  assert.ok(ci.indexOf(step[0]) > ci.indexOf('run: npm run build:source\n'));
  assert.match(ci, /npx playwright install chromium --only-shell/);
  // the root install it needs is cached with the example's
  assert.match(ci, /cache-dependency-path: \|\n\s+examples\/\$\{\{ matrix\.example \}\}\/package-lock\.json\n\s+package-lock\.json\n/);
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

test('the plain examples join ?base= URLs like joinAssetUrl: query wins over the file name', () => {
  // Regression for #241: building the URL by hand put a ?v=2 query between the folder and the file.
  for (const example of ['plain-html/index.html', 'face-tracking/main.js']) {
    const source = read(...example.split('/'));
    const fn = source.match(/function joinAssetUrl\([\s\S]*?\n\s*}/);
    assert.ok(fn, `no joinAssetUrl helper in ${example}`);
    const call = runInNewContext(`${fn[0]}; joinAssetUrl`, {});
    assert.equal(call('https://example.org/avatars/?v=2', 'a.glb'), 'https://example.org/avatars/a.glb?v=2');
    assert.equal(call('https://example.org/avatars', 'a.glb'), 'https://example.org/avatars/a.glb');
    assert.equal(call('./avatars/', 'a.glb'), './avatars/a.glb');
    assert.equal(call('./avatars', 'a.glb'), './avatars/a.glb');
    assert.equal(call('https://example.org/avatars/#frag', 'a.glb'), 'https://example.org/avatars/a.glb#frag');
  }
});

// Node imports the example's TypeScript source directly, which needs type
// stripping: on by default from Node 22.18.
test('react-avatar-table: search matches word prefixes in both the table and the palette', { skip: !process.features.typescript && 'needs Node 22.18 or later' }, async () => {
  // Regression for #299: hay.includes("male") matched "female".
  const { EVERYDAY, filterAvatars } = await import('./react-avatar-table/src/avatars.ts');
  const catalog = JSON.parse(read('..', 'pipeline', 'avatars.json')).avatars;
  const rows = catalog.map((a) => ({
    id: a.id,
    name: a.id.replace(/_/g, ' '),
    gender: a.gender === 'female' || a.gender === 'male' ? a.gender : null,
    age: a.age ?? 'adult',
    profession: a.profession ?? EVERYDAY,
  }));

  const male = filterAvatars(rows, 'male');
  assert.equal(male.length, 74);
  assert.ok(male.every((r) => r.gender === 'male'));

  const female = filterAvatars(rows, 'female');
  assert.equal(female.length, 41);
  assert.ok(female.every((r) => r.gender === 'female'));

  const businessMale = filterAvatars(rows, 'business male');
  assert.equal(businessMale.length, 7);
  assert.ok(businessMale.every((r) => r.profession === 'Business' && r.gender === 'male'));

  // Partial words still match from the start of a word.
  const busi = filterAvatars(rows, 'busi');
  assert.equal(busi.length, 11);
  assert.ok(busi.every((r) => r.profession === 'Business'));

  const adultZero = filterAvatars(rows, 'adult 0');
  assert.equal(adultZero.length, 91);
  assert.ok(adultZero.some((r) => r.id === 'Female_Adult_01'));
  assert.ok(adultZero.some((r) => r.id === 'Male_Adult_01'));
  assert.ok(adultZero.every((r) => r.age === 'adult' && /\b0\d$/.test(r.name)));

  // Empty / whitespace queries return all rows; case and extra spaces are ignored.
  assert.equal(filterAvatars(rows, '').length, rows.length);
  assert.equal(filterAvatars(rows, '   ').length, rows.length);
  assert.deepEqual(
    filterAvatars(rows, '  MALE   Business  ').map((r) => r.id),
    businessMale.map((r) => r.id),
  );

  // Both components delegate filtering to the shared helper.
  for (const file of ['DataGridPattern.tsx', 'AvatarPalette.tsx']) {
    const source = read('react-avatar-table', 'src', file);
    assert.match(source, /\bfilterAvatars\(/, `${file} does not call filterAvatars`);
    assert.doesNotMatch(source, /\bhay\.includes\(/, `${file} still uses substring matching`);
  }
});
