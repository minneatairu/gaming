import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createGumMotion, windingVolume } from '../public/episode-one/bubble-gum.js';

const blow = (gum, size, frames = 30, place = [0, 0, 0], still = false) => {
  for (let i = 0; i < frames; i++) gum.update(1 / 60, size, place, v => v, still);
  return gum;
};

test('chewed gum keeps its plain shape and a blown bubble takes the full one', () => {
  const gum = createGumMotion();
  assert.equal(blow(gum, .01).grow, 0);
  assert.ok(blow(gum, .82).grow === 1);
});

test('each bubble has its own lumps, which do not change while it is blown', () => {
  let n = 0;
  const gum = createGumMotion(() => (n += .1));
  blow(gum, .01); blow(gum, .3);
  const first = gum.seed;
  blow(gum, .8);
  assert.equal(gum.seed, first);
  blow(gum, .01); blow(gum, .3);
  assert.notEqual(gum.seed, first);
});

test('it trails her movement, settles, and ignores camera cuts and reduced motion', () => {
  const gum = createGumMotion();
  blow(gum, .8);
  for (let i = 0; i < 20; i++) gum.update(1 / 60, .8, [i * .03, 0, 0]);
  assert.ok(gum.lag[0] < -.02 && gum.lag[0] >= -.22);
  blow(gum, .8, 240, [.6, 0, 0]);
  assert.ok(Math.abs(gum.lag[0]) < .002);
  gum.update(1 / 60, .8, [50, 0, 0]);
  assert.ok(Math.abs(gum.lag[0]) < .002);

  const calm = createGumMotion();
  for (let i = 0; i < 30; i++) calm.update(1 / 60, .8, [i * .03, 0, 0], v => v, true);
  assert.equal(calm.quiver, 0);
  assert.equal(Math.abs(calm.lag[0]), 0);
});

test('an inside-out mesh is recognised', () => {
  const points = [[0, 0, 0], [1, 0, 0], [0, 1, 0], [0, 0, 1]];
  const position = { count: 4, getX: i => points[i][0], getY: i => points[i][1], getZ: i => points[i][2] };
  const faces = list => ({ count: list.length, getX: i => list[i] });
  const out = [0, 2, 1, 0, 1, 3, 0, 3, 2, 1, 2, 3];
  assert.ok(windingVolume(position, faces(out)) > 0);
  assert.ok(windingVolume(position, faces(out.slice().reverse())) < 0);
});

test("Venus's gum uses it, and stays pink", () => {
  const player = fs.readFileSync('public/episode-one/idia-player.js', 'utf8');
  assert.match(player, /finishBubbleGum\(THREE, node, \{ still: reducedMotion \}\)/);
  assert.match(fs.readFileSync('public/episode-one/bubble-gum.js', 'utf8'), /color: 0xff77bc/);
});
