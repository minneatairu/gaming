import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { adaptToDark, scatterStars } from '../public/episode-one/star-field.js';

test('every star is a direction above the rooftops, and the sky is the same each time', () => {
  const { places, traits } = scatterStars();
  for (let i = 0; i < places.length; i += 3) {
    assert.ok(Math.abs(Math.hypot(places[i], places[i + 1], places[i + 2]) - 1) < 1e-5);
    assert.ok(places[i + 1] > .02);
  }
  assert.deepEqual(scatterStars().traits, traits);
});

test('most stars are faint and a few are bright', () => {
  const { traits } = scatterStars(), bright = [];
  for (let i = 0; i < traits.length; i += 4) bright.push(traits[i]);
  const share = test => bright.filter(test).length / bright.length;
  assert.ok(share(b => b < .2) > .55);
  assert.ok(share(b => b > .8) > .01 && share(b => b > .8) < .1);
});

test('stars come out slowly in a blackout and fade sooner when the light returns', () => {
  const after = (from, dark, seconds) => { let n = from; for (let t = 0; t < seconds; t += 1 / 60) n = adaptToDark(n, dark, 1 / 60); return n; };
  assert.ok(after(0, 1, 1) < .5 && after(0, 1, 7) > .95);
  assert.ok(after(1, 0, 1) < .3);
  assert.equal(adaptToDark(.4, 1, 0), .4);
});

test('the game drives the stars from the street supply and honours its settings', () => {
  const game = readFileSync('public/episode-one.js', 'utf8');
  assert.match(game, /starField\.update\(\{[^}]*power: street\.powerAt\(camera\.position\)\.supply/s);
  assert.match(game, /visible: settings\.visuals/);
  assert.match(game, /still: settings\.reduced/);
});
