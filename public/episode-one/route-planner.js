// Finds a drivable way through traffic for anything with wheels. Each step is a short arc the
// vehicle can really steer, forwards or backwards, so every route starts from its exact heading.
// Street coordinates in metres; the nose points along (-sin a, -cos a), as it does for all vehicles.
const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));

// A binary heap, smallest `f` first.
function createQueue() {
  const items = [];
  return {
    get size() { return items.length; },
    push(node) {
      let i = items.length;
      items.push(node);
      while (i) {
        const parent = (i - 1) >> 1;
        if (items[parent].f <= node.f) break;
        items[i] = items[parent];
        i = parent;
      }
      items[i] = node;
    },
    pop() {
      const top = items[0], last = items.pop();
      if (items.length) {
        let i = 0;
        for (;;) {
          let child = i * 2 + 1;
          if (child >= items.length) break;
          if (child + 1 < items.length && items[child + 1].f < items[child].f) child++;
          if (items[child].f >= last.f) break;
          items[i] = items[child];
          i = child;
        }
        items[i] = last;
      }
      return top;
    },
  };
}

/**
 * `blocked(x, z, a, t)` says whether the body fits there `t` seconds from now, `goal(x, z, a, travelled)`
 * when to stop, `remaining(x, z, a)` about how many metres are left, and `cost(x, z, a, t)` what
 * a place costs beyond its distance. Returns a path of [x, z, heading, gear] points, or null.
 */
export function planRoute({
  start, radius, speed, blocked, goal, remaining, cost = () => 0,
  step = .6, reverse = true, maxNodes = 2200, cell = .32, bins = 24,
}) {
  const turn = 2 * Math.PI / bins;
  const key = (x, z, a, gear) => ((Math.round(x / cell) + 512) * 4096 + Math.round(z / cell) + 1024) * bins * 2 +
    (Math.round(wrap(a) / turn) + bins) % bins * 2 + (gear > 0 ? 1 : 0);
  const open = createQueue(), best = new Map();
  const first = { x: start.x, z: start.z, a: start.a, g: 0, t: 0, d: 0, gear: 1, bend: 0, from: null };
  first.f = remaining(first.x, first.z, first.a);
  open.push(first);
  best.set(key(first.x, first.z, first.a, 1), 0);
  let seen = 0;
  while (open.size && seen++ < maxNodes) {
    const node = open.pop();
    if (node.closed) continue;
    node.closed = true;
    if (node.from && goal(node.x, node.z, node.a, node.d)) {
      const points = [];
      for (let n = node; n; n = n.from) points.push([n.x, n.z, n.a, n.gear]);
      points.reverse();
      if (points[1]) points[0][3] = points[1][3];
      return plannedPath(points);
    }
    for (const gear of reverse ? [1, -1] : [1]) {
      for (const bend of [0, .5, -.5, 1, -1]) {
        const swing = gear * bend * step / radius;
        const a = node.a + swing, along = node.a + swing / 2;
        const x = node.x - Math.sin(along) * step * gear, z = node.z - Math.cos(along) * step * gear;
        const t = node.t + step / (gear > 0 ? speed : Math.min(speed, 1.2));
        let g = node.g + step * (gear > 0 ? 1 : 2.2) + Math.abs(bend) * .05 + Math.abs(bend - node.bend) * .12 +
          (gear !== node.gear && node.from ? 1.4 : 0);
        const id = key(x, z, a, gear), known = best.get(id) ?? Infinity;
        // The cheap questions first: most steps lead somewhere already reached.
        if (g >= known - 1e-6 || blocked(x, z, a, t)) continue;
        g += cost(x, z, a, t) * step;
        if (g >= known - 1e-6) continue;
        best.set(id, g);
        open.push({ x, z, a, g, t, d: node.d + step * gear, gear, bend, from: node, f: g + remaining(x, z, a) * 1.15 });
      }
    }
  }
  return null;
}

/** A path like the street's own, whose points also carry their heading and gear. */
export function plannedPath(points) {
  const lengths = [0];
  for (let i = 1; i < points.length; i++) {
    lengths.push(lengths[i - 1] + Math.hypot(points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1]));
  }
  return { p: points, lengths, total: lengths.at(-1), s: 0, planned: true };
}

/** Whether a planned path is backing up at distance `s`. */
export function backingAt(path, s) {
  if (path.reverseGear) return true;
  if (!path.planned) return false;
  let i = 1;
  while (i < path.lengths.length - 1 && path.lengths[i] <= s) i++;
  return path.p[i][3] < 0;
}
