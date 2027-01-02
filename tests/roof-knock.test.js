import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createRoofKnock, ROOF_DEPARTURE_DELAY, roofKnockLift } from '../public/episode-one/roof-knock.js';

test('two taps produce exactly two contact frames even if pressed again during the gesture', () => {
  const bus = {}, knock = createRoofKnock();
  knock.press(bus, 100);
  assert.equal(knock.update(bus, 200, .01), null);
  knock.press(bus, 350);
  const strikes = [];
  for (let i = 0; i < 40; i++) {
    if (i === 7) knock.press(bus, 500);
    const pose = knock.update(bus, 350 + i * 20, .02);
    if (pose && pose.strike !== null) {
      strikes.push(pose.strike);
      assert.equal(roofKnockLift(pose.time), 0);
    }
  }
  assert.deepEqual(strikes, [0, 1]);
  assert.equal(knock.active, false);
});

test('a single tap is reported to the seat controls and leaving the vehicle cancels pending strikes', () => {
  const bus = {}, knock = createRoofKnock();
  knock.press(bus, 10);
  assert.deepEqual(knock.update(bus, 461, .01), { singleTap: true });
  knock.press(bus, 400);
  knock.press(bus, 500);
  assert.equal(knock.update(null, 600, .5), null);
  assert.equal(knock.active, false);
});

test('a second roof knock queues departures for parked buses and kekes', async () => {
  const { readFileSync } = await import('node:fs');
  const source = readFileSync(new URL('../public/episode-one/igun-street.js', import.meta.url), 'utf8');
  const start = source.indexOf('  const departureSignals =');
  const end = source.indexOf('  function advanceTraffic', start);
  const createSignals = new Function('traffic', 'rearParking', 'umbrellaKeke', 'collectionVehiclePath', 'freePath', 'stepPath', 'collectionCurbOffset', 'departureAroundBlockage', 'reverseDeparture',
    source.slice(start, end) + '\nreturn { signalVehicleDeparture, updateDepartureSignals };');

  for (const { type, scenery, collector } of [
    { type: 'bus', scenery: true },
    { type: 'bus', collector: true },
    { type: 'keke', scenery: true },
    { type: 'keke', collector: true },
    { type: 'keke' },
  ]) {
    const vehicle = { type, scenery, collector, heldForPickup: Boolean(collector),
      x: scenery ? 23.1 : 3.45, serviceLane: 20, z: 30, a: 0, v: 0 };
    let blocked = true;
    let plannedX;
    const signals = createSignals(scenery ? [] : [vehicle], scenery ? [vehicle] : [],
      !scenery && !collector ? vehicle : null,
      (_vehicle, x, z) => { plannedX = x; return { z, total: 2, s: 0 }; },
      () => !blocked,
      (vehicle, route) => { vehicle.z = route.z; vehicle.v = 1; return true; }, 4.35, () => null, () => null);
    const knock = createRoofKnock();
    knock.press(vehicle, 0);
    knock.press(vehicle, 100);
    assert.equal(knock.update(vehicle, 300, .20).strike, 0);
    signals.updateDepartureSignals(.25, false);
    assert.equal(vehicle.z, 30);
    assert.equal(knock.update(vehicle, 500, .20).strike, 1);
    signals.signalVehicleDeparture(vehicle);
    for (let i = 0; i < 25; i++) signals.updateDepartureSignals(.025, false);
    assert.equal(vehicle.z, 30);
    blocked = false;
    for (let i = 0; i < 25; i++) signals.updateDepartureSignals(.025, false);
    assert.ok(vehicle.z < 30);
    assert.equal(plannedX, scenery ? 23.1 : collector ? 4.35 : 3.45);
    assert.equal(vehicle.heldForPickup, false);
  }
});

test('the gameplay X handler signals a bus or keke even without an available seat', async () => {
  const { readFileSync } = await import('node:fs');
  const source = readFileSync(new URL('../public/episode-one/idia-player.js', import.meta.url), 'utf8');
  const keyStart = source.indexOf("    if (event.code === 'KeyX'");
  const seatStart = source.indexOf('  function requestSeat()');
  const updateStart = source.indexOf('    const signalVehicle = !hopped');
  const simulate = new Function('createRoofKnock', 'ROOF_DEPARTURE_DELAY', 'type', `
    const player = { ride: { type } };
    const motion = { player, sittingEdge: { handSupports: true } };
    const character = { jumpPose: { seatSelected: false, seated: true } };
    const roofKnock = createRoofKnock();
    let approachingSeat = false, seatRequested = false, time = 0, departureCount = 0;
    const performance = { now: () => time };
    const street = {
      canSignalDriver: vehicle => vehicle === player.ride,
      signalVehicleDeparture: vehicle => { if (vehicle === player.ride) departureCount++; },
    };
    const chairSeat = null, onRoofNow = true;
    ${source.slice(seatStart, source.indexOf('\n  }', seatStart) + 4)}
    function press(repeat = false) {
      const event = { code: 'KeyX', repeat, preventDefault() {} };
      ${source.slice(keyStart, source.indexOf("    if (event.code === 'Space')", keyStart))}
    }
    function update(step) {
      const hopped = false, steering = false;
      ${source.slice(updateStart, source.indexOf('    seatSearchDelay = approachingSeat', updateStart))}
    }
    press();
    time = 250;
    press(true);
    update(.025);
    if (roofKnock.active || approachingSeat) throw new Error('repeat triggered an action');
    time = 400;
    press();
    if (departureCount !== 1) throw new Error('confirmed taps must queue departure before the animation');
    for (let frame = 0; frame < 24; frame++) {
      time += 25;
      update(.025);
    }
    return { departureCount, approachingSeat };
  `);
  for (const type of ['bus', 'keke']) {
    assert.deepEqual(simulate(createRoofKnock, ROOF_DEPARTURE_DELAY, type), { departureCount: 1, approachingSeat: false });
  }
});
