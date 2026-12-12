const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const test = require('node:test');
const source = fs.readFileSync('public/episode-one/idia-sequence.js', 'utf8');
const start = source.indexOf('export function smoothIdiaYaw');
const end = source.indexOf('export function createIdiaSequence');
const turn = vm.runInNewContext(source.slice(start, end).replace('export function', 'function') + '\nsmoothIdiaYaw');

test('Idia turns gradually instead of snapping to the next direction', () => {
  const next = turn(0, Math.PI / 2, 1 / 60);
  assert.ok(next > 0 && next < 0.11);
  let yaw = 0;
  for (let frame = 0; frame < 120; frame++) yaw = turn(yaw, Math.PI / 2, 1 / 60);
  assert.ok(Math.abs(yaw - Math.PI / 2) < 0.001);
});
test('Idia takes the short turn across the angle boundary', () => {
  const current = Math.PI - 0.1;
  const next = turn(current, -Math.PI + 0.1, 1 / 60);
  assert.ok(next > current && next - current < 0.02);
});
test('turn response is consistent across frame rates and does not turn while paused', () => {
  function simulate(fps) { let yaw = 0; for (let i = 0; i < fps; i++) yaw = turn(yaw, 1, 1 / fps); return yaw; }
  assert.ok(Math.abs(simulate(30) - simulate(120)) < 1e-12);
  assert.equal(turn(0.5, 2, 0), 0.5);
});

test('longer Idia body has a slower turn response and a bounded angular speed', () => {
  for (const delta of [1 / 120, 1 / 60, 1 / 30, 0.1]) {
    const next = turn(0, Math.PI, delta, 2, 0.9);
    assert.ok(next <= 0.9 * delta + 1e-12);
    assert.ok(next < turn(0, Math.PI, delta));
  }
  assert.equal(turn(0.5, 2, 0, 2, 0.9), 0.5);
  let yaw = 0;
  for (let i = 0; i < 600; i++) yaw = turn(yaw, Math.PI / 2, 1 / 60, 2, 0.9);
  assert.ok(Math.abs(yaw - Math.PI / 2) < 0.001);
});
