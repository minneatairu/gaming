import test from 'node:test';
import assert from 'node:assert/strict';
import { DEPTH, createPitPlan, headingAround } from '../public/episode-one/home-pit.js';
import { HOME, MEMBERS, PIT, WALKERS, strollWalker, turnMember } from '../public/episode-one/home-world.js';

const facing = 0.4, plan = createPitPlan({ x: 10, z: 20, facing });

test('the steps go down into the pit a little at a time, and up again', () => {
  let last = 0, biggest = 0;
  for (let out = 4.5; out > 0; out -= 0.02) {
    const { x, z } = plan.point(0, out), level = plan.elevation(x, z);
    assert.ok(level <= last + 1e-9);
    biggest = Math.max(biggest, last - level);
    last = level;
    assert.equal(plan.overlap(x, z, 0.3), 0, 'the way down is clear');
  }
  assert.equal(last, -DEPTH);
  assert.ok(biggest < 0.1, `no sudden drop: ${biggest}`);
});

test('the sofa and its edge can only be passed by the steps', () => {
  for (let angle = 0.6; angle < Math.PI * 2 - 0.6; angle += 0.2) {
    for (const out of [2.5, 3, 3.6]) { const { x, z } = plan.point(angle, out); assert.ok(plan.overlap(x, z, 0.3) > 0); }
    for (const out of [2.1, 4.2]) { const { x, z } = plan.point(angle, out); assert.equal(plan.overlap(x, z, 0.3), 0); }
  }
});

test('she can hop onto the cushions and over the back, but not walk through either', () => {
  const on = plan.point(1.5, 2.85), back = plan.point(1.5, 3.4);
  const seat = plan.elevation(on.x, on.z), top = plan.elevation(back.x, back.z);
  assert.ok(seat > -DEPTH + 0.4 && seat < 0 && top > 0);
  assert.equal(plan.overlap(on.x, on.z, 0.3, seat), 0, 'she can stand on the cushions');
  assert.equal(plan.overlap(back.x, back.z, 0.3, top), 0, 'and on the back');
  assert.ok(plan.overlap(back.x, back.z, 0.3, seat) > 0, 'the back stops her from the cushions');
  assert.ok(plan.overlap(back.x, back.z, 0.3, 0) > 0, 'and from the floor outside');
});

test('Venus can sit anywhere on the sofa, facing in, but not on a member', () => {
  for (const angle of [0.8, 1.5, Math.PI, -1.2]) {
    const { x, z } = plan.point(angle, 1.95), seat = plan.nearestSeat(x, z);
    assert.ok(seat?.chair);
    assert.ok(Math.cos(seat.yaw - Math.atan2(plan.x - seat.x, plan.z - seat.z)) > 0.999);
    assert.ok(seat.y > -DEPTH && seat.feet.every(foot => foot.y === -DEPTH));
    assert.equal(plan.overlap(seat.approach.x, seat.approach.z, 0.3), 0, 'she can stand where she sits down from');
    const other = plan.nearestSeat(x, z, [seat]);
    assert.ok(!other || Math.hypot(other.x - seat.x, other.z - seat.z) > 0.95);
  }
  assert.equal(plan.nearestSeat(plan.x, plan.z), null, 'not from the middle');
  assert.equal(plan.nearestSeat(...Object.values(plan.point(1, 4.5))), null, 'not from above');
  let free = 0;
  for (let angle = -3; angle < 3; angle += 0.1) { const { x, z } = PIT.point(angle, 1.95); if (PIT.nearestSeat(x, z, MEMBERS)) free++; }
  assert.ok(free > 15, `plenty of places left: ${free}`);
});

test('the members are down in the pit, two of them on the sofa, and out of the way of the steps', () => {
  assert.equal(MEMBERS.filter(member => member.seated).length, 2);
  for (const { x, z, seated } of MEMBERS) {
    const { out, angle } = PIT.around(x, z);
    assert.ok(out < (seated ? 3 : 2));
    assert.ok(Math.abs(angle) > 1);
  }
  const her = { ...MEMBERS[0], rest: MEMBERS[0].heading, steps: 0 }, heading = her.heading;
  for (let i = 0; i < 120; i++) turnMember(her, 1 / 30, { x: PIT.x, z: PIT.z - 1 });
  assert.equal(her.heading, heading, 'she stays seated');
  assert.ok(Math.abs(her.look) > 0.05 && Math.abs(her.look) <= 0.95, 'and looks');
});

test('the leopards walk round the pit and never step into it', () => {
  const round = { x: PIT.x, z: PIT.z, room: PIT.room, around: true };
  const all = WALKERS.map(spec => {
    const route = spec.route.map(([x, z]) => [HOME.x + x * 0.15, HOME.z + 10 - (z + 20) * 0.15]);
    return { x: route[0][0], z: route[0][1], route, next: 1, heading: 0, speed: 1.8 * spec.pace, turn: spec.turn, gait: 1, watched: 0, rested: 0 };
  });
  let nearest = Infinity;
  for (let i = 0; i < 30 * 240; i++) for (const one of all) {
    strollWalker(one, 1 / 30, all, { x: PIT.x + 1, z: PIT.z }, [round]);
    nearest = Math.min(nearest, PIT.around(one.x, one.z).out);
  }
  assert.ok(nearest > 4, `nearest ${nearest}`);
  const past = headingAround({ x: 0, z: -10 }, { x: 0.5, z: 10 }, { x: 0, z: 0, room: 4 });
  assert.ok(Math.abs(past) > 0.35 && Math.abs(past) < 0.6);
  assert.equal(headingAround({ x: 0, z: -10 }, { x: 9, z: -10 }, { x: 0, z: 0, room: 4 }), Math.PI / 2, 'straight on when nothing is in the way');
});
