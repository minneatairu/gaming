import test from 'node:test';
import assert from 'node:assert/strict';
import { MEETING, along, createManners } from '../public/episode-one/home-manners.js';
import { HOME, MEMBERS, STAGE, corner, patrol } from '../public/episode-one/home-world.js';

const seeded = seed => () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
const cast = () => MEMBERS.map(spec => {
  const route = spec.route.map(corner), [[x, z], [nx, nz]] = route;
  return { x, z, route, next: 1, heading: Math.atan2(nx - x, nz - z), speed: 1.8 * spec.pace, turn: spec.turn };
});

test('a glide rests where two values are the same', () => {
  const keys = [[0, 0], [1, 2], [2, 2], [3, 0]];
  assert.deepEqual([-1, 0.5, 1.5, 9].map(t => along(keys, t)), [0, 1, 2, 0]);
});

test('members stop to look and meet to greet, one thing at a time, and always walk on', () => {
  for (const seed of [3, 77, 4242]) for (const venus of [{ x: HOME.x, z: HOME.z + 6.6 }, { x: HOME.x - 4.5, z: HOME.z + 9 }]) for (const circling of [false, true]) {
    const members = cast(), manners = createManners({ patrol, random: seeded(seed), stage: STAGE });
    manners.reset(members);
    const seen = { look: 0, greet: 0 }, still = members.map(() => 0);
    let brushes = 0;
    let was = null;
    for (let i = 0; i < 60 * 180; i++) {
      const before = members.map(({ x, z, heading, bid }) => ({ x, z, heading, asked: bid?.amount ?? 0 }));
      // The camera where it stands close to her, going round once a minute.
      const turn = i / 3600 * Math.PI * 2, lens = circling ? { x: venus.x + Math.sin(turn) * 2.9, z: venus.z + Math.cos(turn) * 2.9 } : null;
      manners.update(members, 1 / 60, venus, lens);
      const { act } = manners;
      if (act?.met) for (const other of members) if (!act.who.includes(other)) for (const one of act.who)
        assert.ok(act.time < 1.5 || Math.hypot(one.x - other.x, one.z - other.z) > 0.95, 'nobody walks through a greeting');
      members.forEach((member, k) => {
        const moved = Math.hypot(member.x - before[k].x, member.z - before[k].z);
        assert.ok(moved < 0.06, `no jumps: ${moved}`);
        assert.ok(Math.abs(Math.atan2(Math.sin(member.heading - before[k].heading), Math.cos(member.heading - before[k].heading))) < 0.12);
        assert.ok(Math.hypot(member.x - venus.x, member.z - venus.z) > 1.1, 'never through Venus');
        if (lens && Math.hypot(member.x - lens.x, member.z - lens.z) < 0.9) brushes++;
        if (i > 300) assert.ok(Math.hypot(member.x - STAGE.x, member.z - STAGE.z) > STAGE.room - 0.5, 'the dancers keep their floor');
        still[k] = moved < 1e-4 ? still[k] + 1 : 0;
        assert.ok(still[k] < 60 * 8, 'nobody is left standing');
        if (!act?.who.includes(member)) assert.ok((member.bid?.amount ?? 0) < Math.max(1e-6, before[k].asked) + (was && !act ? 0.05 : 0), 'only whoever acts is asked anything');
        assert.ok(before[k].asked - (member.bid?.amount ?? 0) < 0.12, 'and let go gently');
      });
      assert.ok(members.filter(({ go }) => go < 0.3).length <= 2, 'the rest walk on');
      if (act?.met && act.time > 1) {
        const [a, b] = act.who;
        assert.ok(Math.abs(Math.hypot(a.x - b.x, a.z - b.z) - MEETING) < 0.11);
        assert.ok(Math.cos(a.heading - b.heading) < -0.99, 'face to face');
      }
      if (act && act !== was && act.kind === 'look') seen.look++;
      if (act?.met && !act.counted) { act.counted = true; seen.greet++; }
      was = act;
    }
    assert.ok(brushes < 60 * 180 * members.length * 0.01, `they go round the camera: ${brushes}`);
    assert.ok(seen.look >= 6 && seen.greet >= 4, JSON.stringify(seen));
  }
});
