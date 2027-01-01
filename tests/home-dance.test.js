import test from 'node:test';
import assert from 'node:assert/strict';
import { CYCLE, PHRASE, ROUTINE, TEMPO, danceAt, drumLevel, rounded } from '../public/episode-one/home-dance.js';
import { HOME, ROAM, STAGE, WALKERS, corner, patrol } from '../public/episode-one/home-world.js';

const frames = function* (to, options) { for (let n = 0; n * TEMPO / 3600 < to; n++) yield [n * TEMPO / 3600, danceAt(n * TEMPO / 3600, options)]; };

test('a planted foot never slides, and somebody is always on the floor but for the hop', () => {
  let was = null, high = 0, kicks = 0;
  for (const [beat, pose] of frames(CYCLE * 2)) {
    const [a, b] = pose.feet;
    if (Math.min(a.y, b.y) > 0.02) assert.equal(ROUTINE[Math.floor(beat / PHRASE) % ROUTINE.length].cells[Math.floor(beat % PHRASE / 2)], 'hop');
    pose.feet.forEach((foot, n) => {
      assert.ok(foot.y >= -1e-9);
      high = Math.max(high, foot.y);
      if (foot.z > 0.45) kicks++;
      const old = was?.feet[n];
      if (old && Math.max(foot.y, old.y) < 0.012) assert.ok(Math.hypot(foot.x - old.x, foot.z - old.z) * 60 < 0.15, `slides at ${beat}`);
    });
    was = pose;
  }
  assert.ok(high > 0.35 && kicks > 20, 'and it is legwork');
});

test('the dance flows without a jolt, in every place and round again', () => {
  for (const options of [{ place: 0 }, { place: 2 }, { calm: true }]) {
    let was = null;
    for (const [beat, pose] of frames(CYCLE * 2, options)) {
      if (was) for (const part of ['hips', 'chest', 'head']) for (const key of Object.keys(pose[part]))
        assert.ok(Math.abs(pose[part][key] - was[part][key]) * 60 < 9, `${part} ${key} at ${beat}`);
      if (was && was.turn !== pose.turn) assert.ok(Math.abs(pose.turn - was.turn) < 0.2);
      was = pose;
    }
  }
});

test('they move as one, but for the phrase where each follows the last', () => {
  for (const [beat, first] of frames(CYCLE)) {
    const third = danceAt(beat, { place: 2 }), ripple = ROUTINE[Math.floor(beat / PHRASE)].ripple;
    assert.deepEqual(third.feet, first.feet);
    if (!ripple) assert.deepEqual(third, first);
  }
  assert.ok(danceAt(41.9, { place: 0 }).hips.y < danceAt(41.9, { place: 2 }).hips.y - 0.05);
});

test('the walkers go round their floor, which lies where Venus can reach it', () => {
  assert.ok(Math.hypot(STAGE.x - HOME.x, STAGE.z - HOME.z - 9) + STAGE.room < ROAM.edge);
  for (const spec of WALKERS) {
    const route = spec.route.map(corner), one = { x: route[0][0], z: route[0][1], route, next: 1, heading: 0, speed: 1.8 * spec.pace, turn: spec.turn };
    const reached = new Set();
    for (let i = 0; i < 20 * 120; i++) {
      patrol(one, 1 / 20, [STAGE]);
      reached.add(one.next);
      assert.ok(Math.hypot(one.x - STAGE.x, one.z - STAGE.z) > STAGE.room - 0.2);
    }
    assert.equal(reached.size, route.length, 'nobody gets stuck');
  }
});

test('the drum carries close by, without drowning the rest, and is softer from afar', () => {
  assert.ok(drumLevel(0) >= 1 && rounded(2) * drumLevel(0) < 1, 'it never crackles');
  assert.ok(Math.abs(rounded(0.2) - 0.2) < 0.01);
  assert.ok(drumLevel(9) < drumLevel(2) / 3);
});
