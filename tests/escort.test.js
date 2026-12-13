const test = require('node:test');
const assert = require('node:assert/strict');
const source = require('node:fs').readFileSync('public/episode-one/escort.js', 'utf8');
const move = new Function(source.replace('export function', 'return function'))();

for (const fps of [30, 60, 120]) {
  test('escort keeps pace, turns and settles at ' + fps + ' fps', () => {
    const position = { x: 0, z: 0 };
    const targetPosition = { x: 0, z: 0 };
    const guard = { model: { position, rotation: { y: 0 } }, radius: 3.4, targetPosition };
    const leader = { position: { x: 0, z: 0 } };
    for (let i = 1; i <= 6 * fps; i++) {
      targetPosition.x = Math.min(i / fps, 2) * 6.5;
      targetPosition.z = Math.min(2, Math.max(0, i / fps - 2)) * 6.5;
      leader.position.x = targetPosition.x + 21;
      leader.position.z = targetPosition.z;
      const speed = move(guard, leader, [], 1 / fps, 72);
      if (i > fps && i < 2 * fps) assert.ok(Math.abs(speed - 6.5) < 0.2);
      if (i > 5.5 * fps) assert.ok(speed < 0.01);
    }
    assert.ok(Math.hypot(position.x - 13, position.z - 13) < 0.05);
  });
}

test('escort slides around another Cupid without crossing its clearance', () => {
  const position = { x: -16, z: 0 };
  const guard = { model: { position, rotation: { y: 0 } }, radius: 3.4, targetPosition: { x: 15, z: 0 } };
  const other = { model: { visible: true, position: { x: 0, z: 0 } }, radius: 3.4 };
  for (let i = 0; i < 600; i++) {
    move(guard, { position: { x: 36, z: 0 } }, [other], 1 / 60, 72);
    assert.ok(Math.hypot(position.x, position.z) >= 9.8);
  }
  assert.ok(position.x > 14.9);
});
