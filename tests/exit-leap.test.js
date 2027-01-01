import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { LEAP, leapPath, leapShot } from '../public/episode-one/exit-leap.js';
import { createStreetPlayer } from '../public/episode-one/street-player.js';

test('Venus leaps out of home and lands on the pavement', () => {
  const motion = createStreetPlayer({
    player: {}, vehicles: () => [], cargoIndex: () => -1, humpHeight: () => 0, humpVehicleHeight: () => 0,
    pedRadius: () => 0.3, pedClearance: () => 9, clear: () => true, cameraObstacles: [], worldScale: 16,
  });
  motion.reset(0, 0, Math.PI / 2);
  motion.launch(LEAP.rise, LEAP.speed, LEAP.land + 0.05);
  let highest = 0, landedAt = 0, jumps = 0, drawn = 0;
  for (let i = 1; i <= 120 && !landedAt; i++) {
    const result = motion.step(1 / 60, new Set(), false, 0.69, (_from, to) => to);
    highest = Math.max(highest, motion.footHeight());
    jumps += result.jumped ? 1 : 0;
    drawn += motion.gapLeap?.style === 'running' ? 1 : 0;
    if (result.landed) { landedAt = i / 60; assert.ok(result.impactVelocity > 3); }
  }
  assert.equal(jumps, 1);
  assert.ok(Math.abs(landedAt - LEAP.land) < 0.06, `landed at ${landedAt}`);
  assert.ok(highest > 0.7 && highest < 1);
  assert.ok(Math.abs(motion.player.x - LEAP.speed * LEAP.land) < 0.25);
  assert.ok(Math.abs(motion.player.z) < 1e-6);
  assert.ok(drawn > 30);
  assert.equal(motion.gapLeap, null);
});

test('the camera stays ahead of her and hands the view back', () => {
  let before = leapShot(0);
  assert.equal(before.share, 1);
  for (let time = 0; time <= LEAP.land; time += 0.02) assert.ok(leapShot(time).out - leapPath(time).out > 1.5);
  for (let time = 0.02; time <= LEAP.end; time += 0.02) {
    const shot = leapShot(time);
    assert.ok(shot.up > 0.3);
    assert.ok(Math.hypot(shot.out - before.out, shot.up - before.up, shot.aside - before.aside) < 0.2);
    assert.ok(shot.share <= before.share);
    before = shot;
  }
  assert.ok(leapShot(LEAP.end).share < 1e-9);
});

test('leaving home leaps, unless motion is reduced', () => {
  const home = readFileSync(new URL('../public/episode-one/home-world.js', import.meta.url), 'utf8');
  assert.match(home, /!still\(\) && getPlayer\(\)\.leapFrom/);
  assert.match(home, /crossing\.time > 1\.05 && !leaping/);
});
