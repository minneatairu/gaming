import test from 'node:test';
import assert from 'node:assert/strict';
import { CURTAIN_SPANS, CURTAIN_STYLES, breeze, curtainQuads, curtainWear, swingCurtain } from '../public/episode-one/keke-curtains.js';
import { canopySide } from '../public/episode-one/keke-canopy.js';

const drive = (state, seconds, speeds, a = () => 0) => {
  for (let t = 0; t < seconds; t += 1 / 60) swingCurtain(state, { v: speeds(t), a: a(t), z: 40 }, 1 / 60, 3);
  return state;
};

test('curtains hang still at the rail and stay inside the hood behind the doorway', () => {
  for (const style of CURTAIN_STYLES) {
    const quads = curtainQuads(style);
    assert.ok(quads.length < 260, 'light enough for every keke');
    for (const { points, uvs } of quads) points.forEach(([out, y, z], i) => {
      assert.ok([out, y, z, ...uvs[i]].every(Number.isFinite));
      if (y > 1.727) assert.ok(uvs[i][1] < 1e-9, 'pinned to the rail');
      if (z > .3) assert.ok(out < canopySide(y, z), `${style} pokes through the hood at ${z}`);
    });
  }
});

test('the cloth streams back with speed, swings forward under braking and settles', () => {
  const state = drive({ phase: 1 }, 6, t => Math.min(5.5, t * 2));
  const cruising = state.lean;
  assert.ok(cruising > .3);
  let forward = cruising;
  for (let t = 0; t < 1.2; t += 1 / 60) {
    drive(state, 1 / 90, () => Math.max(0, 5.5 - t * 6));
    forward = Math.min(forward, state.lean);
  }
  assert.ok(forward < 0, 'thrown forward');
  drive(state, 8, () => 0);
  assert.ok(Math.abs(state.leanSpeed) < .02 && state.lean < .25);
});

test('turning swings the cloth to the outside, and reduced motion leaves it alone', () => {
  const left = drive({ phase: 0 }, 1.5, () => 4, t => t), right = drive({ phase: 0 }, 1.5, () => 4, t => -t);
  assert.ok(left.turn > .08 && right.turn < -.08);
  const still = swingCurtain({ phase: 0 }, { v: 5, a: 0, z: 0 }, 0, 9);
  assert.equal(still.lean, 0);
});

test('the breeze comes and goes, and reaches kekes one after another', () => {
  const at = z => Array.from({ length: 400 }, (_, i) => breeze(i * .1, z));
  assert.ok(Math.max(...at(20)) > .8 && Math.min(...at(20)) === 0);
  assert.notDeepEqual(at(20), at(40));
});

test('curtains range from nearly new to ragged, and tears line up with each hem', () => {
  const rolls = Array.from({ length: 1000 }, (_, i) => curtainWear(i / 1000));
  assert.ok(rolls.every((v, i) => v >= 0 && v <= 1 && (!i || v >= rolls[i - 1])));
  const share = test => rolls.filter(test).length / 1000;
  assert.ok(share(v => v < .15) >= .1 && share(v => v >= .7) >= .4);
  CURTAIN_STYLES.forEach((style, i) => {
    const uvs = curtainQuads(style).flatMap(q => q.uvs);
    assert.ok(Math.abs(Math.max(...uvs.map(uv => uv[1])) - 1) < 1e-9);
    assert.ok(CURTAIN_SPANS[i] > 0);
  });
});
