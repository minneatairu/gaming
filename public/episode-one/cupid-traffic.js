// Road sense for the CUPIDs. They predict the lanes and turning paths drivers need over the next two
// seconds, wait at the roadside, and cross once every driver still has room to stop for them.
const PATIENCE = 2.4;       // Seconds at the roadside before stepping out in front of traffic that can stop.
const BRAKING = 2.6;        // How hard a driver is trusted to brake, in m/s².
export function createCupidTraffic(navigation, scale, sample, parkPath, baseYaw, clearance, { lane = Infinity } = {}) {
  const paths = [];
  const minds = new WeakMap();
  const inRoad = x => Math.abs(x) < lane;
  function predict(traffic, time = 0, departurePath = () => null) {
    paths.length = 0;
    for (const v of traffic) {
      const honking = v.hornUntil > time;
      const departure = departurePath(v);
      if (v.remove || (v.state === 'parked' && v.dwell > 2 && !honking && !departure)) continue;
      const pullingOut = v.state === 'parked';
      const path = departure || v.route || v.path || (pullingOut && parkPath(v, v.lane, v.z + v.dir * 11, baseYaw(v)));
      // Include stopped drivers so a CUPID blocking them still moves aside.
      // Nobody need wait for a driver who is standing still, beyond the space right in front of it.
      const distance = pullingOut ? path.total : v.v < .3 && !honking ? 4 : Math.max(5, v.v * 2.2 + 2);
      const points = [];
      for (let d = 0; d <= distance; d += 1) {
        points.push(path ? sample(path, Math.min(path.total, path.s + d)) :
          { x: v.x, z: v.z + v.dir * d, a: v.a });
        if (path && path.s + d >= path.total) break;
      }
      paths.push({ v, points, honking });
    }
  }

  function gap(position, filter) {
    const { x, z } = navigation.local(position);
    let nearest = Infinity;
    for (const entry of paths) {
      if (filter && !filter(entry)) continue;
      const { v, points } = entry;
      if (Math.abs(x - v.x) > 25 || Math.abs(z - v.z) > 25) continue;
      for (const p of points) {
        if (Math.abs(p.x - x) > 5 || Math.abs(p.z - z) > 5) continue;
        nearest = Math.min(nearest, clearance(v, p.x, p.z, p.a, x, z));
      }
    }
    return nearest;
  }

  // Can everyone heading this way still stop before reaching a CUPID at `position`?
  function canStepOut(position) {
    const { x, z } = navigation.local(position);
    for (const { v, points } of paths) {
      if (Math.abs(x - v.x) > 25 || Math.abs(z - v.z) > 25) continue;
      const room = v.v * v.v / (2 * BRAKING) + v.v * .5 + 1.6;
      for (let d = 0; d < points.length && d <= room; d++) {
        const p = points[d];
        // Look over the whole near side, not just the first step off the curb.
        for (const ahead of [0, .8, 1.6]) if (clearance(v, p.x, p.z, p.a, x - Math.sign(x) * ahead, z) < .3) return false;
      }
    }
    return true;
  }
  const honkingPath = entry => entry.honking;
  const movingPath = entry => entry.v.v > .7;
  /** Brisk across the road, at their own pace everywhere else. */
  function pace(position) {
    const { x, z } = navigation.local(position);
    return inRoad(x) && z > 0 ? 1.7 : 1;
  }
  function steer(old, next, dt, walker = null) {
    const mind = walker && (minds.get(walker) ?? minds.set(walker, { waited: 0, crossing: false }).get(walker));
    if (mind?.crossing) {
      const at = navigation.local(next);
      if (inRoad(at.x)) mind.crossing = 'road';
      if (!inRoad(at.x) && mind.crossing === 'road') mind.crossing = false;
      // Having stepped out they keep going: drivers expect it, and stopping halfway is what blocks a road.
      else if (gap(next, entry => entry.v.v > .3) > -.05 || canStepOut(next)) return false;
      else mind.crossing = false;
    }
    const respondingToHorn = gap(old, honkingPath) < 1;
    // When hemmed in by stopped traffic, clear the driver who honked first.
    // Other moving vehicles still constrain the escape direction.
    const steeringGap = respondingToHorn
      ? point => Math.min(gap(point, honkingPath), gap(point, movingPath))
      : gap;
    const current = steeringGap(old);
    const clearanceTarget = respondingToHorn ? 1 : .65;
    if (current >= clearanceTarget) {
      if (steeringGap(next) >= clearanceTarget) {
        if (mind) mind.waited = Math.max(0, mind.waited - dt);
        return false;
      }
      if (mind && !respondingToHorn && (mind.waited += dt) > PATIENCE && canStepOut(next)) {
        mind.waited = 0;
        mind.crossing = 'curb';
        return false;
      }
      // Wait at the edge until the approaching vehicle has passed.
      next.x = old.x;
      next.z = old.z;
      return true;
    }
    // Prefer the nearest shoulder. Probe diagonals to get around parked cars and posts.
    const side = old.x < 0 ? -1 : 1;
    let best = current, choice;
    for (const dx of [side, -side, 0]) {
      for (const dz of [0, 1, -1]) {
        if (!dx && !dz) continue;
        const unit = scale / Math.hypot(dx, dz);
        const at = d => ({ x: old.x + dx * unit * d, z: old.z + dz * unit * d });
        const step = at(Math.min(.55, dt * (respondingToHorn ? 5.5 : 4.5)));
        if (!navigation.canWalk(step, old)) continue;
        for (let d = 0.5; d <= 4; d += 0.5) {
          const probe = at(d);
          if (!navigation.canWalk(probe, old)) break;
          const score = Math.min(1, steeringGap(probe)) - d * 0.08;
          if (score > best) {
            best = score;
            choice = step;
          }
          if (score >= 1 - d * 0.08) break;
        }
      }
    }
    if (!choice) return false;
    next.x = choice.x;
    next.z = choice.z;
    if (mind) mind.waited = 0;
    return respondingToHorn ? 'horn' : 'traffic';
  }
  return { predict, steer, pace };
}
