import test from 'node:test';
import assert from 'node:assert/strict';
import { createLivingLamps, lampRuns, MIN_GAP, shadeColor } from '../public/episode-one/living-lamps.js';

const street = () => Array.from({ length: 20 }, (_, i) => [i % 2 ? 5 : -5, 6, i * 7.3]);

test('most lamps hold steady while a few tired ones stutter, always under three flashes a second', () => {
  const lamps = street(), living = createLivingLamps(lamps), dt = 1 / 60;
  const troubled = living.kinds.filter(kind => kind !== 'sound').length;
  assert.ok(troubled >= 2 && troubled <= 7, String(troubled));
  assert.equal(living.kinds.filter(kind => kind === 'dying').length, 1);
  const track = lamps.map(() => []);
  for (let i = 0; i < 120 * 60; i++) { living.update(dt); lamps.forEach((lamp, n) => track[n].push(lamp.power)); }
  living.kinds.forEach((kind, n) => {
    const lows = track[n].flatMap((level, i, all) => i && level < .9 && level < all[i - 1] && level <= all[i + 1] ? [i * dt] : []);
    if (kind === 'sound') assert.ok(track[n].every(level => level === 1));
    else assert.ok(Math.min(...track[n]) < .7 && track[n].filter(level => level === 1).length > track[n].length * .6);
    for (let i = 1; i < lows.length; i++) assert.ok(lows[i] - lows[i - 1] >= MIN_GAP - .04 || kind === 'dying', `${kind} ${lows[i] - lows[i - 1]}`);
    assert.ok(track[n].every(level => level >= 0 && level <= 1));
  });
});

test('after a power cut lamps strike at different moments and warm up; reduced motion skips it', () => {
  const lamps = street(), living = createLivingLamps(lamps);
  living.powerBack();
  living.update(.6);
  const levels = new Set(lamps.map(lamp => lamp.power.toFixed(2)));
  assert.ok(levels.size > 4 && lamps.some(lamp => lamp.power === 0) && lamps.every(lamp => lamp.power < .6));
  living.update(.01, true);
  assert.ok(lamps.every(lamp => lamp.power === 1));
});

test('lamps at one strength draw together, and shades stay gold', () => {
  const lamps = street();
  createLivingLamps(lamps);
  assert.deepEqual(lampRuns(lamps), [[0, 20, 1]]);
  lamps[4].power = .5;
  assert.deepEqual(lampRuns(lamps), [[0, 4, 1], [4, 1, .5], [5, 15, 1]]);
  const shades = lamps.map(lamp => shadeColor(lamp, [1, .74, .36]));
  assert.ok(new Set(shades.map(String)).size > 10);
  for (const [r, g, b] of shades) assert.ok(r > g && g > b);
});
