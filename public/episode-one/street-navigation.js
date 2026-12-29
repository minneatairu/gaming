// Street coordinates are in metres and run toward +Z. The cast walks toward -Z.
export function createStreetNavigation(scale, entranceZ, obstacles, vehicleGap) {
  const world = (x, z) => ({ x: x * scale, z: (entranceZ - z) * scale });
  const local = (p) => ({ x: p.x / scale, z: entranceZ - p.z / scale });
  // The inside faces of the four compound walls.
  const west = -26,
    east = 26,
    south = -30,
    north = 151;
  // Visible street + service-lane extent projected edge-to-edge across the minimap.
  const mapWest = -19.4,
    mapEast = 22.0,
    mapSouth = -30,
    mapNorth = 151;
  const rows = new Map();
  for (const box of obstacles) {
    for (let z = Math.floor(box[1] - 1); z <= box[3] + 1; z++) {
      if (!rows.has(z)) rows.set(z, []);
      rows.get(z).push(box);
    }
  }
  const defaultRadius = Math.max(0.19, 0.47 * (6.5 / scale));
  function overlapDepth(x, z, r = defaultRadius) {
    let depth = Math.max(0, west + r - x, x - (east - r), south + r - z, z - (north - r));
    for (const [left, start, right, end] of rows.get(Math.floor(z)) ?? []) {
      depth = Math.max(depth, Math.min(x - left + r, right + r - x, z - start + r, end + r - z));
    }
    return depth;
  }
  function clear(x, z, r) {
    return overlapDepth(x, z, r) === 0;
  }
  function canWalk(next, from) {
    const { x, z } = local(next);
    if (!clear(x, z) || (from && !lineClear(from, next, defaultRadius))) return false;
    const gap = vehicleGap(x, z);
    if (gap >= 0) return true;
    if (!from) return false;
    const old = local(from);
    return gap > vehicleGap(old.x, old.z);
  }
  function mapPosition(position) {
    return streetMapPosition(local(position));
  }
  function streetMapPosition({ x, z }) {
    const left = Math.max(0, Math.min(100, (100 * (x - mapWest)) / (mapEast - mapWest)));
    const top = Math.max(0, Math.min(100, (100 * (mapNorth - z)) / (mapNorth - mapSouth)));
    return { left, top };
  }

  function vehicleMarker(vehicle) {
    // Vehicle noses point along local -Z at zero yaw, south on the map.
    return { ...streetMapPosition(vehicle), heading: vehicle.a - Math.PI };
  }

  // Half-metre fallback routes keep narrow openings reachable.
  const gridStep = .5;
  const stride = (east - west) / gridStep + 1;
  const index = (x, z) => Math.round((z - south) / gridStep) * stride + Math.round((x - west) / gridStep);
  const xAt = (i) => (i % stride) * gridStep + west;
  const zAt = (i) => Math.floor(i / stride) * gridStep + south;
  const directions = [stride, -stride, 1, -1];
  let cells, reachable;
  function buildGrid() {
    if (cells) return;
    reachable = new Uint8Array(stride * ((north - south) / gridStep + 1));
    cells = [index(0, entranceZ)];
    reachable[cells[0]] = 1;
    for (const i of cells) {
      for (const d of directions) {
        const n = i + d;
        if (!reachable[n] && clear(xAt(n), zAt(n)) &&
            clear((xAt(i) + xAt(n)) / 2, (zAt(i) + zAt(n)) / 2)) {
          reachable[n] = 1;
          cells.push(n);
        }
      }
    }
  }
  function nearest(position) {
    buildGrid();
    const { x, z } = local(position);
    const i = index(x, z);
    if (x >= west && x <= east && reachable[i]) return i;
    let best = cells[0],
      distance = Infinity;
    for (const n of cells) {
      const gap = (xAt(n) - x) ** 2 + (zAt(n) - z) ** 2;
      if (gap < distance) {
        best = n;
        distance = gap;
      }
    }
    return best;
  }
  function point(i) {
    return world(xAt(i), zAt(i));
  }
  function patrol(position, mode) {
    buildGrid();
    if (mode === 'nearby') {
      const angle = Math.random() * Math.PI * 2;
      const distance = 10 + Math.random() * 9;
      return point(nearest({ x: position.x + distance * Math.cos(angle), z: position.z + distance * Math.sin(angle) }));
    }
    if (mode === 'crossing') {
      const z = south + 2 + Math.floor(Math.random() * (north - south - 3));
      return point(nearest(world(Math.random() < 0.5 ? -3 : 3, z)));
    }
    return point(cells[Math.floor(Math.random() * cells.length)]);
  }
  // Join adjacent cells into strips to keep Recast's input small.
  function floor(y) {
    const positions = [], indices = [];
    // Quarter-metre cells preserve veranda passages the patrol grid skips.
    const cell = .25;
    const columns = Math.floor((east - west) / cell);
    for (let z = south + cell / 2; z < north; z += cell) {
      for (let column = 0; column < columns;) {
        const xAtColumn = i => west + (i + .5) * cell;
        const open = i => clear(xAtColumn(i), z, defaultRadius);
        if (!open(column)) { column++; continue; }
        const start = column;
        while (column < columns && open(column)) column++;
        const a = world(west + start * cell, z + cell / 2);
        const b = world(west + column * cell, z - cell / 2);
        const k = positions.length / 3;
        positions.push(a.x, y, a.z, a.x, y, b.z, b.x, y, b.z, b.x, y, a.z);
        indices.push(k, k + 1, k + 2, k, k + 2, k + 3);
      }
    }
    return { positions, indices };
  }

  // The escort follows a moving trail independently of Recast. Route around
  // corners and parked vehicles when a straight approach is blocked.
  function waypoint(from, target) {
    const a = local(from),
      b = local(target);
    const distance = Math.hypot(b.x - a.x, b.z - a.z);
    const steps = Math.ceil(distance * 4);
    let blocked = !lineClear(from, target, defaultRadius);
    for (let i = 1; !blocked && i <= Math.min(16, steps); i++) {
      const x = a.x + ((b.x - a.x) * i) / steps,
        z = a.z + ((b.z - a.z) * i) / steps;
      if (vehicleGap(x, z) < .16) {
        blocked = true;
        break;
      }
    }
    if (!blocked) return target;
    const start = nearest(from),
      goal = nearest(target);
    const queue = [start],
      previous = new Int32Array(reachable.length);
    previous[start] = start;
    let best = start,
      bestDistance = Infinity;
    for (const i of queue) {
      const gap = (xAt(i) - b.x) ** 2 + (zAt(i) - b.z) ** 2;
      if (gap < bestDistance) {
        best = i;
        bestDistance = gap;
      }
      if (i === goal) break;
      for (const d of directions) {
        const n = i + d;
        if (!reachable[n] || previous[n] ||
            !clear((xAt(i) + xAt(n)) / 2, (zAt(i) + zAt(n)) / 2)) continue;
        const x = xAt(n),
          z = zAt(n);
        if (Math.abs(x - a.x) < 10 && Math.abs(z - a.z) < 10 && vehicleGap(x, z) < 0.16) continue;
        previous[n] = i;
        queue.push(n);
      }
    }
    // Route back to the furthest waypoint reachable from the exact position,
    // which can be off-grid at a doorway. Never aim across a wall to snap to a cell.
    for (let cell = best; ; cell = previous[cell]) {
      const next = point(cell);
      const dx = xAt(cell) - a.x, dz = zAt(cell) - a.z;
      const samples = Math.ceil(Math.hypot(dx, dz) * 4);
      let hasTraffic = false;
      for (let i = 1; i <= Math.min(samples, 16); i++) {
        if (vehicleGap(a.x + dx * i / samples, a.z + dz * i / samples) < .16) {
          hasTraffic = true;
          break;
        }
      }
      if (!hasTraffic && lineClear(from, next, defaultRadius)) return next;
      if (cell === start) return from;
    }
  }
  function lineClear(from, target, radius = 0.7) {
    const a = local(from), b = local(target);
    const distance = Math.hypot(b.x - a.x, b.z - a.z);
    const steps = Math.max(1, Math.ceil(distance * 12));
    for (let i = 1; i <= steps; i++) {
      const t = i / steps;
      if (!clear(a.x + (b.x - a.x) * t, a.z + (b.z - a.z) * t, radius)) return false;
    }
    return true;
  }
  function cinematicRoute(from, target) {
    const start = nearest(from), goal = nearest(target);
    const previous = new Int32Array(reachable.length).fill(-1);
    const queue = [start];
    previous[start] = start;
    for (const cell of queue) {
      if (cell === goal) break;
      for (const direction of directions) {
        const next = cell + direction;
        if (!reachable[next] || previous[next] !== -1) continue;
        previous[next] = cell;
        queue.push(next);
      }
    }
    if (previous[goal] === -1) return [from];
    const route = [target];
    for (let cell = goal; cell !== start; cell = previous[cell]) route.push(point(cell));
    route.push(point(start), from);
    const raw = route.reverse();
    // Prune redundant 4-way grid corners while keeping every segment clear of solid obstacles.
    const smooth = [raw[0]];
    let cursor = 0;
    while (cursor < raw.length - 1) {
      let farthest = cursor + 1;
      for (let i = raw.length - 1; i > cursor + 1; i--) {
        if (lineClear(raw[cursor], raw[i], 0.7)) {
          farthest = i;
          break;
        }
      }
      smooth.push(raw[farthest]);
      cursor = farthest;
    }
    return smooth;
  }
  return { defaultRadius, clear, overlapDepth, canWalk, floor, patrol, waypoint, lineClear, cinematicRoute, mapPosition, vehicleMarker, local };
}
