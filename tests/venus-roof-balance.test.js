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

test('roof squat waits for uninterrupted idle and releases on input or reboarding', () => {
  const idle = createRoofIdleDelay();
  const bus = {};
  assert.equal(idle.update(.025, bus, true), false);
  for (let i = 0; i < 39; i++) assert.equal(idle.update(.1, bus, true), false);
  assert.equal(idle.update(.11, bus, true), true);
  assert.equal(idle.update(.025, bus, false), false);
  assert.equal(idle.update(.025, bus, true), false);
  assert.equal(idle.update(0, null, false), false);
  assert.equal(idle.update(.025, bus, true), false);
});
