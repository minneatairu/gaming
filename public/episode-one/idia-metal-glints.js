// Eight camera-facing star-filter glints; no bloom pass or extra scene render.
export function glintEnvelope(progress) {
  if (progress <= 0 || progress >= 1) return 0;
  return Math.sin(Math.PI * progress) ** 3;
}

export function createIdiaMetalGlints({ THREE, root, meshes, count = 8, renderOrder = 0, minSize = 14, sizeVariation = 6, depthTest = null, random = Math.random }) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 512;
  const context = canvas.getContext('2d');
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
  for (let axis = 0; axis < 2; axis++) {
    drawRay(254, 1.5, 0.22);
    drawRay(254, 0.7, 1);
    context.rotate(Math.PI / 2);
  }
  context.rotate(Math.PI / 4);
  for (let axis = 0; axis < 2; axis++) {
    drawRay(95, 0.55, 0.45);
    context.rotate(Math.PI / 2);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  const group = new THREE.Group();
  root.add(group);
  const position = new THREE.Vector3();
  const eligible = meshes.filter(mesh => mesh.geometry?.attributes.position?.count);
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
  let clusterTimer = 2 + random() * 3;
  let wasLit = false;
  const glints = Array.from({ length: count }, (_, index) => {
    // Muse glints render over the mesh so a surface vertex cannot bury their rays.
    const useDepthTest = depthTest === null ? index >= 3 : Boolean(depthTest);
    const material = new THREE.SpriteMaterial({ map: texture, transparent: true,
      blending: THREE.AdditiveBlending, depthTest: useDepthTest, depthWrite: false, fog: false,
      opacity: 0, rotation: -0.2 + random() * 0.4 });
    const sprite = new THREE.Sprite(material);
    sprite.layers.enable(1);
    sprite.renderOrder = renderOrder;
    group.add(sprite);
    return { sprite, age: -index * 0.45 - random(), duration: 0.7, mesh: null, vertex: 0, size: 0,
      pool: musePools.some(pool => pool.length) ? (index < 3 ? musePools[index] : accessoryMeshes) : eligible };
  });
  function reset() {
    clusterTimer = 2 + random() * 3;
    wasLit = false;
    glints.forEach((glint, index) => {
      glint.age = -index * 0.45 - random();
      glint.mesh = null;
      glint.sprite.visible = false;
    });
  }
  return {
    reset,
    dispose() {
      root.remove(group);
      glints.forEach(glint => glint.sprite.material.dispose());
      texture.dispose();
    },
    update(delta, opacity = 1, tint = null) {
      const lit = opacity > 0.02;
      group.visible = root.visible && eligible.length > 0 && lit;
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
        for (const glint of glints) {
          if (!glint.mesh && glint.pool.length) {
            glint.age = -woken * 0.14;
            if (++woken >= 2) break;
          }
        }
        wasLit = true;
      }
      root.updateMatrixWorld(true);
      clusterTimer -= delta;
      if (clusterTimer <= 0) {
        // Occasionally overlap a few flashes across the three muses and other accessories.
        clusterTimer = 3 + random() * 5;
        const burstCount = 2 + Math.floor(random() * 3);
        const available = glints.filter(glint => !glint.mesh);
        for (const glint of available.slice(0, burstCount)) glint.age = -random() * 0.2;
      }
      const sizeScale = 0.65 + 0.35 * opacity;
      const tr = tint ? tint.r : 1;
      const tg = tint ? tint.g : 1;
      const tb = tint ? tint.b : 1;
      for (const glint of glints) {
        glint.age += delta;
        if (glint.age < 0 || !glint.pool.length) continue;
        if (!glint.mesh) {
          glint.mesh = glint.pool[Math.floor(random() * glint.pool.length)];
          glint.vertex = Math.floor(random() * glint.mesh.geometry.attributes.position.count);
          glint.duration = 0.7 + random() * 0.8;
          glint.size = minSize + random() * sizeVariation;
        }
        if (glint.age >= glint.duration) {
          glint.age = -1 - random() * 3;
          glint.mesh = null;
          glint.sprite.visible = false;
          continue;
        }
        // SkinnedMesh.getVertexPosition follows the animated bones.
        glint.mesh.getVertexPosition(glint.vertex, position);
        glint.mesh.localToWorld(position);
        root.worldToLocal(position);
        glint.sprite.position.copy(position);
        const intensity = glintEnvelope(glint.age / glint.duration);
        glint.sprite.material.opacity = intensity * opacity;
        glint.sprite.material.color?.setRGB(tr, tg, tb);
        // Sprites are children of the unscaled character root.
        glint.sprite.scale.setScalar(glint.size * sizeScale);
        glint.sprite.visible = true;
      }
    },
  };
}

// GLTFLoader can split an accessory into numbered primitives under a named group.
export function jewelryMeshes(character) {
  if (character.variant !== 'B') return [];
  const matches = name => /^(ear|neck)(?:[._ -]*\d+)*$/i.test(name || '');
  const meshes = [];
  character.visual.traverseVisible(mesh => {
    if (!mesh.isMesh) return;
    for (let part = mesh; part && part !== character.visual; part = part.parent) {
      if (part.isBone) break;
      if (matches(part.name) || matches(part.geometry?.name)) {
        meshes.push(mesh);
        break;
      }
    }
  });
  return meshes;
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
