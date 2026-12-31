import test from 'node:test';
import assert from 'node:assert/strict';
import { createRadioTone, fillCrackle, fillHiss } from '../public/episode-one/radio-tone.js';

function seeded(seed = 7) {
  return () => (seed = (seed * 16807) % 2147483647) / 2147483647;
}

function fakeContext() {
  const param = value => ({ value, cancelScheduledValues() {}, setTargetAtTime(next) { this.value = next; } });
  const live = new Set();
  let buffers = 0;
  const node = extra => ({ connect(to) { return to; }, disconnect() {}, ...extra });
  const source = extra => {
    const item = node({ start() { live.add(item); }, stop() { live.delete(item); }, ...extra });
    return item;
  };
  return {
    live, get buffers() { return buffers; }, currentTime: 0, sampleRate: 8000, destination: node(),
    createGain: () => node({ gain: param(1) }),
    createBiquadFilter: () => node({ frequency: param(0), Q: param(0), gain: param(0) }),
    createWaveShaper: () => node({}),
    createOscillator: () => source({ frequency: param(0) }),
    createBufferSource: () => source({}),
    createBuffer(_channels, length, rate) {
      buffers++;
      const data = new Float32Array(length);
      return { duration: length / rate, getChannelData: () => data };
    },
  };
}

test('synthesized hiss loops without a click and crackle is sparse and bounded', () => {
  const hiss = new Float32Array(24000);
  const end = fillHiss(hiss, seeded());
  assert.ok(end > 20000 && end < hiss.length);
  assert.ok(hiss.every(Number.isFinite));
  const crackle = new Float32Array(40000);
  fillCrackle(crackle, 8000, seeded());
  assert.ok(crackle.every(value => Math.abs(value) <= 1));
  assert.ok(crackle.some(value => Math.abs(value) > 0.1));
  const quiet = crackle.filter(value => Math.abs(value) < 0.001).length / crackle.length;
  assert.ok(quiet > 0.6, 'most of the crackle loop is silence between pops');
});

test('noise loops run only around broadcasts and are synthesized once', t => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const ctx = fakeContext();
  const tone = createRadioTone(ctx, { random: seeded() });
  assert.equal(ctx.live.size, 0);
  tone.start();
  assert.ok(ctx.live.size > 0);
  tone.stop({ signOff: true });
  t.mock.timers.tick(2000);
  assert.equal(ctx.live.size, 0);
  tone.start();
  assert.ok(ctx.live.size > 0);
  assert.equal(ctx.buffers, 2);
});

test('muting or disabling the effect starts no static', () => {
  const ctx = fakeContext();
  const tone = createRadioTone(ctx, { random: seeded() });
  tone.setLevel(0);
  tone.tuneIn();
  assert.equal(ctx.live.size, 0);
  tone.setLevel(1);
  tone.setEnabled(false);
  tone.tuneIn();
  tone.start();
  assert.equal(ctx.live.size, 0);
  tone.setEnabled(true);
  assert.ok(ctx.live.size > 0, 'turning it on mid-broadcast brings the static in');
});

test('browsers without the needed Web Audio nodes keep the plain voice', () => {
  assert.equal(createRadioTone({}), null);
});

test('background static runs through gameplay and blackouts, and stops for pauses', t => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const ctx = fakeContext();
  const tone = createRadioTone(ctx, { random: seeded() });
  const quietAfter = (...state) => { tone.follow(...state); t.mock.timers.tick(2000); return ctx.live.size === 0; };
  assert.equal(quietAfter(1, false, true), false, 'on while nobody is speaking');
  tone.start();
  tone.stop({ signOff: true });
  t.mock.timers.tick(2000);
  assert.ok(ctx.live.size > 0, 'still on after an announcement');
  assert.equal(quietAfter(0, true, true), false, 'the bed holds the street together in a blackout');
  assert.equal(quietAfter(0, true, false), true, 'but not while paused in one');
  tone.tuneIn();
  assert.equal(ctx.live.size, 0, 'nothing connects without power');
  assert.equal(quietAfter(1, false, true), false, 'back with the power');
  assert.equal(quietAfter(1, false, false), true, 'silent while paused');
  tone.follow(1, false, true);
  tone.setLevel(0);
  t.mock.timers.tick(2000);
  assert.equal(ctx.live.size, 0, 'muting Restitution FM mutes it');
  assert.equal(ctx.buffers, 2);
});
