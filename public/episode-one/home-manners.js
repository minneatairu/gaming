// What the society members do at home besides walk: one stops to look about her, or two meet and greet.
// Only one such thing happens at a time, and everybody else walks on. Positions are in street metres.

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const ease = t => { const u = clamp(t, 0, 1); return u * u * (3 - 2 * u); };
/** Glides through `[time, value]` pairs, resting wherever two in a row are the same. */
export const along = (keys, t) => {
  if (t <= keys[0][0]) return keys[0][1];
  const i = keys.findIndex(([time]) => time > t);
  if (i < 0) return keys.at(-1)[1];
  const [from, a] = keys[i - 1], [to, b] = keys[i];
  return a + (b - a) * ease((t - from) / (to - from));
};

// Seconds and radians, in the head's own terms: `yaw` to her left, `pitch` down.
const LOOK = {
  time: 4.6,
  yaw: [[0.5, 0], [1.2, 0.85], [2.1, 0.85], [3, -0.75], [3.8, -0.75], [4.6, 0]],
  pitch: [[0.2, 0], [0.8, -0.28], [1.9, -0.2], [3, -0.24], [3.9, -0.2], [4.6, 0]],
};
// Both bow until their noses touch, rub them slowly from side to side, then lift their heads and part.
const GREET = {
  time: 3.8,
  yaw: [[0.8, 0], [1.2, 0.13], [1.8, -0.13], [2.3, 0.08], [2.7, 0]],
  pitch: [[0, 0], [0.8, 0.44], [2.5, 0.44], [3.2, -0.14], [3.8, 0]],
};
export const MEETING = 1.6; // Metres between two who greet, middle to middle.
const MEET_FROM = 8, PART = 2.6, ROOM = 1.15, LENS_ROOM = 1.3;

/**
 * `patrol` walks a member along her route. Each `update` moves every member and leaves on her `go`, how much
 * of her is walking, and `bid`, where her head is asked to be: `{ yaw, pitch, amount }`, or null.
 */
export function createManners({ patrol, random = Math.random, stage = null } = {}) {
  let act = null, wait = 3, greetNext = false, lens = null, floor = [];
  const turnTo = (member, heading, delta) => {
    const off = Math.atan2(Math.sin(heading - member.heading), Math.cos(heading - member.heading));
    member.heading += clamp(off, -member.turn * 0.6 * delta, member.turn * 0.6 * delta);
    return Math.abs(off);
  };
  // Along her route and round `others`, never with a start, round the camera so as not to fill it, and round Venus above all.
  const stroll = (member, delta, venus, others) => {
    const { x, z } = member, most = member.speed * delta * 1.3;
    patrol(member, delta, others);
    const calm = () => {
      const dx = member.x - x, dz = member.z - z, went = Math.hypot(dx, dz);
      if (went > most) { member.x = x + dx / went * most; member.z = z + dz / went * most; }
    };
    calm();
    for (const [spot, room] of [[lens, LENS_ROOM], [venus, ROOM]]) {
      if (!spot) continue;
      const ox = member.x - spot.x, oz = member.z - spot.z, gap = Math.hypot(ox, oz);
      if (gap >= room) continue;
      const [toX, toZ] = member.route[member.next];
      if (Math.hypot(toX - spot.x, toZ - spot.z) < room) member.next = (member.next + 1) % member.route.length;
      const angle = gap > 1e-4 ? Math.atan2(ox, oz) : member.heading + Math.PI, side = Math.sin(member.heading - angle) < 0 ? -1 : 1;
      const along = angle + side * member.speed * delta / room, out = gap + Math.min(room - gap, most);
      member.x = spot.x + Math.sin(along) * out; member.z = spot.z + Math.cos(along) * out;
      calm();
    }
  };
  const end = () => {
    act = null;
    wait = 3.5 + random() * 4;
  };
  function begin(members, venus) {
    // Never across the dancers' floor, which they would have to walk round.
    const near = ({ x, z }, room) => Math.hypot(x - venus.x, z - venus.z) < room;
    const pairs = members.flatMap((a, i) => members.slice(i + 1).map(b => ({ a, b, away: Math.hypot(a.x - b.x, a.z - b.z) })))
      .filter(({ a, b, away }) => away < MEET_FROM && away > MEETING + 0.3 && !a.parting && !near({ x: (a.x + b.x) / 2, z: (a.z + b.z) / 2 }, 2.4) &&
        !(floor.length && [0, 0.25, 0.5, 0.75, 1].some(t => Math.hypot(a.x + (b.x - a.x) * t - stage.x, a.z + (b.z - a.z) * t - stage.z) < floor[0].room + (t === 0.5 ? 1.2 : -0.1))));
    if (greetNext && pairs.length) {
      const { a, b, away } = pairs.reduce((p, q) => (q.away < p.away ? q : p));
      const x = (a.x + b.x) / 2, z = (a.z + b.z) / 2, ux = (a.x - b.x) / away * MEETING / 2, uz = (a.z - b.z) / away * MEETING / 2;
      act = { kind: 'greet', who: [a, b], spots: [[x + ux, z + uz], [x - ux, z - uz]], time: 0, walking: 0 };
      greetNext = false;
    } else {
      const free = members.filter(member => !near(member, 1.8) && !member.parting);
      if (!free.length) { wait = 0.5; return; }
      act = { kind: 'look', who: [free[Math.floor(random() * free.length)]], side: random() < 0.5 ? 1 : -1, time: 0 };
      greetNext = true;
    }
  }
  return {
    get act() { return act; },
    reset(members = []) {
      act = null; wait = 2.5; greetNext = false;
      for (const member of members) Object.assign(member, { go: 1, bid: null, parting: null });
    },
    update(members, delta, venus, camera = null) {
      // Venus or the camera beside the dancers is gone round together with them, so nobody is caught between.
      let round = stage?.room;
      const gather = (spot, room) => {
        if (!stage || !spot) return false;
        const away = Math.hypot(spot.x - stage.x, spot.z - stage.z);
        if (away - round >= room * 1.1) return false;
        round = Math.max(round, away + room);
        return true;
      };
      gather(venus, ROOM);
      lens = gather(camera, LENS_ROOM) ? null : camera;
      gather(venus, ROOM);
      floor = stage ? [{ ...stage, room: round }] : [];
      if (!act && (wait -= delta) <= 0) begin(members, venus);
      const settle = (member, to, rate = 5) => { member.go += (to - member.go) * (1 - Math.exp(-delta * rate)); if (Math.abs(to - member.go) < 0.01) member.go = to; };
      for (const member of members) {
        member.go ??= 1;
        const asked = member.bid;
        member.bid = null;
        const turn = act?.who.indexOf(member) ?? -1;
        if (turn < 0) {
          settle(member, 1, 3.5);
          // Called away before the end, she lets her head come back slowly.
          if (asked?.amount > 0.01) member.bid = { ...asked, amount: asked.amount * Math.exp(-delta * 5) };
          // Two who have greeted go round each other as they part, and everyone goes round whoever has stopped.
          if (member.parting && Math.hypot(member.x - member.parting.x, member.z - member.parting.z) > PART) member.parting = null;
          stroll(member, delta * member.go, venus, [...floor, member.parting, ...(act?.who ?? [])].filter(Boolean));
        } else if (act.kind === 'look') {
          settle(member, 0);
          stroll(member, delta * member.go, venus, floor);
          member.bid = { yaw: along(LOOK.yaw, act.time) * act.side, pitch: along(LOOK.pitch, act.time), amount: ease(act.time / 0.5) * ease((LOOK.time - act.time) / 0.5) };
        } else {
          const [x, z] = act.spots[turn], left = Math.hypot(x - member.x, z - member.z), other = act.who[1 - turn];
          if (!act.met && left > 0.05) {
            settle(member, clamp(left / 0.7, 0.3, 1));
            const step = { ...member, route: [[x, z], [x, z]], next: 0 };
            stroll(step, delta * member.go, venus, floor);
            Object.assign(member, { x: step.x, z: step.z, heading: step.heading });
          } else {
            settle(member, 0);
            turnTo(member, Math.atan2(other.x - member.x, other.z - member.z), delta);
          }
          const amount = act.met ? 1 : ease(1 - left / 1.5) * 0.6;
          member.bid = { yaw: act.met ? along(GREET.yaw, act.time) : 0, pitch: act.met ? along(GREET.pitch, act.time) : 0,
            amount: act.met ? Math.max(0.6, ease(act.time / 0.4)) * ease((GREET.time - act.time) / 0.4) : amount };
        }
      }
      if (!act) return;
      if (act.kind === 'greet' && !act.met) {
        act.walking += delta;
        act.met = act.who.every((member, i) => Math.hypot(act.spots[i][0] - member.x, act.spots[i][1] - member.z) <= 0.05 &&
          Math.cos(member.heading - Math.atan2(act.who[1 - i].x - member.x, act.who[1 - i].z - member.z)) > 0.99);
        if (!act.met && act.walking > 4) end(); // Somebody stood in the way.
        return;
      }
      act.time += delta;
      if (act.time < (act.kind === 'look' ? LOOK : GREET).time) return;
      if (act.kind === 'greet') { const [a, b] = act.who; a.parting = b; b.parting = a; }
      end();
    },
  };
}
