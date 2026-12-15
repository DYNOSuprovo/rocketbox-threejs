// node --test 'pipeline/*.test.mjs'
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Document, NodeIO } from '@gltf-transform/core';
import { emptyDoc } from './build-anims.mjs';
import { COPYRIGHT, copyrightProblem, glbCopyright, requireCopyright } from './copyright.mjs';

async function glb(copyright) {
  const doc = new Document();
  if (copyright !== undefined) doc.getRoot().getAsset().copyright = copyright;
  doc.createScene().addChild(doc.createNode('avatar'));
  return Buffer.from(await new NodeIO().writeBinary(doc));
}

test('glbCopyright reads asset.copyright, and only that', async () => {
  assert.equal(glbCopyright(await glb(COPYRIGHT)), COPYRIGHT);
  assert.equal(glbCopyright(await glb()), null);
  assert.equal(glbCopyright(Buffer.from('old Female_Adult_01.mid.glb')), null);
  assert.equal(glbCopyright(Buffer.alloc(0)), null);
});

test('requireCopyright refuses a .glb without the notice', async () => {
  requireCopyright('a.glb', await glb(COPYRIGHT), 'npm run build');
  assert.throws(
    () => requireCopyright('a.glb', Buffer.from('not a glb'), 'npm run build'),
    /a\.glb has no asset\.copyright notice .*run `npm run build` before packaging/,
  );
});

test('copyrightProblem names the rebuild command, and prints a notice that differs', async () => {
  assert.equal(copyrightProblem('a.glb', await glb(COPYRIGHT), 'npm run build'), null);
  assert.match(
    copyrightProblem('out/animations/rocketbox-anims-female.glb', await glb(), 'node pipeline/build-anims.mjs --pack-only'),
    /has no asset\.copyright notice .*run `node pipeline\/build-anims\.mjs --pack-only` before packaging/,
  );
  const trailing = copyrightProblem('a.glb', await glb(`${COPYRIGHT} `), 'npm run build');
  assert.ok(trailing.includes(`has asset.copyright ${JSON.stringify(`${COPYRIGHT} `)}, not the Rocketbox notice`), trailing);
});

test('a clip set document carries the notice', async () => {
  const raw = new Document();
  raw.createScene('rig').addChild(raw.createNode('Bip01 Pelvis'));
  const { doc } = emptyDoc(raw);
  assert.equal(doc.getRoot().getAsset().copyright, COPYRIGHT);
  assert.equal(glbCopyright(Buffer.from(await new NodeIO().writeBinary(doc))), COPYRIGHT);
});
