import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createRoofKnock, roofKnockLift } from '../public/episode-one/roof-knock.js';

test('two taps produce exactly two contact frames even if pressed again during the gesture', () => {
  const bus = {}, knock = createRoofKnock();
  knock.press(bus, 100);
  assert.equal(knock.update(bus, 200, .01), null);
  knock.press(bus, 350);
  const strikes = [];
  for (let i = 0; i < 40; i++) {
    if (i === 7) knock.press(bus, 500);
    const pose = knock.update(bus, 350 + i * 20, .02);
    if (pose && pose.strike !== null) {
      strikes.push(pose.strike);
      assert.equal(roofKnockLift(pose.time), 0);
    }
  }
  assert.deepEqual(strikes, [0, 1]);
  assert.equal(knock.active, false);
});

test('a single tap stands up and leaving the vehicle cancels pending strikes', () => {
  const bus = {}, knock = createRoofKnock();
  knock.press(bus, 10);
  assert.deepEqual(knock.update(bus, 361, .01), { stand: true });
  knock.press(bus, 400);
  knock.press(bus, 500);
  assert.equal(knock.update(null, 600, .5), null);
  assert.equal(knock.active, false);
});
