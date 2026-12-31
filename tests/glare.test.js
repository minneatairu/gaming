import test from 'node:test';
import assert from 'node:assert/strict';
import { createGlare, glareOf, roadStreaks } from '../public/episode-one/glare.js';

const view = { cam: { x: 0, y: 1.5, z: 0, yaw: 0, pitch: 0 }, right: [1, 0, 0], up: [0, 1, 0], delta: 1 / 60, level: 1 };
const lamp = (id, z, extra = {}) => ({ id, p: [0, 3, z], k: 0, w: 1, d: [0, 0], c: [1, .8, .4], ...extra });
const setup = (open = () => true) => {
  const quads = [];
  const update = createGlare({ face: (points, color, alpha, uv, out) => { quads.push({ points, alpha }); out.push(points); }, inView: (eye, p, light) => open(light) });
  return (lights, more = {}) => { quads.length = 0; update(lights, { ...view, ...more }); return [...quads]; };
};

test('every light smears at the same tilt', () => {
  const quads = setup()([lamp('a', 10), lamp('b', 30, { k: 2, d: [0, -1] }), lamp('c', 20, { k: 4 })]);
  // Headlamp bursts are square and turned their own way; only the long streaks share the tilt.
  const tilts = quads.filter(({ points: [a, b, c] }) => Math.hypot(b[0] - a[0], b[1] - a[1]) > 2 * Math.hypot(c[0] - b[0], c[1] - b[1])).map(({ points: [a, b] }) => Math.atan2(b[1] - a[1], b[0] - a[0]));
  assert.equal(tilts.length, 3);
  for (const tilt of tilts) assert.ok(Math.abs(tilt - tilts[0]) < 1e-9);
});

test('glare follows the light: facing lamps, braking, the dark, and never the whole screen', () => {
  const head = facing => glareOf({ k: 2, w: 1, facing, distance: 15 }).strength;
  assert.ok(head(1) > .9 && head(.1) === 0);
  assert.ok(glareOf({ k: 2, w: 1, facing: 1, distance: 15 }).spread > 2 * glareOf({ k: 2, w: 1, facing: .3, distance: 15 }).spread);
  const tail = brake => glareOf({ k: 3, w: 1, brake, distance: 12 });
  assert.ok(tail(1).strength > tail(0).strength && tail(1).spread > tail(0).spread);
  assert.ok(glareOf({ k: 0, w: .5, distance: 20, dark: 1 }).strength > glareOf({ k: 0, w: .5, distance: 20 }).strength);
  assert.equal(glareOf({ k: 0, w: 1, distance: .8 }).strength, 0);
  for (let distance = 1; distance < 90; distance++) assert.ok(glareOf({ k: 2, w: 1, distance }).length / distance < .26);
});

test('a hidden light fades out, a dead one has no glare, and the setting turns it all off', () => {
  let open = true;
  const run = setup(() => open);
  const [before] = run([lamp('a', 12)]);
  open = false;
  let quads;
  for (let i = 0; i < 5; i++) quads = run([lamp('a', 12)]);
  assert.ok(quads.length && quads[0].alpha < before.alpha);
  for (let i = 0; i < 40; i++) quads = run([lamp('a', 12)]);
  assert.equal(quads.length, 0);
  open = true;
  run([lamp('a', 12)], { delta: 0 });
  open = false;
  for (let i = 0; i < 4; i++) quads = run([lamp('a', 12)], { delta: 0 });
  assert.equal(quads.length, 0, 'reduced motion must not leave glare hanging over a hidden light');
  open = true;
  assert.equal(run([lamp('b', 12, { w: 0 }), lamp('c', -12)]).length, 0);
  assert.equal(run([lamp('d', 12)], { level: 0 }).length, 0);
  assert.ok(run(Array.from({ length: 200 }, (_, i) => lamp(`n${i}`, 10 + i * .2))).length <= 44 * 4);
});

test('road streaks run in line with the eye, short of the light, and only for lights in view', () => {
  const quads = [], cam = { x: 2, y: 1.7, z: 0 };
  const run = lit => { quads.length = 0; roadStreaks(lit, { cam, face: (points, color, alpha) => quads.push({ points, alpha }) }); return [...quads]; };
  const light = lamp('a', 25, { p: [-3, 6, 25] });
  const points = run([{ light, amount: 1, facing: 1 }]).flatMap(quad => quad.points);
  assert.ok(points.length);
  const along = Math.hypot(-5, 25);
  for (const [x, y, z] of points) {
    const reach = ((x - cam.x) * -5 + z * 25) / along, aside = ((x - cam.x) * 25 + z * 5) / along;
    assert.equal(y, 0);
    assert.ok(reach > 0 && reach < along && Math.abs(aside) < .08 * reach + .05);
  }
  assert.equal(run([{ light, amount: 0, facing: 1 }]).length, 0);
  assert.equal(run([{ light: { ...light, k: 2, d: [0, 1] }, amount: 1, facing: -1 }]).length, 0, 'headlights facing away');
  const tail = brake => run([{ light: { ...light, k: 3, brake }, amount: 1, facing: 1 }])[0].alpha;
  assert.ok(tail(1) > tail(0));
});

test('turning the glare off leaves the road its reflections', () => {
  const update = createGlare({ face() {}, inView: () => true });
  assert.equal(update([lamp('a', 12)], { ...view, level: 0 }).length, 0);
  assert.equal(update.lit.length, 1);
});

test('a flare holds its angle as she walks by, and only reaches or shrinks', () => {
  const run = setup(), shapes = z => run([lamp('a', 14, { p: [4, 3, 14] })], { cam: { ...view.cam, z } })
    .map(({ points: [a, b] }) => [Math.atan2(b[1] - a[1], b[0] - a[0]), Math.hypot(b[0] - a[0], b[1] - a[1])]);
  const from = shapes(0), to = shapes(3), again = shapes(3);
  assert.ok(from.length === 4 && to.every(([angle], i) => Math.abs(angle - from[i][0]) < 1e-9));
  assert.ok(to.some(([, size], i) => Math.abs(size - from[i][1]) > .01));
  assert.deepEqual(again, to, 'standing still, it is still');
});
