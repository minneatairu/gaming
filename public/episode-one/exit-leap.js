// Venus's way out of home: she leaps from the glowing gate toward a low camera on the pavement, which draws back
// as she flies, dips as she lands, and then comes round to where the player's own view waits.
// Distances are in street metres and times in seconds from her takeoff.
export const LEAP = { from: 0.9, rise: 4.4, speed: 3, wait: 0.4, land: 0.765, hold: 0.95, end: 2 };
const clamp = (n, low = 0, high = 1) => Math.min(high, Math.max(low, n));
const ease = t => t * t * (3 - 2 * t);

/** How far out of the gate she is, at most, and how high. */
export function leapPath(time) {
  const t = clamp(time, 0, LEAP.land);
  return { out: LEAP.from + LEAP.speed * t, up: Math.max(0, LEAP.rise * t - 5.75 * t * t) };
}
/**
 * The shot at `time`: where the camera stands (`out` from the gate, `aside` along the street, `up`), how much
 * wider than usual it sees, and how much of the view is its own (`share`) rather than the player's.
 */
export function leapShot(time) {
  const fly = ease(clamp(time / (LEAP.land + 0.15))), after = Math.max(0, time - LEAP.land);
  const dip = after > 0 ? 0.13 * Math.exp(-after * 7) * Math.cos(after * 26) : 0;
  return {
    out: 4.1 + fly * 1.7, aside: 1.1 + fly * 1.7, up: 0.45 + fly * 0.65 - dip,
    wide: 16 * (1 - fly),
    share: 1 - ease(clamp((time - LEAP.hold) / (LEAP.end - LEAP.hold))),
  };
}
