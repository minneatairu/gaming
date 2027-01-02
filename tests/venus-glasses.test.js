import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { polishGlasses } from '../public/episode-one/venus-glasses.js';

// Two flat lenses with ragged outlines, each with a rim standing forward from it, sharing corners and normals.
function pair() {
  const position = [], normal = [], index = [], AROUND = 24, RINGS = 4;
  for (const [cx, cy, cz] of [[.041, 1.928, .157], [-.060, 1.934, .130]]) {
    const first = position.length / 3;
    position.push(cx, cy, cz);
    for (let j = 1; j <= RINGS + 1; j++) for (let i = 0; i < AROUND; i++) {
      const turn = i / AROUND * Math.PI * 2, rim = j > RINGS, reach = Math.min(j, RINGS) / RINGS * .02 + (j >= RINGS && i % 2 ? .0008 : 0) + (rim ? .0005 : 0);
      position.push(cx + Math.cos(turn) * reach, cy + Math.sin(turn) * reach, cz + (rim ? .004 : 0));
    }
    for (let i = 0; i < AROUND; i++) {
      const at = (j, k) => first + 1 + (j - 1) * AROUND + k % AROUND;
      index.push(first, at(1, i), at(1, i + 1));
      for (let j = 1; j <= RINGS; j++) index.push(at(j, i), at(j + 1, i), at(j + 1, i + 1), at(j, i), at(j + 1, i + 1), at(j, i + 1));
    }
  }
  const count = position.length / 3, geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(new Array(count * 4).fill(7), 4));
  geometry.setAttribute('skinWeight', new THREE.Float32BufferAttribute(Array.from({ length: count * 4 }, (_, i) => (i % 4 ? 0 : 1)), 4));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  const wedge = 1 + 2 * RINGS; // Triangles from the middle out; the last two stand up as the rim.
  return { geometry, corners: AROUND * wedge * 3, onLens: i => Math.floor(i / 3) % wedge < wedge - 2 };
}

test('each lens is one smooth mirror with an even outline, and a bezel covers the groove', () => {
  const glasses = pair(), shared = glasses.geometry, was = shared.attributes.position.array.slice();
  polishGlasses(THREE, glasses);
  const { position, normal, skinIndex, skinWeight } = glasses.geometry.attributes;
  assert.notEqual(glasses.geometry, shared);
  assert.deepEqual(shared.attributes.position.array, was, 'her sisters keep theirs');
  const reach = [];
  for (let i = 0; i < glasses.corners; i++) {
    if (!glasses.onLens(i)) continue;
    assert.ok(normal.getZ(i) > .999, 'the rim does not bend the reflection');
    const away = Math.hypot(position.getX(i) - .041, position.getY(i) - 1.928);
    if (away > .018) reach.push(away);
  }
  assert.ok(Math.max(...reach) - Math.min(...reach) < .0004, 'the outline is even');
  assert.ok(position.count > shared.index.count, 'there is a bezel');
  const [a, b, c] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()], n = new THREE.Vector3();
  for (let i = shared.index.count; i < position.count; i += 3) { // Faces the way it is shaded, or it would not be drawn.
    a.fromBufferAttribute(position, i); b.fromBufferAttribute(position, i + 1).sub(a); c.fromBufferAttribute(position, i + 2).sub(a);
    assert.ok(b.cross(c).dot(n.fromBufferAttribute(normal, i)) > 0);
  }
  for (let i = 0; i < position.count; i++) assert.ok(skinIndex.getX(i) === 7 && skinWeight.getX(i) === 1, 'it all stays on her head');
});

test('glasses it does not know are left alone', () => {
  const geometry = new THREE.BoxGeometry(1, 1, 1), other = { geometry };
  polishGlasses(THREE, other);
  polishGlasses(THREE, undefined);
  assert.equal(other.geometry, geometry);
});
