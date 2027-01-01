import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { buildCathedral, ENTRANCE, gableTop } from '../public/episode-one/cathedral.js';

const street = readFileSync(new URL('../public/episode-one/igun-street.js', import.meta.url), 'utf8');
const faces = [];
const built = buildCathedral({ z: 27.5, face: (...piece) => faces.push(piece), bulb: anchor => anchor });
const inside = (x, y, z) => built.solids.some(([x0, y0, z0, x1, y1, z1]) => x > x0 && x < x1 && y > y0 && y < y1 && z > z0 && z < z1);

test('the far-left gate is the open way home, and every other gate is shut', () => {
  const { door } = built;
  assert.equal(door.z, 27.5 + ENTRANCE.a);
  assert.ok(ENTRANCE.a < -6);
  // Clear from the road to the doorway itself, as wide as she is.
  for (let x = -6; x > door.x + 0.1; x -= 0.1) for (const aside of [-0.45, 0, 0.45]) assert.ok(!inside(x, 1, door.z + aside), `blocked at ${x}`);
  for (const shut of [0, 4, -4, 7.1]) {
    let met = false;
    for (let x = -6; x > -10.3; x -= 0.05) met ||= inside(x, 1, 27.5 + shut);
    assert.ok(met, `no gate at ${shut}`);
  }
});

test('it is light, and every face is well formed', () => {
  const triangles = faces.reduce((sum, [points]) => sum + points.length - 2, 0);
  assert.ok(triangles < 6000, `${triangles} triangles`);
  for (const [points, , , uv] of faces) {
    assert.equal(uv.length, points.length);
    assert.ok(points.flat().every(Number.isFinite));
  }
});

test('the gable peaks in the middle and its roof can be stood on', () => {
  assert.ok(gableTop(0) > gableTop(3) && gableTop(3) > gableTop(6.5));
  assert.equal(gableTop(2), gableTop(-2));
  const [roof] = built.platforms;
  for (const { box } of built.upper.slice(3, -1)) assert.ok(box[4] <= roof.heightAt(-12, (box[2] + box[5]) / 2));
});

test('the street gives it two plots, its own bulbs and the door home', () => {
  assert.match(street, /const isCathedralSlot = side === -1 && \(leftSideHouseCount === 2 \|\| leftSideHouseCount === 3\);/);
  assert.match(street, /const homeDoor = cathedral\.door;/);
  assert.equal(built.lamps.length, 2);
});

test('its ticker welcomes her home, across the porch and in front of it', () => {
  assert.match(street, /message: 'Welcome Home, Please Enter'/);
  const { front, ends, top, height } = built.sign, [x0, y0, z0, , y1, z1] = [...built.ceilings.find(box => box[1] === 3.45)];
  assert.ok(ends[0] > z0 && ends[1] < z1 && top < y1 && top - height > y0);
  assert.ok(front > -6.9 && front < -6.7 && x0 < front);
});

test('it is ribbed terracotta and white all over, and nothing hangs in the open entrance', () => {
  const kinds = new Set(faces.map(([, , mat]) => mat));
  assert.ok(kinds.has(23) && !kinds.has(24), 'no dressed blocks');
  const { door } = built;
  for (const [points, , mat] of faces) {
    if (mat !== 13) continue;
    for (const [x, y, z] of points) assert.ok(x < door.x + 0.05 || y > door.height + 0.3 || Math.abs(z - door.z) > door.width / 2 + 0.2, 'a bar in the entrance');
  }
});
