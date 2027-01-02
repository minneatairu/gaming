// Lightweight camera-facing star-filter glints; shared texture, no bloom pass or extra scene render.
export function glintEnvelope(progress) {
  if (progress <= 0 || progress >= 1) return 0;
  return Math.sin(Math.PI * progress) ** 3;
}

export function createIdiaMetalGlints({
  THREE,
  root,
  meshes = [],
  slots = null,
  count = 8,
  renderOrder = 0,
  minSize = 14,
  sizeVariation = 6,
  depthTest = true,
  cameraOffset = 0.28,
  isPointVisible = null,
  selfOcclusion = false,
  burstIntervalMin = 3,
  burstIntervalMax = 8,
  burstMin = 2,
  burstMax = 4,
  wakeCount = 2,
  wakeStagger = 0.14,
  cooldownMin = 1,
  cooldownMax = 4,
  durationMin = 0.7,
  durationMax = 1.5,
  rotationBase = 0,
  rotationSpread = 0.4,
  spinRate = 0,
  sizePulse = 0,
  transparentCanvas = false,
  preserveRayWidth = false,
  texture = null,
  textures = null,
  random = Math.random,
}) {
  if (!THREE?.Sprite || !THREE?.SpriteMaterial || !THREE?.Group || !THREE?.Vector3) {
    return null;
  }
  const textureList = Array.isArray(textures) && textures.length ? textures.filter(Boolean) : null;
  const starTexture = texture || (textureList ? textureList[0] : getSharedStarGlintTexture(THREE));
  if (!starTexture) return null;

  const group = new THREE.Group();
  root.add(group);
  const position = new THREE.Vector3();
  const worldPos = new THREE.Vector3();
  const localPos = new THREE.Vector3();
  const camLocal = new THREE.Vector3();
  const cameraDelta = new THREE.Vector3();
  const selfOcclusionEnabled = Boolean(selfOcclusion);
  const selfOcclusionForwardZ = typeof selfOcclusion === 'object' && Number.isFinite(selfOcclusion.forwardZ)
    ? selfOcclusion.forwardZ
    : 1;

  const isEligibleMesh = mesh => Boolean(mesh?.geometry?.attributes?.position?.count);
  const eligible = (meshes || []).filter(isEligibleMesh);
  const museLabel = mesh => {
    let node = mesh;
    while (node) {
      if (/^(museone|musetwo|musethree)$/i.test(node.name || '')) return node.name.toLowerCase();
      node = node.parent;
    }
    return null;
  };
  const musePools = ['museone', 'musetwo', 'musethree'].map(name => eligible.filter(mesh => museLabel(mesh) === name));
  const accessoryMeshes = eligible.filter(mesh => !museLabel(mesh));

  const resolvedSlots = Array.isArray(slots) && slots.length ? slots : null;
  const resolvedCount = resolvedSlots ? resolvedSlots.length : count;

  // Precompute spatial vertex buckets per unique (mesh list + zone) once at creation time.
  const boundsCache = new WeakMap();
  const getPoolBounds = poolMeshes => {
    if (!poolMeshes.length) return null;
    const key = poolMeshes[0];
    let byLength = boundsCache.get(key);
    if (!byLength) {
      byLength = new Map();
      boundsCache.set(key, byLength);
    }
    const cacheKey = poolMeshes.length;
    if (byLength.has(cacheKey)) return byLength.get(cacheKey);

    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    let maxY = -Infinity;
    let hasCoords = false;
    for (let m = 0; m < poolMeshes.length; m++) {
      const posAttr = poolMeshes[m].geometry?.attributes?.position;
      if (!posAttr || typeof posAttr.getX !== 'function' || typeof posAttr.getY !== 'function') continue;
      const vCount = posAttr.count || 0;
      const step = vCount > 600 ? Math.max(1, Math.floor(vCount / 600)) : 1;
      for (let i = 0; i < vCount; i += step) {
        const x = posAttr.getX(i);
        const y = posAttr.getY(i);
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
        hasCoords = true;
      }
    }
    const bounds = hasCoords
      ? { minX, maxX, spanX: Math.max(1e-5, maxX - minX), minY, maxY, spanY: Math.max(1e-5, maxY - minY) }
      : null;
    byLength.set(cacheKey, bounds);
    return bounds;
  };

  const buildZoneEntries = (poolMeshes, zone) => {
    const valid = poolMeshes.filter(isEligibleMesh);
    if (!valid.length) return [];
    if (!zone || zone === 'any') {
      return valid.map(mesh => ({ mesh, vertices: null }));
    }
    const bounds = getPoolBounds(valid);
    if (!bounds) {
      return valid.map(mesh => ({ mesh, vertices: null }));
    }
    const entries = [];
    for (let m = 0; m < valid.length; m++) {
      const mesh = valid[m];
      const posAttr = mesh.geometry?.attributes?.position;
      if (!posAttr || typeof posAttr.getX !== 'function' || typeof posAttr.getY !== 'function') {
        entries.push({ mesh, vertices: null });
        continue;
      }
      const vCount = posAttr.count || 0;
      const matched = [];
      for (let i = 0; i < vCount; i++) {
        const nx = (posAttr.getX(i) - bounds.minX) / bounds.spanX;
        const ny = (posAttr.getY(i) - bounds.minY) / bounds.spanY;
        if (matchesSpatialZone(zone, nx, ny)) matched.push(i);
      }
      if (matched.length) {
        entries.push({ mesh, vertices: matched });
      }
    }
    if (entries.length) return entries;
    return valid.map(mesh => ({ mesh, vertices: null }));
  };

  const burstSpan = Math.max(0.1, burstIntervalMax - burstIntervalMin);
  const cooldownSpan = Math.max(0.1, cooldownMax - cooldownMin);
  const durationSpan = Math.max(0.05, durationMax - durationMin);
  const burstCountSpan = Math.max(1, burstMax - burstMin + 1);

  let clusterTimer = Math.max(0.35, burstIntervalMin * 0.65) + random() * (burstSpan * 0.6);
  let wasLit = false;
  let lastMultiply = 1;
  let motionEnergy = 0;
  let hasMotionSample = false;
  let lastRootX = 0;
  let lastRootZ = 0;
  let lastRootYaw = 0;
  let lastCamYaw = 0;

  const glints = Array.from({ length: resolvedCount }, (_, index) => {
    const slot = resolvedSlots ? resolvedSlots[index] : null;
    const slotDepth = slot && slot.depthTest !== undefined && slot.depthTest !== null ? slot.depthTest : depthTest;
    const useDepthTest = slotDepth === null ? true : Boolean(slotDepth);
    const baseRotation = rotationBase + (slot?.rotationOffset ?? 0) + (random() - 0.5) * rotationSpread;
    const blendingOptions = transparentCanvas && THREE.CustomBlending !== undefined
      ? {
          blending: THREE.CustomBlending,
          blendEquation: THREE.AddEquation,
          blendSrc: THREE.SrcAlphaFactor,
          blendDst: THREE.OneFactor,
          blendEquationAlpha: THREE.AddEquation,
          blendSrcAlpha: THREE.OneFactor,
          blendDstAlpha: THREE.OneFactor,
        }
      : { blending: THREE.AdditiveBlending };
    const slotTexture = textureList && Number.isInteger(slot?.lengthVariant)
      ? textureList[((slot.lengthVariant % textureList.length) + textureList.length) % textureList.length]
      : (textureList ? textureList[index % textureList.length] : starTexture);
    const material = new THREE.SpriteMaterial({
      map: slotTexture,
      transparent: true,
      ...blendingOptions,
      depthTest: useDepthTest,
      depthWrite: false,
      fog: false,
      opacity: 0,
      rotation: baseRotation,
    });
    const sprite = new THREE.Sprite(material);
    sprite.layers.enable(1);
    sprite.renderOrder = slot?.renderOrder ?? renderOrder;
    group.add(sprite);

    const poolMeshes = slot
      ? (slot.meshes && slot.meshes.length ? slot.meshes : eligible)
      : (musePools.some(pool => pool.length) ? (index < 3 ? musePools[index] : accessoryMeshes) : eligible);
    const zoneEntries = buildZoneEntries(poolMeshes, slot?.zone || 'any');

    return {
      sprite,
      age: -index * 0.45 - random(),
      duration: durationMin,
      mesh: null,
      vertex: 0,
      size: 0,
      baseRotation,
      spinDir: index % 2 === 0 ? 1 : -1,
      pool: zoneEntries,
      sizeScale: slot?.sizeScale ?? 1,
      durationScale: slot?.durationScale ?? 1,
      cooldownScale: slot?.cooldownScale ?? 1,
      cameraOffset: slot?.cameraOffset ?? cameraOffset,
      lengthVariant: Number.isInteger(slot?.lengthVariant) ? slot.lengthVariant : null,
      tier: slot?.tier || 'hero',
      activateAt: Number.isFinite(slot?.activateAt) ? slot.activateAt : 0,
      burstPriority: Boolean(slot?.burstPriority),
      zone: slot?.zone || 'any',
      kind: slot?.kind || 'jewelry',
      vis: 1,
    };
  });

  const hasAnyPool = glints.some(glint => glint.pool.length > 0);

  function pickBurstCandidates(effectiveMultiply = 1) {
    const idle = glints.filter(glint => !glint.mesh && glint.pool.length && glint.activateAt <= effectiveMultiply);
    if (!idle.length) return idle;
    const priority = idle.filter(glint => glint.burstPriority);
    const others = idle.filter(glint => !glint.burstPriority);
    return priority.length ? [...priority, ...others] : idle;
  }

  function reset() {
    clusterTimer = Math.max(0.35, burstIntervalMin * 0.65) + random() * (burstSpan * 0.6);
    wasLit = false;
    lastMultiply = 1;
    motionEnergy = 0;
    hasMotionSample = false;
    glints.forEach((glint, index) => {
      glint.age = -index * 0.45 - random();
      glint.mesh = null;
      glint.sprite.visible = false;
    });
  }

  return {
    reset,
    get count() { return glints.length; },
    get slots() {
      return glints.map(g => ({
        kind: g.kind,
        zone: g.zone,
        sizeScale: g.sizeScale,
        poolSize: g.pool.length,
      }));
    },
    dispose() {
      root.remove(group);
      glints.forEach(glint => glint.sprite.material.dispose());
      // Shared star texture stays cached for other characters; only dispose if explicitly owned.
      if (texture && texture !== starTexture) {
        texture.dispose?.();
      }
    },
    update(delta, opacity = 1, tint = null, camera = null, optics = null) {
      const lit = opacity > 0.02;
      group.visible = root.visible && hasAnyPool && lit;
      if (!lit) {
        if (wasLit) {
          for (const glint of glints) {
            glint.mesh = null;
            glint.sprite.visible = false;
            if (glint.age > 0) glint.age = -0.3 - random();
          }
          wasLit = false;
          lastMultiply = 1;
        }
        return;
      }
      if (!group.visible || delta <= 0) return;

      // Read contrast/darkness optics either from an explicit optics object or from a lightAt sample passed as tint.
      const optSrc = optics || tint;
      const darkness = Number.isFinite(optSrc?.darkness) ? Math.max(0, Math.min(1, optSrc.darkness)) : 0;
      const contrastBoost = Number.isFinite(optSrc?.contrastBoost) ? Math.max(1, Math.min(2, optSrc.contrastBoost)) : 1;
      const baseMultiply = Number.isFinite(optSrc?.multiply) ? Math.max(1, Math.min(2.5, optSrc.multiply)) : 1;

      // Track subtle movement & viewing-angle changes so turning or striding past lights catches new silver facets.
      const rx = root.position?.x ?? 0;
      const rz = root.position?.z ?? 0;
      const ry = root.rotation?.y ?? 0;
      const camPos = camera?.position || null;
      const camYaw = camPos ? Math.atan2(camPos.x - rx, camPos.z - rz) : 0;
      if (hasMotionSample) {
        const moveDist = Math.hypot(rx - lastRootX, rz - lastRootZ);
        let dYaw = ry - lastRootYaw;
        dYaw = Math.atan2(Math.sin(dYaw), Math.cos(dYaw));
        let dCam = camYaw - lastCamYaw;
        dCam = Math.atan2(Math.sin(dCam), Math.cos(dCam));
        const angularImpulse = (Math.abs(dYaw) + Math.abs(dCam) * 0.7 + moveDist * 0.08) / Math.max(delta, 0.008);
        const targetEnergy = Math.min(1, angularImpulse * 0.28);
        const blend = 1 - Math.exp(-delta * (targetEnergy > motionEnergy ? 8 : 3.2));
        motionEnergy += (targetEnergy - motionEnergy) * blend;
      } else {
        hasMotionSample = true;
      }
      lastRootX = rx;
      lastRootZ = rz;
      lastRootYaw = ry;
      lastCamYaw = camYaw;

      const effectiveMultiply = Math.min(2.5, baseMultiply + motionEnergy * (0.28 + 0.24 * darkness));

      if (!wasLit && opacity >= 0.2) {
        let woken = 0;
        const wakeTarget = Math.min(glints.length, Math.round(wakeCount * Math.min(2.1, effectiveMultiply)));
        const wakeOrder = pickBurstCandidates(effectiveMultiply);
        for (const glint of wakeOrder) {
          glint.age = -woken * wakeStagger;
          if (++woken >= wakeTarget) break;
        }
        wasLit = true;
      }

      // When darkness or headlight contrast suddenly surges (e.g., NEPA outage or oncoming headlights),
      // cascade newly unlocked secondary facets awake in staggered waves so flares multiply convincingly.
      if (effectiveMultiply > lastMultiply + 0.22) {
        const surgeCount = Math.max(1, Math.min(5, Math.ceil((effectiveMultiply - lastMultiply) * 4)));
        const unlocked = pickBurstCandidates(effectiveMultiply).filter(g => g.tier === 'multiply' || g.burstPriority);
        for (let i = 0; i < Math.min(surgeCount, unlocked.length); i++) {
          unlocked[i].age = -(0.04 + i * 0.075 + random() * 0.05);
        }
      }
      lastMultiply += (effectiveMultiply - lastMultiply) * Math.min(1, delta * 3.5);

      root.updateMatrixWorld(true);
      const cadenceAccel = 0.88 + 0.44 * effectiveMultiply + motionEnergy * 0.25;
      clusterTimer -= delta * cadenceAccel;
      if (clusterTimer <= 0) {
        clusterTimer = burstIntervalMin + random() * burstSpan;
        const rawBurst = burstMin + Math.floor(random() * burstCountSpan);
        const burstCount = Math.min(glints.length, Math.max(rawBurst, Math.round(rawBurst * Math.min(2.15, effectiveMultiply))));
        const available = pickBurstCandidates(effectiveMultiply);
        for (const glint of available.slice(0, burstCount)) {
          glint.age = -random() * 0.22;
        }
      }
      const clampedOpacity = Math.min(1.5, opacity);
      const sizeScale = 0.65 + 0.35 * Math.min(1.15, clampedOpacity);
      const tr = tint ? tint.r : 1;
      const tg = tint ? tint.g : 1;
      const tb = tint ? tint.b : 1;
      const cooldownFactor = 1 / (0.85 + 0.42 * (effectiveMultiply - 1) + motionEnergy * 0.30);
      const durationBoost = 1 + darkness * 0.22;
      if (camPos && selfOcclusionEnabled) {
        camLocal.x = camPos.x;
        camLocal.y = camPos.y;
        camLocal.z = camPos.z;
        root.worldToLocal(camLocal);
      }

      for (const glint of glints) {
        if (!glint.mesh && glint.activateAt > effectiveMultiply) {
          glint.sprite.visible = false;
          continue;
        }
        glint.age += delta;
        if (glint.age < 0 || !glint.pool.length) continue;
        let justSpawned = false;
        if (!glint.mesh) {
          justSpawned = true;
          const entry = glint.pool[Math.floor(random() * glint.pool.length)];
          glint.mesh = entry.mesh;
          if (entry.vertices && entry.vertices.length) {
            glint.vertex = entry.vertices[Math.floor(random() * entry.vertices.length)];
          } else {
            glint.vertex = Math.floor(random() * glint.mesh.geometry.attributes.position.count);
          }
          glint.duration = (durationMin + random() * durationSpan) * glint.durationScale * durationBoost;
          glint.size = preserveRayWidth
            ? minSize
            : (minSize + random() * sizeVariation) * glint.sizeScale;
          glint.baseRotation = rotationBase + (random() - 0.5) * rotationSpread;
          if (textureList && textureList.length > 1) {
            let texIndex;
            if (glint.lengthVariant !== null) {
              texIndex = ((glint.lengthVariant % textureList.length) + textureList.length) % textureList.length;
            } else if (glint.tier === 'multiply') {
              // Secondary multiplied facets blend petite, medium, and crisp asymmetric spikes
              // (preserving identical needle width) so multiplied flares feel diamond-sharp, never muddy.
              const satPool = contrastBoost > 1.35 && textureList.length >= 6
                ? [0, 1, 2, 4, 5]
                : textureList.length <= 4
                  ? [0, 1, 2, 3]
                  : [0, 1, 2];
              texIndex = satPool[Math.floor(random() * satPool.length)] % textureList.length;
            } else if (contrastBoost > 1.35 && textureList.length >= 6) {
              // Hero spikes stretch longer and more dramatically in high-contrast dark/NEPA lighting.
              const heroPool = [2, 3, 4, 5];
              texIndex = heroPool[Math.floor(random() * heroPool.length)] % textureList.length;
            } else if (contrastBoost > 1.35 && textureList.length === 4) {
              const petiteHeroPool = [1, 2, 3];
              texIndex = petiteHeroPool[Math.floor(random() * petiteHeroPool.length)];
            } else {
              texIndex = Math.floor(random() * textureList.length);
            }
            const nextMap = textureList[texIndex];
            if (glint.sprite.material.map !== nextMap) {
              glint.sprite.material.map = nextMap;
              glint.sprite.material.needsUpdate = true;
            }
          }
        }
        if (glint.age >= glint.duration) {
          glint.age = -(cooldownMin + random() * cooldownSpan) * glint.cooldownScale * cooldownFactor;
          glint.mesh = null;
          glint.sprite.visible = false;
          continue;
        }
        // SkinnedMesh.getVertexPosition follows the animated bones.
        glint.mesh.getVertexPosition(glint.vertex, position);
        glint.mesh.localToWorld(position);
        worldPos.copy(position);

        let targetVis = 1;
        if (camPos) {
          if (isPointVisible && !isPointVisible(camPos, worldPos)) {
            targetVis = 0;
          }
          if (targetVis > 0 && selfOcclusionEnabled) {
            localPos.copy(worldPos);
            root.worldToLocal(localPos);
            targetVis *= computeCharacterSelfVisibility(glint.kind, localPos, camLocal, selfOcclusionForwardZ);
          }
        }
        if (justSpawned) {
          glint.vis = targetVis;
        } else {
          const visRate = targetVis < glint.vis ? 28 : 16;
          glint.vis += (targetVis - glint.vis) * (1 - Math.exp(-delta * visRate));
          if (Math.abs(targetVis - glint.vis) < 0.005) glint.vis = targetVis;
        }
        if (glint.vis <= 0.01) {
          glint.sprite.visible = false;
          continue;
        }

        if (camPos && glint.cameraOffset > 0) {
          cameraDelta.x = camPos.x - position.x;
          cameraDelta.y = camPos.y - position.y;
          cameraDelta.z = camPos.z - position.z;
          const distSq = cameraDelta.x * cameraDelta.x + cameraDelta.y * cameraDelta.y + cameraDelta.z * cameraDelta.z;
          if (distSq > 1e-6) {
            const invDist = glint.cameraOffset / Math.sqrt(distSq);
            position.x += cameraDelta.x * invDist;
            position.y += cameraDelta.y * invDist;
            position.z += cameraDelta.z * invDist;
          }
        }
        root.worldToLocal(position);
        glint.sprite.position.copy(position);
        const progress = glint.age / glint.duration;
        const baseEnv = glintEnvelope(progress);
        // High-contrast darkness holds the bright diffraction peak slightly crisper.
        const intensity = contrastBoost > 1.25 && baseEnv > 0 ? Math.pow(baseEnv, 0.82) : baseEnv;
        const tierGain = glint.tier === 'multiply' ? (0.76 + 0.24 * darkness) : 1;
        glint.sprite.material.opacity = Math.min(1, intensity * clampedOpacity * tierGain * glint.vis);
        glint.sprite.material.color?.setRGB(tr, tg, tb);
        if (spinRate !== 0) {
          glint.sprite.material.rotation = glint.baseRotation + glint.spinDir * spinRate * (progress - 0.5);
        }
        const pulse = !preserveRayWidth && sizePulse > 0 ? (1 + sizePulse * intensity) : 1;
        // Sprites are children of the character root.
        glint.sprite.scale.setScalar(preserveRayWidth ? glint.size : glint.size * sizeScale * pulse);
        glint.sprite.visible = true;
      }
    },
  };
}

function smoothstep01(value, edge0, edge1) {
  if (value <= edge0) return 0;
  if (value >= edge1) return 1;
  const t = (value - edge0) / (edge1 - edge0);
  return t * t * (3 - 2 * t);
}

// Evaluates whether a jewelry point on a character is blocked by the character's own
// torso (back hiding front necklace) or skull (far-side earring behind the head).
export function computeCharacterSelfVisibility(kind, localPos, camLocal, forwardZ = 1) {
  if (!localPos || !camLocal) return 1;
  const dx = camLocal.x - localPos.x;
  const dz = camLocal.z - localPos.z;
  const horizLen = Math.hypot(dx, dz);
  if (horizLen < 1e-5) return 1;

  if (kind === 'necklace') {
    const facing = (dz * forwardZ) / horizLen;
    return smoothstep01(facing, -0.08, 0.14);
  }

  if (kind === 'earrings') {
    const earRadius = Math.hypot(localPos.x, localPos.z);
    if (earRadius < 1e-4) return 1;
    const lenSq = dx * dx + dz * dz;
    const t = -(localPos.x * dx + localPos.z * dz) / lenSq;
    if (t <= 1e-4 || t >= 0.9999) return 1;
    const closestX = localPos.x + dx * t;
    const closestZ = localPos.z + dz * t;
    const distToAxis = Math.hypot(closestX, closestZ);
    return smoothstep01(distToAxis / earRadius, 0.48, 0.78);
  }

  return 1;
}

const sharedStarTextures = new WeakMap();
const sharedStarLengthTextureBanks = new WeakMap();
const sharedPetiteStarTextureBanks = new WeakMap();

function buildStarGlintTexture(THREE, { primaryX = 254, primaryY = 254, diagonal = 95 } = {}) {
  if (!THREE?.CanvasTexture || typeof document === 'undefined') return null;

  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 512;
  const context = canvas.getContext('2d');
  if (!context) return null;

  const glow = context.createRadialGradient(256, 256, 0, 256, 256, 10);
  glow.addColorStop(0, 'rgba(255,255,255,1)');
  glow.addColorStop(0.25, 'rgba(245,250,255,.85)');
  glow.addColorStop(1, 'rgba(230,245,255,0)');
  context.fillStyle = glow;
  context.fillRect(0, 0, 512, 512);
  context.translate(256, 256);
  context.rotate(-0.28);
  const drawRay = (length, thickness, peakAlpha) => {
    const ray = context.createLinearGradient(-length, 0, length, 0);
    ray.addColorStop(0, 'rgba(255,255,255,0)');
    ray.addColorStop(0.15, `rgba(235,247,255,${peakAlpha * 0.5})`);
    ray.addColorStop(0.35, `rgba(245,252,255,${peakAlpha * 0.9})`);
    ray.addColorStop(0.5, `rgba(255,255,255,${peakAlpha})`);
    ray.addColorStop(0.65, `rgba(245,252,255,${peakAlpha * 0.9})`);
    ray.addColorStop(0.85, `rgba(235,247,255,${peakAlpha * 0.5})`);
    ray.addColorStop(1, 'rgba(255,255,255,0)');
    context.fillStyle = ray;
    context.beginPath();
    context.moveTo(-length, 0);
    context.lineTo(0, -thickness);
    context.lineTo(length, 0);
    context.lineTo(0, thickness);
    context.closePath();
    context.fill();
  };
  const primaryLengths = [primaryX, primaryY];
  for (let axis = 0; axis < 2; axis++) {
    drawRay(primaryLengths[axis], 1.5, 0.22);
    drawRay(primaryLengths[axis], 0.7, 1);
    context.rotate(Math.PI / 2);
  }
  context.rotate(Math.PI / 4);
  for (let axis = 0; axis < 2; axis++) {
    drawRay(diagonal, 0.55, 0.45);
    context.rotate(Math.PI / 2);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

export function getSharedStarGlintTexture(THREE) {
  if (!THREE?.CanvasTexture) return null;
  const cached = sharedStarTextures.get(THREE);
  if (cached) return cached;
  const texture = buildStarGlintTexture(THREE);
  if (!texture) return null;
  sharedStarTextures.set(THREE, texture);
  return texture;
}

// Constant-width star textures whose rays span petite to full-hero and asymmetric lengths
// while keeping the exact same razor-thin ray width (1.5 / 0.7 / 0.55 px on the 512 canvas).
export function getSharedStarGlintLengthTextures(THREE) {
  if (!THREE?.CanvasTexture) return null;
  const cached = sharedStarLengthTextureBanks.get(THREE);
  if (cached) return cached;
  const hero = getSharedStarGlintTexture(THREE);
  if (!hero) return null;
  const specs = [
    { primaryX: 96, primaryY: 96, diagonal: 38 },
    { primaryX: 146, primaryY: 146, diagonal: 56 },
    { primaryX: 198, primaryY: 198, diagonal: 76 },
    null, // Reuse the full 254x254 hero star texture.
    { primaryX: 254, primaryY: 148, diagonal: 64 },
    { primaryX: 152, primaryY: 254, diagonal: 64 },
  ];
  const bank = specs.map(spec => (spec ? buildStarGlintTexture(THREE, spec) : hero)).filter(Boolean);
  if (!bank.length) return null;
  sharedStarLengthTextureBanks.set(THREE, bank);
  return bank;
}

// Shorter constant-width star textures for smaller characters (such as CUPID earrings),
// preserving identical razor-thin ray thickness while capping ray length well below Venus's.
export function getSharedPetiteStarGlintTextures(THREE) {
  if (!THREE?.CanvasTexture) return null;
  const cached = sharedPetiteStarTextureBanks.get(THREE);
  if (cached) return cached;
  const lengthBank = getSharedStarGlintLengthTextures(THREE);
  const compact = lengthBank?.[0] || null;
  const specs = [
    { primaryX: 58, primaryY: 58, diagonal: 24 },
    null, // Reuse the 96x96 compact star from the shared length bank.
    { primaryX: 112, primaryY: 72, diagonal: 30 },
    { primaryX: 72, primaryY: 112, diagonal: 30 },
  ];
  const bank = specs.map(spec => (spec ? buildStarGlintTexture(THREE, spec) : compact)).filter(Boolean);
  if (!bank.length) return null;
  sharedPetiteStarTextureBanks.set(THREE, bank);
  return bank;
}

function matchesSpatialZone(zone, nx, ny) {
  switch (zone) {
    case 'left': return nx <= 0.44;
    case 'right': return nx >= 0.56;
    case 'center': return nx >= 0.28 && nx <= 0.72;
    case 'upper': return ny >= 0.55;
    case 'lower': return ny <= 0.45;
    case 'outer': return nx <= 0.28 || nx >= 0.72;
    case 'left-outer': return nx <= 0.26;
    case 'right-outer': return nx >= 0.74;
    case 'left-lower': return nx <= 0.45 && ny <= 0.48;
    case 'right-lower': return nx >= 0.55 && ny <= 0.48;
    case 'left-upper': return nx <= 0.45 && ny >= 0.52;
    case 'right-upper': return nx >= 0.55 && ny >= 0.52;
    case 'pendant-drop': return nx >= 0.25 && nx <= 0.75 && ny <= 0.52;
    case 'collar-upper': return ny >= 0.52;
    default: return true;
  }
}

const EARRING_NAME_PATTERN = /^ears?(?:rings?)?(?:[._ -]*(?:left|right|l|r))?(?:[._ -]*\d+)*$/i;
const NECKLACE_NAME_PATTERN = /^(?:neck(?:laces?)?(?:[._ -]*\d+)*|model[._ -]*002(?:[._ -]*\d+)*)$/i;

function classifyJewelryNode(mesh, stopAt = null) {
  for (let part = mesh; part && part !== stopAt; part = part.parent) {
    if (part.isBone) break;
    const nodeName = part.name || '';
    const geoName = part.geometry?.name || '';
    if (EARRING_NAME_PATTERN.test(nodeName) || EARRING_NAME_PATTERN.test(geoName)) return 'earrings';
    if (NECKLACE_NAME_PATTERN.test(nodeName) || NECKLACE_NAME_PATTERN.test(geoName)) return 'necklace';
  }
  return null;
}

// GLTFLoader can split an accessory into numbered primitives under a named group.
export function jewelryMeshes(character) {
  if (character.variant !== 'B') return [];
  const meshes = [];
  character.visual.traverseVisible(mesh => {
    if (!mesh.isMesh) return;
    if (classifyJewelryNode(mesh, character.visual)) {
      meshes.push(mesh);
    }
  });
  return meshes;
}

export function partitionJewelryMeshes(source) {
  const earrings = [];
  const necklace = [];
  const seen = new Set();
  const pushUnique = (target, mesh) => {
    if (!mesh || !mesh.isMesh || seen.has(mesh)) return;
    seen.add(mesh);
    target.push(mesh);
  };

  if (typeof source?.builtInMeshes?.get === 'function') {
    for (const mesh of (source.builtInMeshes.get('earrings') || [])) pushUnique(earrings, mesh);
    for (const mesh of (source.builtInMeshes.get('necklace') || [])) pushUnique(necklace, mesh);
  } else if (Array.isArray(source)) {
    for (const mesh of source) {
      if (!mesh || !mesh.isMesh) continue;
      const kind = classifyJewelryNode(mesh, null);
      if (kind === 'earrings') pushUnique(earrings, mesh);
      else if (kind === 'necklace') pushUnique(necklace, mesh);
    }
  } else if (source?.variant === 'B' && source.visual?.traverseVisible) {
    source.visual.traverseVisible(mesh => {
      if (!mesh.isMesh) return;
      const kind = classifyJewelryNode(mesh, source.visual);
      if (kind === 'earrings') pushUnique(earrings, mesh);
      else if (kind === 'necklace') pushUnique(necklace, mesh);
    });
  }

  return {
    earrings,
    necklace,
    all: [...earrings, ...necklace],
  };
}

// Distinct, curated star-flare signatures for Venus and each Society member so
// rarely seen motorcycle arrivals feel theatrical and never look monotonous.
export function getSocietyMemberGlintProfile(memberId) {
  switch (memberId) {
    case 'society-venus':
      return {
        id: 'society-venus',
        label: 'VENU$ Balanced Halo',
        minSizeRatio: 0.92,
        sizeVariationRatio: 0.52,
        burstIntervalMin: 2.6,
        burstIntervalMax: 6.2,
        burstMin: 2,
        burstMax: 4,
        wakeCount: 3,
        wakeStagger: 0.13,
        cooldownMin: 0.95,
        cooldownMax: 3.2,
        durationMin: 0.72,
        durationMax: 1.48,
        rotationBase: 0,
        rotationSpread: 0.42,
        spinRate: 0.18,
        sizePulse: 0.16,
        slots: [
          { kind: 'earrings', zone: 'left-outer', sizeScale: 1.08, durationScale: 1.05, depthTest: true, cameraOffset: 0.34, burstPriority: true },
          { kind: 'earrings', zone: 'right-outer', sizeScale: 1.02, durationScale: 0.98, depthTest: true, cameraOffset: 0.34 },
          { kind: 'earrings', zone: 'any', sizeScale: 0.82, durationScale: 0.9, depthTest: true, cameraOffset: 0.34 },
          { kind: 'necklace', zone: 'pendant-drop', sizeScale: 1.18, durationScale: 1.15, depthTest: true, cameraOffset: 0.38, burstPriority: true },
          { kind: 'necklace', zone: 'left', sizeScale: 0.86, durationScale: 0.95, depthTest: true, cameraOffset: 0.38 },
          { kind: 'necklace', zone: 'right', sizeScale: 0.88, durationScale: 0.95, depthTest: true, cameraOffset: 0.38 },
        ],
      };

    case 'society-spenda':
      // $PENDA — Extraction lead rider & briefing rider: rapid electric 6-point twin cascade.
      return {
        id: 'society-spenda',
        label: '$PENDA Twin-Cascade',
        minSizeRatio: 0.96,
        sizeVariationRatio: 0.56,
        burstIntervalMin: 1.8,
        burstIntervalMax: 3.8,
        burstMin: 3,
        burstMax: 5,
        wakeCount: 3,
        wakeStagger: 0.09,
        cooldownMin: 0.65,
        cooldownMax: 2.1,
        durationMin: 0.62,
        durationMax: 1.25,
        rotationBase: -0.18,
        rotationSpread: 0.46,
        spinRate: 0.34,
        sizePulse: 0.24,
        slots: [
          { kind: 'earrings', zone: 'left-outer', sizeScale: 1.26, durationScale: 1.1, rotationOffset: -0.14, depthTest: true, cameraOffset: 0.34, burstPriority: true },
          { kind: 'earrings', zone: 'right-lower', sizeScale: 0.94, durationScale: 0.92, rotationOffset: 0.18, depthTest: true, cameraOffset: 0.34 },
          { kind: 'earrings', zone: 'left-upper', sizeScale: 0.74, durationScale: 0.85, depthTest: true, cameraOffset: 0.34 },
          { kind: 'necklace', zone: 'pendant-drop', sizeScale: 1.4, durationScale: 1.22, rotationOffset: 0.08, depthTest: true, cameraOffset: 0.38, burstPriority: true },
          { kind: 'necklace', zone: 'left', sizeScale: 0.86, durationScale: 0.9, depthTest: true, cameraOffset: 0.38 },
          { kind: 'necklace', zone: 'right', sizeScale: 0.92, durationScale: 0.95, depthTest: true, cameraOffset: 0.38 },
        ],
      };

    case 'society-cash':
      // CA$H — Extraction pillion passenger & briefing rider: regal 4-point asymmetric spotlight.
      return {
        id: 'society-cash',
        label: 'CA$H Asymmetric Spotlight',
        minSizeRatio: 1.04,
        sizeVariationRatio: 0.62,
        burstIntervalMin: 2.6,
        burstIntervalMax: 5.0,
        burstMin: 2,
        burstMax: 4,
        wakeCount: 2,
        wakeStagger: 0.22,
        cooldownMin: 0.85,
        cooldownMax: 2.6,
        durationMin: 0.92,
        durationMax: 1.78,
        rotationBase: 0.34,
        rotationSpread: 0.34,
        spinRate: -0.22,
        sizePulse: 0.3,
        slots: [
          { kind: 'earrings', zone: 'right-outer', sizeScale: 1.38, durationScale: 1.2, rotationOffset: 0.2, depthTest: true, cameraOffset: 0.34, burstPriority: true },
          { kind: 'earrings', zone: 'left-lower', sizeScale: 0.76, durationScale: 0.88, depthTest: true, cameraOffset: 0.34 },
          { kind: 'necklace', zone: 'pendant-drop', sizeScale: 1.54, durationScale: 1.36, rotationOffset: -0.24, depthTest: true, cameraOffset: 0.38, burstPriority: true },
          { kind: 'necklace', zone: 'right', sizeScale: 0.9, durationScale: 1.05, depthTest: true, cameraOffset: 0.38 },
        ],
      };

    case 'society-xcessive':
      // XCE$$IVE — Full 7-point dramatic bling halo across collar & both hoops.
      return {
        id: 'society-xcessive',
        label: 'XCE$$IVE Collar Halo',
        minSizeRatio: 0.9,
        sizeVariationRatio: 0.58,
        burstIntervalMin: 1.5,
        burstIntervalMax: 3.1,
        burstMin: 3,
        burstMax: 6,
        wakeCount: 4,
        wakeStagger: 0.07,
        cooldownMin: 0.5,
        cooldownMax: 1.85,
        durationMin: 0.58,
        durationMax: 1.28,
        rotationBase: 0.12,
        rotationSpread: 0.56,
        spinRate: 0.42,
        sizePulse: 0.28,
        slots: [
          { kind: 'earrings', zone: 'right-outer', sizeScale: 1.18, durationScale: 1.05, depthTest: true, cameraOffset: 0.34, burstPriority: true },
          { kind: 'earrings', zone: 'left-upper', sizeScale: 1.06, durationScale: 0.95, depthTest: true, cameraOffset: 0.34 },
          { kind: 'earrings', zone: 'right-lower', sizeScale: 0.8, durationScale: 0.85, depthTest: true, cameraOffset: 0.34 },
          { kind: 'necklace', zone: 'pendant-drop', sizeScale: 1.46, durationScale: 1.25, depthTest: true, cameraOffset: 0.38, burstPriority: true },
          { kind: 'necklace', zone: 'left', sizeScale: 0.84, durationScale: 0.92, depthTest: true, cameraOffset: 0.38 },
          { kind: 'necklace', zone: 'collar-upper', sizeScale: 0.78, durationScale: 0.88, depthTest: true, cameraOffset: 0.38 },
          { kind: 'necklace', zone: 'right', sizeScale: 0.96, durationScale: 0.98, depthTest: true, cameraOffset: 0.38 },
        ],
      };

    case 'society-envy':
      // ENV££ — Razor-sharp 3-point supernova contrast: huge centerpiece & diagonal ears.
      return {
        id: 'society-envy',
        label: 'ENV££ Razor Supernova',
        minSizeRatio: 1.14,
        sizeVariationRatio: 0.64,
        burstIntervalMin: 2.3,
        burstIntervalMax: 4.4,
        burstMin: 2,
        burstMax: 3,
        wakeCount: 3,
        wakeStagger: 0.16,
        cooldownMin: 0.8,
        cooldownMax: 2.3,
        durationMin: 0.88,
        durationMax: 1.65,
        rotationBase: 0.52,
        rotationSpread: 0.28,
        spinRate: -0.18,
        sizePulse: 0.36,
        slots: [
          { kind: 'earrings', zone: 'left-lower', sizeScale: 1.42, durationScale: 1.18, rotationOffset: -0.22, depthTest: true, cameraOffset: 0.34, burstPriority: true },
          { kind: 'earrings', zone: 'right-upper', sizeScale: 1.14, durationScale: 1.02, rotationOffset: 0.28, depthTest: true, cameraOffset: 0.34 },
          { kind: 'necklace', zone: 'pendant-drop', sizeScale: 1.64, durationScale: 1.38, rotationOffset: 0.1, depthTest: true, cameraOffset: 0.38, burstPriority: true },
        ],
      };

    case 'society-bliss':
      return {
        id: 'society-bliss',
        label: 'BLI$$ Asymmetric Ear Cascade',
        minSizeRatio: 0.98,
        sizeVariationRatio: 0.52,
        burstIntervalMin: 2.0,
        burstIntervalMax: 4.2,
        burstMin: 2,
        burstMax: 4,
        wakeCount: 3,
        wakeStagger: 0.12,
        cooldownMin: 0.72,
        cooldownMax: 2.2,
        durationMin: 0.7,
        durationMax: 1.42,
        rotationBase: -0.32,
        rotationSpread: 0.44,
        spinRate: 0.28,
        sizePulse: 0.24,
        slots: [
          { kind: 'earrings', zone: 'left-outer', sizeScale: 1.3, depthTest: true, cameraOffset: 0.34, burstPriority: true },
          { kind: 'earrings', zone: 'left-lower', sizeScale: 0.86, depthTest: true, cameraOffset: 0.34 },
          { kind: 'earrings', zone: 'right-upper', sizeScale: 1.02, depthTest: true, cameraOffset: 0.34 },
          { kind: 'necklace', zone: 'center', sizeScale: 1.32, depthTest: true, cameraOffset: 0.38, burstPriority: true },
          { kind: 'necklace', zone: 'left', sizeScale: 0.84, depthTest: true, cameraOffset: 0.38 },
        ],
      };

    case 'society-desire':
      return {
        id: 'society-desire',
        label: 'DE$IRE Collar Sweep',
        minSizeRatio: 0.94,
        sizeVariationRatio: 0.56,
        burstIntervalMin: 2.1,
        burstIntervalMax: 4.5,
        burstMin: 2,
        burstMax: 4,
        wakeCount: 3,
        wakeStagger: 0.14,
        cooldownMin: 0.75,
        cooldownMax: 2.4,
        durationMin: 0.76,
        durationMax: 1.5,
        rotationBase: 0.24,
        rotationSpread: 0.38,
        spinRate: -0.26,
        sizePulse: 0.26,
        slots: [
          { kind: 'earrings', zone: 'right-lower', sizeScale: 1.24, depthTest: true, cameraOffset: 0.34, burstPriority: true },
          { kind: 'earrings', zone: 'left-upper', sizeScale: 0.92, depthTest: true, cameraOffset: 0.34 },
          { kind: 'necklace', zone: 'left', sizeScale: 1.04, depthTest: true, cameraOffset: 0.38 },
          { kind: 'necklace', zone: 'pendant-drop', sizeScale: 1.44, depthTest: true, cameraOffset: 0.38, burstPriority: true },
          { kind: 'necklace', zone: 'right', sizeScale: 1.08, depthTest: true, cameraOffset: 0.38 },
        ],
      };

    default:
      return {
        id: memberId || 'society-default',
        label: 'Society Signature',
        minSizeRatio: 0.96,
        sizeVariationRatio: 0.54,
        burstIntervalMin: 2.2,
        burstIntervalMax: 4.6,
        burstMin: 2,
        burstMax: 4,
        wakeCount: 2,
        wakeStagger: 0.14,
        cooldownMin: 0.8,
        cooldownMax: 2.6,
        durationMin: 0.72,
        durationMax: 1.45,
        rotationBase: 0,
        rotationSpread: 0.4,
        spinRate: 0.2,
        sizePulse: 0.22,
        slots: [
          { kind: 'earrings', zone: 'left-outer', sizeScale: 1.18, depthTest: true, cameraOffset: 0.34, burstPriority: true },
          { kind: 'earrings', zone: 'right-lower', sizeScale: 0.94, depthTest: true, cameraOffset: 0.34 },
          { kind: 'necklace', zone: 'pendant-drop', sizeScale: 1.36, depthTest: true, cameraOffset: 0.38, burstPriority: true },
          { kind: 'necklace', zone: 'collar-upper', sizeScale: 0.86, depthTest: true, cameraOffset: 0.38 },
        ],
      };
  }
}

export function buildJewelryGlintSlots(jewelry, profile, { includeMultipliers = false } = {}) {
  const earrings = jewelry?.earrings || [];
  const necklace = jewelry?.necklace || [];
  const all = jewelry?.all || [...earrings, ...necklace];
  if (!all.length || !profile?.slots?.length) return [];

  const resolveMeshes = kind => {
    if (kind === 'earrings') return earrings.length ? earrings : all;
    if (kind === 'necklace') return necklace.length ? necklace : all;
    return all;
  };

  const baseSlots = profile.slots.map(slot => ({
    ...slot,
    tier: slot.tier || 'hero',
    activateAt: slot.activateAt ?? 0,
    meshes: resolveMeshes(slot.kind),
  }));

  if (!includeMultipliers) return baseSlots;

  // Secondary optical facet slots that stay dormant in flat bright light and cascade awake
  // progressively as ambient darkness, NEPA blackouts, headlight sweeps, or motion raise contrast.
  const multiplierSpecs = [
    { kind: 'earrings', zone: 'left-upper', sizeScale: 0.78, durationScale: 0.92, cooldownScale: 0.82, rotationOffset: 0.22, depthTest: true, cameraOffset: 0.34, activateAt: 1.18 },
    { kind: 'necklace', zone: 'pendant-drop', sizeScale: 0.86, durationScale: 0.98, cooldownScale: 0.80, rotationOffset: -0.26, depthTest: true, cameraOffset: 0.38, activateAt: 1.32 },
    { kind: 'earrings', zone: 'right-lower', sizeScale: 0.74, durationScale: 0.88, cooldownScale: 0.78, rotationOffset: -0.18, depthTest: true, cameraOffset: 0.34, activateAt: 1.46 },
    { kind: 'necklace', zone: 'collar-upper', sizeScale: 0.72, durationScale: 0.86, cooldownScale: 0.76, rotationOffset: 0.30, depthTest: true, cameraOffset: 0.38, activateAt: 1.62 },
    { kind: 'earrings', zone: 'left-lower', sizeScale: 0.82, durationScale: 0.94, cooldownScale: 0.74, rotationOffset: 0.14, depthTest: true, cameraOffset: 0.34, activateAt: 1.78 },
    { kind: 'necklace', zone: 'right', sizeScale: 0.78, durationScale: 0.90, cooldownScale: 0.72, rotationOffset: -0.22, depthTest: true, cameraOffset: 0.38, activateAt: 1.94 },
  ];
  const filteredMultipliers = multiplierSpecs
    .filter(spec => (spec.kind === 'earrings' ? earrings.length > 0 : necklace.length > 0))
    .map(spec => ({
      ...spec,
      tier: 'multiply',
      meshes: resolveMeshes(spec.kind),
    }));

  return [...baseSlots, ...filteredMultipliers];
}

export function shoeMeshes(character) {
  if (!character) return [];
  const seen = new Set();
  const meshes = [];
  const add = mesh => {
    if (!mesh || !mesh.isMesh || seen.has(mesh)) return;
    seen.add(mesh);
    meshes.push(mesh);
  };
  if (Array.isArray(character.shoes) && character.shoes.length) {
    for (const mesh of character.shoes) add(mesh);
    if (meshes.length) return meshes;
  }
  if (!character.visual?.traverseVisible) return meshes;
  const matches = name => /^shoes?(?:one|two|three|four|left|right|l|r)?(?:[._ -]*\d+)*$/i.test((name || '').replace(/[\s_.-]/g, ''));
  character.visual.traverseVisible(mesh => {
    if (!mesh.isMesh) return;
    for (let part = mesh; part && part !== character.visual; part = part.parent) {
      if (part.isBone) break;
      if (matches(part.name) || matches(part.geometry?.name)) {
        add(mesh);
        break;
      }
    }
  });
  return meshes;
}

export function cupidEarringMeshes(model, earMaterial = null) {
  if (!model?.traverse) return [];
  const seen = new Set();
  const meshes = [];
  const add = mesh => {
    if (!mesh || !mesh.isMesh || !mesh.geometry?.attributes?.position?.count || seen.has(mesh)) return;
    seen.add(mesh);
    meshes.push(mesh);
  };
  const earPattern = /^ear(?:[._-]?\d+)*$/i;
  const ringPattern = /\bear[\s_-]*rings?\b/i;
  const isGoldMaterial = mat => {
    if (!mat) return false;
    if (earMaterial && mat === earMaterial) return true;
    if (/gold/i.test(mat.name || '') || mat.userData?.isGolden) return true;
    const { r, g, b } = mat.color ?? {};
    return (mat.metalness ?? 0) >= 0.5 && r > g && g >= r * 0.4 && b < g * 0.65;
  };
  model.traverse(node => {
    if (!node?.isMesh) return;
    const mats = Array.isArray(node.material) ? node.material : [node.material];
    if (mats.some(isGoldMaterial) || node.userData?.isGoldTarget) {
      add(node);
      return;
    }
    for (let part = node; part && part !== model.parent; part = part.parent) {
      if (part.isBone) break;
      const partName = (part.name || '').trim();
      const geoName = (part.geometry?.name || '').trim();
      if (earPattern.test(partName) || earPattern.test(geoName) || ringPattern.test(partName) || ringPattern.test(geoName)) {
        add(node);
        break;
      }
    }
  });
  return meshes;
}

export function buildCupidEarringGlintSlots(meshes) {
  const valid = (meshes || []).filter(mesh => Boolean(mesh?.geometry?.attributes?.position?.count));
  if (!valid.length) return [];
  const leftPool = valid.length >= 2 ? [valid[0]] : valid;
  const rightPool = valid.length >= 2 ? [valid[1]] : valid;
  const leftZone = valid.length >= 2 ? 'any' : 'left';
  const rightZone = valid.length >= 2 ? 'any' : 'right';
  return [
    { kind: 'earrings', meshes: leftPool, zone: leftZone, depthTest: true, cameraOffset: 0.22, burstPriority: true, tier: 'hero', activateAt: 0 },
    { kind: 'earrings', meshes: rightPool, zone: rightZone, depthTest: true, cameraOffset: 0.22, burstPriority: true, tier: 'hero', activateAt: 0 },
    { kind: 'earrings', meshes: leftPool, zone: leftZone, depthTest: true, cameraOffset: 0.22, tier: 'multiply', activateAt: 1.24, cooldownScale: 0.85 },
    { kind: 'earrings', meshes: rightPool, zone: rightZone, depthTest: true, cameraOffset: 0.22, tier: 'multiply', activateAt: 1.58, cooldownScale: 0.82 },
  ];
}

function focusRamp(value, fullMax, zeroAt) {
  if (value <= fullMax) return 1;
  if (value >= zeroAt) return 0;
  const t = (zeroAt - value) / (zeroAt - fullMax);
  return t * t * (3 - 2 * t);
}

// Returns a 0..1 focus factor when the camera frames Venus's legs, ankles, or feet/shoes.
export function legFootFocusFactor({ camera, target, footPosition, characterHeight = 11 } = {}) {
  const camPos = camera?.position;
  if (!camPos || !target || !footPosition) return 0;
  const h = Number.isFinite(characterHeight) && characterHeight > 0 ? characterHeight : 11;

  const horizTargetDist = Math.hypot(target.x - footPosition.x, target.z - footPosition.z);
  const horizWeight = focusRamp(horizTargetDist, Math.max(3.6, h * 0.36), Math.max(5.5, h * 0.56));
  if (horizWeight <= 0) return 0;

  const relTargetY = (target.y - footPosition.y) / h;
  if (relTargetY < -0.15) return 0;
  const targetYWeight = focusRamp(relTargetY, 0.48, 0.56);
  if (targetYWeight <= 0) return 0;

  const relCamY = (camPos.y - footPosition.y) / h;
  const camYWeight = focusRamp(relCamY, 0.62, 0.84);
  if (camYWeight <= 0) return 0;

  const lowerY = footPosition.y + h * 0.18;
  const camDist = Math.hypot(camPos.x - footPosition.x, camPos.y - lowerY, camPos.z - footPosition.z);
  const distWeight = focusRamp(camDist, Math.max(15, h * 1.45), Math.max(21, h * 2.0));
  if (distWeight <= 0) return 0;

  return horizWeight * targetYWeight * camYWeight * distWeight;
}
