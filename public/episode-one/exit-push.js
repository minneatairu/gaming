// Venus's way out of home: she is pushed out of the glowing gate, pitches forward onto the pavement before a low
// camera, which draws back as she comes and jolts as she hits the ground, and picks herself up as it goes round to
// where the player's own view waits. Distances are in street metres and times in seconds from the push.
export const PUSH = { from: 0.9, rise: 2.3, speed: 3.4, wait: 0.4, land: 0.4, hold: 1.35, end: 2.5 };
const clamp = (n, low = 0, high = 1) => Math.min(high, Math.max(low, n));
const ease = t => t * t * (3 - 2 * t);

/**
 * The shot at `time`: where the camera stands (`out` from the gate, `aside` along the street, `up`), how much
 * wider than usual it sees, and how much of the view is its own (`share`) rather than the player's.
 */
export function pushShot(time) {
  const back = ease(clamp(time / (PUSH.land + 0.5))), after = Math.max(0, time - PUSH.land);
  const dip = after > 0 ? 0.13 * Math.exp(-after * 7) * Math.cos(after * 26) : 0;
  return {
    out: 4.1 + back * 1.7, aside: 1.1 + back * 1.7, up: 0.45 + back * 0.65 - dip,
    wide: 16 * (1 - back),
    share: 1 - ease(clamp((time - PUSH.hold) / (PUSH.end - PUSH.hold))),
  };
}
