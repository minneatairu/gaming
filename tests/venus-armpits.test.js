import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as THREE from 'three';
import { shapeArmpits } from '../public/episode-one/venus-armpits.js';

const bones = ['spine_03x', 'arm_stretchl', 'arm_stretchr'].map(name => Object.assign(new THREE.Bone(), { name }));
// A fold of skin up her left side, over the crease and down the inside of her arm, and a corner far from it.
const STEPS = 40, COLUMNS = 6;
function body() {
  const position = [], normal = [], skinIndex = [], skinWeight = [], index = [];
  const add = (x, y, z, arm) => {
    position.push(x + .021, y, z); normal.push(0, 0, 1); skinIndex.push(0, 1, 0, 0); skinWeight.push(1 - arm, arm, 0, 0);
  };
  for (let i = 0; i <= STEPS; i++) for (let j = 0; j < COLUMNS; j++) {
    const across = i / STEPS * 2 - 1; // From her side to her arm.
    add(.157 + across * .03, 1.462 - .1 * across ** 2, -.09 + j * .018, across > 0 ? 1 : 0);
    if (i < STEPS && j < COLUMNS - 1) {
      const a = i * COLUMNS + j;
      index.push(a, a + 1, a + COLUMNS, a + 1, a + COLUMNS + 1, a + COLUMNS);
    }
  }
  add(0, 1.2, 0, 0);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
  geometry.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(skinIndex, 4));
  geometry.setAttribute('skinWeight', new THREE.Float32BufferAttribute(skinWeight, 4));
  geometry.setIndex(index);
  return { geometry, skeleton: { bones } };
}

test('her armpit is raised, her ribs stay with her chest and the weights still add up', () => {
  const her = body(), was = her.geometry.attributes.position.clone();
  shapeArmpits(THREE, her);
  const { position, skinIndex, skinWeight } = her.geometry.attributes;
  const crease = STEPS / 2 * COLUMNS + 2, far = position.count - 1;
  const arm = i => [0, 1, 2, 3].reduce((sum, k) => sum + (skinIndex.getComponent(i, k) === 1 ? skinWeight.getComponent(i, k) : 0), 0);
  assert.ok(position.getY(crease) > was.getY(crease) + .05, 'the crease moves up');
  assert.ok(arm(0) < .1, 'her side does not follow her arm');
  assert.ok(arm(crease * 2 - 4) > .9, 'her arm does');
  assert.equal(position.getY(far), was.getY(far), 'nothing else moves');
  for (let i = 0; i < position.count; i++) {
    const total = [0, 1, 2, 3].reduce((sum, k) => sum + skinWeight.getComponent(i, k), 0);
    assert.ok(Math.abs(total - 1) < 1e-5);
  }
});

test('only Venus on two legs gets them, after her skin is mended', () => {
  const player = fs.readFileSync('public/episode-one/idia-player.js', 'utf8');
  assert.match(player, /if \(hands\) \{\s+mendSkin\(THREE, hands\.body, model\.getObjectByName\('model002'\)\);\s+shapeArmpits\(THREE, hands\.body\);/);
});
