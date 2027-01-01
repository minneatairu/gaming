// The shape of a page as it turns. The page is a row of narrow strips from the spine to its free
// edge; the edge leads and the paper near the spine follows, so the sheet bends instead of swinging
// like a door. `turn` runs from 0 (flat on the right) to 1 (flat on the left).
const clamp = value => Math.min(1, Math.max(0, value));
const smooth = value => value * value * (3 - 2 * value);

// The angle of the paper at `along` (0 spine, 1 free edge), from 0 to PI.
export function curlAngle(turn, along, bend = 0.5) {
  return Math.PI * smooth(clamp(turn * (1 + bend) - bend * (1 - along)));
}

// Where each strip starts, in units of the page's width. The last entry is the free edge.
export function curlStrips(turn, count, bend = 0.5) {
  const strips = [];
  let x = 0, z = 0;
  for (let i = 0; i < count; i++) {
    const angle = curlAngle(turn, count === 1 ? 1 : (i + 0.5) / count, count === 1 ? 0 : bend);
    strips.push({ x, z, angle });
    x += Math.cos(angle) / count;
    z += Math.sin(angle) / count;
  }
  return { strips, edge: { x, z } };
}

// The turn that puts the free edge at `x` (1 right, -1 left), so that a page follows the hand.
export function turnForEdge(x, count, bend = 0.5) {
  let low = 0, high = 1;
  for (let i = 0; i < 22; i++) {
    const middle = (low + high) / 2;
    if (curlStrips(middle, count, bend).edge.x > x) low = middle; else high = middle;
  }
  return (low + high) / 2;
}

// How dark the paper is, lit from the upper left. 0 is a page lying flat.
export function curlShade(angle, back = false) {
  const side = back ? -1 : 1;
  return clamp((0.9 - side * (0.45 * Math.sin(angle) + 0.9 * Math.cos(angle))) * 0.5) * 0.62;
}
