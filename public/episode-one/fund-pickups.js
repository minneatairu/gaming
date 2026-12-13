const positions = [[-14, 0], [-10, -10], [0, -14], [10, -10], [14, 0]];
const radius = 1.5;

export function createFundPickups(THREE, world, groundLevel, onCollect) {
  const geometry = new THREE.SphereGeometry(radius, 24, 16);
  const material = new THREE.MeshStandardMaterial({
    color: 0xffd352, emissive: 0xff9500, emissiveIntensity: 0.6, roughness: 0.25,
  });
  const spheres = positions.map(([x, z]) => {
    const sphere = new THREE.Mesh(geometry, material);
    sphere.position.set(x, groundLevel + 2, z);
    world.add(sphere);
    return sphere;
  });

  return function updatePickups(position, footHeight) {
    for (const sphere of spheres) {
      const dx = sphere.position.x - position.x;
      const dz = sphere.position.z - position.z;
      // The player's movement root stays grounded during jumps.
      const dy = Math.max(0, footHeight - sphere.position.y);
      if (Math.hypot(Math.max(0, Math.hypot(dx, dz) - 1.75), dy) > radius) continue;

      world.remove(sphere);
      spheres.splice(spheres.indexOf(sphere), 1);
      if (!spheres.length) {
        geometry.dispose();
        material.dispose();
      }
      onCollect(positions.length - spheres.length);
      break;
    }
  };
}
