// Rear lanes at -17.4 and +20 m carry the existing traffic loop.
// Keep a shoulder on both sides of each lane and leave the junctions open.
export function placeRearParking(houses, obstacles) {
  const placements = [];
  const blocked = [...obstacles];
  const overlaps = ([left, start, right, end], [a, b, c, d]) =>
    left < c && right > a && start < d && end > b;

  for (const side of [-1, 1]) {
    const frontage = houses.filter(house => house.side === side).sort((a, b) => a.z - b.z);
    const lane = side < 0 ? 17.4 : 20;
    for (const [i, house] of frontage.entries()) {
      if (i % 5 === (side < 0 ? 1 : 3)) continue;
      const type = i % 3 === 0 ? 'bus' : 'keke';
      const length = type === 'bus' ? 4.15 : 2.45;
      const width = type === 'bus' ? 1.86 : 1.38;
      const height = type === 'bus' ? 2.2 : 1.98;
      const angle = [0.07, -0.38, 0.32, -0.14, 0.59, -0.24][(i + (side > 0 ? 2 : 0)) % 6];
      const a = angle + (i % 4 < 2 ? Math.PI : 0);
      const halfX = (Math.abs(Math.cos(a)) * width + Math.abs(Math.sin(a)) * length) / 2;
      const halfZ = (Math.abs(Math.cos(a)) * length + Math.abs(Math.sin(a)) * width) / 2;
      const rear = Math.abs(house.x) + house.w / 2;
      const inside = Math.min(lane - 1.85 - halfX, rear + halfX + 0.7);
      const outside = lane + 1.85 + halfX + (i % 3) * 0.27;
      const preferred = i % 3 === (side < 0 ? 1 : 0) ? [outside, inside] : [inside, outside];
      const variation = [-1.75, 0.9, 2.05, -0.35, -1.2][i % 5];
      let spot;
      for (const absoluteX of preferred) {
        const x = side * absoluteX;
        if (absoluteX - halfX < rear + 0.35 || absoluteX + halfX > 24.9) continue;
        for (const deltaZ of [0, 1.2, -1.5, 2.6, -2.9]) {
          const z = house.z + variation + deltaZ;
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
