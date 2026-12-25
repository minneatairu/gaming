// Procedural architectural commercial double-door assembly for the BBL Clinic entrance.

function createWoodDoorTexture(THREE) {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 1024;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  // Deep satin rosewood / warm mahogany-plum timber base harmonizing with the clinic façade.
  const baseGrad = ctx.createLinearGradient(0, 0, canvas.width, 0);
  baseGrad.addColorStop(0, '#3C222A');
  baseGrad.addColorStop(0.25, '#4E2E38');
  baseGrad.addColorStop(0.55, '#462932');
  baseGrad.addColorStop(0.85, '#52323D');
  baseGrad.addColorStop(1, '#3A2028');
  ctx.fillStyle = baseGrad;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Fine vertical timber grain fibers with deterministic variation.
  let seed = 0x51a7c3;
  const rand = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  for (let i = 0; i < 420; i++) {
    const x = rand() * canvas.width;
    const w = 0.8 + rand() * 3.4;
    const dark = rand() > 0.42;
    ctx.fillStyle = dark
      ? `rgba(24, 11, 15, ${(0.06 + rand() * 0.14).toFixed(3)})`
      : `rgba(122, 80, 92, ${(0.04 + rand() * 0.09).toFixed(3)})`;
    ctx.fillRect(x, 0, w, canvas.height);
  }

  // Subtle horizontal pore micro-texture & vertical satin sheen variation.
  for (let y = 0; y < canvas.height; y += 6) {
    const alpha = (0.015 + rand() * 0.025).toFixed(3);
    ctx.fillStyle = rand() > 0.5 ? `rgba(18, 8, 12, ${alpha})` : `rgba(155, 110, 120, ${alpha})`;
    ctx.fillRect(0, y, canvas.width, 2);
  }

  // Soft edge ambient occlusion along stiles & rails.
  const edgeGrad = ctx.createLinearGradient(0, 0, canvas.width, 0);
  edgeGrad.addColorStop(0, 'rgba(12, 6, 9, 0.34)');
  edgeGrad.addColorStop(0.08, 'rgba(12, 6, 9, 0)');
  edgeGrad.addColorStop(0.92, 'rgba(12, 6, 9, 0)');
  edgeGrad.addColorStop(1, 'rgba(12, 6, 9, 0.34)');
  ctx.fillStyle = edgeGrad;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.needsUpdate = true;
  return texture;
}

function createFrostedClinicGlassTexture(THREE, { includeWordmark = true } = {}) {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  // Soft sandblasted champagne-blush frosted privacy glass gradient.
  const grad = ctx.createLinearGradient(0, 0, 0, canvas.height);
  grad.addColorStop(0, '#E8DCE0');
  grad.addColorStop(0.45, '#DFCFD5');
  grad.addColorStop(1, '#CCB9C2');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Subtle sandblasted frost micro-speckle.
  let seed = 0x2b7e15;
  const rand = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  for (let i = 0; i < 2400; i++) {
    const x = rand() * canvas.width;
    const y = rand() * canvas.height;
    const s = 1 + rand() * 2.5;
    ctx.fillStyle = rand() > 0.5
      ? 'rgba(255, 250, 252, 0.14)'
      : 'rgba(115, 90, 102, 0.08)';
    ctx.fillRect(x, y, s, s);
  }

  // Architectural horizontal frosted privacy bands (classic commercial clinic glazing).
  ctx.fillStyle = 'rgba(255, 245, 248, 0.30)';
  ctx.fillRect(0, 210, canvas.width, 96);
  ctx.fillStyle = 'rgba(255, 248, 250, 0.52)';
  ctx.fillRect(28, 204, canvas.width - 56, 3);
  ctx.fillRect(28, 310, canvas.width - 56, 3);

  // Delicate etched perimeter framing line.
  ctx.strokeStyle = 'rgba(255, 250, 252, 0.45)';
  ctx.lineWidth = 4;
  ctx.strokeRect(22, 22, canvas.width - 44, canvas.height - 44);

  // Diagonal soft specular glass sheen streak.
  const sheen = ctx.createLinearGradient(0, 0, canvas.width, canvas.height);
  sheen.addColorStop(0.18, 'rgba(255, 255, 255, 0)');
  sheen.addColorStop(0.32, 'rgba(255, 255, 255, 0.16)');
  sheen.addColorStop(0.42, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = sheen;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  if (includeWordmark) {
    ctx.save();
    ctx.fillStyle = 'rgba(84, 52, 66, 0.44)';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '600 44px "Cinzel", Georgia, serif';
    ctx.fillText('BBL', canvas.width / 2, 245);
    ctx.font = '600 22px "Cinzel", Georgia, serif';
    ctx.fillText('CLINIC', canvas.width / 2, 282);
    ctx.restore();
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;
  return texture;
}

export function createClinicDoor({ THREE, clinic, envMap = null } = {}) {
  if (!THREE || !clinic?.door) return null;

  const side = clinic.side >= 0 ? 1 : -1;
  const outDir = -side; // Points toward the street / exterior veranda.
  const inDir = side;   // Points inward into the clinic vestibule.
  const totalW = Math.max(2, Number(clinic.doorWidth) || 32);
  const totalH = Math.max(4, Number(clinic.doorOpeningHeight ?? clinic.doorHeight) || 40);

  const root = new THREE.Group();
  root.name = 'bbl-clinic-entrance';
  root.position.set(clinic.door.x, clinic.door.y, clinic.door.z);

  const geometries = [];
  const materials = [];
  const textures = [];

  const trackGeo = geo => { geometries.push(geo); return geo; };
  const trackMat = mat => { materials.push(mat); return mat; };

  const woodMap = createWoodDoorTexture(THREE);
  const doorGlassMap = createFrostedClinicGlassTexture(THREE, { includeWordmark: true });
  const transomGlassMap = createFrostedClinicGlassTexture(THREE, { includeWordmark: false });
  if (woodMap) textures.push(woodMap);
  if (doorGlassMap) textures.push(doorGlassMap);
  if (transomGlassMap) textures.push(transomGlassMap);

  const frameMat = trackMat(new THREE.MeshStandardMaterial({
    color: 0x2a2025,
    roughness: 0.36,
    metalness: 0.56,
    envMap,
    envMapIntensity: 0.9,
  }));

  const woodMat = trackMat(new THREE.MeshStandardMaterial({
    color: woodMap ? 0xffffff : 0x4b2c35,
    map: woodMap ?? null,
    roughness: 0.5,
    metalness: 0.08,
    envMap,
    envMapIntensity: 0.45,
  }));

  const woodPanelMat = trackMat(new THREE.MeshStandardMaterial({
    color: 0x3b2129,
    map: woodMap ?? null,
    roughness: 0.58,
    metalness: 0.06,
    envMap,
    envMapIntensity: 0.35,
  }));

  const brassMat = trackMat(new THREE.MeshStandardMaterial({
    color: 0xcab07e,
    roughness: 0.24,
    metalness: 0.86,
    envMap,
    envMapIntensity: 1.25,
  }));

  const sillMat = trackMat(new THREE.MeshStandardMaterial({
    color: 0xb7b1a6,
    roughness: 0.3,
    metalness: 0.78,
    envMap,
    envMapIntensity: 1.0,
  }));

  const rubberMat = trackMat(new THREE.MeshStandardMaterial({
    color: 0x1b1719,
    roughness: 0.92,
    metalness: 0.04,
  }));

  const glassMat = trackMat(new THREE.MeshStandardMaterial({
    color: 0xf4e4ea,
    map: doorGlassMap ?? null,
    emissive: 0xffd7c2,
    emissiveIntensity: 0.22,
    roughness: 0.16,
    metalness: 0.08,
    transparent: true,
    opacity: 0.74,
    envMap,
    envMapIntensity: 1.15,
  }));

  const transomGlassMat = trackMat(new THREE.MeshStandardMaterial({
    color: 0xf6e6ec,
    map: transomGlassMap ?? null,
    emissive: 0xffd9c4,
    emissiveIntensity: 0.28,
    roughness: 0.18,
    metalness: 0.06,
    transparent: true,
    opacity: 0.78,
    envMap,
    envMapIntensity: 1.05,
  }));

  const sconceGlowMat = trackMat(new THREE.MeshStandardMaterial({
    color: 0xfff5e8,
    emissive: 0xffd8aa,
    emissiveIntensity: 1.35,
    roughness: 0.22,
    metalness: 0.05,
  }));

  const addBox = (parent, w, h, d, mat, x, y, z, { cast = true, receive = true } = {}) => {
    const mesh = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w, h, d)), mat);
    mesh.position.set(x, y, z);
    mesh.castShadow = cast;
    mesh.receiveShadow = receive;
    parent.add(mesh);
    return mesh;
  };

  const addCyl = (parent, rt, rb, h, segs, mat, x, y, z, rotX = 0, rotZ = 0) => {
    const mesh = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(rt, rb, h, segs)), mat);
    mesh.position.set(x, y, z);
    mesh.rotation.set(rotX, 0, rotZ);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  };

  // Architectural storefront proportions scaled directly to the clinic opening.
  const frameDepth = Math.max(0.55, totalW * 0.072);
  const jambThick = Math.max(0.24, totalW * 0.044);
  const headThick = Math.max(0.26, totalH * 0.032);
  const sillHeight = Math.max(0.14, totalH * 0.012);
  const transomBarH = Math.max(0.26, totalH * 0.032);
  const transomH = totalH * 0.175;
  const doorClearH = totalH - headThick - transomH - transomBarH - sillHeight;
  const innerW = totalW - jambThick * 2;
  const leafGap = Math.max(0.05, totalW * 0.0045);
  const leafW = (innerW - leafGap * 2) * 0.5;
  const leafThick = Math.max(0.28, totalW * 0.036);
  const leafBottomClear = Math.max(0.06, totalH * 0.005);
  const leafH = doorClearH - leafBottomClear * 1.5;

  // --- 1. Static Outer Storefront Frame & Threshold ---
  const frameGroup = new THREE.Group();
  frameGroup.name = 'clinic-door-frame';
  root.add(frameGroup);

  // Left and right commercial bronze perimeter jambs.
  addBox(frameGroup, frameDepth, totalH, jambThick, frameMat, 0, totalH / 2, -totalW / 2 + jambThick / 2);
  addBox(frameGroup, frameDepth, totalH, jambThick, frameMat, 0, totalH / 2, totalW / 2 - jambThick / 2);
  // Top perimeter header.
  addBox(frameGroup, frameDepth, headThick, totalW, frameMat, 0, totalH - headThick / 2, 0);
  // Exterior molded architrave casing trim facing the veranda.
  const trimW = jambThick * 0.65;
  const trimD = frameDepth * 0.28;
  const extFaceX = outDir * (frameDepth / 2 + trimD / 2 - 0.02);
  addBox(frameGroup, trimD, totalH + trimW * 0.4, trimW, frameMat, extFaceX, totalH / 2, -totalW / 2 - trimW * 0.25);
  addBox(frameGroup, trimD, totalH + trimW * 0.4, trimW, frameMat, extFaceX, totalH / 2, totalW / 2 + trimW * 0.25);
  addBox(frameGroup, trimD, trimW * 1.15, totalW + trimW * 1.6, frameMat, extFaceX, totalH + trimW * 0.2, 0);

  // Inner doorstop rabbet strips (sit just outside the closed leaf face so the leaves seal cleanly).
  const stopDepth = frameDepth * 0.22;
  const stopX = outDir * (leafThick / 2 + stopDepth / 2 + 0.01);
  addBox(frameGroup, stopDepth, doorClearH, jambThick * 0.32, frameMat, stopX, sillHeight + doorClearH / 2, -innerW / 2 + jambThick * 0.14);
  addBox(frameGroup, stopDepth, doorClearH, jambThick * 0.32, frameMat, stopX, sillHeight + doorClearH / 2, innerW / 2 - jambThick * 0.14);

  // Horizontal transom divider beam above the double doors.
  const transomBarY = sillHeight + doorClearH + transomBarH / 2;
  addBox(frameGroup, frameDepth, transomBarH, innerW, frameMat, 0, transomBarY, 0);

  // Upper glazed frosted transom window + center vertical mullion.
  const transomCenterY = transomBarY + transomBarH / 2 + transomH / 2;
  addBox(frameGroup, leafThick * 0.28, transomH - 0.06, innerW - 0.08, transomGlassMat, 0, transomCenterY, 0, { cast: false, receive: false });
  addBox(frameGroup, frameDepth * 0.72, transomH, jambThick * 0.5, frameMat, 0, transomCenterY, 0);
  // Subtle perimeter glazing beads on the transom.
  addBox(frameGroup, frameDepth * 0.56, transomBarH * 0.32, innerW, frameMat, 0, transomBarY + transomBarH / 2 + transomBarH * 0.16, 0);
  addBox(frameGroup, frameDepth * 0.56, transomBarH * 0.32, innerW, frameMat, 0, totalH - headThick - transomBarH * 0.16, 0);

  // Brushed-aluminum threshold sill plate flush on the porch floor.
  addBox(frameGroup, frameDepth * 1.32, sillHeight, totalW + trimW * 0.5, sillMat, outDir * frameDepth * 0.06, sillHeight / 2, 0, { cast: false, receive: true });
  // Dark non-slip threshold grip channel strip.
  addBox(frameGroup, frameDepth * 0.36, sillHeight * 0.32, innerW, rubberMat, outDir * frameDepth * 0.22, sillHeight + sillHeight * 0.08, 0, { cast: false, receive: true });

  // Exterior overhead brushed-brass clinic entrance sconce centered on the transom beam.
  const sconceX = outDir * (frameDepth / 2 + totalW * 0.045);
  const sconceY = transomBarY + transomBarH * 0.05;
  addBox(frameGroup, totalW * 0.032, transomBarH * 0.85, totalW * 0.18, brassMat, outDir * (frameDepth / 2 + totalW * 0.015), sconceY, 0);
  addBox(frameGroup, totalW * 0.055, transomBarH * 0.36, totalW * 0.22, brassMat, sconceX, sconceY + transomBarH * 0.26, 0);
  addBox(frameGroup, totalW * 0.044, transomBarH * 0.34, totalW * 0.19, sconceGlowMat, sconceX, sconceY - transomBarH * 0.06, 0, { cast: false, receive: false });

  // Six heavy-duty brass butt hinges (3 per jamb) aligned along the exact hinge axes.
  const hingeHeights = [0.14, 0.5, 0.86].map(f => sillHeight + leafBottomClear + leafH * f);
  const hingeRadius = Math.max(0.08, leafThick * 0.26);
  const hingeHeight = Math.max(0.45, leafH * 0.042);
  for (const hSign of [-1, 1]) {
    const hz = hSign * (innerW / 2);
    for (const hy of hingeHeights) {
      addCyl(frameGroup, hingeRadius, hingeRadius, hingeHeight, 12, brassMat, inDir * (leafThick * 0.35), hy, hz);
      // Top & bottom brass hinge finials.
      addCyl(frameGroup, hingeRadius * 0.72, hingeRadius * 0.72, hingeHeight * 0.22, 10, brassMat, inDir * (leafThick * 0.35), hy + hingeHeight * 0.56, hz);
      addCyl(frameGroup, hingeRadius * 0.72, hingeRadius * 0.72, hingeHeight * 0.22, 10, brassMat, inDir * (leafThick * 0.35), hy - hingeHeight * 0.56, hz);
    }
  }

  // --- 2. Composite Hinged Double-Door Leaves ---
  function buildLeaf(dirZ, includeAstragal) {
    // dirZ = +1 for left leaf (extends from 0 to +leafW), -1 for right leaf (extends from 0 to -leafW).
    const pivot = new THREE.Group();
    pivot.position.set(0, sillHeight + leafBottomClear, -dirZ * (innerW / 2));

    const midZ = dirZ * (leafW / 2);
    const stileW = leafW * 0.165;
    const topRailH = leafH * 0.10;
    const midRailH = leafH * 0.11;
    const bottomRailH = leafH * 0.135;
    const lowerPanelH = leafH * 0.265;
    const upperGlassH = leafH - topRailH - midRailH - lowerPanelH - bottomRailH;

    const hingeStileZ = dirZ * (stileW / 2);
    const meetStileZ = dirZ * (leafW - stileW / 2);
    const innerSpanW = leafW - stileW * 2;

    // Solid outer hinge stile & inner meeting stile.
    addBox(pivot, leafThick, leafH, stileW, woodMat, 0, leafH / 2, hingeStileZ);
    addBox(pivot, leafThick, leafH, stileW, woodMat, 0, leafH / 2, meetStileZ);

    // Bottom rail, mid lock rail, and top rail.
    addBox(pivot, leafThick, bottomRailH, innerSpanW, woodMat, 0, bottomRailH / 2, midZ);
    const midRailY = bottomRailH + lowerPanelH + midRailH / 2;
    addBox(pivot, leafThick, midRailH, innerSpanW, woodMat, 0, midRailY, midZ);
    const topRailY = leafH - topRailH / 2;
    addBox(pivot, leafThick, topRailH, innerSpanW, woodMat, 0, topRailY, midZ);

    // Lower recessed architectural raised wood panel + beveled molding trim on both faces.
    const lowerCenterY = bottomRailH + lowerPanelH / 2;
    addBox(pivot, leafThick * 0.56, lowerPanelH, innerSpanW, woodPanelMat, 0, lowerCenterY, midZ);
    // Raised center bevel boss on both exterior & interior sides.
    addBox(pivot, leafThick * 0.86, lowerPanelH * 0.74, innerSpanW * 0.74, woodMat, 0, lowerCenterY, midZ);
    const beadT = leafThick * 0.16;
    const beadW = Math.max(0.12, stileW * 0.24);
    for (const faceSign of [-1, 1]) {
      const bx = faceSign * (leafThick * 0.42);
      addBox(pivot, beadT, beadW, innerSpanW, woodPanelMat, bx, bottomRailH + beadW / 2, midZ);
      addBox(pivot, beadT, beadW, innerSpanW, woodPanelMat, bx, bottomRailH + lowerPanelH - beadW / 2, midZ);
      addBox(pivot, beadT, lowerPanelH, beadW, woodPanelMat, bx, lowerCenterY, dirZ * (stileW + beadW / 2));
      addBox(pivot, beadT, lowerPanelH, beadW, woodPanelMat, bx, lowerCenterY, dirZ * (leafW - stileW - beadW / 2));
    }

    // Upper frosted clinic privacy glass vision lite + glazing beads on both faces.
    const glassCenterY = bottomRailH + lowerPanelH + midRailH + upperGlassH / 2;
    addBox(pivot, leafThick * 0.24, upperGlassH, innerSpanW, glassMat, 0, glassCenterY, midZ, { cast: false, receive: false });
    // Horizontal decorative mid-transom glazing bar dividing the tall glass pane cleanly.
    const muntinY = bottomRailH + lowerPanelH + midRailH + upperGlassH * 0.68;
    addBox(pivot, leafThick * 0.52, Math.max(0.14, leafH * 0.012), innerSpanW, frameMat, 0, muntinY, midZ);
    for (const faceSign of [-1, 1]) {
      const bx = faceSign * (leafThick * 0.34);
      addBox(pivot, beadT, beadW * 0.9, innerSpanW, frameMat, bx, bottomRailH + lowerPanelH + midRailH + beadW * 0.45, midZ);
      addBox(pivot, beadT, beadW * 0.9, innerSpanW, frameMat, bx, leafH - topRailH - beadW * 0.45, midZ);
      addBox(pivot, beadT, upperGlassH, beadW * 0.9, frameMat, bx, glassCenterY, dirZ * (stileW + beadW * 0.45));
      addBox(pivot, beadT, upperGlassH, beadW * 0.9, frameMat, bx, glassCenterY, dirZ * (leafW - stileW - beadW * 0.45));
    }

    // Brushed champagne-brass kickplates on both exterior & interior bottom rails.
    const kickH = bottomRailH * 0.78;
    const kickThick = Math.max(0.04, leafThick * 0.08);
    for (const faceSign of [-1, 1]) {
      addBox(pivot, kickThick, kickH, leafW * 0.92, brassMat, faceSign * (leafThick / 2 + kickThick / 2), kickH / 2 + leafH * 0.01, midZ, { cast: false, receive: true });
    }

    // Matte dark rubber weatherstrip sweep along the bottom of the leaf.
    addBox(pivot, leafThick * 0.48, leafBottomClear * 1.15, leafW * 0.98, rubberMat, 0, -leafBottomClear * 0.35, midZ, { cast: false, receive: false });

    // Commercial vertical tubular brushed-brass pull handles + backplate escutcheons + cylinder lock on both faces.
    const handleZ = dirZ * (leafW - stileW * 0.56);
    const handleCenterY = leafH * 0.47;
    const handleLen = leafH * 0.23;
    const handleRad = Math.max(0.1, leafThick * 0.2);
    const standoffLen = Math.max(0.32, leafThick * 0.82);
    for (const faceSign of [-1, 1]) {
      const faceX = faceSign * (leafThick / 2);
      const barX = faceX + faceSign * standoffLen;
      // Escutcheon backplate.
      addBox(pivot, kickThick * 1.2, handleLen * 1.28, stileW * 0.54, brassMat, faceX + faceSign * (kickThick * 0.6), handleCenterY, handleZ);
      // Vertical cylindrical pull bar.
      addCyl(pivot, handleRad, handleRad, handleLen, 14, brassMat, barX, handleCenterY, handleZ);
      // Top & bottom bar end caps.
      addCyl(pivot, handleRad * 1.05, handleRad * 1.05, handleRad * 0.6, 12, brassMat, barX, handleCenterY + handleLen / 2, handleZ);
      addCyl(pivot, handleRad * 1.05, handleRad * 1.05, handleRad * 0.6, 12, brassMat, barX, handleCenterY - handleLen / 2, handleZ);
      // Upper & lower horizontal cylindrical standoffs connecting bar to stile.
      for (const offset of [-handleLen * 0.36, handleLen * 0.36]) {
        addCyl(pivot, handleRad * 0.72, handleRad * 0.72, standoffLen, 10, brassMat, faceX + faceSign * (standoffLen / 2), handleCenterY + offset, handleZ, 0, Math.PI / 2);
        // Rosette collar plate.
        addCyl(pivot, handleRad * 1.55, handleRad * 1.55, kickThick * 1.6, 12, brassMat, faceX + faceSign * (kickThick * 0.9), handleCenterY + offset, handleZ, 0, Math.PI / 2);
      }
      // Deadbolt cylinder lock housing below pull handle.
      addCyl(pivot, handleRad * 1.25, handleRad * 1.25, kickThick * 2.4, 12, frameMat, faceX + faceSign * (kickThick * 1.2), handleCenterY - handleLen * 0.74, handleZ, 0, Math.PI / 2);
      addCyl(pivot, handleRad * 0.78, handleRad * 0.78, kickThick * 2.8, 10, brassMat, faceX + faceSign * (kickThick * 1.4), handleCenterY - handleLen * 0.74, handleZ, 0, Math.PI / 2);
    }

    // Overhead hydraulic door closer box & articulating arm on the interior top rail.
    const closerBodyW = leafW * 0.32;
    const closerBodyH = topRailH * 0.42;
    const closerBodyD = leafThick * 0.55;
    const closerX = inDir * (leafThick / 2 + closerBodyD / 2);
    const closerY = leafH - topRailH * 0.48;
    const closerZ = dirZ * (stileW * 0.95 + closerBodyW / 2);
    addBox(pivot, closerBodyD, closerBodyH, closerBodyW, frameMat, closerX, closerY, closerZ);
    // Closer arm extending toward the hinge-side header.
    const arm = addBox(pivot, closerBodyD * 0.25, closerBodyH * 0.28, closerBodyW * 0.95, brassMat, closerX + inDir * closerBodyD * 0.28, closerY + closerBodyH * 0.62, closerZ - dirZ * closerBodyW * 0.12);
    arm.rotation.y = dirZ * inDir * 0.22;

    // Brushed-brass meeting edge astragal strip on one leaf to seal the center seam cleanly.
    if (includeAstragal) {
      addBox(pivot, leafThick * 1.12, leafH * 0.995, leafGap * 1.9, brassMat, outDir * (leafThick * 0.04), leafH / 2, dirZ * (leafW + leafGap * 0.2));
    }

    root.add(pivot);
    return pivot;
  }

  const leftPivot = buildLeaf(1, false);
  const rightPivot = buildLeaf(-1, true);

  const MAX_SWING_RAD = Math.PI * 0.54;
  let currentOpen = 0;

  function setOpen(open, { rattle = 0 } = {}) {
    const clamped = Math.max(0, Math.min(1, Number(open) || 0));
    currentOpen = clamped;
    const angle = Math.max(0, clamped * MAX_SWING_RAD + (Number(rattle) || 0));
    // Both leaves swing cleanly inward (+side) into the clinic vestibule so they never clip veranda posts.
    leftPivot.rotation.y = side * angle;
    rightPivot.rotation.y = -side * angle;
  }

  function setPower(lit = true) {
    const active = Boolean(lit);
    glassMat.emissiveIntensity = active ? 0.22 : 0.02;
    transomGlassMat.emissiveIntensity = active ? 0.28 : 0.02;
    sconceGlowMat.emissiveIntensity = active ? 1.35 : 0.05;
  }

  function dispose() {
    root.removeFromParent();
    for (const geo of geometries) geo.dispose();
    for (const mat of materials) mat.dispose();
    for (const tex of textures) tex.dispose();
  }

  setOpen(0);
  setPower(true);

  return {
    group: root,
    leftPivot,
    rightPivot,
    setOpen,
    setPower,
    dispose,
    get open() { return currentOpen; },
  };
}
