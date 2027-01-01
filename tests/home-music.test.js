import assert from 'node:assert/strict';
import { statSync } from 'node:fs';
import test from 'node:test';
import { TEMPO } from '../public/episode-one/home-dance.js';
import { BEATS, createMusic, musicLevel, musicTone } from '../public/episode-one/home-music.js';

const ROUND = BEATS * 60 / TEMPO, tick = () => new Promise(done => setTimeout(done, 5));
function stage() {
  const param = () => ({ value: 0, cancelScheduledValues() {}, setTargetAtTime() {}, setValueAtTime(value) { this.value = value; } });
  const node = more => ({ connect: to => to, disconnect() {}, ...more }), sources = [];
  const context = { state: 'running', currentTime: 5, decodeAudioData: async () => ({ duration: ROUND + 0.3 }),
    createGain: () => node({ gain: param() }), createStereoPanner: () => node({ pan: param() }), createBiquadFilter: () => node({ frequency: param(), Q: param() }),
    createBufferSource: () => { const source = node({ playbackRate: param(), start(...at) { this.started = at; }, stop(at) { this.stopped = at; } }); sources.push(source); return source; } };
  return { context, sources, audio: { context, output: {}, level: 0.5, enabled: true } };
}

test('close by it is full and never cut, and from afar only the low drums carry', () => {
  assert.ok(musicLevel(0) >= 1 && musicLevel(0) * 0.84 < 1);
  assert.ok(musicLevel(9) < musicLevel(2) / 3);
  assert.ok(musicTone(0) > 12000 && musicTone(3) > 5000 && musicTone(12) < 600);
});

test('it plays where the dance has got to, and stays there', async () => {
  const real = globalThis.fetch;
  globalThis.fetch = async () => ({ ok: true, arrayBuffer: async () => new ArrayBuffer(8) });
  try {
    const { context, sources, audio } = stage(), music = createMusic(() => audio, TEMPO);
    music.update(40, 0); await tick();
    let heard = 0, beat = 40, was = null;
    const step = (seconds, drift = 1) => {
      for (let t = 0; t < seconds; t += 1 / 60) {
        if (was) heard += was.playbackRate.value / 60;
        context.currentTime += 1 / 60; beat += drift * TEMPO / 3600;
        music.update(beat, 0);
        const source = sources.at(-1);
        if (source !== was) { was = source; heard = source.started[1] - 0.1; source.playbackRate.value = 1; }
        const off = ((beat * 60 / TEMPO - heard) % ROUND + ROUND * 1.5) % ROUND - ROUND / 2;
        assert.ok(Math.abs(off) < 0.13, `${off} s out`);
        assert.ok(Math.abs(was.playbackRate.value - 1) < 0.0061, 'never out of tune');
      }
    };
    step(60);
    assert.equal(sources.length, 1, 'and plays on without a break');
    assert.ok(sources[0].loop && Math.abs(sources[0].loopEnd - sources[0].loopStart - ROUND) < 1e-9);
    step(20, 0.997);
    assert.equal(sources.length, 1, 'a slow clock is followed without one');
    beat += 7; step(1);
    assert.equal(sources.length, 2, 'after a pause it is set down on the beat');
    assert.ok(sources[0].stopped);
    audio.enabled = false; music.update(beat, 0);
    assert.equal(music.playing, false);
  } finally { globalThis.fetch = real; }
});

test('the recording is small', () => {
  assert.ok(statSync(new URL('../public/episode-one/home-music.mp3', import.meta.url)).size < 250000);
});
