import test from 'node:test';
import assert from 'node:assert/strict';
import { statSync } from 'node:fs';
import { backHeight, createGiant, landings } from '../public/episode-one/home-giant.js';
import { HOME, MEMBERS, WALKERS, strollWalker } from '../public/episode-one/home-world.js';

const step = 1 / 30;

test('the giant stays small to download', () => {
  assert.ok(statSync(new URL('../public/episode-one/home-giant.glb', import.meta.url)).size < 700_000);
});

test('her feet land in turn, four to each cycle', () => {
  let steps = 0;
  for (let i = 0; i < 40; i++) { const n = landings(i / 20, (i + 1) / 20); assert.ok(n <= 1); steps += n; }
  assert.equal(steps, 8);
});

test('her back can be reached from the ground, and stood on everywhere within its bounds', () => {
  const giant = createGiant(), { minU, maxU, minW, maxW } = giant.bounds;
  for (const u of [minU - giant.edge, maxU + giant.edge]) {
    const rim = backHeight(u, 1);
    assert.ok(rim > 2.2 && rim < 3.3, `${rim}`); // Her reach with a hop is 3.45 m.
  }
  for (let u = minU; u <= maxU; u += 0.1) for (let w = minW; w <= maxW; w += 0.1)
    assert.ok(Math.abs(giant.lift(u, w)) < 0.85, `${u} ${w} ${giant.lift(u, w)}`);
  assert.equal(backHeight(3, 0), null);
});

test('she paces a full ring at the speed of her feet, clear of the members and the way in', () => {
  const giant = createGiant(), quarters = new Set();
  for (let i = 0; i < 30 * 50; i++) {
    const { x, z } = giant;
    giant.update(step, null);
    assert.ok(Math.hypot(giant.x - x, giant.z - z) <= giant.pace * step + 1e-6);
    quarters.add(Math.floor(((giant.heading + Math.PI) % (2 * Math.PI)) / (Math.PI / 2)));
    for (const her of MEMBERS) assert.ok(giant.gap(her.x, her.z) > 0.4, `${giant.gap(her.x, her.z)}`);
    assert.ok(giant.gap(HOME.x, HOME.z + 4.6) > 3);
  }
  assert.ok(quarters.size >= 4);
});

test('she stops for Venus to climb, never walks into her, and walks on once Venus is up', () => {
  const giant = createGiant(), c = Math.cos(giant.a), s = Math.sin(giant.a);
  const beside = { x: giant.x + 2.4 * c, z: giant.z - 2.4 * s };
  for (let i = 0; i < 90; i++) giant.update(step, beside);
  assert.equal(giant.v, 0);
  for (let i = 0; i < 90; i++) giant.update(step, beside, true);
  assert.ok(giant.v > 0.7);
  const ahead = { x: giant.x + Math.sin(giant.heading) * 7, z: giant.z + Math.cos(giant.heading) * 7 };
  for (let i = 0; i < 30 * 60; i++) { giant.update(step, ahead); assert.ok(giant.gap(ahead.x, ahead.z) > 0.2); }
});

test('the leopards make way for her', () => {
  const giant = createGiant();
  const leopards = WALKERS.map(spec => {
    const route = spec.route.map(([x, z]) => [HOME.x + x * 0.15, HOME.z + 10 - (z + 20) * 0.15]);
    return { x: route[0][0], z: route[0][1], route, next: 1, heading: 0, speed: 1.8 * spec.pace, turn: spec.turn, gait: 1, watched: 0, rested: 0 };
  });
  for (let i = 0; i < 30 * 120; i++) {
    giant.update(step, null);
    for (const one of leopards) {
      strollWalker(one, step, leopards, null, [...MEMBERS, ...giant.rounds()]);
      giant.makeRoom(one);
      assert.ok(giant.gap(one.x, one.z) > 0.9);
    }
  }
});
