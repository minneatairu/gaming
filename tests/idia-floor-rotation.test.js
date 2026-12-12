const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const source = fs.readFileSync('public/episode-one/idia-sequence.js', 'utf8');
const start = source.indexOf('  function rotateWithFloor(angle)');
const end = source.indexOf('  return { preload', start);
test('floor rotation turns Idia without moving her foreground position', () => {
  const position = { x: 5, y: -6, z: 25 };
  const root = { visible: true, position, rotation: { y: 0 } };
  const ctx = vm.createContext({ character: { root }, phase: 'pressing' });
  vm.runInContext(source.slice(start, end), ctx);
  ctx.rotateWithFloor(Math.PI / 2);
  assert.deepEqual(position, { x: 5, y: -6, z: 25 });
  assert.equal(root.rotation.y, Math.PI / 2);
  ctx.phase = 'ending-idle';
  ctx.rotateWithFloor(1);
  assert.equal(root.rotation.y, Math.PI / 2);
});
