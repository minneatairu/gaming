import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { armThickness, createRingStack, diamondCutRing, PER_ARM, WIRE } from '../public/episode-one/bangles.js';
import { bangleRing, createBangleAudio } from '../public/episode-one/bangle-audio.js';

const seeded = (seed = 7) => () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const DOWN = [[0, 1.4, 0], [.02, 1.13, .02]];
const run = (stack, pose, seconds, pull, each = () => {}) => {
  let knocks = 0;
  for (let i = 0; i < seconds * 60; i++) {
    const [elbow, wrist] = typeof pose === 'function' ? pose(i / 60) : pose;
    knocks += stack.update(elbow, wrist, 1 / 60, pull).length;
    each(stack.rings, elbow, wrist);
  }
  return knocks;
};

test('five bangles hang at her hand and fall silent when she stands still', () => {
  const stack = createRingStack({ random: seeded() });
  assert.equal(stack.rings.length, PER_ARM);
  run(stack, DOWN, 2);
  assert.ok(stack.rings.at(-1).along > .25, 'the last ring rests by her hand');
  assert.equal(run(stack, DOWN, 3), 0);
});

test('they run back toward her elbow when she lifts her hand', () => {
  const stack = createRingStack({ random: seeded() });
  run(stack, DOWN, 1);
  const hanging = stack.rings[0].along;
  run(stack, [[0, 1.4, 0], [.02, 1.67, .02]], 2);
  assert.ok(stack.rings[0].along < hanging - .05);
});

test('a swinging arm makes them knock, and a hard swing more than a soft one', () => {
  const swing = (wide, quick) => t => {
    const a = Math.sin(t * quick) * wide;
    return [[0, 1.4, 0], [0, 1.4 - .27 * Math.cos(a), .27 * Math.sin(a)]];
  };
  const soft = createRingStack({ random: seeded() }), hard = createRingStack({ random: seeded() });
  const gentle = run(soft, swing(.15, 3), 3), rough = run(hard, swing(1.3, 9), 3);
  assert.ok(rough > 10 && rough > gentle * 3, `${rough} against ${gentle}`);
});

test('they stay in order on her arm and never pass through each other or her skin', () => {
  const stack = createRingStack({ random: seeded(31) });
  const wild = t => [[Math.sin(t * 11) * .2, 1.4, 0], [Math.sin(t * 11) * .2 + .2 * Math.sin(t * 7), 1.4 - .2 * Math.cos(t * 7), .17]];
  run(stack, wild, 6, [0, -13, 0], (rings, elbow, wrist) => {
    const reach = wrist.map((v, k) => v - elbow[k]), length = Math.hypot(...reach), axis = reach.map(v => v / length);
    rings.forEach((ring, i) => {
      if (i) assert.ok(ring.along - rings[i - 1].along > WIRE * 2 - 1e-4, 'rings overlap');
      const from = ring.at.map((v, k) => v - elbow[k]), along = from.reduce((sum, v, k) => sum + v * axis[k], 0);
      const off = Math.hypot(...from.map((v, k) => v - axis[k] * along));
      assert.ok(off + armThickness(ring.along / length) <= ring.radius + .003, 'a ring cuts into her arm');
    });
  });
});

test('a pause carries them along without moving or sounding them', () => {
  const stack = createRingStack({ random: seeded() });
  run(stack, DOWN, 1);
  const before = stack.rings.map(ring => ring.along);
  assert.equal(stack.update(...DOWN, 0).length, 0);
  assert.deepEqual(stack.rings.map(ring => ring.along), before);
});

test('each jingle is short, bright and made once, and a shake never piles up', () => {
  const samples = bangleRing(48000, 3400, seeded());
  assert.ok(samples.every(v => Math.abs(v) <= 1));
  assert.ok(Math.abs(samples.at(-1)) < .001 && samples.length < 48000 * .3);
  let started = 0, buffers = 0;
  const node = extra => ({ connect(next) { return next; }, disconnect() {}, ...extra });
  const context = {
    state: 'running', currentTime: 1, sampleRate: 8000,
    createBuffer: (_, length) => (buffers++, { getChannelData: () => new Float32Array(length) }),
    createBufferSource: () => node({ playbackRate: {}, start() { started++; } }),
    createGain: () => node({ gain: {} }),
  };
  let enabled = true;
  const play = createBangleAudio(() => ({ context, output: {}, enabled }), { random: seeded() });
  const shake = Array.from({ length: 10 }, (_, i) => [i, 1 + i / 10]);
  assert.equal(play(shake), 3);
  assert.equal(play(shake), 0, 'the same instant stays one jingle');
  context.currentTime = 1.5;
  assert.equal(play(shake), 3);
  assert.equal(buffers, 3, 'recordings are reused');
  enabled = false;
  context.currentTime = 3;
  assert.equal(play(shake), 0);
  assert.equal(started, 6);
});

test('the diamond cut has flat faces pointing outward, stays as thin and stays light', () => {
  const ring = diamondCutRing(THREE, .0565, WIRE), at = ring.attributes.position, normal = ring.attributes.normal;
  assert.ok(at.count / 3 * PER_ARM * 2 < 8000);
  for (let i = 0; i < at.count; i += 3) {
    const middle = [0, 1, 2].map(k => (at.array[i * 3 + k] + at.array[i * 3 + 3 + k] + at.array[i * 3 + 6 + k]) / 3);
    const flat = Math.hypot(middle[0], middle[1]), core = [middle[0] / flat * .0565, middle[1] / flat * .0565, 0];
    const n = [normal.getX(i), normal.getY(i), normal.getZ(i)];
    assert.ok(n.reduce((sum, v, k) => sum + v * (middle[k] - core[k]), 0) > 0, 'a face looks inward');
    for (let k = 0; k < 3; k++) assert.equal(normal.array[i * 3 + k], normal.array[i * 3 + 6 + k]);
    assert.ok(Math.hypot(...middle.map((v, k) => v - core[k])) < WIRE);
  }
});
