// The keke's fabric hood: one skin stretched over hoops, from the windscreen to the rear body.
// Shared by the vehicle's shape, the stickers on it and the marks Venus's heels leave in it.
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// z, half width, crown height. The crown rolls down into the back.
const SPINE = [
  [-.645, .53, 1.86], [-.47, .6, 1.94], [-.15, .66, 1.98], [.34, .69, 1.98], [.58, .69, 1.955],
  [.74, .675, 1.915], [.86, .648, 1.855], [.94, .625, 1.785], [.985, .609, 1.72], [1.01, .6, 1.665],
];
export const CANOPY_HOOPS = [-.53, -.2, .18, .58, .93];
export const CANOPY_FRONT = SPINE[0][0], CANOPY_BACK = SPINE.at(-1)[0];
const ROUND = 3.1;

export function canopySection(z) {
  const at = clamp(z, CANOPY_FRONT, CANOPY_BACK);
  let i = 0;
  while (i < SPINE.length - 2 && at > SPINE[i + 1][0]) i++;
  const [a, b] = [SPINE[i], SPINE[i + 1]], t = (at - a[0]) / (b[0] - a[0]);
  let crown = a[2] + (b[2] - a[2]) * t;
  const half = a[1] + (b[1] - a[1]) * t;
  // The cloth sinks a little between hoops.
  for (let k = 1; k < CANOPY_HOOPS.length; k++) {
    const u = (at - CANOPY_HOOPS[k - 1]) / (CANOPY_HOOPS[k] - CANOPY_HOOPS[k - 1]);
    if (u > 0 && u < 1) crown -= .013 * Math.sin(Math.PI * u) ** 2;
  }
  return { half, crown, gutter: Math.min(1.72, crown - .165) };
}

// Height of the hood above a point, for anything resting on it.
export function canopyHeight(x, z) {
  const { half, crown, gutter } = canopySection(z);
  return gutter + (crown - gutter) * (1 - Math.min(1, Math.abs(x) / half) ** ROUND) ** (1 / ROUND);
}

// The hood's outline over the top, from one gutter to the other.
export function canopyArc(z, count = 22, outset = 0) {
  const { half, crown, gutter } = canopySection(z);
  return Array.from({ length: count + 1 }, (_, i) => {
    const a = Math.PI * (1 - i / count), c = Math.cos(a), s = Math.max(0, Math.sin(a));
    return [Math.sign(c) * Math.abs(c) ** (2 / ROUND) * (half + outset), gutter + s ** (2 / ROUND) * (crown - gutter + outset), z];
  });
}

export const canopyBelt = z => .835 + .03 * clamp((z - .84) / .17, 0, 1);
// The side wall: over the bodywork at the belt, in to the hoops at the gutter.
export function canopySide(y, z) {
  const { half, gutter } = canopySection(z), belt = canopyBelt(z);
  const low = .703 - .09 * clamp((z - .84) / .17, 0, 1);
  const t = clamp((y - belt) / (gutter - belt), 0, 1);
  return low + (half - low) * t - .012 * Math.sin(Math.PI * t);
}

// The doorway arch: how far down the cloth reaches at each point along the side.
export const DOOR_TOP = 1.69, ARCH_START = .08, ARCH_END = .555;
export function canopyHem(z) {
  const u = clamp((z - ARCH_START) / (ARCH_END - ARCH_START), 0, 1), belt = canopyBelt(z);
  return belt + (DOOR_TOP - belt) * (1 - u ** ROUND) ** (1 / ROUND);
}
