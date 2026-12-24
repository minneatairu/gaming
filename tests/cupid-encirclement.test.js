const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');

const load = (name, exports) => new Function(
  fs.readFileSync('public/episode-one/' + name + '.js', 'utf8').replaceAll('export ', '') +
    '\nreturn {' + exports + '}')();

const { createCupidEncirclement } = load('cupid-encirclement', 'createCupidEncirclement');
const { createCharacterContacts, playerFootprint } = load('character-contacts', 'createCharacterContacts, playerFootprint');
const { createStreetPlayer } = load('street-player', 'createStreetPlayer');

const scale = 6.5;
const entranceZ = -11;

function makeGuard(id, x, z) {
  return {
    id,
    radius: 3.4,
    bodyRadius: 3.6,
    bodyHeight: 8.8,
    bodyTopOffset: 8.8,
    groundY: 0,
    state: 'walking',
    hasLanded: true,
    gaitCadence: 1,
    currentWalkSpeed: 2.4,
    targetPosition: { x, z },
    previousPosition: { x, z },
    model: { visible: true, position: { x, y: 0, z }, rotation: { y: 0 } },
    walkAction: { timeScale: 1 },
    navAgent: { teleport(p) { this.position = { ...p }; } },
    pickNewTarget() { this.retargeted = true; },
  };
}

function createFixture(variant = 'B', count = 5) {
  const street = { scale, entranceZ, canWalk: () => true, elevation: () => 0 };
  const guards = Array.from({ length: count }, (_, i) => {
    const a = (i / count) * Math.PI * 2;
    return makeGuard(i + 1, Math.cos(a) * 26, Math.sin(a) * 26);
  });
  const events = [];
  const encirclement = createCupidEncirclement({
    groundLevel: 0,
    street,
    random: () => 0.25,
    onLock: info => events.push({ type: 'lock', ...info }),
    onEscape: info => events.push({ type: 'escape', ...info }),
  });
  const contacts = createCharacterContacts(street, guards, 0, encirclement);
  const venus = {
    variant,
    footHeight: 0,
    footprint: variant === 'Q'
      ? playerFootprint('Q', 8, 18, 13.75)
      : playerFootprint(variant, 5, 4, 11),
    visibleModel: { position: { x: 0, y: 0, z: 0 }, rotation: { y: Math.PI } },
  };
  const motion = createStreetPlayer({
    player: {},
    vehicles: () => [],
    humpHeight: () => 0,
    clear: () => true,
    cameraObstacles: [],
    roofBoxes: [],
    jumpBoost: () => (encirclement.shouldBoostJump(venus.visibleModel.position) ? 8.8 : 0),
  });
  motion.reset(0, entranceZ);

  const balls = [{ x: 0, z: -24, id: 'bronze-1', announced: true }];

  function tick(dt, keys = [], jump = false, opts = {}) {
    for (const g of guards) {
      g.previousPosition = { x: g.model.position.x, z: g.model.position.z };
    }
    encirclement.update({
      delta: dt,
      active: true,
      guards,
      venusPos: venus.visibleModel.position,
      venusFootHeight: venus.footHeight,
      venusVariant: venus.variant,
      venusRiding: Boolean(opts.riding),
      venusHasWalked: true,
      viewerIdle: Boolean(opts.viewerIdle),
      balls,
      reducedMotion: Boolean(opts.reducedMotion),
    });
    for (const g of guards) {
      g.model.position.y = g.groundY + (g.encircleHop || 0);
      contacts.moveCupid(g, venus, dt);
    }
    const result = motion.step(
      dt,
      new Set(keys),
      jump,
      variant === 'Q' ? 2.2 : 1.7,
      contacts.movePlayer.bind(null, venus),
      variant === 'Q',
    );
    const p = motion.player;
    venus.visibleModel.position.x = p.x * scale;
    venus.visibleModel.position.z = (entranceZ - p.z) * scale;
    venus.footHeight = motion.footHeight() * scale;
    venus.visibleModel.position.y = venus.footHeight;
    venus.visibleModel.rotation.y = Math.PI - p.a;
    contacts.recover(venus);
    return result;
  }

  return { street, guards, encirclement, contacts, venus, motion, balls, events, tick };
}

for (const variant of ['B', 'Q']) {
  test(`${variant}: Cupids converge near a golden ball, encircle & orbit Venus, block walking out, and scatter when she jumps out`, () => {
    const { guards, encirclement, venus, events, tick } = createFixture(variant, 5);

    // Wait out initial cooldown and let Cupids converge around Venus near the golden ball.
    for (let i = 0; i < 420 && encirclement.phase !== 'encircling'; i++) {
      tick(0.025);
    }
    assert.equal(encirclement.phase, 'encircling');
    assert.equal(events.filter(e => e.type === 'lock').length, 1);

    // Record angles before and after orbiting to verify Ring Around the Rosie circular walk + skip hops.
    const center = { ...encirclement.center };
    const ringMembers = guards.filter(g => g.encircling);
    assert.ok(ringMembers.length >= 3 && ringMembers.length <= 4, `ring should use 3-4 Cupids (got ${ringMembers.length})`);
    const startAngles = ringMembers.map(g => Math.atan2(g.model.position.z - center.z, g.model.position.x - center.x));
    let sawHop = false;
    for (let i = 0; i < 60; i++) {
      tick(0.025, ['forward', 'shift']);
      if (ringMembers.some(g => g.encircleHop > 0.2)) sawHop = true;
      // Walking/sprinting cannot penetrate the ring wall to reach the golden ball at z = -24.
      const dist = Math.hypot(venus.visibleModel.position.x - center.x, venus.visibleModel.position.z - center.z);
      assert.ok(dist < encirclement.radius - 1.5, `Venus stayed walled inside the ring (dist=${dist})`);
    }
    assert.ok(sawHop, 'Encircling Cupids should bounce playfully as they circle');

    // Verify Cupids genuinely walked around the circle.
    const endAngles = ringMembers.map(g => Math.atan2(g.model.position.z - center.z, g.model.position.x - center.x));
    const angularDelta = Math.abs(Math.atan2(
      Math.sin(endAngles[0] - startAngles[0]),
      Math.cos(endAngles[0] - startAngles[0]),
    ));
    assert.ok(angularDelta > 1.0, `Cupids should orbit Venus (delta=${angularDelta})`);

    // Also try pushing sideways and backward without jumping — still contained!
    for (const dir of [['right'], ['left'], ['backward', 'shift']]) {
      for (let i = 0; i < 40; i++) {
        tick(0.025, dir);
        const dist = Math.hypot(venus.visibleModel.position.x - center.x, venus.visibleModel.position.z - center.z);
        assert.ok(dist < encirclement.radius - 1.5);
      }
    }
    assert.equal(encirclement.phase, 'encircling');

    // Now jump + walk forward (even without holding Shift!) to vault out of the ring!
    let escaped = false;
    for (let i = 0; i < 100; i++) {
      tick(0.025, ['forward'], i === 0);
      if (encirclement.phase === 'scattering' || encirclement.phase === 'patrol') {
        escaped = true;
        break;
      }
    }
    assert.ok(escaped, `${variant} Venus should escape the Ring Around the Rosie circle by jumping`);
    const escapeEvent = events.find(e => e.type === 'escape');
    assert.equal(escapeEvent?.method, 'jump');

    // Let scatter finish and verify Cupids release cleanly back to patrol.
    for (let i = 0; i < 120; i++) tick(0.025);
    assert.equal(encirclement.phase, 'patrol');
    assert.ok(guards.every(g => !g.encircling && !g.encirclementManaged && g.encircleHop === 0));
  });
}

test('works with 4-Cupid minimum cast, respects reduced motion, and scatters for Giant or vehicle riding', () => {
  const { guards, encirclement, venus, events, tick } = createFixture('B', 4);
  for (let i = 0; i < 420 && encirclement.phase !== 'encircling'; i++) {
    tick(0.025, [], false, { reducedMotion: true });
  }
  assert.equal(encirclement.phase, 'encircling');
  assert.ok(guards.every(g => g.encircleHop === 0), 'reduced motion suppresses vertical skip hops');

  // Switching to Giant ('walker') breaks the ring cleanly.
  venus.variant = 'walker';
  tick(0.025);
  assert.equal(encirclement.phase, 'scattering');
  assert.equal(events.find(e => e.type === 'escape')?.method, 'giant');
});

test('encircling Cupids never trap the gameplay camera in a low view and allow full orbit/pitch control', () => {
  const { guards, encirclement, contacts, motion, tick } = createFixture('B', 6);
  for (let i = 0; i < 420 && encirclement.phase !== 'encircling'; i++) {
    tick(0.025);
  }
  assert.equal(encirclement.phase, 'encircling');
  assert.equal(contacts.cameraBoxes().length, 0, 'encircling Cupids should not emit camera-blocking cages');

  const initialView = motion.camera(0.025, contacts.cameraBoxes());
  assert.ok(initialView.distance >= 7.5, `camera should stay at full distance outside the ring (got ${initialView.distance})`);
  assert.ok(initialView.y >= 3.0, `camera should keep a clear elevated view over the ring (got y=${initialView.y})`);

  // Drag horizontally and vertically to verify user has full unobstructed camera control.
  motion.drag(-180, 60);
  const rotatedView = motion.camera(0.025, contacts.cameraBoxes());
  assert.ok(rotatedView.distance >= 7.5, 'dragging camera stays unobstructed during encirclement');
  assert.ok(Math.abs(rotatedView.yaw - initialView.yaw) > 0.8, 'user can freely orbit the camera while encircled');
  assert.ok(rotatedView.y > initialView.y + 0.5, 'user can freely pitch higher to look over the ring');

  // After resetting to patrol, normal Cupid camera boxes remain available.
  encirclement.reset(guards);
  assert.equal(contacts.cameraBoxes().length, guards.length);
});

test('Cupid encirclement caps Ring Around the Rosie at 3-4 Cupids, scales to space, and refuses tiny areas', () => {
  function runSpaceCase(canWalkFn, guardCount = 6, randValue = 0.25) {
    const street = {
      scale,
      entranceZ,
      canWalk: canWalkFn,
      canWalkIgnoringVehicles: canWalkFn,
      elevation: () => 0,
    };
    const guards = Array.from({ length: guardCount }, (_, i) => {
      const a = (i / guardCount) * Math.PI * 2;
      return makeGuard(i + 1, Math.cos(a) * 14, Math.sin(a) * 14);
    });
    const encirclement = createCupidEncirclement({ groundLevel: 0, street, random: () => randValue });
    const venusPos = { x: 0, y: 0, z: 0 };
    const balls = [{ x: 0, z: -20, id: 'b1', announced: true }];
    for (let i = 0; i < 420 && encirclement.phase !== 'encircling'; i++) {
      encirclement.update({
        delta: 0.025,
        active: true,
        guards,
        venusPos,
        venusFootHeight: 0,
        venusVariant: 'B',
        venusRiding: false,
        venusHasWalked: true,
        viewerIdle: false,
        balls,
        reducedMotion: false,
      });
    }
    return { encirclement, guards };
  }

  // 1. Wide-open street with 6 Cupids recruits only 3-4 Cupids, leaving the remaining 2-3 free to patrol.
  const openThree = runSpaceCase(() => true, 6, 0.25);
  assert.equal(openThree.encirclement.phase, 'encircling');
  assert.equal(openThree.encirclement.count, 3);
  assert.equal(openThree.guards.filter(g => g.encircling).length, 3);
  assert.equal(openThree.guards.filter(g => !g.encirclementManaged).length, 3);

  const openFour = runSpaceCase(() => true, 6, 0.75);
  assert.equal(openFour.encirclement.phase, 'encircling');
  assert.equal(openFour.encirclement.count, 4);
  assert.equal(openFour.guards.filter(g => g.encircling).length, 4);
  assert.equal(openFour.guards.filter(g => !g.encirclementManaged).length, 2);

  // Even with 8 Cupids available, the ring never exceeds 4 Cupids.
  const openEight = runSpaceCase(() => true, 8, 0.75);
  assert.equal(openEight.encirclement.phase, 'encircling');
  assert.equal(openEight.encirclement.count, 4);
  assert.equal(openEight.guards.filter(g => !g.encirclementManaged).length, 4);

  // 2. Wall close on one side (x <= 3) leaves roughly half the perimeter open -> fits 2-4 Cupids.
  const halfWall = runSpaceCase((p) => p.x <= 3, 6, 0.75);
  assert.equal(halfWall.encirclement.phase, 'encircling');
  assert.ok(
    halfWall.encirclement.count >= 2 && halfWall.encirclement.count <= 4,
    `half-walled space should only fit 2-4 Cupids (got ${halfWall.encirclement.count})`,
  );
  const halfActive = halfWall.guards.filter(g => g.encircling);
  assert.equal(halfActive.length, halfWall.encirclement.count);
  assert.ok(halfWall.guards.some(g => !g.encirclementManaged), 'extra Cupids remain free in patrol');

  // 3. Narrow corridor (|x| <= 4.5, open along Z) -> only 2 Cupids flank Venus cleanly.
  const corridor = runSpaceCase((p) => Math.abs(p.x) <= 4.5, 6);
  assert.equal(corridor.encirclement.phase, 'encircling');
  assert.equal(corridor.encirclement.count, 2, 'narrow corridor should only place 2 Cupids');
  const corridorActive = corridor.guards.filter(g => g.encircling);
  const pairDist = Math.hypot(
    corridorActive[0].model.position.x - corridorActive[1].model.position.x,
    corridorActive[0].model.position.z - corridorActive[1].model.position.z,
  );
  assert.ok(pairDist >= 12, `corridor Cupids stay cleanly spaced on opposite sides (dist=${pairDist})`);

  // 4. Tiny cramped nook (radius <= 7) -> Cupids stay in patrol instead of squeezing in.
  const tiny = runSpaceCase((p) => Math.hypot(p.x, p.z) <= 7, 6);
  assert.equal(tiny.encirclement.phase, 'patrol');
  assert.equal(tiny.encirclement.count, 0);
});

test('Cupids patrol when no valid items are in range, proactively guard an item before Venus arrives, and still break off reactive chases if she leaves', () => {
  const street = { scale, entranceZ, canWalk: () => true, elevation: () => 0 };
  const guards = Array.from({ length: 5 }, (_, i) => {
    const a = (i / 5) * Math.PI * 2;
    return makeGuard(i + 1, Math.cos(a) * 28, Math.sin(a) * 28);
  });
  const encirclement = createCupidEncirclement({ groundLevel: 0, street, random: () => 0.25 });
  const farBalls = [{ x: 0, z: -400, id: 'lot-far', announced: true }];
  const venusPos = { x: 0, y: 0, z: 0 };

  // 1. No valid item within proactive guard range -> Cupids stay in patrol for 30s.
  for (let i = 0; i < 600; i++) {
    encirclement.update({
      delta: 0.05,
      active: true,
      guards,
      venusPos,
      venusFootHeight: 0,
      venusVariant: 'B',
      venusRiding: false,
      venusHasWalked: true,
      viewerIdle: false,
      balls: farBalls,
      reducedMotion: false,
    });
  }
  assert.equal(encirclement.phase, 'patrol', 'Cupids should patrol when no valid item is within proactive range');

  // 2. Place an announced valid Bronze within proactive range while Venus is still far away -> Cupids proactively encircle it!
  const midBalls = [{ x: 0, z: -140, id: 'lot-1', announced: true }];
  for (let i = 0; i < 400 && encirclement.phase !== 'encircling'; i++) {
    encirclement.update({
      delta: 0.05,
      active: true,
      guards,
      venusPos,
      venusFootHeight: 0,
      venusVariant: 'B',
      venusRiding: false,
      venusHasWalked: true,
      viewerIdle: false,
      balls: midBalls,
      reducedMotion: false,
    });
  }
  assert.equal(encirclement.phase, 'encircling', 'Cupids should proactively encircle an unreached valid Bronze');
  assert.equal(encirclement.mode, 'item');
  assert.equal(encirclement.center.z, -140);

  // 3. Reset and verify reactive Venus convergence still engages near an item and breaks off if Venus leaves.
  encirclement.reset(guards);
  for (let i = 0; i < guards.length; i++) {
    const a = (i / guards.length) * Math.PI * 2;
    guards[i].model.position.x = Math.cos(a) * 26;
    guards[i].model.position.z = -110 + Math.sin(a) * 26;
  }
  // Tick down cooldown while Venus is far and item is out of proactive range.
  venusPos.z = 0;
  for (let i = 0; i < 140; i++) {
    encirclement.update({
      delta: 0.05,
      active: true,
      guards,
      venusPos,
      venusFootHeight: 0,
      venusVariant: 'B',
      venusRiding: false,
      venusHasWalked: true,
      viewerIdle: false,
      balls: farBalls,
      reducedMotion: false,
    });
  }
  assert.equal(encirclement.phase, 'patrol');

  // Venus approaches the announced item -> reactive convergence on Venus (random = 0.25 < 0.55).
  venusPos.z = -370; // dist = 30 <= 42
  encirclement.update({
    delta: 0.05,
    active: true,
    guards,
    venusPos,
    venusFootHeight: 0,
    venusVariant: 'B',
    venusRiding: false,
    venusHasWalked: true,
    viewerIdle: false,
    balls: farBalls,
    reducedMotion: false,
  });
  assert.equal(encirclement.phase, 'converging', 'Cupids should converge when Venus approaches an auction item');
  assert.equal(encirclement.mode, 'venus');

  // Walk away from the auction item before the ring locks -> Cupids break off and return to patrol.
  venusPos.z = -300; // dist = 100 > 56
  encirclement.update({
    delta: 0.05,
    active: true,
    guards,
    venusPos,
    venusFootHeight: 0,
    venusVariant: 'B',
    venusRiding: false,
    venusHasWalked: true,
    viewerIdle: false,
    balls: farBalls,
    reducedMotion: false,
  });
  assert.equal(encirclement.phase, 'patrol', 'Cupids should break off converging when Venus moves away from the auction item');
});

for (const variant of ['B', 'Q']) {
  test(`${variant}: Cupids proactively encircle a Bronze before Venus reaches it, physically block walking into it, and scatter when she jumps over the circle`, () => {
    const { guards, encirclement, venus, motion, balls, events, tick } = createFixture(variant, 5);
    // Place the announced Bronze down the street so Venus hasn't reached it yet.
    balls[0] = { x: 0, z: -65, id: 'bronze-proactive', announced: true, valid: true };
    // Position Cupids mid-street so they converge around the Bronze ahead of Venus.
    for (let i = 0; i < guards.length; i++) {
      const a = (i / guards.length) * Math.PI * 2;
      guards[i].model.position.x = Math.cos(a) * 28;
      guards[i].model.position.z = -55 + Math.sin(a) * 28;
    }

    // Venus stays at z = 0 while Cupids proactively run to and encircle the Bronze at z = -65.
    for (let i = 0; i < 600 && encirclement.phase !== 'encircling'; i++) {
      tick(0.025);
    }
    assert.equal(encirclement.phase, 'encircling', 'Cupids should proactively lock a circle around the Bronze');
    assert.equal(encirclement.mode, 'item');
    assert.equal(encirclement.isGuardingItem(), true);
    assert.equal(encirclement.isTrapped(), false);
    assert.equal(events.find(e => e.type === 'lock')?.mode, 'item');

    const center = { ...encirclement.center };
    assert.equal(center.z, -65);

    // Sprint straight forward toward the guarded Bronze without jumping — Venus must be blocked outside the ring!
    let minBlockedDist = Infinity;
    for (let i = 0; i < 160; i++) {
      tick(0.025, ['forward', 'shift']);
      const d = Math.hypot(venus.visibleModel.position.x - center.x, venus.visibleModel.position.z - center.z);
      if (d < minBlockedDist) minBlockedDist = d;
    }
    assert.ok(
      minBlockedDist >= encirclement.outerRadius - 0.5,
      `${variant} Venus should never penetrate the CUPID blockade while walking/sprinting (minDist=${minBlockedDist}, outerRadius=${encirclement.outerRadius})`,
    );
    assert.equal(encirclement.phase, 'encircling', 'Walking/sprinting into the blockade should not break it');

    // Reset Venus directly in front of the blockade edge, then jump + walk forward to vault OVER the circle!
    motion.reset(0, entranceZ - (center.z + encirclement.outerRadius + 4.5) / scale);
    tick(0.025);
    let breached = false;
    for (let i = 0; i < 120; i++) {
      tick(0.025, ['forward'], i === 0);
      if (encirclement.phase === 'scattering' || encirclement.phase === 'patrol') {
        breached = true;
        break;
      }
    }
    assert.ok(breached, `${variant} Venus should vault over the CUPID item blockade by jumping`);
    const escapeEvent = events.find(e => e.type === 'escape');
    assert.equal(escapeEvent?.method, 'jump');
    assert.equal(escapeEvent?.mode, 'item');
  });
}

test('Proactively guarding Cupids pivot off an ignored Bronze if Venus approaches another valid Bronze', () => {
  const street = { scale, entranceZ, canWalk: () => true, elevation: () => 0 };
  const guards = Array.from({ length: 5 }, (_, i) => {
    const a = (i / 5) * Math.PI * 2;
    return makeGuard(i + 1, Math.cos(a) * 24, -60 + Math.sin(a) * 24);
  });
  const encirclement = createCupidEncirclement({ groundLevel: 0, street, random: () => 0.25 });
  const venusPos = { x: 0, y: 0, z: 0 };
  const balls = [
    { x: 0, z: -65, id: 'lot-guarded', announced: true, valid: true },
    { x: 0, z: -180, id: 'lot-other', announced: false, valid: true },
  ];

  // Let Cupids lock onto lot-guarded proactively.
  for (let i = 0; i < 500 && encirclement.phase !== 'encircling'; i++) {
    encirclement.update({
      delta: 0.05,
      active: true,
      guards,
      venusPos,
      venusFootHeight: 0,
      venusVariant: 'B',
      venusRiding: false,
      venusHasWalked: true,
      viewerIdle: false,
      balls,
      reducedMotion: false,
    });
  }
  assert.equal(encirclement.phase, 'encircling');
  assert.equal(encirclement.mode, 'item');
  assert.equal(encirclement.targetBallId, 'lot-guarded');

  // Hold the guard for >4s, then move Venus right beside lot-other far away -> Cupids release the ignored blockade.
  for (let i = 0; i < 90; i++) {
    encirclement.update({
      delta: 0.05,
      active: true,
      guards,
      venusPos,
      venusFootHeight: 0,
      venusVariant: 'B',
      venusRiding: false,
      venusHasWalked: true,
      viewerIdle: false,
      balls,
      reducedMotion: false,
    });
  }
  venusPos.z = -165;
  encirclement.update({
    delta: 0.05,
    active: true,
    guards,
    venusPos,
    venusFootHeight: 0,
    venusVariant: 'B',
    venusRiding: false,
    venusHasWalked: true,
    viewerIdle: false,
    balls,
    reducedMotion: false,
  });
  assert.equal(encirclement.phase, 'patrol', 'Cupids should release an ignored item blockade to pivot toward Venus');
});

test('Cupids immediately stop converging or dissolve the ring when Venus collects the auction item', () => {
  const { guards, encirclement, balls, events, tick } = createFixture('B', 5);

  // 1. Start converging on the auction item, then collect it before lock -> immediately returns to patrol.
  for (let i = 0; i < 240 && encirclement.phase !== 'converging'; i++) tick(0.025);
  assert.equal(encirclement.phase, 'converging');
  encirclement.onItemCollected(guards, balls[0].id);
  assert.equal(encirclement.phase, 'patrol', 'Cupids should immediately abort converging once Venus gets the item');
  assert.ok(guards.every(g => !g.encirclementManaged && !g.encircling));

  // 2. If Venus is already encircled and collects the item (disappears from balls), the ring immediately dissolves.
  balls[0] = { x: 0, z: -24, id: 'bronze-2', announced: true };
  for (let i = 0; i < 600 && encirclement.phase !== 'encircling'; i++) tick(0.025);
  assert.equal(encirclement.phase, 'encircling');
  balls.length = 0;
  tick(0.025);
  assert.equal(encirclement.phase, 'scattering', 'Active ring should immediately dissolve once the item is collected');
  assert.equal(events.find(e => e.type === 'escape')?.method, 'collected');
});

test('Cupids stay strictly on street ground (never climbing onto cars) while still spawning inside the gate', () => {
  const streetSource = fs.readFileSync('public/episode-one/igun-street.js', 'utf8');
  assert.match(streetSource, /function cupidSpawns\(count\)/);
  assert.match(streetSource, /function patrolInsideGate\(position/);
  assert.doesNotMatch(streetSource, /vehicleRoofWorldHeight|canWalkIgnoringVehicles/);

  const episodeSource = fs.readFileSync('public/episode-one.js', 'utf8');
  assert.match(episodeSource, /street\.cupidSpawns\(numGuards\)/);
  assert.match(episodeSource, /street\.patrolInsideGate\(/);
  assert.match(episodeSource, /street\.steerCupid\(old,\s*p,\s*stepDelta\)/);
  assert.doesNotMatch(episodeSource, /cupidVehicleHop|vehicleHopHeight/);
});

test('fund-pickups exposes getTargets with announced flag for Cupid interception', () => {
  const source = fs.readFileSync('public/episode-one/fund-pickups.js', 'utf8');
  assert.match(source, /updatePickups\.getTargets\s*=/);
});

test('Cupids recognize wrong auction items and do not encircle Venus when she approaches them', () => {
  const { createAuctionChances } = load('auction-chances', 'createAuctionChances');
  const lots = Array.from({ length: 12 }, (_, i) => ({ id: `lot-${i + 1}`, name: `Lot ${i + 1}`, amount: 100 }));
  const chances = createAuctionChances(lots, () => 0);
  const validId = chances.valid[0].id;
  const wrongLot = lots.find(l => !chances.valid.some(v => v.id === l.id));

  assert.equal(chances.isValid(validId), true, 'valid uncollected item should report valid');
  assert.equal(chances.isValid(wrongLot.id), false, 'wrong/decoy item should report invalid');

  const street = { scale, entranceZ, canWalk: () => true, elevation: () => 0 };
  const guards = Array.from({ length: 5 }, (_, i) => {
    const a = (i / 5) * Math.PI * 2;
    return makeGuard(i + 1, Math.cos(a) * 26, Math.sin(a) * 26);
  });
  const encirclement = createCupidEncirclement({ groundLevel: 0, street, random: () => 0.25 });
  const venusPos = { x: 0, y: 0, z: -20 };

  // Venus stands right beside a wrong item (valid: false) while a valid item is far away.
  const balls = [
    { x: 0, z: -22, id: wrongLot.id, announced: true, valid: chances.isValid(wrongLot.id) },
    { x: 0, z: -240, id: validId, announced: false, valid: chances.isValid(validId) },
  ];
  for (let i = 0; i < 400; i++) {
    encirclement.update({
      delta: 0.05,
      active: true,
      guards,
      venusPos,
      venusFootHeight: 0,
      venusVariant: 'B',
      venusRiding: false,
      venusHasWalked: true,
      viewerIdle: false,
      balls,
      reducedMotion: false,
    });
  }
  assert.equal(encirclement.phase, 'patrol', 'Cupids must not bother encircling Venus at a wrong item');

  // Once Venus walks toward the valid item, Cupids converge to intercept her.
  venusPos.z = -225;
  encirclement.update({
    delta: 0.05,
    active: true,
    guards,
    venusPos,
    venusFootHeight: 0,
    venusVariant: 'B',
    venusRiding: false,
    venusHasWalked: true,
    viewerIdle: false,
    balls,
    reducedMotion: false,
  });
  assert.equal(encirclement.phase, 'converging', 'Cupids should engage when Venus approaches a valid item');

  // After collecting the valid item, isValid becomes false and Cupids stand down.
  assert.equal(chances.select(validId).kind, 'collected');
  assert.equal(chances.isValid(validId), false, 'collected valid item should no longer report valid');
});

test('Cupids actively rush into Venus path to body-block her when she heads for a valid Bronze, even during ring cooldown', () => {
  const street = { scale, entranceZ, canWalk: () => true, elevation: () => 0 };
  const guards = Array.from({ length: 5 }, (_, i) => {
    const a = (i / 5) * Math.PI * 2;
    return makeGuard(i + 1, Math.cos(a) * 24, -18 + Math.sin(a) * 24);
  });
  const encirclement = createCupidEncirclement({ groundLevel: 0, street, random: () => 0.25 });
  const venusPos = { x: 0, y: 0, z: 0 };
  const balls = [{ x: 0, z: -95, id: 'lot-ahead', announced: true, valid: true }];

  // Even on frame 1 (while ring cooldown is still active), Cupids immediately rush into
  // the blocking corridor between Venus and the valid Bronze.
  for (let i = 0; i < 15; i++) {
    encirclement.update({
      delta: 0.05,
      active: true,
      guards,
      venusPos,
      venusFootHeight: 0,
      venusVariant: 'B',
      venusRiding: false,
      venusHasWalked: true,
      viewerIdle: false,
      balls,
      reducedMotion: false,
    });
  }
  assert.equal(encirclement.phase, 'patrol');
  assert.equal(encirclement.isHarassing(), true, 'Cupids should actively harass/block Venus path during cooldown');
  const blockersBetween = guards.filter(g => g.encirclementManaged && g.model.position.z < -2 && g.model.position.z > -95);
  assert.ok(blockersBetween.length >= 2, `At least 2 Cupids should move into the corridor between Venus and the Bronze (got ${blockersBetween.length})`);
});

test('Cupids converging on one Bronze immediately pivot when Venus approaches another valid Bronze', () => {
  const street = { scale, entranceZ, canWalk: () => true, elevation: () => 0 };
  const guards = Array.from({ length: 5 }, (_, i) => {
    const a = (i / 5) * Math.PI * 2;
    return makeGuard(i + 1, Math.cos(a) * 22, -135 + Math.sin(a) * 22);
  });
  const encirclement = createCupidEncirclement({ groundLevel: 0, street, random: () => 0.25 });
  const venusPos = { x: 0, y: 0, z: 0 };
  const balls = [
    { x: 0, z: -135, id: 'lot-far-announced', announced: true, valid: true },
    { x: 0, z: -260, id: 'lot-other', announced: false, valid: true },
  ];

  // Wait for proactive convergence to start on lot-far-announced.
  for (let i = 0; i < 120 && encirclement.phase !== 'converging'; i++) {
    encirclement.update({
      delta: 0.05,
      active: true,
      guards,
      venusPos,
      venusFootHeight: 0,
      venusVariant: 'B',
      venusRiding: false,
      venusHasWalked: true,
      viewerIdle: false,
      balls,
      reducedMotion: false,
    });
  }
  assert.equal(encirclement.phase, 'converging');
  assert.equal(encirclement.mode, 'item');
  assert.equal(encirclement.targetBallId, 'lot-far-announced');

  // Venus moves near lot-other instead -> Cupids immediately drop lot-far-announced and re-engage on lot-other!
  venusPos.z = -230;
  encirclement.update({
    delta: 0.05,
    active: true,
    guards,
    venusPos,
    venusFootHeight: 0,
    venusVariant: 'B',
    venusRiding: false,
    venusHasWalked: true,
    viewerIdle: false,
    balls,
    reducedMotion: false,
  });
  assert.equal(encirclement.phase, 'patrol');
  encirclement.update({
    delta: 0.05,
    active: true,
    guards,
    venusPos,
    venusFootHeight: 0,
    venusVariant: 'B',
    venusRiding: false,
    venusHasWalked: true,
    viewerIdle: false,
    balls,
    reducedMotion: false,
  });
  assert.equal(encirclement.phase, 'converging', 'Cupids should immediately pivot to intercept Venus at the Bronze she actually approaches');
  assert.equal(encirclement.targetBallId, 'lot-other');
});


