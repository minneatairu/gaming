import test from 'node:test';
import assert from 'node:assert/strict';
import { createGiant } from '../public/episode-one/home-giant.js';
import { PLACES, aboard, boarding, createClimber, onGiant, updateClimber } from '../public/episode-one/home-climbers.js';
import { RESTS } from '../public/episode-one/venus-climb.js';
import { MEMBERS } from '../public/episode-one/home-world.js';

const step = 1 / 30;
function visit(seconds, venus = { x: 600, z: 4.6 }, each = () => {}) {
  const giant = createGiant(), members = PLACES.map((spot, n) => createClimber(spot, MEMBERS[n]));
  for (let i = 0; i < seconds * 30; i++) {
    const here = venus.on ? (([x, z]) => ({ x, z, up: true }))(giant.point(...venus.on)) : venus;
    giant.passengers = members.filter(aboard);
    giant.update(step, here, Boolean(venus.on), members.some(boarding));
    for (const her of members) { const was = { x: her.x, z: her.z, y: her.y }; updateClimber(her, step, giant, here, i * step); each(her, was, giant, i * step); }
  }
  return { giant, members };
}

test('they go one after another, and all of them reach her back', () => {
  const left = new Map(), climbing = [];
  const { giant, members } = visit(40, undefined, (her, was, giant, t) => {
    if (her.state !== 'waiting' && !left.has(her)) left.set(her, t);
    if (her.state === 'pulling') climbing.push([t.toFixed(2), her]);
  });
  const times = [...left.values()];
  for (let n = 1; n < times.length; n++) assert.ok(times[n] - times[n - 1] > 2.5);
  const at = new Map();
  for (const [t, her] of climbing) { assert.ok(!at.has(t) || at.get(t) === her, 'never two climbing at once'); at.set(t, her); }
  assert.ok(members.every(her => her.state === 'seated'));
  assert.equal(new Set(members.map(her => her.spot.pose)).size, 4);
  members.forEach((a, n) => members.slice(n + 1).forEach(b => assert.ok(Math.hypot(a.u - b.u, a.w - b.w) > 0.9)));
  assert.ok(!giant.taken(0.5 * members[0].side, 1.9), 'room is left for Venus');
  assert.ok(giant.v > 0.7, 'and the giant walks on');
});

test('nobody jumps from one place to another', () => {
  visit(40, undefined, (her, was) => {
    const moved = Math.hypot(her.x - was.x, her.z - was.z, her.y - was.y);
    assert.ok(moved < 0.22, `${her.state} ${moved}`);
  });
});

test('a member gives way if Venus already sits in her place', () => {
  const { side } = visit(3).members[0], last = PLACES[3], on = [last.u * side, last.w];
  const { members } = visit(45, { on });
  assert.equal(members[3].state, 'seated');
  for (const her of members) assert.ok(Math.hypot(her.u - on[0], her.w - on[1]) > 0.75, `${her.spot.pose}`);
});

test('every way of sitting is drawn, for both hands and both feet', () => {
  for (const { pose } of PLACES) assert.ok(RESTS[pose].hands.length === 2 && RESTS[pose].feet.length === 2);
  const [u, w] = onGiant({ u: 0, w: 0, turn: Math.PI / 2 }, 0, 1); // Facing her left is facing off the far side.
  assert.ok(Math.abs(u + 1) < 1e-9 && Math.abs(w) < 1e-9);
});
