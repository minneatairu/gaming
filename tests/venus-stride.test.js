import test from 'node:test';
import assert from 'node:assert/strict';
import { createStrideWeight } from '../public/episode-one/venus-stride.js';

function play(phases, yaw = 0, reducedMotion = false) {
  const weight = createStrideWeight(), frames = [];
  for (const [seconds, x, z] of phases) {
    for (let t = 0; t < seconds; t += 1 / 60) frames.push(weight.step(1 / 60, { x, z, yaw, reducedMotion }));
  }
  return { last: frames.at(-1), leans: frames.map(f => f.lean), rolls: frames.map(f => f.roll) };
}

test('she leans into a start, back from a stop, and stands upright in between', () => {
  const start = play([[1.5, 0, 4]]);
  assert.ok(Math.max(...start.leans) > .08 && Math.abs(start.last.lean) < .01);
  const stop = play([[1.5, 0, 4], [1.5, 0, 0]]);
  assert.ok(Math.min(...stop.leans) < -.08 && Math.abs(stop.last.lean) < .01);
  assert.ok(Math.max(...play([[1, 0, 1.7]]).leans) < Math.max(...start.leans) * .6, 'a walk leans less than a sprint');
});

test('she leans toward the inside of a turn, whichever way she faces', () => {
  const turn = play([[1, 0, 4], [.4, 4, 0]]);
  assert.ok(Math.max(...turn.rolls) > .05);
  const facing = play([[1, 4, 0], [.4, 0, -4]], Math.PI / 2);
  assert.ok(Math.max(...facing.rolls) > .05);
  assert.ok(Math.max(...play([[1, 0, 4], [.4, 4, 0]], 0, true).rolls) < Math.max(...turn.rolls) * .5, 'reduced motion');
});

test('her sprint is unhurried, with arms that swing past her hips instead of hanging out in front', async () => {
  const { RUN_CADENCE, armSwing } = await import('../public/episode-one/venus-jump-pose.js');
  assert.ok(RUN_CADENCE <= 1.6, 'at most about three steps a second');
  const swing = Array.from({ length: 48 }, (_, i) => armSwing(i / 48));
  // Where the hand is, forward of the shoulder, for an arm of two equal halves.
  const hands = swing.map(a => Math.sin(a.upper) + Math.sin(a.lower));
  assert.ok(Math.min(...hands) < -.4 && Math.max(...hands) > .9);
  assert.ok(swing.every(a => a.lower > a.upper && a.lower < 1.7), 'the elbow only bends forward, and never lifts the hand high');
  const jump = Math.max(...hands.map((n, i) => Math.abs(n - hands[(i + 1) % hands.length])));
  assert.ok(jump < .2, 'no snap as the cycle repeats');
});
