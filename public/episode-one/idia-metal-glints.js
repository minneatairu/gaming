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
  depthTest = null,
  cameraOffset = 0,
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
  const cameraDelta = new THREE.Vector3();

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

  const glints = Array.from({ length: resolvedCount }, (_, index) => {
    const slot = resolvedSlots ? resolvedSlots[index] : null;
    const slotDepth = slot && slot.depthTest !== undefined && slot.depthTest !== null ? slot.depthTest : depthTest;
    // Default preserves original Muse/earring depth behavior (first 3 sprites unoccluded).
    const useDepthTest = slotDepth === null ? index >= 3 : Boolean(slotDepth);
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
      burstPriority: Boolean(slot?.burstPriority),
      zone: slot?.zone || 'any',
      kind: slot?.kind || 'jewelry',
    };
  });

  const hasAnyPool = glints.some(glint => glint.pool.length > 0);

  function pickBurstCandidates() {
    const idle = glints.filter(glint => !glint.mesh && glint.pool.length);
    if (!idle.length) return idle;
    const priority = idle.filter(glint => glint.burstPriority);
    const others = idle.filter(glint => !glint.burstPriority);
    return priority.length ? [...priority, ...others] : idle;
  }

  function reset() {
    clusterTimer = Math.max(0.35, burstIntervalMin * 0.65) + random() * (burstSpan * 0.6);
    wasLit = false;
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
    update(delta, opacity = 1, tint = null, camera = null) {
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
        }
        return;
      }
      if (!group.visible || delta <= 0) return;
      if (!wasLit && opacity >= 0.2) {
        let woken = 0;
        const wakeOrder = pickBurstCandidates();
        for (const glint of wakeOrder) {
          glint.age = -woken * wakeStagger;
          if (++woken >= wakeCount) break;
        }
        wasLit = true;
      }
      root.updateMatrixWorld(true);
      clusterTimer -= delta;
      if (clusterTimer <= 0) {
        clusterTimer = burstIntervalMin + random() * burstSpan;
        const burstCount = burstMin + Math.floor(random() * burstCountSpan);
        const available = pickBurstCandidates();
        for (const glint of available.slice(0, burstCount)) {
          glint.age = -random() * 0.22;
        }
      }
      const clampedOpacity = Math.min(1.25, opacity);
      const sizeScale = 0.65 + 0.35 * Math.min(1, clampedOpacity);
      const tr = tint ? tint.r : 1;
      const tg = tint ? tint.g : 1;
      const tb = tint ? tint.b : 1;
      const camPos = camera?.position || null;

      for (const glint of glints) {
        glint.age += delta;
        if (glint.age < 0 || !glint.pool.length) continue;
        if (!glint.mesh) {
          const entry = glint.pool[Math.floor(random() * glint.pool.length)];
          glint.mesh = entry.mesh;
          if (entry.vertices && entry.vertices.length) {
            glint.vertex = entry.vertices[Math.floor(random() * entry.vertices.length)];
          } else {
            glint.vertex = Math.floor(random() * glint.mesh.geometry.attributes.position.count);
          }
          glint.duration = (durationMin + random() * durationSpan) * glint.durationScale;
          glint.size = preserveRayWidth
            ? minSize
            : (minSize + random() * sizeVariation) * glint.sizeScale;
          glint.baseRotation = rotationBase + (random() - 0.5) * rotationSpread;
          if (textureList && textureList.length > 1) {
            const texIndex = glint.lengthVariant !== null
              ? ((glint.lengthVariant % textureList.length) + textureList.length) % textureList.length
              : Math.floor(random() * textureList.length);
            const nextMap = textureList[texIndex];
            if (glint.sprite.material.map !== nextMap) {
              glint.sprite.material.map = nextMap;
              glint.sprite.material.needsUpdate = true;
            }
          }
        }
        if (glint.age >= glint.duration) {
          glint.age = -(cooldownMin + random() * cooldownSpan) * glint.cooldownScale;
          glint.mesh = null;
          glint.sprite.visible = false;
          continue;
        }
        // SkinnedMesh.getVertexPosition follows the animated bones.
        glint.mesh.getVertexPosition(glint.vertex, position);
        glint.mesh.localToWorld(position);
        if (camPos && glint.cameraOffset > 0) {
          cameraDelta.set(camPos.x - position.x, camPos.y - position.y, camPos.z - position.z);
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
        const intensity = glintEnvelope(progress);
        glint.sprite.material.opacity = Math.min(1, intensity * clampedOpacity);
        glint.sprite.material.color?.setRGB(tr, tg, tb);
        if (spinRate !== 0) {
          glint.sprite.material.rotation = glint.baseRotation + glint.spinDir * spinRate * (progress - 0.5);
        }
        const pulse = !preserveRayWidth && sizePulse > 0 ? (1 + sizePulse * intensity) : 1;
        // Sprites are children of the unscaled character root.
        glint.sprite.scale.setScalar(preserveRayWidth ? glint.size : glint.size * sizeScale * pulse);
        glint.sprite.visible = true;
      }
    },
  };
}

const sharedStarTextures = new WeakMap();
const sharedStarLengthTextureBanks = new WeakMap();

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

// Distinct, curated star-flare signatures for Venus and each SB² Society member so
// rarely seen motorcycle arrivals feel theatrical and never look monotonous.
export function getSb2MemberGlintProfile(memberId) {
  switch (memberId) {
    case 'sb2-venus':
      return {
        id: 'sb2-venus',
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
          { kind: 'earrings', zone: 'left-outer', sizeScale: 1.08, durationScale: 1.05, depthTest: false, burstPriority: true },
          { kind: 'earrings', zone: 'right-outer', sizeScale: 1.02, durationScale: 0.98, depthTest: false },
          { kind: 'earrings', zone: 'any', sizeScale: 0.82, durationScale: 0.9, depthTest: false },
          { kind: 'necklace', zone: 'pendant-drop', sizeScale: 1.18, durationScale: 1.15, depthTest: true, cameraOffset: 0.45, burstPriority: true },
          { kind: 'necklace', zone: 'left', sizeScale: 0.86, durationScale: 0.95, depthTest: true, cameraOffset: 0.45 },
          { kind: 'necklace', zone: 'right', sizeScale: 0.88, durationScale: 0.95, depthTest: true, cameraOffset: 0.45 },
        ],
      };

    case 'sb2-2':
      // $PENDA — Extraction lead rider & briefing rider: rapid electric 6-point twin cascade.
      return {
        id: 'sb2-2',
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
          { kind: 'earrings', zone: 'left-outer', sizeScale: 1.26, durationScale: 1.1, rotationOffset: -0.14, depthTest: false, burstPriority: true },
          { kind: 'earrings', zone: 'right-lower', sizeScale: 0.94, durationScale: 0.92, rotationOffset: 0.18, depthTest: false },
          { kind: 'earrings', zone: 'left-upper', sizeScale: 0.74, durationScale: 0.85, depthTest: false },
          { kind: 'necklace', zone: 'pendant-drop', sizeScale: 1.4, durationScale: 1.22, rotationOffset: 0.08, depthTest: false, burstPriority: true },
          { kind: 'necklace', zone: 'left', sizeScale: 0.86, durationScale: 0.9, depthTest: false },
          { kind: 'necklace', zone: 'right', sizeScale: 0.92, durationScale: 0.95, depthTest: false },
        ],
      };

    case 'sb2-3':
      // CA$H — Extraction pillion passenger & briefing rider: regal 4-point asymmetric spotlight.
      return {
        id: 'sb2-3',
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
          { kind: 'earrings', zone: 'right-outer', sizeScale: 1.38, durationScale: 1.2, rotationOffset: 0.2, depthTest: false, burstPriority: true },
          { kind: 'earrings', zone: 'left-lower', sizeScale: 0.76, durationScale: 0.88, depthTest: false },
          { kind: 'necklace', zone: 'pendant-drop', sizeScale: 1.54, durationScale: 1.36, rotationOffset: -0.24, depthTest: false, burstPriority: true },
          { kind: 'necklace', zone: 'right', sizeScale: 0.9, durationScale: 1.05, depthTest: false },
        ],
      };

    case 'sb2-4':
      // XCE$$IVE — Full 7-point dramatic bling halo across collar & both hoops.
      return {
        id: 'sb2-4',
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
          { kind: 'earrings', zone: 'right-outer', sizeScale: 1.18, durationScale: 1.05, depthTest: false, burstPriority: true },
          { kind: 'earrings', zone: 'left-upper', sizeScale: 1.06, durationScale: 0.95, depthTest: false },
          { kind: 'earrings', zone: 'right-lower', sizeScale: 0.8, durationScale: 0.85, depthTest: false },
          { kind: 'necklace', zone: 'pendant-drop', sizeScale: 1.46, durationScale: 1.25, depthTest: false, burstPriority: true },
          { kind: 'necklace', zone: 'left', sizeScale: 0.84, durationScale: 0.92, depthTest: false },
          { kind: 'necklace', zone: 'collar-upper', sizeScale: 0.78, durationScale: 0.88, depthTest: false },
          { kind: 'necklace', zone: 'right', sizeScale: 0.96, durationScale: 0.98, depthTest: false },
        ],
      };

    case 'sb2-7':
      // ENV££ — Razor-sharp 3-point supernova contrast: huge centerpiece & diagonal ears.
      return {
        id: 'sb2-7',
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
          { kind: 'earrings', zone: 'left-lower', sizeScale: 1.42, durationScale: 1.18, rotationOffset: -0.22, depthTest: false, burstPriority: true },
          { kind: 'earrings', zone: 'right-upper', sizeScale: 1.14, durationScale: 1.02, rotationOffset: 0.28, depthTest: false },
          { kind: 'necklace', zone: 'pendant-drop', sizeScale: 1.64, durationScale: 1.38, rotationOffset: 0.1, depthTest: false, burstPriority: true },
        ],
      };

    case 'sb2-5':
      return {
        id: 'sb2-5',
        label: 'SB²-5 Asymmetric Ear Cascade',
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
          { kind: 'earrings', zone: 'left-outer', sizeScale: 1.3, depthTest: false, burstPriority: true },
          { kind: 'earrings', zone: 'left-lower', sizeScale: 0.86, depthTest: false },
          { kind: 'earrings', zone: 'right-upper', sizeScale: 1.02, depthTest: false },
          { kind: 'necklace', zone: 'center', sizeScale: 1.32, depthTest: false, burstPriority: true },
          { kind: 'necklace', zone: 'left', sizeScale: 0.84, depthTest: false },
        ],
      };

    case 'sb2-6':
      return {
        id: 'sb2-6',
        label: 'SB²-6 Collar Sweep',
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
          { kind: 'earrings', zone: 'right-lower', sizeScale: 1.24, depthTest: false, burstPriority: true },
          { kind: 'earrings', zone: 'left-upper', sizeScale: 0.92, depthTest: false },
          { kind: 'necklace', zone: 'left', sizeScale: 1.04, depthTest: false },
          { kind: 'necklace', zone: 'pendant-drop', sizeScale: 1.44, depthTest: false, burstPriority: true },
          { kind: 'necklace', zone: 'right', sizeScale: 1.08, depthTest: false },
        ],
      };

    default:
      return {
        id: memberId || 'sb2-default',
        label: 'SB² Signature',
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
          { kind: 'earrings', zone: 'left-outer', sizeScale: 1.18, depthTest: false, burstPriority: true },
          { kind: 'earrings', zone: 'right-lower', sizeScale: 0.94, depthTest: false },
          { kind: 'necklace', zone: 'pendant-drop', sizeScale: 1.36, depthTest: false, burstPriority: true },
          { kind: 'necklace', zone: 'collar-upper', sizeScale: 0.86, depthTest: false },
        ],
      };
  }
}

export function buildJewelryGlintSlots(jewelry, profile) {
  const earrings = jewelry?.earrings || [];
  const necklace = jewelry?.necklace || [];
  const all = jewelry?.all || [...earrings, ...necklace];
  if (!all.length || !profile?.slots?.length) return [];

  return profile.slots.map(slot => {
    let targetMeshes = all;
    if (slot.kind === 'earrings') {
      targetMeshes = earrings.length ? earrings : all;
    } else if (slot.kind === 'necklace') {
      targetMeshes = necklace.length ? necklace : all;
    }
    return {
      ...slot,
      meshes: targetMeshes,
    };
  });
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
