const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');

const load = (name, exports) => new Function(
  fs.readFileSync('public/episode-one/' + name + '.js', 'utf8').replaceAll('export ', '') +
    '\nreturn {' + exports + '}')();

const { createCupidVehicleHop } = load('cupid-vehicle-hop', 'createCupidVehicleHop');
const { createCharacterContacts, playerFootprint } = load('character-contacts', 'createCharacterContacts, playerFootprint');
const { createCupidEncirclement } = load('cupid-encirclement', 'createCupidEncirclement');

function makeBoxVehicle(id, { minX, maxX, minZ, maxZ, roofY }) {
  return { id, minX, maxX, minZ, maxZ, roofY };
}

function makeStreetWithVehicles(vehicles, staticClear = () => true) {
  return {
    scale: 6.5,
    entranceZ: -11,
    canWalkIgnoringVehicles: staticClear,
    canWalk: (pos) => staticClear(pos) && !vehicles.some(v =>
      pos.x >= v.minX && pos.x <= v.maxX && pos.z >= v.minZ && pos.z <= v.maxZ),
    vehicleAt(pos, margin = 0.3) {
      const pad = margin * 6.5;
      let best = null;
      for (const v of vehicles) {
        if (pos.x >= v.minX - pad && pos.x <= v.maxX + pad && pos.z >= v.minZ - pad && pos.z <= v.maxZ + pad) {
          if (!best || v.roofY > best.roofY) best = { vehicle: v, roofY: v.roofY };
        }
      }
      return best;
    },
    elevation: () => 0,
  };
}

test('Cupid springs onto a blocking vehicle roof, runs across it, and hops cleanly down the far side', () => {
  const car = makeBoxVehicle('danfo', { minX: -12, maxX: 12, minZ: -6, maxZ: 6, roofY: 13.5 });
  const street = makeStreetWithVehicles([car]);
  const hopper = createCupidVehicleHop({ street });
  const guard = { id: 1, vehicleHopHeight: 0 };

  let x = -22;
  let peakHeight = 0;
  const phases = new Set();

  for (let i = 0; i < 90; i++) {
    const oldPos = { x, z: 0 };
    x += 0.6;
    const nextPos = { x, z: 0 };
    const res = hopper.step(guard, oldPos, nextPos, 0.03);
    phases.add(res.phase);
    if (res.height > peakHeight) peakHeight = res.height;
    if (res.phase === 'mounting' || res.phase === 'roof') {
      assert.equal(res.allowMove, true, 'vehicle should not block Cupid while hopping across it');
    }
  }

  assert.ok(phases.has('mounting'), 'Cupid should enter mounting phase');
  assert.ok(phases.has('roof'), 'Cupid should travel across vehicle roof');
  assert.ok(phases.has('dismounting'), 'Cupid should dismount cleanly on the far side');
  assert.equal(guard.vehicleHop.phase, 'ground', 'Cupid should return to ground after clearing the vehicle');
  assert.equal(guard.vehicleHopHeight, 0, 'height returns to 0 on ground');
  assert.ok(peakHeight > car.roofY + 0.5, `mounting arc should visibly clear the roof (peak=${peakHeight})`);
});

test('Cupid adjusts height across adjacent vehicles and rebounds onto a second vehicle during dismount', () => {
  const lowCar = makeBoxVehicle('sedan', { minX: -14, maxX: 0, minZ: -6, maxZ: 6, roofY: 9.8 });
  const tallVan = makeBoxVehicle('van', { minX: 4.5, maxX: 18, minZ: -6, maxZ: 6, roofY: 15.2 });
  const street = makeStreetWithVehicles([lowCar, tallVan]);
  const hopper = createCupidVehicleHop({ street });
  const guard = { id: 2, vehicleHopHeight: 0 };

  let x = -18;
  let sawTallRoof = false;
  for (let i = 0; i < 120; i++) {
    const oldPos = { x, z: 0 };
    x += 0.45;
    const nextPos = { x, z: 0 };
    const res = hopper.step(guard, oldPos, nextPos, 0.03);
    if (res.phase === 'roof' && guard.vehicleHop.vehicle === tallVan && res.height > 14.5) {
      sawTallRoof = true;
    }
  }

  assert.ok(sawTallRoof, 'Cupid should smoothly rebound/mount onto the taller adjacent vehicle');
  assert.equal(guard.vehicleHop.phase, 'ground');
  assert.equal(guard.vehicleHopHeight, 0);
});

test('vehicle hopper respects static wall boundaries, reduced motion, and reset()', () => {
  const car = makeBoxVehicle('car', { minX: -10, maxX: 10, minZ: -6, maxZ: 6, roofY: 11 });
  const wallX = 8;
  const street = makeStreetWithVehicles([car], (p) => p.x < wallX);
  const hopper = createCupidVehicleHop({ street, reducedMotion: () => true });
  const guard = { id: 3, vehicleHopHeight: 0 };

  const mountRes = hopper.step(guard, { x: -12, z: 0 }, { x: -10, z: 0 }, 0.05);
  assert.equal(mountRes.phase, 'mounting');
  assert.equal(mountRes.allowMove, true);
  assert.ok(guard.vehicleHop.arcLift <= 0.6, 'reducedMotion keeps arc lift gentle');

  const blockedRes = hopper.step(guard, { x: 7, z: 0 }, { x: 9, z: 0 }, 0.05);
  assert.equal(blockedRes.allowMove, false, 'static wall still blocks Cupid even when elevated');

  hopper.reset(guard);
  assert.equal(guard.vehicleHop.phase, 'ground');
  assert.equal(guard.vehicleHopHeight, 0);
});

test('ground-level Venus passes without horizontal collision under an elevated roof-hopping Cupid', () => {
  const street = { scale: 6.5, entranceZ: -11, canWalk: () => true };
  const guard = {
    id: 1,
    radius: 3.4,
    bodyRadius: 3.6,
    bodyHeight: 8.8,
    bodyTopOffset: 8.8,
    groundY: 0,
    vehicleHopHeight: 12.5,
    model: { visible: true, position: { x: 0, y: 12.5, z: 0 }, rotation: { y: 0 } },
  };
  const contacts = createCharacterContacts(street, [guard], 0);
  const venus = {
    variant: 'B',
    footHeight: 0,
    footprint: playerFootprint('B', 5, 4, 11),
    visibleModel: { position: { x: 0, y: 0, z: 0 }, rotation: { y: Math.PI } },
  };
  const p = { x: 0, z: -11 };
  contacts.movePlayer(venus, p, -0.5, -11, 0, 0, () => false);
  assert.equal(p.x, 0, 'Venus on the street should not be horizontally blocked by a Cupid high on a vehicle roof');
});

test('Cupids wait inside Igùn Street and do not charge outside the gate while Venus is still outside', () => {
  const scale = 6.5;
  const entranceZ = -11;
  const street = {
    scale,
    entranceZ,
    local: (world) => ({ x: world.x / scale, z: entranceZ - world.z / scale }),
    canWalk: () => true,
    canWalkIgnoringVehicles: () => true,
    elevation: () => 0,
  };
  const guards = Array.from({ length: 5 }, (_, i) => ({
    id: i + 1,
    radius: 3.4,
    bodyRadius: 3.6,
    bodyHeight: 8.8,
    bodyTopOffset: 8.8,
    groundY: 0,
    state: 'walking',
    hasLanded: true,
    gaitCadence: 1,
    currentWalkSpeed: 2.4,
    targetPosition: { x: 30, z: -160 - i * 40 },
    previousPosition: { x: 30, z: -160 - i * 40 },
    model: { visible: true, position: { x: 30, y: 0, z: -160 - i * 40 }, rotation: { y: 0 } },
    walkAction: { timeScale: 1 },
    navAgent: { teleport() {} },
    pickNewTarget() {},
  }));
  const encirclement = createCupidEncirclement({ groundLevel: 0, street, random: () => 0.25 });
  const balls = [{ x: 25, z: -150, id: 'bronze-1', announced: true }];

  // Venus is outside the gate at localZ = -11 (worldZ = 0).
  for (let i = 0; i < 200; i++) {
    encirclement.update({
      delta: 0.05,
      active: true,
      guards,
      venusPos: { x: 0, y: 0, z: 0 },
      venusFootHeight: 0,
      venusVariant: 'B',
      venusRiding: false,
      venusHasWalked: true,
      viewerIdle: false,
      balls,
      reducedMotion: false,
    });
  }
  assert.equal(encirclement.phase, 'patrol', 'Cupids should remain inside the gate while Venus is outside');

  // Once Venus walks inside the gate (localZ = 14, worldZ = -162.5) near a golden ball, Cupids converge.
  for (let i = 0; i < 260 && encirclement.phase === 'patrol'; i++) {
    encirclement.update({
      delta: 0.05,
      active: true,
      guards,
      venusPos: { x: 25, y: 0, z: -162.5 },
      venusFootHeight: 0,
      venusVariant: 'B',
      venusRiding: false,
      venusHasWalked: true,
      viewerIdle: false,
      balls,
      reducedMotion: false,
    });
  }
  assert.notEqual(encirclement.phase, 'patrol', 'Cupids should engage once Venus enters the street near a golden ball');
});

test('igun-street and episode-one wire inside-gate spawns, inside-gate patrol, and vehicle roof-hopping', () => {
  const streetSource = fs.readFileSync('public/episode-one/igun-street.js', 'utf8');
  assert.match(streetSource, /function cupidSpawns\(count\)/);
  assert.match(streetSource, /function patrolInsideGate\(position/);
  assert.match(streetSource, /function vehicleAt\(worldPos/);
  assert.match(streetSource, /function canWalkIgnoringVehicles\(next\)/);
  assert.match(streetSource, /Boolean\(p\?\.elevated\)/);

  const episodeSource = fs.readFileSync('public/episode-one.js', 'utf8');
  assert.match(episodeSource, /createCupidVehicleHop/);
  assert.match(episodeSource, /street\.cupidSpawns\(numGuards\)/);
  assert.match(episodeSource, /street\.patrolInsideGate\(/);
  assert.match(episodeSource, /cupidVehicleHop\.step\(guard/);
});
