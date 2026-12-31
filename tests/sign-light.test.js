import assert from 'node:assert/strict';
import test from 'node:test';
import { createSignLight, letterTotals, PATCHES, signGlow } from '../public/episode-one/sign-light.js';

// Ten columns of red lettering, ten of green, then a gap.
const RED = [1, .1, .1], GREEN = [.1, 1, .1];
const runs = Array.from({ length: 12 }, (_, row) => [[0, row, 10, 0], [10, row, 10, 1]]).flat();
const totals = letterTotals(runs, 40, letter => [RED, GREEN][letter]);

test('a sign glows the colour of the letters showing', () => {
  const red = signGlow(totals, 0, 10), green = signGlow(totals, 10, 10), gap = signGlow(totals, 22, 10);
  assert.ok(red[0] > red[1] * 3 && green[1] > green[0] * 3);
  assert.ok(gap[3] < red[3], 'A gap between messages is dimmer');
  assert.ok(gap[2] >= gap[0], 'and only the cool border is left');
  assert.ok(signGlow(totals, 35, 10)[0] > .9, 'A stretch can run over the end of the message');
});

test('its light follows the message along, smoothly', () => {
  const sign = { front: 5, bottom: 3, top: 3.5, ends: [10, 14], cols: 40, period: 40, totals };
  const light = createSignLight([sign], (_, seconds) => Math.floor(seconds * 10) % 40);
  const redAt = () => Array.from({ length: PATCHES }, (_, i) => light.map[i * 4] - light.map[i * 4 + 1]);
  light.update(0, 0);
  const start = redAt();
  assert.ok(start[0] > 60 && start[3] < -60, 'Red lights the start, green comes after');
  light.update(1, .016);
  assert.ok(redAt().every((value, i) => Math.abs(value - start[i]) < 60), 'No jump in a single frame');
  for (let i = 0; i < 120; i++) light.update(1, .016);
  assert.ok(redAt()[0] < -60, 'Green has moved up to the start');
  assert.deepEqual([...light.ends.slice(0, 4)], [5, 3.25, 10, 14]);
});
