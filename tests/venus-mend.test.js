import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { findHole } from '../public/episode-one/venus-mend.js';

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
  assert.match(player, /const hands = variant === 'B' \? giveHands\(THREE, model\) : null;\s+if \(hands\) \{\s+mendSkin\(THREE, hands\.body\);/);
});
