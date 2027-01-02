import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRoofBalance, createRoofIdleDelay } from '../public/episode-one/venus-roof-balance.js';

test('stationary roofs have no fabricated acceleration and hold their posture', () => {
  const balance = createRoofBalance(() => .5), vehicle = { x: 0, z: 0, a: 0 };
  const initial = balance.update(.025, vehicle, true);
  let result;
  for (let i = 0; i < 100; i++) result = balance.update(.025, vehicle, true);
  assert.equal(result.forward, 0); assert.equal(result.lateral, 0);
  assert.equal(result.posture, initial.posture);
  assert.ok(result.blend > .99);
});

test('acceleration and braking counterbalance in opposite directions and release immediately', () => {
  const balance = createRoofBalance(() => .5), vehicle = { x: 0, z: 0, a: 0 };
  balance.update(.025, vehicle, true);
  for (let i = 1; i <= 15; i++) { vehicle.z += i * .005; balance.update(.025, vehicle, true); }
  vehicle.z += .09;
  const accelerating = balance.update(.025, vehicle, true);
  assert.ok(accelerating.forward > 0 && accelerating.forward <= .16);
  for (let i = 15; i >= 0; i--) { vehicle.z += i * .003; balance.update(.025, vehicle, true); }
  const braking = balance.update(.025, vehicle, true);
  assert.ok(braking.forward < 0);
  assert.equal(balance.update(.025, vehicle, false), null);
});

test('roof squat is the default and returns three seconds after movement', () => {
  const idle = createRoofIdleDelay();
  const bus = {};
  assert.equal(idle.update(.025, bus, false), false); // Landing recovery.
  assert.equal(idle.update(.025, bus, true), true);
  assert.equal(idle.update(.025, bus, false, true), false);
  assert.equal(idle.update(2.9, bus, true), false);
  assert.equal(idle.update(.025, bus, false, true), false);
  assert.equal(idle.update(1, bus, true), false);
  assert.equal(idle.update(2, bus, true), true);
  assert.equal(idle.update(.025, bus, false, true), false);
  assert.equal(idle.update(0, null, false), false);
  assert.equal(idle.update(.025, bus, true), true);
});

test('she only ever settles into her crouch on a roof, never lying back', () => {
  const idle = createRoofIdleDelay(), roof = {};
  for (let i = 0; i < 20; i++) {
    idle.update(.025, roof, false, true);
    assert.equal(idle.update(3, roof, true), true);
  }
  assert.equal('reclining' in idle, false);
});

test('uneven frames on a smooth road are not felt as jolts, but hard braking is', () => {
  let n = 7;
  const random = () => (n = (n * 16807) % 2147483647) / 2147483647;
  const balance = createRoofBalance(() => .5), vehicle = { x: 0, z: 0, a: 0 };
  let speed = 4, felt = 0;
  const go = (seconds, brake = 0) => { for (let i = 0; i < seconds * 60; i++) { speed = Math.max(0, speed - brake / 60); vehicle.z += speed / 60 * (.9 + random() * .2); const { forward, lateral } = balance.update(1 / 60, vehicle, true); felt = Math.max(felt, Math.hypot(forward, lateral)); } };
  go(1); felt = 0;
  go(60);
  assert.ok(felt < .025, `${felt}`);
  go(.7, 5.7);
  assert.ok(felt > .05, `${felt}`);
});
