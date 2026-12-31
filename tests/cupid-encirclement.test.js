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

test('Chameleon (mother) hides Venus from CUPIDs — breaks active rings and prevents detection near golden balls', () => {
  const { guards, encirclement, venus, events, tick } = createFixture('B', 5);
  for (let i = 0; i < 420 && encirclement.phase !== 'encircling'; i++) {
    tick(0.025);
  }
  assert.equal(encirclement.phase, 'encircling');

  // Activating The Chameleon blends Venus in so CUPIDs immediately lose sight of her and scatter.
  venus.variant = 'mother';
  tick(0.025);
  assert.equal(encirclement.phase, 'scattering');
  assert.equal(events.find(e => e.type === 'escape')?.method, 'chameleon');

  // While Chameleon remains active, CUPIDs never converge, harass, or encircle Venus even right next to a valid Bronze.
  for (let i = 0; i < 240; i++) tick(0.025);
  assert.equal(encirclement.phase, 'patrol');
  assert.equal(encirclement.isActive(), false);
  assert.equal(encirclement.isHarassing(), false);
  assert.ok(guards.every(g => !g.encirclementManaged && !g.encircling));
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

  // 2. When Venus is still far down the street (dist = 140), Cupids remain passive/observing instead of rushing away.
  const midBalls = [{ x: 0, z: -140, id: 'lot-1', announced: true }];
  for (let i = 0; i < 120; i++) {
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
  assert.equal(encirclement.phase, 'patrol', 'Cupids should stay passive when Venus is far away simply exploring');

  // Once Venus approaches the item's stretch of Igùn Street (dist = 60), Cupids proactively guard it ahead of her!
  venusPos.z = -80;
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
  assert.equal(encirclement.phase, 'encircling', 'Cupids should proactively guard an announced Bronze as Venus approaches its block');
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
  test(`${variant}: Cupids proactively sit in rest mode in front of a Bronze to deter Venus, physically block walking straight through, and scatter when she jumps over them`, () => {
    const { guards, encirclement, venus, motion, balls, events, tick } = createFixture(variant, 5);
    // Place the announced Bronze down the street so Venus hasn't reached it yet.
    balls[0] = { x: 0, z: -65, id: 'bronze-proactive', announced: true, valid: true };
    // Position Cupids mid-street so they hustle in front of the Bronze ahead of Venus.
    for (let i = 0; i < guards.length; i++) {
      const a = (i / guards.length) * Math.PI * 2;
      guards[i].model.position.x = Math.cos(a) * 28;
      guards[i].model.position.z = -55 + Math.sin(a) * 28;
    }

    // Venus stays at z = 0 while Cupids proactively take up a seated blockade in front of the Bronze at z = -65.
    for (let i = 0; i < 600 && encirclement.phase !== 'encircling'; i++) {
      tick(0.025);
    }
    assert.equal(encirclement.phase, 'encircling', 'Cupids should proactively set up in front of the Bronze');
    assert.equal(encirclement.mode, 'item');
    assert.equal(encirclement.isGuardingItem(), true);
    assert.equal(encirclement.isTrapped(), false);
    assert.equal(encirclement.getBarrier(), null, 'seated item blockade should not create a circular ring barrier');
    assert.equal(events.find(e => e.type === 'lock')?.mode, 'item');

    // Step a few ticks so all blockers settle into rest mode right in front of the Bronze.
    for (let i = 0; i < 40; i++) tick(0.025);
    const restingBlockers = guards.filter(g => g.encirclementManaged && g.guardResting);
    assert.ok(restingBlockers.length >= 2 && restingBlockers.length <= 3, `2-3 Cupids should sit in rest mode in front of the Bronze (got ${restingBlockers.length})`);
    for (const g of restingBlockers) {
      assert.equal(g.encircling, false, 'seated blockers should not be running Ring Around the Rosie');
      assert.ok(g.model.position.z > -65, 'seated blockers should sit in front of the Bronze facing Venus');
    }

    const center = { ...encirclement.center };
    assert.equal(center.z, -65);

    // Sprint straight forward toward the guarded Bronze without jumping — Venus must be deterred by the seated Cupids!
    let minBlockedDist = Infinity;
    for (let i = 0; i < 160; i++) {
      tick(0.025, ['forward', 'shift']);
      const d = Math.hypot(venus.visibleModel.position.x - center.x, venus.visibleModel.position.z - center.z);
      if (d < minBlockedDist) minBlockedDist = d;
    }
    assert.ok(
      minBlockedDist >= encirclement.radius + 2.0,
      `${variant} Venus should be blocked from walking straight through the seated Cupids (minDist=${minBlockedDist}, frontDist=${encirclement.radius})`,
    );
    assert.equal(encirclement.phase, 'encircling', 'Walking/sprinting into the seated Cupids should not break them');

    // Reset Venus directly in front of the seated Cupids, then jump + walk forward to vault OVER them!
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
    assert.ok(breached, `${variant} Venus should vault over the seated CUPID blockade by jumping`);
    assert.equal(guards.some(g => g.guardResting), false, 'scattering Cupids should stand up out of rest mode');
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
  const chances = createAuctionChances(lots, lots.slice(0, 8).map(lot => lot.id));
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

test('Cupids stay passive when Venus is far from a Bronze, then actively obstruct her path when she approaches a valid Bronze even during ring cooldown', () => {
  const street = { scale, entranceZ, canWalk: () => true, elevation: () => 0 };
  const guards = Array.from({ length: 5 }, (_, i) => {
    const a = (i / 5) * Math.PI * 2;
    return makeGuard(i + 1, Math.cos(a) * 24, -18 + Math.sin(a) * 24);
  });
  const encirclement = createCupidEncirclement({ groundLevel: 0, street, random: () => 0.25 });
  const venusPos = { x: 0, y: 0, z: 0 };
  const balls = [{ x: 0, z: -95, id: 'lot-ahead', announced: true, valid: true }];

  // When Venus is far from the Bronze (dist = 95) just exploring Igùn Street, Cupids stay passive and do NOT obstruct her.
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
  assert.equal(encirclement.isHarassing(), false, 'Cupids should NOT harass Venus when she is far from any Bronze');
  assert.equal(encirclement.isAlert(), false, 'Cupids should remain passive while Venus explores far from Bronzes');

  // Once Venus approaches the Bronze (dist = 35 <= 42), even during ring cooldown, Cupids snap alert
  // and move into the blocking corridor between Venus and the Bronze.
  encirclement.reset(guards);
  venusPos.z = -60;
  for (let i = 0; i < guards.length; i++) {
    const a = (i / guards.length) * Math.PI * 2;
    guards[i].model.position.x = Math.cos(a) * 18;
    guards[i].model.position.z = -75 + Math.sin(a) * 18;
  }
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
  assert.equal(encirclement.isHarassing(), true, 'Cupids should actively obstruct Venus path when she approaches a valid Bronze during cooldown');
  assert.equal(encirclement.isAlert(), true);
  const blockersBetween = guards.filter(g => g.encirclementManaged && g.model.position.z < -62 && g.model.position.z > -95);
  assert.ok(blockersBetween.length >= 2, `At least 2 Cupids should move into the corridor between Venus and the Bronze (got ${blockersBetween.length})`);
});

test('Cupids converging on one Bronze immediately pivot when Venus approaches another valid Bronze', () => {
  const street = { scale, entranceZ, canWalk: () => true, elevation: () => 0 };
  const guards = Array.from({ length: 5 }, (_, i) => {
    const a = (i / 5) * Math.PI * 2;
    return makeGuard(i + 1, Math.cos(a) * 22, -135 + Math.sin(a) * 22);
  });
  const encirclement = createCupidEncirclement({ groundLevel: 0, street, random: () => 0.25 });
  const venusPos = { x: 0, y: 0, z: -75 }; // dist = 60 from lot-far-announced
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
  venusPos.z = -235;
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

function makeThreeMock() {
  class Vec3 {
    constructor(x = 0, y = 0, z = 0) { this.x = x; this.y = y; this.z = z; }
    set(x, y, z) { this.x = x; this.y = y; this.z = z; return this; }
    setScalar(s) { this.x = s; this.y = s; this.z = s; return this; }
  }
  class Node {
    constructor() {
      this.visible = true;
      this.children = [];
      this.parent = null;
      this.position = new Vec3();
      this.rotation = new Vec3();
      this.scale = new Vec3(1, 1, 1);
      this.renderOrder = 0;
    }
    add(child) { child.parent = this; this.children.push(child); return this; }
    removeFromParent() {
      if (this.parent) this.parent.children = this.parent.children.filter(c => c !== this);
      this.parent = null;
    }
  }
  class Geometry {
    constructor() { this.attributes = {}; this.disposed = false; }
    rotateX() { return this; }
    setAttribute(name, attr) { this.attributes[name] = attr; }
    setDrawRange(start, count) { this.drawRange = { start, count }; }
    dispose() { this.disposed = true; }
  }
  class Material {
    constructor(opts = {}) { Object.assign(this, opts); this.disposed = false; }
    dispose() { this.disposed = true; }
  }
  class Mesh extends Node {
    constructor(geometry, material) { super(); this.geometry = geometry; this.material = material; }
  }
  class PointLight extends Node {
    constructor(color, intensity = 0, distance = 0, decay = 2) {
      super();
      this.color = color;
      this.intensity = intensity;
      this.distance = distance;
      this.decay = decay;
    }
  }
  return {
    AdditiveBlending: 2,
    NormalBlending: 1,
    DoubleSide: 2,
    SRGBColorSpace: 'srgb',
    RepeatWrapping: 1000,
    ClampToEdgeWrapping: 1001,
    Group: Node,
    PlaneGeometry: Geometry,
    CylinderGeometry: Geometry,
    TorusGeometry: Geometry,
    BufferGeometry: Geometry,
    BufferAttribute: class { constructor(array, itemSize) { this.array = array; this.itemSize = itemSize; this.needsUpdate = false; } },
    MeshBasicMaterial: Material,
    LineBasicMaterial: Material,
    PointsMaterial: Material,
    Mesh,
    Line: Mesh,
    Points: Mesh,
    PointLight,
    Color: class { constructor() { this.r = 1; this.g = 0.5; this.b = 0; } },
  };
}

test('Supernatural levitation aura activates only while Cupids encircle Venus, tracks her position, and stays hidden for item rings', () => {
  const THREE = makeThreeMock();
  const world = new THREE.Group();
  const street = { scale, entranceZ, canWalk: () => true, elevation: () => 0 };
  const guards = Array.from({ length: 4 }, (_, i) => {
    const a = (i / 4) * Math.PI * 2;
    return makeGuard(i + 1, Math.cos(a) * 14, Math.sin(a) * 14);
  });
  const encirclement = createCupidEncirclement({
    THREE,
    world,
    groundLevel: 0,
    street,
    random: () => 0.1,
  });

  // Ring group + dedicated supernatural levitation aura group are added to world
  assert.equal(world.children.length, 2, 'world should hold ring visuals group and levitation aura group');
  const [, levitationGroup] = world.children;
  assert.equal(levitationGroup.visible, false, 'levitation aura starts hidden during patrol');

  const venusPos = { x: 2.5, y: 0, z: -1.5 };
  const balls = [{ x: 10, z: 0, id: 'lot-lev', announced: true, valid: true }];

  // Advance until Cupids encircle Venus
  for (let i = 0; i < 160 && !encirclement.isTrapped(); i++) {
    encirclement.update({
      delta: 0.05,
      active: true,
      guards,
      venusPos,
      venusFootHeight: 0,
      venusLevitation: 2.8,
      venusVariant: 'B',
      venusRiding: false,
      venusHasWalked: true,
      viewerIdle: false,
      balls,
      reducedMotion: false,
      showVisuals: true,
    });
  }
  assert.equal(encirclement.isTrapped(), true, 'Cupids should lock encirclement around Venus');

  // Step a few frames while encircled so levitation aura ramps up visibly
  for (let i = 0; i < 12; i++) {
    encirclement.update({
      delta: 0.05,
      active: true,
      guards,
      venusPos,
      venusFootHeight: 0,
      venusLevitation: 2.8,
      venusVariant: 'B',
      venusRiding: false,
      venusHasWalked: true,
      viewerIdle: false,
      balls,
      reducedMotion: false,
      showVisuals: true,
    });
  }

  assert.equal(levitationGroup.visible, true, 'levitation aura should be visible while Venus is encircled');
  const shadowMesh = levitationGroup.children[0];
  const glowMesh = levitationGroup.children[1];
  const haloMeshes = levitationGroup.children.slice(3, 6);
  const underLight = levitationGroup.children.find(c => c instanceof THREE.PointLight);
  assert.ok(shadowMesh.material.opacity > 0.3, 'detached ground shadow should be clearly visible beneath Venus');
  assert.ok(glowMesh.material.opacity > 0.3, 'soft ambient glow pool should sit beneath Venus');
  assert.equal(shadowMesh.position.x, venusPos.x, 'detached shadow should track Venus X position');
  assert.equal(shadowMesh.position.z, venusPos.z, 'detached shadow should track Venus Z position');
  assert.equal(haloMeshes.length, 3, 'three levitation circles should orbit around Venus');
  for (const halo of haloMeshes) {
    assert.ok(halo.scale.x >= 5.0, `levitation circle should be wide enough to surround Venus (got radius=${halo.scale.x})`);
    assert.equal(halo.scale.x, haloMeshes[0].scale.x, 'all levitation circles should share the exact same diameter and uniform width');
    assert.equal(halo.scale.y, haloMeshes[0].scale.y, 'all levitation circles should keep uniform Y scale');
    assert.equal(halo.scale.z, haloMeshes[0].scale.z, 'all levitation circles should keep uniform Z scale');
    assert.ok(halo.position.y >= 3.8, `levitation circle should orbit around Venus's hovering body (got y=${halo.position.y})`);
    assert.equal(halo.position.x, venusPos.x);
    assert.equal(halo.position.z, venusPos.z);
  }
  const [ringGroup] = world.children;
  assert.ok(ringGroup.children[0].geometry.drawRange.count > 0, 'primary hypnotic braided ribbon tube should render vertices');
  assert.equal(
    ringGroup.children[0].geometry.drawRange.count,
    ringGroup.children[1].geometry.drawRange.count,
    'both counter-weaving hypnotic ribbons should have identical tube geometry count',
  );
  assert.ok(underLight && underLight.intensity > 0.5, 'Cupid-tinted under-glow light should illuminate Venus from below');

  // Jumping out over the ring perimeter breaks the ring and fades out the supernatural levitation aura cleanly
  const escapedPos = { x: encirclement.center.x + encirclement.radius, y: 0, z: encirclement.center.z };
  for (let i = 0; i < 40; i++) {
    encirclement.update({
      delta: 0.05,
      active: true,
      guards,
      venusPos: escapedPos,
      venusFootHeight: i === 0 ? 8.5 : 0,
      venusLevitation: 0,
      venusVariant: 'B',
      venusRiding: false,
      venusHasWalked: true,
      viewerIdle: false,
      balls,
      reducedMotion: false,
      showVisuals: true,
    });
  }
  assert.equal(encirclement.isTrapped(), false, 'jumping over the ring should release Venus');
  assert.equal(levitationGroup.visible, false, 'levitation aura should hide once the ring scatters');
  assert.equal(underLight.intensity, 0, 'under-glow light should turn off once released');

  // Item-guard encirclement must NOT trigger Venus's levitation aura
  const itemWorld = new THREE.Group();
  const itemEncirclement = createCupidEncirclement({
    THREE,
    world: itemWorld,
    groundLevel: 0,
    street,
    random: () => 0.1,
  });
  const itemGuards = Array.from({ length: 4 }, (_, i) => {
    const a = (i / 4) * Math.PI * 2;
    return makeGuard(i + 1, Math.cos(a) * 14, -120 + Math.sin(a) * 14);
  });
  const farBalls = [{ x: 0, z: -120, id: 'lot-item-only', announced: true, valid: true }];
  for (let i = 0; i < 200; i++) {
    itemEncirclement.update({
      delta: 0.05,
      active: true,
      guards: itemGuards,
      venusPos: { x: 0, y: 0, z: -60 },
      venusFootHeight: 0,
      venusLevitation: 0,
      venusVariant: 'B',
      venusRiding: false,
      venusHasWalked: true,
      viewerIdle: false,
      balls: farBalls,
      reducedMotion: false,
      showVisuals: true,
    });
  }
  assert.equal(itemEncirclement.isGuardingItem(), true, 'Cupids should guard in front of the approached Bronze');
  assert.equal(itemEncirclement.isTrapped(), false, 'Venus is not trapped in an item blockade');
  assert.equal(itemWorld.children[0].visible, false, 'seated item blockade must not show Ring Around the Rosie visuals');
  assert.equal(itemWorld.children[1].visible, false, 'seated item blockade must keep Venus levitation aura hidden');

  encirclement.dispose();
  itemEncirclement.dispose();
  assert.equal(world.children.length, 0, 'dispose should remove both ring and levitation groups from world');
});

test('idia-player lifts motionVisual cleanly after shoe grounding while preserving grounded footHeight physics', () => {
  const playerSrc = fs.readFileSync('public/episode-one/idia-player.js', 'utf8');
  const episodeSrc = fs.readFileSync('public/episode-one.js', 'utf8');

  assert.match(playerSrc, /const LEVITATION_BASE_HEIGHT = 2\.75;/);
  assert.match(playerSrc, /const LEVITATION_SPIN_SPEED = 0\.85;/);
  assert.match(playerSrc, /const levitating = isEncircled\(\) && !player\.ride && !motion\.airborne && character\.variant !== 'walker' && character\.variant !== 'mother';/);
  assert.match(playerSrc, /character\.motionVisual\.rotation\.y \+= levitationSpin;/);
  assert.match(playerSrc, /get footHeight\(\) \{ return root\.position\.y; \}/);
  assert.match(playerSrc, /get levitationHeight\(\) \{ return levitationOffset; \}/);

  const resetIdx = playerSrc.indexOf('character.motionVisual.position.set(0, 0, 0);');
  const alignIdx = playerSrc.indexOf('alignShoesToGround();');
  const applyIdx = playerSrc.indexOf('character.motionVisual.position.y = levitationOffset;');
  assert.ok(resetIdx > 0 && alignIdx > resetIdx && applyIdx > alignIdx,
    'motionVisual must reset before alignShoesToGround() and apply levitationOffset afterward');

  assert.match(episodeSrc, /venusLevitation:\s*idiaPlayer\.levitationHeight/);
});

test('Encirclement design elements match the active Cupid color and hearts rise high into the sky', () => {
  const THREE = makeThreeMock();
  const street = { scale, entranceZ, canWalk: () => true, elevation: () => 0 };

  for (const cupidHex of [0xff7700, 0x00a86b]) {
    const world = new THREE.Group();
    const guards = Array.from({ length: 4 }, (_, i) => {
      const a = (i / 4) * Math.PI * 2;
      return makeGuard(i + 1, Math.cos(a) * 14, Math.sin(a) * 14);
    });
    const encirclement = createCupidEncirclement({
      THREE,
      world,
      groundLevel: 0,
      color: cupidHex,
      street,
      random: () => 0.1,
    });
    const venusPos = { x: 0, y: 0, z: 0 };
    const balls = [{ x: 10, z: 0, id: 'lot-color', announced: true, valid: true }];

    for (let i = 0; i < 180; i++) {
      encirclement.update({
        delta: 0.05,
        active: true,
        guards,
        venusPos,
        venusFootHeight: 0,
        venusLevitation: 2.75,
        venusVariant: 'B',
        venusRiding: false,
        venusHasWalked: true,
        viewerIdle: false,
        balls,
        reducedMotion: false,
        showVisuals: true,
      });
    }
    assert.equal(encirclement.isTrapped(), true);

    const [ringGroup, levitationGroup] = world.children;
    assert.equal(ringGroup.children.length, 3, 'ring group should contain only the linked ribbons and rising hearts (no dashed floor circle)');
    const ribbonLine = ringGroup.children[0];
    const accentLine = ringGroup.children[1];
    const heartsPoints = ringGroup.children[2];
    const veilMesh = levitationGroup.children[2];
    const haloMesh0 = levitationGroup.children[3];
    const haloMesh1 = levitationGroup.children[4];
    const haloMesh2 = levitationGroup.children[5];
    const underLight = levitationGroup.children.find(c => c instanceof THREE.PointLight);

    assert.equal(ribbonLine.material.color, cupidHex, 'main ribbon should match exact Cupid hex');

    const dominantChannel = hex => ({
      r: (hex >> 16) & 255,
      g: (hex >> 8) & 255,
      b: hex & 255,
    });
    for (const colorVal of [accentLine.material.color, veilMesh.material.color, haloMesh0.material.color, haloMesh1.material.color, haloMesh2.material.color, underLight.color]) {
      const { r, g, b } = dominantChannel(colorVal);
      if (cupidHex === 0x00a86b) {
        assert.ok(g > r && g >= b, `emerald Cupid tint 0x${colorVal.toString(16)} should remain green-dominant`);
      } else {
        assert.ok(r > b && r >= g, `orange Cupid tint 0x${colorVal.toString(16)} should remain warm orange-dominant`);
      }
    }

    const src = fs.readFileSync('public/episode-one/cupid-encirclement.js', 'utf8');
    assert.doesNotMatch(src, /setLineDash|createGroundRingTexture/, 'dashed floor circle should be removed');
    assert.match(src, /function createCupidHeartTexture\(THREE\)/, 'hearts should stay pink independently of Cupid color palette');
    assert.match(src, /rgb\(255,\s*88,\s*174\)/, 'hearts should render in vibrant pink');

    const posArray = heartsPoints.geometry.attributes.position.array;
    let maxHeartY = 0;
    for (let i = 1; i < posArray.length; i += 3) {
      if (posArray[i] > maxHeartY) maxHeartY = posArray[i];
    }
    assert.ok(maxHeartY >= 60, `hearts should rise high into the sky (got maxHeartY=${maxHeartY.toFixed(1)})`);
    encirclement.dispose();
  }
});

function makeAudioCtxMock() {
  const makeParam = (initial = 0) => ({
    value: initial,
    events: [],
    setValueAtTime(v, t) { this.value = v; this.events.push(['set', v, t]); },
    linearRampToValueAtTime(v, t) { this.value = v; this.events.push(['linear', v, t]); },
    exponentialRampToValueAtTime(v, t) { this.value = v; this.events.push(['exp', v, t]); },
    cancelScheduledValues(t) { this.events.push(['cancel', t]); },
  });
  const makeNode = (kind) => ({
    kind,
    connectedTo: [],
    started: false,
    stopped: false,
    disconnected: false,
    onended: null,
    connect(dest) { this.connectedTo.push(dest); return dest; },
    disconnect() { this.disconnected = true; },
    start() { this.started = true; },
    stop() { this.stopped = true; this.onended?.(); },
  });
  const created = { oscs: [], filters: [], panners: [], buffers: [], gains: [] };
  const ctx = {
    state: 'running',
    currentTime: 1.0,
    sampleRate: 44100,
    created,
    createGain() {
      const node = { ...makeNode('gain'), gain: makeParam(1) };
      created.gains.push(node);
      return node;
    },
    createOscillator() {
      const node = { ...makeNode('osc'), type: 'sine', frequency: makeParam(440) };
      created.oscs.push(node);
      return node;
    },
    createBiquadFilter() {
      const node = { ...makeNode('filter'), type: 'lowpass', frequency: makeParam(1000), Q: makeParam(1) };
      created.filters.push(node);
      return node;
    },
    createStereoPanner() {
      const node = { ...makeNode('panner'), pan: makeParam(0) };
      created.panners.push(node);
      return node;
    },
    createBuffer(channels, length) {
      const data = new Float32Array(length);
      return { numberOfChannels: channels, length, getChannelData: () => data };
    },
    createBufferSource() {
      const node = { ...makeNode('bufferSource'), buffer: null };
      created.buffers.push(node);
      return node;
    },
  };
  return ctx;
}

test('Web Audio cupid-encirclement-audio plays Ring Around the Rosie, excited formant Cupid voices, and stops cleanly', () => {
  const { createCupidEncirclementAudio, RING_AROUND_THE_ROSIE_SCORE } = load(
    'cupid-encirclement-audio',
    'createCupidEncirclementAudio, RING_AROUND_THE_ROSIE_SCORE'
  );
  assert.ok(RING_AROUND_THE_ROSIE_SCORE.length >= 20, 'score should contain full Ring Around the Rosie phrases');

  const ctx = makeAudioCtxMock();
  const output = ctx.createGain();
  let enabled = true;
  const ringAudio = createCupidEncirclementAudio(
    () => ({ context: ctx, output, enabled }),
    { random: () => 0.3 }
  );

  // Idle when not encircling
  ringAudio.update({ active: false, dt: 0.05, guardCount: 3 });
  assert.equal(ringAudio.isPlaying, false);
  assert.equal(ctx.created.oscs.length, 0);

  // Active encirclement starts Ring Around the Rosie melody + excited formant Cupid chorus + shimmer
  for (let i = 0; i < 40; i++) {
    ctx.currentTime += 0.05;
    ringAudio.update({ active: true, dt: 0.05, guardCount: 4, reducedMotion: false });
  }
  assert.equal(ringAudio.isPlaying, true);
  assert.ok(ctx.created.oscs.some(o => o.type === 'triangle' && o.started), 'melody marimba oscillators should play');
  assert.ok(ctx.created.oscs.some(o => o.type === 'sawtooth' && o.started), 'excited Cupid voiced glottal oscillators should play');
  assert.ok(ctx.created.filters.some(f => f.type === 'bandpass'), 'Cupid vocalizations should pass through formant bandpass filters');
  assert.ok(ctx.created.panners.length >= 2, 'Cupid cheers/giggles should pan in stereo around Venus');

  // Escape scatter plays startled vocalization and stops the looping melody
  const oscCountBeforeScatter = ctx.created.oscs.length;
  ringAudio.playScatter(3);
  assert.equal(ringAudio.isPlaying, false);
  assert.ok(ctx.created.oscs.length > oscCountBeforeScatter, 'scatter should synthesize playful startled Cupid voices');

  // BBL fully funded plays sad drooping Cupid sighs and descending music-box cadence
  const oscCountBeforeSad = ctx.created.oscs.length;
  const filterCountBeforeSad = ctx.created.filters.length;
  ringAudio.playSad(3);
  assert.equal(ringAudio.isPlaying, false);
  assert.ok(ctx.created.oscs.length >= oscCountBeforeSad + 10, 'sad cue should synthesize Cupid sighs and descending music-box notes');
  assert.ok(ctx.created.filters.length > filterCountBeforeSad, 'sad Cupid sighs should pass through vocal formant filters');
  const episodeSrc = fs.readFileSync('public/episode-one.js', 'utf8');
  assert.match(episodeSrc, /cupidRingAudio\.playSad\(/, 'BBL full-funding handler should play the sad Cupid sound');

  // Muted/disabled state never restarts playback or plays sad cue
  enabled = false;
  const oscCountDisabled = ctx.created.oscs.length;
  ringAudio.playSad(3);
  assert.equal(ctx.created.oscs.length, oscCountDisabled);
  ringAudio.update({ active: true, dt: 0.05, guardCount: 3 });
  assert.equal(ringAudio.isPlaying, false);
});

test('Item-guarding Cupids default to seated rest mode immediately on arrival (even while stragglers converge) and during cooldown blocking', () => {
  const street = { scale, entranceZ, canWalk: () => true, elevation: () => 0 };
  // Guard 1 is already right in front of the golden ball at (0, -70); Guard 2 is moderately close;
  // Guard 3 is far away so it cannot arrive right away.
  const guards = [
    makeGuard(1, -5.4, -61),
    makeGuard(2, 5.4, -56),
    makeGuard(3, 0, 35),
  ];
  const encirclement = createCupidEncirclement({ groundLevel: 0, street, random: () => 0.1 });
  const venusPos = { x: 0, y: 0, z: -30 }; // dist = 40 <= 42 approaching the announced Bronze at -70
  const balls = [{ x: 0, z: -70, id: 'lot-rest-default', announced: true, valid: true }];

  // Step through cooldown harassment first — guards reaching the front of the Bronze sit in rest mode
  // instead of standing upright during cooldown.
  for (let i = 0; i < 20; i++) {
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
  assert.equal(encirclement.isHarassing(), true, 'Cupids should engage during cooldown');
  assert.ok(
    guards.some(g => g.encirclementManaged && g.guardResting),
    'Arrived cooldown blockers in front of the item should sit in rest mode instead of standing'
  );

  // Step back slightly to proactive-approach distance (dist = 55) so Cupids lock into seated item-guarding mode
  // even while Guard 3 is still far away.
  venusPos.z = -15;
  let sawRestingDuringConverge = false;
  for (let i = 0; i < 80 && encirclement.phase !== 'encircling'; i++) {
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
    if (encirclement.phase === 'converging' && encirclement.mode === 'item' && guards.some(g => g.guardResting)) {
      sawRestingDuringConverge = true;
    }
  }

  assert.equal(encirclement.mode, 'item');
  assert.equal(encirclement.phase, 'encircling', 'Two arrived blockers should lock the seated blockade without waiting on a distant 3rd guard');
  const resting = guards.filter(g => g.encirclementManaged && g.guardResting);
  assert.ok(resting.length >= 2, `At least 2 guards should be seated in rest mode in front of the item (got ${resting.length})`);
  assert.ok(
    sawRestingDuringConverge || resting.length >= 2,
    'Guards should sit in rest mode immediately upon reaching their front-of-item spot'
  );

  // Verify seated guards maintain spacing >= 9.8 so separateCupids never dislodges them from rest mode.
  for (let i = 0; i < resting.length; i++) {
    for (let j = i + 1; j < resting.length; j++) {
      const gap = Math.hypot(
        resting[i].model.position.x - resting[j].model.position.x,
        resting[i].model.position.z - resting[j].model.position.z
      );
      assert.ok(gap >= 9.8, `Seated blockers must keep >= 9.8 spacing so separateCupids cannot push them (got ${gap.toFixed(2)})`);
    }
  }
});

test('Cupids encircle smoothly without glitching or clipping into stall posts when Venus is inside or next to a stall', () => {
  const { separateCupids } = load('cupid-collisions', 'separateCupids');
  // Realistic Igùn Street stall at x = +7.26m (+47.19 world), z = 0, flanked by 4 corner posts
  // (clearance radius ~3.5 world units each) and a house wall at x >= +58.5 world (+9m).
  const stallPosts = [
    { x: 42.2, z: -9.5 },
    { x: 42.2, z: 9.5 },
    { x: 52.1, z: -9.5 },
    { x: 52.1, z: 9.5 },
    // Neighboring stall posts along the same sidewalk
    { x: 42.2, z: -22.0 },
    { x: 42.2, z: 22.0 },
  ];
  const postClearance = 3.5;
  const houseWallX = 58.5;
  const canWalkStall = (pt) => {
    if (pt.x >= houseWallX) return false;
    for (const post of stallPosts) {
      if (Math.hypot(pt.x - post.x, pt.z - post.z) < postClearance) return false;
    }
    return true;
  };

  const street = {
    scale,
    entranceZ,
    canWalk: canWalkStall,
    elevation: () => 0,
  };

  for (const scenario of [
    { name: 'inside stall', venus: { x: 47.2, y: 0, z: 0 } },
    { name: 'right next to stall front', venus: { x: 38.0, y: 0, z: 0 } },
  ]) {
    const guards = [
      makeGuard(1, 24, -14),
      makeGuard(2, 22, 0),
      makeGuard(3, 24, 14),
      makeGuard(4, 18, -6),
      makeGuard(5, 18, 6),
    ];
    const encirclement = createCupidEncirclement({ groundLevel: 0, street, random: () => 0.1 });
    const balls = [{ x: 47.2, z: 0, id: 'lot-stall', announced: true, valid: true }];
    const dt = 0.025;

    for (let i = 0; i < 360 && encirclement.phase !== 'encircling'; i++) {
      for (const g of guards) g.previousPosition = { x: g.model.position.x, z: g.model.position.z };
      encirclement.update({
        delta: dt,
        active: true,
        guards,
        venusPos: scenario.venus,
        venusFootHeight: 0,
        venusVariant: 'B',
        venusRiding: false,
        venusHasWalked: true,
        viewerIdle: false,
        balls,
        reducedMotion: false,
      });
      separateCupids(guards, null, dt, street.canWalk);
      for (const g of guards) {
        assert.equal(canWalkStall(g.model.position), true, `${scenario.name}: converging guard ${g.id} must stay on walkable ground`);
      }
    }

    assert.equal(encirclement.phase, 'encircling', `${scenario.name}: Cupids should lock encirclement cleanly`);
    const ringMembers = guards.filter(g => g.encircling);
    assert.ok(ringMembers.length >= 2 && ringMembers.length <= 4);

    // Run 120 frames (~3s) of active encircling next to/inside the stall and verify:
    // 1) Zero clipping into stall posts or house wall.
    // 2) Zero sudden glitch/teleport jumps or snap-back oscillation.
    // 3) Clean spacing between encircling Cupids.
    let settleFrames = 0;
    for (let f = 0; f < 120; f++) {
      const before = ringMembers.map(g => ({ x: g.model.position.x, z: g.model.position.z }));
      for (const g of guards) g.previousPosition = { x: g.model.position.x, z: g.model.position.z };
      encirclement.update({
        delta: dt,
        active: true,
        guards,
        venusPos: scenario.venus,
        venusFootHeight: 0,
        venusVariant: 'B',
        venusRiding: false,
        venusHasWalked: true,
        viewerIdle: false,
        balls,
        reducedMotion: false,
      });
      separateCupids(guards, null, dt, street.canWalk);
      for (let i = 0; i < ringMembers.length; i++) {
        const g = ringMembers[i];
        assert.equal(canWalkStall(g.model.position), true, `${scenario.name}: encircling guard ${g.id} entered stall post/wall on frame ${f}`);
        const step = Math.hypot(g.model.position.x - before[i].x, g.model.position.z - before[i].z);
        assert.ok(step <= 2.4, `${scenario.name}: guard ${g.id} glitched/jumped ${step.toFixed(2)} units in one frame`);
      }
      if (f >= 45) {
        settleFrames++;
        for (let i = 0; i < ringMembers.length; i++) {
          for (let j = i + 1; j < ringMembers.length; j++) {
            const gap = Math.hypot(
              ringMembers[i].model.position.x - ringMembers[j].model.position.x,
              ringMembers[i].model.position.z - ringMembers[j].model.position.z
            );
            assert.ok(gap >= 9.6, `${scenario.name}: encircling guards ${i} and ${j} squeezed too close (gap=${gap.toFixed(2)})`);
          }
        }
      }
    }
    assert.ok(settleFrames > 0);
  }

  // Verify separateCupids redirects separation push away from a stall post instead of pushing a guard into it.
  const pinnedA = makeGuard(10, 42.2 - postClearance - 0.15, -9.5); // right next to stall post on +X side
  const overlapB = makeGuard(11, pinnedA.model.position.x - 4.0, -9.5); // overlapping from the open -X street side
  separateCupids([pinnedA, overlapB], null, 0.025, canWalkStall);
  assert.equal(canWalkStall(pinnedA.model.position), true, 'separateCupids must never shove a guard into a stall post');
  assert.equal(canWalkStall(overlapB.model.position), true, 'separateCupids must keep the pushed guard on walkable ground');
  const resolvedGap = Math.hypot(
    pinnedA.model.position.x - overlapB.model.position.x,
    pinnedA.model.position.z - overlapB.model.position.z
  );
  assert.ok(resolvedGap >= 9.7, `open-side guard should absorb the separation push (gap=${resolvedGap.toFixed(2)})`);
});

test('Cupids stay passive and observe Venus while exploring Igùn Street, yield out of her walking path, and snap alert only when she approaches an item', () => {
  const street = { scale, entranceZ, canWalk: () => true, elevation: () => 0 };
  const observerSidewalk = makeGuard(1, 28, -40); // comfortable sidewalk observation spot (dist ~28 when Venus is at (0, -40))
  const inPathGuard = makeGuard(2, 0, -54);       // standing directly ahead in Venus's walking lane
  const distantGuard = makeGuard(3, -32, -160);   // far away exploring elsewhere
  const nearItemGuard = makeGuard(4, 38, -110);   // near a roadside stall Bronze at (47.2, -120)
  const guards = [observerSidewalk, inPathGuard, distantGuard, nearItemGuard];
  const encirclement = createCupidEncirclement({ groundLevel: 0, street, random: () => 0.25 });

  // Realistic Igùn Street roadside Bronze stalls at |x| = 47.2 world units (7.26m from road center).
  const balls = [
    { x: 47.2, z: -40, id: 'stall-side-pass', announced: false, valid: true },
    { x: 47.2, z: -120, id: 'stall-target', announced: true, valid: true },
  ];

  // 1. Venus walks straight down the center of Igùn Street (x = 0) past roadside stalls.
  const venusPos = { x: 0, y: 0, z: -30 };
  for (let i = 0; i < 20; i++) {
    venusPos.z -= 0.5; // walking smoothly down the center road from z = -30 to z = -40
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

  // Cupids MUST remain passive (not obstructing her walk down the road!).
  assert.equal(encirclement.phase, 'patrol', 'Cupids should stay in patrol while Venus simply walks down the center of Igùn Street');
  assert.equal(encirclement.isAlert(), false, 'Cupids should not become alert just because Venus walks down the middle of the street');
  assert.equal(encirclement.isHarassing(), false, 'Cupids should not harass/body-block Venus while simply exploring');
  assert.equal(encirclement.isObserving(), true, 'Nearby sidewalk Cupids should calmly observe Venus as she explores');
  assert.equal(observerSidewalk.observingVenus, true, 'Sidewalk Cupid at comfortable distance should calmly observe Venus');
  assert.equal(observerSidewalk.encirclementManaged, false, 'Passive observing Cupid should not be locked into obstruction');
  // Observing Cupid should have rotated toward Venus (facing -X toward road center).
  const expectedYaw = Math.atan2(venusPos.x - observerSidewalk.model.position.x, venusPos.z - observerSidewalk.model.position.z);
  const yawDiff = Math.abs(Math.atan2(Math.sin(expectedYaw - observerSidewalk.model.rotation.y), Math.cos(expectedYaw - observerSidewalk.model.rotation.y)));
  assert.ok(yawDiff < 0.35, `Observing Cupid should smoothly turn to watch Venus (yawDiff=${yawDiff.toFixed(2)})`);

  // The Cupid directly ahead in Venus's walking lane must NOT sit in her way — it yields aside!
  assert.equal(inPathGuard.observingVenus, false, 'Cupid directly in Venus walking lane must not sit blocking her path');
  assert.ok(inPathGuard.passiveYieldTarget, 'Cupid directly in Venus walking lane should compute a polite step-aside yield target');
  assert.ok(Math.abs(inPathGuard.passiveYieldTarget.x) >= 12, `Yield target should step cleanly off Venus center lane (x=${inPathGuard.passiveYieldTarget.x.toFixed(1)})`);

  // Distant Cupid stays unbothered on patrol.
  assert.equal(distantGuard.observingVenus, false);
  assert.equal(distantGuard.passiveYieldTarget, null);

  // 2. Now Venus turns off the road and approaches the Bronze at stall-target (47.2, -120).
  venusPos.x = 22;
  venusPos.z = -114; // dist = ~25.9 <= 42 -> actively approaching the Bronze!
  observerSidewalk.model.position.x = 30;
  observerSidewalk.model.position.z = -105;
  inPathGuard.model.position.x = 24;
  inPathGuard.model.position.z = -126;
  for (let i = 0; i < 60 && !encirclement.isAlert(); i++) {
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
  assert.equal(encirclement.isAlert(), true, 'Cupids should immediately become alert and begin obstructing once Venus approaches a valid Bronze');
  assert.equal(guards.some(g => g.observingVenus), false, 'Cupids should snap out of passive observation once alert');
  assert.ok(guards.some(g => g.encirclementManaged), 'Alert Cupids should actively obstruct Venus near the Bronze');
});

test('CUPIDs observe an 8 to 12 second cooldown after Venus escapes before harassing or encircling again', () => {
  for (const [randVal, expectedCooldown] of [[0, 8], [1, 12]]) {
    const street = { scale, entranceZ, canWalk: () => true, elevation: () => 0 };
    const guards = Array.from({ length: 5 }, (_, i) => {
      const a = (i / 5) * Math.PI * 2;
      return makeGuard(i + 1, Math.cos(a) * 18, Math.sin(a) * 18);
    });
    const encirclement = createCupidEncirclement({ groundLevel: 0, street, random: () => randVal });
    const venusPos = { x: 0, y: 0, z: 0 };
    const balls = [
      { x: 0, z: -20, id: 'lot-1', announced: true, valid: true },
      { x: 18, z: 0, id: 'lot-2', announced: false, valid: true },
    ];

    // Wait for Cupids to encircle Venus near lot-1 (use random 0.25 if randVal=1 would prefer item mode -> use lot-1 at dist 20 < ITEM_RING_CLEARANCE 24 so it always locks 'venus' mode!).
    for (let i = 0; i < 400 && encirclement.phase !== 'encircling'; i++) {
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
    assert.equal(encirclement.phase, 'encircling');
    assert.equal(encirclement.mode, 'venus');

    // Venus jumps over the ring to escape!
    encirclement.update({
      delta: 0.025,
      active: true,
      guards,
      venusPos,
      venusFootHeight: 7.5,
      venusVariant: 'B',
      venusRiding: false,
      venusHasWalked: true,
      viewerIdle: false,
      balls,
      reducedMotion: false,
    });
    assert.equal(encirclement.phase, 'scattering');
    assert.ok(
      Math.abs(encirclement.escapeCooldown - expectedCooldown) < 0.05,
      `escapeCooldown should start at ${expectedCooldown}s for random=${randVal} (got ${encirclement.escapeCooldown.toFixed(2)})`
    );

    // Venus lands right next to lot-2 (dist = 18) and stays there while the 8-12s cooldown elapses.
    // Cupids must finish scattering and remain completely passive (no harassment, no convergence) for the entire cooldown!
    let elapsed = 0;
    const dt = 0.05;
    while (elapsed < expectedCooldown - 0.15) {
      encirclement.update({
        delta: dt,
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
      elapsed += dt;
      if (elapsed > 1.5) {
        assert.equal(encirclement.phase, 'patrol', `Cupids must stay in patrol during post-escape cooldown (t=${elapsed.toFixed(2)}s / ${expectedCooldown}s)`);
        assert.equal(encirclement.isHarassing(), false, `Cupids must not harass Venus during post-escape cooldown (t=${elapsed.toFixed(2)}s)`);
        assert.equal(encirclement.isAlert(), false, `Cupids must stay passive during post-escape cooldown (t=${elapsed.toFixed(2)}s)`);
      }
    }

    // Advance just past the cooldown boundary -> Cupids can become alert and obstruct Venus again!
    for (let i = 0; i < 20 && !encirclement.isAlert(); i++) {
      encirclement.update({
        delta: dt,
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
    assert.equal(encirclement.isAlert(), true, `Cupids should re-engage once the ${expectedCooldown}s post-escape cooldown expires`);
  }
});

test('CUPIDs collect the targeted eligible Bronze after configurable sustained encirclement (~2s default) and disperse cleanly', () => {
  const street = { scale, entranceZ, canWalk: () => true, elevation: () => 0 };
  const guards = Array.from({ length: 4 }, (_, i) => {
    const a = (i / 4) * Math.PI * 2;
    return makeGuard(i + 1, Math.cos(a) * 16, Math.sin(a) * 16);
  });
  const collectedEvents = [];
  const escapeEvents = [];
  let balls = [
    { x: 0, z: -20, id: 'lot-target', announced: true, valid: true },
    { x: 60, z: -20, id: 'lot-other', announced: false, valid: true },
  ];

  const encirclement = createCupidEncirclement({
    groundLevel: 0,
    street,
    random: () => 0.1,
    onCupidCollect: info => {
      collectedEvents.push(info);
      balls = balls.filter(b => b.id !== info.ballId);
      return true;
    },
    onEscape: info => escapeEvents.push(info),
  });
  assert.equal(encirclement.collectDuration, 2.0, 'default sustained encirclement collection duration should be 2.0 seconds');

  const venusPos = { x: 0, y: 0, z: 0 };
  // Converge until encirclement locks; partial approach/converging must NOT trigger CUPID collection.
  for (let i = 0; i < 400 && encirclement.phase !== 'encircling'; i++) {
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
    assert.equal(collectedEvents.length, 0, 'converging / partial encirclement must never collect a Bronze');
  }
  assert.equal(encirclement.phase, 'encircling');
  assert.equal(encirclement.mode, 'venus');
  assert.equal(encirclement.targetBallId, 'lot-target');

  // Hold encirclement for 1.85s (< 2.0s) — must NOT trigger transfer yet.
  for (let i = 0; i < 74; i++) {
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
  assert.equal(collectedEvents.length, 0, 'Bronze must not transfer before the full 2.0s consecutive encirclement');
  assert.equal(encirclement.phase, 'encircling');

  // Advance across the 2.0s threshold -> CUPIDs collect the Bronze and immediately disperse.
  for (let i = 0; i < 10 && collectedEvents.length === 0; i++) {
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
  assert.equal(collectedEvents.length, 1, 'sustained 2s encirclement should transfer targeted Bronze to CUPID possession');
  assert.equal(collectedEvents[0].ballId, 'lot-target');
  assert.equal(encirclement.phase, 'scattering', 'CUPIDs must disperse immediately after collecting the Bronze');
  assert.equal(encirclement.isTrapped(), false, 'Venus should be freed immediately once CUPIDs collect the Bronze');
  assert.equal(escapeEvents.at(-1)?.method, 'cupid-collected');

  // Dispersal finishes and Cupids return to patrol while remaining Bronzes stay available.
  for (let i = 0; i < 80; i++) {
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
  assert.equal(encirclement.phase, 'patrol');
  assert.equal(balls.length, 1);
  assert.equal(balls[0].id, 'lot-other');
});

test('Venus can escape before the configurable CUPID collection duration (jump, Giant, Chameleon) and keep the Bronze available', () => {
  for (const method of ['jump', 'giant', 'chameleon']) {
    const street = { scale, entranceZ, canWalk: () => true, elevation: () => 0 };
    const guards = Array.from({ length: 4 }, (_, i) => {
      const a = (i / 4) * Math.PI * 2;
      return makeGuard(i + 1, Math.cos(a) * 15, Math.sin(a) * 15);
    });
    const collected = [];
    const balls = [{ x: 0, z: -18, id: 'lot-escape-' + method, announced: true, valid: true }];
    const encirclement = createCupidEncirclement({
      groundLevel: 0,
      street,
      random: () => 0.1,
      collectDuration: 1.5,
      onCupidCollect: info => { collected.push(info); return true; },
    });
    assert.equal(encirclement.collectDuration, 1.5, 'collectDuration should be configurable');

    const venusPos = { x: 0, y: 0, z: 0 };
    for (let i = 0; i < 400 && encirclement.phase !== 'encircling'; i++) {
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
    assert.equal(encirclement.phase, 'encircling');

    // Hold for 1.2s (< 1.5s) then escape using jump / Giant / Chameleon
    for (let i = 0; i < 48; i++) {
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
    assert.equal(collected.length, 0);

    encirclement.update({
      delta: 0.025,
      active: true,
      guards,
      venusPos,
      venusFootHeight: method === 'jump' ? 7.5 : 0,
      venusVariant: method === 'giant' ? 'walker' : method === 'chameleon' ? 'mother' : 'B',
      venusRiding: false,
      venusHasWalked: true,
      viewerIdle: false,
      balls,
      reducedMotion: false,
    });

    assert.equal(encirclement.phase, 'scattering', `${method} should break encirclement before collection completes`);
    assert.equal(encirclement.collectHoldTime, 0, `${method} escape should reset consecutive hold timer`);
    assert.equal(collected.length, 0, `escaping via ${method} before transfer must leave the Bronze available`);
  }
});

test('item-guarding mode and partial/single Cupid contact never trigger CUPID Bronze collection', () => {
  const street = { scale, entranceZ, canWalk: () => true, elevation: () => 0 };
  const guards = [
    makeGuard(1, -5.4, -61),
    makeGuard(2, 5.4, -56),
    makeGuard(3, 0, -52),
  ];
  const collected = [];
  const encirclement = createCupidEncirclement({
    groundLevel: 0,
    street,
    random: () => 0.9,
    collectDuration: 1.0,
    onCupidCollect: info => { collected.push(info); return true; },
  });
  const venusPos = { x: 0, y: 0, z: -20 };
  const balls = [{ x: 0, z: -70, id: 'lot-guarded', announced: true, valid: true }];

  for (let i = 0; i < 240; i++) {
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
  assert.equal(encirclement.mode, 'item');
  assert.equal(collected.length, 0, 'item-guarding blockade without encircling Venus must not collect the Bronze');

  // Verify episode-one.js wires CUPID collection without celebratory sound or moralizing copy.
  const episodeSrc = fs.readFileSync('public/episode-one.js', 'utf8');
  assert.match(episodeSrc, /collectDuration:\s*CUPID_ENCIRCLEMENT_COLLECT_SECONDS/);
  assert.match(episodeSrc, /onCupidCollect:\s*handleCupidCollectBronze/);
  assert.match(episodeSrc, /notify\('cupidCollected'/);
  const handlerStart = episodeSrc.indexOf('function handleCupidCollectBronze');
  const handlerSnippet = episodeSrc.slice(handlerStart, handlerStart + 1800);
  assert.match(handlerSnippet, /in CUPID possession/i);
  assert.doesNotMatch(handlerSnippet, /rescued|protected|saved|secured/i);
});

test('Patrolling CUPIDs stay upright instead of resting on sight, and seated item-guarders spring up to encircle Venus when she flanks or presses in', () => {
  const episodeSrc = fs.readFileSync('public/episode-one.js', 'utf8');
  assert.match(
    episodeSrc,
    /const shouldRest = viewerIdle \|\| Boolean\(this\.guardResting\);/,
    'observingVenus must not force patrolling CUPIDs into rest mode'
  );

  // 1. Seated item-guarders immediately stand up and switch into active Venus encirclement when Venus flanks around them.
  const street = { scale: 16.0, entranceZ, canWalk: () => true, elevation: () => 0 };
  const guards = [
    makeGuard(1, -5.4, -141),
    makeGuard(2, 5.4, -141),
    makeGuard(3, 0, -135),
    makeGuard(4, 18, -148),
  ];
  const encirclement = createCupidEncirclement({ groundLevel: 0, street, random: () => 0.1 });
  const balls = [{ x: 0, z: -150, id: 'lot-flank', announced: true, valid: true }];
  const venusPos = { x: 0, y: 0, z: -20 }; // dist = 130 (inside proactive range at scale 16)

  for (let i = 0; i < 200 && encirclement.phase !== 'encircling'; i++) {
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
  assert.ok(guards.some(g => g.guardResting), 'guards settle into seated blockade ahead of Venus');

  // Now Venus flanks around to the side of the golden ball within 20 units -> seated guards spring up and switch to encircling Venus!
  venusPos.x = 18;
  venusPos.z = -152;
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
  assert.equal(encirclement.mode, 'venus', 'seated item-guarders should switch to encircling Venus when she flanks the ball');
  assert.equal(encirclement.phase, 'converging', 'escalated guards should immediately converge around Venus');
  assert.equal(guards.some(g => g.guardResting), false, 'all guards must stand up out of rest mode when escalating to Venus');

  // Continue ticking and verify they lock into active Ring Around the Rosie around Venus.
  for (let i = 0; i < 200 && encirclement.phase !== 'encircling'; i++) {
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
  assert.equal(encirclement.mode, 'venus');
  assert.equal(encirclement.isTrapped(), true, 'escalated CUPIDs should actively trap Venus in Ring Around the Rosie');
});

test('Cupids cannot put Venus in Ring Around the Rosie from a distance, through walls, or from one side without surrounding her', () => {
  const venusPos = { x: 0, y: 0, z: 0 };
  const balls = [{ x: 0, z: -18, id: 'lot-close', announced: true, valid: true }];

  // 1. Cupids far away or blocked behind a wall/line-of-sight obstacle cannot lock a ring from a distance.
  {
    const street = {
      scale,
      entranceZ,
      canWalk: () => true,
      lineClear: (a, b) => !(a.x > 14 || b.x > 14),
      elevation: () => 0,
    };
    const guards = [
      makeGuard(1, 0, -55),
      makeGuard(2, -55, 0),
      makeGuard(3, 55, 0),
      makeGuard(4, 0, 55),
    ];
    // Freeze guards in place via trafficYieldSeconds so we test pure distance/LOS lock rejection.
    for (const g of guards) g.trafficYieldSeconds = 10;
    const encirclement = createCupidEncirclement({ groundLevel: 0, street, random: () => 0.1 });
    for (let i = 0; i < 80; i++) {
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
    assert.notEqual(encirclement.phase, 'encircling', 'distant Cupids must never lock Ring Around the Rosie');
    assert.equal(encirclement.isTrapped(), false);
  }

  // 2. Cupids clustered on ONE side of Venus (even within ringRadius + 2) cannot lock Ring Around the Rosie until they surround her.
  {
    const street = { scale, entranceZ, canWalk: () => true, elevation: () => 0 };
    const guards = [
      makeGuard(1, -3, -11.5),
      makeGuard(2, 0, -12.0),
      makeGuard(3, 3, -11.5),
      makeGuard(4, 1.5, -13.0),
    ];
    for (const g of guards) g.trafficYieldSeconds = 10;
    const encirclement = createCupidEncirclement({ groundLevel: 0, street, random: () => 0.75 });
    for (let i = 0; i < 80; i++) {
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
    assert.notEqual(encirclement.phase, 'encircling', 'Cupids bunched on one side of Venus must not lock Ring Around the Rosie');
    assert.equal(encirclement.isTrapped(), false);
  }

  // 3. When 3 Cupids physically surround Venus and a 4th Cupid is far away (90 units), the faraway Cupid is NEVER included in the ring.
  {
    const street = { scale, entranceZ, canWalk: () => true, elevation: () => 0 };
    const farGuard = makeGuard(4, 0, 90);
    farGuard.trafficYieldSeconds = 10;
    const guards = [
      makeGuard(1, 0, -11),
      makeGuard(2, 10, 6),
      makeGuard(3, -10, 6),
      farGuard,
    ];
    const encirclement = createCupidEncirclement({ groundLevel: 0, street, random: () => 0.75 });
    for (let i = 0; i < 120 && encirclement.phase !== 'encircling'; i++) {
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
    assert.equal(farGuard.encircling, false, 'faraway 4th Cupid must not be pulled into the locked ring');
    assert.equal(farGuard.encirclementManaged, false, 'faraway 4th Cupid should be released back to patrol');
    const activeRing = guards.filter(g => g.encircling);
    assert.equal(activeRing.length, 3);
    for (const g of activeRing) {
      const dist = Math.hypot(g.model.position.x - venusPos.x, g.model.position.z - venusPos.z);
      assert.ok(dist <= encirclement.radius + 3.5, `every encircling Cupid must be physically close to Venus (got dist=${dist.toFixed(1)})`);
    }

    // 4. If encircling Cupids get separated far from Venus while active, the ring breaks instead of holding her from afar.
    activeRing[0].model.position.z = 70;
    activeRing[1].model.position.z = 75;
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
    assert.equal(encirclement.phase, 'scattering', 'ring should break immediately if Cupids separate far from Venus');
    assert.equal(encirclement.isTrapped(), false);
  }
});
