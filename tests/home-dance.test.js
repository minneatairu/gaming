import test from 'node:test';
import assert from 'node:assert/strict';
import { CYCLE, PHRASE, STYLES, TEMPO, createSet, danceAt, styleAt } from '../public/episode-one/home-dance.js';
import { LEGWORK } from '../public/episode-one/home-legwork.js';
import { HOME, ROAM, STAGE, WALKERS, corner, patrol } from '../public/episode-one/home-world.js';

const STEP = TEMPO / 3600;
const smooth = (pose, was, where) => {
  for (const part of ['hips', 'chest', 'head']) for (const key of Object.keys(pose[part]))
    assert.ok(Math.abs(pose[part][key] - was[part][key]) * 60 < 9, `${part} ${key} ${where}`);
  pose.feet.forEach((foot, n) => { for (const key of ['x', 'y', 'z']) assert.ok(Math.abs(foot[key] - was.feet[n][key]) * 60 < 9, `foot ${key} ${where}`); });
};

test('every style is legwork: feet are lifted, set down again, and never slide where they stand', () => {
  assert.equal(new Set(STYLES.map(({ key }) => key)).size, 6);
  LEGWORK.forEach(({ key, beats, rows }, style) => {
    assert.equal(rows.length, beats * 12);
    assert.ok(rows.every(row => row.length === 22));
    const high = [0, 0], planted = [0, 0];
    let was = null;
    for (let beat = 0; beat < beats * 2; beat += STEP) {
      const pose = styleAt(style, beat);
      pose.feet.forEach((foot, n) => {
        assert.ok(foot.y >= -1e-9);
        high[n] = Math.max(high[n], foot.y);
        const old = was?.feet[n];
        if (old && Math.max(foot.y, old.y) < 0.004) { planted[n]++; assert.ok(Math.hypot(foot.x - old.x, foot.z - old.z) * 60 < 0.5, `${key} slides at ${beat}`); }
      });
      if (was) smooth(pose, was, `in ${key} at ${beat}`);
      was = pose;
    }
    for (const n of [0, 1]) assert.ok(high[n] > 0.04 && planted[n] * STEP > beats * 2 * 0.15, `${key} ${high} ${planted}`);
  });
});

test('left alone they dance each style in turn, without a jolt', () => {
  const seen = new Set(), set = createSet();
  let was = null;
  for (let beat = 0; beat < CYCLE * 2; beat += STEP) {
    seen.add(set.at(beat).style);
    const pose = danceAt(beat, { set });
    if (was) smooth(pose, was, `at ${beat}`);
    was = pose;
  }
  assert.equal(seen.size, STYLES.length);
});

test('moves that are picked are kept, however fast they are picked, until she lets them go', () => {
  const set = createSet();
  const picks = new Map([[100, [2]], [110, [4]], [118, [0]], [300, [0]], [420, [5]], [7.9 / STEP | 0, [3]], [900, null], [1100, [1, 4, 2]], [1130, [4, 2]]]);
  let was = null, changes = [];
  for (let n = 0; n < 4200; n++) {
    const beat = n * STEP;
    if (picks.has(n)) set.pick(picks.get(n), beat, picks.get(n)?.[0]);
    const pose = danceAt(beat, { set }), { style } = set.at(beat);
    if (was) smooth(pose, was, `at ${beat}`);
    was = pose;
    if (n === 250 || n === 340) assert.equal(style, 0);
    if (n === 880) assert.equal(style, 5);
    if (n > 1200 && changes.at(-1)?.style !== style) changes.push({ style, beat });
  }
  const order = changes.map(({ style }) => style).join('');
  assert.match('424242424242', new RegExp(`^${order}`), `only her two moves, in turn: ${order}`);
  assert.ok(order.length > 4);
  for (let n = 2; n < changes.length; n++) assert.ok(Math.abs(changes[n].beat - changes[n - 1].beat - PHRASE) < STEP * 2, 'a phrase each');
  set.pick([99], 99);
  assert.equal(set.picked, null);
});

test('a new move is gone into at once and lasts long enough to see, and taking another out does not disturb it', () => {
  for (const beat of [9, 12.5, 15.8]) {
    const set = createSet();
    set.pick([3], beat, 3);
    set.pick([3, 5], beat + 20, 5);
    assert.equal(set.at(beat + 20.1).style, 5);
    assert.equal(set.at(beat + 23.9).style, 5);
    set.pick([5], beat + 23);
    for (let later = 23; later < 60; later += 0.5) assert.equal(set.at(beat + later).style, 5);
    set.pick(null, beat + 60);
    assert.equal(set.at(beat + 60).style, 5, 'left to themselves they go on from there');
    const seen = new Set();
    for (let later = 60; later < 60 + CYCLE; later += 1) seen.add(set.at(beat + later).style);
    assert.equal(seen.size, STYLES.length);
  }
});

test('asked to keep still, they only shuffle a little', () => {
  for (let beat = 0; beat < 8; beat += STEP) {
    const { feet, hips } = danceAt(beat, { calm: true });
    for (const foot of feet) assert.ok(foot.y < 0.12);
    assert.ok(Math.abs(hips.x) < 0.12);
  }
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
