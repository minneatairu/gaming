// Move the existing shadow coverage, not the light direction or shadow-map size.
export function createIdiaShadowFollow(light) {
  const originalPosition = light.position.clone();
  const originalTarget = light.target.position.clone();
  const offset = originalPosition.clone().sub(originalTarget);
  let following = false;
  return {
    update(center) {
      if (center) {
        light.position.copy(center).add(offset);
        light.target.position.copy(center);
        following = true;
      } else if (following) {
        light.position.copy(originalPosition);
        light.target.position.copy(originalTarget);
        following = false;
      }
      light.target.updateMatrixWorld(true);
    }
  };
}
