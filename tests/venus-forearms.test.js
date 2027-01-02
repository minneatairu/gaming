import test from 'node:test';
import assert from 'node:assert/strict';
import { elbowHold, START } from '../public/episode-one/venus-forearms.js';
import { holdFingers, poseHand, POSES } from '../public/episode-one/venus-hands.js';
import { soleHold } from '../public/episode-one/venus-heels.js';
import * as THREE from 'three';

test('her elbow shares its bend evenly and hands over completely on either side', () => {
  assert.deepEqual(elbowHold(START), [1, 0, 0]);
  assert.deepEqual(elbowHold(.2), [0, 0, 1]);
  for (let s = -.06; s <= .06; s += .01) assert.ok(Math.abs(elbowHold(s).reduce((a, b) => a + b) - 1) < 1e-9);
});

test('each finger moves with its own bones, and her wrist with none', () => {
  const fingers = poseHand(THREE), hold = holdFingers(fingers);
  assert.ok(hold(0, -.05, 0).reduce((sum, [, , share]) => sum + share, 0) < .01);
  fingers.forEach(({ limbs }, which) => {
    const [x, y, z, ex, ey, ez] = limbs.at(-1), held = hold((x + ex) / 2, (y + ey) / 2, (z + ez) / 2);
    const [finger, , share] = held.sort((a, b) => b[2] - a[2])[0];
    assert.equal(finger, which);
    assert.ok(share > .7, `finger ${which}: ${share}`);
  });
});

test('every hand pose covers every finger, and a fist is closed further than a grip', () => {
  const curl = (pose, name) => POSES[pose][name].reduce((a, b) => a + b);
  for (const name of ['index', 'middle', 'ring', 'pinky', 'thumb']) {
    for (const pose of Object.keys(POSES)) assert.equal(POSES[pose][name].length, 3);
    assert.ok(curl('flat', name) < curl('ledge', name) && curl('ledge', name) < curl('grip', name) && curl('grip', name) < curl('fist', name));
  }
});

test('her soles bend with her shoes, under the ball of her foot only', () => {
  assert.equal(soleHold(.05), 1);
  assert.equal(soleHold(-.15), 0);
  assert.ok(soleHold(-.035) > .4 && soleHold(-.035) < .6);
});

test('at rest her fingers hang together, each more curled than the last', () => {
  const curl = name => POSES.loose[name].reduce((a, b) => a + b), four = ['index', 'middle', 'ring', 'pinky'].map(curl);
  assert.ok(four.every((bend, i) => !i || bend > four[i - 1]), String(four));
  assert.ok(four[3] < POSES.ledge.index.reduce((a, b) => a + b), 'looser than when she holds on to something');
  assert.ok(POSES.loose.spread < .5 && POSES.loose.near > 0);
});
