// Park on a fixed grid beside the rear service lanes.
export function placeRearParking(houses, obstacles) {
  const placements = [];
  for (const side of [-1, 1]) {
    const frontage = houses.filter(house => house.side === side);
    if (!frontage.length) continue;
    const start = Math.max(2, Math.min(...frontage.map(house => house.z - house.d / 2)));
    const end = Math.min(123, Math.max(...frontage.map(house => house.z + house.d / 2)));
    const lane = side < 0 ? 17.4 : 20;
    for (const row of [-1, 1]) {
      const x = side * (lane + row * 3.1);
      for (let index = 0, z = start + 2.7; z + 2.7 <= end; index++, z += 5.4) {
        // Keep regular pedestrian openings in both rows.
        if (index % 6 === 5 || index % 2 === (row < 0 ? 1 : 0)) continue;
        const bay = [x - 1.15, z - 2.7, x + 1.15, z + 2.7];
        const [left, near, right, far] = bay;
        if (obstacles.some(([a, b, c, d]) => left < c && right > a && near < d && far > b)) continue;
        const bus = index % 3 === 0;
        // The same footprint as the vehicles on the street.
        const width = bus ? 2.19 : 1.63, length = bus ? 4.90 : 2.89;
        placements.push({
          type: bus ? 'bus' : 'keke', x, z, a: side < 0 ? Math.PI : 0,
          width, length, bounds: [x - width / 2, z - length / 2, x + width / 2, z + length / 2],
          bay, height: bus ? 2.2 : 1.98, index,
        });
      }
    }
  }
  return placements;
}
