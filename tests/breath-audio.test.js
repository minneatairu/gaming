import test from 'node:test';
import assert from 'node:assert/strict';
import { createBreathAudio, fillBreath, nextEffort } from '../public/episode-one/breath-audio.js';

const seeded = (seed = 11) => () => (seed = (seed * 16807) % 2147483647) / 2147483647;
function fakeContext() {
  const param = () => ({ value: 0, cancelScheduledValues() {}, setTargetAtTime() {} });
  const node = extra => ({ connect(to) { return to; }, disconnect() {}, ...extra });
  const ctx = { state: 'running', currentTime: 0, sampleRate: 8000, started: [], buffers: 0,
    createGain: () => node({ gain: param() }),
    createBiquadFilter: () => node({ frequency: param(), Q: param() }),
    createBufferSource() { const source = node({ playbackRate: param(), start() { ctx.started.push(source); }, stop() {} }); return source; },
    createBuffer(_c, length) { ctx.buffers++; const data = new Float32Array(length); return { getChannelData: () => data }; },
    decodeAudioData: async bytes => ({ bytes }) };
  return ctx;
}

test('effort builds through a sprint and drains after it', () => {
  let effort = 0;
  const spend = (seconds, state) => { for (let t = 0; t < seconds; t += .05) effort = nextEffort(effort, { ...state, delta: .05 }); return effort; };
  assert.ok(spend(20, { moving: true }) < .1, 'walking stays quiet');
  assert.ok(spend(3, { moving: true, running: true }) < .45);
  assert.ok(spend(20, { moving: true, running: true }) > .85);
  assert.ok(spend(3, {}) > .4, 'she is still catching her breath');
  assert.ok(spend(25, {}) < .05);
});

test('breath noise loops cleanly', () => {
  const data = new Float32Array(16000);
  const end = fillBreath(data, 8000, seeded());
  assert.ok(end > 14000 && data.every(Number.isFinite));
});

test('breathing follows effort, stays silent when calm or turned off, and rests afterwards', t => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const ctx = fakeContext();
  let level = 1;
  const breath = createBreathAudio(() => ({ context: ctx, output: {}, enabled: true, level }), { random: seeded() });
  const play = (seconds, state) => { for (let time = 0; time < seconds; time += .05) { breath.update({ delta: .05, ...state }); t.mock.timers.tick(50); } };
  play(10, { moving: true });
  assert.equal(ctx.started.length, 0, 'silent on a walk');
  play(12, { moving: true, running: true });
  assert.ok(breath.running);
  play(30, {});
  assert.equal(breath.running, false, 'the loop stops once she is calm');
  assert.equal(ctx.buffers, 1);
  level = 0;
  assert.equal(breath.cue('hardLand', 1), false);
});

test('recorded takes replace a breath once loaded and never repeat back to back', async () => {
  const ctx = fakeContext();
  const breath = createBreathAudio(() => ({ context: ctx, output: {}, enabled: true }), {
    random: seeded(), clips: { jump: ['a.mp3', 'b.mp3'] },
    load: async url => ({ ok: true, arrayBuffer: async () => url }),
  });
  assert.ok(breath.cue('jump'), 'breathes until the recordings arrive');
  await new Promise(resolve => setTimeout(resolve, 5));
  const heard = [];
  for (let i = 0; i < 6; i++) {
    breath.update({ delta: 1, airborne: true });
    assert.ok(breath.cue('jump'));
    heard.push(ctx.started.at(-1).buffer.bytes);
  }
  assert.ok(heard.every((url, i) => /mp3$/.test(url) && url !== heard[i - 1]), heard.join());
});
