import assert from 'node:assert/strict';
import test from 'node:test';
import { BEAT, clockBeat, clockLevel, createClockAudio } from '../public/episode-one/clock-audio.js';

test('a beat is a sharp knock that dies away, and the tock is lower than the tick', () => {
  const rate = 24000, energy = (s, from, to) => s.slice(from * rate, to * rate).reduce((sum, v) => sum + v * v, 0);
  const crossings = s => s.slice(0, .05 * rate).reduce((n, v, i, all) => n + (i && v * all[i - 1] < 0 ? 1 : 0), 0);
  const [tick, tock] = ['tick', 'tock'].map(side => clockBeat(rate, side, () => .5));
  for (const beat of [tick, tock]) {
    assert.ok(beat.every(v => Number.isFinite(v) && Math.abs(v) <= 1));
    assert.ok(energy(beat, 0, .06) > energy(beat, .06, .34) * 8);
    assert.ok(Math.abs(beat.at(-1)) < 1e-6, 'It ends in silence, without a click');
  }
  assert.ok(crossings(tock) < crossings(tick));
  assert.notDeepEqual(clockBeat(rate, 'tick'), clockBeat(rate, 'tick'), 'No two beats match');
});

test('each second plays a tick and then a tock, pressing harder toward zero', () => {
  const started = [], tracked = [], node = () => ({ gain: {}, connect: to => to, disconnect() {}, start(at) { started.push([at, this.buffer]); } });
  const context = { sampleRate: 8000, currentTime: 5, createBufferSource: node, createGain: node,
    createBuffer: (_, length) => { const data = new Float32Array(length); return { getChannelData: () => data }; } };
  const clock = createClockAudio(source => { tracked.push(source); return source; });
  clock.play(context, {}, 10);
  clock.play(context, {}, 9);
  assert.deepEqual(started.map(s => s[0]), [5, 5 + BEAT, 5, 5 + BEAT]);
  assert.equal(new Set(started.map(s => s[1])).size, 4, 'Neighbouring seconds use different takes');
  assert.equal(tracked.length, 4, 'Every beat can be cut off when the game stops');
  for (let second = 10; second > 1; second--) assert.ok(clockLevel(second - 1) > clockLevel(second));
  assert.ok(clockLevel(.5) < .6);
});
