const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

function loadStreetPlayer() {
  const source = fs.readFileSync('public/episode-one/street-player.js', 'utf8');
  return vm.runInNewContext(source.replace('export function', 'function') + '\ncreateStreetPlayer');
}

function makeRestitutionStairHeight(cx = 10.65, cz = 28, outerR = 4.22, deckR = 3.50) {
  return (x, z) => {
    const dx = cx - x;
    const dz = z - cz;
    const radius = Math.hypot(dx, dz);
    const ang = Math.abs(Math.atan2(dz, dx));
    if (ang <= 1.38 && radius <= deckR && radius >= 1.86) return 0.62;
    if (ang <= 1.24 && radius <= outerR && radius > deckR) {
      const stepIdx = Math.min(3, Math.floor((outerR - radius) / 0.18));
      return 0.155 * (stepIdx + 1);
    }
    return null;
  };
}

function makeHarness({ platforms = [], humpHeight = () => 0, clear = () => true } = {}) {
  const createStreetPlayer = loadStreetPlayer();
  const player = { x: 0, y: 0, z: 0, a: 0, vx: 0, vy: 0, vz: 0, ride: null, stallRoof: null, platform: null };
  const motion = createStreetPlayer({
    player,
    vehicles: () => [],
    cargoIndex: () => -1,
    roofCargoHeight: () => 0,
    vehicleVisualScale: 1,
    humpHeight,
    humpVehicleHeight: () => 0,
    pedClearance: () => 10,
    pedRadius: () => 0.25,
    clear,
    overlapDepth: () => 0,
    roofBoxes: [],
    stallRoofs: [],
    climbablePoles: [],
    platforms,
    houseRoofs: [],
    cameraObstacles: [],
    worldScale: 16,
  });
  return { player, motion };
}

test('Venus walks smoothly up and down Restitution FM curved stairs onto the portico deck', () => {
  const stairHeight = makeRestitutionStairHeight();
  const stairPlatform = {
    kind: 'stair',
    material: 'step',
    minX: 6.3,
    maxX: 10.65,
    minZ: 23.7,
    maxZ: 32.3,
    blockBelow: true,
    contains: (x, z) => stairHeight(x, z) !== null,
    heightAt: (x, z) => stairHeight(x, z) ?? 0,
  };
  const { player, motion } = makeHarness({
    platforms: [stairPlatform],
    humpHeight: (x, z) => stairHeight(x, z) ?? 0,
    clear: (x) => x <= 8.65,
  });

  // Start on ground in front of the curved steps, facing +X (yaw = +PI/2).
  motion.reset(5.8, 28, Math.PI / 2, Math.PI / 2);

  const visitedLevels = new Set();
  let sawSmoothTransition = false;
  for (let i = 0; i < 90; i++) {
    const res = motion.step(0.025, new Set(['forward']), false, 1.8, null, false, false, false);
    const f = motion.footHeight();
    const df = motion.displayFootHeight();
    visitedLevels.add(Math.round(f * 1000));
    if (Math.abs(f - df) > 0.01) sawSmoothTransition = true;
    assert.equal(motion.airborne, false, 'walking up stairs should stay grounded');
    if (f >= 0.61) {
      assert.equal(res.surface, 'step', 'portico and stair steps should report step surface material');
    }
  }

  assert.ok(player.x >= 7.2, `Venus should walk all the way onto the portico deck (x=${player.x})`);
  assert.ok(Math.abs(motion.footHeight() - 0.62) < 0.01, `expected portico height 0.62, got ${motion.footHeight()}`);
  assert.equal(motion.onPlatform, true);
  assert.ok(sawSmoothTransition, 'displayFootHeight should smoothly interpolate across stair rises');
  assert.ok(visitedLevels.has(155) && visitedLevels.has(310) && visitedLevels.has(465) && visitedLevels.has(620),
    `expected Venus to step across all stair treads, saw ${[...visitedLevels].join(', ')}`);

  // Walk back down the stairs to ground (-X, yaw = -PI/2).
  motion.setOrbitYaw(-Math.PI / 2);
  for (let i = 0; i < 100; i++) {
    motion.step(0.025, new Set(['forward']), false, 1.8, null, false, false, false);
    assert.equal(motion.airborne, false, 'walking down gentle stairs should remain grounded');
  }
  assert.ok(player.x < 6.2, `Venus should descend back to street level (x=${player.x})`);
  assert.ok(motion.footHeight() <= 0.01, `expected ground foot height 0, got ${motion.footHeight()}`);
});

test('Venus steps smoothly onto a 0.265m house veranda but is blocked from walking through a 1.05m parapet wall', () => {
  const veranda = { kind: 'veranda', material: 'step', minX: 8.2, maxX: 11.0, minZ: 10, maxZ: 22, topY: 0.265, blockBelow: true };
  const parapet = { kind: 'ledge', material: 'step', minX: 8.2, maxX: 8.55, minZ: 14, maxZ: 18, topY: 1.05, blockBelow: true };
  const { player, motion } = makeHarness({ platforms: [veranda, parapet] });

  // Approach open veranda gap (z = 12) from street (x = 7.4 -> +X): steps right up onto 0.265m stoop.
  motion.reset(7.4, 12, Math.PI / 2, Math.PI / 2);
  for (let i = 0; i < 35; i++) {
    motion.step(0.025, new Set(['forward']), false, 1.8, null, false, false, false);
  }
  assert.ok(player.x > 8.4, `expected Venus to walk onto open veranda (x=${player.x})`);
  assert.ok(Math.abs(motion.footHeight() - 0.265) < 0.01);
  assert.equal(motion.airborne, false);
  assert.equal(motion.surfaceMaterial(), 'step');

  // Approach 1.05m parapet ledge (z = 16) from street (x = 7.4 -> +X): blocked horizontally on ground!
  motion.reset(7.4, 16, Math.PI / 2, Math.PI / 2);
  for (let i = 0; i < 40; i++) {
    motion.step(0.025, new Set(['forward']), false, 1.8, null, false, false, false);
  }
  assert.ok(player.x < 8.15, `tall 1.05m parapet must block ground walk-through (x=${player.x})`);
  assert.equal(motion.footHeight(), 0);
});

test('Venus can jump onto a 1.05m parapet ledge, stand grounded on top, and fall naturally off the tall drop', () => {
  const parapet = { kind: 'ledge', material: 'step', minX: 8.0, maxX: 9.2, minZ: 14, maxZ: 18, topY: 1.05, blockBelow: true };
  const { player, motion } = makeHarness({ platforms: [parapet] });

  // Stand right outside the parapet facing +X, jump forward and settle over the 1.05m ledge.
  motion.reset(7.55, 16, Math.PI / 2, Math.PI / 2);
  let landedOnParapet = false;
  for (let i = 0; i < 80; i++) {
    const held = player.x < 8.55 ? new Set(['forward']) : new Set();
    const res = motion.step(0.025, held, i === 0, 1.8, null, false, false, false);
    if (res.landed && motion.onPlatform) {
      landedOnParapet = true;
      assert.equal(res.surface, 'step');
      break;
    }
  }
  assert.equal(landedOnParapet, true, 'Venus should land cleanly on top of the 1.05m parapet ledge');
  assert.ok(Math.abs(motion.footHeight() - 1.05) < 0.01);
  assert.equal(motion.airborne, false, 'standing on raised platform must NOT report airborne');

  // Walk back off the 1.05m ledge to ground: must detach into gravity fall instead of snapping in 1 frame.
  motion.setOrbitYaw(-Math.PI / 2);
  let sawGravityFall = false;
  let landedOnGround = false;
  for (let i = 0; i < 80; i++) {
    const res = motion.step(0.025, new Set(['forward']), false, 1.8, null, false, false, false);
    if (motion.airborne && motion.footHeight() > 0.1 && motion.footHeight() < 1.04) sawGravityFall = true;
    if (res.landed && motion.footHeight() <= 0.01) {
      landedOnGround = true;
      break;
    }
  }
  assert.equal(sawGravityFall, true, 'stepping off a >0.44m platform should fall smoothly under gravity');
  assert.equal(landedOnGround, true, 'falling off a tall platform should land back on ground');
});

test('From the 0.62m portico, Venus can step up onto a 0.72m cheek wall and 1.04m portico bench, while blocked from ground', () => {
  const portico = { kind: 'stair', material: 'step', minX: 7.2, maxX: 8.8, minZ: 25, maxZ: 31, topY: 0.62, blockBelow: true };
  const cheek = { kind: 'platform', material: 'step', minX: 7.75, maxX: 8.93, minZ: 31.06, maxZ: 31.78, topY: 0.72, blockBelow: true };
  const bench = { kind: 'bench', material: 'step', minX: 8.3, maxX: 8.7, minZ: 28.5, maxZ: 29.8, topY: 1.04, blockBelow: true };
  const { player, motion } = makeHarness({ platforms: [portico, cheek, bench] });

  // From ground (foot = 0), walking into the 0.72m cheek wall is blocked.
  motion.reset(7.1, 31.4, Math.PI / 2, Math.PI / 2);
  for (let i = 0; i < 30; i++) motion.step(0.025, new Set(['forward']), false, 1.8, null, false, false, false);
  assert.ok(player.x < 7.7, `0.72m cheek wall must block ground approach (x=${player.x})`);

  // Starting on the 0.62m portico (facing +X toward the 1.04m bench): +0.42m <= MAX_STEP_UP (0.44m) so she steps right up!
  motion.reset(7.8, 29.1, Math.PI / 2, Math.PI / 2);
  player.y = 0.62;
  player.platform = portico;
  for (let i = 0; i < 20; i++) motion.step(0.025, new Set(['forward']), false, 1.8, null, false, false, false);
  assert.ok(Math.abs(motion.footHeight() - 1.04) < 0.01, `expected step up from 0.62m portico to 1.04m bench, got ${motion.footHeight()}`);
  assert.equal(motion.airborne, false);
});

test('jumpOnly chairs do not snag ground walking but can be jumped onto and stood on', () => {
  const chair = { kind: 'chair', material: 'step', minX: 6.8, maxX: 7.5, minZ: 19.6, maxZ: 20.3, topY: 0.50, blockBelow: false, jumpOnly: true };
  const { player, motion } = makeHarness({ platforms: [chair] });

  // Walking at ground level beside/across chair does not pop upward unexpectedly.
  motion.reset(6.5, 19.95, Math.PI / 2, Math.PI / 2);
  for (let i = 0; i < 15; i++) motion.step(0.025, new Set(['forward']), false, 1.8, null, false, false, false);
  assert.equal(motion.footHeight(), 0);

  // Jumping onto the chair lands cleanly on top of the 0.50m seat.
  motion.reset(6.5, 19.95, Math.PI / 2, Math.PI / 2);
  let landedOnChair = false;
  for (let i = 0; i < 70; i++) {
    const held = player.x < 7.15 ? new Set(['forward']) : new Set();
    const res = motion.step(0.025, held, i === 0, 1.8, null, false, false, false);
    if (res.landed && motion.onPlatform) {
      landedOnChair = true;
      break;
    }
  }
  assert.equal(landedOnChair, true, 'jumping onto a chair should land cleanly on top');
  assert.ok(Math.abs(motion.footHeight() - 0.50) < 0.01);
});

test('igun-street and idia-player wire walkablePlatforms and displayFootHeight cleanly', () => {
  const streetSource = fs.readFileSync('public/episode-one/igun-street.js', 'utf8');
  const idiaSource = fs.readFileSync('public/episode-one/idia-player.js', 'utf8');
  assert.match(streetSource, /restitutionStairHeight/);
  assert.match(streetSource, /walkablePlatforms/);
  assert.match(streetSource, /platforms:\s*walkablePlatforms/);
  assert.match(idiaSource, /motion\.displayFootHeight/);
});
