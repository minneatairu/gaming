import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as THREE from 'three';
import { findHole, mendSkin } from '../public/episode-one/venus-mend.js';

// A flat 6 by 6 sheet, every triangle with corners of its own, as at a seam in the print.
const sheet = missing => {
  const points = [], index = [];
  for (let i = 0; i < 6; i++) for (let j = 0; j < 6; j++) {
    if (missing.some(([a, b]) => a === i && b === j)) continue;
    for (const [x, y] of [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]]) { index.push(points.length); points.push([i + x, j + y, 0]); }
  }
  const read = k => i => points[i][k];
  return { attributes: { position: { count: points.length, getX: read(0), getY: read(1), getZ: read(2) } }, index: { count: index.length, getX: i => index[i] }, points };
};
const where = { at: [3, 3, 0], reach: 2.9 };

test('a gap in the skin is found once, edge to edge, and whole skin is left alone', () => {
  const torn = sheet([[2, 2], [2, 3], [3, 3]]), loop = findHole(torn, where);
  assert.equal(loop.length, 8);
  loop.forEach((i, n) => {
    const a = torn.points[i], b = torn.points[loop[(n + 1) % loop.length]];
    assert.equal(Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]), 1, 'each corner is next to the last');
  });
  assert.equal(findHole(sheet([]), where), null);
});

test('only Venus is mended, once her skin is her own', () => {
  const player = fs.readFileSync('public/episode-one/idia-player.js', 'utf8');
  assert.match(player, /const hands = variant === 'B' \? giveHands\(THREE, model\) : null;[^\n]*\n[^\n]*\n\s+if \(hands\) \{\s+mendSkin\(THREE, hands\.body, model\.getObjectByName\('model002'\)\);/);
});

test('the dip in the back of her neck is filled, and her necklace moves out with it', () => {
  // A plain tube for her neck, pinched in the middle, with a thread around it.
  const TURNS = 48, RINGS = 24, pinched = y => .084 - .012 * Math.exp(-(((y - 1.80) / .02) ** 2));
  const tube = (rings, at) => {
    const position = [], index = [];
    for (let j = 0; j <= rings; j++) for (let i = 0; i < TURNS; i++) {
      const [y, reach] = at(j / rings), turn = i / TURNS * Math.PI * 2;
      position.push(.02 + Math.sin(turn) * reach, y, -.01 + Math.cos(turn) * reach);
      if (j < rings) {
        const a = j * TURNS + i, b = j * TURNS + (i + 1) % TURNS;
        index.push(a, b, a + TURNS, b, b + TURNS, a + TURNS);
      }
    }
    const geometry = new THREE.BufferGeometry(), count = position.length / 3;
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
    geometry.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(new Array(count * 4).fill(0), 4));
    geometry.setAttribute('skinWeight', new THREE.Float32BufferAttribute(Array.from({ length: count * 4 }, (_, i) => (i % 4 ? 0 : 1)), 4));
    geometry.setIndex(index);
    geometry.computeVertexNormals();
    return geometry;
  };
  const body = { geometry: tube(RINGS, t => [1.66 + t * .24, pinched(1.66 + t * .24)]) };
  const chain = { geometry: tube(1, t => [1.795 + t * .002, .074]) }, shared = chain.geometry, was = shared.attributes.position.array.slice();
  const back = geometry => { // How far out she reaches straight behind, nearest the pinch.
    const { position } = geometry.attributes;
    let best = [9];
    for (let i = TURNS / 2; i < position.count; i += TURNS) best = [[Math.abs(position.getY(i) - 1.80), -.01 - position.getZ(i)], best].sort((a, b) => a[0] - b[0])[0];
    return best[1];
  };
  const pinch = back(body.geometry), thread = back(chain.geometry);
  mendSkin(THREE, body, chain);
  assert.ok(back(body.geometry) > pinch + .006, 'the dip is filled');
  assert.ok(back(chain.geometry) > thread + .004, 'the necklace is not buried');
  assert.deepEqual(shared.attributes.position.array, was, 'her sisters keep theirs');
});
