import test from 'node:test';
import assert from 'node:assert/strict';
import { bearing, createGaze } from '../public/episode-one/home-gaze.js';

const near = (a, b, by = 1e-6) => assert.ok(Math.abs(a - b) <= by, `${a} is not ${b}`);
const settle = (gaze, sights, seconds = 1.4) => { for (let t = 0; t < seconds; t += 1 / 60) gaze.update(1 / 60, sights); };

test('a point above and to her left is a turn left and a look up', () => {
  const { yaw, pitch } = bearing({ x: 1, y: 1, z: 1 });
  near(yaw, Math.PI / 4);
  assert.ok(pitch < 0);
});

test('she looks up at something tall, as far as her neck allows', () => {
  const gaze = createGaze({ random: () => 0.5 });
  settle(gaze, [{ id: 'tall', yaw: 0.5, pitch: -1.2, away: 3, pull: 3 }]);
  near(gaze.yaw, 0.5, 0.08);
  near(gaze.pitch, -0.6, 0.06);
});

test('she does not stare at one thing for ever, or turn to what is behind her', () => {
  const gaze = createGaze({ random: () => 0.5 }), seen = new Set();
  const sights = [{ id: 'a', yaw: 0.4, pitch: 0, away: 3, pull: 1 }, { id: 'b', yaw: -0.4, pitch: 0, away: 3, pull: 1 }, { id: 'behind', yaw: 3, pitch: 0, away: 1, pull: 9 }];
  for (let t = 0; t < 20; t += 1 / 60) { gaze.update(1 / 60, sights); seen.add(gaze.target); }
  assert.deepEqual([...seen].sort(), ['a', 'b']);
});

test('her head never snaps round, even when what she watches vanishes', () => {
  const gaze = createGaze({ random: () => 0.5 });
  let before = 0;
  for (let i = 0; i < 400; i++) {
    gaze.update(1 / 60, i < 150 ? [{ id: 'a', yaw: 1, pitch: 0, away: 2, pull: 2 }] : i < 260 ? [{ id: 'b', yaw: -1, pitch: 0, away: 2, pull: 2 }] : []);
    assert.ok(Math.abs(gaze.yaw - before) < 0.06);
    before = gaze.yaw;
  }
  near(gaze.yaw, 0, 0.08);
});
