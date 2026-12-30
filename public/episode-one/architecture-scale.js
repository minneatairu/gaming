export const PLAYER_HEIGHT = 11;

// Street geometry uses local metres; character models use world units.
export function architectureScale(worldScale) {
  const height = PLAYER_HEIGHT / worldScale;
  return {
    height,
    verandaDepth: width => Math.min(Math.max(1.9, height * 3), width * .46),
    tread: Math.max(.28, height * .4),
    landingRadius: 3.76,
    canopyRadius: 4.02,
    columnRadius: 3.57,
    stairAngle: .80,
  };
}
