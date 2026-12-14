const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const source = fs.readFileSync('public/episode-one/idia-metal-glints.js', 'utf8');
const context = vm.createContext({});
vm.runInContext(source.slice(0, source.indexOf('export function createIdiaMetalGlints')).replace('export function', 'function'), context);
test('metal glints brighten and fade smoothly with no lingering endpoints', () => {
  assert.equal(context.glintEnvelope(0), 0);
  assert.equal(context.glintEnvelope(1), 0);
  assert.equal(context.glintEnvelope(1.1), 0);
  assert.equal(context.glintEnvelope(0.5), 1);
  assert.ok(context.glintEnvelope(0.1) < 0.05);
  assert.ok(Math.abs(context.glintEnvelope(0.25) - context.glintEnvelope(0.75)) < 1e-10);
});

test('only Biped ear and neck meshes receive glints', () => {
  const { jewelryMeshes } = vm.runInNewContext(source.replaceAll('export function', 'function') + '\n({ jewelryMeshes })');
  const parts = ['ear', 'Neck.001', 'glasses', 'shoe', 'mask', 'neckline'].map(name => ({ name, isMesh: true }));
  parts.push({ isMesh: true, parent: { name: 'ear_2' } }, { isMesh: true, parent: { name: 'neck', isBone: true } });
  const visual = { traverseVisible: fn => parts.forEach(fn) };
  assert.deepEqual([...jewelryMeshes({ variant: 'B', visual })], [parts[0], parts[1], parts[6]]);
  assert.equal(jewelryMeshes({ variant: 'Q', visual }).length, 0);
});
