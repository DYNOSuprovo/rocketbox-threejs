import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { flagValue, jobCount } from './paths.mjs';

test('a value must follow the flag', () => {
  for (const value of [undefined, '', ' ', '--check']) {
    assert.throws(() => flagValue('--only', value), /--only needs a value/);
  }
  assert.equal(flagValue('--only', 'Walk'), 'Walk');
  assert.equal(jobCount('3'), 3);
  for (const value of ['abc', '0', '-2', '1.5', 'Infinity']) {
    assert.throws(() => jobCount(value), /--jobs needs a positive integer/);
  }
});

for (const script of ['download', 'download-anims', 'build', 'build-anims']) {
  const path = fileURLToPath(new URL(`./${script}.mjs`, import.meta.url));
  const prefix = script.startsWith('download') ? [path, '--check'] : [path];
  const flags = script.endsWith('-anims') ? ['--only', '--jobs'] : ['--only', '--jobs', '--category'];
  for (const flag of flags) {
    test(`${script} requires a value for ${flag}`, () => {
      // A broken parser can consume one flag as the value. Keep a second stop flag.
      const result = spawnSync(process.execPath, [...prefix, flag, '--invalid', '--stop'], { encoding: 'utf8' });
      assert.equal(result.status, 1);
      assert.match(result.stderr, new RegExp(`${flag} needs a value`));
    });
  }
  test(`${script} rejects invalid job counts`, () => {
    for (const count of ['abc', '0']) {
      const result = spawnSync(process.execPath, [...prefix, '--jobs', count, '--stop'], { encoding: 'utf8' });
      assert.equal(result.status, 1);
      assert.match(result.stderr, /--jobs needs a positive integer/);
    }
  });
}
