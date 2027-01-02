import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { PUSH, pushShot } from '../public/episode-one/exit-push.js';
import { createStreetPlayer } from '../public/episode-one/street-player.js';

const shove = (options = {}, gentle = false) => {
  const motion = createStreetPlayer({
    player: {}, vehicles: () => [], cargoIndex: () => -1, humpHeight: () => 0, humpVehicleHeight: () => 0,
    pedRadius: () => 0.3, pedClearance: () => 9, clear: () => true, cameraObstacles: [], worldScale: 16, ...options,
  });
  motion.reset(0, 0, Math.PI / 2);
  motion.gentleFalls = gentle;
  motion.push(PUSH.rise, PUSH.speed);
  const seen = { highest: 0, landedAt: 0, jumped: false, fall: null, path: [] };
  for (let i = 1; i <= 240; i++) {
    const result = motion.step(1 / 60, new Set(), false, 0.69, (_from, to) => to);
    seen.highest = Math.max(seen.highest, motion.footHeight());
    seen.jumped ||= result.jumped;
    if (result.fall) { seen.landedAt = i / 60; seen.fall = result.fall; seen.down = Boolean(motion.fallen); }
    seen.path.push(motion.player.x);
  }
  return { motion, ...seen };
};

test('Venus is pushed out of home, falls forward and gets up again', () => {
  const { motion, highest, landedAt, jumped, fall, down, path } = shove();
  assert.ok(Math.abs(landedAt - PUSH.land) < 0.06, `landed at ${landedAt}`);
  assert.ok(!jumped && highest < 0.3, `thrown, not leaping: ${highest}`);
  assert.ok(fall.full && fall.kind === 'pushed' && down);
  assert.equal(motion.fallen, null, 'she is up again');
  assert.ok(path.at(-1) > 1.2 && path.at(-1) < 2.2 && Math.abs(motion.player.z) < 1e-6);
  const away = time => pushShot(time).out - PUSH.from - path[Math.max(0, Math.round(time * 60) - 1)];
  for (let time = 0; time <= PUSH.hold; time += 0.02) assert.ok(away(time) > 1.5, 'the camera stays ahead of her');
});

test('with no room to fall, or as the other Venus, she only stumbles out', () => {
  for (const { fall, down } of [shove({ clear: x => x < 1.5 }), shove({}, true)]) assert.ok(!fall.full && !down);
});

test('the camera moves without a jump and hands the view back', () => {
  let before = pushShot(0);
  assert.equal(before.share, 1);
  for (let time = 0.02; time <= PUSH.end; time += 0.02) {
    const shot = pushShot(time);
    assert.ok(shot.up > 0.3);
    assert.ok(Math.hypot(shot.out - before.out, shot.up - before.up, shot.aside - before.aside) < 0.2);
    assert.ok(shot.share <= before.share);
    before = shot;
  }
  assert.ok(pushShot(PUSH.end).share < 1e-9);
});

test('leaving home is a push, unless motion is reduced', () => {
  const home = readFileSync(new URL('../public/episode-one/home-world.js', import.meta.url), 'utf8');
  assert.match(home, /!still\(\) && getPlayer\(\)\.pushFrom/);
  assert.match(home, /crossing\.time > 1\.05 && !pushed/);
});
