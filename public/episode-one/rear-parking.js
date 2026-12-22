// Two marked rows behind the buildings, with a clear service lane between them.
// Keep parking static scenery; the traffic system owns its own moving fleet.
export function placeRearParking(houses, obstacles) {
  const placements = [];
  const blocked = [...obstacles];
  const overlaps = ([left, start, right, end], [a, b, c, d]) =>
    left < c && right > a && start < d && end > b;

  for (const side of [-1, 1]) {
    const frontage = houses.filter(house => house.side === side).sort((a, b) => a.z - b.z);
    const lane = side < 0 ? 17.4 : 20;
    for (const [i, house] of frontage.entries()) {
      // Regular bays follow the building rhythm; every fifth bay is left open for access.
      if (i % 5 === 4) continue;
      const type = i % 3 === 0 ? 'bus' : 'keke';
      const length = type === 'bus' ? 4.15 : 2.45;
      const width = type === 'bus' ? 1.86 : 1.38;
      const height = type === 'bus' ? 2.2 : 1.98;
      const a = (i % 4 < 2 ? Math.PI : 0) + (side > 0 ? 0.035 : -0.035);
      const halfX = (Math.abs(Math.cos(a)) * width + Math.abs(Math.sin(a)) * length) / 2;
      const halfZ = (Math.abs(Math.cos(a)) * length + Math.abs(Math.sin(a)) * width) / 2;
      const rear = Math.abs(house.x) + house.w / 2;
      const rows = [lane - 1.85 - halfX, lane + 1.85 + halfX];
      const preferred = i % 2 ? [rows[1], rows[0]] : rows;
      let spot;
      for (const absoluteX of preferred) {
        const x = side * absoluteX;
        if (absoluteX - halfX < rear + 0.35 || absoluteX + halfX > 24.9) continue;
        for (const deltaZ of [0, 0.7, -0.7, 1.4, -1.4]) {
          const z = house.z + deltaZ;
          if (z - halfZ < 2 || z + halfZ > 123) continue;
          const bounds = [x - halfX, z - halfZ, x + halfX, z + halfZ];
          const padded = bounds.map((value, edge) => value + (edge < 2 ? -0.3 : 0.3));
          if (blocked.some(box => overlaps(padded, box))) continue;
          spot = { type, x, z, a, bounds, height, index: i + (side > 0 ? 1 : 0) };
          break;
        }
        if (spot) break;
      }
      if (spot) {
        placements.push(spot);
        blocked.push(spot.bounds);
      }
    }
  }
  return placements;
}
