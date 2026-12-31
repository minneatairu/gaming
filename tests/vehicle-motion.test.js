import assert from 'node:assert/strict';
import { test } from 'node:test';
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { createVehicleMotion } from '../public/episode-one/vehicle-motion.js';

const make = (extra = {}) => ({ type: 'bus', index: 0, x: 0, z: 0, a: Math.PI, lightsOff: false, ...extra });
// Drives a vehicle by its local velocity and turn rate, as the street's traffic does.
function drive(motion, v, seconds, speedAt, turn = 0, dt = 1 / 60) {
  let low = Infinity, high = -Infinity, lean = 0;
  for (let t = 0; t < seconds; t += dt) {
    const speed = speedAt(t);
    v.a += turn * dt;
    v.x -= Math.sin(v.a) * speed * dt;
    v.z -= Math.cos(v.a) * speed * dt;
    motion.update([v], dt);
    const [, pitch, roll] = motion.sway(v);
    low = Math.min(low, pitch); high = Math.max(high, pitch);
    if (Math.abs(roll) > Math.abs(lean)) lean = roll;
  }
  return { low, high, lean };
}

test('noses dip under braking and tails squat when pulling away', () => {
  for (const type of ['bus', 'keke']) {
    const motion = createVehicleMotion(), v = make({ type });
    const away = drive(motion, v, 2, t => Math.min(4, t * 2.4));
    assert.ok(away.low < -.005, `${type} tail squats: ${away.low}`);
    drive(motion, v, 2, () => 4);
    const stop = drive(motion, v, .8, t => Math.max(0, 4 - t * 5.7));
    assert.ok(stop.high > .015 && stop.high < .05, `${type} nose dips: ${stop.high}`);
    // Local -z is the nose, so it drops while the tail rises.
    drive(motion, v, 4, () => 0);
    assert.ok(Math.abs(motion.sway(v)[1]) < .001, 'the body settles level');
  }
});

test('bodies lean away from the turn, whichever way they are facing', () => {
  for (const a of [0, 1.2, Math.PI]) {
    const motion = createVehicleMotion(), left = make({ a }), right = make({ a });
    const one = drive(motion, left, 2, () => 3.5, .9).lean;
    const other = drive(motion, right, 2, () => 3.5, -.9).lean;
    assert.ok(Math.sign(one) === -Math.sign(other) && Math.abs(one) > .01 && Math.abs(one) < .05, `${one} ${other}`);
    // A positive turn swings the nose toward -x, so the +x side is outside and drops.
    assert.ok(one < 0);
  }
});

test('running engines shake at a standstill; parked and reduced-motion vehicles stay still', () => {
  const motion = createVehicleMotion(), idling = make(), parked = make({ lightsOff: true });
  let shake = 0;
  for (let i = 0; i < 120; i++) {
    motion.update([idling, parked], 1 / 60);
    shake = Math.max(shake, Math.abs(motion.lift(idling)));
    assert.equal(motion.lift(parked, 1, 1), 0);
  }
  assert.ok(shake > .001 && shake < .006, String(shake));
  motion.update([idling], 1 / 60, true);
  assert.equal(motion.lift(idling, 1, 2), 0);
});

test('repositioned vehicles do not lurch, and long frames stay stable', () => {
  const motion = createVehicleMotion(), v = make();
  drive(motion, v, 1, () => 3);
  v.z += 60;
  motion.update([v], 1 / 60);
  assert.equal(motion.sway(v)[1], 0);
  for (let i = 0; i < 40; i++) {
    v.z += (i % 2 ? .1 : .4);
    motion.update([v], .1);
    assert.ok(Math.abs(motion.sway(v)[1]) < .05);
  }
});

test('exhaust puffs leave the pipe of running vehicles only, and never pile up', () => {
  const motion = createVehicleMotion(), v = make(), parked = make({ lightsOff: true, x: 50 });
  let most = 0;
  for (let i = 0; i < 600; i++) {
    motion.update([v, parked], 1 / 60);
    const puffs = motion.smoke([v, parked, ...Array(20).fill(v)], 1 / 60, w => [w.x, .3, w.z]);
    most = Math.max(most, puffs.length);
    assert.ok(puffs.every(p => p.x < 25 && p.age < p.life));
  }
  assert.ok(most > 0 && most <= 48);
  for (let i = 0; i < 150; i++) motion.smoke([], 1 / 60, null);
  assert.equal(motion.smoke([], 1 / 60, null).length, 0);
});

test('the street module that draws the vehicles parses', () => {
  const file = fileURLToPath(new URL('../public/episode-one/igun-street.js', import.meta.url));
  const { status, stderr } = spawnSync(process.execPath, ['--check', '--input-type=module'], { input: readFileSync(file) });
  assert.equal(status, 0, String(stderr));
});
