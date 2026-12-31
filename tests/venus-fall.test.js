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

test('walking off a high roof is a fall, and a jump never is', () => {
  const walked = walkOff(2.4);
  assert.ok(walked.slipped && walked.fall?.full && walked.m.fallen);
  const jumped = walkOff(2.4, { jump: true });
  assert.ok(!jumped.slipped && !jumped.fall && !jumped.m.fallen);
});

test('a lower drop is only a stumble, and a small one is nothing', () => {
  const medium = walkOff(1.3);
  assert.equal(medium.fall?.full, false);
  assert.equal(medium.m.fallen, null);
  assert.equal(walkOff(.7).fall, null);
});

test('a fast vehicle throws her even from a low roof', () => {
  const thrown = walkOff(1.3, { speed: 4 });
  assert.equal(thrown.fall?.full, true);
});

test('she stays down, keeps still, then gets up sooner if the player presses something', () => {
  const time = keys => {
    const { m } = walkOff(2.4);
    let frames = 0;
    while (m.fallen && frames < 600) { step(m, keys); frames++; }
    return frames / 60;
  };
  const patient = time([]), eager = time(['forward']);
  assert.ok(patient > 1.5 && patient < 2.1, `${patient}`);
  assert.ok(eager < patient * .75, `${eager}`);
  const { m } = walkOff(2.4);
  for (let i = 0; i < 40; i++) step(m);
  const { x, z } = m.player;
  for (let i = 0; i < 20; i++) step(m, ['forward'], true);
  assert.ok(m.fallen && Math.hypot(m.player.x - x, m.player.z - z) < .02 && !m.airborne);
});

test('reduced motion and tight spaces give a stumble instead', () => {
  assert.equal(walkOff(2.4, { gentle: true }).fall.full, false);
  assert.equal(walkOff(2.4, { options: { clear: x => x < 2 } }).fall.full, false);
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
