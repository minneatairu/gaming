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

test('the alternate roof idle is chosen once after standing and only on a clear roof', () => {
  let rolls = 0;
  const idle = createRoofIdleDelay(3, () => { rolls++; return .2; });
  const roof = {};
  idle.update(.025, roof, true);
  assert.equal(idle.reclining, false);
  idle.update(.025, roof, false, true);
  idle.update(3, roof, true, false, () => true);
  assert.equal(idle.reclining, true);
  idle.update(1, roof, true);
  assert.equal(rolls, 1);
  idle.update(.025, roof, false, true);
  assert.equal(idle.reclining, false);
  idle.update(3, roof, true, false, () => false);
  assert.equal(idle.reclining, false);
});
