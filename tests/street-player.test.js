const test = require('node:test');
const assert = require('node:assert/strict');
const source = require('node:fs').readFileSync('public/episode-one/street-player.js', 'utf8');
const createStreetPlayer = new Function(source.replace('export function', 'return function'))();

function fixture(traffic = [], options = {}) {
  const motion = createStreetPlayer({
    player: {},
    vehicles: () => traffic,
    cargoIndex: (v) => (v.cargo ? 0 : -1),
    humpHeight: () => 0,
    humpVehicleHeight: () => 0,
    pedRadius: () => 0.6,
    pedClearance(v, x, z, a, px, pz) {
      const c = Math.cos(a),
        s = Math.sin(a);
      const u = Math.abs((px - x) * c - (pz - z) * s) - v.width / 2;
      const w = Math.abs((px - x) * s + (pz - z) * c) - v.length / 2;
      return Math.hypot(Math.max(0, u), Math.max(0, w)) + Math.min(0, Math.max(u, w)) - 0.6;
    },
    clear: () => true,
    roofBoxes: [],
    cameraObstacles: [],
    ...options,
  });
  motion.reset(0, 0);
  return motion;
}
function advance(m, frames, keys = [], jump = false) {
  const held = new Set(keys);
  let result;
  for (let i = 0; i < frames; i++) result = m.step(0.025, held, jump && i === 0, 1.7);
  return result;
}
function close(x, expected) {
  assert.ok(Math.abs(x - expected) < 1e-6, x + ' differs from ' + expected);
}

test('diagonals are normalized, sprint increases speed, walls allow sliding', () => {
  const m = fixture();
  const cover = (motion, keys) => {
    advance(motion, 40, keys); // Up to speed first.
    const { x, z } = motion.player;
    advance(motion, 40, keys);
    return Math.hypot(motion.player.x - x, motion.player.z - z);
  };
  close(cover(m, ['forward', 'right']), 2.4);
  const wall = fixture([], { clear: (x) => x <= 0 });
  close(cover(wall, ['forward', 'shift', 'right']), 5.2 / Math.sqrt(2));
  assert.ok(wall.player.x <= 0 && wall.player.x > -.1);
});

test('orbit is independent, shoulder steering turns the actor and backing up is slower', () => {
  const m = fixture();
  m.drag(-200, 0);
  close(m.camera(0.025).yaw, 1.8);
  close(m.player.a, 0);
  m.recenter();
  close(m.camera(0.025).yaw, 0);
  m.zoom(-300);
  const zoom = m.camera(0.025).distance;
  m.setPerspective('shoulder');
  close(m.camera(0.025).distance, 3.8);
  advance(m, 40, ['backward']);
  const backed = m.player.z;
  advance(m, 40, ['backward']);
  close(m.player.z - backed, -2.4 * 0.65);
  assert.ok(m.player.reverse);
  advance(m, 40, ['right']);
  close(m.player.a, 2.15);
  m.setPerspective('third');
  close(m.camera(0.025).distance, zoom);
});

test('camera retracts at a wall and gradually restores zoom', () => {
  const cameraObstacles = [[-20, 0, -5, 20, 20, -4]];
  const m = fixture([], { cameraObstacles });
  const first = m.camera(0.025);
  assert.ok(first.z > -4 && first.distance < 4);
  cameraObstacles.pop();
  const next = m.camera(0.025);
  assert.ok(next.distance > first.distance && next.distance < 7.8);
});

test('gravity returns the player to street level and disallows midair jumps', () => {
  const m = fixture();
  advance(m, 16, [], true);
  assert.ok(m.footHeight() > 1.7);
  advance(m, 16, [], true);
  assert.ok(m.player.vy < 0);
  let landed = false;
  for (let i = 0; i < 12; i++) landed ||= advance(m, 2).landed;
  assert.ok(landed);
  close(m.footHeight(), 0);
});

const bus = { type: 'bus', width: 1.86, length: 4.15, x: 0, z: 0, a: 0 };
for (const jump of [true, false]) {
  test('ride a turning bus without earning walking distance and ' + (jump ? 'jump' : 'walk') + ' off', () => {
    const v = { ...bus };
    const m = fixture([v]);
    m.reset(0, -3.4);
    advance(m, 56, ['forward'], true);
    advance(m, 10);
    assert.equal(m.player.ride, v);
    close(m.footHeight(), 2.2);
    const offset = m.player.z;
    Object.assign(v, { x: 2, z: 5, a: Math.PI / 2 });
    close(advance(m, 1).distance, 0);
    close(m.player.a, v.a);
    close(m.player.x, 2 + offset);
    close(m.player.z, 5);
    advance(m, 70, ['forward'], jump);
    assert.equal(m.player.ride, null);
    close(m.footHeight(), 0);
    assert.ok(m.player.z > 6.5);
  });
}
test('missed landings leave the actor clear of the vehicle', () => {
  const m = fixture([bus]);
  m.reset(0.85, -3.4);
  advance(m, 80, ['forward'], true);
  assert.equal(m.player.ride, null);
  close(m.footHeight(), 0);
  assert.ok(Math.abs(m.player.x) >= 1.53 || Math.abs(m.player.z) >= 2.675);
});

test('both biped and quadruped Venus can jump onto and ride all vehicle types including cargo buses', () => {
  const vehicles = [
    { name: 'bus', v: { ...bus }, startZ: -3.4, top: 2.2 },
    { name: 'cargo bus', v: { ...bus, cargo: true }, startZ: -3.4, top: 3.12 },
    { name: 'keke', v: { type: 'keke', width: 1.38, length: 2.34, x: 0, z: 0, a: 0 }, startZ: -2.6, top: 1.98 },
    { name: 'rear-parked bus', v: { ...bus, scenery: true }, startZ: -3.4, top: 2.2 },
    { name: 'van', v: { type: 'van', width: 1.9, length: 4.2, x: 0, z: 0, a: 0 }, startZ: -3.4, top: 2.1 },
    { name: 'tall truck', v: { type: 'truck', width: 2.2, length: 5.0, roofHeight: 3.4, x: 0, z: 0, a: 0 }, startZ: -3.8, top: 3.4 },
  ];
  for (const quadruped of [false, true]) {
    for (const { name, v, startZ, top } of vehicles) {
      const target = { ...v };
      const m = fixture([target]);
      m.reset(0, startZ);
      let boarded = false;
      for (let i = 0; i < 80; i++) {
        m.step(0.025, new Set(['forward']), i === 0, quadruped ? 2.2 : 1.7, undefined, quadruped);
        if (m.player.ride === target) {
          boarded = true;
          break;
        }
      }
      assert.ok(boarded, `${quadruped ? 'Quadruped' : 'Biped'} Venus should board ${name}`);
      close(m.footHeight(), top);
    }
  }
});

test('jump onto a keke roof, ride it as it turns, and jump off', () => {
  const keke = { type: 'keke', width: 1.38, length: 2.34, x: 0, z: 0, a: 0 };
  const m = fixture([keke]);
  m.reset(0, -2.6);
  advance(m, 56, ['forward'], true);
  assert.equal(m.player.ride, keke);
  close(m.footHeight(), 1.98);

  advance(m, 10);
  const offset = m.player.z;
  Object.assign(keke, { x: 2, z: 5, a: Math.PI / 2 });
  close(advance(m, 1).distance, 0);
  close(m.player.x, keke.x + offset);
  close(m.player.z, keke.z);

  advance(m, 70, ['forward'], true);
  assert.equal(m.player.ride, null);
  close(m.footHeight(), 0);
});

test('collection buses and kekes can be boarded beside cargo and carry the rider', () => {
  for (const vehicle of [
    { ...bus, collector: true },
    { ...bus, type: 'keke', width: 1.38, length: 2.34, collector: true },
  ]) {
    const m = fixture([vehicle], {
      roofCargoHeight: (_vehicle, x, z) => Math.abs(x) < 0.3 && Math.abs(z) < 0.7 ? 3 : 0,
    });
    m.reset(.39, vehicle.type === 'bus' ? -3.4 : -2.6);
    advance(m, 54, ['forward'], true);
    assert.equal(m.player.ride, vehicle);
    close(m.footHeight(), vehicle.type === 'bus' ? 2.2 : 1.98);
    const x = m.player.x;
    advance(m, 10);
    advance(m, 8, ['left']);
    assert.ok(m.player.x >= 0.3 && m.player.x <= x);
    advance(m, 10);
    vehicle.z += 1;
    const z = m.player.z;
    close(advance(m, 1).distance, 0);
    close(m.player.z, z + 1);
    advance(m, 65, ['right'], true);
    assert.equal(m.player.ride, null);
    close(m.footHeight(), 0);
  }
});

test('a low cargo stack supports landing at its actual height', () => {
  const carrier = { ...bus, collector: true };
  const m = fixture([carrier], {
    roofCargoHeight: (_vehicle, x, z) => Math.abs(x) <= .7 && Math.abs(z) <= 1.15 ? .4 : 0,
  });
  m.reset(0, -3.4);
  advance(m, 56, ['forward'], true);
  assert.equal(m.player.ride, carrier);
  close(m.footHeight(), 2.6);
});

test('trackpad pinches change street camera distance only during gameplay', () => {
  const player = require('node:fs').readFileSync('public/episode-one/idia-player.js', 'utf8');
  const bind = new Function('return ' + player.slice(player.indexOf('function bindCameraZoom')))();
  const canvas = new EventTarget();
  const motion = fixture();
  let playing = true;
  bind(canvas, () => playing, motion);
  const send = (type, data) => canvas.dispatchEvent(Object.assign(new Event(type, { cancelable: true }), data));
  const distance = () => motion.camera(0.025).distance;
  const start = distance();
  assert.equal(send('wheel', { ctrlKey: true, deltaY: 10 }), false);
  assert.ok(distance() > start);
  send('wheel', { deltaY: -100 });
  close(distance(), start);
  send('gesturestart', { scale: 1 });
  send('gesturechange', { scale: 1.25 });
  close(distance(), start / 1.25);
  send('gesturechange', { scale: 1 });
  send('gestureend');
  close(distance(), start);
  playing = false;
  assert.equal(send('wheel', { ctrlKey: true, deltaY: -10 }), true);
  assert.equal(send('gesturestart', { scale: 1 }), true);
  close(distance(), start);
});

test('a vehicle blocks a street sign until it moves, while a high sign stays visible', () => {
  const street = require('node:fs').readFileSync('public/episode-one/igun-street.js', 'utf8');
  const bus = { type: 'bus', width: 1.86, length: 4.15, a: Math.PI / 4, x: 4, z: 0 };
  const traffic = [bus];
  const canRead = new Function('motion', 'traffic', 'humpVehicleHeight', 'cameraObstacles',
    street.slice(street.indexOf('function signViewClear('), street.indexOf('  function readableSign(')) +
    'return signViewClear;')(fixture(traffic), traffic, () => 0, []);
  const eye = [0, 1.35, 0];
  const poster = { point: [8, 1.8, 0], axis: 0, side: -1 };
  const highSign = { ...poster, point: [8, 6, 0] };
  assert.equal(canRead(eye, poster), false);
  assert.equal(canRead(eye, highSign), true);
  bus.z = 5;
  assert.equal(canRead(eye, poster), true);
  assert.equal(canRead([9, 1.35, 0], poster), false);
});

test('passing vehicles keep the camera steady while solid walls limit the boom', () => {
  const bus = { type: 'bus', x: 0, z: -4, a: Math.PI / 4, width: 1.86, length: 4.15 };
  const traffic = [];
  const motion = fixture(traffic);
  const framing = motion.camera(0.025);
  const focus = [0, 1.8 * 0.59, 0];
  traffic.push(bus);
  const duringTraffic = motion.camera(0.025);
  // Passing traffic must keep the gameplay camera steady instead of zooming in and out.
  close(duringTraffic.distance, framing.distance);
  assert.equal(duringTraffic.yaw, framing.yaw);
  // vehicleCameraCast still detects occlusion for sign-reading line-of-sight checks.
  assert.ok(motion.vehicleCameraCast(focus, [duringTraffic.x, duringTraffic.y, duringTraffic.z], bus) < 1);

  // Explicit solid obstacle boxes still keep the camera clear and recover smoothly.
  const wall = [-20, 0, -5, 20, 20, -4];
  const wallView = motion.camera(0.025, [wall]);
  assert.ok(wallView.z > -4 && wallView.distance < framing.distance);
  const restored = motion.camera(0.025);
  assert.ok(restored.distance > wallView.distance && restored.distance < framing.distance);
  assert.equal(restored.yaw, framing.yaw);

  // A blocked orbit eases round to a clear angle instead of pushing the camera into the wall.
  const tightWall = [-20, 0, -0.5, 20, 20, -0.1];
  let tightView = motion.camera(0.025, [tightWall]);
  assert.ok(tightView.z > -.1 && Math.abs(tightView.yaw - framing.yaw) < .5, 'it does not jump to the new angle');
  for (let i = 0; i < 60; i++) tightView = motion.camera(0.025, [tightWall]);
  assert.ok(tightView.z > -.1 && tightView.distance >= 1.39);
});

test('camera occlusion modes switch live, ignore brief traffic, and recover without close-ups', () => {
  const bus = { type: 'bus', x: 0, z: -4, a: 0, width: 1.86, length: 4.15, roofHeight: 2.2 };
  const traffic = [];
  const motion = fixture(traffic);
  motion.setActorHeight(.69);
  const baseline = motion.camera(.025);
  traffic.push(bus);
  const tuning = { mode: 'Dynamic Camera', minimumDistance: 72, obstructionTolerance: 8,
    responsiveness: 55, smoothing: 60, recoverySpeed: 55 };
  const transient = motion.camera(.025, [], tuning);
  assert.ok(Math.abs(transient.yaw - baseline.yaw) < .2, 'a single obstructed frame should not swing the camera');
  let adjusted = transient;
  for (let i = 0; i < 50; i++) adjusted = motion.camera(.025, [], tuning);
  assert.ok(adjusted.distance >= baseline.distance * .72 - .01, 'dynamic mode keeps near-full-body distance');
  assert.ok(Math.abs(adjusted.yaw - baseline.yaw) <= .36, 'manual orbit is preserved');
  traffic.pop();
  let recovered = adjusted;
  for (let i = 0; i < 65; i++) recovered = motion.camera(.025, [], tuning);
  assert.ok(Math.abs(recovered.x - baseline.x) < .15 && Math.abs(recovered.z - baseline.z) < .15,
    'camera eases back to the manually chosen view');
  const hybrid = motion.camera(.025, [], { ...tuning, mode: 'Hybrid' });
  assert.ok(hybrid.distance >= baseline.distance * .72 - .01);
  const transparency = motion.camera(.025, [], { mode: 'Transparency' });
  close(transparency.distance, baseline.distance);
});

test('hybrid keeps rooftop and jump framing when every narrow-space camera path is blocked', () => {
  const roof = { type: 'keke', x: 0, z: 0, a: 0, width: 1.15, length: 2.2, roofHeight: 1.98 };
  const motion = fixture([roof], { worldScale: 16 });
  motion.setActorHeight(.69);
  motion.player.ride = roof;
  motion.player.y = 1.98;
  const wall = [-10, 0, -2, 10, 10, -1];
  const mode = { mode: 'Hybrid', minimumDistance: 80, obstructionTolerance: 2 };
  let view;
  for (let i = 0; i < 35; i++) view = motion.camera(.025, [wall], mode);
  assert.ok(view.occlusionFallback, 'hybrid should request selective transparency when repositioning cannot frame Venus');
  assert.ok(view.distance >= 1, 'the camera should not collapse onto the rooftop model');
  motion.player.ride = null;
  motion.player.y = 2;
  motion.player.vy = 2;
  motion.step(.025, new Set(['forward']), false, .69);
  view = motion.camera(.025, [wall], mode);
  assert.ok(view.distance >= 1, 'jumping beside the obstruction should keep a useful camera distance');
});

test('walking parallel right outside a solid wall keeps full camera distance without collapsing', () => {
  const houseWall = [8.1, 0, -20, 13.0, 5.0, 20];
  const motion = fixture([], { cameraObstacles: [houseWall], worldScale: 16.0 });
  // Stand 0.08 su outside the facade (inside cameraRadius padding) and look north parallel to the wall.
  motion.reset(8.02, 0, 0, 0);
  const view = motion.camera(0.025);
  const open = fixture([], { cameraObstacles: [], worldScale: 16.0 });
  open.reset(8.02, 0, 0, 0);
  close(view.distance, open.camera(0.025).distance);
});

test('igun-street and idia-player exclude thin street clutter, canopies, and patrolling CUPIDs from gameplay camera boom', () => {
  const streetSource = require('node:fs').readFileSync('public/episode-one/igun-street.js', 'utf8');
  const playerSource = require('node:fs').readFileSync('public/episode-one/idia-player.js', 'utf8');
  assert.match(streetSource, /const gameplayCameraObstacles = buildCameraObstacles\(false, false\);/);
  assert.match(streetSource, /cameraObstacles:\s*gameplayCameraObstacles/);
  assert.doesNotMatch(playerSource, /motion\.camera\([^)]*cameraBoxes/);
  assert.doesNotMatch(playerSource, /motion\.cameraPose\([^)]*cameraBoxes/);
});

test('vehicle rears do not trigger Read Inscription or click-to-inspect while static posters remain readable', () => {
  const street = require('node:fs').readFileSync('public/episode-one/igun-street.js', 'utf8');
  const bus = { type: 'bus', index: 1, x: 0, z: 0, a: 0, width: 1.86, length: 4.15 };
  const traffic = [bus];
  const poster = { title: 'Poster', point: [4, 1.8, 3], axis: 0, side: -1, range: 16 };
  const { read, candidates, inspect } = new Function('motion', 'traffic', 'readableSigns', 'cameraObstacles', `
    const navigation = { local: ({ x, z }) => ({ x, z }) };
    const scale = 1, groundLevel = 0, entranceZ = 0;
    const inspectionFaces = [];
    ${street.slice(street.indexOf('function inspectableSignAtRay('), street.indexOf('  let motion;', street.indexOf('function inspectableSignAtRay(')))}
    return { read: readableSign, candidates: readableSignCandidates, inspect: inspectableSignAtRay };
  `)(fixture(traffic), traffic, [poster], []);
  const venus = { x: 0, y: 0, z: 4 };
  const rearCamera = { x: 0, y: 1.8, z: 8 };
  assert.equal(read(venus, rearCamera, x => x === 0 ? 0.1 : 0.4), poster);
  assert.deepEqual(candidates(venus, rearCamera, () => 0.2).map(entry => entry.sign), [poster]);
  assert.equal(inspect(venus, { origin: rearCamera, direction: { x: 0, y: 0, z: 1 } }), null);
  traffic[0] = { ...bus, type: 'keke', index: 0, width: 1.38, length: 2.45 };
  assert.equal(read(venus, rearCamera, () => 0.1), poster);
  assert.equal(inspect(venus, { origin: rearCamera, direction: { x: 0, y: 0, z: 1 } }), null);
});

test('Venus can walk out from under an overlapping stall roof after landing', () => {
  const m = fixture([], { roofBoxes: [[-1, 1.4, -1, 1, 2, 1]] });
  m.reset(0, 0.9);
  advance(m, 20, ['forward']);
  assert.ok(m.player.z > 1.38);
  advance(m, 40, ['backward']);
  assert.ok(m.player.z >= 1.38);
});

test('quadruped accelerates, sprints and decelerates while respecting walls', () => {
  const m = fixture([], { clear: x => x <= 0 });
  const step = keys => m.step(0.025, new Set(keys), false, 2.2, undefined, true);
  step(['forward', 'right']);
  const first = m.player.vz;
  for (let i = 0; i < 80; i++) step(['forward', 'right']);
  assert.ok(m.player.vz > first);
  close(m.player.x, 0);
  const walk = m.player.vz;
  for (let i = 0; i < 80; i++) step(['forward', 'right', 'shift']);
  assert.ok(m.player.vz > walk * 1.7);
  const sprint = m.player.vz;
  step([]);
  assert.ok(m.player.vz > 0 && m.player.vz < sprint);
  for (let i = 0; i < 80; i++) step([]);
  assert.ok(m.player.vz < 0.001);
});

test('quadruped gets exactly two hops, recharges on landing, and resets on relocation', () => {
  const m = fixture();
  const step = jump => m.step(0.025, new Set(), jump, 2.2, undefined, true);
  assert.equal(step(true).jumped, true);
  for (let i = 0; i < 8; i++) step(false);
  assert.equal(step(true).doubleHop, true);
  const velocity = m.player.vy;
  assert.equal(step(true).jumped, false);
  assert.ok(m.player.vy < velocity);
  for (let i = 0; i < 100; i++) step(false);
  close(m.player.y, 0);
  assert.equal(step(true).jumped, true);
  m.reset(4, 5);
  close(m.player.y, 0);
  assert.equal(step(true).jumped, true);
});

test('quadruped lands on a house roof and can jump from it while biped remains blocked', () => {
  const house = { x: 2, z: 0, w: 3, d: 4, h: 3 };
  const options = { houseRoofs: [house], clear: x => x < 0.5 };
  const q = fixture([], options);
  const frame = (keys = [], jump = false) => q.step(0.025, new Set(keys), jump, 2.2, undefined, true);
  q.reset(0.4, 0);
  frame([], true);
  for (let i = 0; i < 12; i++) frame();
  frame([], true);
  let reached = false;
  for (let i = 0; i < 100; i++) {
    frame(['right']);
    if (q.player.x > 0.6) reached = true;
  }
  assert.ok(reached);
  assert.ok(q.footHeight() > 3);
  assert.equal(frame([], true).jumped, true);
  const b = fixture([], options);
  advance(b, 80, ['right']);
  assert.ok(b.player.x < 0.5);
});


test('biped has a higher street jump and still lands without a mid-air repeat', () => {
  const m = fixture();
  const first = m.step(0.025, new Set(), true, 1.7);
  assert.equal(first.jumped, true);
  let apex = m.footHeight();
  for (let i = 0; i < 24; i++) {
    m.step(0.025, new Set(), false, 1.7);
    apex = Math.max(apex, m.footHeight());
  }
  assert.ok(apex > 1.9);
  assert.equal(m.step(0.025, new Set(), true, 1.7).jumped, false);
  for (let i = 0; i < 80; i++) m.step(0.025, new Set(), false, 1.7);
  close(m.footHeight(), 0);
});


test('tight obstructions can change the rendered angle without changing player steering', () => {
  const m = fixture([], { cameraObstacles: [[-20, 0, -1, 20, 20, -0.5]] });
  assert.ok(m.camera(1 / 60).z > -.5);
  advance(m, 1, ['forward']);
  assert.ok(m.player.z > 0);
  close(m.player.x, 0);
});

test('spring arm recovery is consistent across frame rates', () => {
  function recover(fps) {
    const boxes = [[-20, 0, -5, 20, 20, -4]];
    const m = fixture([], { cameraObstacles: boxes });
    m.camera(0);
    boxes.length = 0;
    let view;
    for (let i = 0; i < fps; i++) view = m.camera(1 / fps);
    return view.distance;
  }
  close(recover(30), recover(144));
});

test('cameraPose reads resting gameplay pose without mutating cameraBoom on passing vehicles', () => {
  const traffic = [{ type: 'bus', width: 2.0, length: 4.5, x: 0, z: -3.5, a: 0 }];
  const m = fixture(traffic);
  const poseDuringTraffic = m.cameraPose();
  close(poseDuringTraffic.distance, 7.8);
  traffic.length = 0;
  // Because cameraPose did not latch cameraBoom downward, gameplay camera starts at full boom immediately.
  close(m.camera(0).distance, 7.8);
});

test('setActorHeight keeps pre-step 360 camera pose identical to first gameplay frame at worldScale 16', () => {
  const worldScale = 16.0;
  const actorHeight = 11 / worldScale;
  const m = fixture([], { worldScale });
  m.setActorHeight(actorHeight);
  m.reset(3.7, -4.7, 0);

  const briefingEndPose = m.cameraPose([], actorHeight);
  const handoffPose = m.camera(0, []);
  m.step(1 / 60, new Set(), false, actorHeight);
  const firstGameplayPose = m.camera(1 / 60, []);

  close(briefingEndPose.y, handoffPose.y, 1e-6);
  close(handoffPose.y, firstGameplayPose.y, 1e-6);
  close(briefingEndPose.distance, firstGameplayPose.distance, 1e-6);
  close(briefingEndPose.pitch, firstGameplayPose.pitch, 1e-6);
});



test('scaled bus and keke roofs support Venus at their rendered height', () => {
  for (const [type, width, length, startZ, roof] of [
    ['bus', 2.19, 4.90, -3.4, 2.2],
    ['keke', 1.63, 2.89, -2.6, 1.98],
  ]) {
    const vehicle = { type, width, length, x: 0, z: 0, a: 0 };
    const motion = fixture([vehicle], { vehicleVisualScale: 1.18 });
    motion.reset(0, startZ);
    for (let frame = 0; frame < 100 && motion.player.ride !== vehicle; frame++) {
      motion.step(0.025, new Set(['forward']), frame === 0, 1.7);
    }
    assert.equal(motion.player.ride, vehicle, `Venus should land on the ${type}`);
    close(motion.footHeight(), roof * 1.18);
  }
});

test('Q and E neither orbit the camera nor steer Venus, while mouse drag still rotates', () => {
  for (const mode of ['third', 'shoulder']) {
    const motion = fixture();
    motion.setPerspective(mode);
    const before = { ...motion.lookAngles };
    const heading = motion.player.a;
    advance(motion, 60, ['q']);
    advance(motion, 60, ['e']);
    assert.deepEqual(motion.lookAngles, before);
    assert.equal(motion.player.a, heading);
    motion.drag(100, 0);
    assert.notDeepEqual(motion.lookAngles, before);
  }
});

test('the player key handler leaves E available to Bronze interaction and preserves arrow movement', () => {
  const playerSource = require('node:fs').readFileSync('public/episode-one/idia-player.js', 'utf8');
  const mapping = playerSource.slice(playerSource.indexOf('const movementKeys ='), playerSource.indexOf('export function createIdiaPlayer'));
  const handler = playerSource.slice(playerSource.indexOf("  window.addEventListener('keydown', event =>"), playerSource.indexOf("  window.addEventListener('keyup'"));
  let keydown;
  const keys = new Set();
  new Function('window', 'keys', `${mapping}
    const requested = true, root = { visible: true }, entranceCamera = null;
    const canMove = () => true;
    let gumIdleTime = 0;
    ${handler}`)({ addEventListener(type, callback) { keydown = callback; } }, keys);
  let collections = 0;
  for (const code of ['KeyE', 'KeyQ', 'KeyW', 'ArrowUp', 'ArrowLeft']) {
    const event = { code, key: code, preventDefault() { this.defaultPrevented = true; } };
    keydown(event);
    if (code === 'KeyE' && !event.defaultPrevented) collections++;
    assert.equal(Boolean(event.defaultPrevented), ['KeyW', 'ArrowUp', 'ArrowLeft'].includes(code));
  }
  assert.equal(collections, 1);
  assert.deepEqual([...keys], ['KeyW', 'ArrowUp', 'ArrowLeft']);
});

test('landing telemetry retains descent speed after contact resets velocity', () => {
  function drop(height) {
    const m = fixture();
    m.player.y = height;
    m.player.vy = 0;
    for (let i = 0; i < 300; i++) {
      const result = m.step(.025, new Set(), false, 1.7);
      if (result.landed) {
        assert.equal(m.player.vy, 0);
        assert.equal(m.player.y, 0);
        return result.impactVelocity;
      }
    }
    assert.fail('expected ground contact');
  }
  const light = drop(.5), medium = drop(2), heavy = drop(4);
  assert.ok(light > 0 && medium > light && heavy > medium);
});

test('contextual climb follows a moving bus and repeated jump presses do not restart it', () => {
  const bus = { type: 'bus', x: 0, z: 0, a: 0, width: 2, length: 4, roofHeight: 2.2 };
  const m = fixture([bus]);
  m.player.x = 1.25; m.player.a = -Math.PI / 2;
  const jump = m.step(.025, new Set(), true, 1.7);
  assert.equal(jump.jumped, true);
  assert.equal(m.climbing, null);
  m.reset(1.25, 0);
  m.player.a = -Math.PI / 2;
  m.step(.025, new Set(), false, 1.7, undefined, false, false, true);
  assert.ok(m.climbing);
  const first = m.climbing.elapsed;
  bus.z += .04;
  m.step(.025, new Set(), true, 1.7);
  assert.ok(m.climbing.elapsed > first);
  assert.ok(m.player.z > 0);
  for (let i = 0; i < 120 && m.climbing; i++) {
    bus.z += .01;
    m.step(.025, new Set(), true, 1.7);
  }
  assert.equal(m.climbing, null);
  assert.equal(m.player.ride, bus);
  close(m.footHeight(), 2.2);
});

test('backward input safely releases a climb and removed roofs cannot retain Venus', () => {
  for (const removed of [false, true]) {
    const bus = { type: 'bus', x: 0, z: 0, a: 0, width: 2, length: 4, roofHeight: 2.2 };
    const m = fixture([bus]);
    m.player.x = 1.25; m.player.a = -Math.PI / 2;
    m.step(.025, new Set(), false, 1.7, undefined, false, false, true);
    assert.ok(m.climbing);
    bus.remove = removed;
    m.step(.025, new Set(removed ? [] : ['backward']), false, 1.7);
    assert.equal(m.climbing, null);
    assert.equal(m.player.ride, null);
    assert.ok(Number.isFinite(m.player.y));
  }
});

test('edge sitting rejects roof centers, cargo and obstructed leg clearance', () => {
  const bus = { type: 'bus', x: 0, z: 0, a: 0, width: 1.5, length: 4, roofHeight: 2.2 };
  const m = fixture([bus], { pedClearance: (_v, _x, _z, _a, px) => Math.abs(px) - .75 });
  m.setActorHeight(1.7);
  m.player.ride = bus;
  m.player.x = 0;
  assert.equal(m.sittingEdge, null);
  m.player.x = .7;
  const seat = m.sittingEdge;
  assert.ok(seat && seat.spacious);
  close(seat.x, .76);
  bus.x += 2; m.player.x += 2;
  close(m.sittingEdge.x, 2.76);
  bus.remove = true;
  assert.equal(m.sittingEdge, null);
});

test('vault keeps the jump physics active and safely releases a removed target', () => {
  const obstacle = { type: 'keke', x: 0, z: 1, a: 0, width: .8, length: .5, roofHeight: .6 };
  const m = fixture([obstacle]);
  m.player.vz = 4.8;
  const result = m.step(.025, new Set(['forward', 'shift']), true, 1.7);
  assert.equal(result.jumped, true);
  assert.ok(m.vaulting);
  assert.ok(m.player.vy > 0);
  const elapsed = m.vaulting.elapsed;
  m.step(.025, new Set(['forward', 'shift']), true, 1.7);
  assert.ok(m.vaulting.elapsed > elapsed);
  obstacle.remove = true;
  m.step(.025, new Set(['forward', 'shift']), false, 1.7);
  assert.equal(m.vaulting, null);
  assert.ok(m.player.vy > 0);
});

test('roof approach walks from the center of a full-width bus to a usable edge', () => {
  const bus = { type: 'bus', x: 0, z: 0, a: Math.PI / 2, width: 2.19, length: 4, roofHeight: 2.2 };
  const m = fixture([bus]);
  m.setActorHeight(.69);
  m.player.ride = bus;
  const seat = m.findSittingEdge();
  assert.ok(seat);
  assert.equal(m.sittingEdge, null);
  const traveled = m.walkToSittingEdge(seat, .1);
  close(traveled, .11);
  assert.equal(m.player.ride, bus);
  close(m.footHeight(), 2.2);
  for (let i = 0; i < 10; i++) m.walkToSittingEdge(seat, .1);
  assert.ok(m.sittingEdge);
  close(m.findSittingEdge().distance, 0);
  const { handSupports } = m.sittingEdge;
  assert.equal(handSupports.length, 2);
  for (const hand of handSupports) {
    close(hand.y, 2.2);
    assert.ok(Math.abs(m.sittingEdge.z) - Math.abs(hand.z) > .18, 'the palm sits behind her hips on the roof');
  }
  assert.ok(Math.abs(handSupports[0].x - handSupports[1].x) > .5, 'the palms stay on opposite sides of her hips');
});

test('keke roof edge remains sittable when nearby scenery only permits a narrow horizontal clearance', () => {
  const keke = { type: 'keke', x: 0, z: 0, a: 0, width: 1.15, length: 2.2, roofHeight: 1.98 };
  const motion = fixture([keke], {
    vehicleVisualScale: 1.18,
    clear: (_x, _z, radius) => radius === undefined || radius <= .25,
  });
  motion.setActorHeight(.69);
  motion.player.ride = keke;
  motion.player.y = 1.98 * 1.18;
  const seat = motion.findSittingEdge();
  assert.ok(seat, 'the roof height must not be used as a clearance radius');
  for (let frame = 0; frame < 50 && !motion.sittingEdge; frame++) motion.walkToSittingEdge(motion.findSittingEdge(), .025);
  assert.ok(motion.sittingEdge, 'the player can reach a keke edge seat');
});

test('collection roof seating allows a route off raised cargo to a clear edge', () => {
  const collection = { type: 'bus', x: 0, z: 0, a: 0, width: 1.86, length: 4.15, roofHeight: 3.12, cargo: true };
  const motion = fixture([collection], {
    vehicleVisualScale: 1.18,
    roofCargoHeight: (_vehicle, u, w) => Math.hypot(u, w) < .38 ? .4 : 0,
    clear: (_x, _z, radius) => radius === undefined || radius <= .25,
  });
  motion.setActorHeight(.69);
  motion.player.ride = collection;
  motion.player.y = 3.12 * 1.18 + .4;
  const seat = motion.findSittingEdge();
  assert.ok(seat, 'raised cargo at the starting position should not block every route to an edge');
  assert.ok(Math.abs(seat.targetU) > .38, 'the seat itself must remain clear of cargo');
});

test('Space jumps immediately at 45% height and upgrades once at any point before landing', () => {
  const simulate = (upgradeAt) => {
    const m = fixture();
    let apex = 0, sawFlip = false;
    const press = tap => m.step(.025, new Set(), tap, 1.7, undefined, false, tap);
    assert.equal(press(true).jumped, true);
    assert.ok(m.footHeight() > 0);
    for (let i = 1; i < 80; i++) {
      press(i === upgradeAt);
      if (i === upgradeAt) {
        const velocity = m.player.vy;
        press(true);
        assert.ok(m.player.vy < velocity);
      }
      apex = Math.max(apex, m.footHeight());
      sawFlip ||= m.flipProgress > 0 && m.flipProgress < 1;
    }
    return { apex, sawFlip };
  };
  const low = simulate(-1);
  const high = simulate(8);
  assert.ok(low.apex / high.apex > .43 && low.apex / high.apex < .47);
  assert.equal(low.sawFlip, false);
  assert.equal(high.sawFlip, true);
  const lateHigh = simulate(30);
  assert.ok(Math.abs(lateHigh.apex - high.apex) < .002);
  assert.equal(lateHigh.sawFlip, true);
});

test('the second Space press selects and holds the flip direction until landing', () => {
  for (const [held, expected] of [[[], 'front'], [['backward'], 'back']]) {
    const m = fixture();
    const step = (keys, tap = false) => m.step(.025, new Set(keys), tap, 1.7, undefined, false, tap);
    step([], true);
    for (let i = 0; i < 15; i++) step([]);
    step(held, true);
    assert.equal(m.flipDirection, expected);
    assert.ok(m.flipProgress > 0);
    step(held.length ? [] : ['backward'], true);
    assert.equal(m.flipDirection, expected);
    for (let i = 0; i < 22; i++) step([]);
    assert.ok(m.flipProgress < .8, 'the tuck lasts beyond the old rotation duration');
    for (let i = 0; i < 10; i++) step([]);
    assert.equal(m.flipProgress, 1, 'rotation completes before ground contact');
    for (let i = 0; i < 100; i++) step([]);
    assert.equal(m.flipDirection, undefined);
    assert.equal(m.flipProgress, 0);
  }
});

test('a roof dismount flips even when overhead geometry is present', () => {
  const bus = { type: 'bus', x: 0, z: 0, a: 0, width: 2.19, length: 4, roofHeight: 2.2 };
  const m = fixture([bus], { roofBoxes: [[-2, 2.8, -2, 2, 6, 2]] });
  m.player.ride = bus;
  m.player.rideX = m.player.rideZ = m.player.rideYaw = 0;
  const step = tap => m.step(.025, new Set(), tap, 1.7, undefined, false, tap);
  assert.equal(step(true).jumped, true);
  for (let i = 0; i < 4; i++) step(false);
  const velocity = m.player.vy;
  step(true);
  assert.ok(m.player.vy > velocity);
  assert.ok(m.flipProgress > 0);
  for (let i = 0; i < 100; i++) step(false);
  assert.equal(m.flipProgress, 0);
});

test('rooftop walking and running add relative movement while the bus carries Venus', () => {
  for (const busSpeed of [0, 3]) {
    const bus = { type: 'bus', x: 0, z: 0, a: 0, width: 2.19, length: 4, roofHeight: 2.2 };
    const m = fixture([bus]);
    m.player.ride = bus;
    m.player.rideX = m.player.rideZ = m.player.rideYaw = 0;
    for (const [keys, speed] of [[[], 0], [['forward'], 2.4], [['forward', 'shift'], 5.2]]) {
      for (let i = 0; i < 40; i++) {
        m.player.rideZ = 0; // Keep her mid-roof while she gets up to speed.
        bus.z += busSpeed * .025;
        m.step(.025, new Set(keys), false, 1.7);
      }
      m.player.rideZ = 0;
      const previous = bus.z;
      bus.z += busSpeed * .025;
      const result = m.step(.025, new Set(keys), false, 1.7);
      close(result.distance, speed * .025);
      close(m.player.z - previous, (busSpeed + speed) * .025);
      close(m.footHeight(), 2.2);
      assert.equal(m.player.ride, bus);
    }
  }
});

test('the first Space press can board a moving bus or keke from the side', () => {
  for (const vehicle of [
    { ...bus, x: 0, z: 0, a: Math.PI, v: 3.8 },
    { type: 'keke', width: 1.63, length: 2.89, x: 0, z: 0, a: Math.PI, v: 5.5 },
  ]) {
    const motion = fixture([vehicle]);
    motion.reset(-2.6, 0);
    const dt = .025;
    let landed = false;
    for (let frame = 0; frame < 80 && !landed; frame++) {
      vehicle.z += vehicle.v * dt;
      const input = new Set(motion.player.x < -.1 ? ['right'] : []);
      const result = motion.step(dt, input, frame === 0, 1.7, undefined, false, frame === 0);
      landed = result.landed && motion.player.ride === vehicle;
    }
    assert.ok(landed, `Venus lands on the moving ${vehicle.type}`);
    for (let i = 0; i < 10; i++) { // Let her come to rest on the roof.
      vehicle.z += vehicle.v * dt;
      motion.step(dt, new Set(), false, 1.7);
    }
    const lastZ = motion.player.z;
    vehicle.z += vehicle.v * dt;
    motion.step(dt, new Set(), false, 1.7);
    close(motion.player.z - lastZ, vehicle.v * dt);
  }
});

test('roof seat search finds an off-center opening and walks around cargo automatically', () => {
  const vehicle = { ...bus, x: 0, z: 0, a: 0 };
  let opening = false;
  const cargo = (u, w) => u > .12 && u < .58 && w > .14 && w < .72;
  const motion = fixture([vehicle], {
    roofCargoHeight: (_vehicle, u, w) => cargo(u, w) ? .4 : 0,
    clear: (x, z) => Math.abs(x) <= .8 || (opening && x > 0 && z > .88 && z < 1.13),
  });
  motion.setActorHeight(1.7);
  motion.player.ride = vehicle;
  assert.equal(motion.findSittingEdge(), null);
  opening = true;
  const seat = motion.findSittingEdge();
  assert.ok(seat && seat.along > .88 && seat.along < 1.13);
  assert.ok(seat.nextU !== seat.targetU || seat.nextW !== seat.along, 'the route bends around the cargo');
  for (let frame = 0; frame < 100 && !motion.sittingEdge; frame++) {
    const next = motion.findSittingEdge();
    assert.ok(next);
    motion.walkToSittingEdge(next, .025);
    assert.equal(cargo(motion.player.x, motion.player.z), false);
  }
  assert.ok(motion.sittingEdge);
});

test('G mantles onto the vehicle she faces, hands on its rim, and lowers her to the street again', () => {
  const bus = { type: 'bus', x: 0, z: 0, a: 0, width: 1.9, length: 4, roofHeight: 3.3 };
  let blockExit = false;
  const motion = fixture([bus], { clear: (_x, _z, y) => !blockExit || y > 1.5 });
  const step = mantle => motion.step(.025, new Set(), false, .69, undefined, false, false, mantle);
  motion.reset(-1.8, .02, -Math.PI / 2);
  step(false);
  assert.equal(motion.canMantle, false, 'a bus behind her is not a target');
  motion.reset(-1.8, .02, Math.PI / 2);
  step(false);
  assert.ok(motion.canMantle);
  step(true);
  const phases = new Set();
  let lowest = Infinity;
  for (let frame = 0; frame < 240 && motion.climbing; frame++) {
    phases.add(motion.climbing.phase);
    close(motion.climbing.handTarget.y, 3.3);
    if (motion.climbing.phase === 'hang') lowest = Math.min(lowest, motion.footHeight());
    bus.z += .006;
    step(false);
  }
  assert.deepEqual([...phases], ['reach', 'hang', 'pull']);
  assert.ok(lowest > .9 && lowest < 1.2, `her feet hang well below the roof (${lowest})`);
  assert.equal(motion.player.ride, bus);
  close(motion.footHeight(), 3.3);

  blockExit = true;
  motion.player.x += .05; // Moving a little makes her look again.
  assert.equal(motion.canMantle, false, 'descent requires a clear street-level exit');
  blockExit = false;

  step(true);
  assert.equal(motion.climbing?.descending, true);
  let landing;
  for (let frame = 0; frame < 240 && (motion.climbing || motion.airborne); frame++) {
    bus.z += .006;
    landing = step(false);
  }
  assert.equal(motion.climbing, null);
  assert.equal(motion.player.ride, null);
  assert.equal(landing?.landed, true);
  close(motion.footHeight(), 0);
});

test('persistent blocking vehicle gently lifts camera over roofline or pulls in, then restores cleanly', () => {
  const bus = { type: 'bus', x: 0, z: -4, a: Math.PI / 4, width: 1.86, length: 4.15 };
  const traffic = [];
  const motion = fixture(traffic);
  const open = motion.camera(0.025);

  // Brief pass (< 0.45s) keeps camera steady with zero jolt.
  traffic.push(bus);
  let brief = open;
  for (let i = 0; i < 12; i++) brief = motion.camera(0.025);
  close(brief.distance, open.distance);
  close(brief.pitch, open.pitch);

  // Sustained blockage (> 0.45s) smoothly lifts above the roofline to restore sightline.
  let lifted = brief;
  for (let i = 0; i < 60; i++) lifted = motion.camera(0.025);
  assert.ok(lifted.y > open.y + 0.5, 'camera should gently lift over a persistent blocking vehicle');
  assert.ok(lifted.pitch < open.pitch - 0.08, 'camera pitch should tilt down from the lifted vantage');

  // If an overhead ceiling prevents lifting clear, camera smoothly pulls in front of a tall blocker.
  const lowCeiling = [-20, 2.8, -10, 20, 4.0, 2];
  const tallBus = { type: 'bus', x: 0, z: -5.2, a: 0, width: 1.86, length: 4.15, roofHeight: 3.1 };
  const tightTraffic = [tallBus];
  const tightMotion = fixture(tightTraffic, { cameraObstacles: [lowCeiling] });
  const initialTight = tightMotion.camera(0.025);
  let pulled = initialTight;
  for (let i = 0; i < 70; i++) pulled = tightMotion.camera(0.025);
  assert.ok(pulled.distance < initialTight.distance * 0.85, 'camera should pull forward when lift cannot clear a persistent blocker');

  // Once the vehicle leaves, camera smoothly glides back to its normal framing.
  traffic.length = 0;
  let recovered = lifted;
  for (let i = 0; i < 120; i++) recovered = motion.camera(0.025);
  close(recovered.y, open.y, 0.05);
  close(recovered.distance, open.distance, 0.05);
});

test('the camera reacts to a stopped vehicle sooner than to moving traffic', () => {
  const pitchAfter = v => {
    const traffic = [];
    const motion = fixture(traffic);
    motion.camera(0.025);
    traffic.push({ type: 'bus', x: 0, z: -4, a: Math.PI / 4, width: 1.86, length: 4.15, v });
    let view;
    for (let i = 0; i < 14; i++) view = motion.camera(0.025);
    return view.pitch;
  };
  assert.ok(pitchAfter(0) < pitchAfter(4) - 0.02, 'a parked bus should already be lifting the camera');
});

test('standing against a parked vehicle swings the camera to a clear side and back', () => {
  const traffic = [];
  const motion = fixture(traffic);
  const open = motion.camera(0.025);
  const bus = { type: 'bus', x: 0, z: -2.6, a: 0, width: 1.86, length: 4.15, roofHeight: 9, v: 0 };
  traffic.push(bus);
  let view;
  for (let i = 0; i < 100; i++) view = motion.camera(0.025);
  assert.equal(motion.vehicleCameraCast([0, 1.8 * 0.59, 0], [view.x, view.y, view.z], bus, 0), 1, 'Venus is in clear view');
  const settled = view.yaw;
  for (let i = 0; i < 20; i++) view = motion.camera(0.025);
  assert.ok(Math.abs(view.yaw - settled) < 0.01, 'the swung view holds steady');
  traffic.length = 0;
  for (let i = 0; i < 200; i++) view = motion.camera(0.025);
  assert.ok(Math.abs(view.yaw - open.yaw) < 0.01, 'the chosen angle returns');
});

test('camera distance choices frame Venus nearer or farther and unknown values fall back to Medium', () => {
  const motion = fixture([]);
  const standard = motion.camera(0).distance;
  motion.setCameraDistance('Near');
  assert.ok(motion.camera(0).distance < standard);
  motion.setCameraDistance('Far');
  assert.ok(motion.camera(0).distance > standard);
  motion.setCameraDistance('sideways');
  close(motion.camera(0).distance, standard);
});

test('street geometry stays solid in front of Venus', () => {
  const streetSource = require('node:fs').readFileSync('public/episode-one/igun-street.js', 'utf8');
  assert.doesNotMatch(streetSource, /occludeFocus|bayer4/);
});

test('contextual roof gap jump leaps horizontally between buses and kekes with a low arc and preserves ordinary jumps when no target matches', () => {
  const busA = { type: 'bus', width: 2.19, length: 4.90, x: -1.38, z: 0, a: 0 };
  const kekeB = { type: 'keke', width: 1.63, length: 2.89, x: 1.38, z: 0.4, a: 0 };
  const motion = fixture([busA, kekeB], { vehicleVisualScale: 1.18, worldScale: 16 });
  motion.reset(-0.85, 0);
  motion.player.ride = busA;
  motion.player.rideX = 0.53;
  motion.player.rideZ = 0;
  motion.player.rideYaw = 0;

  // Jumping with no directional input preserves an ordinary vertical jump (no gap leap).
  const neutralJump = motion.step(0.025, new Set(), true, 1.7, undefined, false, true);
  assert.equal(neutralJump.jumped, true);
  assert.equal(motion.gapLeap, null);

  // Reset onto busA and jump LEFT into open street (away from kekeB): ordinary jump preserved.
  motion.reset(-0.85, 0);
  motion.player.ride = busA;
  motion.player.rideX = 0.53;
  motion.player.rideZ = 0;
  motion.player.rideYaw = 0;
  const wrongDir = motion.step(0.025, new Set(['left']), true, 1.7, undefined, false, true);
  assert.equal(wrongDir.jumped, true);
  assert.equal(motion.gapLeap, null);

  // Reset onto busA, run RIGHT toward kekeB, and press Space: selects a low horizontal running leap.
  motion.reset(-1.1, 0);
  motion.player.ride = busA;
  motion.player.rideX = 0.28;
  motion.player.rideZ = 0;
  motion.player.rideYaw = 0;
  for (let i = 0; i < 6; i++) motion.step(0.025, new Set(['right', 'shift']), false, 1.7);
  const startTop = motion.footHeight();
  const leapStart = motion.step(0.025, new Set(['right', 'shift']), true, 1.7, undefined, false, true);
  assert.equal(leapStart.jumped, true);
  assert.ok(motion.gapLeap, 'should engage contextual gap leap toward kekeB');
  assert.equal(motion.gapLeap.style, 'running');
  assert.equal(motion.gapLeap.landingMode, 'one-foot');
  assert.equal(motion.gapLeap.target, kekeB);

  let apex = startTop;
  let landedResult = null;
  for (let i = 0; i < 60; i++) {
    const res = motion.step(0.025, new Set(['right', 'shift']), false, 1.7);
    apex = Math.max(apex, motion.footHeight());
    if (res.landed) { landedResult = res; break; }
  }
  assert.ok(landedResult, 'Venus should land cleanly on kekeB');
  assert.equal(motion.player.ride, kekeB);
  assert.equal(landedResult.landingStyle, 'running');
  assert.equal(landedResult.landingMode, 'one-foot');
  // Low athletic horizontal arc instead of an excessively high vertical jump.
  assert.ok(apex - startTop < 0.85, `expected low horizontal apex (<0.85m above roof), got ${(apex - startTop).toFixed(3)}m`);
  close(motion.footHeight(), 1.98 * 1.18);

  // Standing still on busA and pressing Space + Right selects a coordinated precision two-foot gap jump.
  motion.reset(-0.85, 0);
  motion.player.ride = busA;
  motion.player.rideX = 0.53;
  motion.player.rideZ = 0;
  motion.player.rideYaw = 0;
  motion.step(0.025, new Set(), false, 1.7);
  const precisionStart = motion.step(0.025, new Set(['right']), true, 1.7, undefined, false, true);
  assert.equal(precisionStart.jumped, true);
  assert.equal(motion.gapLeap?.style, 'precision');
  assert.equal(motion.gapLeap?.landingMode, 'two-foot');
  let precisionLand = null;
  for (let i = 0; i < 60; i++) {
    const res = motion.step(0.025, new Set(['right']), false, 1.7);
    if (res.landed) { precisionLand = res; break; }
  }
  assert.equal(motion.player.ride, kekeB);
  assert.equal(precisionLand?.landingMode, 'two-foot');
});

test('Venus tracks a moving destination vehicle, maintains forward momentum on landing, and chains immediate consecutive roof leaps', () => {
  const dt = 0.025;
  const bus1 = { type: 'bus', width: 2.19, length: 4.90, x: -1.38, z: 0, a: Math.PI, v: 2.0 };
  const keke2 = { type: 'keke', width: 1.63, length: 2.89, x: 1.38, z: 0.2, a: Math.PI, v: 3.2 };
  const bus3 = { type: 'bus', width: 2.19, length: 4.90, x: 4.15, z: 1.6, a: Math.PI, v: 2.4 };
  const traffic = [bus1, keke2, bus3];
  const motion = fixture(traffic, { vehicleVisualScale: 1.18, worldScale: 16 });
  const advanceTraffic = () => {
    for (const v of traffic) v.z += v.v * dt;
  };

  motion.reset(-1.08, 0);
  motion.player.ride = bus1;
  motion.player.rideX = -0.30;
  motion.player.rideZ = 0;
  motion.player.rideYaw = bus1.a;
  // Build forward-right running momentum across bus1 toward moving keke2.
  for (let i = 0; i < 6; i++) {
    advanceTraffic();
    motion.step(dt, new Set(['right', 'shift']), false, 1.7);
  }
  advanceTraffic();
  const leap1 = motion.step(dt, new Set(['right', 'shift']), true, 1.7, undefined, false, true);
  assert.equal(leap1.jumped, true);
  assert.equal(motion.gapLeap?.target, keke2);

  let landedKeke = false;
  for (let i = 0; i < 60; i++) {
    advanceTraffic();
    const res = motion.step(dt, new Set(['right', 'shift']), false, 1.7);
    if (res.landed && motion.player.ride === keke2) { landedKeke = true; break; }
  }
  assert.ok(landedKeke, 'Venus lands on moving keke2');

  // Continuing to move maintains forward momentum on the roof after landing.
  advanceTraffic();
  const carryStep = motion.step(dt, new Set(['right', 'shift']), false, 1.7);
  const baseRunStep = 5.2 * Math.pow(6.5 / 16, 0.35) * dt;
  assert.ok(carryStep.distance >= baseRunStep - 1e-4, 'forward momentum is maintained when continuing to move');

  // Immediate consecutive jump from keke2 onto moving bus3 with zero cooldown.
  advanceTraffic();
  const leap2 = motion.step(dt, new Set(['right', 'shift']), true, 1.7, undefined, false, true);
  assert.equal(leap2.jumped, true, 'immediate consecutive jump should fire with no cooldown');
  assert.equal(motion.gapLeap?.target, bus3, 'second leap should target bus3');

  let landedBus3 = false;
  for (let i = 0; i < 65; i++) {
    advanceTraffic();
    const res = motion.step(dt, new Set(['right', 'shift']), false, 1.7);
    if (res.landed && motion.player.ride === bus3) { landedBus3 = true; break; }
  }
  assert.ok(landedBus3, 'Venus lands cleanly on bus3 on the consecutive leap');
});



test('she starts at once, stops in a step and doubles back without a dead halt', () => {
  const m = fixture(), speed = () => Math.hypot(m.player.vx, m.player.vz);
  advance(m, 4, ['forward', 'shift']);
  assert.ok(speed() > 5.2 * .75, 'most of her speed within a tenth of a second');
  advance(m, 40, ['forward', 'shift']);
  const from = m.player.z;
  advance(m, 1);
  assert.ok(m.pace.braking && speed() > 3.5);
  advance(m, 12);
  assert.equal(speed(), 0);
  assert.equal(m.pace.braking, false);
  assert.ok(m.player.z - from > .3 && m.player.z - from < .9, `stops in ${m.player.z - from}`);

  const walk = fixture();
  advance(walk, 20, ['forward']);
  advance(walk, 5);
  assert.equal(walk.player.walking, false, 'a walk stops almost immediately');

  const back = fixture();
  advance(back, 40, ['forward', 'shift']);
  advance(back, 1, ['backward', 'shift']);
  assert.ok(back.pace.reversing && back.player.vz > 0);
  advance(back, 20, ['backward', 'shift']);
  assert.ok(back.player.vz < -4.5, 'back up to speed the other way within half a second');
});

test('stopping never slides her off a roof, and walls or pushes add no speed', () => {
  const roof = { type: 'bus', x: 0, z: 0, a: 0, width: 2.19, length: 4, roofHeight: 2.2 };
  for (let start = -1.4; start < 1.8; start += .1) {
    const m = fixture([roof]);
    Object.assign(m.player, { ride: roof, rideX: 0, rideZ: start, rideYaw: 0 });
    let frames = 0;
    while (m.player.ride && frames++ < 60 && m.player.rideZ < 1.8) advance(m, 1, ['forward', 'shift']);
    if (!m.player.ride) continue;
    advance(m, 20);
    assert.equal(m.player.ride, roof, `stays on from ${start}`);
  }
  const wall = fixture([], { clear: (x, z) => z <= 1 });
  advance(wall, 40, ['forward', 'shift']);
  assert.equal(advance(wall, 1).distance, 0, 'a wall stops her dead');
  const pushed = fixture();
  pushed.step(.025, new Set(), false, 1.7, (p) => { p.x += .1; });
  assert.equal(advance(pushed, 1).distance, 0, 'she does not drift after being pushed');
});

test('the view tilts from well below level to almost overhead without going through the ground', () => {
  const motion = fixture([], { worldScale: 16 });
  motion.setActorHeight(11 / 16);
  motion.drag(0, 5000);
  const above = motion.camera(0.025);
  assert.ok(above.pitch < -1.15 && above.pitch > -Math.PI / 2, 'nearly straight down');
  let before = above, nearest = Infinity;
  for (let i = 0; i < 400; i++) {
    motion.drag(0, -1);
    const view = motion.camera(0.025);
    assert.ok(Math.hypot(view.x - before.x, view.y - before.y, view.z - before.z) < 0.12, 'it moves smoothly all the way down');
    assert.ok(view.y > 0.1, 'above the ground');
    nearest = Math.min(nearest, view.distance);
    before = view;
  }
  close(before.pitch, 0.6);
  assert.equal(before.tight, 0);
  assert.ok(nearest > 1.8 && nearest < 2.6, `closer, but clear of her body (${nearest})`);
});

test('a moving release glides to a stop the same way at any frame rate, and a new drag takes over', () => {
  const glide = fps => {
    const motion = fixture();
    motion.flick(-600, 0);
    for (let i = 0; i < fps; i++) motion.camera(1 / fps);
    return motion.camera(0).yaw;
  };
  assert.ok(glide(60) > 0.3 && glide(60) < 0.6);
  assert.ok(Math.abs(glide(30) - glide(144)) < 0.01);
  const motion = fixture();
  motion.flick(-600, 0);
  motion.camera(0.025);
  motion.drag(0, 0);
  const held = motion.camera(0.025).yaw;
  for (let i = 0; i < 20; i++) motion.camera(0.025);
  close(motion.camera(0.025).yaw, held);
});

test('a blocking vehicle never turns the view while the player is turning it, and a drag starts from what is on screen', () => {
  const bus = { type: 'bus', x: 0, z: -2.6, a: 0, width: 1.86, length: 4.15, roofHeight: 9, v: 0 };
  const motion = fixture([bus]);
  let yaw = 0;
  for (let i = 0; i < 60; i++) {
    motion.drag(i % 2 ? 1 : -1, 0);
    yaw += (i % 2 ? -1 : 1) * 0.009;
    close(motion.camera(0.025).yaw, yaw);
  }
  let view;
  for (let i = 0; i < 150; i++) view = motion.camera(0.025);
  assert.ok(Math.abs(view.yaw) > 0.3, 'hands off, it finds a clear side');
  motion.drag(-10, 0);
  assert.ok(Math.abs(motion.camera(0.025).yaw - view.yaw - 0.09) < 0.01, 'no jump back when the drag begins');
});
