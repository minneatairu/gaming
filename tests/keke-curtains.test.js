import test from 'node:test';
import assert from 'node:assert/strict';
import { CURTAIN_STYLES, breeze, curtainQuads, swingCurtain } from '../public/episode-one/keke-curtains.js';
import { canopySide } from '../public/episode-one/keke-canopy.js';

const drive = (state, seconds, speeds, a = () => 0) => {
  for (let t = 0; t < seconds; t += 1 / 60) swingCurtain(state, { v: speeds(t), a: a(t), z: 40 }, 1 / 60, 3);
  return state;
};

test('curtains hang still at the rail and stay inside the hood behind the doorway', () => {
  for (const style of CURTAIN_STYLES) {
    const quads = curtainQuads(style);
    assert.ok(quads.length < 1000, 'light enough for every keke');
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
