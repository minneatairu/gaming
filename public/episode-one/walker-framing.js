// Use a slightly smaller framing scale so more of the legs remain visible.
export function walkerFramingScale({ feetY, feetZ, upY, upZ, height, verticalFov, depth }) {
  if (depth <= 0 || height <= 0) return 1;
  const focalLength = 1 / Math.tan(verticalFov / 2);
  const topMargin = 1.02;
  const denominator = height * (focalLength * upY + topMargin * upZ);
  const cropScale = denominator > 0
    ? (-topMargin * feetZ - focalLength * feetY) / denominator
    : 1;
  return Math.max(0.68, Number.isFinite(cropScale) ? cropScale * 0.68 : 0.68);
}

export function setWalkerCameraLimits(controls, active, previousLimits) {
  if (!active) {
    if (previousLimits) Object.assign(controls, previousLimits);
    return null;
  }
  if (previousLimits) return previousLimits;
  const saved = { minPolarAngle: controls.minPolarAngle };
  // Polar angles are measured from vertical: 80 degrees allows a shallow view.
  controls.minPolarAngle = Math.max(saved.minPolarAngle, Math.min(80 * Math.PI / 180, controls.maxPolarAngle));
  return saved;
}
