const test = require('node:test');
const assert = require('node:assert/strict');

const noop = () => {};
async function makePlayer(options = {}) {
  const { createStreetPlayer } = await import('../public/episode-one/street-player.js');
  const pedRadius = () => .24;
  const motion = createStreetPlayer({
    player: {}, vehicles: () => [], cargoIndex: () => -1, humpHeight: () => 0, humpVehicleHeight: () => 0,
    pedRadius, clear: () => true, worldScale: 16, actorRadius: .19, bodyWidth: .42, onVehicleCollision: noop,
    pedClearance: (v, x, z, a, px, pz) =>
      Math.hypot(Math.max(0, Math.abs(px - x) - v.width / 2), Math.max(0, Math.abs(pz - z) - v.length / 2)) - pedRadius(),
    ...options,
  });
  motion.reset(0, 0, 0);
  const walk = (seconds, ...keys) => { for (let t = 0; t < seconds; t += 1 / 60) motion.step(1 / 60, new Set(keys), false, .6875); };
  return { motion, walk };
}

test('Venus stops a body width from walls and vehicles', async () => {
  const wall = await makePlayer({ solidBoxes: [{ box: [-10, 0, 2, 10, 4, 3], walkableTop: false }] });
  wall.walk(3, 'forward');
  assert.ok(Math.abs(2 - .42 - wall.motion.player.z) < .05, `stopped at ${wall.motion.player.z}`);

  const vehicle = { type: 'bus', x: 0, z: 4, a: 0, v: 0, width: 2.19, length: 4 };
  const street = await makePlayer({ vehicles: () => [vehicle] });
  street.walk(3, 'forward');
  assert.ok(Math.abs(2 - .42 - street.motion.player.z) < .05, `stopped at ${street.motion.player.z}`);
});

test('Venus turns to walk along a wall she slides against, and faces it again head-on', async () => {
  const { motion, walk } = await makePlayer({ solidBoxes: [{ box: [-50, 0, 1, 50, 4, 3], walkableTop: false }] });
  walk(3, 'forward', 'right');
  assert.ok(motion.player.x > 1, 'she still moves along the wall');
  assert.ok(Math.abs(motion.player.a - Math.PI / 2) < .1, `heading ${motion.player.a}`);
  walk(1, 'forward');
  assert.ok(Math.abs(motion.player.a) < .1, `heading ${motion.player.a}`);
});

test('parked vehicles block the same footprint as the ones on the street', async () => {
  const { placeRearParking } = await import('../public/episode-one/rear-parking.js');
  const spots = placeRearParking([{ side: -1, z: 60, d: 110 }], []);
  for (const { type, width, length, bounds: [left, near, right, far] } of spots) {
    assert.deepEqual([width, length], type === 'bus' ? [2.19, 4.9] : [1.63, 2.89]);
    assert.ok(Math.abs(right - left - width) < 1e-9 && Math.abs(far - near - length) < 1e-9);
  }
  assert.ok(spots.some(spot => spot.type === 'bus') && spots.some(spot => spot.type === 'keke'));
});
