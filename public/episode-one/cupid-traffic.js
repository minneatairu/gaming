// Predict the lanes and turning paths drivers need over the next two seconds.
export function createCupidTraffic(navigation, scale, sample, parkPath, baseYaw, clearance) {
  const paths = [];
  function predict(traffic, time = 0, departurePath = () => null) {
    paths.length = 0;
    for (const v of traffic) {
      const honking = v.hornUntil > time;
      const departure = departurePath(v);
      if (v.remove || (v.state === 'parked' && v.dwell > 2 && !honking && !departure)) continue;
      const pullingOut = v.state === 'parked';
      const path = departure || v.route || v.path || (pullingOut && parkPath(v, v.lane, v.z + v.dir * 11, baseYaw(v)));
      // Include stopped drivers so a CUPID blocking them still moves aside.
      const distance = pullingOut ? path.total : Math.max(10, v.v * 2.2 + 2);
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

  const honkingPath = entry => entry.honking;
  const movingPath = entry => entry.v.v > .7;
  function steer(old, next, dt) {
    const respondingToHorn = gap(old, honkingPath) < 1;
    // When hemmed in by stopped traffic, clear the driver who honked first.
    // Other moving vehicles still constrain the escape direction.
    const steeringGap = respondingToHorn
      ? point => Math.min(gap(point, honkingPath), gap(point, movingPath))
      : gap;
    const current = steeringGap(old);
    const clearanceTarget = respondingToHorn ? 1 : .65;
    if (current >= clearanceTarget) {
      if (steeringGap(next) >= clearanceTarget) return false;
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
    return respondingToHorn ? 'horn' : 'traffic';
  }
  return { predict, steer };
}
