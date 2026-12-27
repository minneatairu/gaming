// Procedural architectural bi-parting reflective glass sliding door assembly for the BBL Clinic entrance.

function createReflectiveSlidingGlassTexture(THREE, { includeWordmark = true } = {}) {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 1024;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  // Architectural mirror-tinted glass base reflecting sky zenith, sunlit horizon, and street depth.
  const baseGrad = ctx.createLinearGradient(0, 0, 0, canvas.height);
  baseGrad.addColorStop(0, '#D2DEE9');
  baseGrad.addColorStop(0.24, '#E8EEF3');
  baseGrad.addColorStop(0.42, '#C7D3DF');
  baseGrad.addColorStop(0.56, '#7C8B9B');
  baseGrad.addColorStop(0.76, '#505B67');
  baseGrad.addColorStop(1, '#363E47');
  ctx.fillStyle = baseGrad;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Subtle warm street-horizon reflection glow band across upper-mid glass.
  const horizonGrad = ctx.createLinearGradient(0, canvas.height * 0.28, 0, canvas.height * 0.56);
  horizonGrad.addColorStop(0, 'rgba(255, 248, 236, 0)');
  horizonGrad.addColorStop(0.45, 'rgba(255, 245, 228, 0.34)');
  horizonGrad.addColorStop(1, 'rgba(255, 248, 236, 0)');
  ctx.fillStyle = horizonGrad;
  ctx.fillRect(0, canvas.height * 0.28, canvas.width, canvas.height * 0.28);

  // Crisp angled specular mirror reflection bands catching sunlit Igùn Street facades.
  ctx.save();
  const streaks = [
    { x0: -90, w: 120, alpha: 0.28 },
    { x0: 95, w: 46, alpha: 0.42 },
    { x0: 210, w: 150, alpha: 0.22 },
    { x0: 410, w: 64, alpha: 0.34 },
  ];
  for (const streak of streaks) {
    const sheen = ctx.createLinearGradient(streak.x0, 0, streak.x0 + streak.w, 0);
    sheen.addColorStop(0, 'rgba(255, 255, 255, 0)');
    sheen.addColorStop(0.5, `rgba(255, 252, 246, ${streak.alpha})`);
    sheen.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = sheen;
    ctx.beginPath();
    ctx.moveTo(streak.x0 + 180, 0);
    ctx.lineTo(streak.x0 + streak.w + 180, 0);
    ctx.lineTo(streak.x0 + streak.w - 180, canvas.height);
    ctx.lineTo(streak.x0 - 180, canvas.height);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  // Subtle vertical edge reflection vignette along the aluminum stiles.
  const edgeGrad = ctx.createLinearGradient(0, 0, canvas.width, 0);
  edgeGrad.addColorStop(0, 'rgba(20, 26, 34, 0.30)');
  edgeGrad.addColorStop(0.06, 'rgba(255, 255, 255, 0.16)');
  edgeGrad.addColorStop(0.12, 'rgba(255, 255, 255, 0)');
  edgeGrad.addColorStop(0.88, 'rgba(255, 255, 255, 0)');
  edgeGrad.addColorStop(0.94, 'rgba(255, 255, 255, 0.16)');
  edgeGrad.addColorStop(1, 'rgba(20, 26, 34, 0.30)');
  ctx.fillStyle = edgeGrad;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Subtle horizontal etched commercial glass safety/manifestation stripes.
  ctx.fillStyle = 'rgba(255, 252, 248, 0.16)';
  ctx.fillRect(0, 466, canvas.width, 92);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.42)';
  ctx.fillRect(18, 462, canvas.width - 36, 3);
  ctx.fillRect(18, 560, canvas.width - 36, 3);

  if (includeWordmark) {
    ctx.save();
    ctx.fillStyle = 'rgba(255, 252, 246, 0.62)';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '600 44px "Cinzel", Georgia, serif';
    ctx.fillText('BBL', canvas.width / 2, 498);
    ctx.font = '600 22px "Cinzel", Georgia, serif';
    ctx.fillText('CLINIC', canvas.width / 2, 534);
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

  const doorGlassMap = createReflectiveSlidingGlassTexture(THREE, { includeWordmark: true });
  const transomGlassMap = createReflectiveSlidingGlassTexture(THREE, { includeWordmark: false });
  if (doorGlassMap) textures.push(doorGlassMap);
  if (transomGlassMap) textures.push(transomGlassMap);

  const GlassMaterialCtor = THREE.MeshPhysicalMaterial || THREE.MeshStandardMaterial;
  const physicalExtras = THREE.MeshPhysicalMaterial
    ? { clearcoat: 1.0, clearcoatRoughness: 0.02, reflectivity: 1.0 }
    : {};

  // Anodized dark architectural aluminum storefront framing.
  const frameMat = trackMat(new THREE.MeshStandardMaterial({
    color: 0x26292e,
    roughness: 0.26,
    metalness: 0.74,
    envMap,
    envMapIntensity: 1.2,
  }));

  // Brushed chrome / stainless steel sliding track, roller carriages, pulls, and threshold.
  const chromeMat = trackMat(new THREE.MeshStandardMaterial({
    color: 0xdce2e8,
    roughness: 0.14,
    metalness: 0.94,
    envMap,
    envMapIntensity: 1.6,
  }));

  // Brushed aluminum threshold sill plate.
  const sillMat = trackMat(new THREE.MeshStandardMaterial({
    color: 0xc2c7cc,
    roughness: 0.24,
    metalness: 0.84,
    envMap,
    envMapIntensity: 1.25,
  }));

  // Dark matte rubber weatherseals, track brush, and motion sensor housing.
  const rubberMat = trackMat(new THREE.MeshStandardMaterial({
    color: 0x16181c,
    roughness: 0.86,
    metalness: 0.1,
  }));

  // Highly reflective tinted architectural sliding glass leaves.
  const reflectiveGlassMat = trackMat(new GlassMaterialCtor({
    color: 0xeaf1f7,
    map: doorGlassMap ?? null,
    emissive: 0xffe4d2,
    emissiveIntensity: 0.14,
    roughness: 0.04,
    metalness: 0.84,
    transparent: true,
    opacity: 0.88,
    envMap,
    envMapIntensity: 2.35,
    ...physicalExtras,
  }));

  // Matching reflective architectural transom glass above the sliding track operator.
  const transomGlassMat = trackMat(new GlassMaterialCtor({
    color: 0xe6eef6,
    map: transomGlassMap ?? null,
    emissive: 0xffe4d2,
    emissiveIntensity: 0.18,
    roughness: 0.05,
    metalness: 0.8,
    transparent: true,
    opacity: 0.86,
    envMap,
    envMapIntensity: 2.1,
    ...physicalExtras,
  }));

  // Warm linear overhead entrance light strip & automatic motion sensor indicator LED.
  const sconceGlowMat = trackMat(new THREE.MeshStandardMaterial({
    color: 0xfff5e8,
    emissive: 0xffd8aa,
    emissiveIntensity: 1.35,
    roughness: 0.2,
    metalness: 0.05,
  }));

  const sensorLedMat = trackMat(new THREE.MeshStandardMaterial({
    color: 0xa8ffd4,
    emissive: 0x4ef5a6,
    emissiveIntensity: 1.4,
    roughness: 0.25,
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

  // Commercial automatic bi-parting sliding storefront proportions scaled to the clinic opening.
  const frameDepth = Math.max(0.58, totalW * 0.075);
  const jambThick = Math.max(0.24, totalW * 0.042);
  const headThick = Math.max(0.26, totalH * 0.032);
  const sillHeight = Math.max(0.14, totalH * 0.012);
  const operatorBarH = Math.max(0.36, totalH * 0.055);
  const transomH = totalH * 0.145;
  const doorClearH = totalH - headThick - transomH - operatorBarH - sillHeight;
  const innerW = totalW - jambThick * 2;
  const leafGap = Math.max(0.04, totalW * 0.004);
  const leafW = (innerW - leafGap * 2) * 0.5;
  const leafThick = Math.max(0.24, totalW * 0.03);
  const leafBottomClear = Math.max(0.06, totalH * 0.0045);
  const leafH = doorClearH - leafBottomClear * 1.4;
  // Slightly recessed behind the exterior masonry plane so sliding leaves glide cleanly into side wall pockets.
  const trackPlaneX = inDir * (leafThick * 0.14);

  // --- 1. Static Outer Storefront Frame, Operator Header, Motion Sensor & Floor Guide Track ---
  const frameGroup = new THREE.Group();
  frameGroup.name = 'clinic-door-frame';
  root.add(frameGroup);

  // Left and right anodized perimeter jambs (positioned slightly proud on exterior to frame the sliding pocket).
  addBox(frameGroup, frameDepth * 0.56, totalH, jambThick, frameMat, outDir * (frameDepth * 0.22), totalH / 2, -totalW / 2 + jambThick / 2);
  addBox(frameGroup, frameDepth * 0.56, totalH, jambThick, frameMat, outDir * (frameDepth * 0.22), totalH / 2, totalW / 2 - jambThick / 2);
  // Interior pocket trim jambs behind the sliding track plane.
  addBox(frameGroup, frameDepth * 0.34, totalH, jambThick * 0.72, frameMat, inDir * (frameDepth * 0.42), totalH / 2, -totalW / 2 + jambThick / 2);
  addBox(frameGroup, frameDepth * 0.34, totalH, jambThick * 0.72, frameMat, inDir * (frameDepth * 0.42), totalH / 2, totalW / 2 - jambThick / 2);

  // Top perimeter header.
  addBox(frameGroup, frameDepth, headThick, totalW, frameMat, 0, totalH - headThick / 2, 0);

  // Exterior sleek architectural casing trim facing the veranda.
  const trimW = jambThick * 0.62;
  const trimD = frameDepth * 0.26;
  const extFaceX = outDir * (frameDepth / 2 + trimD / 2 - 0.02);
  addBox(frameGroup, trimD, totalH + trimW * 0.35, trimW, frameMat, extFaceX, totalH / 2, -totalW / 2 - trimW * 0.22);
  addBox(frameGroup, trimD, totalH + trimW * 0.35, trimW, frameMat, extFaceX, totalH / 2, totalW / 2 + trimW * 0.22);
  addBox(frameGroup, trimD, trimW * 1.1, totalW + trimW * 1.5, frameMat, extFaceX, totalH + trimW * 0.18, 0);

  // Overhead automatic sliding-door operator housing & brushed-chrome sliding track rail.
  const operatorBarY = sillHeight + doorClearH + operatorBarH / 2;
  addBox(frameGroup, frameDepth * 1.06, operatorBarH, totalW, frameMat, 0, operatorBarY, 0);
  // Polished stainless faceplate strip along the exterior operator fascia.
  addBox(frameGroup, trimD * 0.35, operatorBarH * 0.24, innerW, chromeMat, outDir * (frameDepth * 0.54), operatorBarY - operatorBarH * 0.28, 0);
  // Concealed/visible machined overhead sliding track rail running across the full header span.
  const trackRailY = sillHeight + doorClearH + operatorBarH * 0.08;
  addBox(frameGroup, leafThick * 0.85, operatorBarH * 0.22, innerW, chromeMat, trackPlaneX, trackRailY, 0);
  addBox(frameGroup, leafThick * 0.42, operatorBarH * 0.12, innerW, rubberMat, trackPlaneX, trackRailY - operatorBarH * 0.12, 0);

  // Centered exterior infrared motion sensor bar + subtle status LED on the automatic operator header.
  const sensorX = outDir * (frameDepth * 0.55 + totalW * 0.018);
  const sensorW = totalW * 0.19;
  const sensorH = operatorBarH * 0.36;
  const sensorD = totalW * 0.036;
  addBox(frameGroup, sensorD, sensorH, sensorW, rubberMat, sensorX, operatorBarY + operatorBarH * 0.06, 0);
  addBox(frameGroup, sensorD * 0.3, sensorH * 0.36, sensorW * 0.78, frameMat, sensorX + outDir * (sensorD * 0.45), operatorBarY + operatorBarH * 0.04, 0);
  addBox(frameGroup, sensorD * 0.35, sensorH * 0.22, sensorW * 0.08, sensorLedMat, sensorX + outDir * (sensorD * 0.48), operatorBarY + operatorBarH * 0.04, sensorW * 0.3, { cast: false, receive: false });

  // Slim architectural overhead entrance light bar integrated above the operator housing.
  const sconceX = outDir * (frameDepth * 0.54 + totalW * 0.016);
  const sconceY = operatorBarY + operatorBarH * 0.5 + headThick * 0.18;
  addBox(frameGroup, totalW * 0.03, headThick * 0.32, totalW * 0.42, chromeMat, sconceX, sconceY + headThick * 0.12, 0);
  addBox(frameGroup, totalW * 0.026, headThick * 0.24, totalW * 0.38, sconceGlowMat, sconceX, sconceY - headThick * 0.06, 0, { cast: false, receive: false });

  // Upper reflective architectural glass transom + slim metallic center mullion & glazing beads.
  const transomCenterY = operatorBarY + operatorBarH / 2 + transomH / 2;
  addBox(frameGroup, leafThick * 0.26, transomH - 0.05, innerW - 0.06, transomGlassMat, 0, transomCenterY, 0, { cast: false, receive: false });
  addBox(frameGroup, frameDepth * 0.56, transomH, jambThick * 0.38, frameMat, 0, transomCenterY, 0);
  addBox(frameGroup, frameDepth * 0.48, headThick * 0.28, innerW, frameMat, 0, operatorBarY + operatorBarH / 2 + headThick * 0.14, 0);
  addBox(frameGroup, frameDepth * 0.48, headThick * 0.28, innerW, frameMat, 0, totalH - headThick - headThick * 0.14, 0);

  // Brushed-aluminum threshold sill plate + recessed dual floor sliding guide tracks.
  addBox(frameGroup, frameDepth * 1.36, sillHeight, totalW + trimW * 0.5, sillMat, outDir * frameDepth * 0.04, sillHeight / 2, 0, { cast: false, receive: true });
  // Machined sliding door floor guide rails aligned directly under trackPlaneX.
  addBox(frameGroup, leafThick * 0.95, sillHeight * 0.34, innerW, chromeMat, trackPlaneX, sillHeight + sillHeight * 0.08, 0, { cast: false, receive: true });
  addBox(frameGroup, leafThick * 0.36, sillHeight * 0.4, innerW, rubberMat, trackPlaneX, sillHeight + sillHeight * 0.12, 0, { cast: false, receive: false });
  // Exterior non-slip threshold grip strip.
  addBox(frameGroup, frameDepth * 0.28, sillHeight * 0.28, innerW, rubberMat, outDir * frameDepth * 0.34, sillHeight + sillHeight * 0.06, 0, { cast: false, receive: true });

  // --- 2. Bi-Parting Reflective Glass Sliding Door Leaves ---
  function buildSlidingLeaf(dirZ, includeAstragal) {
    // dirZ = +1 for left leaf (extends locally 0 -> +leafW), -1 for right leaf (0 -> -leafW).
    const leaf = new THREE.Group();
    leaf.name = dirZ > 0 ? 'clinic-sliding-leaf-left' : 'clinic-sliding-leaf-right';
    const closedZ = -dirZ * (innerW / 2);
    leaf.position.set(trackPlaneX, sillHeight + leafBottomClear, closedZ);

    const midZ = dirZ * (leafW / 2);
    // Slim modern commercial aluminum perimeter stiles & rails maximizing reflective glass area.
    const stileW = leafW * 0.082;
    const topRailH = leafH * 0.068;
    const bottomRailH = leafH * 0.095;
    const glassH = leafH - topRailH - bottomRailH;
    const innerSpanW = leafW - stileW * 2;

    const outerStileZ = dirZ * (stileW / 2);
    const meetStileZ = dirZ * (leafW - stileW / 2);

    // Slim anodized vertical stiles & horizontal top/bottom rails.
    addBox(leaf, leafThick, leafH, stileW, frameMat, 0, leafH / 2, outerStileZ);
    addBox(leaf, leafThick, leafH, stileW, frameMat, 0, leafH / 2, meetStileZ);
    addBox(leaf, leafThick, bottomRailH, innerSpanW, frameMat, 0, bottomRailH / 2, midZ);
    addBox(leaf, leafThick, topRailH, innerSpanW, frameMat, 0, leafH - topRailH / 2, midZ);

    // Full-height highly reflective mirror-tinted glass pane spanning between the slim stiles.
    const glassCenterY = bottomRailH + glassH / 2;
    addBox(leaf, leafThick * 0.32, glassH, innerSpanW, reflectiveGlassMat, 0, glassCenterY, midZ, { cast: false, receive: false });

    // Delicate brushed-chrome glazing beads framing the reflective glass on both faces.
    const beadT = leafThick * 0.14;
    const beadW = Math.max(0.08, stileW * 0.24);
    for (const faceSign of [-1, 1]) {
      const bx = faceSign * (leafThick * 0.36);
      addBox(leaf, beadT, beadW, innerSpanW, chromeMat, bx, bottomRailH + beadW * 0.5, midZ);
      addBox(leaf, beadT, beadW, innerSpanW, chromeMat, bx, leafH - topRailH - beadW * 0.5, midZ);
      addBox(leaf, beadT, glassH, beadW, chromeMat, bx, glassCenterY, dirZ * (stileW + beadW * 0.5));
      addBox(leaf, beadT, glassH, beadW, chromeMat, bx, glassCenterY, dirZ * (leafW - stileW - beadW * 0.5));
    }

    // Subtle horizontal brushed-chrome mid-height architectural rail accent strip on the glass.
    const accentY = bottomRailH + glassH * 0.48;
    addBox(leaf, leafThick * 0.44, Math.max(0.09, leafH * 0.008), innerSpanW, chromeMat, 0, accentY, midZ);

    // Low-profile brushed-steel kickplate along both faces of the bottom rail.
    const kickH = bottomRailH * 0.68;
    const kickThick = Math.max(0.03, leafThick * 0.08);
    for (const faceSign of [-1, 1]) {
      addBox(leaf, kickThick, kickH, leafW * 0.94, chromeMat, faceSign * (leafThick / 2 + kickThick / 2), kickH / 2 + leafH * 0.008, midZ, { cast: false, receive: true });
    }

    // Dual overhead roller carriage hanger brackets connecting the sliding leaf top rail into the overhead track.
    const hangerH = leafBottomClear * 1.8 + topRailH * 0.35;
    const hangerW = leafW * 0.14;
    for (const frac of [0.22, 0.78]) {
      const hz = dirZ * (leafW * frac);
      addBox(leaf, leafThick * 0.68, hangerH, hangerW, chromeMat, 0, leafH + hangerH * 0.25, hz);
      addCyl(leaf, hangerH * 0.28, hangerH * 0.28, leafThick * 0.85, 10, rubberMat, 0, leafH + hangerH * 0.48, hz, 0, Math.PI / 2);
    }

    // Bottom floor-guide shoe & brush weatherseal sweep riding inside the floor track groove.
    addBox(leaf, leafThick * 0.44, leafBottomClear * 1.15, leafW * 0.98, rubberMat, 0, -leafBottomClear * 0.35, midZ, { cast: false, receive: false });
    addBox(leaf, leafThick * 0.34, leafBottomClear * 1.35, leafW * 0.16, chromeMat, 0, -leafBottomClear * 0.45, dirZ * (leafW * 0.18));

    // Sleek full-length brushed-chrome vertical tubular sliding-door pull bars on exterior & interior faces.
    const handleZ = dirZ * (leafW - stileW * 0.62);
    const handleCenterY = leafH * 0.48;
    const handleLen = leafH * 0.34;
    const handleRad = Math.max(0.085, leafThick * 0.18);
    const standoffLen = Math.max(0.28, leafThick * 0.78);
    for (const faceSign of [-1, 1]) {
      const faceX = faceSign * (leafThick / 2);
      const barX = faceX + faceSign * standoffLen;
      // Vertical brushed-chrome tubular pull handle.
      addCyl(leaf, handleRad, handleRad, handleLen, 14, chromeMat, barX, handleCenterY, handleZ);
      // Top & bottom machined handle end caps.
      addCyl(leaf, handleRad * 1.04, handleRad * 1.04, handleRad * 0.55, 12, chromeMat, barX, handleCenterY + handleLen / 2, handleZ);
      addCyl(leaf, handleRad * 1.04, handleRad * 1.04, handleRad * 0.55, 12, chromeMat, barX, handleCenterY - handleLen / 2, handleZ);
      // Upper & lower cylindrical standoffs + flush circular rosette collars.
      for (const offset of [-handleLen * 0.38, handleLen * 0.38]) {
        addCyl(leaf, handleRad * 0.68, handleRad * 0.68, standoffLen, 10, chromeMat, faceX + faceSign * (standoffLen / 2), handleCenterY + offset, handleZ, 0, Math.PI / 2);
        addCyl(leaf, handleRad * 1.48, handleRad * 1.48, kickThick * 1.6, 12, chromeMat, faceX + faceSign * (kickThick * 0.9), handleCenterY + offset, handleZ, 0, Math.PI / 2);
      }
    }

    // Vertical rubber-and-chrome meeting-edge interlock astragal sealing the center seam when closed.
    if (includeAstragal) {
      addBox(leaf, leafThick * 1.08, leafH * 0.995, leafGap * 1.8, chromeMat, outDir * (leafThick * 0.03), leafH / 2, dirZ * (leafW + leafGap * 0.2));
      addBox(leaf, leafThick * 0.48, leafH * 0.995, leafGap * 1.4, rubberMat, 0, leafH / 2, dirZ * (leafW + leafGap * 0.35));
    }

    root.add(leaf);
    return { leaf, closedZ };
  }

  const left = buildSlidingLeaf(1, false);
  const right = buildSlidingLeaf(-1, true);
  const leftPivot = left.leaf;
  const rightPivot = right.leaf;

  const MAX_SLIDE_DISTANCE = leafW * 0.9;
  let currentOpen = 0;

  function setOpen(open, { rattle = 0 } = {}) {
    const clamped = Math.max(0, Math.min(1, Number(open) || 0));
    currentOpen = clamped;
    const rattleShift = Math.abs(Number(rattle) || 0) * leafW * 0.35;
    const slideOffset = Math.min(MAX_SLIDE_DISTANCE, clamped * MAX_SLIDE_DISTANCE + rattleShift);
    // Both reflective glass leaves slide symmetrically outward along Z into the side wall pockets.
    leftPivot.position.z = left.closedZ - slideOffset;
    rightPivot.position.z = right.closedZ + slideOffset;
    leftPivot.rotation.y = 0;
    rightPivot.rotation.y = 0;
  }

  function setPower(lit = true) {
    const active = Boolean(lit);
    reflectiveGlassMat.emissiveIntensity = active ? 0.14 : 0.01;
    transomGlassMat.emissiveIntensity = active ? 0.18 : 0.01;
    sconceGlowMat.emissiveIntensity = active ? 1.35 : 0.04;
    sensorLedMat.emissiveIntensity = active ? 1.4 : 0.02;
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
    leftLeaf: leftPivot,
    rightLeaf: rightPivot,
    sliding: true,
    setOpen,
    setPower,
    dispose,
    get open() { return currentOpen; },
  };
}
