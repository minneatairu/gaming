// The giant at home: a four-legged sister three times Venus's height, with a small rider up at her
// neck. She paces a wide ring, slowly enough to be caught, and Venus can climb on behind the rider.
// The player's movement treats her as it does a bus roof, through `bounds`, `top` and `surface`.

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
// Metres to each unit of her model. At this size her rider is as tall as Venus.
export const GIANT_SCALE = 2;
// How high her back is, in hundredths of a model unit, every tenth of a unit: across it from her right
// side to her left, and along it from her hips (first) to her shoulders. 0 is open air.
const SPACING = 0.1, FIRST_Z = -1.9, FIRST_X = -0.8;
const BACK = [
  [0, 0, 154, 164, 171, 174, 174, 170, 163, 158, 160, 162, 163, 161, 155, 0, 0],
  [0, 157, 169, 176, 180, 182, 183, 178, 174, 169, 170, 173, 174, 173, 170, 161, 0],
  [0, 166, 175, 182, 185, 188, 187, 185, 180, 176, 177, 180, 181, 180, 177, 171, 157],
  [155, 171, 178, 184, 188, 190, 189, 187, 182, 179, 181, 183, 184, 183, 181, 175, 164],
  [156, 171, 179, 184, 188, 189, 189, 187, 183, 180, 182, 184, 185, 185, 182, 177, 167],
  [154, 169, 178, 183, 186, 187, 187, 185, 181, 180, 182, 184, 185, 184, 181, 176, 166],
  [146, 166, 175, 179, 181, 183, 182, 180, 178, 179, 181, 182, 183, 182, 179, 173, 163],
  [0, 159, 169, 174, 177, 177, 177, 176, 175, 177, 178, 180, 179, 178, 176, 168, 154],
  [0, 147, 160, 167, 170, 171, 171, 171, 172, 175, 176, 176, 175, 174, 169, 160, 0],
  [0, 112, 149, 155, 162, 163, 164, 166, 168, 170, 171, 171, 170, 167, 161, 147, 0],
  [0, 0, 0, 146, 154, 158, 159, 160, 163, 165, 166, 164, 163, 158, 150, 0, 0],
  [0, 0, 0, 136, 152, 157, 157, 156, 158, 158, 159, 157, 153, 145, 136, 0, 0],
  [0, 0, 0, 133, 147, 156, 156, 153, 154, 153, 153, 151, 145, 138, 130, 0, 0],
  [0, 0, 0, 136, 144, 154, 155, 153, 152, 153, 154, 151, 141, 134, 126, 0, 0],
  [0, 0, 0, 138, 146, 152, 154, 153, 152, 152, 151, 146, 137, 131, 123, 0, 0],
  [0, 0, 0, 139, 147, 152, 153, 152, 150, 149, 147, 143, 135, 129, 117, 0, 0],
  [0, 0, 0, 138, 150, 154, 153, 150, 147, 147, 145, 141, 135, 128, 0, 0, 0],
  [0, 0, 0, 136, 149, 153, 154, 151, 146, 145, 144, 139, 135, 128, 0, 0, 0],
  [0, 0, 0, 136, 148, 152, 154, 152, 146, 146, 145, 140, 136, 129, 0, 0, 0],
  [0, 0, 0, 138, 151, 153, 153, 151, 148, 148, 149, 144, 138, 130, 0, 0, 0],
  [0, 0, 125, 143, 153, 155, 153, 152, 150, 150, 150, 146, 138, 128, 0, 0, 0],
  [0, 0, 135, 145, 154, 155, 154, 153, 152, 151, 150, 146, 137, 123, 0, 0, 0],
  [0, 0, 138, 146, 154, 155, 154, 153, 152, 152, 151, 147, 138, 117, 0, 0, 0],
  [0, 0, 138, 146, 151, 153, 153, 153, 152, 152, 152, 149, 141, 0, 0, 0, 0],
  [0, 0, 138, 144, 148, 150, 152, 152, 153, 154, 154, 151, 145, 122, 0, 0, 0],
];
const at = (row, column) => BACK[row]?.[column] || 0;
/** The height of her back `u` metres to her side and `w` metres behind her middle, or null past its edge. */
export function backHeight(u, w) {
  const column = (u / GIANT_SCALE - FIRST_X) / SPACING, row = (-w / GIANT_SCALE - FIRST_Z) / SPACING;
  const c = Math.floor(column), r = Math.floor(row);
  let sum = 0, weight = 0;
  for (const [dr, dc] of [[0, 0], [0, 1], [1, 0], [1, 1]]) {
    const height = at(r + dr, c + dc), share = Math.abs(1 - dr - (row - r)) * Math.abs(1 - dc - (column - c));
    if (height) { sum += height * share; weight += share; }
  }
  return weight > 0.5 ? sum / weight / 100 * GIANT_SCALE : null;
}

// When she bows to be climbed, her shoulders sink and her hips hardly move: how far her back comes down
// `w` metres behind her middle, and how much it slopes.
export const BOW_SLOPE = 0.14;
export const bowDip = w => Math.max(0.03, 0.54 - BOW_SLOPE * w);

const RING = { x: 600, z: 17.5, radius: 5 };
const START = Math.PI - 0.35;
const WIDTH = 2.4, LENGTH = 8.1;
const STRIDE = 0.8, PLANTED = 0.62; // In model units, and as a share of her cycle: how far and how long each foot stays down.
export const GIANT_BODY = [-2.7, 0, 2.7]; // Her body as three rounds along its length, for others to keep clear of.

/** How many of her feet land as her walk goes from one point of its cycle to another. */
export const landings = (from, to) => Math.floor(to * 4 + 1e-9) - Math.floor(from * 4 + 1e-9);

/** `cycle` is how many seconds her walk takes to come round. */
export function createGiant({ cycle = 3.4 } = {}) {
  const pace = STRIDE * GIANT_SCALE / (PLANTED * cycle); // Exactly as fast as her planted feet pass beneath her.
  const giant = {
    type: 'giant', width: WIDTH, length: LENGTH, x: 0, z: 0, a: 0, v: 0, heading: 0, pace, gait: 1,
    // Where Venus can stand: behind the rider, as far as the hips.
    bounds: { minU: -0.94, maxU: 0.94, minW: -0.5, maxW: 2.9 }, edge: 0.06,
    top: 1.53 * GIANT_SCALE, bob: 0, bow: 0, bowing: 0, around: START, watched: 0, rested: 0,
    /** How far her real back is from the level that Venus's movement is worked out on. */
    lift: (u, w) => (backHeight(u, w) ?? giant.top) + giant.bob - giant.bow * bowDip(w) - giant.top,
    surface: (u, w) => { const y = backHeight(u, w); return y === null ? -Infinity : y + giant.bob - giant.bow * bowDip(w); },
    /** Her back as it is when she stands, for the way someone sits on it. */
    shape: (u, w) => backHeight(u, w) ?? -Infinity,
    local(x, z) {
      const dx = x - giant.x, dz = z - giant.z, c = Math.cos(giant.a), s = Math.sin(giant.a);
      return [dx * c - dz * s, dx * s + dz * c];
    },
    /** The place on the street of a point on her: `u` to her side, `w` behind her middle. */
    point: (u, w) => [giant.x + u * Math.cos(giant.a) + w * Math.sin(giant.a), giant.z - u * Math.sin(giant.a) + w * Math.cos(giant.a)],
    /** Whoever else is on her back, as `{ u, w }`, so Venus is never sent to a place that is taken. */
    passengers: [],
    taken: (u, w, room = 0.62) => giant.passengers.some(one => Math.hypot(one.u - u, one.w - w) < room),
    /** The open distance from her body to a point on the ground. */
    gap(x, z) {
      const [u, w] = giant.local(x, z);
      return Math.hypot(Math.max(0, Math.abs(u) - WIDTH / 2), Math.max(0, Math.abs(w) - LENGTH / 2));
    },
    /** Moves someone out of her way, by the nearest side, if she has come within `room` of them. */
    makeRoom(walker, room = 1) {
      const [u, w] = giant.local(walker.x, walker.z), du = WIDTH / 2 + room - Math.abs(u), dw = LENGTH / 2 + room - Math.abs(w);
      if (du <= 0 || dw <= 0) return;
      const pu = du < dw ? Math.sign(u || 1) * du : 0, pw = du < dw ? 0 : Math.sign(w || 1) * dw, c = Math.cos(giant.a), s = Math.sin(giant.a);
      walker.x += pu * c + pw * s;
      walker.z += pw * c - pu * s;
    },
    rounds: () => GIANT_BODY.map(along => ({ x: giant.x + Math.sin(giant.heading) * along, z: giant.z + Math.cos(giant.heading) * along, room: 3.1 })),
  };
  // Solid blocks for the camera to stay out of. From her back, only her head and hips are in the way.
  giant.boxes = riding => [[-3, 1.35, 3.8], [3.05, 1, 7], ...(riding ? [] : [-1.9, -1.2, -0.5, 0.2, 0.9, 1.6, 2.3].map(along => [along, 0.95, 3.1]))].map(([along, room, high]) => {
    const x = giant.x + Math.sin(giant.heading) * along, z = giant.z + Math.cos(giant.heading) * along;
    return [x - room, 0, z - room, x + room, high, z + room];
  });
  function place() {
    giant.x = RING.x + Math.sin(giant.around) * RING.radius;
    giant.z = RING.z + Math.cos(giant.around) * RING.radius;
    giant.heading = Math.atan2(Math.sin(giant.around + Math.PI / 2), Math.cos(giant.around + Math.PI / 2));
    giant.a = giant.heading + Math.PI;
  }
  /**
   * She stops for Venus to climb, for a while, and never walks into her. `riding` is true once Venus is on
   * her or climbing, `climbing` only while she climbs, and `boarding` while anyone else is on the way up.
   * Once she has stopped she bows, holds it while anyone climbs, and rises before she walks on.
   */
  giant.update = (delta, venus, riding = false, boarding = false, climbing = false) => {
    giant.rested = Math.max(0, giant.rested - delta);
    const gap = venus && !riding ? giant.gap(venus.x, venus.z) : Infinity;
    let wait = gap < 1 || boarding || climbing, kneel = boarding || climbing;
    if (gap < 3.4 && !giant.rested) {
      wait = kneel = true;
      giant.watched += delta;
      if (giant.watched > 14) { giant.watched = 0; giant.rested = 12; }
    } else if (gap > 4.5) giant.watched = 0;
    // Down as one weighted movement, and up again a little quicker.
    const down = kneel && giant.gait < 0.08;
    giant.bowing = clamp(giant.bowing + delta * (down ? 1 / 1.9 : -1 / 1.6), 0, 1);
    const was = giant.bow;
    giant.bow = giant.bowing ** 2 * (3 - 2 * giant.bowing);
    giant.sinking = delta ? (giant.bow - was) / delta : 0;
    if (giant.bowing > 0.04) wait = true;
    giant.gait += ((wait ? 0 : 1) - giant.gait) * (1 - Math.exp(-delta * 2.2));
    if (wait && giant.gait < 0.03) giant.gait = 0;
    giant.v = pace * giant.gait;
    giant.around += giant.v * delta / RING.radius;
    place();
    return giant;
  };
  /** Back to where she is first seen from the door. */
  giant.reset = () => { giant.around = START; giant.gait = 1; giant.bow = giant.bowing = giant.sinking = 0; giant.watched = giant.rested = 0; giant.passengers = []; place(); };
  place();
  return giant;
}
