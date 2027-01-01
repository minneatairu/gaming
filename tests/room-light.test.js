import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { BULB_BINS, bulbLight, bulbSwing, bulbTable, hangBulb, swing, wallGlobe } from '../public/episode-one/room-light.js';

const street = readFileSync(new URL('../public/episode-one/igun-street.js', import.meta.url), 'utf8');

test('a hanging bulb sways gently and hangs from its canopy', () => {
  for (let time = 0; time < 120; time += .1) {
    for (const offset of swing(time, .37)) assert.ok(Math.abs(offset) < .09);
  }
  const faces = [];
  const rest = hangBulb((points, _color, _material, uv) => faces.push({ points, uv }), [7, 3.5, 20], .3, []);
  assert.deepEqual([rest[0], rest[2]], [7, 20]);
  assert.ok(rest[1] > 3 && rest[1] < 3.2);
  for (const { points, uv } of faces) points.forEach((point, i) => {
    if (point[1] === 3.5) assert.equal(uv[i][1], 0, 'The top of the flex stays put');
  });
});

test('the bulb, its light on the walls and its light on everything else swing together', () => {
  for (const term of ['windTime*.23+', 'windTime*2.1+', 'windTime*1.7+']) {
    assert.ok(bulbSwing.includes(term) && bulbLight.includes(term), term);
  }
  assert.match(street, /const STALL_OUTER_X = 6\.02;\s+const STALL_DEPTH = 2\.12;/);
  assert.match(street, /replace\('BULB_X', '7\.08'\)/, 'Bulbs hang at the middle of a stall');
});

test('every stretch of wall finds the nearest bulb on its own side', () => {
  const bulbs = [[-7, 3.1, 8.4], [-7, 2.9, 17.75], [7, 3, 40.5]].map((bulb, i) => Object.assign(bulb, { seed: i * .3 }));
  const table = bulbTable(bulbs);
  const at = (side, z) => {
    const i = ((side > 0 ? BULB_BINS : 0) + Math.floor(z * 4)) * 4;
    return [table[i] + table[i + 1] / 255, table[i + 2] / 50];
  };
  const near = ([z, y], wantZ, wantY) => assert.ok(Math.abs(z - wantZ) < .005 && Math.abs(y - wantY) < .02);
  assert.ok(table[3] < 128, 'Only a bulb turned low is flagged');
  assert.ok(bulbTable([Object.assign([7, 3, 5], { seed: .9, dim: .4 })])[BULB_BINS * 4 + 3] >= 128);
  near(at(-1, 9), 8.4, 3.1);
  near(at(-1, 16), 17.75, 2.9);
  near(at(1, 9), 40.5, 3);
});

test('the clinic has a still lamp by its door, whose light falls on people too', () => {
  const faces = [];
  wallGlobe((points, _color, _material, uv) => faces.push({ points, uv }), [7, 2.3, 99], .1, []);
  for (const { points, uv } of faces) {
    assert.ok(points.every(([x, y, z]) => Math.abs(Math.hypot(x - 7, y - 2.3, z - 99) - .1) < 1e-9));
    assert.ok(uv.every(([glass, sway]) => glass === 1 && sway === 0));
  }
  assert.equal(street.match(/of warmLights\)/g).length, 3);
});
