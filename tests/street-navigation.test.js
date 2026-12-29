const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');

function load(name) {
  const source = fs.readFileSync('public/episode-one/' + name + '.js', 'utf8');
  return new Function(source.replace('export function', 'return function'))();
}
const createStreetNavigation = load('street-navigation');
const moveEscort = load('escort');
const separateCupids = load('cupid-collisions');
const scale = 6.5;
const world = (x, z) => ({ x: x * scale, z: (-11 - z) * scale });
const street = createStreetNavigation(
  scale,
  -11,
  [
    [-8, -0.68, -5.25, 0.68],
    [5.25, -0.68, 8, 0.68],
    [8.1, 3, 13, 10],
    [-7.3, 8.7, -6.7, 9.3],
  ],
  () => Infinity,
);

test('walk through the arch to the compound walls and along both side roads', () => {
  for (const x of [-20, 0, 20]) {
    for (let z = -29; z <= 150; z += 0.25) {
      assert.ok(street.canWalk(world(x, z)), 'blocked at ' + [x, z]);
    }
  }
  for (const [x, z] of [
    [6, 0],
    [-6, 0],
    [-7, 9],
    [10, 6],
    [26, 12],
    [0, 151],
    [0, -30],
  ]) {
    assert.equal(street.canWalk(world(x, z)), false);
  }
  const points = [-11, 0, 10, 85, 150].map((z) => street.mapPosition(world(0, z)));
  const centerLeft = (100 * (0 - -19.4)) / (22.0 - -19.4);
  assert.ok(points.every((p, i) => Math.abs(p.left - centerLeft) < 1e-9 && (!i || p.top < points[i - 1].top)));
});

test('Recast floor and patrol targets span the street and exclude solid geometry', () => {
  const { positions, indices } = street.floor(-6);
  assert.equal(indices.length, positions.length / 2);
  function contains({ x, z }) {
    for (let i = 0; i < positions.length; i += 12) {
      if (x >= positions[i] && x <= positions[i + 6] && z >= positions[i + 2] && z <= positions[i + 8]) return true;
    }
    return false;
  }
  assert.ok(contains(world(0, 150)));
  assert.ok(contains(world(-20, 100)));
  assert.ok(contains(world(0, 0)));
  assert.ok(!contains(world(6, 0)));
  assert.ok(!contains(world(10, 6)));
  for (const mode of ['nearby', 'crossing', 'wander']) {
    for (let i = 0; i < 50; i++) {
      const p = street.patrol(world(0, 140), mode);
      assert.ok(contains(p) && street.canWalk(p));
      if (mode === 'nearby') assert.ok(p.z < -950);
    }
  }
});

test('escort follows Venus across the full street and separation keeps both Cupids there', () => {
  const leader = { position: world(0, -11) };
  const p = { x: 0, z: 21 };
  const guard = { model: { position: p, rotation: { y: 0 }, visible: true }, radius: 3.4, state: 'walking' };
  for (let i = 1; i <= 3200; i++) {
    leader.position.z = -i * 0.325;
    guard.targetPosition = street.waypoint(p, { x: 0, z: leader.position.z + 21 });
    moveEscort(guard, leader, [], 0.05);
    assert.ok(street.canWalk(p));
  }
  // Damped follow motion settles onto the trail after Venus stops.
  assert.ok(p.z < -1015);
  for (let i = 0; i < 40; i++) moveEscort(guard, leader, [], 0.05);
  assert.ok(Math.abs(p.z - leader.position.z - 21) < 0.05);
  const other = { model: { position: { ...p }, visible: true }, radius: 3.4, state: 'walking' };
  separateCupids([guard, other], guard, 0.05);
  assert.ok(p.z < -1000 && other.model.position.z < -1000);
  assert.ok(Math.hypot(p.x - other.model.position.x, p.z - other.model.position.z) >= 9.8);
});

test('a parked vehicle produces a detour and moving away from contact stays possible', () => {
  const road = createStreetNavigation(scale, -11, [], (x, z) => Math.hypot(x, z) - 1.5);
  const from = world(0, -2),
    target = world(0, 5);
  const step = road.waypoint(from, target);
  assert.ok(step.x !== 0 && road.canWalk(step));
  assert.equal(road.canWalk(world(0, 1), world(0, 1.2)), false);
  assert.ok(road.canWalk(world(0, 1.2), world(0, 1)));
});

test('vehicle pointers align with the cast and face the direction of travel', () => {
  for (const [yaw, direction] of [[Math.PI, 0], [0, -Math.PI], [-Math.PI / 2, Math.PI / 2], [Math.PI / 2, -Math.PI / 2]]) {
    const { left, top, heading } = street.vehicleMarker({ x: 1.9, z: 42, a: yaw });
    assert.deepEqual({ left, top }, street.mapPosition(world(1.9, 42)));
    assert.ok(Math.cos(heading - direction) > 0.9999);
  }
});

test('a recessed veranda stays connected through its opening while its wall and posts remain solid', () => {
  const navigation = createStreetNavigation(16, -11, [
    [3.5, -.5, 5, 3.5], // recessed wall
    [2, -.5, 3.5, -.3], [2, 3.3, 3.5, 3.5], // returns
    [1.9, -.3, 2.2, .75], [1.9, 1.75, 2.2, 3.3], // screens
  ], () => Infinity);
  const toWorld = (x, z) => ({ x: x * 16, z: (-11 - z) * 16 });
  for (const z of [1.13, 1.37]) {
    const outside = toWorld(1.5, z), inside = toWorld(2.8, z);
    assert.deepEqual(navigation.waypoint(outside, inside), inside);
    assert.deepEqual(navigation.waypoint(inside, outside), outside);
  }
  const aroundScreen = toWorld(1.65, .5), behindScreen = toWorld(2.55, .5);
  assert.equal(navigation.canWalk(behindScreen, aroundScreen), false);
  let position = aroundScreen;
  for (let i = 0; i < 8 && position !== behindScreen; i++) {
    const next = navigation.waypoint(position, behindScreen);
    assert.ok(navigation.canWalk(next, position));
    position = next;
  }
  assert.deepEqual(position, behindScreen);
  assert.equal(navigation.clear(2.05, .5), false);
  assert.equal(navigation.clear(3.55, 1.25), false);
  const { positions } = navigation.floor(0);
  const inside = toWorld(2.8, 1.25);
  assert.ok(positions.some((x, i) => i % 12 === 0 &&
    x <= inside.x && positions[i + 6] >= inside.x &&
    positions[i + 2] <= inside.z && positions[i + 8] >= inside.z));
});
