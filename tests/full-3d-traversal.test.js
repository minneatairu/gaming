import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createStreetPlayer } from '../public/episode-one/street-player.js';

function createPlayerHarness(overrides = {}) {
  const player = { x: 0, z: 0, y: 0, vy: 0, a: 0, reverse: false, ride: null, stallRoof: null, platform: null };
  const motion = createStreetPlayer({
    player,
    vehicles: () => [],
    cargoIndex: () => [],
    roofCargoHeight: () => 0,
    vehicleVisualScale: 1,
    humpHeight: () => 0,
    humpVehicleHeight: () => 0,
    pedClearance: () => 10,
    pedRadius: 0.45,
    clear: () => true,
    overlapDepth: () => 0,
    solidBoxes: [],
    worldBounds: { west: -26, east: 26, south: -30, north: 151 },
    actorRadius: 0.45,
    roofBoxes: [],
    stallRoofs: [],
    climbablePoles: [],
    platforms: [],
    houseRoofs: [],
    cameraObstacles: [],
    jumpBoost: () => 1,
    worldScale: 6.4,
    ...overrides,
  });
  return { player, motion };
}

function stepFrames(motion, frames, dt = 1 / 60, opts = {}) {
  const results = [];
  for (let i = 0; i < frames; i++) {
    const frameOpts = typeof opts === 'function' ? opts(i) : opts;
    const held = frameOpts.held ?? new Set();
    const jump = Boolean(frameOpts.jump);
    const actorHeight = frameOpts.height ?? 1.72;
    const quadruped = Boolean(frameOpts.quadruped);
    const mantle = Boolean(frameOpts.mantle);
    results.push(motion.step(dt, held, jump, actorHeight, undefined, quadruped, jump, mantle));
  }
  return results;
}

test('torn stall supports Venus on intact fabric and drops her cleanly through an open tear under gravity', () => {
  // Stall from x=5..8, z=10..14; tear cutout removes front half (x < 6.4) for z in [11, 13]
  const tornStall = {
    side: 1,
    x: 6.5,
    z: 12,
    w: 4,
    minX: 5.0,
    maxX: 8.0,
    minZ: 10.0,
    maxZ: 14.0,
    frontEdgeX: 5.04,
    contains(x, z) {
      if (x < 5.0 || x > 8.0 || z < 10.0 || z > 14.0) return false;
      if (z >= 11.0 && z <= 13.0 && x < 6.4) return false; // open tear cutout
      return true;
    },
    heightAt(x) {
      const t = Math.max(0, Math.min(1, (x - 5.0) / 3.0));
      return 2.25 + 0.55 * t;
    },
    roofBoxes: [],
  };

  const { player, motion } = createPlayerHarness({ stallRoofs: [tornStall] });
  // Drop Venus onto intact rear fabric (x = 7.2, z = 12)
  player.x = 7.2;
  player.z = 12.0;
  player.y = 3.2;
  player.vy = -1.0;

  stepFrames(motion, 45);
  assert.equal(motion.onStallRoof, true, 'Venus should land and stand on intact cloth of a torn stall');
  assert.equal(motion.surfaceMaterial(), 'keke');
  assert.ok(Math.abs(motion.footHeight() - tornStall.heightAt(7.2)) < 0.05);

  // Now move Venus forward into the tear cutout (toward -x, orbitYaw = -PI/2 -> forward is -x)
  motion.setOrbitYaw(-Math.PI / 2);
  stepFrames(motion, 50, 1 / 60, {
    held: new Set(['forward']),
  });

  assert.equal(motion.onStallRoof, false, 'Venus must drop through the open tear cutout');
  // Continue falling under gravity to the ground
  stepFrames(motion, 60);
  assert.ok(player.x < 6.4, `expected Venus inside tear region, got x=${player.x}`);
  assert.ok(motion.footHeight() < 0.05, `expected Venus to fall to ground under gravity, got foot=${motion.footHeight()}`);
});

test('collapsed stall canopy supports walking on sloped cloth while allowing movement under elevated space', () => {
  const collapsedStall = {
    side: 1,
    x: 6.5,
    z: 24,
    w: 4,
    minX: 4.8,
    maxX: 8.1,
    minZ: 22.0,
    maxZ: 26.0,
    frontEdgeX: 4.9,
    contains(x, z) {
      return x >= 4.8 && x <= 8.1 && z >= 22.0 && z <= 26.0;
    },
    heightAt(x) {
      const t = Math.max(0, Math.min(1, (x - 4.8) / 3.3));
      return 1.35 + 1.25 * t;
    },
    roofBoxes: [],
  };

  const { player, motion } = createPlayerHarness({ stallRoofs: [collapsedStall] });
  player.x = 6.2;
  player.z = 24.0;
  player.y = 2.6;
  player.vy = -0.5;

  stepFrames(motion, 45);
  assert.equal(motion.onStallRoof, true, 'Venus should land solidly on a collapsed stall canopy');
  assert.ok(Math.abs(motion.footHeight() - collapsedStall.heightAt(player.x)) < 0.05);

  // Walking uphill along the collapsed canopy follows its slope cleanly
  motion.setOrbitYaw(Math.PI / 2); // +x
  const startY = motion.footHeight();
  stepFrames(motion, 25, 1 / 60, {
    held: new Set(['forward']),
  });
  assert.equal(motion.onStallRoof, true);
  assert.ok(motion.footHeight() > startY + 0.1, 'walking up the sloped collapsed canopy should raise foot height smoothly');
});

test('biped Venus walks on 2nd-floor veranda balconies, bumps ceilings underneath, and traverses pitched building roofs', () => {
  // Two-story house on right side: veranda x in [8.1, 10.1], core x in [10.1, 14.1], z in [10, 18], h = 6.4
  const solidBoxes = [
    // Ground-to-2nd-floor balcony slab (ceiling at 3.28, balcony floor at 3.50)
    { box: [8.1, 3.28, 10.0, 10.1, 3.50, 18.0], walkableTop: true, material: 'step' },
    // Top roof slab
    { box: [8.1, 6.25, 10.0, 10.1, 6.40, 18.0], walkableTop: true, material: 'tin_roof' },
    // Main house core
    { box: [10.1, 0, 10.0, 14.1, 6.40, 18.0], walkableTop: true, material: 'tin_roof' },
  ];
  const houseRoofs = [
    { x: 11.1, z: 14.0, w: 6.0, d: 8.0, h: 6.4, eaveX: 0.2, eaveZ: 0.2, rise: 0.85 },
  ];

  const { player, motion } = createPlayerHarness({ solidBoxes, houseRoofs });

  // 1. Underneath the veranda slab on the ground floor: jumping bumps the ceiling instead of phasing through
  player.x = 9.0;
  player.z = 14.0;
  player.y = 0;
  let maxHeadY = 0;
  stepFrames(motion, 45, 1 / 60, (i) => {
    maxHeadY = Math.max(maxHeadY, motion.footHeight() + 1.72);
    return { jump: i === 0, height: 1.72 };
  });
  assert.ok(maxHeadY <= 3.30, `head should bump veranda ceiling at 3.28m, got maxHeadY=${maxHeadY}`);

  // 2. Standing on the 2nd-floor veranda balcony
  player.x = 9.1;
  player.z = 14.0;
  player.y = 3.6;
  player.vy = -0.2;
  stepFrames(motion, 25);
  assert.ok(Math.abs(motion.footHeight() - 3.50) < 0.04, `Venus should stand on 2nd-floor balcony at 3.50m, got ${motion.footHeight()}`);
  // Walk along the balcony in +z
  motion.setOrbitYaw(0);
  stepFrames(motion, 20, 1 / 60, { held: new Set(['forward']) });
  assert.ok(player.z > 14.3, 'Venus should walk freely along the 2nd-floor veranda balcony');
  assert.ok(Math.abs(motion.footHeight() - 3.50) < 0.04);

  // 3. Standing and walking across the pitched tin roof as a BIPED (not quadruped!)
  player.x = 8.8;
  player.z = 14.0;
  player.y = 7.4;
  player.vy = -0.5;
  stepFrames(motion, 50);
  assert.equal(motion.surfaceMaterial(), 'tin_roof', 'biped Venus should get tin_roof surface material on pitched house roofs');
  const eaveFoot = motion.footHeight();
  assert.ok(eaveFoot >= 6.4 && eaveFoot < 7.3, `expected foot on pitched roof slope, got ${eaveFoot}`);
  assert.ok(Math.abs(motion.supportHeightBelow() - eaveFoot) < 0.05, 'supportHeightBelow should anchor contact shadow onto roof');

  // Walk up toward the gable ridge (x = 11.1)
  motion.setOrbitYaw(Math.PI / 2);
  stepFrames(motion, 45, 1 / 60, { held: new Set(['forward']) });
  assert.ok(player.x > 10.2, `biped Venus should walk onto roof core without invisible 2D block, got x=${player.x}`);
  assert.ok(motion.footHeight() > eaveFoot + 0.25, 'walking toward gable ridge should follow pitched roof height');
});

test('universal ledge mantling pulls Venus up onto elevated balconies and rooftops only when G is pressed', () => {
  const solidBoxes = [
    // Elevated terrace/balcony block from x=2.0..6.0, z=-2..2, height = 1.65m
    { box: [2.0, 0, -2.0, 6.0, 1.65, 2.0], walkableTop: true, material: 'step' },
  ];

  // A. Manual G mantle from standing in front of ledge
  const manual = createPlayerHarness({ solidBoxes });
  manual.player.x = 1.35;
  manual.player.z = 0;
  manual.player.a = Math.PI / 2; // facing +x toward ledge
  manual.motion.setOrbitYaw(Math.PI / 2);

  assert.equal(manual.motion.canClimbLedge, true, 'canClimbLedge should be true when facing a reachable ledge');
  assert.equal(manual.motion.canMantle, true, 'canMantle should include reachable ledges');

  stepFrames(manual.motion, 1, 1 / 60, { mantle: true });
  assert.equal(manual.motion.climbing?.kind, 'ledge', 'pressing G near a ledge should start a ledge mantle');

  stepFrames(manual.motion, 90);
  assert.equal(manual.motion.climbing, null, 'ledge mantle should complete cleanly');
  assert.ok(manual.player.x >= 2.0, `Venus should finish on top of the ledge, got x=${manual.player.x}`);
  assert.ok(Math.abs(manual.motion.footHeight() - 1.65) < 0.05, `Venus should stand at ledge top 1.65m, got ${manual.motion.footHeight()}`);

  // B. Double-jumping and steering into a 3.85m rooftop edge
  const jumpAtRoof = pressAt => {
    const { player, motion } = createPlayerHarness({ solidBoxes: [
      { box: [2.0, 0, -2.0, 6.0, 3.85, 2.0], walkableTop: true, material: 'tin_roof' },
    ] });
    player.x = 1.15;
    player.z = 0;
    player.a = Math.PI / 2;
    motion.setOrbitYaw(Math.PI / 2);
    let climbed = false;
    stepFrames(motion, 170, 1 / 60, i => {
      if (motion.climbing) climbed = true;
      return { held: new Set(['forward']), jump: i === 0 || i === 18, mantle: i === pressAt };
    });
    return { climbed, x: player.x, foot: motion.footHeight() };
  };
  const untouched = jumpAtRoof(-1);
  assert.equal(untouched.climbed, false, 'steering into a ledge never climbs by itself');
  assert.ok(untouched.x < 2 && untouched.foot < .05, 'she drops back to the street');
  for (const pressAt of [22, 30, 38]) {
    const pressed = jumpAtRoof(pressAt);
    assert.ok(pressed.climbed, `G in the air grabs the ledge (frame ${pressAt})`);
    assert.ok(pressed.x >= 2 && Math.abs(pressed.foot - 3.85) < .05, `and pulls her onto the roof (${pressed.x}, ${pressed.foot})`);
  }
});

test('a climb press that finds nothing expires instead of grabbing a later ledge', () => {
  const { player, motion } = createPlayerHarness({ solidBoxes: [
    { box: [6.0, 0, -2.0, 9.0, 1.2, 2.0], walkableTop: true, material: 'step' },
  ] });
  player.x = 0;
  player.z = 0;
  player.a = Math.PI / 2;
  motion.setOrbitYaw(Math.PI / 2);
  let climbed = false;
  stepFrames(motion, 240, 1 / 60, i => {
    if (motion.climbing) climbed = true;
    return { held: new Set(['forward']), jump: i === 0, mantle: i === 3 };
  });
  assert.equal(climbed, false);
});

test('worldBounds keeps Venus inside Igùn Street while allowing elevated traversal', () => {
  const { player, motion } = createPlayerHarness({
    worldBounds: { west: -26, east: 26, south: -30, north: 151 },
  });
  player.x = 25.2;
  player.z = 10;
  motion.setOrbitYaw(Math.PI / 2);
  stepFrames(motion, 40, 1 / 60, { held: new Set(['forward', 'shift']) });
  assert.ok(player.x <= 26 - 0.44, `Venus must stay inside eastern worldBounds, got x=${player.x}`);
});

test('igun-street.js wires all stalls (including damaged/collapsed), 3D solidBoxes, and Restitution FM upper tiers', () => {
  const source = fs.readFileSync('public/episode-one/igun-street.js', 'utf8');
  assert.ok(!source.includes(".filter(s => !s.tear && s.kind !== 'collapsed')"), 'stallRoofs must include torn and collapsed stalls');
  assert.ok(source.includes('solidBoxes: playerSolidBoxes'), 'createStreetPlayer must receive 3D solidBoxes');
  assert.ok(source.includes('worldBounds: playerBounds') &&
    source.includes('streetBounds = { west: -26, east: 26, south: -30, north: 151 }, playerBounds = { ...streetBounds }'), 'createStreetPlayer must receive worldBounds');
  assert.ok(source.includes('upperSolidBoxes') && source.includes('upperPlatforms'), 'Restitution FM must expose upperSolidBoxes and upperPlatforms');
  assert.ok(source.includes('canopyCut(s, C(u, 0, 1))'), 'stallRoofs.contains must check canopyCut for physically honest tear drop-through');
});
