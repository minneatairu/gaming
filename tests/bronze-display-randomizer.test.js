const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

function loadRandomizer() {
  const source = fs.readFileSync('public/episode-one/bronze-display-randomizer.js', 'utf8');
  const transformed = source
    .replace(/export const /g, 'const ')
    .replace(/export function /g, 'function ');
  return vm.runInNewContext(
    `${transformed}\n({ DISPLAY_SURFACES, MAX_BRONZE_TILT, MAX_GROUP_SIZE, MIN_BRONZE_CLEARANCE, randomizeBronzeOrientation, arrangeDisplayGroup, selectRandomizedBronzeDisplays, toPickupTuple })`,
  );
}

function makePrng(seed) {
  let state = seed >>> 0;
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

function buildMockStreetCatalog(scale = 16) {
  const candidates = [];
  const add = (id, lx, ly, lz, surface, side, opts = {}) => {
    candidates.push({
      id,
      lx,
      ly,
      lz,
      x: lx * scale,
      y: ly * scale,
      z: (-11 - lz) * scale,
      yaw: side > 0 ? -Math.PI / 2 : Math.PI / 2,
      surface,
      side,
      reach: (opts.reach ?? 0.5) * scale,
      landmark: opts.landmark ?? null,
      tutorialSafe: opts.tutorialSafe ?? surface !== 'stall_roof',
    });
  };

  for (let i = 0; i < 14; i++) {
    const side = i % 2 === 0 ? -1 : 1;
    const lz = 8 + i * 7.8;
    add(`stoop-${i}`, side * 8.54, 0.265, lz, 'stoop', side);
    add(`ledge-${i}`, side * 8.3, 1.15, lz + 2.4, 'ledge', side, { reach: 0.58 });
    add(`chair-${i}`, side * 7.45, 0.59, lz + 1.2, 'chair', side, { reach: 0.48 });
    if (i % 2 === 0) {
      add(`stall-roof-${i}`, side * 6.55, 3.15, lz + 3.1, 'stall_roof', side, {
        reach: 0.78,
        tutorialSafe: false,
      });
    }
  }
  // Restitution FM curved staircase, portico, cheek walls, and bench
  for (let s = 0; s < 3; s++) {
    for (let a = 0; a < 4; a++) {
      const ang = -0.82 + a * 0.55;
      const r = 3.84 - s * 0.18 - 0.08;
      add(
        `radio-stair-${s}-${a}`,
        10.65 - r * Math.cos(ang),
        (s + 1) * 0.155,
        28 + r * Math.sin(ang),
        'radio_stair',
        1,
        { landmark: 'restitution-fm', reach: 0.42 },
      );
    }
  }
  add('radio-cheek-south', 8.06, 0.72, 24.7, 'ledge', 1, { landmark: 'restitution-fm', reach: 0.65 });
  add('radio-cheek-north', 8.06, 0.72, 31.3, 'ledge', 1, { landmark: 'restitution-fm', reach: 0.65 });
  add('radio-bench', 8.43, 1.04, 29.18, 'chair', 1, { landmark: 'restitution-fm', reach: 0.56 });

  return candidates;
}

test('randomizer distributes Bronzes across all five environmental surface categories and varies across sessions', () => {
  const { DISPLAY_SURFACES, selectRandomizedBronzeDisplays, toPickupTuple } = loadRandomizer();
  const catalog = buildMockStreetCatalog();

  const sessionA = selectRandomizedBronzeDisplays(catalog, 26, { rng: makePrng(101) });
  const sessionB = selectRandomizedBronzeDisplays(catalog, 26, { rng: makePrng(2024) });
  const sessionC = selectRandomizedBronzeDisplays(catalog, 26, { rng: makePrng(98765) });

  for (const [label, layout] of [['A', sessionA], ['B', sessionB], ['C', sessionC]]) {
    assert.equal(layout.length, 26, `session ${label} should fill requested display count`);
    const counts = Object.fromEntries(DISPLAY_SURFACES.map(s => [s, 0]));
    for (const spot of layout) counts[spot.surface] = (counts[spot.surface] || 0) + 1;

    for (const surface of DISPLAY_SURFACES) {
      assert.ok(counts[surface] >= 1, `session ${label} must include at least one ${surface} display`);
    }
    assert.ok(counts.stall_roof <= 6, `session ${label} should keep stall roofs balanced (${counts.stall_roof})`);
    assert.ok(counts.radio_stair <= 3, `session ${label} should not overcrowd the radio station staircase`);

    // Must include a tutorial-safe, non-roof display near the street entrance.
    const earlySafe = layout.find(spot => spot.lz <= 28 && spot.surface !== 'stall_roof' && spot.tutorialSafe);
    assert.ok(earlySafe, `session ${label} must provide an approachable near-entrance Bronze`);

    // Both left and right street sides must be represented.
    const leftCount = layout.filter(s => s.side < 0).length;
    const rightCount = layout.filter(s => s.side > 0).length;
    assert.ok(leftCount >= 8 && rightCount >= 8, `session ${label} should balance both street sides`);

    // Verify tuple conversion keeps [x, z] destructuring compatibility while preserving elevation & metadata.
    const tuple = toPickupTuple(layout[0]);
    const [x, z, y, yaw, surface, reach] = tuple;
    assert.equal(x, layout[0].x);
    assert.equal(z, layout[0].z);
    assert.equal(y, layout[0].y);
    assert.equal(yaw, layout[0].yaw);
    assert.equal(surface, layout[0].surface);
    assert.equal(reach, layout[0].reach);
  }

  // Different sessions must produce distinct arrangements.
  const idsA = sessionA.map(s => s.id).join(',');
  const idsB = sessionB.map(s => s.id).join(',');
  const idsC = sessionC.map(s => s.id).join(',');
  assert.notEqual(idsA, idsB, 'session A and session B should randomize Bronze spots');
  assert.notEqual(idsB, idsC, 'session B and session C should randomize Bronze spots');
  assert.notEqual(idsA, idsC, 'session A and session C should randomize Bronze spots');
});

test('fund-pickups places Bronzes flush on elevated surfaces, rotates outward, and enforces realistic roof jump reach', () => {
  const source = fs.readFileSync('public/episode-one/fund-pickups.js', 'utf8');
  const labels = [];
  const document = {
    createElement() {
      const classes = new Set();
      return {
        style: {},
        remove() { this.removed = true; },
        classList: {
          contains: k => classes.has(k),
          toggle: (k, on) => (on ? classes.add(k) : classes.delete(k)),
        },
      };
    },
  };
  const create = vm.runInNewContext(source.replace('export ', '') + '\ncreateFundPickups', { document });
  class Vec {
    constructor() { this.x = 0; this.y = 0; this.z = 0; }
    set(x, y, z) { Object.assign(this, { x, y, z }); return this; }
    project() { return this; }
  }
  const meshes = [];
  const bronzeHead = {
    height: 11.6,
    width: 7.4,
    clone() {
      const node = {
        position: new Vec(),
        rotation: { x: 0, y: 0, z: 0 },
        getWorldPosition(out) { return out.set(this.position.x, this.position.y, this.position.z); },
      };
      meshes.push(node);
      return node;
    },
  };
  const THREE = { Vector3: Vec };
  const lots = [
    { id: 'chair-lot', name: 'Bronze on Chair', amount: 1200 },
    { id: 'ledge-lot', name: 'Bronze on Ledge', amount: 2400 },
    { id: 'roof-lot', name: 'Bronze on Stall Roof', amount: 3600 },
  ];
  const placements = [
    [118, -260, 9.5, -1.5, 'chair', 7.6],
    [132, -400, 18.4, -1.57, 'ledge', 9.2],
    [104, -560, 50.4, -1.45, 'stall_roof', 12.4],
  ];
  const collected = [];
  const update = create(
    THREE,
    { add() {}, remove() {} },
    0,
    { append: el => labels.push(el) },
    {},
    lots,
    placements,
    lot => { collected.push(lot.id); return true; },
    null,
    null,
    lots.map(l => l.id),
    { bronzeHead },
  );

  // Flush placement on elevated surfaces & outward yaw applied.
  assert.ok(Math.abs(meshes[0].position.y - (9.5 + 11.6 / 2 + 0.08)) < 1e-6);
  assert.equal(meshes[0].rotation.y, -1.5);
  assert.ok(Math.abs(meshes[1].position.y - (18.4 + 11.6 / 2 + 0.08)) < 1e-6);
  assert.ok(Math.abs(meshes[2].position.y - (50.4 + 11.6 / 2 + 0.08)) < 1e-6);

  // Targets expose tutorialSafe=false on stall_roof and tutorialSafe=true on chair/ledge.
  const targets = update.getTargets();
  assert.equal(targets.find(t => t.id === 'chair-lot').tutorialSafe, true);
  assert.equal(targets.find(t => t.id === 'ledge-lot').tutorialSafe, true);
  assert.equal(targets.find(t => t.id === 'roof-lot').tutorialSafe, false);

  // Walking on ground directly underneath a stall-roof Bronze must NOT silently collect it.
  update({ x: 104, y: 0, z: -560 }, 0, '', false, null, 0.05);
  assert.deepEqual(collected, [], 'ground walk under stall roof must not auto-collect roof Bronze');
  assert.equal(
    update.getNearbyCandidates({ x: 104, y: 0, z: -560 }, '', 11.5).length,
    0,
    'ground position far below stall roof should not trigger roof liquidation prompt',
  );

  // Jumping beside the stall front edge (footHeight = 28) brings the roof Bronze into reach & collects it.
  assert.equal(
    update.getNearbyCandidates({ x: 96, y: 24, z: -560 }, '', 11.5).map(c => c.id)[0],
    'roof-lot',
    'jumping beside the stall edge exposes the stall-roof Bronze for collection',
  );
  update({ x: 96, y: 28, z: -560 }, 28, '', false, null, 0.05);
  assert.deepEqual(collected, ['roof-lot']);

  // Standing beside the veranda parapet ledge collects the ledge Bronze smoothly on foot.
  update({ x: 124, y: 0, z: -400 }, 0, '', false, null, 0.05);
  assert.deepEqual(collected, ['roof-lot', 'ledge-lot']);

  // Walking up to the plastic chair collects the chair Bronze smoothly on foot.
  update({ x: 112, y: 0, z: -260 }, 0, '', false, null, 0.05);
  assert.deepEqual(collected, ['roof-lot', 'ledge-lot', 'chair-lot']);
});

test('igun-street populates environmental Bronze displays across stoops, ledges, chairs, radio stairs, and intact stall roofs', () => {
  const streetSource = fs.readFileSync('public/episode-one/igun-street.js', 'utf8');
  assert.match(streetSource, /selectRandomizedBronzeDisplays/);
  assert.match(streetSource, /surface:\s*'stoop'/);
  assert.match(streetSource, /surface:\s*'ledge'/);
  assert.match(streetSource, /surface:\s*'chair'/);
  assert.match(streetSource, /surface:\s*'radio_stair'/);
  assert.match(streetSource, /surface:\s*'stall_roof'/);
  assert.match(streetSource, /createPickupPositions/);
});

test('Bronze orientation randomizer flips across all directions & side-lying poses but NEVER top-down', () => {
  const { MAX_BRONZE_TILT, randomizeBronzeOrientation, selectRandomizedBronzeDisplays, toPickupTuple } = loadRandomizer();
  const rng = makePrng(424242);

  let minUpY = Infinity;
  let maxTiltSeen = 0;
  let minYaw = Infinity;
  let maxYaw = -Infinity;
  let uprightCount = 0;
  let angledCount = 0;
  let sideLyingCount = 0;

  for (let i = 0; i < 600; i++) {
    const { yaw, pitch, roll } = randomizeBronzeOrientation(rng);
    // For Euler 'YXZ' (R = Ry * Rx * Rz), local +Y in world space has y = cos(pitch) * cos(roll).
    const worldUpY = Math.cos(pitch) * Math.cos(roll);
    assert.ok(worldUpY > 0.05, `Bronze must never be top-down/upside-down (worldUpY=${worldUpY}, pitch=${pitch}, roll=${roll})`);
    const tilt = Math.acos(Math.max(-1, Math.min(1, worldUpY)));
    assert.ok(tilt <= MAX_BRONZE_TILT + 1e-6, `tilt ${tilt} exceeded MAX_BRONZE_TILT ${MAX_BRONZE_TILT}`);
    minUpY = Math.min(minUpY, worldUpY);
    maxTiltSeen = Math.max(maxTiltSeen, tilt);
    minYaw = Math.min(minYaw, yaw);
    maxYaw = Math.max(maxYaw, yaw);
    if (tilt < 0.25) uprightCount++;
    else if (tilt < 1.0) angledCount++;
    else sideLyingCount++;
  }

  assert.ok(maxYaw - minYaw > Math.PI * 1.9, 'yaw should span full 360° compass range');
  assert.ok(maxTiltSeen > 1.25, `should include dramatic side/profile rest tilts (max=${maxTiltSeen})`);
  assert.ok(uprightCount > 150 && angledCount > 80 && sideLyingCount > 100,
    `expected natural mix of upright (${uprightCount}), angled (${angledCount}), and side-lying (${sideLyingCount}) poses`);

  // Session layout tuples carry randomized yaw/pitch/roll while staying never top-down.
  const catalog = buildMockStreetCatalog();
  const layout = selectRandomizedBronzeDisplays(catalog, 26, { rng: makePrng(777) });
  let nonZeroTiltCount = 0;
  for (const spot of layout) {
    const tuple = toPickupTuple(spot);
    assert.equal(tuple.length, 8);
    const [, , , yaw, , , pitch, roll] = tuple;
    assert.equal(yaw, spot.yaw);
    assert.equal(pitch, spot.pitch);
    assert.equal(roll, spot.roll);
    const upY = Math.cos(pitch) * Math.cos(roll);
    assert.ok(upY > 0.05, `placed Bronze tuple must never be upside-down (upY=${upY})`);
    if (Math.hypot(pitch, roll) > 0.15) nonZeroTiltCount++;
  }
  assert.ok(nonZeroTiltCount >= 10, `expected diverse non-zero tilts across session layout, got ${nonZeroTiltCount}`);
});

test('fund-pickups clamps upside-down angles and grounds tilted/side-lying Bronzes flush on surfaces', () => {
  const source = fs.readFileSync('public/episode-one/fund-pickups.js', 'utf8');
  const document = {
    createElement() {
      const classes = new Set();
      return {
        style: {},
        remove() { this.removed = true; },
        classList: {
          contains: k => classes.has(k),
          toggle: (k, on) => (on ? classes.add(k) : classes.delete(k)),
        },
      };
    },
  };
  const create = vm.runInNewContext(source.replace('export ', '') + '\ncreateFundPickups', { document });
  class Vec {
    constructor() { this.x = 0; this.y = 0; this.z = 0; }
    set(x, y, z) { Object.assign(this, { x, y, z }); return this; }
    project() { return this; }
  }
  const meshes = [];
  const bronzeHead = {
    height: 9.0,
    width: 5.8,
    sizeX: 5.8,
    sizeY: 9.0,
    sizeZ: 5.2,
    clone() {
      const node = {
        position: new Vec(),
        rotation: { x: 0, y: 0, z: 0, order: 'XYZ' },
        getWorldPosition(out) { return out.set(this.position.x, this.position.y, this.position.z); },
      };
      meshes.push(node);
      return node;
    },
  };
  const THREE = { Vector3: Vec };
  const lots = [
    { id: 'side-lot', name: 'Side Bronze', amount: 1000 },
    { id: 'flipped-lot', name: 'Clamped Bronze', amount: 1500 },
  ];
  const placements = [
    // Side-lying Bronze (roll ≈ 82°)
    [100, -200, 12.0, 1.2, 'stoop', 8.0, 0.05, 1.43],
    // Malformed upside-down attempt (pitch = PI) — must be sanitized so it is NEVER top-down!
    [120, -240, 12.0, 0.5, 'ledge', 8.0, Math.PI, 0.2],
  ];
  create(
    THREE,
    { add() {}, remove() {} },
    0,
    { append() {} },
    {},
    lots,
    placements,
    () => true,
    null,
    null,
    lots.map(l => l.id),
    { bronzeHead },
  );

  // Side-lying Bronze uses rotated half-height (shorter than standing height/2 = 4.5) so it rests flush on the stoop.
  assert.equal(meshes[0].rotation.order, 'YXZ');
  const sideLift = meshes[0].position.y - 12.0;
  assert.ok(sideLift > 2.5 && sideLift < 4.3, `expected side-lying half-height < standing 4.5, got ${sideLift}`);

  // Even when a caller supplies pitch = PI (upside-down), fund-pickups clamps it so local +Y stays upward.
  const clampedUpY = Math.cos(meshes[1].rotation.x) * Math.cos(meshes[1].rotation.z);
  assert.ok(clampedUpY >= 0.049, `clamped Bronze must never be upside-down (worldUpY=${clampedUpY})`);
});

test('Bronze display scale is slightly reduced in bronze-head.js and episode-one.js', () => {
  const headSource = fs.readFileSync('public/episode-one/bronze-head.js', 'utf8');
  const episodeSource = fs.readFileSync('public/episode-one.js', 'utf8');
  assert.match(headSource, /BRONZE_HEAD_HEIGHT\s*=\s*3\.8/);
  assert.match(episodeSource, /loadBronzeHead\(THREE,\s*loader,\s*street\.chairHeight\s*\*\s*0\.56\)/);
});

test('occasional multi-Bronze groups place up to 4 Bronzes in clusters or spreads without ever overlapping', () => {
  const { MAX_GROUP_SIZE, MIN_BRONZE_CLEARANCE, arrangeDisplayGroup, selectRandomizedBronzeDisplays } = loadRandomizer();
  const scale = 16;
  const entranceZ = -11;

  // Build a spacious street catalog with realistic spans on stoops, wide ledges, radio portico, and stall roofs,
  // while plastic chairs remain single-capacity (no span).
  const catalog = buildMockStreetCatalog(scale).map(spot => {
    if (spot.surface === 'stoop') {
      return {
        ...spot,
        span: { minX: spot.lx - 0.35, maxX: spot.lx + 0.35, minZ: spot.lz - 0.85, maxZ: spot.lz + 0.85, maxGroup: 4 },
      };
    }
    if (spot.surface === 'ledge' && !spot.landmark) {
      return {
        ...spot,
        span: { minX: spot.lx - 0.03, maxX: spot.lx + 0.03, minZ: spot.lz - 1.15, maxZ: spot.lz + 1.15, maxGroup: 3 },
      };
    }
    if (spot.surface === 'stall_roof') {
      return {
        ...spot,
        span: {
          minX: spot.lx - 0.36,
          maxX: spot.lx + 0.36,
          minZ: spot.lz - 1.45,
          maxZ: spot.lz + 1.45,
          maxGroup: 4,
          heightAt: (px) => spot.ly + (Math.abs(px) - Math.abs(spot.lx)) * 0.12,
        },
      };
    }
    if (spot.surface === 'radio_stair') {
      return {
        ...spot,
        span: {
          minX: 6.80,
          maxX: 8.45,
          minZ: 25.0,
          maxZ: 31.0,
          maxGroup: 4,
          heightAt: () => spot.ly,
        },
      };
    }
    return spot; // chairs have no multi-Bronze span
  });

  // Verify direct cluster and spread generation on a spacious stall roof (up to 4).
  const roofSpot = catalog.find(s => s.surface === 'stall_roof');
  const cluster = arrangeDisplayGroup(roofSpot, 4, 'cluster', [], { rng: makePrng(11), scale, entranceZ });
  const spread = arrangeDisplayGroup(roofSpot, 4, 'spread', [], { rng: makePrng(22), scale, entranceZ });
  assert.equal(cluster.length, 4, 'spacious stall roof should fit a 4-Bronze cluster');
  assert.equal(spread.length, 4, 'spacious stall roof should fit a 4-Bronze spread');
  assert.equal(cluster[0].groupArrangement, 'cluster');
  assert.equal(spread[0].groupArrangement, 'spread');

  const avgSpan = list => {
    let sum = 0, pairs = 0;
    for (let i = 0; i < list.length; i++) {
      for (let j = i + 1; j < list.length; j++) {
        sum += Math.hypot(list[i].lx - list[j].lx, list[i].lz - list[j].lz);
        pairs++;
      }
    }
    return sum / pairs;
  };
  assert.ok(avgSpan(spread) > avgSpan(cluster), 'spread arrangement should distribute Bronzes wider than a tight cluster');

  // Run 20 randomized sessions and verify all grouping, bounds, and zero-overlap invariants.
  let sawCluster = false;
  let sawSpread = false;
  let sawSize2 = false;
  let sawSize3 = false;
  let sawSize4 = false;

  for (let seed = 1; seed <= 20; seed++) {
    const layout = selectRandomizedBronzeDisplays(catalog, 26, { rng: makePrng(seed * 977), scale, entranceZ });
    assert.equal(layout.length, 26);

    const groups = new Map();
    for (const spot of layout) {
      const key = spot.groupId || spot.id;
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(spot);
      if (spot.surface === 'chair') {
        assert.equal(spot.groupSize, 1, 'single plastic chairs must never stack multiple Bronzes');
      }
    }

    let groupedPlaces = 0;
    for (const members of groups.values()) {
      assert.ok(members.length <= MAX_GROUP_SIZE, `group size ${members.length} must never exceed ${MAX_GROUP_SIZE}`);
      if (members.length >= 2) {
        groupedPlaces++;
        if (members[0].groupArrangement === 'cluster') sawCluster = true;
        if (members[0].groupArrangement === 'spread') sawSpread = true;
        if (members.length === 2) sawSize2 = true;
        if (members.length === 3) sawSize3 = true;
        if (members.length === 4) sawSize4 = true;
      }
      // Every member must stay strictly inside its host surface span.
      for (const m of members) {
        if (m.span) {
          assert.ok(m.lx >= m.span.minX - 1e-6 && m.lx <= m.span.maxX + 1e-6, 'member lx must stay inside surface span');
          assert.ok(m.lz >= m.span.minZ - 1e-6 && m.lz <= m.span.maxZ + 1e-6, 'member lz must stay inside surface span');
        }
      }
    }
    assert.ok(groupedPlaces >= 1 && groupedPlaces <= 4, `expected occasional 1-4 grouped places, got ${groupedPlaces}`);

    // Hard global non-overlap check across ALL 26 Bronzes in the session.
    for (let i = 0; i < layout.length; i++) {
      for (let j = i + 1; j < layout.length; j++) {
        const a = layout[i];
        const b = layout[j];
        if (Math.abs(a.ly - b.ly) >= 0.62) continue;
        const dist = Math.hypot(a.lx - b.lx, a.lz - b.lz);
        assert.ok(
          dist >= MIN_BRONZE_CLEARANCE - 1e-6,
          `Bronzes ${a.id} and ${b.id} overlap (dist=${dist.toFixed(3)}m < ${MIN_BRONZE_CLEARANCE}m)`,
        );
      }
    }
  }

  assert.equal(sawCluster, true, 'sessions should occasionally generate tight Bronze clusters');
  assert.equal(sawSpread, true, 'sessions should occasionally generate wider Bronze spreads');
  assert.ok(sawSize2 && sawSize3 && sawSize4, `expected variety of 2/3/4 Bronze groups (2:${sawSize2}, 3:${sawSize3}, 4:${sawSize4})`);
});

test('fund-pickups runtime overlap guard separates accidentally colliding Bronze placements', () => {
  const source = fs.readFileSync('public/episode-one/fund-pickups.js', 'utf8');
  const document = {
    createElement() {
      const classes = new Set();
      return {
        style: {},
        remove() { this.removed = true; },
        classList: {
          contains: k => classes.has(k),
          toggle: (k, on) => (on ? classes.add(k) : classes.delete(k)),
        },
      };
    },
  };
  const create = vm.runInNewContext(source.replace('export ', '') + '\ncreateFundPickups', { document });
  class Vec {
    constructor() { this.x = 0; this.y = 0; this.z = 0; }
    set(x, y, z) { Object.assign(this, { x, y, z }); return this; }
    project() { return this; }
  }
  const meshes = [];
  const bronzeHead = {
    height: 9.0,
    width: 5.8,
    sizeX: 5.8,
    sizeY: 9.0,
    sizeZ: 5.4,
    clone() {
      const node = {
        position: new Vec(),
        rotation: { x: 0, y: 0, z: 0, order: 'XYZ' },
        getWorldPosition(out) { return out.set(this.position.x, this.position.y, this.position.z); },
      };
      meshes.push(node);
      return node;
    },
  };
  const lots = [
    { id: 'c1', name: 'Bronze A', amount: 1000 },
    { id: 'c2', name: 'Bronze B', amount: 1000 },
    { id: 'c3', name: 'Bronze C', amount: 1000 },
  ];
  // Three Bronzes accidentally placed nearly on top of each other on the same stoop.
  const placements = [
    [130, -250, 4.2, 0.4, 'stoop', 6.4, 0.2, 0.3],
    [130.5, -250.2, 4.2, 1.5, 'stoop', 6.4, 0.1, 1.2],
    [130.2, -250.4, 4.2, 2.7, 'stoop', 6.4, 0.8, 0.4],
  ];
  create(
    { Vector3: Vec },
    { add() {}, remove() {} },
    0,
    { append() {} },
    {},
    lots,
    placements,
    () => true,
    null,
    null,
    lots.map(l => l.id),
    { bronzeHead },
  );

  for (let i = 0; i < meshes.length; i++) {
    for (let j = i + 1; j < meshes.length; j++) {
      const d = Math.hypot(meshes[i].position.x - meshes[j].position.x, meshes[i].position.z - meshes[j].position.z);
      assert.ok(d >= 6.5, `overlapping Bronzes ${i} and ${j} must be cleanly separated (dist=${d.toFixed(2)})`);
    }
  }
});


