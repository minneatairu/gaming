const radius = 1.5;
const CUPID_REMOVE_DURATION = 0.55;

export function createFundPickups(THREE, world, groundLevel, sceneRoot, camera, lots, positions, onCollect, onBatch, onNearby, validIds = null, { automaticCollection = true, highlightTutorialTarget = false, bronzeHead = null } = {}) {
  const geometry = bronzeHead ? null : new THREE.SphereGeometry(radius, 24, 16);
  const material = bronzeHead ? null : new THREE.MeshStandardMaterial({
    color: 0xffd352, emissive: 0xff9500, emissiveIntensity: 0.6, roughness: 0.25,
  });
  const anchor = new THREE.Vector3();
  let hoverRay;
  let offset = 0;
  let disposed = false, visible = true;
  const savedVisibility = new Map();
  const removing = [];
  const heldForCinematic = new Set();
  const sparkles = [];
  let sparkleGeo = null;
  let sparkleGoldMat = null;
  let sparklePinkMat = null;

  function inReach(sphere, position, footHeight) {
    const distance = Math.hypot(sphere.position.x - position.x, sphere.position.z - position.z);
    const height = Math.max(0, footHeight - sphere.position.y);
    const footprintRadius = bronzeHead ? Math.max(1.75, bronzeHead.width / 2) : 1.75;
    return Math.hypot(Math.max(0, distance - footprintRadius), height) <= radius;
  }

  function disposeSharedIfDone() {
    if (disposed) return;
    if (offset >= lots.length && !spheres.length && !removing.length && !sparkles.length && !heldForCinematic.size) {
      disposed = true;
      geometry?.dispose();
      material?.dispose();
      sparkleGeo?.dispose?.();
      sparkleGoldMat?.dispose?.();
      sparklePinkMat?.dispose?.();
      sparkleGeo = null;
      sparkleGoldMat = null;
      sparklePinkMat = null;
    }
  }

  const batch = (position, footHeight) => positions.slice(0, lots.length - offset).map(([x, z], index) => {
    const sphere = bronzeHead ? bronzeHead.clone() : new THREE.Mesh(geometry, material);
    // Keep the sculpture upright; vary only its facing in quarter turns.
    if (bronzeHead) sphere.rotation.set(0, ((offset + index) % 4) * Math.PI / 2, 0);
    sphere.position.set(x, groundLevel + (bronzeHead ? bronzeHead.height / 2 + 0.25 : 2), z);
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

  function advanceRemovals(dt) {
    if (!removing.length) return;
    const step = Math.min(Math.max(dt || 0.016, 0), 0.1);
    for (let i = removing.length - 1; i >= 0; i--) {
      const entry = removing[i];
      entry.elapsed += step;
      const t = Math.min(1, entry.elapsed / entry.duration);
      const eased = 1 - Math.pow(1 - t, 3);
      if (entry.sphere.position) {
        entry.sphere.position.y = entry.startY + eased * 1.85;
      }
      if (entry.sphere.scale?.setScalar) {
        entry.sphere.scale.setScalar(Math.max(0.001, 1 - eased));
      }
      if (entry.material) {
        entry.material.opacity = Math.max(0, 1 - t);
        if (typeof entry.material.emissiveIntensity === 'number') {
          entry.material.emissiveIntensity = 0.6 * (1 - t);
        }
      }
      if (t >= 1) {
        world.remove(entry.sphere);
        entry.material?.dispose?.();
        removing.splice(i, 1);
      }
    }
    disposeSharedIfDone();
  }

  function advanceSparkles(dt) {
    if (!sparkles.length) return;
    const step = Math.min(Math.max(dt || 0.016, 0), 0.1);
    for (let i = sparkles.length - 1; i >= 0; i--) {
      const burst = sparkles[i];
      burst.elapsed += step;
      const t = Math.min(1, burst.elapsed / burst.duration);
      const eased = 1 - Math.pow(1 - t, 2);
      const scale = Math.max(0.001, Math.sin(t * Math.PI) * 1.15);
      for (const p of burst.particles) {
        p.mesh.position.set(
          burst.origin.x + p.vx * eased,
          burst.origin.y + p.vy * eased + eased * 0.45,
          burst.origin.z + p.vz * eased,
        );
        p.mesh.rotation.y += step * 7.5;
        p.mesh.rotation.z += step * 5.2;
        p.mesh.scale?.setScalar?.(scale);
      }
      if (t >= 1) {
        for (const p of burst.particles) world.remove(p.mesh);
        sparkles.splice(i, 1);
      }
    }
    disposeSharedIfDone();
  }

  function sparkleById(id, { reduced = false } = {}) {
    if (reduced || typeof THREE?.OctahedronGeometry !== 'function') return false;
    const pickup = spheres.find(item => item.lot.id === id);
    if (!pickup?.sphere?.position) return false;
    sparkleGeo ??= new THREE.OctahedronGeometry(0.24, 0);
    sparkleGoldMat ??= new THREE.MeshBasicMaterial({ color: 0xffd54a });
    sparklePinkMat ??= new THREE.MeshBasicMaterial({ color: 0xff5fa2 });
    const origin = {
      x: pickup.sphere.position.x,
      y: pickup.sphere.position.y + 0.35,
      z: pickup.sphere.position.z,
    };
    const count = 8;
    const particles = [];
    for (let i = 0; i < count; i++) {
      const angle = (i / count) * Math.PI * 2;
      const speed = 1.9 + (i % 2) * 0.65;
      const mesh = new THREE.Mesh(sparkleGeo, i % 2 === 0 ? sparkleGoldMat : sparklePinkMat);
      mesh.position.set(origin.x, origin.y, origin.z);
      world.add(mesh);
      particles.push({
        mesh,
        vx: Math.cos(angle) * speed,
        vy: 0.7 + (i % 3) * 0.45,
        vz: Math.sin(angle) * speed,
      });
    }
    sparkles.push({ origin, particles, elapsed: 0, duration: 0.52 });
    return true;
  }

  function updatePickups(position, footHeight, announcing, reduced, pointer, dt = 0.016) {
    if (!visible) return;
    advanceRemovals(dt);
    advanceSparkles(dt);
    if (!spheres.length && offset < lots.length) {
      // Show the entire new batch immediately. A head that spawns within reach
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
      const hit = hoverRay.intersectObjects(spheres.map(({ sphere }) => sphere), true)[0]?.object;
      for (let node = hit; node && !hoveredSphere; node = node.parent) {
        if (spheres.some(({ sphere }) => sphere === node)) hoveredSphere = node;
      }
    }
    for (const pickup of spheres) {
      const { sphere, label, lot } = pickup;
      const dx = sphere.position.x - position.x;
      const dz = sphere.position.z - position.z;
      const distance = Math.hypot(dx, dz);
      // Use the animated soles when jumping or riding above a pickup.
      const reachable = inReach(sphere, position, footHeight);
      if (!reachable) pickup.waitingForExit = false;
      if (!reachable || pickup.waitingForExit || !automaticCollection) {
        if (lot.id === target) {
          if (!nearby && distance <= 11.5) {
            nearby = true;
            onNearby?.(lot);
          } else if (distance > 13.5) nearby = false;
        }
        const announced = highlightTutorialTarget && announcing === lot.id;
        const near = distance <= 11.5 || announced || sphere === hoveredSphere;
        if (!near && !label.classList.contains('near')) continue;
        if (near) {
          sphere.getWorldPosition(anchor);
          anchor.y += (bronzeHead ? bronzeHead.height / 2 : radius) + 0.75;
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
    if (onCollect(lot, sphere) === false) {
      pickup.waitingForExit = true;
      return false;
    }
    label.remove();
    world.remove(sphere);
    const index = spheres.indexOf(pickup);
    if (index !== -1) spheres.splice(index, 1);
    if (!spheres.length) offset += positions.length;
    disposeSharedIfDone();
    return true;
  }

  // Remove a targeted Bronze immediately from player interaction when CUPIDs take possession,
  // playing a brief neutral fade-and-shrink removal animation without respawning it in the round.
  function removeByCupid(id, { reduced = false, holdForCinematic = false } = {}) {
    const index = spheres.findIndex(item => item.lot.id === id);
    if (index === -1) return null;
    const pickup = spheres[index];
    const { sphere, label, lot } = pickup;
    const position = { x: sphere.position.x, y: sphere.position.y, z: sphere.position.z };
    spheres.splice(index, 1);
    valid.delete(id);
    label.remove();
    if (!spheres.length) offset += positions.length;

    if (holdForCinematic) {
      heldForCinematic.add(sphere);
      return { lot, position, sphere, release: () => {
        if (!heldForCinematic.delete(sphere)) return;
        world.remove(sphere);
        disposeSharedIfDone();
      } };
    }
    if (reduced || (!bronzeHead && typeof material?.clone !== 'function')) {
      world.remove(sphere);
      disposeSharedIfDone();
    } else if (bronzeHead) {
      removing.push({ id, sphere, startY: sphere.position.y, elapsed: 0, duration: CUPID_REMOVE_DURATION });
    } else {
      const fadeMaterial = material.clone();
      fadeMaterial.transparent = true;
      fadeMaterial.opacity = 1;
      fadeMaterial.depthWrite = false;
      sphere.material = fadeMaterial;
      removing.push({
        id,
        sphere,
        material: fadeMaterial,
        startY: sphere.position.y,
        elapsed: 0,
        duration: CUPID_REMOVE_DURATION,
      });
    }
    return { lot, position };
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
        nameLabel: pickup.label,
        x: sphere.position.x,
        y: sphere.position.y + radius + 0.55,
        z: sphere.position.z,
        worldX: sphere.position.x,
        worldY: sphere.position.y,
        worldZ: sphere.position.z,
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
  updatePickups.sparkleById = sparkleById;
  updatePickups.removeByCupid = removeByCupid;
  updatePickups.hasLot = id => spheres.some(item => item.lot.id === id);
  updatePickups.getRemovingCount = () => removing.length;
  updatePickups.getProximityTargets = () => spheres.map(({ sphere, lot }) => ({
    id: lot.id, x: sphere.position.x,
    y: sphere.position.y - (bronzeHead ? bronzeHead.height / 2 : 2),
    z: sphere.position.z,
    reach: (bronzeHead ? Math.max(1.75, bronzeHead.width / 2) : 1.75) + radius,
  }));
  updatePickups.getTargets = (announcing = '') => spheres.filter(({ lot }) => !validIds || valid.has(lot.id)).map(({ sphere, lot }) => ({
    x: sphere.position.x,
    y: sphere.position.y - (bronzeHead ? bronzeHead.height / 2 : 2),
    z: sphere.position.z,
    id: lot.id,
    announced: Boolean(announcing) && lot.id === announcing,
  }));
  updatePickups.setVisible = next => {
    if (visible === next) return;
    visible = next;
    for (const { sphere, label } of spheres) {
      if (!next) { savedVisibility.set(label, label.hidden); savedVisibility.set(sphere, sphere.visible); }
      label.hidden = next ? savedVisibility.get(label) : true;
      sphere.visible = next ? savedVisibility.get(sphere) : false;
    }
    for (const entry of removing) entry.sphere.visible = next;
    for (const burst of sparkles) for (const p of burst.particles) p.mesh.visible = next;
    if (next) savedVisibility.clear();
  };
  updatePickups.clear = () => {
    for (const { sphere, label } of spheres) {
      world.remove(sphere);
      label.remove();
    }
    spheres = [];
    for (const sphere of heldForCinematic) world.remove(sphere);
    heldForCinematic.clear();
    for (const entry of removing) {
      world.remove(entry.sphere);
      entry.material?.dispose?.();
    }
    removing.length = 0;
    for (const burst of sparkles) {
      for (const p of burst.particles) world.remove(p.mesh);
    }
    sparkles.length = 0;
    offset = lots.length;
    disposeSharedIfDone();
  };
  updatePickups.wrongItemAhead = wrongItemAhead;
  return updatePickups;
}
