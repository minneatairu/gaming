export const PLAYER_HEIGHT = 11;

// Street geometry uses local metres; character models use world units.
// Dimensions are scaled from Venus's height and jump arc so verandas,
// entrance platforms, covered walkways, and staircases allow comfortable
// entry, standing, walking, running, turning, and full jumping.
export function architectureScale(worldScale) {
  const height = PLAYER_HEIGHT / worldScale;
  return {
    height,
    // Deep covered house verandas & entrance platforms (>= 2.85 m, up to 52% of house depth).
    verandaDepth: width => Math.min(Math.max(2.85, height * 4.2, width * 0.48), width * 0.52),
    // Spacious veranda bay openings (~2.2 m–3.2 m clear width between columns).
    verandaBays: span => Math.max(2, Math.round((span - 0.4) / 2.75)),
    // Minimum clear ground-floor veranda split height (>= 3.48 m -> >= 3.11 m net headroom above 0.265 m slab).
    verandaSplitMin: Math.max(3.48, 0.265 + height * 4.66),
    // Tall, wide side-return passages linking verandas to side alleys (>= 3.25 m -> ~3.0 m clear headroom).
    passageHeight: Math.max(3.25, 0.265 + height * 4.35),
    // Generous Restitution FM curved stair treads (>= 0.40 m deep) and sweeping portico promenade.
    tread: Math.max(0.40, height * 0.58),
    landingRadius: 4.32,
    canopyRadius: 4.58,
    columnRadius: 4.10,
    porticoWallRadius: 1.90,
    porticoCeiling: Math.max(3.62, 0.62 + height * 4.35),
    stairAngle: 0.90,
  };
}
