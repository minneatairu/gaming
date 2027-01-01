// The giant at home: a four-legged sister three times Venus's height. She paces a wide ring on her own,
// with nobody on her back, and waits only for someone standing right in her way. To the player's movement
// she is a solid thing to walk round, as a bus is, but never one to climb.

// Metres to each unit of her model.
export const GIANT_SCALE = 2;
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
    type: 'giant', width: WIDTH, length: LENGTH, x: 0, z: 0, a: 0, v: 0, heading: 0, pace, gait: 1, around: START,
    roofHeight: 6, // Out of reach of any jump.
    local(x, z) {
      const dx = x - giant.x, dz = z - giant.z, c = Math.cos(giant.a), s = Math.sin(giant.a);
      return [dx * c - dz * s, dx * s + dz * c];
    },
    /** The place on the ground of a point on her: `u` to her side, `w` behind her middle. */
    point: (u, w) => [giant.x + u * Math.cos(giant.a) + w * Math.sin(giant.a), giant.z - u * Math.sin(giant.a) + w * Math.cos(giant.a)],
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
    /** Solid blocks for the camera to stay out of: her hips, her head and the body between. */
    boxes: () => [[-3, 1.35, 3.8], [3.05, 1, 7], ...[-1.9, -1.2, -0.5, 0.2, 0.9, 1.6, 2.3].map(along => [along, 0.95, 3.1])].map(([along, room, high]) => {
      const x = giant.x + Math.sin(giant.heading) * along, z = giant.z + Math.cos(giant.heading) * along;
      return [x - room, 0, z - room, x + room, high, z + room];
    }),
  };
  function place() {
    giant.x = RING.x + Math.sin(giant.around) * RING.radius;
    giant.z = RING.z + Math.cos(giant.around) * RING.radius;
    giant.heading = Math.atan2(Math.sin(giant.around + Math.PI / 2), Math.cos(giant.around + Math.PI / 2));
    giant.a = giant.heading + Math.PI;
  }
  /** She walks on and on, and never into Venus: she waits while Venus is just ahead, or close against her. */
  giant.update = (delta, venus) => {
    const [u, w] = venus ? giant.local(venus.x, venus.z) : [0, Infinity];
    const ahead = -w - LENGTH / 2, wait = Boolean(venus) && (giant.gap(venus.x, venus.z) < 0.4 || (ahead > -0.5 && ahead < 1.3 && Math.abs(u) < WIDTH / 2 + 0.6));
    giant.gait += ((wait ? 0 : 1) - giant.gait) * (1 - Math.exp(-delta * 2.2));
    if (wait && giant.gait < 0.03) giant.gait = 0;
    giant.v = pace * giant.gait;
    giant.around += giant.v * delta / RING.radius;
    place();
    return giant;
  };
  /** Back to where she is first seen from the door. */
  giant.reset = () => { giant.around = START; giant.gait = 1; place(); };
  place();
  return giant;
}
