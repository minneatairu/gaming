// Stride is the world-space distance between consecutive strikes of the same foot.
export const WALKING_GAITS = {
  city: { stride: 18, stance: .55, lift: .085, arm: .32, elbow: .19, lean: .015 },
  turbo: { stride: 19.5, stance: .52, lift: .115, arm: .53, elbow: .35, lean: .065 },
};

// Progress is measured in distance. During stance, the foot moves backward
// relative to the rig by exactly the amount the player travels forward.
export function sampleWalkingFoot(phase, { stride, stance }) {
  const swing = Math.max(0, (phase - stance) / (1 - stance));
  const swingEase = swing * swing * (3 - 2 * swing);
  return {
    travel: phase < stance ? stride * (stance / 2 - phase) : stride * stance * (swingEase - .5),
    lift: Math.sin(Math.PI * swing) ** 2,
  };
}
