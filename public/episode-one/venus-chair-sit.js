// How Venus takes a chair: she backs up to it, hinges at the hips, finds the armrests and settles, then sits with her
// legs crossed or her feet resting on the floor. Order, lean and timing follow captures of a person doing the same
// (CMU Graphics Lab Motion Capture Database, mocap.cs.cmu.edu: 113_15 sitting and rising, 14_30 crossing a leg,
// 86_15 at rest).

export const CHAIR_SIT = { down: 1.7, up: 1.35, upToWalk: .95, cross: 1.15, uncross: .4 }; // Seconds.
// Where her ankles are, in thigh lengths: how far ahead of her hips, and out from the middle.
export const CHAIR_FEET = { stand: 1.42, front: 1.52, back: 1.2, under: 1.3, out: .25, tucked: .1 };
const LEAN = .56, HIPS_BACK = .2;

const ramp = (value, from, to) => {
  const t = Math.min(1, Math.max(0, (value - from) / (to - from)));
  return t * t * (3 - 2 * t);
};

// `seated` runs from 0, standing, to 1, sitting; `rising` from 0 on the way down to 1 on the way up. `approach` is how far
// she has stepped from where she stood to right in front of the chair; the rest are weights, or an angle in radians.
export function chairSitPose(seated, rising) {
  if (rising <= 0 || rising >= 1) return phase(seated, rising > 0);
  const down = phase(seated, false), up = phase(seated, true);
  return Object.fromEntries(Object.keys(down).map(key => [key, down[key] + (up[key] - down[key]) * rising]));
}

function phase(seated, rising) {
  if (!rising) {
    const p = seated;
    return {
      approach: Math.min(1, p / .4), drop: ramp(p, .3, .84), back: HIPS_BACK * ramp(p, .26, .5) * (1 - ramp(p, .6, .86)),
      lean: LEAN * ramp(p, .2, .56) * (1 - ramp(p, .66, .96)), recline: ramp(p, .72, 1),
      hands: [ramp(p, .36, .68), ramp(p, .44, .76)], settle: ramp(p, .76, 1),
    };
  }
  const u = 1 - seated;
  return {
    approach: 1 - Math.max(0, (u - .62) / .38), drop: 1 - ramp(u, .2, .76), back: HIPS_BACK * ramp(u, .3, .5) * (1 - ramp(u, .55, .85)),
    lean: LEAN * 1.1 * ramp(u, 0, .32) * (1 - ramp(u, .4, .84)), recline: 1 - ramp(u, 0, .22),
    hands: [1 - ramp(u, .36, .6), 1 - ramp(u, .32, .56)], settle: 1 - ramp(u, 0, .2),
  };
}

// Each foot takes two steps of its own, never both at once. Returns how far along the way the foot is, and how high it is
// lifted, from 0 to 1.
const STEPS = [[[0, .3, .5], [.5, .8, 1]], [[.24, .56, .8], [.74, 1, 1]]];
export function chairStep(foot, approach) {
  let at = 0;
  for (const [from, to, place] of STEPS[foot]) {
    if (approach >= to) { at = place; continue; }
    if (approach <= from) break;
    return { at: at + (place - at) * ramp(approach, from, to), lift: Math.sin(Math.PI * (approach - from) / (to - from)) };
  }
  return { at, lift: 0 };
}

// What she does once she is down: her legs crossed most of the time, one way and then the other.
export function createChairRest(random = Math.random) {
  let wait = null, weight = 0, leg = 1, wants = false, clock = 0;
  return {
    get weight() { return weight * weight * (3 - 2 * weight); },
    get leg() { return leg; },
    get clock() { return clock; },
    get settled() { return weight <= 0; },
    reset() { wait = null; weight = 0; wants = false; },
    update(delta, { down, leaving, reducedMotion }) {
      clock += delta;
      if (leaving || !down) { wants = false; wait = null; }
      else {
        wait ??= .5 + random() * .6;
        wait -= delta;
        if (wait <= 0) {
          wants = !wants;
          if (wants) leg = 1 - leg;
          wait = wants ? 14 + random() * 8 : 5 + random() * 4;
        }
      }
      const step = reducedMotion ? 1 : delta / (leaving ? CHAIR_SIT.uncross : CHAIR_SIT.cross);
      weight = wants ? Math.min(1, weight + step) : Math.max(0, weight - step);
    },
  };
}
