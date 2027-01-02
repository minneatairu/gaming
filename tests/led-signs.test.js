import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { LED_ATLAS_ROWS, LED_ATLAS_TOP, LED_BORDER, LED_ROWS, LED_TEXT_ROWS, layoutLedText } from '../public/episode-one/led-signs.js';

const street = fs.readFileSync(new URL('../public/episode-one/igun-street.js', import.meta.url), 'utf8');
const messages = [...street.matchAll(/message: '([^']+)'/g)].map(m => m[1]);

test('every LED sign on the street can be spelled, in letters that never touch', () => {
  assert.ok(messages.length >= 5);
  for (const message of messages) {
    const { runs, period } = layoutLedText(message);
    const spans = [];
    for (const [x, y, length, letter] of runs) {
      assert.ok(x >= 0 && length > 0 && x + length < period, message);
      const span = spans[letter] ??= [Infinity, 0, Infinity, 0];
      spans[letter] = [Math.min(span[0], x), Math.max(span[1], x + length), Math.min(span[2], y), Math.max(span[3], y + 1)];
    }
    assert.equal(spans.length, message.replaceAll(' ', '').length);
    spans.forEach((span, i) => {
      if (i) assert.ok(span[0] > spans[i - 1][1], `${message}: letter ${i}`);
      assert.equal(span[3], spans[0][3], `${message}: letters share a baseline`);
    });
  }
  assert.throws(() => layoutLedText('~'));
});

test('the lettering sits centred on the board, clear of the border', () => {
  const { runs } = layoutLedText('SALE'), rows = runs.map(r => r[1]);
  const first = LED_ATLAS_TOP + Math.min(...rows), last = LED_ATLAS_TOP + Math.max(...rows);
  assert.equal(last - first + 1, LED_TEXT_ROWS);
  assert.equal(first, LED_ROWS - 1 - last);
  assert.ok(first >= LED_BORDER + 2 && Math.max(...rows) < LED_ATLAS_ROWS);
});

test('the light border is the front edge of the sign, with no steel over it', () => {
  const [, margin, lip] = street.match(/margin = ([.\d]+), lip = ([.\d]+);/).map(Number);
  assert.ok(margin <= .02 && lip <= .005, 'the case is only a thin edge');
  assert.match(street, /inner = \(k, up\) => at\(k, lip, up, 0\)/);
});

test('the clinic and a few other buildings have no canopy, and every sign still has one to hang from', () => {
  const [, left, right] = street.match(/OPEN_FRONTS = \{ \[-1\]: \[([^\]]*)\], 1: \[([^\]]*)\] \}/).map((v, i) => i && v.split(',').map(Number));
  assert.equal(left.length + right.length, 6);
  // The salon posters and LED signs hang on the first, second and sixth on the left and the first two on the right.
  for (const i of [0, 1, 5]) assert.ok(!left.includes(i));
  for (const i of [0, 1]) assert.ok(!right.includes(i));
  for (const i of [2, 3]) assert.ok(left.includes(i), 'nothing hangs in front of the door home');
  assert.match(street, /openFronts = new Set\(clinic && plannedStalls\.filter/);
});

test('the clinic sign is pink and the one at home red; the rest are electric blue and green', () => {
  const specs = street.split(/message: '/).slice(1).map(part => part.slice(0, 330)).filter(part => part.includes('palette:'));
  assert.equal(specs.length, 6);
  for (const spec of specs) {
    const [r, g, b] = [1, 3, 5].map(i => parseInt(spec.match(/color: '(#[0-9A-F]{6})'/i)[1].slice(i, i + 2), 16));
    const clinic = spec.startsWith('Restitution Biolab');
    assert.equal(/pink: true/.test(spec.slice(0, 160)), clinic);
    assert.equal(/home: true/.test(spec.slice(0, 160)), spec.startsWith('Welcome Home Leopards!'));
    if (spec.startsWith('Welcome Home')) assert.ok(r > 240 && g < 60 && b < 60); else if (clinic) assert.ok(r > g && r > b); else assert.ok(r < g && r < b);
  }
});
