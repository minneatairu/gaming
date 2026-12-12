export function laughWaveSettings(width, height, audioDuration = 3.2, random = Math.random) {
  const diagonal = Math.hypot(width, height);
  const fontSize = Math.max(96, Math.min(width * .22, 384));
  const angles = [-60, -35, 25, 45, 65, 145, 180, 215];
  return {
    angle: angles[Math.min(angles.length - 1, Math.floor(random() * angles.length))],
    laneWidth: diagonal * 2,
    // Each of the two identical copies must span the entire rotated viewport.
    phraseCount: Math.max(4, Math.ceil(diagonal * 2 / (fontSize * .35 * 8))),
    duration: Math.max(8, audioDuration + 2.5),
    top: 35 + random() * 30,
  };
}
