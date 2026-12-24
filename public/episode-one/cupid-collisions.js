// Recast cannot see the independently moving escort or arriving CUPIDs.
export function separateCupids(guards, escort, delta, canWalk = null) {
  const active = guards.filter(g => g.model?.visible && !g.handoffMotion);
  const corrected = new Set();
  const mobile = g => g !== escort && g.state === 'walking';
  const walkableShift = (g, dx, dz) => {
    if (!canWalk) return true;
    const p = g.model.position;
    return canWalk({ x: p.x + dx, z: p.z + dz }, p);
  };
  function shift(g, x, z) {
    const p = g.model.position;
    p.x += x;
    p.z += z;
    corrected.add(g);
  }

  // Revisit pairs because resolving one contact can push a third body.
  for (let pass = 0; pass < 14; pass++) {
    let contact = false;
    for (let i = 0; i < active.length; i++) {
      const a = active[i];
      for (let j = i + 1; j < active.length; j++) {
        const b = active[j];
        const p = a.model.position, q = b.model.position;
        const dx = q.x - p.x, dz = q.z - p.z;
        const gap = Math.hypot(dx, dz);
        const overlap = a.radius + b.radius + 3 - gap;
        if (overlap <= 0) continue;
        const nx = gap ? dx / gap : 1, nz = gap ? dz / gap : 0;
        const share = pass > 0 || mobile(a) === mobile(b) ? 0.5 : mobile(a) ? 1 : 0;
        // Yield sideways on first contact so head-on walkers can pass.
        const side = pass === 0 ? Math.min(delta, 0.05) * 4 : 0;
        const x = nx * (overlap + 0.001) - nz * side;
        const z = nz * (overlap + 0.001) + nx * side;
        const ax = -x * share, az = -z * share;
        const bx = x * (1 - share), bz = z * (1 - share);
        const aOk = share > 0 && walkableShift(a, ax, az);
        const bOk = share < 1 && walkableShift(b, bx, bz);

        if ((share === 0 || aOk) && (share === 1 || bOk)) {
          if (share) shift(a, ax, az);
          if (share < 1) shift(b, bx, bz);
          contact = true;
        } else if (aOk && !bOk && walkableShift(a, -x, -z)) {
          // Guard B is pinned against a stall post or wall — let Guard A absorb the separation.
          shift(a, -x, -z);
          contact = true;
        } else if (bOk && !aOk && walkableShift(b, x, z)) {
          // Guard A is pinned against a stall post or wall — let Guard B absorb the separation.
          shift(b, x, z);
          contact = true;
        } else if (aOk) {
          shift(a, ax, az);
          contact = true;
        } else if (bOk) {
          shift(b, bx, bz);
          contact = true;
        } else {
          // Both straight pushes hit obstacles (e.g. narrow stall gap): try tangential slide on whichever side is clear.
          const slide = Math.min(overlap + 0.001, 2.5);
          for (const sign of [1, -1]) {
            const tx = -nz * slide * sign, tz = nx * slide * sign;
            if (share > 0 && walkableShift(a, tx, tz)) {
              shift(a, tx, tz);
              contact = true;
              break;
            }
            if (share < 1 && walkableShift(b, tx, tz)) {
              shift(b, tx, tz);
              contact = true;
              break;
            }
          }
        }
      }
    }
    if (!contact) break;
  }
  for (const g of corrected) {
    if (!g.navAgent) continue;
    g.navAgent.teleport(g.model.position);
    g.navRequestedTarget = null;
  }
}
