import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { architectureScale } from '../public/episode-one/architecture-scale.js';
import { createStreetPlayer } from '../public/episode-one/street-player.js';
import { createStreetNavigation } from '../public/episode-one/street-navigation.js';

const WORLD_SCALE = 16.0;

function makeMotion({ obstacles = [], roofBoxes = [], platforms = [], humpHeight = () => 0 } = {}) {
  const nav = createStreetNavigation(WORLD_SCALE, -11, obstacles, () => Infinity);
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
    pedRadius: () => 0.19,
    clear: nav.clear,
    overlapDepth: nav.overlapDepth,
    roofBoxes,
    stallRoofs: [],
    climbablePoles: [],
    platforms,
    houseRoofs: [],
    cameraObstacles: [],
    worldScale: WORLD_SCALE,
  });
  return { player, motion, nav };
}

test('architectureScale(16) provides generous horizontal and vertical clearance for Venus across verandas, passages, and Restitution FM', () => {
  const arch = architectureScale(WORLD_SCALE);
  const fullJumpApexHeight = (6.8 * 6.8) / (2 * 11.5) + arch.height; // ~2.70 m above floor

  // Narrowest house (w = 5.3 m) and typical clinic (w = 6.8 m).
  assert.ok(arch.verandaDepth(5.3) >= 2.75, `narrow veranda depth should be >= 2.75 m, got ${arch.verandaDepth(5.3)}`);
  assert.ok(arch.verandaDepth(6.8) >= 3.25, `clinic veranda depth should be >= 3.25 m, got ${arch.verandaDepth(6.8)}`);

  // Ground-floor veranda headroom above 0.265 m slab clears full jump.
  const verandaCeiling = arch.verandaSplitMin - 0.10;
  assert.ok(
    verandaCeiling - 0.265 >= fullJumpApexHeight + 0.35,
    `veranda headroom (${(verandaCeiling - 0.265).toFixed(2)} m) must clear Venus full jump (${fullJumpApexHeight.toFixed(2)} m)`,
  );

  // Side return passage headroom above 0.265 m slab clears full jump.
  assert.ok(
    arch.passageHeight - 0.265 >= fullJumpApexHeight + 0.25,
    `side passage headroom (${(arch.passageHeight - 0.265).toFixed(2)} m) must clear Venus full jump`,
  );

  // Restitution FM curved stairs & portico promenade.
  assert.ok(arch.tread >= 0.40, `stair tread should be >= 0.40 m, got ${arch.tread}`);
  assert.ok(arch.stairAngle >= 0.88, `stair angular sweep should be >= 0.88 rad, got ${arch.stairAngle}`);
  const porticoRadialDepth = (arch.columnRadius - 0.145) - arch.porticoWallRadius;
  assert.ok(porticoRadialDepth >= 2.0, `portico walkway depth should be >= 2.0 m, got ${porticoRadialDepth.toFixed(2)} m`);
  assert.ok(
    arch.porticoCeiling - 0.62 >= fullJumpApexHeight + 0.25,
    `portico soffit headroom (${(arch.porticoCeiling - 0.62).toFixed(2)} m) must clear Venus full jump`,
  );
});

test('Venus can enter, stand, walk, run, turn, jump, and exit through the side passage of a 2-story house veranda', () => {
  const arch = architectureScale(WORLD_SCALE);
  const w = 5.3;
  const d = 5.2;
  const h = 5.9;
  const front = 8.1;
  const depth = arch.verandaDepth(w);
  const recess = front + depth;
  const back = front + w;
  const zCenter = 20;
  const left = zCenter - d / 2;
  const right = zCenter + d / 2;
  const split = Math.max(arch.verandaSplitMin, h * 0.52);
  const ceiling = split - 0.10;
  const passageTop = Math.min(split - 0.14, arch.passageHeight);

  const obstacles = [
    [recess, left, back, right], // rear house wall
    // Side return piers (0.22 m each)
    [front, left, front + 0.22, left + 0.19],
    [recess - 0.22, left, recess, left + 0.19],
    [front, right - 0.19, front + 0.22, right],
    [recess - 0.22, right - 0.19, recess, right],
  ];
  const bays = arch.verandaBays(d);
  const colX = front + 0.2;
  for (let j = 0; j <= bays; j++) {
    const cz = left + 0.18 + (j * (d - 0.36)) / bays;
    obstacles.push([colX - 0.13, cz - 0.13, colX + 0.13, cz + 0.13]);
  }
  const roofBoxes = [
    [front, ceiling, left, recess, ceiling + 0.22, right],
    [front, passageTop, left, recess, h, left + 0.19],
    [front, passageTop, right - 0.19, recess, h, right],
  ];
  const verandaPlatform = {
    kind: 'veranda',
    material: 'step',
    minX: front,
    maxX: recess,
    minZ: left,
    maxZ: right,
    topY: 0.265,
    blockBelow: true,
  };
  const { player, motion } = makeMotion({
    obstacles,
    roofBoxes,
    platforms: [verandaPlatform],
    humpHeight: (x, z) => (x >= front && x <= recess && z >= left && z <= right ? 0.265 : 0),
  });

  // 1. Enter veranda through the open south bay (centered around left + 0.18 + spacing/2).
  const spacing = (d - 0.36) / bays;
  const openBayZ = left + 0.18 + spacing * 0.5;
  motion.reset(7.4, openBayZ, Math.PI / 2, Math.PI / 2);
  for (let i = 0; i < 50; i++) {
    motion.step(0.025, new Set(['forward']), false, arch.height, null, false, false, false);
  }
  assert.ok(player.x > front + 1.2, `Venus should walk comfortably deep into the veranda (x=${player.x.toFixed(2)})`);
  assert.ok(Math.abs(motion.footHeight() - 0.265) < 0.01);

  // 2. Turn north and run + perform a full jump inside the veranda without hitting the ceiling.
  motion.setOrbitYaw(0); // +Z north
  const zBeforeJump = player.z;
  let peakFoot = motion.footHeight();
  for (let i = 0; i < 45; i++) {
    motion.step(0.025, new Set(['forward', 'run']), i === 0, arch.height, null, false, false, false);
    peakFoot = Math.max(peakFoot, motion.footHeight());
  }
  assert.ok(peakFoot > 0.265 + 1.5, `full jump inside veranda should reach > 1.5 m rise, got ${(peakFoot - 0.265).toFixed(2)} m`);
  assert.ok(player.z > zBeforeJump + 1.8, `running & jumping lengthwise inside veranda should not stall (dz=${(player.z - zBeforeJump).toFixed(2)})`);

  // 3. Continue running straight through the north side return passage out into the side alley!
  for (let i = 0; i < 60; i++) {
    motion.step(0.025, new Set(['forward', 'run']), i === 5, arch.height, null, false, false, false);
  }
  assert.ok(player.z > right + 0.5, `Venus should run and jump cleanly out through the side return passage (z=${player.z.toFixed(2)}, right=${right})`);
});

test('Venus can run up expanded Restitution FM curved stairs, turn around on the portico, and perform a full jump under the soffit', () => {
  const arch = architectureScale(WORLD_SCALE);
  const cx = 11.45;
  const cz = 28.69;
  const deckR = arch.landingRadius;
  const outerR = deckR + 3 * arch.tread;
  const innerR = arch.porticoWallRadius - 0.08;

  const stairHeight = (x, z) => {
    const dx = cx - x;
    const dz = z - cz;
    const r = Math.hypot(dx, dz);
    const ang = Math.abs(Math.atan2(dz, dx));
    if (ang <= 1.38 && r <= deckR && r >= innerR) return 0.62;
    if (ang <= arch.stairAngle && r <= outerR && r > deckR) {
      const stepIdx = Math.min(3, Math.floor((outerR - r) / arch.tread));
      return 0.155 * (stepIdx + 1);
    }
    return null;
  };

  const obstacles = [];
  for (const ang of [-1.02, -0.51, 0, 0.51, 1.02]) {
    const colX = cx - arch.columnRadius * Math.cos(ang);
    const colZ = cz + arch.columnRadius * Math.sin(ang);
    obstacles.push([colX - 0.145, colZ - 0.145, colX + 0.145, colZ + 0.145]);
  }
  for (let i = 0; i < 14; i++) {
    const a0 = 1.48 - (i * 2.96) / 14;
    const a1 = 1.48 - ((i + 1) * 2.96) / 14;
    const x0 = cx - arch.porticoWallRadius * Math.cos(a0);
    const z0 = cz + arch.porticoWallRadius * Math.sin(a0);
    const x1 = cx - arch.porticoWallRadius * Math.cos(a1);
    const z1 = cz + arch.porticoWallRadius * Math.sin(a1);
    obstacles.push([Math.min(x0, x1) - 0.08, Math.min(z0, z1) - 0.08, Math.max(x0, x1) + 0.08, Math.max(z0, z1) + 0.08]);
  }

  const stairPlatform = {
    kind: 'stair',
    material: 'step',
    minX: cx - outerR - 0.1,
    maxX: cx,
    minZ: cz - outerR - 0.1,
    maxZ: cz + outerR + 0.1,
    blockBelow: true,
    contains: (x, z) => stairHeight(x, z) !== null,
    heightAt: (x, z) => stairHeight(x, z) ?? 0,
  };
  // Include portico soffit as a roofBox to verify full jump clears it with room to spare!
  const soffitBox = [cx - arch.canopyRadius, arch.porticoCeiling, cz - arch.canopyRadius, cx, arch.porticoCeiling + 0.96, cz + arch.canopyRadius];
  const { player, motion } = makeMotion({
    obstacles,
    roofBoxes: [soffitBox],
    platforms: [stairPlatform],
    humpHeight: (x, z) => stairHeight(x, z) ?? 0,
  });

  // Approach slightly off-center (between columns at ang = 0 and ang = 0.51 -> z ≈ cz + 1.05) until mid-promenade (x ≈ 8.45).
  motion.reset(5.6, cz + 1.05, Math.PI / 2, Math.PI / 2);
  for (let i = 0; i < 80 && player.x < 8.45; i++) {
    motion.step(0.025, new Set(['forward', 'run']), false, arch.height, null, false, false, false);
  }
  assert.ok(player.x >= 8.35, `Venus should run past the columns onto the portico promenade (x=${player.x.toFixed(2)})`);
  assert.ok(Math.abs(motion.footHeight() - 0.62) < 0.01);

  // Turn south along the curved portico promenade and perform a full jump under the soffit.
  motion.setOrbitYaw(Math.PI); // -Z south
  const zStart = player.z;
  let peakY = motion.footHeight();
  for (let i = 0; i < 48; i++) {
    motion.step(0.025, new Set(['forward', 'run']), i === 0, arch.height, null, false, false, false);
    peakY = Math.max(peakY, motion.footHeight());
  }
  assert.ok(peakY > 0.62 + 1.5, `full jump on Restitution FM portico must reach > 1.5 m rise, got ${(peakY - 0.62).toFixed(2)} m`);
  assert.ok(zStart - player.z > 1.9, `Venus should run & jump smoothly around the portico promenade (dz=${(zStart - player.z).toFixed(2)})`);
});

test('Venus can walk, run, and perform a full jump under widened market stall covered walkways and raised entrance parasols', () => {
  const arch = architectureScale(WORLD_SCALE);
  const streetSource = fs.readFileSync('public/episode-one/igun-street.js', 'utf8');

  const outerMatch = streetSource.match(/const STALL_OUTER_X = ([0-9.]+);/);
  const depthMatch = streetSource.match(/const STALL_DEPTH = ([0-9.]+);/);
  const frontMatch = streetSource.match(/s\.front = range\(([0-9.]+),\s*([0-9.]+)\);/);
  assert.ok(outerMatch && depthMatch && frontMatch, 'stall walkway constants must be defined');

  const outerX = Number(outerMatch[1]);
  const stallDepth = Number(depthMatch[1]);
  const minFrontH = Number(frontMatch[1]);
  assert.ok(stallDepth >= 2.05, `market stall covered walkway depth (${stallDepth} m) should be >= 2.05 m`);
  assert.ok(minFrontH >= 3.15, `market stall canopy front height (${minFrontH} m) should be >= 3.15 m`);

  // Simulate walking, running, and full-jumping completely through a widened intact market stall walkway.
  const zMid = 40;
  const sw = 4.0;
  const postOuter = outerX + 0.14;
  const postInner = outerX + stallDepth - 0.10;
  const obstacles = [
    [postOuter - 0.055, zMid - sw * 0.48 - 0.055, postOuter + 0.055, zMid - sw * 0.48 + 0.055],
    [postOuter - 0.055, zMid + sw * 0.48 - 0.055, postOuter + 0.055, zMid + sw * 0.48 + 0.055],
    [postInner - 0.055, zMid - sw * 0.48 - 0.055, postInner + 0.055, zMid - sw * 0.48 + 0.055],
    [postInner - 0.055, zMid + sw * 0.48 - 0.055, postInner + 0.055, zMid + sw * 0.48 + 0.055],
  ];
  const stallRoofBox = [outerX - 0.09, minFrontH - 0.09, zMid - sw * 0.55, outerX + stallDepth + 0.09, minFrontH + 0.55, zMid + sw * 0.55];
  const { player, motion } = makeMotion({ obstacles, roofBoxes: [stallRoofBox] });

  motion.reset(outerX + stallDepth * 0.5, zMid - 2.4, 0, 0);
  let peakY = 0;
  for (let i = 0; i < 110; i++) {
    motion.step(0.025, new Set(['forward', 'run']), i === 18, arch.height, null, false, false, false);
    peakY = Math.max(peakY, motion.footHeight());
  }
  assert.ok(peakY > 1.5, `full jump under market stall walkway should reach > 1.5 m rise, got ${peakY.toFixed(2)} m`);
  assert.ok(player.z > zMid + 2.2, `Venus should run & jump cleanly through the market stall covered walkway (z=${player.z.toFixed(2)})`);

  // Verify entrance parasol pole heights are raised so overhead boxes clear Venus.
  const umbrellaHeights = [...streetSource.matchAll(/\{\s*x:\s*-?[0-9.]+,\s*z:\s*-?[0-9.]+,\s*r:\s*[0-9.]+,\s*h:\s*([0-9.]+)/g)].map(m => Number(m[1]));
  assert.equal(umbrellaHeights.length, 3, 'expected 3 entrance umbrella specs');
  for (const uh of umbrellaHeights) {
    assert.ok(uh >= 3.55, `entrance parasol height (${uh} m) should be >= 3.55 m for comfortable headroom`);
  }
});
