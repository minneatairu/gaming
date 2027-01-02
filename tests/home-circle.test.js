import test from 'node:test';
import assert from 'node:assert/strict';
import { RING, createCompany, createOperator, shotAt } from '../public/episode-one/home-circle.js';
import { CYCLE, TEMPO, danceAt } from '../public/episode-one/home-dance.js';
import { STAGE } from '../public/episode-one/home-world.js';

const apart = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const angle = a => Math.atan2(Math.sin(a), Math.cos(a));
// Where a foot is on the ground, from how she stands and the pose laid on her.
const footprint = ({ x, z, heading, pose }, n) => {
  const s = Math.sin(heading), c = Math.cos(heading), foot = pose.feet[n], out = (n ? -0.2 : 0.2) + foot.x;
  return { x: x - c * out + s * foot.z, z: z + s * out + c * foot.z, y: foot.y };
};
function run(path, seconds, each, options = () => ({})) {
  const company = createCompany({ stage: STAGE });
  for (let i = 0, beat = 0; i < seconds * 60; i++) {
    beat += TEMPO / 3600;
    const [x, z] = path(i / 60), venus = { x, z };
    company.update(beat, 1 / 60, venus, options(i / 60));
    each(company, venus, i / 60);
  }
  return company;
}
const walkIn = t => [STAGE.x - 0.9, STAGE.z - 4.6 + Math.min(t * 1.8, 1.4)];

test('they ring Venus when she comes close, all round her and facing her', () => {
  const places = [];
  run(walkIn, 40, (company, venus, t) => {
    assert.equal(company.ringed, apart(venus, STAGE) < RING.near);
    if (t < 10) return;
    const angles = company.dancers.map(one => Math.atan2(one.x - venus.x, one.z - venus.z)).sort((a, b) => a - b);
    for (let n = 0; n < 3; n++) assert.ok(Math.abs(angle(angles[(n + 1) % 3] - angles[n])) > 1.5, 'spread about her');
    for (const one of company.dancers) {
      assert.ok(Math.abs(apart(one, venus) - RING.radius) < 0.7);
      assert.ok(Math.abs(angle(Math.atan2(venus.x - one.x, venus.z - one.z) - one.heading)) < 0.75, 'facing her');
    }
    places.push(Math.atan2(company.dancers[0].x - venus.x, company.dancers[0].z - venus.z));
  });
  assert.ok(Math.max(...places.map(a => Math.abs(angle(a - places[0])))) > 1.5, 'and go round her');
});

test('their feet stay where they are set down, on the way too, and nobody is walked through', () => {
  const ways = [walkIn, t => [STAGE.x + 1, STAGE.z + 5 - Math.min(t * 1.8, 1.6)], t => [STAGE.x - 0.9 + Math.max(0, Math.min(3, (t - 14) * 1.8)), STAGE.z - 3.2],
    t => [STAGE.x - 0.9, STAGE.z - 3.2 - Math.max(0, (t - 25) * 1.8)]];
  for (const way of ways) {
    let was = null, shuffled = 0;
    run(way, 45, (company, venus, t) => {
      const feet = company.dancers.map(one => [footprint(one, 0), footprint(one, 1)]);
      company.dancers.forEach((one, n) => {
        assert.ok(apart(one, venus) > 1.1, 'never through Venus');
        for (const other of company.dancers) if (other !== one) assert.ok(apart(one, other) > 1.5);
        if (one.moving) shuffled++;
        for (const k of [0, 1]) {
          const foot = feet[n][k], old = was?.[n][k];
          assert.ok(foot.y >= -1e-9 && (!one.moving || Math.hypot(one.pose.feet[k].x, one.pose.feet[k].z) < 0.7));
          if (old && Math.max(foot.y, old.y) < 0.003) assert.ok(apart(foot, old) < 0.01, `slides at ${t}`);
          if (old) assert.ok(apart(foot, old) < 0.13, `jumps at ${t}`);
        }
      });
      was = feet;
    });
    assert.ok(shuffled > 600);
  }
});

test('when she leaves they dance back to their own floor', () => {
  const company = run(t => [STAGE.x - 0.9, STAGE.z - 3.2 - Math.max(0, (t - 12) * 1.8)], 32, () => {});
  assert.equal(company.ringed, false);
  const taken = company.dancers.map(one => STAGE.spots.findIndex(([left, ahead]) => apart(one, {
    x: STAGE.x + left * Math.cos(STAGE.facing) + ahead * Math.sin(STAGE.facing), z: STAGE.z - left * Math.sin(STAGE.facing) + ahead * Math.cos(STAGE.facing) }) < 0.05));
  assert.deepEqual([...taken].sort(), [0, 1, 2]);
  assert.ok(apart(company.floor, STAGE) < 0.05 && Math.abs(company.floor.room - STAGE.room) < 0.05);
});

test('with less motion asked for, they keep their places', () => {
  run(walkIn, 15, company => {
    assert.equal(company.ringed, false);
    assert.ok(company.dancers.every(one => !one.moving));
  }, () => ({ calm: true }));
});

test('they make room while she dances, and the floor others go round changes gently', () => {
  let was = null;
  const company = run(walkIn, 30, ({ floor }) => {
    if (was) assert.ok(apart(floor, was) + Math.abs(floor.room - was.room) < 0.035);
    was = { ...floor };
  }, t => ({ wide: t > 15 }));
  for (const one of company.dancers) assert.ok(apart(one, company.centre) > RING.radius + 0.1);
});

test('the camera stays low, inside the ring, and moves without a jolt', () => {
  let was = null;
  for (let t = 0; t < 120; t += 1 / 60) {
    const shot = shotAt(t);
    assert.ok(Math.hypot(shot.distance, shot.side) < RING.radius && Math.abs(shot.elevation) < 0.2);
    if (was) assert.ok(Math.abs(shot.side - was.side) * 60 < 1, 'from shoulder to shoulder');
    was = shot;
  }
  assert.ok(shotAt(0, 1).lens > shotAt(0, 0).lens && shotAt(0, 1).distance * 1.1 < RING.wide);
});

test('while she dances the camera stays low with all of her in view, on an upright phone too', () => {
  const rad = Math.PI / 180;
  for (const aspect of [16 / 9, 4 / 3, 390 / 844]) for (let t = 0; t < 120; t += 0.1) {
    const { distance, elevation, focus, lens, side } = shotAt(t, 1, aspect), height = focus + Math.sin(elevation) * distance;
    assert.ok(height > 0.15 && height < 0.6, `it is ${height} m up`);
    const away = Math.cos(elevation) * distance, seen = y => Math.abs(Math.atan((y - height) / away) + elevation) / rad;
    assert.ok(seen(0) < lens / 2 && seen(1.9) < lens / 2, 'from her feet to her ears');
    assert.ok((Math.tan(lens / 2 * rad) * aspect) * distance - Math.abs(side) > 0.9, 'and from side to side');
  }
});

test('the camera is carried by the dance, a breath behind it, and never thrown about', () => {
  const operator = createOperator(), sway = { dance: [], camera: [] };
  let was = null, closest = 0;
  for (let beat = 0; beat < CYCLE * 2; beat += TEMPO / 3600) {
    const pose = danceAt(beat), now = { ...operator.update(beat, pose, 1, 1 / 60) };
    sway.dance.push(pose.hips.x); sway.camera.push(now.aside);
    closest = Math.min(closest, now.push);
    assert.ok(Math.abs(now.roll) < 0.1 && Math.abs(now.swing) < 0.3 && now.push > -0.3 && Math.abs(now.lift) < 0.25);
    if (was) for (const key of Object.keys(now)) assert.ok(Math.abs(now[key] - was[key]) * 60 < 1.2, key);
    was = now;
  }
  assert.ok(closest < -0.12, 'it comes in on the kicks');
  const alike = lag => sway.dance.slice(0, -40).reduce((sum, x, i) => sum + x * sway.camera[i + lag], 0);
  const best = [...Array(30).keys()].reduce((a, b) => (alike(b) > alike(a) ? b : a));
  assert.ok(best >= 3 && best <= 15, `it follows ${best} frames behind`);
  operator.reset();
  assert.ok(Object.values(operator.update(0, danceAt(0), 0, 1 / 60)).every(value => value === 0), 'and is still when asked to be');
});
