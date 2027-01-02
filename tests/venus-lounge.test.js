import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { ankleBend } from '../public/episode-one/venus-limbs.js';
import { LOUNGES, chooseLounge, roomBehind } from '../public/episode-one/venus-lounge.js';

const slab = (deep, slope = 0, wide = 9) => (z, x) => z <= 0 && z > -deep && Math.abs(x) < wide ? z * slope : -Infinity;

test('there is room to bring her feet up on a deep level roof, and not on a ledge, a slope or a corner', () => {
  const most = Math.max(...Object.values(LOUNGES).map(l => l.back));
  assert.ok(roomBehind(slab(3), 0) >= most);
  assert.ok(roomBehind(slab(.45), 0) < .39);
  assert.equal(roomBehind(slab(3, .9), 0) >= .39, false);
  assert.equal(roomBehind(slab(3, 0, .2), 0), 0);
  // The roof of a bus, as measured: domed, and higher behind her than at its edge.
  const dome = (z, x) => z <= 0 ? .15 * (1 - Math.exp(z * 3.5)) - .09 : -Infinity;
  assert.ok(roomBehind(dome, 0) >= most);
  const luggage = (z, x) => z < -.5 ? .4 : slab(3)(z, x);
  assert.ok(roomBehind(luggage, 0) < .39);
});

test('she never takes up the same pose twice running, or one there is no room for', () => {
  let n = 1;
  const random = () => (n = (n * 16807) % 2147483647) / 2147483647, seen = new Set();
  let last = null;
  for (let i = 0; i < 300; i++) {
    const next = chooseLounge(random, last, 1);
    assert.notEqual(next, last);
    seen.add(last = next);
    assert.equal(chooseLounge(random, null, .1), 'knee');
  }
  assert.equal(seen.size, Object.keys(LOUNGES).length);
  assert.equal(chooseLounge(random, 'knee', .1), null);
});

test('an ankle reads 0 in line with the shin, and below it once it points past straight, however she is turned', () => {
  for (const turn of [0, 1.3]) for (const bend of [.6, 0, -.7]) {
    const root = new THREE.Group(), shin = new THREE.Bone(), foot = new THREE.Bone(), toe = new THREE.Bone();
    root.add(shin); shin.add(foot); foot.add(toe);
    foot.position.set(0, -.6, 0);
    toe.position.set(0, -.2 * Math.cos(bend), .2 * Math.sin(bend)); // Toes ahead of her, +z.
    root.rotation.y = turn; shin.rotation.x = .4;
    root.updateMatrixWorld(true);
    assert.ok(Math.abs(ankleBend(THREE, shin, foot, toe, new THREE.Quaternion()).angle - bend) < 1e-6);
  }
});
