const radius = 1.5;

export function createFundPickups(THREE, world, groundLevel, sceneRoot, camera, lots, positions, onCollect, onBatch, onNearby, validIds = null) {
  const geometry = new THREE.SphereGeometry(radius, 24, 16);
  const material = new THREE.MeshStandardMaterial({
    color: 0xffd352, emissive: 0xff9500, emissiveIntensity: 0.6, roughness: 0.25,
  });
  const anchor = new THREE.Vector3();
  let hoverRay;
  let offset = 0;
  function inReach(sphere, position, footHeight) {
    const distance = Math.hypot(sphere.position.x - position.x, sphere.position.z - position.z);
    const height = Math.max(0, footHeight - sphere.position.y);
    return Math.hypot(Math.max(0, distance - 1.75), height) <= radius;
  }

  const batch = (position, footHeight) => positions.slice(0, lots.length - offset).map(([x, z], index) => {
    const sphere = new THREE.Mesh(geometry, material);
    sphere.position.set(x, groundLevel + 2, z);
    world.add(sphere);
    const label = document.createElement('span');
    label.className = 'bronze-price';
    sceneRoot.append(label);
    return { sphere, label, lot: lots[offset + index], waitingForExit: Boolean(position && inReach(sphere, position, footHeight)) };
  });

  let target, nearby = false;
  let spheres = batch();
  const valid = new Set(validIds ?? []);
  onBatch?.(offset, spheres.length);
  function wrongItemAhead(position, previous) {
    if (!position || !previous) return false;
    const vx = position.x - previous.x, vz = position.z - previous.z;
    if (Math.hypot(vx, vz) < 0.01) return false;
    return spheres.some(({ sphere, lot }) => {
      if (valid.has(lot.id)) return false;
      const dx = sphere.position.x - position.x, dz = sphere.position.z - position.z;
      const distance = Math.hypot(dx, dz);
      return distance < 23 && distance > 1.5 && vx * dx + vz * dz > 0;
    });
  }
  function updatePickups(position, footHeight, announcing, reduced, pointer) {
    if (!spheres.length && offset < lots.length) {
      // Show the entire new batch immediately. A ball that spawns within reach
      // becomes collectable after Venus steps away and approaches it again.
      spheres = batch(position, footHeight);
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
      const distance = Math.hypot(dx, dz);
      // Use the animated soles when jumping or riding above a pickup.
      const reachable = inReach(sphere, position, footHeight);
      if (!reachable) pickup.waitingForExit = false;
      if (!reachable || pickup.waitingForExit) {
        if (lot.id === target) {
          if (!nearby && distance <= 11.5) {
            nearby = true;
            onNearby?.(lot);
          } else if (distance > 13.5) nearby = false;
        }
        const announced = announcing === lot.id;
        const near = distance <= 11.5 || announced || sphere === hoveredSphere;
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

      if (!collectPickup(pickup)) break;
      break;
    }
  }
  function collectPickup(pickup) {
    if (!pickup) return false;
    const { sphere, label, lot } = pickup;
    if (onCollect(lot) === false) {
      pickup.waitingForExit = true;
      return false;
    }
    label.remove();
    world.remove(sphere);
    const index = spheres.indexOf(pickup);
    if (index !== -1) spheres.splice(index, 1);
    if (!spheres.length) offset += positions.length;
    if (offset >= lots.length) {
      geometry.dispose();
      material.dispose();
    }
    return true;
  }
  updatePickups.getNearbyCandidates = (position, announcing = '', maxRange = 11.5) => {
    if (!position || !spheres.length) return [];
    const results = [];
    for (const pickup of spheres) {
      if (pickup.waitingForExit) continue;
      const { sphere, lot } = pickup;
      const distance = Math.hypot(sphere.position.x - position.x, sphere.position.z - position.z);
      if (distance > maxRange) continue;
      results.push({
        id: lot.id,
        lot,
        x: sphere.position.x,
        y: sphere.position.y + radius + 0.55,
        z: sphere.position.z,
        distance,
        announced: Boolean(announcing) && lot.id === announcing,
      });
    }
    return results;
  };
  updatePickups.collectById = id => {
    const pickup = spheres.find(item => item.lot.id === id && !item.waitingForExit);
    return pickup ? collectPickup(pickup) : false;
  };
  updatePickups.getTargets = (announcing = '') => spheres.filter(({ lot }) => !validIds || valid.has(lot.id)).map(({ sphere, lot }) => ({
    x: sphere.position.x,
    z: sphere.position.z,
    id: lot.id,
    announced: Boolean(announcing) && lot.id === announcing,
  }));
  updatePickups.clear = () => {
    for (const { sphere, label } of spheres) {
      world.remove(sphere);
      label.remove();
    }
    spheres = [];
    if (offset < lots.length) {
      geometry.dispose();
      material.dispose();
    }
    offset = lots.length;
  };
  updatePickups.wrongItemAhead = wrongItemAhead;
  return updatePickups;
}
