// Predict the lanes and turning paths drivers need over the next two seconds.
export function createCupidTraffic(navigation, scale, sample, parkPath, baseYaw, clearance) {
  const paths = [];
  function predict(traffic) {
    paths.length = 0;
    for (const v of traffic) {
      if (v.remove || (v.state === 'parked' && v.dwell > 2)) continue;
      const pullingOut = v.state === 'parked';
      const path = v.route || v.path || (pullingOut && parkPath(v, v.lane, v.z + v.dir * 11, baseYaw(v)));
      // Include stopped drivers so a CUPID blocking them still moves aside.
      const distance = pullingOut ? path.total : Math.max(10, v.v * 2.2 + 2);
      const points = [];
      for (let d = 0; d <= distance; d += 1) {
        points.push(path ? sample(path, Math.min(path.total, path.s + d)) :
          { x: v.x, z: v.z + v.dir * d, a: v.a });
        if (path && path.s + d >= path.total) break;
      }
      paths.push({ v, points });
    }
  }

  function gap(position) {
    const { x, z } = navigation.local(position);
    let nearest = Infinity;
    for (const { v, points } of paths) {
      if (Math.abs(x - v.x) > 25 || Math.abs(z - v.z) > 25) continue;
      for (const p of points) {
        if (Math.abs(p.x - x) > 5 || Math.abs(p.z - z) > 5) continue;
        nearest = Math.min(nearest, clearance(v, p.x, p.z, p.a, x, z));
      }
    }
    return nearest;
  }

  function steer(old, next, dt) {
    const current = gap(old);
    if (current >= 0.65) {
      if (gap(next) >= 0.65) return false;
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
        const step = at(Math.min(0.45, dt * 4.5));
        if (!navigation.canWalk(step, old)) continue;
        for (let d = 0.5; d <= 4; d += 0.5) {
          const probe = at(d);
          if (!navigation.canWalk(probe, old)) break;
          const score = Math.min(1, gap(probe)) - d * 0.08;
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
    return true;
  }
  return { predict, steer };
}
