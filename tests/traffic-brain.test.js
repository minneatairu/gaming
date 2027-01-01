const test = require('node:test');
const assert = require('node:assert/strict');
const { buildStreet } = require('./street-harness.js');

const baseYaw = v => v.dir > 0 ? Math.PI : 0;
const sample = (path, s) => {
  let i = 1;
  while (i < path.lengths.length - 1 && path.lengths[i] < s) i++;
  const [x, z, a] = path.p[i];
  return { x, z, a };
};
const bus = (x, z, dir, more = {}) => ({ type: 'bus', x, z, dir, lane: dir * 1.6, a: dir > 0 ? Math.PI : 0, v: 0, index: 0,
  width: 2.19, length: 4.9, state: 'cruise', stalled: 0, ...more });
const okada = (x, z, a = Math.PI) => ({ type: 'extraction-bike', extractionBike: true, x, z, a, v: 0, width: .82, length: 2.15 });
const load = async () => (await import('../public/episode-one/traffic-brain.js')).createTrafficBrain({ sample, baseYaw });
const onRoad = x => Math.abs(x) < 5.4;

test('an okada rides between two stopped lanes that no bus could pass', async () => {
  const brain = await load(), bike = okada(0, 10);
  // Nose to tail both ways, with the roadsides taken too.
  const jam = [14, 19.5, 25].flatMap(z => [bus(1.6, z, 1), bus(-1.6, z, -1), bus(4.4, z, 1), bus(-4.4, z, -1)]);
  const route = brain.okadaRoute(bike, { x: 0, z: 34 }, [bike, ...jam], onRoad);
  assert.ok(route, 'finds a way through');
  assert.ok(route.p.every(([x]) => Math.abs(x) < .6), 'straight up the middle');
  assert.ok(route.p.at(-1)[1] > 19);
  const hits = brain.outlook(bike, jam, { horizon: 0 });
  assert.ok(route.p.every(([x, z, a]) => !hits(x, z, a, 0, 0)), 'without touching anyone');
});

test('an okada turns round within the road and backs out of a dead end', async () => {
  const brain = await load();
  const bike = okada(3, 20);
  const back = brain.okadaRoute(bike, { x: 0, z: 10 }, [bike], onRoad);
  assert.ok(back.total < 16, 'a tight turn, not a trip to the end of the street');
  const nose = okada(4.4, 20), wall = [bus(4.4, 23.7, 1)];
  const out = brain.okadaRoute(nose, { x: 4.4, z: 34 }, [nose, ...wall], x => onRoad(x));
  assert.equal(out.p[0][3], -1, 'starts in reverse');
});

test('drivers overtake what is parked in the road, never a queue that will move on', async () => {
  const brain = await load();
  const head = bus(1.6, 40, 1, { stalled: 9, queueing: true }), behind = bus(1.6, 34, 1, { stalled: 9 });
  const all = [head, behind];
  assert.equal(brain.isObstruction(head, all), false, 'waiting for its turn to turn round');
  assert.equal(brain.isObstruction(behind, all), false, 'queueing');
  assert.equal(brain.isObstruction(bus(1.6, 20, 1, { collector: true }), all), true);
});

test('of two drivers stuck nose to nose exactly one gives way, and its route clears the other', async () => {
  const brain = await load();
  const mine = bus(1.6, 20, 1, { stalled: 4, index: 1 }), astray = bus(1.2, 25.1, -1, { stalled: 4, index: 2 });
  const all = [mine, astray];
  assert.deepEqual(all.map(v => brain.shouldGiveWay(v, all, 10)), [false, true], 'the one out of its lane');
  const route = brain.recoveryRoute(astray, all, x => Math.abs(x) < 5);
  const hits = brain.outlook(astray, [mine], { horizon: 0 });
  assert.ok(route && route.p.every(([x, z, a]) => !hits(x, z, a, 0, 0)));
});

test('the whole street keeps moving and the okada always gets through', async () => {
  const street = await buildStreet(7);
  const world = (x, z) => ({ x: x * street.scale, y: 0, z: (street.entranceZ - z) * street.scale });
  const stuck = new Map();
  let longest = 0, arrivals = 0, bikeTime = 0, slowest = 0;
  // Venus stands in a lane, then in the other, which is what used to lock the street up for good.
  for (let t = 0; t < 150; t += 1 / 30) {
    const venus = t < 75 ? world(1.6, 50) : world(-1.6, 70);
    if (!street.extractionMotorcyclePose()) { bikeTime = 0; if (t > 8) street.dispatchExtractionMotorcycle(venus); }
    street.setExtractionMotorcycleTarget(venus);
    street.advanceTraffic(1 / 30, venus, [], true);
    const bike = street.extractionMotorcyclePose();
    if (bike) {
      bikeTime += 1 / 30;
      slowest = Math.max(slowest, bikeTime);
      if (Math.hypot(bike.x - venus.x, bike.z - venus.z) < 3 * street.scale) { arrivals++; street.cancelExtractionMotorcycle(); }
    }
    for (const v of street.vehicles) {
      if (v.extractionBike || v.collector || v.state === 'parked') continue;
      const time = v.v < .15 ? (stuck.get(v) ?? 0) + 1 / 30 : 0;
      stuck.set(v, time);
      longest = Math.max(longest, time);
    }
  }
  assert.ok(longest < 60, `a vehicle stood still for ${longest.toFixed(0)}s`);
  assert.ok(arrivals >= 8, `the okada arrived ${arrivals} times`);
  assert.ok(slowest < 25, `an okada took ${slowest.toFixed(0)}s`);
});

test('nobody standing at the gate, where the episode starts, can hold the street up', async () => {
  for (const [x, z] of [[3.7, -4.7], [0, -3]]) {
    const street = await buildStreet(7);
    const venus = { x: x * street.scale, y: 0, z: (street.entranceZ - z) * street.scale };
    const stuck = new Map(), departed = [];
    let longest = 0, waited = 0;
    for (let t = 0; t < 90; t += 1 / 30) {
      // Okadas come and go meanwhile, and have to find their own way out as well.
      if (!street.extractionMotorcyclePose() && (waited += 1 / 30) > 10) { street.dispatchExtractionMotorcycle(venus); waited = 0; }
      street.setExtractionMotorcycleTarget(venus);
      street.advanceTraffic(1 / 30, venus, [], true);
      if (street.extractionMotorcyclePose()?.vehicle.holding) departed.push({ bike: street.departExtractionMotorcycle(), t });
      for (const v of street.vehicles) {
        if (v.extractionBike || v.collector || v.state === 'parked') continue;
        const time = v.v < .15 ? (stuck.get(v) ?? 0) + 1 / 30 : 0;
        stuck.set(v, time);
        longest = Math.max(longest, time);
      }
    }
    assert.ok(longest < 30, `with Venus at ${x}, ${z} a vehicle stood still for ${longest.toFixed(0)}s`);
    assert.ok(departed.length >= 3, `only ${departed.length} okadas came`);
    for (const { bike, t } of departed) if (t < 50) assert.ok(bike.z < -13 || bike.z > 133, `an okada never left, at ${bike.z.toFixed(0)}`);
  }
});
