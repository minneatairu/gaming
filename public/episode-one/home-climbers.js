// The society members at home: once they see Venus they go over to the giant one after another,
// climb her side and settle on her back, each in her own way. Distances are street metres.
//
// Places on the giant are given as on her body: `u` to her side and `w` behind her middle.
import { track } from './venus-climb.js?v=members-climb-v1';

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const smooth = t => { t = clamp(t); return t * t * (3 - 2 * t); };
const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
const HANG = 2.25, INSIDE = 0.44, STAND_OFF = 0.34; // As Venus hangs, pulls up and waits below a rim.
// How far out from the rim her feet are, and how far below it, through the pull-up.
const PULL = [[0, 0.27, HANG], [0.32, 0.25, 1.45], [0.5, 0.2, 1.16], [0.72, 0, 0.74], [0.88, -0.24, 0.24], [1, -INSIDE, 0]];

/**
 * Who goes when, where she climbs and where she ends up, written for the side they climb from.
 * The first to go sit furthest off, so nobody has to step over anybody, and the near side is left open for Venus.
 * `turn` is which way she sits, from the way the giant faces.
 */
export const PLACES = [
  { after: 2.4, board: 1.9, u: -0.8, w: 1.75, turn: Math.PI / 2, pose: 'edge', pace: 0.95 },
  { after: 6, board: 2.55, u: 0.3, w: 2.95, turn: -0.2, pose: 'recline', pace: 0.88 },
  { after: 10.2, board: 0.5, u: -0.25, w: 0.3, turn: -2.5, pose: 'folded', pace: 1.02 },
  { after: 14, board: 0.75, u: 0.8, w: 0.75, turn: -Math.PI / 2, pose: 'crossed', pace: 0.92 },
];

/** Where a point of a seated pose falls on the giant: `x` to her left and `z` ahead of her. */
export const onGiant = ({ u, w, turn }, x, z) =>
  [u + Math.cos(turn) * x - Math.sin(turn) * z, w - Math.sin(turn) * x - Math.cos(turn) * z];

export function createClimber(spot, home) {
  return { spot, home, state: 'waiting', side: 1, x: home.x, z: home.z, y: 0, heading: home.heading, steps: 0, time: 0, s: 0, settled: 0, u: 0, w: 0, turn: 0, climb: null };
}
export const boarding = climber => climber.state !== 'waiting' && climber.state !== 'seated' && climber.state !== 'settling';
export const aboard = climber => ['crossing', 'settling', 'seated'].includes(climber.state);

/** Her own place, or the nearest along from it if Venus or anyone else is there. */
export function choosePlace(her, giant, venus) {
  const u = her.side * her.spot.u, { minW, maxW } = giant.bounds;
  const [vu, vw] = venus?.up ? giant.local(venus.x, venus.z) : [Infinity, Infinity];
  const open = w => Math.hypot(vu - u, vw - w) > 0.8 && giant.passengers.every(one => one === her || Math.hypot((one.place?.u ?? one.u) - u, (one.place?.w ?? one.w) - w) > 0.7);
  for (let shift = 0; shift < 3; shift += 0.15) for (const way of [1, -1]) {
    const w = her.spot.w + shift * way;
    if (w > minW + 0.5 && w < maxW + 0.1 && open(w)) return { u, w };
  }
  return { u, w: her.spot.w };
}

/** One frame for one member. `venus.up` is true while Venus is on the giant, `seen` is how long ago they saw her, and `speed` how fast her walk carries her. */
export function updateClimber(her, delta, giant, venus, seen, speed = 1.4) {
  her.time += delta;
  const go = state => { her.state = state; her.time = 0; };
  const ground = (u, w) => giant.point(u, w);
  const face = (heading, rate) => { her.heading += clamp(wrap(heading - her.heading), -rate * delta, rate * delta); return Math.abs(wrap(heading - her.heading)); };
  const walking = on => { her.steps += ((on ? 1 : 0) - her.steps) * Math.min(1, delta * 7); };
  const ride = () => {
    [her.x, her.z] = ground(her.u, her.w);
    her.y = giant.surface(her.u, her.w);
    her.heading = giant.heading + her.turn;
  };
  her.climb = null;
  if (her.state === 'waiting') {
    if (seen < her.spot.after) return her;
    her.side = giant.local(her.x, her.z)[0] < 0 ? -1 : 1;
    go('walking');
  }
  if (her.state === 'walking') {
    const [u, w] = giant.local(her.x, her.z), rim = giant.bounds.maxU + giant.edge + STAND_OFF;
    let along = her.spot.board;
    if (venus) { // Someone is already climbing there: take the place beside her.
      const [vu, vw] = giant.local(venus.x, venus.z);
      if (vu * her.side > 0 && Math.abs(vu) < 2 && Math.abs(vw - along) < 0.75) along = vw + (vw > 1.2 ? -0.95 : 0.95);
    }
    // Out to her side first, then straight in.
    const near = Math.abs(w - along) < 0.5 && u * her.side > 0, [tx, tz] = ground(her.side * (near ? rim : rim + 0.9), along);
    const dx = tx - her.x, dz = tz - her.z, away = Math.hypot(dx, dz);
    if (near && away < 0.07) {
      walking(false);
      if (face(giant.heading + her.side * Math.PI / 2, 4) < 0.08) {
        her.w = w; her.from = [u, w]; her.s = 0;
        go('reaching');
      }
      return her;
    }
    const off = face(Math.atan2(dx, dz), 4), step = Math.min(away, speed * delta * clamp(1.3 - off) * (near ? clamp(away * 2.5, 0.25) : 1));
    her.x += Math.sin(Math.atan2(dx, dz)) * step;
    her.z += Math.cos(Math.atan2(dx, dz)) * step;
    if (venus) {
      const ox = her.x - venus.x, oz = her.z - venus.z, gap = Math.hypot(ox, oz) || 1e-4;
      if (gap < 0.8) { her.x += ox / gap * (0.8 - gap) * Math.min(1, delta * 6); her.z += oz / gap * (0.8 - gap) * Math.min(1, delta * 6); }
    }
    her.y = 0;
    walking(true);
    return her;
  }
  if (['reaching', 'hanging', 'pulling'].includes(her.state)) {
    const edge = her.side * (giant.bounds.maxU + giant.edge), rim = giant.surface(edge, her.w), top = giant.surface(edge - her.side * INSIDE, her.w);
    const pose = { kind: 'edge', s: her.s, t: 1, lead: her.spot.board > 1 ? 0 : 1, hung: her.time, slide: 0, shuffle: 0, swing: 0.16, crouch: 0 };
    const [out, under] = track(PULL, her.s), over = smooth((her.s - 0.72) / 0.28);
    let u = edge + her.side * out, y = rim - under + (top - rim) * over;
    walking(false);
    if (her.state === 'reaching') { // A bend of the knees, then up to catch the edge.
      const t = clamp((her.time - 0.16) / 0.5), across = smooth(t);
      pose.phase = 'reach'; pose.t = t; pose.crouch = Math.sin(Math.PI * clamp(her.time / 0.26));
      u = her.from[0] + (u - her.from[0]) * across;
      y *= 1 - (1 - t) ** 2;
      if (t >= 1) go('hanging');
    } else if (her.state === 'hanging') {
      pose.phase = 'hang';
      if (her.time > 0.45) go('pulling');
    } else {
      pose.phase = 'pull';
      her.s = clamp(her.s + delta * her.spot.pace * (0.66 + 0.45 * clamp((her.s - 0.5) / 0.2) - 0.25 * clamp((her.s - 0.82) / 0.18)));
      if (her.s >= 1) { her.u = edge - her.side * INSIDE; her.turn = her.side * Math.PI / 2; her.place = choosePlace(her, giant, venus); go('crossing'); }
    }
    [her.x, her.z] = ground(u, her.w);
    her.y = Math.max(0, y);
    her.heading = giant.heading + her.side * Math.PI / 2;
    if (her.state !== 'crossing') her.climb = { ...pose, rim: { u: edge, w: her.w, y: rim }, outward: her.side };
    return her;
  }
  const turnTo = (turn, rate) => { her.turn += clamp(wrap(turn - her.turn), -rate * delta, rate * delta); return Math.abs(wrap(turn - her.turn)); };
  if (her.state === 'crossing') { // Over her back to the place she has chosen.
    const turn = her.side * her.spot.turn, du = her.place.u - her.u, dw = her.place.w - her.w, away = Math.hypot(du, dw);
    if (away > 0.04) {
      const off = turnTo(Math.atan2(-du, -dw), 3.4), step = Math.min(away, speed * 0.6 * delta * clamp(1.2 - off));
      her.u += du / away * step; her.w += dw / away * step;
      walking(true);
    } else {
      walking(false);
      if (turnTo(turn, 2.6) < 0.03) {
        const place = choosePlace(her, giant, venus); // Venus may have sat down there meanwhile.
        if (Math.abs(place.w - her.place.w) > 0.1) her.place = place;
        else { Object.assign(her, her.place, { turn }); go('settling'); }
      }
      else her.steps = Math.max(her.steps, 0.4);
    }
  } else {
    walking(false);
    her.settled = clamp(her.settled + delta / 1.5);
    if (her.state === 'settling' && her.settled >= 1) go('seated');
    her.climb = { kind: 'sit', pose: her.spot.pose, mirror: her.side < 0, t: smooth(her.settled), still: her.state === 'seated' && her.time > 0.5 };
  }
  ride();
  return her;
}
