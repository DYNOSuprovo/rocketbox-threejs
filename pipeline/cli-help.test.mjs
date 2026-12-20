import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { dirname, join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const ROOT = dirname(dirname(fileURLToPath(import.meta.url)));

// The download scripts always run with --check: if their parser ever breaks,
// they only compare cache/ instead of starting a download.
const SCRIPTS = [
  { file: 'pipeline/download.mjs', prefix: ['--check'], valueFlag: '--only' },
  { file: 'pipeline/download-anims.mjs', prefix: ['--check'], valueFlag: '--only' },
  { file: 'pipeline/build.mjs', prefix: [], valueFlag: '--only' },
  { file: 'pipeline/build-anims.mjs', prefix: [], valueFlag: '--only' },
  { file: 'pipeline/package.mjs', prefix: [], valueFlag: '--out' },
  { file: 'demo/make-fixture.mjs', prefix: [], valueFlag: '--from' },
];

const run = (file, argv) => spawnSync(process.execPath, [join(ROOT, file), ...argv], { encoding: 'utf8' });

for (const { file, prefix, valueFlag } of SCRIPTS) {
  test(`${file} prints its usage for --help and -h`, () => {
    for (const flag of ['--help', '-h']) {
      const res = run(file, [...prefix, flag]);
      assert.equal(res.status, 0, res.stderr);
      assert.match(res.stdout, /^Usage: node /);
      assert.equal(res.stderr, '');
    }
  });

  test(`${file} names an unknown argument in one line`, () => {
    const res = run(file, [...prefix, '--bogus-flag']);
    assert.equal(res.status, 1);
    assert.equal(res.stderr, 'unknown argument --bogus-flag (see --help)\n');
  });

  test(`${file} says that ${valueFlag} needs a value`, () => {
    // A broken parser could take the next flag as the value: the last one is
    // unknown either way, so the script stops before doing any work.
    const res = run(file, [...prefix, valueFlag, '--invalid', '--stop']);
    assert.equal(res.status, 1);
    assert.equal(res.stderr, `${valueFlag} needs a value (see --help)\n`);
  });
}
