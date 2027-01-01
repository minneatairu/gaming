import assert from 'node:assert/strict';
import test from 'node:test';
import { CROWD, SIDES, createCrowd, sideAt } from '../public/episode-one/home-crowd.js';
import { MEMBERS, STAGE, WALKERS, corner, frontRow, patrol, takePlace, walkOn } from '../public/episode-one/home-world.js';

const seeded = (n = 7) => () => (n = (n * 16807) % 2147483647) / 2147483647;
const venus = { x: 600, z: 9 }, camera = { x: 602.2, z: 9 };
const run = (crowd, seconds, each = () => {}) => { for (let t = 0; t < seconds; t += 1 / 30) { crowd.update(1 / 30, venus, camera, 0.4); each(t); } };
const out = one => Math.hypot(one.x - venus.x, one.z - venus.z);

test('they arrive on foot out of the mist, a few and then many, and turn to watch', () => {
  const crowd = createCrowd({ random: seeded() }), counts = {}, there = {}, was = new Map(), near = t => there[t];
  crowd.start(venus);
  let walked = 0;
  run(crowd, 42, t => {
    counts[Math.round(t)] = crowd.watchers.length;
    there[Math.round(t)] = crowd.watchers.filter(one => Math.hypot(one.toX - one.x, one.toZ - one.z) < 1.2).length;
    for (const one of crowd.watchers) {
      const before = was.get(one);
      if (before) assert.ok(Math.hypot(one.x - before.x, one.z - before.z) * 30 < 5, 'nobody jumps');
      else assert.ok(out(one) > 14, 'nobody appears close by');
      if (one.speed > 1 && one.go > 0.9) walked++;
      was.set(one, { x: one.x, z: one.z });
    }
  });
  assert.ok(counts[1] >= 5 && counts[1] < 45 && counts[3] > 50 && counts[3] < 130, JSON.stringify(counts));
  assert.equal(counts[8], CROWD.count, 'nobody waits long for them');
  assert.ok(near(10) > CROWD.count * 0.8, `${near(10)} are there after ten seconds`);
  assert.ok(walked > 1000);
  const settled = crowd.watchers.filter(one => one.go < 0.05);
  assert.ok(settled.length > CROWD.count * 0.9, `${settled.length} have settled`);
  for (const one of settled) {
    const off = Math.atan2(venus.x - one.x, venus.z - one.z) - one.heading;
    assert.ok(Math.cos(off) > 0.9, 'she watches the dance');
  }
});

test('they leave the dance and the camera room, and do not stand in one another', () => {
  const crowd = createCrowd({ random: seeded(23) });
  crowd.start(venus);
  run(crowd, 45);
  for (const one of crowd.watchers) {
    assert.ok(out(one) > 5.2);
    for (const other of crowd.watchers) if (other !== one) assert.ok(Math.hypot(one.x - other.x, one.z - other.z) > 0.45);
  }
});

test('when the dance is over they wander off into the mist, and come back if it starts again', () => {
  const crowd = createCrowd({ random: seeded(5) });
  crowd.start(venus); run(crowd, 30);
  crowd.stop(); run(crowd, 4);
  assert.ok(crowd.watchers.length > CROWD.count / 2, 'they linger');
  crowd.start(venus); run(crowd, 40);
  assert.equal(crowd.watchers.length, CROWD.count);
  crowd.stop(); run(crowd, 25);
  assert.equal(crowd.watchers.length, 0);
});

test('nobody slides backwards, spins or blinks out as they leave', () => {
  const crowd = createCrowd({ random: seeded(11) });
  crowd.start(venus); run(crowd, 20);
  crowd.stop();
  let sliding = 0, all = 0, was = new Map();
  for (let t = 0; t < 30; t += 1 / 60) {
    const before = [...crowd.watchers];
    crowd.update(1 / 60, venus, camera, 0.4);
    for (const one of crowd.watchers) {
      all++;
      if (one.speed > 0.4 && Math.cos(Math.atan2(one.vx, one.vz) - one.heading) < 0) sliding++;
      assert.ok(Math.abs(one.turning) <= 2.61);
      was.set(one, one.shown);
    }
    for (const one of before) if (!crowd.watchers.includes(one)) assert.ok(was.get(one) < 0.03, 'the mist has already taken her');
  }
  assert.ok(sliding / all < 0.005, `${sliding} of ${all}`);
  assert.equal(crowd.watchers.length, 0);
});

test('a shape is found for every side she is seen from, without a jump anywhere round', () => {
  const end = n => SIDES[n] * Math.PI / 180;
  for (let degrees = -360; degrees <= 360; degrees += 1) {
    const angle = degrees * Math.PI / 180, [side, to, next] = sideAt(angle);
    const gap = Math.atan2(Math.sin(end(to) - end(side)), Math.cos(end(to) - end(side)));
    assert.ok(gap > 0 && gap < 0.3);
    assert.ok(Math.cos(end(side) + gap * next - angle) > 1 - 1e-9);
  }
});

test('everyone on patrol stops for the dance, takes a place of her own in front and watches, then walks on', () => {
  for (let start = 8; start < 70; start += 3) { // They have been walking for eight seconds when Venus steps in.
    const everyone = [...WALKERS, ...MEMBERS].map(spec => {
      const route = spec.route.map(corner), [[x, z], [nx, nz]] = route;
      const one = { x, z, route, next: 1, heading: Math.atan2(nx - x, nz - z), speed: 1.8 * spec.pace, turn: spec.turn, go: 1 };
      for (let t = 0; t < start; t += 0.05) patrol(one, 0.05, [STAGE]);
      return one;
    });
    const centre = { x: STAGE.x, z: STAGE.z }, step = (each, seconds) => {
      for (let t = 0; t < seconds; t += 1 / 60) for (const one of everyone) {
        const { x, z, heading } = one;
        each(one);
        const went = Math.hypot(one.x - x, one.z - z), turned = Math.atan2(Math.sin(one.heading - heading), Math.cos(one.heading - heading));
        assert.ok(went < 0.09 && Math.abs(turned) < 0.13, `no jumps: ${went} ${turned}`);
        if (one.turning || one.linger > 0) assert.equal(went, 0, 'she turns before she goes');
      }
    };
    frontRow(everyone, centre);
    step(one => takePlace(one, 1 / 60, centre, [STAGE]), 14);
    for (const one of everyone) {
      assert.equal(one.go, 0, 'she has stopped');
      assert.ok(Math.abs(Math.hypot(one.x - centre.x, one.z - centre.z) - CROWD.front) < 0.35);
      assert.ok(Math.cos(Math.atan2(centre.x - one.x, centre.z - one.z) - one.heading) > 0.99, 'facing the dance');
      for (const other of everyone) if (other !== one) assert.ok(Math.hypot(one.x - other.x, one.z - other.z) > 1.5, 'with room between them');
    }
    everyone.forEach((one, n) => Object.assign(one, { watching: null, linger: 0.3 + n * 0.2, turning: true }));
    step(one => walkOn(one, 1 / 60, [STAGE]), 8);
    for (const one of everyone) assert.ok(one.go === 1 && !one.turning, 'and is on her way again');
  }
});
