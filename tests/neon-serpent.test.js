import test from 'node:test';
import assert from 'node:assert/strict';
import { buildSerpent, serpentLine, serpentShader, serpentWidth } from '../public/episode-one/neon-serpent.js';
import { buildRoofBird } from '../public/episode-one/roof-bird.js';
import { BIRD, buildCathedral, gableTop, SERPENT } from '../public/episode-one/cathedral.js';

test('the serpent winds down from tail to head, as on the palace roof', () => {
  const { line, along, length } = serpentLine(SERPENT.high);
  assert.ok(Math.abs(line.at(-1)[1] + SERPENT.high) < 1e-6);
  assert.ok(length > SERPENT.high * 1.1, `${length}`);
  let turns = 0;
  for (let n = 1; n < line.length; n++) {
    assert.ok(line[n][1] < line[n - 1][1], 'it always comes down');
    assert.ok(along[n] > along[n - 1]);
    if (n > 1 && (line[n][0] - line[n - 1][0]) * (line[n - 1][0] - line[n - 2][0]) < 0) turns++;
  }
  assert.ok(turns >= 10, `${turns} bends`);
  assert.ok(serpentWidth(0) < serpentWidth(0.5) && serpentWidth(0.9) < serpentWidth(0.955) && serpentWidth(1) === 0);
});

test('it hangs at the middle of the gable, clear of the wall, and is light to draw', () => {
  const { serpent } = buildCathedral({ z: 27.5, face() {}, bulb: anchor => anchor }), data = buildSerpent(serpent);
  assert.equal(data.length % 36, 0);
  assert.ok(data.every(Number.isFinite));
  assert.ok(data.length / 36 < 6000, `${data.length / 36} triangles`);
  for (let n = 0; n < data.length; n += 12) {
    const [x, y, z] = data.slice(n, n + 3);
    assert.ok(x > -9.15 && x < -8.8 && Math.abs(z - 27.5) < 0.4);
    assert.ok(y > 4.85 && y < gableTop(0) + 0.15);
    assert.ok(Math.abs(Math.hypot(...data.slice(n + 9, n + 12)) - 1) < 0.02);
  }
});

test('it goes dark with the street and is steady when motion is reduced', () => {
  assert.match(serpentShader, /\(1\.-blackout\)\*restrike/);
  assert.match(serpentShader, /windTime>0\.\?mod\(windTime,7\.\):4\.5/);
});

test('the neon bird stands on the peak, above the serpent, and can be bumped into', () => {
  const built = buildCathedral({ z: 27.5, face() {}, bulb: anchor => anchor }), data = buildRoofBird(built.bird);
  assert.equal(data.length % 36, 0);
  assert.ok(data.every(Number.isFinite));
  assert.ok(data.length / 36 < 8000, `${data.length / 36} triangles`);
  const spots = Array.from({ length: data.length / 12 }, (_, n) => data.slice(n * 12, n * 12 + 3)), heights = spots.map(([, y]) => y);
  assert.ok(Math.min(...heights) < gableTop(0) && Math.abs(Math.max(...heights) - BIRD.foot - BIRD.tall) < 0.05);
  // Glass for its outline, feathers and eyes, on a dark body.
  assert.deepEqual([...new Set(data.filter((_, n) => n % 12 === 7))].sort(), [4, 5, 6, 7]);
  // Its tail reaches further to the left than its wings do to the right.
  const aside = spots.map(([, , z]) => z - 27.5);
  assert.ok(Math.min(...aside) < -0.5 && Math.max(...aside) < 0.55);
  const { box, walkableTop } = built.upper.at(-1);
  assert.ok(!walkableTop && box[1] < gableTop(0) && box[4] > 9.5);
});
