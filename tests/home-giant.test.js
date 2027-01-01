import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { createGiant, landings } from '../public/episode-one/home-giant.js';
import { HOME, MEMBERS, WALKERS, strollWalker } from '../public/episode-one/home-world.js';

const step = 1 / 30;

test('the giant stays small to download', () => {
  assert.ok(statSync(new URL('../public/episode-one/home-giant.glb', import.meta.url)).size < 450_000);
});

test('her feet land in turn, four to each cycle', () => {
  let steps = 0;
  for (let i = 0; i < 40; i++) { const n = landings(i / 20, (i + 1) / 20); assert.ok(n <= 1); steps += n; }
  assert.equal(steps, 8);
});

test('she walks alone: no rider in her model, and nothing left to climb her by', () => {
  const file = readFileSync(new URL('../public/episode-one/home-giant.glb', import.meta.url));
  const { nodes, animations } = JSON.parse(file.subarray(20, 20 + file.readUInt32LE(12)).toString());
  assert.ok(!nodes.some(({ name }) => /^(pelvis|hand_l|thigh_l)$/.test(name)));
  assert.deepEqual(animations.map(({ name }) => name).sort(), ['stand', 'walk']);
  assert.equal(existsSync(new URL('../public/episode-one/home-climbers.js', import.meta.url)), false);
  const giant = createGiant();
  for (const gone of ['bounds', 'surface', 'lift', 'passengers', 'bow']) assert.ok(!(gone in giant), gone);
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

test('she walks on past Venus, and waits only for her to step out of the way', () => {
  const giant = createGiant(), beside = giant.point(-2.4, 0);
  for (let i = 0; i < 90; i++) giant.update(step, { x: beside[0], z: beside[1] });
  assert.ok(giant.v > 0.7, 'not for someone at her side');
  const way = giant.around + 1.5, venus = { x: 600 + Math.sin(way) * 5, z: 17.5 + Math.cos(way) * 5 }; // Right on her path.
  for (let i = 0; i < 30 * 30; i++) { giant.update(step, venus); assert.ok(giant.gap(venus.x, venus.z) > 0.2); }
  assert.equal(giant.v, 0);
  for (let i = 0; i < 90; i++) giant.update(step, null);
  assert.ok(giant.v > 0.7);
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

test('the view at home keeps to the hand, rises over her and never jumps', async () => {
  const { createStreetPlayer } = await import('../public/episode-one/street-player.js');
  const giant = createGiant();
  const motion = createStreetPlayer({
    player: {}, vehicles: () => [], cargoIndex: () => -1, humpHeight: () => 0, humpVehicleHeight: () => 0,
    pedRadius: () => 0.3, pedClearance: () => 9, clear: () => true, cameraObstacles: [], worldScale: 16,
  });
  motion.setActorHeight(2.2);
  const street = motion.camera(1 / 30).distance;
  motion.stageCamera({ elevation: 0.12, lift: 0.42 });
  assert.ok(Math.abs(motion.camera(1 / 30).distance - street) < 1e-6, 'she is as near, and as large, as on the street');
  const [x, z] = giant.point(1.9, 0.5);
  motion.reset(x, z, 0, 0);
  let before = motion.camera(1 / 30, giant.boxes()), highest = 0;
  for (let i = 0; i < 180; i++) {
    motion.drag(4, 0);
    const now = motion.camera(1 / 30, giant.boxes());
    const turned = Math.atan2(Math.sin(now.yaw - before.yaw), Math.cos(now.yaw - before.yaw));
    assert.ok(Math.abs(turned + 0.036) < 1e-6, 'only the hand turns it');
    assert.ok(Math.hypot(now.x - before.x, now.y - before.y, now.z - before.z) < 0.9, 'it never jumps');
    highest = Math.max(highest, now.y);
    before = now;
  }
  assert.ok(highest > 3.2, 'it looks over her back');
  motion.zoom(1e5);
  assert.ok(motion.camera(1 / 30).distance > 15, 'and can stand back far enough to see all of her');
  motion.stageCamera(null);
  motion.zoom(1e5);
  assert.ok(motion.camera(1 / 30).distance < 4.8, 'the street keeps its own limit');
});
