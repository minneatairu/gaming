const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
// The driving code calls on the shared traffic modules, so its fixtures run the real ones.
const roadModules = Promise.all([
  import('../public/episode-one/traffic-brain.js'), import('../public/episode-one/route-planner.js'),
]).then(([brain, planner]) => ({ ...brain, ...planner }));

test('vehicle count is removed from the persistent HUD while street.vehicleCount and the expanded map directory retain live vehicles', () => {
  const markup = fs.readFileSync('app/one/EpisodeExperience.tsx', 'utf8');
  assert.doesNotMatch(markup, /id="traffic-count"|<dt>Vehicles<\/dt>/);
  const runtime = fs.readFileSync('public/episode-one.js', 'utf8');
  assert.doesNotMatch(runtime, /traffic-count|updateTrafficReadout/);
  const tacticalMap = fs.readFileSync('public/episode-one/tactical-map.js', 'utf8');
  assert.match(tacticalMap, /label:\s*'Vehicles'/);
  const source = fs.readFileSync('public/episode-one/igun-street.js', 'utf8');
  const vehicles = [{ state: 'parked' }, { route: {} }, { state: 'cruise' }];
  const vehicleCount = new Function('traffic',
    source.slice(source.indexOf('function vehicleCount()'), source.indexOf('function reset()')) +
    'return vehicleCount;')(vehicles);
  assert.equal(vehicleCount(), 3);
  vehicles.pop();
  assert.equal(vehicleCount(), 2);
});

test('normal gameplay does not schedule artificial traffic jams', () => {
  const source = fs.readFileSync('public/episode-one/igun-street.js', 'utf8');
  const runtime = fs.readFileSync('public/episode-one.js', 'utf8');
  assert.match(runtime, /const allowJams = cupidEntranceComplete && idiaPlayer\.hasWalked/);
  const simulate = new Function('roll', `
    const settings = { frequency: ${source.match(/frequency: ([\d.]+),/)[1]} };
    const Math = Object.create(globalThis.Math);
    Math.random = () => roll;
    let jams = 0;
    const jam = () => jams++;
    const rand = () => 12, nepa = false, pedestrians = [];
    const departureSignals = new Map(), updateDepartureSignals = () => {};
    ${source.slice(source.indexOf('const firstJamDelay'), source.indexOf('    jamTime = 0,'))} jamTime = 0;
    ${source.slice(source.indexOf('function advanceTraffic('), source.indexOf('  function frame(scene,'))}
    ${source.slice(source.indexOf('function update(dt) {', source.indexOf('function jam()')),source.indexOf('    if (nepa) {\n      spawnTimer'))}
    }
    advanceTraffic(60);
    advanceTraffic(13.9, null, [], true);
    const early = jams;
    advanceTraffic(.2, null, [], true);
    return [early, jams];
  `);
  assert.deepEqual(simulate(0), [0, 0]);
  assert.deepEqual(simulate(.10), [0, 0]);
});

test('street startup chooses separate ball and franc carriers with the corresponding roof heights', () => {
  const source = fs.readFileSync('public/episode-one/igun-street.js', 'utf8');
  const start = new Function('roll', `
    const Math = Object.create(globalThis.Math);
    Math.random = () => roll;
    const PI = Math.PI, rand = () => 1, laneOffset = 1.28;
    const scale = 1, groundLevel = 0, entranceZ = 0;
    const local = (point, vehicle) => [vehicle.x + point[0], point[1], vehicle.z];
    ${source.slice(source.indexOf('function makeV('), source.indexOf('const bays = ['))}
    const traffic = fleet;
    ${source.match(/const BUS_ROOF_HEIGHT = [\d.]+;/)[0]}
    ${source.match(/const BUS_FLOOR_HEIGHT = [\d.]+;/)[0]}
    ${source.match(/const KEKE_FLOOR_HEIGHT = [\d.]+;/)[0]}
    ${source.match(/const KEKE_SEAT_HEIGHT = [\d.]+;/)[0]}
    ${source.slice(source.indexOf('function collectionVehicleRoof'), source.indexOf('function advanceTraffic'))}
    const passenger = collectionBusPassengerPose();
    const goldPassenger = collectionBusPassengerPose(true);
    activeCashVehicle = fleet[0];
    const newCashPassenger = collectionBusPassengerPose();
    return { vehicles: [...fleet, ...extras], poweredFleet, outageFleet, collectors: fleet.filter(vehicle => vehicle.collector), roof: collectionVehicleRoof(), cashRoof: collectionVehicleRoof(cashVehicle), passenger, goldPassenger, newCashPassenger };
  `);
  for (const [roll, type, length, height] of [[0.49, 'bus', 4.90, 2.2], [0.5, 'keke', 2.89, 1.98]]) {
    const { vehicles, poweredFleet, outageFleet, collectors, roof, cashRoof, passenger, goldPassenger, newCashPassenger } = start(roll);
    assert.equal(poweredFleet.length, 12);
    assert.equal(outageFleet.length, 9);
    assert.ok(collectors.every(vehicle => poweredFleet.includes(vehicle)));
    assert.ok(outageFleet.every(vehicle => vehicle.extra && !poweredFleet.includes(vehicle)));
    assert.deepEqual(vehicles.map(vehicle => vehicle.plateNumber),
      Array.from({ length: 21 }, (_, index) => String(index + 1).padStart(5, '0')));
    assert.equal(Object.getOwnPropertyDescriptor(vehicles.at(-1), 'plateNumber').writable, false);
    assert.equal(collectors.length, 2);
    assert.equal(collectors[0].type, type);
    assert.equal(collectors[0].length, length);
    assert.equal(roof.y, height);
    assert.equal(collectors[1].type, type === "bus" ? "keke" : "bus");
    assert.equal(cashRoof.y, type === "bus" ? 1.98 : 2.2);
    if (type === "bus") {
      assert.equal(passenger.vehicleType, 'keke');
      assert.equal(passenger.bus, collectors[1]);
      assert.equal(passenger.y, 0.98);
      assert.equal(passenger.x, cashRoof.x);
      assert.equal(passenger.z, cashRoof.z);
      assert.equal(passenger.yaw, cashRoof.yaw);
      assert.equal(goldPassenger.z, roof.z);
      assert.equal(goldPassenger.y, 0.465);
      assert.equal(goldPassenger.vehicleType, 'bus');
      assert.notEqual(newCashPassenger.z, goldPassenger.z);
    } else {
      assert.equal(goldPassenger, null);
      assert.equal(passenger.vehicleType, 'bus');
      assert.equal(passenger.z, cashRoof.z);
      assert.equal(passenger.y, 0.465);
      assert.ok(Math.abs(passenger.x - cashRoof.x + 0.65) < 1e-9);
    }
  }
});

test('collection vehicle plans around traffic and turns without jumping position', () => {
  const source = fs.readFileSync('public/episode-one/igun-street.js', 'utf8');
  const bus = { x: 3.45, z: 10, a: Math.PI, rate: 2.2 };
  const player = { x: 5, z: 40 };
  const clamp = (n, min, max) => Math.max(min, Math.min(max, n));
  const angle = n => Math.atan2(Math.sin(n), Math.cos(n));
  const build = new Function('collectionVehicle', 'player', 'C', 'PI', 'angle', `
    ${source.slice(source.indexOf('function makePath'), source.indexOf('function startRoute'))}
    ${source.slice(source.indexOf('function collectionVehiclePath'), source.indexOf('function collectionVehicleRoof'))}
    function freePath(_, route) { return route.p.at(-1)[0] < 0; }
    function stepPath(v, route, dt, speed) {
      route.s = Math.min(route.total, route.s + speed * dt);
      Object.assign(v, sample(route, route.s), { v: speed });
      return route.s >= route.total;
    }
    const collectionCurbOffset = 4.35, traffic = [];
    const brain = { roadClear: () => true, curbRoute: () => null };
    const departureSignals = new Map();
    return followWithCollectionVehicle;
  `);
  const follow = build(bus, player, clamp, Math.PI, angle);
  follow(.025);
  assert.deepEqual([bus.x, bus.z], [3.45, 10]);
  assert.equal(bus.path.p.at(-1)[0], -4.35);
  follow(.025);
  assert.ok(Math.hypot(bus.x - 3.45, bus.z - 10) <= bus.rate * .025 + 1e-6);
  player.z = 39;
  const beforeTurn = [bus.x, bus.z];
  follow(.025);
  assert.deepEqual([bus.x, bus.z], beforeTurn);
  for (let i = 0; i < 100; i++) {
    const [x, z] = [bus.x, bus.z];
    follow(.025);
    assert.ok(Math.hypot(bus.x - x, bus.z - z) <= bus.rate * .025 + 1e-6);
  }
  assert.equal(bus.leadDirection, -1);
  assert.ok(Math.abs(angle(bus.a - Math.PI)) > .3, 'the vehicle rotates along the turn');
});

test('the full-width clinic ticker works in the first street lighting pass', () => {
  const source = fs.readFileSync('public/episode-one/igun-street.js', 'utf8');
  const clinicStart = source.indexOf('  if (clinic) {');
  const simulate = new Function('nepa', `
    const clinic = { side: -1, z: 110, d: 7.5, h: 4, veranda: { front: -8.1 } };
    const restitutionFm = null;
    const neonSigns = [], occupiedWindows = [], lamps = [], stallLights = [], traffic = [];
    const settings = { street: 1 };
    const box = () => {}, face = () => {}, mesh = () => {}, canopyBounds = () => {};
    const UV = [];
    const rgb = color => color;
    const makeNeonFace = () => ({});
    const TICKER_GRID_ROWS = 13;
    ${source.slice(clinicStart, source.indexOf('  // Entrance activity:', clinicStart))}
    ${source.slice(source.indexOf('  function lights()'), source.indexOf('  function render('))}
    return { lights: lights(), width: neonSigns[0].faces[0].width };
  `);
  const { lights: [light], width } = simulate(false);
  assert.equal(width, 7.5);
  assert.deepEqual(light.d, [1, 0]);
  assert.equal(light.c, '#FF78BC');
  assert.ok(light.p.every(Number.isFinite));
  assert.deepEqual(simulate(true).lights, []);
});

test('cash stacks six complete roof grids before handing overflow and follow duty to another vehicle', () => {
  const streetSource = fs.readFileSync('public/episode-one/igun-street.js', 'utf8');
  const sceneSource = fs.readFileSync('public/episode-one.js', 'utf8');
  const simulate = new Function('type', `
    const player = { x: 0, z: 10 };
    const umbrellaKeke = { x: 0, z: 10, state: 'cruise' };
    const original = { type, x: 2, z: 10, a: Math.PI, collector: true, heldForPickup: true };
    const ballCarrier = { collector: true };
    const nearby = { x: 1, z: 12, a: Math.PI, state: 'cruise' };
    const farther = { x: 1, z: 20, a: Math.PI, state: 'cruise' };
    const poweredFleet = [original, umbrellaKeke, ballCarrier, nearby, farther];
    let activeCashVehicle = original, cashFollowDirection;
    const baseYaw = vehicle => vehicle.dir === 1 ? Math.PI : 0;
    ${streetSource.slice(streetSource.indexOf('  function sendCashVehicleToClinic()'), streetSource.indexOf('  function collectionVehicleRoof('))}
    const street = { scale: 1, cashCarrier: () => activeCashVehicle, handOffCashVehicle, sendCashVehicleToClinic };
    const francCargo = new Map();
    const scene = { add() {} };
    class Group {
      children = [];
      add(child) { this.children.push(child); }
    }
    class Mesh {
      position = {};
      scale = {};
      rotation = {};
      add() {}
    }
    const THREE = { Group, Mesh };
    const cashBundleScale = 0.85;
    const bundleWidth = 1, bundleHeight = 1, bundleDepth = 1;
    const bundleGeometry = null, bundleMaterials = null, bandGeometry = null, bandMaterial = null;
    ${sceneSource.slice(sceneSource.indexOf('        const cashRoofLayers'), sceneSource.indexOf('        function francBundleCount'))}
    const layerSize = type === 'bus' ? 18 : 10;
    pendingBundles = layerSize + 1;
    ${sceneSource.slice(sceneSource.indexOf('        function loadWaitingCash()'), sceneSource.indexOf('        function addBallToCollectionVehicle()'))}
    loadWaitingCash();
    const firstLoad = francCargo.get(original).children;
    const roofRows = firstLoad.slice(0, layerSize).map(note => note.position.z);
    const stacks = activeCashVehicle === original &&
      firstLoad[layerSize].position.y > firstLoad[0].position.y &&
      Math.abs(firstLoad[layerSize].position.z - firstLoad[0].position.z) < 0.05 &&
      firstLoad[0].position.x < 0 && firstLoad[1].position.x > 0 &&
      Math.max(...roofRows) - Math.min(...roofRows) > 2;
    const [left, right, nextRow] = firstLoad;
    const upper = firstLoad[layerSize];
    const flush = right.position.x - left.position.x <= left.scale.x &&
      Math.abs(nextRow.position.z - left.position.z) <= left.scale.z &&
      Math.abs(upper.position.y - left.position.y - (upper.scale.y + left.scale.y) / 2) < 1e-9;
    pendingBundles = layerSize * 5 - 2;
    loadWaitingCash();
    const waitsForSixthRow = activeCashVehicle === original && firstLoad.length === layerSize * 6 - 1;
    pendingBundles = 2;
    loadWaitingCash();
    const handedOff = activeCashVehicle === nearby && original.cashDelivery &&
      !original.collector && !original.heldForPickup && nearby.collector;
    return { stacks, flush, waitsForSixthRow, handedOff, loads: [...francCargo.values()].map(cargo => cargo.children.length), pendingBundles };
  `);
  for (const [type, capacity] of [['bus', 108], ['keke', 60]]) {
    assert.deepEqual(simulate(type), { stacks: true, flush: true, waitsForSixthRow: true, handedOff: true, loads: [capacity, 1], pendingBundles: 0 });
  }
});

test('clinic shortcut finds a clear spot in front of the facade and faces the clinic', () => {
  const source = fs.readFileSync('public/episode-one/igun-street.js', 'utf8');
  const spawn = new Function('clinic', 'blocked', 'occluded', `
    const PI = Math.PI, entranceZ = 0, player = {};
    const pedestrians = [player, { x: -4.25, z: 110 }];
    const clinicSignPoint = [-7.3, 3.5, 110], cameraObstacles = [], traffic = [];
    const humpHeight = () => 0;
    const motion = { cameraCast: () => occluded ? 0.5 : 1 };
    const navigation = { clear: () => !blocked };
    const vehicleGap = () => Infinity;
    ${source.slice(source.indexOf('  function spawn(location)'), source.indexOf('  function elevation(position)'))}
    return spawn('clinic');
  `);
  const clinic = { x: -10.6, z: 110, w: 5, d: 6, side: -1 };
  const destination = spawn(clinic, false);
  assert.ok(destination.x >= -4.65 && destination.x <= -1.5);
  assert.ok(Math.abs(destination.z - clinic.z) <= clinic.d / 2);
  assert.ok(Math.hypot(destination.x + 4.25, destination.z - 110) >= 1.2);
  assert.equal(destination.heading, Math.atan2(-7.3 - destination.x, clinic.z - destination.z));
  assert.equal(spawn(clinic, true), null);
  assert.equal(spawn(clinic, false, true), null);
  assert.equal(spawn(null, false), null);
});

test('an expired jam sends the blocker back to cruise with time to clear the lane', () => {
  const source = fs.readFileSync('public/episode-one/igun-street.js', 'utf8');
  const clear = new Function('state', `
    const clock = 100, rand = () => 20;
    const bus = { state, nextPark: 50, wait: 7 };
    let blocker = bus, nextJam = 0;
    ${source.slice(source.indexOf('  function clearJam()'), source.indexOf('  function jam()'))}
    clearJam();
    return { bus, blocker, nextJam };
  `);
  for (const state of ['approach', 'blocked']) {
    assert.deepEqual(clear(state), {
      bus: { state: 'cruise', nextPark: 110, wait: 0 },
      blocker: null,
      nextJam: 120,
    });
  }
});

test('a stalled overtake backs out without moving into occupied space', () => {
  const source = fs.readFileSync('public/episode-one/igun-street.js', 'utf8');
  const simulate = new Function(`
    const clock = 10;
    const sample = (_, distance) => ({ x: 1.28 + distance, z: 20 + distance, a: Math.PI });
    const pedAhead = () => Infinity;
    const stepPath = () => false;
    let rearBlocked = true;
    const occupied = () => rearBlocked;
    const vehicle = { path: { s: 2 }, state: 'pass', travel: 2, x: 3.28, z: 22 };
    ${source.slice(source.indexOf('  function stepOvertake('), source.indexOf('  function jam()'))}
    for (let i = 0; i < 31; i++) stepOvertake(vehicle, 0.1);
    const held = vehicle.x === 3.28 && vehicle.path.reversing;
    rearBlocked = false;
    for (let i = 0; i < 20 && vehicle.path; i++) stepOvertake(vehicle, 0.1);
    return { held, x: vehicle.x, z: vehicle.z, state: vehicle.state, path: vehicle.path, nextPass: vehicle.nextPass };
  `);
  assert.deepEqual(simulate(), { held: true, x: 1.28, z: 20, state: 'cruise', path: null, nextPass: 12 });
});

test('full cash carriers claim the clinic frontage before parking farther along the curb', () => {
  const source = fs.readFileSync('public/episode-one/igun-street.js', 'utf8');
  const simulate = new Function(`
    const clinic = { side: -1, z: 115 };
    const vehicle = { z: 100, dir: 1 };
    const next = { z: 94, dir: 1 };
    const traffic = [vehicle, next], poweredFleet = traffic;
    const far = 128, clock = 0;
    const baseYaw = () => Math.PI;
    const parkPath = (_, x, z) => ({ x, z });
    const freePath = () => true;
    ${source.slice(source.indexOf('  function tryClinicPark('), source.indexOf('  function leave('))}
    return [tryClinicPark(vehicle), vehicle.state, vehicle.path, tryClinicPark(next), next.path];
  `);
  assert.deepEqual(simulate(), [true, 'clinic-parking', { x: -4.55, z: 108.5 }, true, { x: -4.55, z: 103.2 }]);
});

test('the money shortcut uses loaded clinic vehicles when the current collector is empty', () => {
  const source = fs.readFileSync('public/episode-one/igun-street.js', 'utf8');
  const simulate = new Function(`
    const player = {}, pedestrians = [];
    const activeCashVehicle = { x: 3, z: 20, width: 2, length: 4, v: 2 };
    const parked = { x: 4, z: 110, width: 2, length: 4, state: 'clinic-parked' };
    const navigation = { clear: (x, z) => z >= 100 && x < 2 };
    const vehicleGap = () => 1;
    const local = ([x, y, z], vehicle) => [vehicle.x + x, y, vehicle.z + z];
    ${source.slice(source.indexOf('  function spotInFrontOfVehicle('), source.indexOf('  function sendCashVehicleToClinic('))}
    return { destination: toggleCashVehicleStop([parked]), activeCashVehicle, parked };
  `);
  const result = simulate();
  assert.equal(result.destination.z, 108);
  assert.ok(result.destination.x < 2);
  assert.equal(result.activeCashVehicle.v, 2);
  assert.equal(result.parked.state, 'clinic-parked');
});

test('rear parking fits both vehicle types on each side without blocking the traffic loop', () => {
  const source = fs.readFileSync('public/episode-one/rear-parking.js', 'utf8');
  const place = new Function(source.replace('export function', 'return function'))();
  const houses = [-1, 1].flatMap(side => Array.from({ length: 13 }, (_, i) => ({
    side, x: side * (10.2 + (i % 3) * .2), w: 4.4, d: 7, z: 6 + 8.8 * i,
  })));
  const obstacles = houses.map(({ x, z, w, d }) => [x - w / 2, z - d / 2, x + w / 2, z + d / 2]);
  obstacles.push([-24.25, 30, -23.75, 30.5], [23.75, 59, 24.25, 59.5]);
  const vehicles = place(houses, obstacles);
  assert.deepEqual(place(houses, obstacles), vehicles);
  const overlaps = ([a, b, c, d], [e, f, g, h]) => a < g && b < h && c > e && d > f;
  for (const side of [-1, 1]) {
    const parked = vehicles.filter(v => Math.sign(v.x) === side);
    assert.ok(parked.length >= 7);
    assert.deepEqual(new Set(parked.map(v => v.type)), new Set(['bus', 'keke']));
    const lane = side < 0 ? -17.4 : 20;
    for (const vehicle of parked) {
      assert.ok(!overlaps(vehicle.bounds, [lane - 1.8, -3.1, lane + 1.8, 140]));
      assert.ok(!obstacles.some(box => overlaps(box, vehicle.bounds)));
      assert.ok(!parked.some(other => other !== vehicle && overlaps(other.bounds, vehicle.bounds)));
    }
  }
});

test('gate turnarounds take the return lane locally and clear entrance obstacles', () => {
  const source = fs.readFileSync('public/episode-one/igun-street.js', 'utf8');
  const laneOffset = Number(source.match(/const laneOffset = ([\d.]+);/)[1]);
  const simulate = new Function(`
    const near = -0.9, far = 128, laneOffset = ${laneOffset};
    const C = (n, min, max) => Math.max(min, Math.min(max, n));
    ${source.slice(source.indexOf('  function makePath('), source.indexOf('  function parkPath('))}
    function satOverlap(v, x, z, a, o, margin = 0.16) {
      const axes = angle => [[Math.cos(angle), -Math.sin(angle)], [Math.sin(angle), Math.cos(angle)]];
      const A = axes(a), B = axes(o.a), dot = (p, q) => p[0] * q[0] + p[1] * q[1];
      const dx = o.x - x, dz = o.z - z;
      for (const n of [...A, ...B]) {
        const ar = Math.abs(dot(n, A[0])) * v.width / 2 + Math.abs(dot(n, A[1])) * v.length / 2;
        const br = Math.abs(dot(n, B[0])) * o.width / 2 + Math.abs(dot(n, B[1])) * o.length / 2;
        if (Math.abs(dx * n[0] + dz * n[1]) >= ar + br + margin) return false;
      }
      return true;
    }
    const obstacles = [
      { name: 'umbrellaKeke', x: -9.10, z: -2.45, a: 0.15, width: 1.38, length: 2.45 },
      { name: 'collectionBus', x: 4.35, z: 9.5, a: Math.PI, width: 1.86, length: 4.15 },
      { name: 'cashBus', x: -4.35, z: 14.5, a: Math.PI, width: 1.86, length: 4.15 },
      { name: 'venus', x: 0, z: -11, a: 0, width: 0.9, length: 0.9 },
    ];
    const results = {};
    for (const dir of [-1, 1]) {
      const lane = dir * ${laneOffset};
      const bus = { dir, lane, x: lane, z: dir < 0 ? near : far, width: 2.19, length: 4.90 };
      startRoute(bus);
      const hits = new Set();
      let longestDeparture = 0;
      for (let s = 0; s <= bus.route.total; s += 0.2) {
        const q = sample(bus.route, s);
        longestDeparture = Math.max(longestDeparture, Math.abs(q.z - bus.z));
        if (Math.abs(q.z) < .68 + 2.6 && Math.abs(q.x) + 2.6 > 5.25) hits.add('arch');
        for (const o of obstacles) if (satOverlap(bus, q.x, q.z, q.a, o, 0.16)) hits.add(o.name);
      }
      results[dir] = { hits: [...hits], longestDeparture, exit: sample(bus.route, bus.route.total) };
    }
    return results;
  `);
  const results = simulate();
  assert.deepEqual(results[-1].hits, []);
  assert.deepEqual(results[1].hits, []);
  assert.ok(results[-1].longestDeparture <= 8 && results[1].longestDeparture <= 10.01);
  assert.ok(Math.abs(results[-1].exit.z + .9) < 1e-9);
  assert.equal(results[1].exit.z, 128);
  assert.equal(results[-1].exit.x, laneOffset);
  assert.equal(results[1].exit.x, -laneOffset);
});


test('roof knock departure can back out and take a side lane when the nose is boxed in', () => {
  const source = fs.readFileSync('public/episode-one/igun-street.js', 'utf8');
  const plan = new Function('rearClear', `
    const PI = Math.PI, laneOffset = 1.38, collectionCurbOffset = 4.35;
    const C = (value, min, max) => Math.max(min, Math.min(max, value));
    ${source.slice(source.indexOf('  function makePath('), source.indexOf('  function startRoute('))}
    ${source.slice(source.indexOf('  function collectionVehiclePath('), source.indexOf('  function followWithCollectionVehicle('))}
    const bus = { x: 4.35, z: 22, a: PI, width: 2.19 };
    function freePath(_, route) {
      if (route.reverseGear) return rearClear;
      // The bus needs more room to turn away from the obstacle at its nose.
      return route.p[0][1] <= 20 && route.p.some(([x]) => x < 2);
    }
    const direct = departureAroundBlockage(bus, 1, bus.x, 6.35);
    const maneuver = reverseDeparture(bus, 1, bus.x, 6.35);
    return { direct, maneuver, reversePose: maneuver && sample(maneuver.reverse, maneuver.reverse.total) };
  `);
  const result = plan(true);
  assert.equal(result.direct, null);
  assert.ok(result.reversePose.z < 22);
  assert.ok(Math.cos(result.reversePose.a) < -.999, 'the bus keeps facing forward while backing up');
  assert.deepEqual(result.maneuver.exit.p[0], [result.reversePose.x, result.reversePose.z]);
  assert.equal(result.maneuver.exit.p.at(-1)[0], 4.35, 'the bus returns to the curb');
  assert.equal(plan(false).maneuver, null);
});

test('a roof knock moves a boxed-in collector using the real route and collision steps', async () => {
  const { createRoofKnock, ROOF_DEPARTURE_DELAY } = await import('../public/episode-one/roof-knock.js');
  const source = fs.readFileSync('public/episode-one/igun-street.js', 'utf8');
  const road = await roadModules;
  const fixture = new Function('road', `
    const { backingAt, SCRAPE } = road;
    const PI = Math.PI, laneOffset = 1.38, collectionCurbOffset = 4.35;
    const C = (value, min, max) => Math.max(min, Math.min(max, value));
    const angle = value => Math.atan2(Math.sin(value), Math.cos(value));
    const umbrellaKeke = null, rearParking = [], cinematicCorridor = null;
    const settings = { speed: 1 }, houses = [], restitutionFm = null, entrancePoles = [];
    const humpSpeed = (_, target) => target;
    const clearPed = () => {}, yieldToPed = () => {}, honk = () => {};
    const pedOverlap = (_, x) => Math.abs(x - 4.35) > .15;
    const pedStop = (_, gap) => gap;
    const archBaseOverlap = () => false;
    ${source.slice(source.indexOf('  function ext('), source.indexOf('  const pedestrians'))}
    ${source.slice(source.indexOf('  function occupied('), source.indexOf('  function startRoute('))}
    ${source.slice(source.indexOf('  function freePath('), source.indexOf('  function tryPark('))}
    ${source.slice(source.indexOf('  function stepPath('), source.indexOf('  function clearJam('))}
    ${source.slice(source.indexOf('  function collectionVehiclePath('), source.indexOf('  function followWithCollectionVehicle('))}
    ${source.slice(source.indexOf('  const departureSignals ='), source.indexOf('  function advanceTraffic('))}
    const bus = { type: 'bus', collector: true, heldForPickup: true,
      x: 4.35, z: 20, a: PI, v: 0, width: 2.19, length: 4.9, travel: 0 };
    const traffic = [bus, { ...bus, z: 27 }, { ...bus, z: 14.5 }];
    return { bus, signalVehicleDeparture, updateDepartureSignals };
  `);
  const { bus, signalVehicleDeparture, updateDepartureSignals } = fixture(road);
  const knock = createRoofKnock();
  knock.press(bus, 0);
  if (knock.press(bus, 120)) signalVehicleDeparture(bus, ROOF_DEPARTURE_DELAY);
  for (let frame = 0; frame < 20; frame++) updateDepartureSignals(.025, false);
  assert.equal(bus.z, 20, 'wait for the animation before driving');
  for (let frame = 0; frame < 140; frame++) updateDepartureSignals(.025, false);
  assert.ok(bus.z > 21 && bus.z < 22, 'the real traffic integrator moves forward into the free space');
  assert.equal(bus.heldForPickup, false);
});

test('a far-end queue turns one vehicle at a time and feeds vehicles back into the street', async () => {
  const road = await roadModules;
  const source = fs.readFileSync('public/episode-one/igun-street.js', 'utf8');
  const simulate = new Function('road', 'nearEntrance', `
    const { createTrafficBrain, backingAt, SCRAPE } = road;
    const PI = Math.PI, laneOffset = 1.38, near = -.9, far = 128;
    let clock = 0, turns = 0;
    const C = (n, lo, hi) => Math.max(lo, Math.min(hi, n));
    const angle = value => Math.atan2(Math.sin(value), Math.cos(value));
    const baseYaw = v => v.dir > 0 ? PI : 0;
    const settings = { frequency: 0, speed: 1 }, rand = (a, b) => (a + b) / 2;
    const blocker = null, nepa = false, cinematicCorridor = null, umbrellaKeke = null;
    const houses = [], entrancePoles = [], restitutionFm = null, rearParking = [];
    const departureSignals = new Map(), player = {};
    const archBaseOverlap = (x, z, w, l) => Math.abs(z) < .68 + l && Math.abs(x) + w > 5.25;
    const humpSpeed = (_, speed) => speed;
    const pedestrian = { x: 1.38, z: 18.5 };
    const pedOverlap = (vehicle, x, z, a, margin = .13) => {
      if (!nearEntrance) return false;
      const { w, l } = ext(vehicle, a);
      return Math.abs(x - pedestrian.x) < w + .6 + margin && Math.abs(z - pedestrian.z) < l + .6 + margin;
    };
    const pedAhead = () => nearEntrance ? 6 : Infinity;
    const pedStop = () => 0, yieldToPed = () => {}, dodgePed = () => false;
    const clearPed = () => {}, honk = () => {}, tryPark = () => false;
    ${source.slice(source.indexOf('  function ext('), source.indexOf('  const pedestrians'))}
    ${source.slice(source.indexOf('  function safePedPath('), source.indexOf('  function dodgePed('))}
    ${source.slice(source.indexOf('  function occupied('), source.indexOf('  function parkPath('))}
    ${source.slice(source.indexOf('  function freePath('), source.indexOf('  function tryPark('))}
    ${source.slice(source.indexOf('  function stepPath('), source.indexOf('  function clearJam('))}
    ${source.slice(source.indexOf('  function stepOvertake('), source.indexOf('  function jam('))}
    ${source.slice(source.indexOf('  function update(dt) {', source.indexOf('  function jam()')),
      source.indexOf('  function lights()'))}
    ${source.slice(source.indexOf('  function steerToLane('), source.indexOf('  function jam() {'))}
    const brain = createTrafficBrain({ sample, baseYaw });
    const fleet = (nearEntrance ? [8, 16.4] : [127, 120, 113]).map((z, index) => ({
      type: 'bus', width: 2.19, length: 4.9, x: laneOffset, lane: laneOffset,
      dir: 1, a: PI, z, v: 2.2, rate: 3.5, index, travel: 0, nextPark: 100, state: 'cruise',
    }));
    if (nearEntrance) Object.assign(fleet[1], { v: 0, collector: true });
    let traffic = fleet.slice(), simultaneousTurns = 0;
    let passedOnSide = false;
    for (let i = 0; i < (nearEntrance ? 500 : 1800); i++) {
      update(.025);
      passedOnSide ||= fleet[0].state === 'pass' && fleet[0].z > fleet[1].z;
      simultaneousTurns = Math.max(simultaneousTurns, traffic.filter(v => v.route?.turnaroundGate === far).length);
    }
    return { simultaneousTurns, fleet, active: traffic.length, passedOnSide };
  `);
  const result = simulate(road);
  assert.equal(result.simultaneousTurns, 1);
  assert.equal(result.active, 3);
  assert.ok(result.fleet.every(vehicle => vehicle.dir === -1 && vehicle.z < 115));
  assert.ok(simulate(road, true).passedOnSide, 'a pedestrian forecast does not block a safe pass near the entrance');
});
