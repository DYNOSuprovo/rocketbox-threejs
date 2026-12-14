// node --test 'pipeline/*.test.mjs'
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { zip } from './package.mjs';

const REPO = fileURLToPath(new URL('..', import.meta.url));

// "Chef" is the locale trap from the issue: cs_CZ collation treats "ch" as a
// letter after "h", so a locale sort orders these Construction, Fire, Chef,
// while code units order them Chef, Construction, Fire. The entries are
// small enough to be stored rather than deflated, so the fixed sha256 does
// not depend on the zlib bundled with Node either.
const FIXTURE = [
  { name: 'Fire.txt', data: Buffer.from('fire\n') },
  { name: 'Chef.txt', data: Buffer.from('chef\n') },
  { name: 'Construction.txt', data: Buffer.from('construction\n') },
];
const FIXTURE_SHA256 = 'b2427adda593a0d8b6f562d5630899b5e14e2f82e11ed5b07a3bb6555230a472';

test('zip entries are sorted by code unit, not by locale', () => {
  const archive = zip(FIXTURE);
  const at = (name) => archive.indexOf(name);
  assert.ok(at('Chef.txt') < at('Construction.txt'), 'Chef before Construction');
  assert.ok(at('Construction.txt') < at('Fire.txt'), 'Construction before Fire');
});

test('a small fixture zip has a fixed sha256, whatever the input order', () => {
  for (const entries of [FIXTURE, [...FIXTURE].reverse()]) {
    const sha256 = createHash('sha256').update(zip(entries)).digest('hex');
    assert.equal(sha256, FIXTURE_SHA256);
  }
});

test('index.json records the Node version that packed the release', (t) => {
  const root = mkdtempSync(join(tmpdir(), 'rocketbox-package-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  cpSync(join(REPO, 'pipeline'), join(root, 'pipeline'), { recursive: true });
  for (const f of ['LICENSE-ROCKETBOX.md', 'CREDITS.md', 'package.json']) cpSync(join(REPO, f), join(root, f));
  mkdirSync(join(root, 'out'), { recursive: true });
  // No avatars: incomplete against the catalogue, so --allow-partial packs it.
  writeFileSync(join(root, 'out', 'report.json'), JSON.stringify({
    failed: [],
    stale: [],
    avatars: [],
    morphs: ['arkit', 'visemes'],
    upstream: { repository: 'example/rocketbox', commit: '0123456789abcdef' },
    copyright: 'Microsoft',
    textureFormat: 'webp',
    lods: { mid: {} },
  }));
  const res = spawnSync(
    process.execPath,
    [join(root, 'pipeline', 'package.mjs'), '--allow-partial', '--out', join(root, 'release')],
    { encoding: 'utf8' },
  );
  assert.equal(res.status, 0, res.stderr);
  const index = JSON.parse(readFileSync(join(root, 'release', 'index.json'), 'utf8'));
  assert.equal(index.nodeVersion, process.version);
});
