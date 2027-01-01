import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, statSync } from 'node:fs';
import { PIT, HOME, HOME_VIEW, MEMBERS, RIDER, landings, circleSpeed, WALKERS, entersDoor, silhouette, strollWalker, turnMember } from '../public/episode-one/home-world.js';

const walker = (over = {}) => ({
  x: 0, z: 0, route: [[0, 0], [0, 20]], next: 1, heading: 0, speed: 1.8, turn: 6, gait: 1, watched: 0, rested: 0, ...over,
});

test('walking into the door opens the way home; standing by it does not', () => {
  const at = { away: 0.3, aside: 0, facing: 1 };
  assert.equal(entersDoor(at), true);
  assert.equal(entersDoor({ ...at, away: 1.5 }), false, 'too far away');
  assert.equal(entersDoor({ ...at, aside: 1 }), false, 'beside the door');
  assert.equal(entersDoor({ ...at, facing: -1 }), false, 'her back to it');
  assert.equal(entersDoor({ ...at, foot: 3 }), false, 'up on the roof above it');
});

test('walkers follow their routes and keep moving', () => {
  const one = walker();
  let furthest = 0;
  for (let i = 0; i < 600; i++) { strollWalker(one, 1 / 30, [one], null); furthest = Math.max(furthest, one.z); }
  assert.ok(furthest > 19);
  assert.notEqual(one.next, undefined);
});

test('a walker stops to look at Venus, then wanders on', () => {
  const one = walker(), venus = { x: 2, z: 1 };
  for (let i = 0; i < 90; i++) strollWalker(one, 1 / 30, [one], venus);
  assert.ok(Math.abs(Math.sin(one.heading - Math.atan2(venus.x - one.x, venus.z - one.z))) < 0.05, 'faces her');
  const { x, z } = one;
  for (let i = 0; i < 150; i++) strollWalker(one, 1 / 30, [one], venus);
  assert.ok(Math.hypot(one.x - x, one.z - z) > 1, 'moves on');
});

test('walkers stay apart and inside home through a long visit', () => {
  const all = WALKERS.map(spec => {
    const route = spec.route.map(([x, z]) => [HOME.x + x * 0.15, HOME.z + 10 - (z + 20) * 0.15]);
    return walker({ x: route[0][0], z: route[0][1], route, speed: 1.8 * spec.pace, turn: spec.turn });
  });
  let closest = Infinity, toMember = Infinity;
  const corners = all.map(() => new Set());
  for (let i = 0; i < 30 * 300; i++) {
    for (const one of all) strollWalker(one, 1 / 30, all, { x: HOME.x, z: HOME.z + 4.6 }, [{ x: PIT.x, z: PIT.z, room: PIT.room, around: true }]);
    if (i > 90) for (const one of all) for (const her of MEMBERS) toMember = Math.min(toMember, Math.hypot(one.x - her.x, one.z - her.z));
    all.forEach((one, n) => corners[n].add(one.next));
    all.forEach((a, n) => all.slice(n + 1).forEach(b => { if (i > 90) closest = Math.min(closest, Math.hypot(a.x - b.x, a.z - b.z)); }));
    for (const one of all) assert.ok(Math.hypot(one.x - HOME.x, one.z - HOME.z - 9) < HOME.reach + 2);
  }
  assert.ok(closest > 1.3, `closest ${closest}`);
  assert.ok(toMember > 1, `to a member ${toMember}`);
  all.forEach((one, n) => assert.equal(corners[n].size, one.route.length, 'every walker gets round its whole route'));
});

test('home stays light to download and the street waits while she is there', () => {
  const size = name => statSync(new URL(`../public/episode-one/${name}`, import.meta.url)).size;
  assert.ok(size('home-leopard.glb') < 200_000);
  assert.ok(size('home-member.glb') < 420_000);
  assert.ok(size('home-air.mp3') < 1_000_000);
  const game = readFileSync(new URL('../public/episode-one.js', import.meta.url), 'utf8');
  const loop = game.slice(game.indexOf('pollTacticalMapGamepadTrigger();\n\n'));
  assert.ok(loop.indexOf('if (homeWorld?.inside) {') < loop.indexOf('chapterTimer.advance('), 'the clock waits');
  assert.ok(loop.indexOf('if (homeWorld?.inside) {') < loop.indexOf('street.advanceTraffic('), 'the traffic waits');
  assert.match(game, /if \(homeWorld\?\.inside\) homeWorld\.render\(renderer, camera\);\s+else street\.frame\(/);
});

test('at home she is one black shape, and everything of hers comes back', () => {
  const skin = {}, metal = {}, black = {};
  const nodes = [{ isMesh: true, material: skin }, { isMesh: true, material: metal }, { isSprite: true, visible: true }, { isSprite: true, visible: false }];
  const back = silhouette({ traverse: visit => nodes.forEach(visit) }, () => black);
  assert.deepEqual(nodes.map(n => n.isMesh ? n.material === black : n.visible), [true, true, false, false]);
  back();
  assert.ok(nodes[0].material === skin && nodes[1].material === metal);
  assert.deepEqual(nodes.slice(2).map(n => n.visible), [true, false]);
  assert.doesNotThrow(silhouette(null, () => black));
});

test('the members stand apart, turn to Venus as she comes, and turn back when she goes', () => {
  MEMBERS.forEach((a, n) => MEMBERS.slice(n + 1).forEach(b => assert.ok(Math.hypot(a.x - b.x, a.z - b.z) > 1.2)));
  for (const spec of MEMBERS.filter(member => !member.seated)) {
    const her = { ...spec, rest: spec.heading, greeting: false, turning: false, steps: 0 };
    const venus = { x: her.x - 3, z: her.z - 1 }, off = heading => Math.abs(Math.atan2(Math.sin(her.heading - heading), Math.cos(her.heading - heading)));
    for (let i = 0; i < 240; i++) turnMember(her, 1 / 30, venus);
    assert.ok(off(Math.atan2(-3, -1)) < 0.36);
    assert.ok(her.steps < 0.01, 'her feet are still again');
    for (let i = 0; i < 240; i++) turnMember(her, 1 / 30, { x: her.x + 20, z: her.z });
    assert.ok(off(her.rest) < 0.36);
  }
});

test('home is seen as Calabar was: off the grid, and circling only while she stands', () => {
  assert.ok(Math.abs(HOME_VIEW.yaw - 0.396) < 0.01);
  let speed = 1;
  for (let i = 0; i < 20; i++) speed = circleSpeed(speed, true, 1 / 30);
  assert.ok(speed < 0.05, 'gives way when she walks');
  for (let i = 0; i < 30; i++) speed = circleSpeed(speed, false, 1 / 30);
  assert.ok(speed > 0.4 && speed < 0.8, 'and eases back in');
  for (let i = 0; i < 150; i++) speed = circleSpeed(speed, false, 1 / 30);
  assert.ok(speed > 0.95);
});

test('a walker never stops between the camera and Venus', () => {
  const venus = { x: 0, z: 10 }, eye = [0, 0.35, 0.7].map(t => ({ x: 0, z: 6 + 4 * t, room: 2.4 - t * 0.9, view: true }));
  const one = walker({ x: -4, z: 8, route: [[-4, 8], [6, 8]], heading: Math.PI / 2 });
  let blocked = 0;
  for (let i = 0; i < 30 * 30; i++) {
    strollWalker(one, 1 / 30, [one], venus, eye);
    if (Math.abs(one.x) < 0.9 && one.z > 5.5 && one.z < 9) blocked++;
  }
  assert.ok(blocked < 45, `in the way for ${blocked / 30} s`);
});

test('the rider circles the pit on foot-falls in turn, and the leopards make way for her', () => {
  assert.ok(statSync(new URL('../public/episode-one/home-rider.glb', import.meta.url)).size < 500_000);
  let steps = 0;
  for (let i = 0; i < 40; i++) { const n = landings(i / 20, (i + 1) / 20); assert.ok(n <= 1, 'one foot at a time'); steps += n; }
  assert.equal(steps, 8, 'four to each cycle');
  const round = { x: PIT.x, z: PIT.z, room: PIT.room, around: true };
  const start = (route, speed, more) => ({ x: route[0][0], z: route[0][1], route, next: 1, heading: 0, speed, gait: 1, watched: 0, rested: 0, ...more });
  const rider = start(RIDER.route, 0.6, { turn: RIDER.turn, steady: true });
  const leopards = WALKERS.map(spec => start(spec.route.map(([x, z]) => [HOME.x + x * 0.15, HOME.z + 10 - (z + 20) * 0.15]), 1.8 * spec.pace, { turn: spec.turn }));
  const all = [...leopards, rider], quarters = new Set();
  let fastest = 0, closest = Infinity;
  for (let i = 0; i < 30 * 90; i++) for (const one of all) {
    const { x, z } = one;
    strollWalker(one, 1 / 30, all, { x: PIT.x, z: PIT.z }, [round]);
    if (one !== rider) { if (i > 300) closest = Math.min(closest, Math.hypot(one.x - rider.x, one.z - rider.z)); continue; }
    fastest = Math.max(fastest, Math.hypot(one.x - x, one.z - z) * 30);
    const { out, angle } = PIT.around(one.x, one.z);
    assert.ok(out > 5 && out < 7.5, `${out}`);
    quarters.add(Math.floor((angle + Math.PI) / (Math.PI / 2)));
  }
  assert.ok(quarters.size >= 4, 'all the way round');
  assert.ok(fastest < 0.7, `never shoved along: ${fastest}`);
  assert.ok(closest > 1.2, `room around her: ${closest}`);
});
