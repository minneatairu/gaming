const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const create = new Function(fs.readFileSync('public/episode-one/street-player.js', 'utf8').replace('export function', 'return function'))();
const load = import('../public/episode-one/venus-fall.js');

function street(traffic, options = {}) {
  const motion = create({
    player: {}, vehicles: () => traffic, cargoIndex: () => -1, humpHeight: () => 0, humpVehicleHeight: () => 0,
    pedRadius: () => .6, pedClearance(v, x, z, a, px, pz) {
      const u = Math.abs(px - x) - v.width / 2, w = Math.abs(pz - z) - v.length / 2;
      return Math.hypot(Math.max(0, u), Math.max(0, w)) + Math.min(0, Math.max(u, w)) - .6;
    },
    clear: () => true, roofBoxes: [], cameraObstacles: [], ...options,
  });
  motion.reset(0, 0);
  return motion;
}
const step = (m, keys = [], jump = false) => m.step(1 / 60, new Set(keys), jump, 1.7);
// Stand her on a vehicle, walk her off its side, and report how she arrives.
function walkOff(roofHeight, { jump = false, gentle = false, options, speed = 0, mishaps = false } = {}) {
  const bus = { type: 'bus', x: 0, z: 0, a: 0, width: 2, length: 5, roofHeight };
  const m = street([bus], options);
  m.gentleFalls = gentle;
  m.mishaps = mishaps;
  Object.assign(m.player, { x: 0, z: 0, y: roofHeight + .3, vy: 0 });
  const drive = () => { bus.z -= speed / 60; };
  for (let i = 0; i < 60; i++) { drive(); step(m); }
  assert.ok(m.player.ride, 'she starts on the roof');
  let result, slipped = false;
  for (let i = 0; i < 240; i++) {
    drive();
    result = step(m, ['right'], jump && i === 20);
    slipped ||= Boolean(m.slip);
    if (!m.player.ride && !m.airborne) break;
  }
  return { m, fall: result.fall, slipped };
}

test('dropping off something high without jumping is a fall, and a low step off is not', () => {
  const high = walkOff(2.4);
  assert.ok(high.slipped && high.fall?.full && high.fall.kind !== 'thrown' && high.m.fallen);
  for (const roof of [1.3, .7]) {
    const { m, fall, slipped } = walkOff(roof, { speed: 6 });
    assert.ok(!slipped && !fall && !m.fallen, `${roof}`);
  }
});

test('a low step off can turn her ankle, when the street is allowed to trip her', () => {
  const unlucky = walkOff(1.3, { mishaps: true, options: { random: () => 0 } });
  assert.equal(unlucky.fall?.kind, 'misstep');
  assert.ok(unlucky.fall.full);
  assert.ok(!walkOff(1.3, { mishaps: true, options: { random: () => .99 } }).fall);
});

test('a speeding roof throws her rolling, and a jump is never a fall', () => {
  const thrown = walkOff(2.4, { speed: 6 });
  assert.equal(thrown.fall?.kind, 'thrown');
  assert.ok(thrown.fall.full && thrown.m.fallen);
  const jumped = walkOff(2.4, { speed: 6, jump: true });
  assert.ok(!jumped.slipped && !jumped.fall && !jumped.m.fallen);
});

// Runs her along open ground and gathers every time she loses her footing.
function run({ seconds = 5, keys = () => ['forward', 'shift'], mishaps = true, traffic = [], ...options }) {
  const m = street(traffic, options), falls = [];
  m.mishaps = mishaps;
  for (let i = 0; i < seconds * 60; i++) { const { fall } = step(m, keys(i / 60)); if (fall) falls.push({ ...fall, at: i / 60 }); }
  return { m, falls };
}
const seeded = (seed = 7) => () => (seed = (seed * 16807) % 2147483647) / 2147483647;

test('kerbs, sudden turns and vehicles each bring her down their own way', () => {
  const kerb = height => (x, z) => (z > 2 ? height : 0);
  const first = options => run({ random: () => .001, seconds: 2, ...options }).falls[0]?.kind;
  const unlucky = { random: () => .1 }; // Too lucky to trip over nothing.
  assert.equal(first({ ...unlucky, humpHeight: kerb(.15) }), 'trip');
  assert.equal(first({ ...unlucky, humpHeight: (x, z) => (z > 2 ? 0 : .15) }), 'misstep');
  assert.equal(first({ ...unlucky, keys: t => (t < 1 ? ['forward', 'shift'] : ['backward', 'shift']) }), 'slip');
  const wall = { type: 'bus', x: 0, z: 5, a: 0, width: 6, length: 2, roofHeight: 2.4 };
  assert.equal(first({ ...unlucky, traffic: [wall], seconds: 3 }), 'backward');
  assert.equal(first({ ...unlucky }), undefined);
});

test('running in heels trips her now and then, walking hardly ever, and never when it is not allowed', () => {
  const falls = Array.from({ length: 6 }, (_, i) => run({ seconds: 300, random: seeded(i + 1) }).falls).flat();
  const down = falls.filter(fall => fall.full);
  assert.ok(falls.length > 10 && falls.length < 70, `${falls.length} in half an hour`);
  assert.ok(down.length && down.length < falls.length && new Set(down.map(fall => fall.kind)).size > 1);
  assert.equal(run({ seconds: 300, keys: () => ['forward'], random: seeded() }).falls.length, 0);
  assert.equal(run({ seconds: 120, mishaps: false, random: () => 0 }).falls.length, 0);
});

test('she does not fall again soon after', () => {
  const traffic = [], m = street(traffic);
  const again = () => {
    const bus = { type: 'bus', x: m.player.x, z: m.player.z, a: 0, width: 2, length: 5, roofHeight: 2.4 };
    traffic.splice(0, 1, bus);
    Object.assign(m.player, { y: 2.7, vy: 0 });
    const drive = () => { bus.z -= 6 / 60; };
    for (let i = 0; i < 60; i++) { drive(); step(m); }
    assert.ok(m.player.ride);
    for (let i = 0; i < 240; i++) { drive(); const { fall } = step(m, ['right']); if (!m.player.ride && !m.airborne) return Boolean(fall?.full); }
  };
  assert.equal(again(), true);
  for (let i = 0; i < 180; i++) step(m);
  assert.equal(again(), false);
  for (let i = 0; i < 60 * 46; i++) step(m);
  assert.equal(again(), true);
});

test('she stays down, keeps still, then gets up sooner if the player presses something', () => {
  const time = keys => {
    const { m } = walkOff(2.4, { speed: 6 });
    let frames = 0;
    while (m.fallen && frames < 600) { step(m, keys); frames++; }
    return frames / 60;
  };
  const patient = time([]), eager = time(['forward']);
  assert.ok(patient > 1.5 && patient < 3.5, `${patient}`);
  assert.ok(eager < 1.45, `${eager}`);
  const { m } = walkOff(2.4, { speed: 6 });
  for (let i = 0; i < 40; i++) step(m);
  const { x, z } = m.player;
  for (let i = 0; i < 12; i++) step(m, ['forward'], true);
  assert.ok(m.fallen && Math.hypot(m.player.x - x, m.player.z - z) < .02 && !m.airborne);
});

test('reduced motion and tight spaces give a stumble instead', () => {
  assert.equal(walkOff(2.4, { speed: 6, gentle: true }).fall.full, false);
  assert.equal(walkOff(2.4, { speed: 6, options: { clear: x => x < 2 } }).fall.full, false);
});

test('every fall moves smoothly, ends standing when she can walk, and never puts a hand or shoe underground', async () => {
  const { FALLS, GET_UPS, fallPoseAt, ankleClearance } = await load;
  const source = fs.readFileSync('public/episode-one/street-player.js', 'utf8');
  const downTime = Object.fromEntries([...source.match(/DOWN_TIME = \{(.*?)\}/)[1].matchAll(/(\w+): ([\d.]+)/g)].map(([, kind, time]) => [kind, +time]));
  assert.deepEqual(Object.keys(downTime).sort(), Object.keys(FALLS).sort());
  const lying = new Set();
  for (const kind of Object.keys(FALLS)) {
    const end = [...FALLS[kind], ...GET_UPS[kind]].at(-1).at;
    assert.ok(Math.abs(end - downTime[kind]) < .005, `${kind} lets her go at ${downTime[kind]} and ends at ${end}`);
    let last = fallPoseAt(kind, 0);
    for (let t = 1 / 120; t <= end; t += 1 / 120) {
      const pose = fallPoseAt(kind, t);
      assert.ok(pose.every(Number.isFinite));
      assert.ok(pose[11] > .06 && pose[14] > .06, `${kind} hands at ${t}`);
      assert.ok(Math.abs(pose[1] - last[1]) < .09, `${kind} hips jump at ${t}`);
      last = pose;
    }
    assert.ok(fallPoseAt(kind, end)[1] > 1);
    if (kind !== 'stumble') {
      assert.ok(fallPoseAt(kind, .6)[1] < .5, `${kind} goes down`);
      lying.add(fallPoseAt(kind, .7).map(n => n.toFixed(1)).join());
    } else assert.ok(fallPoseAt(kind, .3)[1] > .9, 'she keeps her feet');
  }
  assert.ok(lying.size >= 7, 'she does not always end up the same way');
  assert.ok(ankleClearance(0) > ankleClearance(2.5));
});

test('getting up, a planted shoe stays put, every step is lifted, and she rises without stopping', async () => {
  const { FALLS, GET_UPS, fallPoseAt, ankleClearance } = await load;
  for (const kind of Object.keys(FALLS)) {
    const keys = GET_UPS[kind];
    if (!keys.length) continue;
    const end = keys.at(-1).at;
    let last = fallPoseAt(kind, keys[0].at), slid = [0, 0], up = false;
    for (let t = keys[0].at + 1 / 120; t <= end; t += 1 / 120) {
      const pose = fallPoseAt(kind, t);
      [16, 19].forEach((n, i) => {
        if (pose[n + 1] < ankleClearance(pose[22 + i]) + .012) slid[i] += Math.hypot(pose[n] - last[n], pose[n + 2] - last[n + 2]);
      });
      up ||= pose[1] > .56;
      if (up && pose[1] < 1.1) assert.ok(pose[1] >= last[1] - 1e-4, `${kind} sinks back at ${t}`);
      last = pose;
    }
    assert.ok(Math.max(...slid) < .3, `${kind} slides ${slid.map(n => n.toFixed(2))}`);
    assert.ok(Math.abs(last[18]) < .12 && Math.abs(last[21]) < .12 && Math.abs(last[2]) < .05, `${kind} ends where she stood`);
  }
});
