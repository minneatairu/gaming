// Work in the cast's world units. A capsule is a line segment with round ends.
// Measure once in the neutral pose so strides and swinging arms don't resize it.
export function playerFootprint(variant, width, depth, height) {
  const long = variant === 'Q' || variant === 'mother';
  const radius = long
    ? Math.min(width / 2, height * 0.39)
    : Math.min(Math.max(width, depth) / 2, height * 0.24);
  return { radius, half: long ? Math.max(0, depth / 2 - radius) : 0 };
}

export function createCharacterContacts(street, guards, ground, encirclement = null) {
  const { scale, entranceZ } = street;
  const skin = 0.015;
  const visible = g => g.model?.visible && g.state !== 'hidden';
  const radius = g => g.bodyRadius ?? g.radius;
  const above = (foot, g, barrier = null) => {
    const top = g.model.position.y + (g.bodyTopOffset ?? g.bodyHeight);
    if (g.guardResting) {
      return foot >= Math.min(top, g.model.position.y + 6.2);
    }
    if (g.encircling && barrier?.active) {
      return foot >= Math.min(top, barrier.groundY + barrier.wallHeight);
    }
    return foot >= top;
  };

  // Normal points from the nearest point on Venus's spine toward the CUPID.
  function contact(shape, x, z, yaw, g, point) {
    const sx = Math.sin(yaw), sz = Math.cos(yaw);
    let dx = point.x - x, dz = point.z - z;
    const along = Math.max(-shape.half, Math.min(shape.half, dx * sx + dz * sz));
    dx -= along * sx;
    dz -= along * sz;
    const length = Math.hypot(dx, dz);
    return {
      gap: length - shape.radius - radius(g) - skin,
      nx: length ? dx / length : sz,
      nz: length ? dz / length : -sx,
    };
  }

  // Resolve each physics substep before velocity, travel credit and camera updates.
  // A supporting plane at each contact removes only inward motion, never pushes.
  function movePlayer(character, p, ox, oz, oldAngle, foot, blocked) {
    if (character.variant === 'walker') return;
    const shape = character.footprint;
    const x = ox * scale, z = (entranceZ - oz) * scale;
    let dx = (p.x - ox) * scale, dz = (oz - p.z) * scale;
    const travel = Math.hypot(dx, dz);
    const footWorld = ground + foot * scale;
    const barrier = encirclement?.getBarrier?.() ?? null;
    const planes = [];
    for (const g of guards) {
      if (!visible(g) || above(footWorld, g, barrier)) continue;
      const q = g.model.position;
      if (Math.hypot(x - q.x, z - q.z) > shape.half + shape.radius + radius(g) + travel + skin) continue;
      const plane = contact(shape, x, z, Math.PI - oldAngle, g, q);
      if (plane.gap < travel) planes.push(plane);
    }
    // When Cupids have locked a Ring Around the Rosie circle, the linked perimeter forms
    // a playful circular wall: in 'venus' mode it blocks walking out until she jumps over,
    // and in 'item' mode it blocks walking into the guarded Bronze until she vaults over.
    if (barrier?.active && footWorld < barrier.groundY + barrier.wallHeight) {
      const rx = x - barrier.cx;
      const rz = z - barrier.cz;
      const rDist = Math.hypot(rx, rz);
      if (barrier.mode === 'item') {
        const minDist = (barrier.outerRadius ?? barrier.radius + 1.8) + shape.radius + shape.half * 0.2;
        if (rDist >= barrier.radius - 1.0) {
          const nextRx = x + dx - barrier.cx;
          const nextRz = z + dz - barrier.cz;
          const nextDist = Math.hypot(nextRx, nextRz);
          if (nextDist < minDist && nextDist <= rDist) {
            const nx = rDist > 1e-6 ? -rx / rDist : -1;
            const nz = rDist > 1e-6 ? -rz / rDist : 0;
            planes.push({ gap: Math.max(0, rDist - minDist), nx, nz });
          }
        }
      } else {
        const maxDist = Math.max(0.5, barrier.innerRadius - shape.radius - shape.half * 0.45);
        if (rDist <= barrier.radius + 0.5) {
          const nextRx = x + dx - barrier.cx;
          const nextRz = z + dz - barrier.cz;
          const nextDist = Math.hypot(nextRx, nextRz);
          if (nextDist > maxDist && nextDist >= rDist) {
            const nx = nextDist > 1e-6 ? nextRx / nextDist : 1;
            const nz = nextDist > 1e-6 ? nextRz / nextDist : 0;
            planes.push({ gap: Math.max(0, maxDist - rDist), nx, nz });
          }
        }
      }
    }
    for (const { gap, nx, nz } of planes) {
      const inward = dx * nx + dz * nz - Math.max(0, gap);
      if (inward > 0) {
        dx -= inward * nx;
        dz -= inward * nz;
      }
    }
    if (planes.length) {
      p.x = ox;
      p.z = oz;
      if (Math.hypot(dx, dz) < 1e-7) dx = dz = 0;
    }
    // Sliding along one body must not open a path through another or a wall.
    if (planes.some(({ gap, nx, nz }) => dx * nx + dz * nz > Math.max(0, gap) + 1e-8) ||
        (planes.length && blocked(ox + dx / scale, oz - dz / scale, foot))) {
      dx = dz = 0;
    }
    p.x = ox + dx / scale;
    p.z = oz - dz / scale;
    if (!shape.half || p.a === oldAngle) return;

    // Sweep the nose and tail when turning, even when standing still.
    const turn = Math.atan2(Math.sin(p.a - oldAngle), Math.cos(p.a - oldAngle));
    const steps = Math.ceil(Math.abs(turn) / 0.04);
    for (let i = 1; i <= steps; i++) {
      const yaw = Math.PI - oldAngle - turn * i / steps;
      if (guards.some(g => visible(g) && !above(footWorld, g, barrier) &&
          contact(shape, x + dx, z + dz, yaw, g, g.model.position).gap < -1e-8)) {
        p.a = oldAngle + turn * (i - 1) / steps;
        break;
      }
    }
  }

  function place(g, x, z) {
    const p = g.model.position;
    p.x = x;
    p.z = z;
    if (g.navAgent) {
      g.navAgent.teleport(p);
      g.navRequestedTarget = null;
    }
  }

  function clear(g, from, next) {
    if (!street.canWalk(next, from)) return false;
    return guards.every(other => {
      if (other === g || !visible(other)) return true;
      const q = other.model.position;
      return Math.hypot(next.x - q.x, next.z - q.z) >=
        Math.min(radius(g) + radius(other), Math.hypot(from.x - q.x, from.z - q.z));
    });
  }

  function moveCupid(g, venus, dt) {
    const root = venus.visibleModel;
    const barrier = encirclement?.getBarrier?.() ?? null;
    if (!root || !visible(g) || above(venus.footHeight, g, barrier)) return;
    const old = g.previousPosition, p = g.model.position;
    const { x, z } = root.position;
    const { gap, nx, nz } = contact(venus.footprint, x, z, root.rotation.y, g, old);
    const dx = p.x - old.x, dz = p.z - old.z;
    const inward = -(dx * nx + dz * nz);
    if (gap > 1) g.passSide = 0;
    if (inward <= Math.max(gap, 0) + 1e-8) return;

    // Keep the same passing side through a head-on encounter. Fall back to
    // stopping if both sides are occupied. Never change the pursuit target.
    const tangent = dz * nx - dx * nz;
    const approach = Math.max(0, gap);
    const speed = Math.min(Math.hypot(dx, dz), g.currentWalkSpeed * dt);
    const slide = Math.min(Math.sqrt(Math.max(0, speed * speed - approach * approach)),
      Math.max(Math.abs(tangent), 0.72 * speed));
    const side = g.passSide || Math.sign(tangent) || 1;
    for (const sign of [side, -side, 0]) {
      const next = { x: old.x - nx * approach - nz * slide * sign,
        z: old.z - nz * approach + nx * slide * sign };
      if (!clear(g, old, next)) continue;
      if (sign && slide) g.passSide = sign;
      place(g, next.x, next.z);
      // An occupied arrival marker must not hold up the whole entrance sequence.
      if (g.state === 'entering' && contact(venus.footprint, x, z, root.rotation.y, g, g.entryTarget).gap < 0) {
        g.entryTarget.copy(p);
      }
      return;
    }
    place(g, old.x, old.z);
  }

  // Switching bodies, relocating or landing can start a contact already inside.
  // Search outward for free ground only in this exceptional case.
  function recover(venus) {
    const root = venus.visibleModel;
    if (!root || venus.variant === 'walker') return;
    const { x, z } = root.position;
    const barrier = encirclement?.getBarrier?.() ?? null;
    for (const g of guards) {
      if (!visible(g) || above(venus.footHeight, g, barrier)) continue;
      const p = g.model.position;
      const measure = point => contact(venus.footprint, x, z, root.rotation.y, g, point);
      const { gap, nx, nz } = measure(p);
      if (gap >= -1e-7) continue;
      const normal = Math.atan2(nz, nx);
      outer: for (let d = -gap; d <= -gap + 2 * scale; d += scale / 8) {
        for (let i = 0; i < 16; i++) {
          const angle = normal + Math.ceil(i / 2) * (i % 2 ? 1 : -1) * Math.PI / 8;
          const next = { x: p.x + Math.cos(angle) * d, z: p.z + Math.sin(angle) * d };
          if (measure(next).gap < -1e-7 || !clear(g, p, next)) continue;
          place(g, next.x, next.z);
          break outer;
        }
      }
    }
  }
  function cameraBoxes() {
    if (encirclement?.isActive?.()) return [];
    return guards.filter(g => visible(g) && g.bodyHeight > 0 && !g.encircling && !g.encirclementManaged).map(g => {
      const { x, y, z } = g.model.position;
      const r = radius(g) / scale;
      const cx = x / scale, cy = (y - ground) / scale, cz = entranceZ - z / scale;
      return [cx - r, cy, cz - r, cx + r, cy + g.bodyHeight / scale, cz + r];
    });
  }

  return { movePlayer, moveCupid, recover, cameraBoxes };
}
