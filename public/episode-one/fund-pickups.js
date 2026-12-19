const radius = 1.5;

export function createFundPickups(THREE, world, groundLevel, sceneRoot, camera, lots, positions, onCollect, onBatch, onNearby) {
  const geometry = new THREE.SphereGeometry(radius, 24, 16);
  const material = new THREE.MeshStandardMaterial({
    color: 0xffd352, emissive: 0xff9500, emissiveIntensity: 0.6, roughness: 0.25,
  });
  const anchor = new THREE.Vector3();
  let hoverRay;
  let offset = 0;
  const batch = () => positions.slice(0, lots.length - offset).map(([x, z], index) => {
    const sphere = new THREE.Mesh(geometry, material);
    sphere.position.set(x, groundLevel + 2, z);
    world.add(sphere);
    const label = document.createElement('span');
    label.className = 'bronze-price';
    sceneRoot.append(label);
    return { sphere, label, lot: lots[offset + index] };
  });

  let target, nearby = false;
  let spheres = batch();
  onBatch?.(offset, spheres.length);
  return function updatePickups(position, footHeight, announcing, reduced, pointer) {
    if (!spheres.length && offset < lots.length) {
      // Wait until the player clears the last lot before placing its replacement.
      if (positions.some(([x, z]) => Math.hypot(x - position.x, z - position.z) <= radius + 1.75)) return;
      spheres = batch();
      onBatch?.(offset, spheres.length);
    }
    if (announcing && announcing !== target) {
      target = announcing;
      nearby = false;
    }
    let hoveredSphere;
    if (pointer && spheres.length) {
      hoverRay ??= new THREE.Raycaster();
      hoverRay.setFromCamera(pointer, camera);
      hoveredSphere = hoverRay.intersectObjects(spheres.map(({ sphere }) => sphere), false)[0]?.object;
    }
    for (const pickup of spheres) {
      const { sphere, label, lot } = pickup;
      const dx = sphere.position.x - position.x;
      const dz = sphere.position.z - position.z;
      // Use the animated soles when jumping or riding above a pickup.
      const dy = Math.max(0, footHeight - sphere.position.y);
      const distance = Math.hypot(dx, dz);
      if (Math.hypot(Math.max(0, distance - 1.75), dy) > radius) {
        if (lot.id === target) {
          if (!nearby && distance <= 9) {
            nearby = true;
            onNearby?.();
          } else if (distance > 11) nearby = false;
        }
        const announced = announcing === lot.id;
        const near = distance <= 9 || announced || sphere === hoveredSphere;
        if (!near && !label.classList.contains('near')) continue;
        if (near) {
          sphere.getWorldPosition(anchor);
          anchor.y += radius + 0.75;
          anchor.project(camera);
          label.hidden = Math.abs(anchor.z) >= 1 || Math.abs(anchor.x) > 1 || Math.abs(anchor.y) > 1;
          label.style.left = (anchor.x + 1) * 50 + '%';
          label.style.top = (1 - anchor.y) * 50 + '%';
          if (label.textContent !== lot.name) label.textContent = lot.name;
        }
        label.classList.toggle('announced', announced);
        label.classList.toggle('reduced', reduced);
        label.classList.toggle('near', near);
        continue;
      }

      label.remove();
      world.remove(sphere);
      spheres.splice(spheres.indexOf(pickup), 1);
      if (!spheres.length) offset += positions.length;
      if (offset >= lots.length) {
        geometry.dispose();
        material.dispose();
      }
      onCollect(lot);
      break;
    }
  };
}
