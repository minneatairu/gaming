import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHomeSounds, crossingSound, nearestFew, pawStep, roomReply, stepLevel } from '../public/episode-one/home-sounds.js';

const sound = samples => samples.every(Number.isFinite) && Math.max(...samples.map(Math.abs)) <= 1;
const loud = samples => Math.sqrt(samples.reduce((sum, v) => sum + v * v, 0) / samples.length);

test('the sounds of home are clean: nothing broken, clipped or cut off', () => {
  for (const moment of ['draw', 'bloom', 'pull', 'drop']) for (const samples of crossingSound(16000, moment)) {
    assert.ok(sound(Array.from(samples)), moment);
    assert.ok(Math.abs(samples[0]) < 0.02 && Math.abs(samples.at(-1)) < 0.02, `${moment} starts and ends in silence`);
  }
  for (let n = 0; n < 4; n++) { const paw = pawStep(16000, n); assert.ok(sound(Array.from(paw))); assert.ok(Math.abs(paw.at(-1)) < 0.01); }
  const reply = roomReply(16000)[0];
  assert.ok(loud(reply.slice(1600, 4800)) > loud(reply.slice(-4800)) * 5, 'the room fades');
});

test('the street is breathed in, and home breathes back out', () => {
  const [draw] = crossingSound(16000, 'draw'), [bloom] = crossingSound(16000, 'bloom');
  assert.ok(loud(draw.slice(5600, 8000)) > loud(draw.slice(0, 2400)) * 3, 'rising');
  assert.ok(loud(bloom.slice(0, 12000)) > loud(bloom.slice(-12000)) * 4, 'falling away');
});

test('leopards are heard near by, a few at a time', () => {
  assert.equal(stepLevel(0), 1);
  assert.ok(stepLevel(3) > stepLevel(8) && stepLevel(8) > 0);
  assert.equal(stepLevel(20), 0);
  assert.deepEqual([...nearestFew([9, 2, 30, 4, 1])].sort(), [1, 4]);
});

test('silent settings make no sound and no trouble', () => {
  const sounds = createHomeSounds(() => ({ context: null, output: null, enabled: false }));
  sounds.prepare(); sounds.cross('draw'); sounds.paw(1, 0); sounds.leave();
  assert.equal(sounds.input(), null);
  const game = readFileSync(new URL('../public/episode-one.js', import.meta.url), 'utf8');
  // The room answers paws, hers included, now that no heels are heard there.
  const room = readFileSync(new URL('../public/episode-one/home-sounds.js', import.meta.url), 'utf8');
  assert.match(room.slice(room.indexOf('paw(distance')), /play\(source, [^;]*, side, input\(\)\)/);
  assert.match(game, /ambienceScale \* \(homeWorld\?\.streetLevel \?\? 1\)/);
});

test('a paw step is a soft thud, with no hiss to turn into static', () => {
  const rate = 16000;
  for (let n = 0; n < 4; n++) {
    const paw = pawStep(rate, n);
    // The change from sample to sample is mostly high sound: hiss would make it large.
    let change = 0, whole = 0;
    for (let i = 1; i < paw.length; i++) { change += (paw[i] - paw[i - 1]) ** 2; whole += paw[i] ** 2; }
    assert.ok(change / whole < 0.006, `${change / whole}`);
  }
});
