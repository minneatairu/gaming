const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

function loadStreetPlayer() {
  const source = fs.readFileSync('public/episode-one/street-player.js', 'utf8');
  return vm.runInNewContext(source.replace('export function', 'function') + '\ncreateStreetPlayer');
}

function makeHarness({ stallRoofs = [], climbablePoles = [], vehicles = [], roofBoxes = [], clear = () => true } = {}) {
  const createStreetPlayer = loadStreetPlayer();
  const player = { x: 0, y: 0, z: 0, a: 0, vx: 0, vy: 0, vz: 0, ride: null, stallRoof: null };
  const motion = createStreetPlayer({
    player,
    vehicles: () => vehicles,
    cargoIndex: () => -1,
    roofCargoHeight: () => 0,
    vehicleVisualScale: 1,
    humpHeight: () => 0,
    humpVehicleHeight: () => 0,
    pedClearance: () => 10,
    pedRadius: () => 0.25,
    clear,
    overlapDepth: () => 0,
    roofBoxes,
    stallRoofs,
    climbablePoles,
    houseRoofs: [],
    cameraObstacles: [],
    worldScale: 16,
  });
  return { player, motion };
}

function makeRightStall(z = 20, w = 4.0) {
  const roofBox = [6.21, 3.01, z - w * 0.55 - 0.09, 8.23, 3.59, z + w * 0.55 + 0.09];
  return {
    side: 1,
    x: 7.26,
    z,
    w,
    minX: 6.32,
    maxX: 8.06,
    minZ: z - w * 0.52,
    maxZ: z + w * 0.52,
    frontEdgeX: 6.34,
    heightAt(x) {
      const t = Math.max(0, Math.min(1, (Math.abs(x) - 6.3) / 1.84));
      return 3.1 + 0.35 * t;
    },
    roofBoxes: [roofBox],
  };
}

test('Venus can grab a utility pole, climb up, orbit around, and slide back down to the ground', () => {
  const pole = { kind: 'utility', x: 7.0, z: 23.0, side: 1, radius: 0.145, minY: 0, maxY: 5.35, topY: 7.7 };
  const { player, motion } = makeHarness({ climbablePoles: [pole] });
  motion.reset(6.4, 23.0, Math.PI / 2);

  assert.equal(motion.canClimbPole, true);
  assert.equal(motion.canMantle, true);

  // Press G to latch onto pole.
  motion.step(0.025, new Set(), false, 1.8, null, false, false, true);
  assert.equal(motion.poleClimbing, true);
  assert.equal(motion.climbing?.kind, 'pole');

  // Hold W (forward) to climb upward, once she has struck her opening line.
  const startFoot = motion.footHeight();
  let sawClimbStep = false;
  for (let i = 0; i < 90; i++) {
    const res = motion.step(0.025, new Set(['forward']), false, 1.8, null, false, false, false);
    if (i < 20) assert.equal(motion.footHeight(), startFoot);
    if (res.climbStep) sawClimbStep = true;
  }
  const climbedFoot = motion.footHeight();
  assert.ok(climbedFoot > startFoot + 1.5, `expected upward pole climb, got ${climbedFoot}`);
  assert.ok(sawClimbStep, 'climbing pole should emit tactile climb step cues');

  // Orbit around pole with A/D.
  const xBefore = player.x;
  const zBefore = player.z;
  for (let i = 0; i < 15; i++) {
    motion.step(0.025, new Set(['right']), false, 1.8, null, false, false, false);
  }
  assert.ok(Math.hypot(player.x - xBefore, player.z - zBefore) > 0.08, 'A/D should orbit around pole');

  // Climb back down with S until dismounting cleanly onto ground.
  let dismounted = false;
  for (let i = 0; i < 120; i++) {
    const res = motion.step(0.025, new Set(['backward']), false, 1.8, null, false, false, false);
    if (res.climbLanded && res.climbDescending) {
      dismounted = true;
      break;
    }
  }
  assert.equal(dismounted, true, 'climbing down to ground should cleanly dismount');
  assert.equal(motion.poleClimbing, false);
  assert.ok(motion.footHeight() <= 0.05);
});

test('G at a stall catches its canopy, and a post under a higher one leads up to it', () => {
  const low = makeRightStall(20, 4.0);
  const { player, motion } = makeHarness({ stallRoofs: [low], roofBoxes: low.roofBoxes });
  motion.reset(5.6, 18.4, Math.PI / 2);
  motion.step(0.025, new Set(), false, 0.69, null, false, false, true);
  assert.equal(motion.climbing?.kind, 'ledge');
  for (let i = 0; i < 140 && motion.climbing; i++) motion.step(0.025, new Set(), false, 0.69, null, false, false, false);
  assert.equal(player.stallRoof, low);

  // Out of reach from the street: up the post first, then across to the edge.
  const high = { ...makeRightStall(20, 4.0), heightAt: () => 4.4, roofBoxes: [] };
  const post = { kind: 'stall_post', x: 6.49, z: 18.4, side: 1, radius: 0.08, minY: 0, maxY: 4.4, topY: 4.4, stallRoof: high };
  const tall = makeHarness({ stallRoofs: [high], climbablePoles: [post] });
  tall.motion.reset(6.05, 18.4, Math.PI / 2);
  tall.motion.step(0.025, new Set(), false, 0.69, null, false, false, true);
  assert.equal(tall.motion.poleClimbing, true);
  let caught = false;
  for (let i = 0; i < 260 && tall.motion.climbing; i++) {
    tall.motion.step(0.025, new Set(['forward']), false, 0.69, null, false, false, false);
    caught ||= tall.motion.climbing?.kind === 'ledge';
  }
  assert.ok(caught, 'she pulls up over the edge instead of popping onto it');
  assert.equal(tall.player.stallRoof, high);
  assert.ok(tall.motion.footHeight() >= 4.35);
});

test('Venus can jump directly from the street onto a walkable stall roof and walk across it', () => {
  const sr = makeRightStall(20, 4.0);
  const { player, motion } = makeHarness({ stallRoofs: [sr], roofBoxes: sr.roofBoxes });
  // Stand right outside the front edge facing the stall (+X -> orbitYaw = PI/2).
  motion.reset(5.6, 20.0, Math.PI / 2, Math.PI / 2);

  // Single tap jump while steering forward toward the stall roof.
  const jumpRes = motion.step(0.025, new Set(['forward']), true, 1.8, null, false, true, false);
  assert.equal(jumpRes.jumped, true);

  let landedOnStall = false;
  for (let i = 0; i < 90; i++) {
    const res = motion.step(0.025, new Set(['forward']), false, 1.8, null, false, false, false);
    if (res.landed && player.stallRoof === sr) {
      landedOnStall = true;
      break;
    }
  }
  assert.equal(landedOnStall, true, 'Venus should land cleanly on top of the stall roof');
  assert.equal(motion.onStallRoof, true);
  assert.equal(motion.airborne, false);
  assert.equal(motion.surfaceMaterial(), 'keke');

  // Walking deeper up the pitched stall roof should smoothly raise footHeight along the awning slope.
  const startY = motion.footHeight();
  for (let i = 0; i < 12; i++) {
    motion.step(0.025, new Set(['forward']), false, 1.8, null, false, false, false);
  }
  assert.equal(player.stallRoof, sr);
  assert.ok(motion.footHeight() > startY, 'walking up the pitched canopy should follow its height');
});

test('stall roof uses the vehicle edge-sitting logic: findSittingEdge, walkToSittingEdge, and street-facing seat geometry', () => {
  const sr = makeRightStall(20, 4.0);
  const { player, motion } = makeHarness({ stallRoofs: [sr], roofBoxes: sr.roofBoxes });
  motion.reset(7.4, 20.0, Math.PI / 2);
  player.stallRoof = sr;
  player.y = sr.heightAt(7.4, 20.0);

  const seat = motion.findSittingEdge();
  assert.ok(seat, 'findSittingEdge must find a seat while standing on a stall roof');
  assert.equal(seat.stallRoof, sr);
  assert.equal(seat.spacious, true);
  assert.ok(Array.isArray(seat.handSupports) && seat.handSupports.length === 2, 'must provide two roof handSupports');
  assert.ok(seat.foldedSupport, 'must provide foldedSupport for relaxed roof edge posture');
  assert.ok(Math.abs(seat.x - sr.frontEdgeX) < 1e-6, 'should prefer the street-facing front edge');
  assert.ok(Math.abs(seat.yaw - (-Math.PI / 2)) < 1e-6, 'right-side stall edge should face -X toward the street');

  // Walk smoothly to the edge using walkToSittingEdge until sittingEdge activates.
  for (let i = 0; i < 80; i++) {
    const current = motion.findSittingEdge();
    if (!current || current.distance <= 0.04) break;
    motion.walkToSittingEdge(current, 0.025);
  }
  const seatedEdge = motion.sittingEdge;
  assert.ok(seatedEdge, 'after walking to the stall roof edge, motion.sittingEdge must be active');
  assert.ok(seatedEdge.distance <= 0.05);
  assert.equal(player.stallRoof, sr);
});

test('idia-player, venus-jump-pose, and igun-street wire pole climbing, stall roofs, and stall edge-sitting together', () => {
  const idiaSource = fs.readFileSync('public/episode-one/idia-player.js', 'utf8');
  const poseSource = fs.readFileSync('public/episode-one/venus-climb.js', 'utf8');
  const streetSource = fs.readFileSync('public/episode-one/igun-street.js', 'utf8');

  assert.match(idiaSource, /motion\.player\.stallRoof/);
  assert.match(idiaSource, /motion\.poleClimbing/);
  assert.match(idiaSource, /polePrompt/);
  assert.match(poseSource, /climb\.kind === 'pole'/);
  assert.match(streetSource, /stallRoofs/);
  assert.match(streetSource, /climbablePoles/);
});
