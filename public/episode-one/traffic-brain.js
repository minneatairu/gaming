// One reading of the road, shared by the buses and kekes, the okadas and the CUPIDs. Everyone
// forecasts everyone else the same way, so what one plans to do is what the others expect.
import { planRoute } from './route-planner.js?v=traffic-brain-v1';

const clamp = (n, lo, hi) => Math.min(hi, Math.max(lo, n));
const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
const PARKED = new Set(['parked', 'clinic-parked']);

export const OKADA = Object.freeze({
  speed: 7.6, turn: 1.25,   // Top speed in m/s, and the circle it turns in: far tighter than a keke's.
  squeeze: .06, room: .3,   // The gap it will squeeze through, and the one it would rather have.
  verge: 5.4,               // How far onto the roadside it rides.
});

// Two bodies this close are only just brushing: without the allowance, drivers who touch would be stuck to
// each other. Plans keep to the smaller figure, so that what was planned can always be driven.
const TOUCH = -.02;
export const SCRAPE = -.04;

export function createTrafficBrain({ sample, baseYaw, pathOf = v => v.route || v.path }) {
  /** Where a road user will be `t` seconds from now, if it carries on as it is. */
  function forecast(v, t) {
    if (!(t > 0) || !(v.v > .15)) return v;
    const path = pathOf(v);
    if (path) return sample(path, path.s + v.v * t);
    if (PARKED.has(v.state)) return v;
    return { x: v.x - Math.sin(v.a) * v.v * t, z: v.z - Math.cos(v.a) * v.v * t, a: v.a };
  }

  // Two turned rectangles, `v` at a pose and `o` at another, closer together than `margin`.
  function touching(v, x, z, a, o, at, margin) {
    const dx = at.x - x, dz = at.z - z;
    const reach = (v.length + v.width + o.length + o.width) / 2 + margin;
    if (Math.abs(dx) > reach || Math.abs(dz) > reach) return false;
    const c = Math.cos(a), s = Math.sin(a), oc = Math.cos(at.a), os = Math.sin(at.a);
    const cc = Math.abs(c * oc + s * os), cs = Math.abs(s * oc - c * os);
    return Math.abs(dx * c - dz * s) < v.width / 2 + (cc * o.width + cs * o.length) / 2 + margin &&
      Math.abs(dx * s + dz * c) < v.length / 2 + (cs * o.width + cc * o.length) / 2 + margin &&
      Math.abs(dx * oc - dz * os) < o.width / 2 + (cc * v.width + cs * v.length) / 2 + margin &&
      Math.abs(dx * os + dz * oc) < o.length / 2 + (cs * v.width + cc * v.length) / 2 + margin;
  }

  /** The traffic around `v` over the next few seconds: `hits(x, z, a, t, margin)`. */
  function outlook(v, others, { horizon = 3, slice = .3, range = 24 } = {}) {
    const near = others.filter(o => o !== v && !o.remove && Math.abs(o.z - v.z) < range && Math.abs(o.x - v.x) < range);
    const frames = [];
    return (x, z, a, t = 0, margin = .1) => {
      const i = Math.round(clamp(t, 0, horizon) / slice);
      const frame = frames[i] ??= near.map(o => forecast(o, i * slice));
      for (let k = 0; k < near.length; k++) if (touching(v, x, z, a, near[k], frame[k], margin)) return near[k];
      return null;
    };
  }

  /** Can `v` drive all of `path` at about `speed` without meeting anyone where they will be by then? */
  function roadClear(v, path, others, speed = 2.2, margin = .25) {
    const hits = outlook(v, others, { horizon: 4 });
    for (let d = .5; d <= path.total; d += .5) {
      const at = sample(path, d);
      if (hits(at.x, at.z, at.a, d / speed, margin)) return false;
    }
    return true;
  }

  /** Whoever stands in the next few metres of `v`'s way. */
  function blockerOf(v, others, reach = 3.2) {
    const hits = outlook(v, others, { horizon: 0, range: 14 });
    // Someone touching a flank or the tail is not in the way.
    const beside = hits(v.x, v.z, v.a, 0, .1);
    const path = pathOf(v);
    for (let d = .4; d <= reach; d += .4) {
      const at = path ? sample(path, path.s + d) : { x: v.x - Math.sin(v.a) * d, z: v.z - Math.cos(v.a) * d, a: v.a };
      const hit = hits(at.x, at.z, at.a, 0, .1);
      if (hit && (hit !== beside || hits(at.x, at.z, at.a, 0, .02))) return hit;
    }
    return null;
  }

  const waits = v => !v.collector && !v.heldForPickup && !PARKED.has(v.state) && v.state !== 'blocked';
  /** Something to drive around. A vehicle that only queues behind another will move on by itself. */
  function isObstruction(v, others) {
    if (v.extractionBike || v.path || v.route) return false;
    if (!waits(v)) return v.v < .3;
    return (v.stalled ?? 0) > 5 && !v.queueing && !blockerOf(v, others, 4);
  }

  /** Keeps count of how long each driver has been stuck. */
  function watch(vehicles, dt) {
    for (const v of vehicles) v.stalled = v.v < .12 && !PARKED.has(v.state) ? (v.stalled ?? 0) + dt : 0;
  }

  /**
   * Who sorts out a standstill. In a queue only the front driver may move. Nose to nose, one of the two
   * gives way: whoever is out of its lane, then the smaller one. Nobody starts while another is at it nearby.
   */
  function shouldGiveWay(v, others, clock) {
    if (!(v.stalled > (v.pedYield ? 1.4 : 2.2)) || clock < (v.nextRecovery ?? 0)) return false;
    if (others.some(o => o !== v && o.state === 'recover' && Math.abs(o.z - v.z) < 13 && o.stalled < 3)) return false;
    const other = blockerOf(v, others);
    if (!other) return v.pedYield === true || (v.stalled > 3 && !v.queueing); // Held up by something beside it.
    if (other.extractionBike) return v.stalled > 5;
    if (!waits(other)) return true;
    // Follow the queue to its head. If it is moving, waiting its turn or already sorting itself out, so is everyone here.
    const queue = [v];
    let head = other;
    while (head && !queue.includes(head)) {
      if (head.v > .12 || head.queueing || head.state === 'recover') return v.stalled > 25;
      queue.push(head);
      head = waits(head) ? blockerOf(head, others) : null;
    }
    if (head !== v) return v.stalled > 18;
    // A ring of drivers each waiting for the next: exactly one of them has to give way.
    const astray = o => Math.abs(o.x - o.lane) + 2 * Math.abs(wrap(o.a - baseYaw(o)));
    const claim = o => (astray(o) > .4 ? 4 : 0) + (v.stalled > 6 && o.triedRecovery ? -3 : 0) + 1 / o.length - o.index * .001;
    return queue.every(o => o === v || claim(v) >= claim(o));
  }

  // How much room to keep while sorting out a standstill: less for a driver who is already hemmed in.
  const spare = (v, hits) => [.12, .04, TOUCH].find(margin => !hits(v.x, v.z, v.a, 0, margin)) ?? -.05;
  /** A way back into the lane beyond whatever is in front or, failing that, a few metres of room for the others. */
  function recoveryRoute(v, others, fits) {
    const hits = outlook(v, others, { horizon: 3 });
    const yaw = baseYaw(v), from = v.z;
    const margin = spare(v, hits);
    const shared = {
      start: v, radius: v.type === 'bus' ? 3.1 : 2.1, speed: 2.2, step: .7,
      blocked: (x, z, a, t) => Boolean(hits(x, z, a, t, margin)) || !fits(x, z, a),
      cost: x => x * v.dir < -.6 ? .5 : 0, // The other lane is only borrowed.
    };
    const astray = Math.abs(wrap(v.a - yaw)) > .2 || Math.abs(v.x - v.lane) > .5;
    const ahead = astray && !blockerOf({ ...v, a: yaw, path: null, route: null }, others, 4) ? 3 : 8;
    return planRoute({ ...shared, maxNodes: 1100,
      goal: (x, z, a) => (z - from) * v.dir >= ahead && Math.abs(x - v.lane) < .25 && Math.abs(wrap(a - yaw)) < .16,
      remaining: (x, z, a) => Math.hypot(Math.max(0, ahead - (z - from) * v.dir), x - v.lane) + Math.abs(wrap(a - yaw)) * .8,
    }) ?? planRoute({ ...shared, maxNodes: 350,
      goal: (x, z, a, travelled) => travelled < -2.6 && Math.abs(wrap(a - yaw)) < .5,
      remaining: (x, z, a) => Math.max(0, 2.6 + (z - from) * v.dir) + Math.abs(x - v.lane) * .3 + Math.abs(wrap(a - yaw)),
    });
  }

  /** Round to the lane going back, from wherever the turn was interrupted, in as many points as it takes. */
  function turnRoute(v, direction, gate, lane, others, fits) {
    const hits = outlook(v, others, { horizon: 3 });
    const margin = spare(v, hits), yaw = baseYaw({ dir: direction });
    const beyond = z => Math.max(0, (gate - z) * direction);
    const radius = v.type === 'bus' ? 3.1 : 2.1;
    return planRoute({
      start: v, radius, speed: 2.2, step: .9, cell: .6, bins: 16, maxNodes: 900,
      blocked: (x, z, a, t) => Boolean(hits(x, z, a, t, margin)) || !fits(x, z, a),
      goal: (x, z, a) => Math.abs(x - lane) < .15 && Math.abs(wrap(a - yaw)) < .16 && beyond(z) < 1,
      remaining: (x, z, a) => 1.6 * Math.max(Math.hypot(x - lane, beyond(z)), Math.abs(wrap(a - yaw)) * radius) + Math.abs(x - lane) * .5,
    });
  }

  /** Off the road to either curb, for a vehicle that waits there. */
  function curbRoute(v, curb, others, fits) {
    const hits = outlook(v, others, { horizon: 3 });
    const margin = spare(v, hits);
    const skew = a => Math.abs(Math.sin(a));
    return planRoute({
      start: v, radius: v.type === 'bus' ? 3.1 : 2.1, speed: 2.2, step: .7, maxNodes: 900,
      blocked: (x, z, a, t) => Boolean(hits(x, z, a, t, margin)) || !fits(x, z, a),
      goal: (x, z, a) => Math.abs(Math.abs(x) - curb) < .2 && skew(a) < .2,
      remaining: (x, z, a) => Math.abs(Math.abs(x) - curb) * 1.3 + skew(a),
    });
  }

  /** How far a driver moves over to let an okada through: away from it, whichever side it is on. */
  function courtesy(v, okadas) {
    for (const bike of okadas) {
      const behind = (v.z - bike.z) * v.dir, side = bike.x - v.x;
      if (behind < -v.length || behind > 11 || Math.abs(side) > 3.2) continue;
      return Math.abs(side) < .35 ? Math.sign(v.lane) * .22 : -Math.sign(side) * .22;
    }
    return 0;
  }

  /**
   * An okada's next stretch of road. It is narrow enough to run between the lanes, along the verge or
   * through a gap in a queue, and it turns in its own length, so it looks for the quickest way, not for a lane.
   */
  function okadaRoute(bike, goal, others, fits, near = 1.9) {
    const hits = outlook(bike, others, { horizon: 2.7 });
    const away = (x, z) => Math.hypot(goal.anyX ? 0 : goal.x - x, goal.z - z); // On its way out, any part of the road will do.
    const far = away(bike.x, bike.z);
    const toward = Math.atan2(bike.x - goal.x, bike.z - goal.z);
    const horizon = 13;
    const margin = [OKADA.squeeze, 0, TOUCH, SCRAPE].find(margin => !hits(bike.x, bike.z, bike.a, 0, margin)) ?? -.1;
    // Already brushing a wall or a stall: it may keep that close, or it could never pull away.
    const berth = [Math.max(0, margin), 0, -.08, -.16, -.24].find(berth => fits(bike.x, bike.z, bike.a, 0, berth)) ?? -.3;
    const route = planRoute({
      start: bike, radius: OKADA.turn, speed: Math.max(3.2, bike.v), step: .6, maxNodes: 800,
      blocked: (x, z, a, t) => Boolean(hits(x, z, a, t, margin)) || !fits(x, z, a, t, berth),
      goal: (x, z, a) => {
        const left = away(x, z);
        return far > horizon ? left < far - horizon * .8 && Math.abs(wrap(a - toward)) < .9 : left < near;
      },
      remaining: (x, z, a) => Math.max(0, away(x, z) - near) +
        (far > 4 ? Math.abs(wrap(a - toward)) * .5 : 0),
      cost: (x, z, a, t) => (hits(x, z, a, t, OKADA.room) ? .7 : 0) + (fits(x, z, a, t, OKADA.room) ? 0 : .7),
    });
    // The rider must accept exactly what the plan accepted, or it waits forever in front of its own route.
    if (route) route.margin = Math.min(SCRAPE, margin) - .02;
    return route;
  }

  return { forecast, outlook, roadClear, blockerOf, isObstruction, watch, shouldGiveWay, recoveryRoute, turnRoute, curbRoute, courtesy, okadaRoute };
}
