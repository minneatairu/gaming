import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { createCharacterVocalExertion, VENUS_VOCAL_SAMPLES } from '../public/episode-one/character-vocal-exertion.js';

test('uploaded vocals stay in their labelled action groups', () => {
  assert.deepEqual(Object.fromEntries(Object.entries(VENUS_VOCAL_SAMPLES).map(([action, files]) => [action, files.length])), {
    jump: 7, landing: 8, sit: 5, stand: 4,
  });
  for (const [action, files] of Object.entries(VENUS_VOCAL_SAMPLES)) {
    files.forEach((file, index) => {
      assert.equal(file, `/episode-one/venus-exertions/${action}_${String(index + 1).padStart(2, '0')}.mp3`);
      assert.ok(existsSync(`public${file}`), `missing sample: ${file}`);
    });
  }
});

test('plays matching samples with bounded volume and rate while preserving vocal pitch', () => {
  const created = [];
  class FakeAudio {
    constructor(src) { this.src = src; this.preservesPitch = false; this.paused = true; created.push(this); }
    play() { this.paused = false; return Promise.resolve(); }
    pause() { this.paused = true; }
  }
  let clock = 0;
  let level = 0.6;
  const randomValues = [0, 0, 0, 0, 0.99, 0.99];
  const vocals = createCharacterVocalExertion({
    AudioCtor: FakeAudio, random: () => randomValues.shift() ?? 0.5,
    now: () => clock, getVolume: () => level,
  });
  assert.equal(vocals.play('jump'), VENUS_VOCAL_SAMPLES.jump[0]);
  assert.equal(created[0].volume, 0.54);
  assert.equal(created[0].playbackRate, 0.97);
  assert.equal(created[0].preservesPitch, true);
  assert.equal(vocals.play('jump'), null); // duplicate physics tick
  clock = 200;
  assert.equal(vocals.play('landing'), VENUS_VOCAL_SAMPLES.landing[0]);
  assert.equal(created[0].paused, true);
  assert.ok(created[1].volume <= level * 1.1 && created[1].volume >= level * 0.9);
  assert.ok(created[1].playbackRate >= 0.97 && created[1].playbackRate <= 1.03);
  clock = 400;
  assert.ok(vocals.play('sit')?.includes('/sit_'));
  clock = 600;
  assert.ok(vocals.play('stand')?.includes('/stand_'));
  level = 0;
  vocals.syncVolume();
  assert.equal(created.at(-1).volume, 0);
  vocals.dispose();
  assert.equal(created.at(-1).paused, true);
});
