// Move the existing shadow coverage and smoothly steer the key light toward the
// dominant nearby streetlamp or oncoming vehicle headlight.
// close is how far around her the shadow image reaches: the smaller it is, the sharper
// her shadow. Without her on screen the original, wider coverage returns.
export function createIdiaShadowFollow(light, { close = 0, lift = 0 } = {}) {
  const originalPosition = light.position.clone();
  const originalTarget = light.target.position.clone();
  const offset = originalPosition.clone().sub(originalTarget);
  const currentOffset = offset.clone();
  let following = false;
  const frustum = light.shadow?.camera, wide = frustum?.right;
  const reach = size => {
    if (!close || !frustum || frustum.right === size) return;
    frustum.left = frustum.bottom = -size;
    frustum.right = frustum.top = size;
    frustum.updateProjectionMatrix();
  };
  return {
    offset: currentOffset,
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
        light.position.y += lift;
        light.target.position.y += lift;
        reach(close);
        following = true;
      } else if (following) {
        currentOffset.copy(offset);
        light.position.copy(originalPosition);
        light.target.position.copy(originalTarget);
        following = false;
        reach(wide);
      }
      light.target.updateMatrixWorld(true);
    }
  };
}
