import test from 'node:test';
import assert from 'node:assert/strict';
import { createCharacterVocalExertion, synthesizeVocalBuffer, VENUS_VOCAL_ACTIONS } from '../public/episode-one/character-vocal-exertion.js';

function audioContext() {
  const sources = [];
  const gains = [];
  return {
    state: 'running', sampleRate: 8000, sources, gains,
    createBuffer(_channels, length) {
      const data = new Float32Array(length);
      return { length, getChannelData: () => data };
    },
    createBufferSource() {
      const source = { connect() {}, disconnect() {}, start() { this.started = true; }, stop() { this.stopped = true; } };
      sources.push(source);
      return source;
    },
    createGain() {
      const gain = { gain: { value: 0 }, connect() {}, disconnect() {} };
      gains.push(gain);
      return gain;
    },
  };
}

test('synthesizes distinct, bounded exertions for all movement actions', () => {
  const context = audioContext();
  assert.deepEqual(VENUS_VOCAL_ACTIONS, ['jump', 'landing', 'sit', 'stand']);
  const lengths = VENUS_VOCAL_ACTIONS.map(action => {
    const buffer = synthesizeVocalBuffer(context, action, () => 0.5);
    const samples = buffer.getChannelData(0);
    assert.ok(samples.some(value => Math.abs(value) > 0.001));
    assert.ok(samples.every(value => Number.isFinite(value) && Math.abs(value) <= 0.85));
    return buffer.length;
  });
  assert.equal(new Set(lengths).size, 4);
  assert.equal(synthesizeVocalBuffer(context, 'other'), null);
});

test('plays on the game audio graph, respects volume and cancels prior exertions', () => {
  const context = audioContext();
  let time = 0;
  let volume = 0.6;
  const vocals = createCharacterVocalExertion({
    getContext: () => context, getOutput: () => ({}),
    getVolume: () => volume, random: () => 0.5, now: () => time,
  });
  assert.equal(vocals.play('jump'), 'jump');
  assert.equal(context.sources[0].started, true);
  assert.equal(context.gains[0].gain.value, 0.6);
  assert.equal(vocals.play('jump'), null);
  time = 200;
  assert.equal(vocals.play('landing'), 'landing');
  assert.equal(context.sources[0].stopped, true);
  volume = 0;
  vocals.syncVolume();
  assert.equal(context.gains[1].gain.value, 0);
  vocals.dispose();
  assert.equal(context.sources[1].stopped, true);
  assert.equal(vocals.play('sit'), null);
});
