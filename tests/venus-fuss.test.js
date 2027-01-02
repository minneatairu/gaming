import test from 'node:test';
import assert from 'node:assert/strict';
import { FUSSES, chooseFuss } from '../public/episode-one/venus-fuss.js';
import { swell } from '../public/episode-one/venus-limbs.js';
import { createRingStack, PER_ARM } from '../public/episode-one/bangles.js';

const seeded = (seed = 7) => () => (seed = (seed * 16807) % 2147483647) / 2147483647;

test('she fixes a different thing each time, her shoe least of all, and is never shocked for no reason', () => {
  const random = seeded(), seen = {};
  let last = null;
  for (let i = 0; i < 2000; i++) {
    const next = chooseFuss(random, last, () => true);
    assert.notEqual(next, last);
    assert.notEqual(next, 'shock');
    seen[next] = (seen[next] || 0) + 1;
    last = next;
  }
  assert.equal(Object.keys(seen).length, Object.keys(FUSSES).length - 1);
  for (const name in seen) if (name !== 'shoe') assert.ok(seen.shoe < seen[name], name);
  assert.equal(chooseFuss(random, null, () => false), null);
});

test('with a hand on the roof she only does what one hand can', () => {
  const random = seeded(3);
  for (let i = 0; i < 200; i++) assert.ok(!FUSSES[chooseFuss(random, null, name => !FUSSES[name].free)].free);
});

test('a reach swells up and dies away to nothing', () => {
  assert.equal(swell(0, 0, .5, 2, 2.5), 0);
  assert.equal(swell(1, 0, .5, 2, 2.5), 1);
  assert.equal(swell(2.5, 0, .5, 2, 2.5), 0);
});

test('a bangle taken off one arm goes on the other, and the rest stay in order', () => {
  const left = createRingStack({ random: seeded() }), right = createRingStack({ random: seeded(5) });
  const arm = [[0, 1.4, 0], [.02, 1.13, .02]], run = seconds => { for (let i = 0; i < seconds * 60; i++) for (const s of [left, right]) s.update(...arm, 1 / 60); };
  run(1);
  right.give(left.take());
  assert.deepEqual([left.rings.length, right.rings.length], [PER_ARM - 1, PER_ARM + 1]);
  run(2);
  for (const { rings } of [left, right]) rings.forEach((ring, i) => {
    assert.ok(ring.at.every(Number.isFinite));
    if (i) assert.ok(ring.along > rings[i - 1].along, 'in order');
  });
});

test('her other hand can push them up her arm, and they drop back when it lets go', () => {
  const stack = createRingStack({ random: seeded() }), arm = [[0, 1.4, 0], [.02, 1.13, .02]];
  const run = seconds => { for (let i = 0; i < seconds * 60; i++) stack.update(...arm, 1 / 60); return stack.rings.at(-1).along; };
  const down = run(1);
  stack.hold(.7);
  const pushed = run(.5);
  assert.ok(pushed < down - .05, `${down} to ${pushed}`);
  stack.hold();
  assert.ok(Math.abs(run(1) - down) < .01);
});
