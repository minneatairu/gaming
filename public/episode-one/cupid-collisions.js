// Recast cannot see the independently moving escort or arriving CUPIDs.
export function separateCupids(guards, escort, limit, delta) {
  const active = guards.filter(g => g.model?.visible && !g.handoffMotion);
  const corrected = new Set();
  const mobile = g => g !== escort && g.state === 'walking';
  function shift(g, x, z) {
    const p = g.model.position;
    // The escort can travel beyond the patrol square.
    const bound = g === escort ? Infinity : limit;
    p.x = Math.max(-bound, Math.min(bound, p.x + x));
    p.z = Math.max(-bound, Math.min(bound, p.z + z));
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
        contact = true;
        const nx = gap ? dx / gap : 1, nz = gap ? dz / gap : 0;
        const share = pass > 0 || mobile(a) === mobile(b) ? 0.5 : mobile(a) ? 1 : 0;
        // Yield sideways on first contact so head-on walkers can pass.
        const side = pass === 0 ? Math.min(delta, 0.05) * 4 : 0;
        const x = nx * (overlap + 0.001) - nz * side;
        const z = nz * (overlap + 0.001) + nx * side;
        if (share) shift(a, -x * share, -z * share);
        if (share < 1) shift(b, x * (1 - share), z * (1 - share));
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
