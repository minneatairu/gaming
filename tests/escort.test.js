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

const playSource = require('node:fs').readFileSync('public/episode-one/escort-play.js', 'utf8');
const createPlay = new Function(playSource.replace('export function', 'return function'))();

for (const interrupt of [false, true]) {
  test(interrupt ? 'escort lands when Venus moves' : 'escort circles to the front, hops three times and stays in front', () => {
    const play = createPlay(() => 0);
    const leader = { position: { x: 0, z: 0 }, rotation: { y: 0 } };
    const position = { x: 0, z: -21 };
    const guard = { model: { position, rotation: { y: 0 } }, radius: 3.4 };
    let idle = true, height = 0, hops = 0;
    for (let frame = 0; frame < 22 * 60; frame++) {
      guard.targetPosition = { x: 0, z: -21 };
      const prev = height;
      height = play(guard, leader, idle, 1 / 60, 72);
      if (height > 0 && prev === 0) {
        assert.ok(position.z > 15);
        hops++;
      }
      if (!idle) assert.ok(height <= prev);
      if (interrupt && height > 1) idle = false;
      move(guard, leader, [], 1 / 60, 72);
    }
    assert.equal(hops, interrupt ? 1 : 3);
    assert.equal(height, 0);
    if (interrupt) {
      assert.ok(position.z < -20);
    } else {
      assert.ok(position.z > 15);
      guard.targetPosition = { x: 0, z: -21 };
      play(guard, leader, false, 1 / 60, 72);
      assert.equal(guard.targetPosition.z, -21);
    }
  });
}
