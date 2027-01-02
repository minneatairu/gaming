import test from 'node:test';
import assert from 'node:assert/strict';
import { createHeightProfile, leanToReach, reachableContact, measureSeatPadding, DEFAULT_SEAT_PADDING } from '../public/episode-one/surface-contact.js';
import { createStreetPlayer } from '../public/episode-one/street-player.js';

const vertex = (x, y, z) => [x, y, z, 0, 0, 0, 0, 0, 0, 0, 0, 0];
const quad = (x0, x1, z0, z1, y) => [
  ...vertex(x0, y, z0), ...vertex(x1, y, z0), ...vertex(x1, y, z1),
  ...vertex(x0, y, z0), ...vertex(x1, y, z1), ...vertex(x0, y, z1),
];

test('a height profile keeps the top surface, real edges and open air', () => {
  const at = createHeightProfile([[...quad(-1, 1, -2, 2, 2), ...quad(-1.2, 1.2, -2, 2, .5)], quad(-.3, .3, -.3, .3, 2.4)]);
  assert.ok(Math.abs(at(.7, 1) - 2) < 1e-6);
  assert.ok(Math.abs(at(0, 0) - 2.4) < 1e-6, 'a second list sits on top');
  assert.ok(Math.abs(at(1.12, 0) - .5) < 1e-6, 'the lower lip shows past the roof edge');
  assert.equal(at(3, 0), -Infinity);
  assert.equal(createHeightProfile([[]]), null);
});

test('a palm slides in to the farthest surface the arm can touch, or reports nothing', () => {
  const shoulder = { x: 0, y: 1, z: 0 };
  const base = { shoulder, palm: { x: 0, z: -3 }, arm: 1.2, lift: .05, level: 0, tolerance: .2 };
  const spot = reachableContact({ ...base, floorAt: () => 0 });
  const reach = Math.hypot(spot.z, 1 - .05);
  assert.ok(reach <= 1.2 && reach > 1.15, `reach=${reach}`);
  assert.equal(reachableContact({ ...base, arm: .8, floorAt: () => 0 }), null);
  assert.equal(reachableContact({ ...base, floorAt: () => -Infinity }), null);
});

test('seat padding falls back safely without a skinned model', () => {
  assert.equal(measureSeatPadding({}, { traverse() {} }, null), DEFAULT_SEAT_PADDING);
});

const street = (options, y = 0) => {
  const motion = createStreetPlayer({
    player: { x: 0, y, z: 0, a: 0, vy: 0, vx: 0, vz: 0 }, vehicles: () => [], cargoIndex: () => -1,
    humpHeight: () => 0, humpVehicleHeight: () => 0, pedClearance: () => 9, pedRadius: .2,
    clear: () => true, overlapDepth: () => 0, ...options,
  });
  motion.setActorHeight(.7);
  return motion;
};

test('vehicle seats follow the drawn body rather than a fixed roof width', () => {
  const bus = { type: 'bus', x: 0, z: 0, a: 0, width: 2.2, length: 4.2, roofHeight: 2.2 };
  // The roof is wider than the fallback figure and dips a little toward its edge.
  const motion = street({ vehicles: () => [bus],
    vehicleSurface: (_v, u, w) => Math.abs(u) > 1 || Math.abs(w) > 2 ? -Infinity : 2.2 - .03 * Math.abs(u) });
  motion.player.ride = bus;
  const seat = motion.findSittingEdge();
  assert.ok(Math.abs(Math.abs(seat.x) - 1) < .03, `edge=${seat.x}`);
  assert.ok(Math.abs(seat.y - 2.17) < .005);
  assert.equal(seat.surfaceAt(5, 0), -Infinity);
  for (const hand of seat.handSupports) assert.ok(Math.abs(hand.y - (2.2 - .03 * Math.abs(hand.x))) < .001);
});

test('any walkable platform offers a seat where the ground drops away', () => {
  const ledge = { kind: 'ledge', minX: -.5, maxX: .5, minZ: -3, maxZ: 3, topY: .4 };
  const make = extra => {
    const motion = street({ platforms: [ledge], ...extra }, .4);
    motion.player.platform = ledge;
    return motion;
  };
  const motion = make();
  const seat = motion.findSittingEdge(1);
  assert.ok(seat?.grounded);
  assert.ok(Math.abs(Math.abs(seat.x) - .5) < .03);
  assert.equal(seat.surfaceAt(2, 0), 0, 'the ground below is known, so feet can find it');
  for (let i = 0; i < 60 && !motion.sittingEdge; i++) motion.walkToSittingEdge(motion.findSittingEdge(1), .025);
  assert.ok(motion.sittingEdge, 'she can walk to it');
  assert.equal(make({ clear: () => false }).findSittingEdge(1), null, 'blocked legs mean no seat');
});

test('she can sit on the edge of a sloping house roof, from anywhere on it', () => {
  const house = { x: 11, z: 0, w: 5.6, d: 7, h: 4.2, eaveX: .2, eaveZ: .2, rise: .85 };
  // Something on the ground below the eaves must not count as blocking her legs.
  const motion = street({ houseRoofs: [house], clear: () => false }, 0);
  const { player } = motion;
  const roofAt = x => 4.2 + .85 * (1 - Math.abs(x - 11) / 3);
  for (const [x, z] of [[11, 0], [9, 1], [13.2, -2.5]]) {
    Object.assign(player, { x, z, y: roofAt(x), platform: { kind: 'houseRoof', material: 'tin_roof' } });
    const seat = motion.findSittingEdge(6);
    assert.ok(seat, `a seat from ${x},${z}`);
    const toEave = 3 - Math.abs(seat.x - 11), toGable = 3.7 - Math.abs(seat.z);
    assert.ok(Math.min(toEave, toGable) < .04, 'at the real edge, not part way down the slope');
    assert.ok(Math.abs(seat.y - roofAt(seat.x)) < .02, 'level with the roof there');
    for (let i = 0; i < 300 && !motion.sittingEdge; i++) motion.walkToSittingEdge(motion.findSittingEdge(6), .025);
    assert.ok(motion.sittingEdge, 'she walks all the way to it');
  }
});

test('palms come down beside the hip, never pulled in through it', () => {
  const reach = { shoulder: { x: .2, y: .5, z: 0 }, palm: { x: .9, y: 0, z: -.2 }, arm: .55, lift: .04,
    floorAt: () => 0, level: 0, tolerance: .1 };
  const free = reachableContact(reach);
  const clear = reachableContact({ ...reach, near: { x: .35, y: .5, z: 0 } });
  assert.ok(free && clear);
  assert.ok(clear.x >= .35, 'stays outside the hip');
  assert.ok(Math.hypot(clear.x - .2, clear.z, .46) <= .55, 'and within reach of the arm');
  assert.equal(reachableContact({ ...reach, near: { x: .8, y: .5, z: 0 } }), null, 'gives up when only the body is in reach');
});

test('she leans back only as far as her palms need, and gives up when nothing is there', () => {
  const sit = { pivot: { x: 0, y: .5, z: 0 }, shoulders: [{ x: -.2, y: 1, z: 0 }, { x: .2, y: 1, z: 0 }],
    forward: { x: 0, y: 0, z: 1 }, out: .35, lift: .04, floorAt: () => 0, level: 0, tolerance: .1 };
  assert.equal(leanToReach({ ...sit, arm: 1.2 }).lean, 0, 'long arms need no lean');
  const { lean, palms } = leanToReach({ ...sit, arm: .9 });
  assert.ok(lean > .2 && lean < .8, `lean=${lean}`);
  palms.forEach((palm, i) => {
    assert.ok(Math.abs(palm.x - [-.35, .35][i]) < 1e-9, 'each palm lands outside her own hip');
    assert.ok(palm.z < 0, 'and behind her');
  });
  assert.equal(leanToReach({ ...sit, arm: .5 }), null);
  assert.equal(leanToReach({ ...sit, arm: .9, floorAt: () => -Infinity }), null);
});
