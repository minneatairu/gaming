import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createPowerSupplyHistory } from '../public/episode-one/power-supply-history.js';

test('records actual power transitions against active gameplay time', () => {
  const history = createPowerSupplyHistory();
  history.start(true);
  history.advance(30);
  history.setPowered(false);
  history.advance(10);
  history.advance(0); // A paused frame has no gameplay time.
  history.setPowered(true);
  history.advance(20);
  const state = history.getSnapshot();
  assert.equal(state.elapsed, 60);
  assert.equal(state.downtime, 10);
  assert.equal(state.outages, 1);
  assert.equal(Math.round(state.availability), 83);
  assert.deepEqual(state.transitions, [
    { time: 0, powered: true },
    { time: 30, powered: false },
    { time: 40, powered: true },
  ]);
});

test('reset clears the session and subscribers receive live updates', () => {
  const history = createPowerSupplyHistory();
  const updates = [];
  const unsubscribe = history.subscribe(state => updates.push(state));
  history.start(false);
  history.advance(2);
  history.setPowered(true);
  assert.equal(history.getSnapshot().outages, 1);
  assert.equal(history.getSnapshot().downtime, 2);
  history.reset();
  assert.deepEqual(history.getSnapshot().transitions, []);
  assert.equal(history.getSnapshot().elapsed, 0);
  assert.equal(history.getSnapshot().outages, 0);
  assert.ok(updates.length >= 4);
  unsubscribe();
});
