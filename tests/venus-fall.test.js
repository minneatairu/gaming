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
function walkOff(roofHeight, { jump = false, gentle = false, options, speed = 0 } = {}) {
  const bus = { type: 'bus', x: 0, z: 0, a: 0, width: 2, length: 5, roofHeight };
  const m = street([bus], options);
  m.gentleFalls = gentle;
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

test('stepping off a parked or slow vehicle is a plain drop, however high', () => {
  for (const [roof, speed] of [[2.4, 0], [2.4, 4.6], [1.3, 6], [.7, 0]]) {
    const { m, fall, slipped } = walkOff(roof, { speed });
    assert.ok(!slipped && !fall && !m.fallen, `${roof} at ${speed}`);
  }
});

test('coming off the roof of a speeding vehicle is a fall, and a jump never is', () => {
  const thrown = walkOff(2.4, { speed: 6 });
  assert.ok(thrown.slipped && thrown.fall?.full && thrown.m.fallen);
  const jumped = walkOff(2.4, { speed: 6, jump: true });
  assert.ok(!jumped.slipped && !jumped.fall && !jumped.m.fallen);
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
  assert.ok(patient > 1.5 && patient < 2.1, `${patient}`);
  assert.ok(eager < 1, `${eager}`);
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

test('every fall moves smoothly, ends standing, and never puts a hand or shoe underground', async () => {
  const { FALLS, GET_UP, fallPoseAt, ankleClearance } = await load;
  const end = GET_UP.at(-1).at;
  for (const kind of Object.keys(FALLS)) {
    let last = fallPoseAt(kind, 0);
    for (let t = 1 / 120; t <= end; t += 1 / 120) {
      const pose = fallPoseAt(kind, t);
      assert.ok(pose.every(Number.isFinite));
      assert.ok(pose[11] > .06 && pose[14] > .06, `${kind} hands at ${t}`);
      assert.ok(Math.abs(pose[1] - last[1]) < .09, `${kind} hips jump at ${t}`);
      last = pose;
    }
    assert.ok(fallPoseAt(kind, end)[1] > 1);
    assert.ok(fallPoseAt(kind, .6)[1] < .35);
  }
  assert.ok(ankleClearance(0) > ankleClearance(2.5));
});
