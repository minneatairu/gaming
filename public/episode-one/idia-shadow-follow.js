// Move the existing shadow coverage and smoothly steer the key light toward the
// dominant nearby streetlamp or oncoming vehicle headlight.
export function createIdiaShadowFollow(light) {
  const originalPosition = light.position.clone();
  const originalTarget = light.target.position.clone();
  const offset = originalPosition.clone().sub(originalTarget);
  const currentOffset = offset.clone();
  let following = false;
  return {
    update(center, lightOffset = null, dt = 0.016) {
      if (center) {
        if (lightOffset && Number.isFinite(lightOffset.dx) && Number.isFinite(lightOffset.dy) && Number.isFinite(lightOffset.dz)) {
          const blend = following ? 1 - Math.exp(-Math.max(0.001, Math.min(0.1, dt)) * 5.5) : 1;
          currentOffset.x += (lightOffset.dx - currentOffset.x) * blend;
          currentOffset.y += (lightOffset.dy - currentOffset.y) * blend;
          currentOffset.z += (lightOffset.dz - currentOffset.z) * blend;
        } else if (!following) {
          currentOffset.copy(offset);
        }
        light.position.copy(center).add(currentOffset);
        light.target.position.copy(center);
        following = true;
      } else if (following) {
        currentOffset.copy(offset);
        light.position.copy(originalPosition);
        light.target.position.copy(originalTarget);
        following = false;
      }
      light.target.updateMatrixWorld(true);
    }
  };
}
