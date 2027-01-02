// How Venus gets down onto a ledge and back up again: one limb at a time, the way people do.
// Order and lean follow captures of a person sitting down on, and getting up off, the floor
// (CMU Graphics Lab Motion Capture Database, mocap.cs.cmu.edu: 114_16, 139_16 and 111_08).
//
// The leading leg goes over the edge first and comes back last; the hand on its side takes
// her weight, while the other hand steadies itself on the knee of the leg still planted.

export const EDGE_SIT = { down: 1.5, up: 1.4, upToWalk: .95 }; // Seconds.
const HIPS_BACK = .5; // How far behind her heels her hips go, in thigh lengths.
const LEAN = .6, ROLL = .13, TWIST = .26;

const ramp = (value, from, to) => {
  const t = Math.min(1, Math.max(0, (value - from) / (to - from)));
  return t * t * (3 - 2 * t);
};

// `seated` runs from 0, standing, to 1, sitting. Every result is a weight, a distance in
// thigh lengths, or an angle in radians. `rising` is 0 on the way down and 1 on the way up.
export function edgeSitPose(seated, rising) {
  if (rising <= 0 || rising >= 1) return phase(seated, rising > 0);
  const down = phase(seated, false), up = phase(seated, true);
  return Object.fromEntries(Object.keys(down).map(key => [key, down[key] + (up[key] - down[key]) * rising]));
}

function phase(seated, rising) {
  if (!rising) {
    const p = seated;
    const lowering = ramp(p, .02, .36) * (1 - ramp(p, .58, .92));
    return {
      turn: ramp(p, 0, .3),
      drop: ramp(p, .05, .76),
      back: HIPS_BACK * ramp(p, .04, .46) * (1 - ramp(p, .68, .96)), // Then she scoots forward.
      lean: LEAN * lowering, roll: ROLL * ramp(p, .16, .5) * (1 - ramp(p, .66, .94)),
      twist: TWIST * ramp(p, .1, .46) * (1 - ramp(p, .62, .94)),
      recline: ramp(p, .66, 1),
      lead: ramp(p, .26, .66), trail: ramp(p, .38, .88),
      leadHand: ramp(p, .12, .44), trailHand: ramp(p, .3, .56), knee: ramp(p, .08, .36),
    };
  }
  const u = 1 - seated;
  return {
    turn: 1 - ramp(u, .74, 1),
    drop: 1 - ramp(u, .2, .94),
    back: HIPS_BACK * ramp(u, .02, .32) * (1 - ramp(u, .5, .94)),
    lean: LEAN * 1.1 * ramp(u, .04, .4) * (1 - ramp(u, .56, .98)),
    roll: ROLL * ramp(u, .02, .24) * (1 - ramp(u, .5, .76)),
    twist: TWIST * ramp(u, .02, .28) * (1 - ramp(u, .5, .86)),
    recline: 1 - ramp(u, 0, .26),
    lead: 1 - ramp(u, .34, .74), trail: 1 - ramp(u, .06, .62),
    leadHand: 1 - ramp(u, .54, .76), trailHand: 1 - ramp(u, .46, .68), knee: 1 - ramp(u, .68, .9),
  };
}

// Where a foot is on its way over the edge, `over` running from 0, planted, to 1, hanging:
// clear of the edge first, and only then down. Writes into `stand`.
export function footOverEdge(stand, rest, over, thighLength) {
  const out = ramp(over, 0, .68), down = ramp(over, .44, 1);
  const y = stand.y + (rest.y - stand.y) * down + Math.sin(Math.PI * ramp(over, 0, .8)) * thighLength * .16;
  stand.lerp(rest, out);
  stand.y = y;
  return stand;
}
