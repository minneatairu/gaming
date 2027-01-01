import assert from 'node:assert/strict';
import { statSync } from 'node:fs';
import test from 'node:test';
import { ROUND, chantMix, createChant } from '../public/episode-one/home-chant.js';

test('a few start the chant and the rest take it over as they come', () => {
  assert.deepEqual(chantMix(0), { few: 0, all: 0 });
  const early = chantMix(0.15), half = chantMix(0.6), full = chantMix(1);
  assert.ok(early.few > 0.3 && early.all === 0);
  assert.ok(half.all > 0.4 && half.few > 0);
  assert.deepEqual(full, { few: 0, all: 1 });
  assert.deepEqual(chantMix(1, false), { few: 0, all: 0 });
});

test('it starts with the crowd, loops both layers together, and ends when it should', async () => {
  const param = () => ({ value: 0, calls: [], cancelScheduledValues() {}, setTargetAtTime(...call) { this.calls.push(call); } });
  const sources = [], context = { state: 'running', currentTime: 1, decodeAudioData: async () => ({ duration: 9.2 }),
    createGain: () => ({ gain: param(), connect: to => to, disconnect() {} }),
    createBufferSource: () => { const source = { connect: to => to, start(...at) { this.started = at; }, stop(at) { this.stopped = at; } }; sources.push(source); return source; } };
  const audio = { context, output: {}, level: 0.5, enabled: true }, real = globalThis.fetch;
  globalThis.fetch = async () => ({ ok: true, arrayBuffer: async () => new ArrayBuffer(8) });
  try {
    const chant = createChant(() => audio);
    chant.update(0, false);
    assert.equal(chant.playing, false);
    chant.update(0.2, true); await new Promise(done => setTimeout(done, 5)); chant.update(0.3, true);
    assert.equal(sources.length, 2);
    assert.deepEqual(sources[0].started, sources[1].started);
    for (const source of sources) assert.ok(source.loop && Math.abs(source.loopEnd - source.loopStart - ROUND) < 1e-9);
    context.currentTime = 20; chant.update(1, false); assert.ok(chant.playing, 'it dies away');
    context.currentTime = 26; chant.update(0.2, false); assert.equal(chant.playing, false);
    chant.update(1, true); assert.ok(chant.playing);
    audio.enabled = false; chant.update(1, true);
    assert.equal(chant.playing, false, 'a pause silences it');
  } finally { globalThis.fetch = real; }
});

test('the recordings are small', () => {
  for (const name of ['home-chant', 'home-chant-few']) assert.ok(statSync(new URL(`../public/episode-one/${name}.mp3`, import.meta.url)).size < 110000);
});
