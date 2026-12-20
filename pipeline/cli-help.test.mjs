import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { dirname, join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const ROOT = dirname(dirname(fileURLToPath(import.meta.url)));

const SCRIPTS = [
  { file: 'pipeline/download.mjs', valueFlag: '--only' },
  { file: 'pipeline/download-anims.mjs', valueFlag: '--only' },
  { file: 'pipeline/build.mjs', valueFlag: '--only' },
  { file: 'pipeline/build-anims.mjs', valueFlag: '--only' },
  { file: 'pipeline/package.mjs', valueFlag: '--out' },
  { file: 'demo/make-fixture.mjs', valueFlag: '--from' },
];

for (const { file, valueFlag } of SCRIPTS) {
  test(`${file} supports --help and -h with exit 0`, () => {
    for (const flag of ['--help', '-h']) {
      const out = execFileSync(process.execPath, [join(ROOT, file), flag], { encoding: 'utf8' });
      assert.match(out, /^Usage: node /);
    }
  });

  test(`${file} prints a one-line error on unknown argument`, () => {
    assert.throws(
      () => execFileSync(process.execPath, [join(ROOT, file), '--bogus-flag'], { encoding: 'utf8', stdio: 'pipe' }),
      (err) => {
        assert.equal(err.status, 1);
        const stderr = err.stderr.trim();
        assert.match(stderr, /unknown argument --bogus-flag/);
        assert.match(stderr, /--help/);
        assert.doesNotMatch(stderr, /\n/);
        return true;
      },
    );
  });

  test(`${file} reports missing value for ${valueFlag} instead of unknown argument`, () => {
    assert.throws(
      () => execFileSync(process.execPath, [join(ROOT, file), valueFlag], { encoding: 'utf8', stdio: 'pipe' }),
      (err) => {
        assert.equal(err.status, 1);
        const stderr = err.stderr.trim();
        assert.match(stderr, new RegExp(`${valueFlag} requires a value`));
        assert.doesNotMatch(stderr, /unknown argument/);
        assert.doesNotMatch(stderr, /\n/);
        return true;
      },
    );
  });
}
