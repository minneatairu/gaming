// Playful "Ring Around the Rosie" Cupid encirclement controller.
// Cupids converge around Venus (especially as she nears a golden ball),
// lock into a rotating linked ring wall that blocks walking escape,
// and scatter playfully when Venus jumps out over the circle.

const INTERCEPT_ANNOUNCED_RANGE = 78;
const INTERCEPT_ANY_BALL_RANGE = 56;
const INTERCEPT_ABORT_RANGE = 94;
const HARASS_RANGE = 125;
const PROACTIVE_GUARD_RANGE = 180;
const ITEM_RING_CLEARANCE = 24;
const PROACTIVE_INTERCEPT_ITEM_CHANCE = 0.45;
const DEFENDED_BALL_GRACE = 5.5;
const CONVERGE_TIMEOUT = 14;
const ITEM_CONVERGE_TIMEOUT = 16;
const MAX_ENCIRCLE_DURATION = 22;
const MAX_ITEM_GUARD_DURATION = 20;
const SCATTER_DURATION = 1.35;
const ORBIT_ANGULAR_SPEED = 1.22; // rad/s (~5.15s per joyful revolution)
const RING_WALL_HEIGHT = 7.4; // world units: blocks walking, cleanly cleared by jumping
const RING_RIBBON_HEIGHT = 4.35;
const SPARKLE_COUNT = 44;
const HEART_SKY_HEIGHT = 76;
const LEVITATION_MOTE_COUNT = 26;
const RIBBON_SEGMENTS_PER_ARC = 10;
const MIN_CUPID_SPACING = 10.6; // world units center-to-center so Cupids never squeeze together
const MAX_RING_GUARDS = 4;
const MAX_ITEM_BLOCKERS = 3;
const ITEM_GUARD_FRONT_DIST = 9.0;
const ITEM_GUARD_SPACING = 10.4;
const PREFERRED_MIN_RING_GUARDS = 3;
const MIN_RING_GUARDS = 2;
const SPACE_PROBE_COUNT = 24;

function normalizeAngle(a) {
  return Math.atan2(Math.sin(a), Math.cos(a));
}

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

function deriveCupidPalette(colorHex = 0xff7700) {
  const hex = typeof colorHex === 'number' ? colorHex : 0xff7700;
  const r = (hex >> 16) & 255;
  const g = (hex >> 8) & 255;
  const b = hex & 255;

  const mix = (tr, tg, tb, t) => ({
    r: Math.round(r + (tr - r) * t),
    g: Math.round(g + (tg - g) * t),
    b: Math.round(b + (tb - b) * t),
  });
  const toRgb = ({ r: cr, g: cg, b: cb }) => `${cr}, ${cg}, ${cb}`;
  const toHex = ({ r: cr, g: cg, b: cb }) => (cr << 16) | (cg << 8) | cb;

  const base = { r, g, b };
  const deep = mix(10, 6, 4, 0.86);
  const dark = mix(0, 0, 0, 0.28);
  const mid = mix(255, 255, 255, 0.22);
  const light = mix(255, 255, 255, 0.48);
  const pale = mix(255, 255, 255, 0.74);
  const highlight = mix(255, 255, 255, 0.90);

  return {
    baseHex: hex,
    midHex: toHex(mid),
    lightHex: toHex(light),
    paleHex: toHex(pale),
    baseRgb: toRgb(base),
    deepRgb: toRgb(deep),
    darkRgb: toRgb(dark),
    midRgb: toRgb(mid),
    lightRgb: toRgb(light),
    paleRgb: toRgb(pale),
    highlightRgb: toRgb(highlight),
  };
}

function createCupidHeartTexture(THREE) {
  if (typeof document === 'undefined') return null;
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  ctx.clearRect(0, 0, size, size);
  ctx.save();

  // Draw a plump, symmetrical pink Cupid heart regardless of the active Cupid color.
  const cx = size * 0.5;
  ctx.beginPath();
  ctx.moveTo(cx, size * 0.84);
  ctx.bezierCurveTo(size * 0.14, size * 0.58, size * 0.10, size * 0.24, size * 0.32, size * 0.19);
  ctx.bezierCurveTo(size * 0.43, size * 0.16, cx, size * 0.25, cx, size * 0.35);
  ctx.bezierCurveTo(cx, size * 0.25, size * 0.57, size * 0.16, size * 0.68, size * 0.19);
  ctx.bezierCurveTo(size * 0.90, size * 0.24, size * 0.86, size * 0.58, cx, size * 0.84);
  ctx.closePath();

  const fill = ctx.createRadialGradient(size * 0.38, size * 0.32, size * 0.04, cx, size * 0.48, size * 0.42);
  fill.addColorStop(0, 'rgb(255, 214, 236)');
  fill.addColorStop(0.38, 'rgb(255, 88, 174)');
  fill.addColorStop(1, 'rgb(212, 34, 122)');

  ctx.shadowColor = 'rgba(255, 88, 174, 0.72)';
  ctx.shadowBlur = 12;
  ctx.fillStyle = fill;
  ctx.fill();

  // Soft glossy highlight on the upper-left lobe for clear readability against the sky.
  ctx.shadowBlur = 0;
  ctx.fillStyle = 'rgba(255, 240, 248, 0.68)';
  ctx.beginPath();
  ctx.ellipse(size * 0.35, size * 0.33, size * 0.08, size * 0.045, -0.55, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

function createLevitationShadowTexture(THREE, palette) {
  if (typeof document === 'undefined') return null;
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const cx = size / 2;
  const cy = size / 2;
  ctx.clearRect(0, 0, size, size);

  const grad = ctx.createRadialGradient(cx, cy, size * 0.04, cx, cy, size * 0.46);
  grad.addColorStop(0, `rgba(${palette.deepRgb}, 0.86)`);
  grad.addColorStop(0.38, `rgba(${palette.deepRgb}, 0.68)`);
  grad.addColorStop(0.72, `rgba(${palette.darkRgb}, 0.22)`);
  grad.addColorStop(1, `rgba(${palette.deepRgb}, 0)`);
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(cx, cy, size * 0.48, 0, Math.PI * 2);
  ctx.fill();

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

function createLevitationGlowTexture(THREE, palette) {
  if (typeof document === 'undefined') return null;
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const cx = size / 2;
  const cy = size / 2;
  ctx.clearRect(0, 0, size, size);

  // Soft diffuse ground glow beneath Venus matched to the Cupid color (no dashed rings)
  const core = ctx.createRadialGradient(cx, cy, size * 0.04, cx, cy, size * 0.48);
  core.addColorStop(0, `rgba(${palette.paleRgb}, 0.34)`);
  core.addColorStop(0.35, `rgba(${palette.lightRgb}, 0.20)`);
  core.addColorStop(0.72, `rgba(${palette.baseRgb}, 0.09)`);
  core.addColorStop(1, `rgba(${palette.baseRgb}, 0)`);
  ctx.fillStyle = core;
  ctx.beginPath();
  ctx.arc(cx, cy, size * 0.48, 0, Math.PI * 2);
  ctx.fill();

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

function createLevitationVeilTexture(THREE, palette) {
  if (typeof document === 'undefined') return null;
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  ctx.clearRect(0, 0, size, size);

  // Soft vertical ethereal streaks in Cupid's hue fading cleanly to zero at both top and bottom edges
  const streaks = [
    { x: 0.08, w: 0.09, alpha: 0.28 },
    { x: 0.24, w: 0.13, alpha: 0.36 },
    { x: 0.41, w: 0.08, alpha: 0.24 },
    { x: 0.57, w: 0.14, alpha: 0.38 },
    { x: 0.74, w: 0.10, alpha: 0.30 },
    { x: 0.90, w: 0.11, alpha: 0.26 },
  ];
  for (const s of streaks) {
    const gx = s.x * size;
    const gw = s.w * size;
    const hGrad = ctx.createLinearGradient(gx - gw, 0, gx + gw, 0);
    hGrad.addColorStop(0, `rgba(${palette.baseRgb}, 0)`);
    hGrad.addColorStop(0.5, `rgba(${palette.lightRgb}, ${s.alpha})`);
    hGrad.addColorStop(1, `rgba(${palette.baseRgb}, 0)`);
    ctx.fillStyle = hGrad;
    ctx.fillRect(gx - gw, 0, gw * 2, size);
  }

  // Mask vertically so top and bottom edges taper softly to complete transparency
  ctx.globalCompositeOperation = 'destination-in';
  const vMask = ctx.createLinearGradient(0, 0, 0, size);
  vMask.addColorStop(0, 'rgba(255, 255, 255, 0)');
  vMask.addColorStop(0.18, 'rgba(255, 255, 255, 0.52)');
  vMask.addColorStop(0.58, 'rgba(255, 255, 255, 0.92)');
  vMask.addColorStop(0.86, 'rgba(255, 255, 255, 0.55)');
  vMask.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = vMask;
  ctx.fillRect(0, 0, size, size);
  ctx.globalCompositeOperation = 'source-over';

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.ClampToEdgeWrapping;
  return texture;
}

function createSpectralMoteTexture(THREE, palette) {
  if (typeof document === 'undefined') return null;
  const size = 64;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const cx = size / 2;
  const cy = size / 2;
  ctx.clearRect(0, 0, size, size);

  const grad = ctx.createRadialGradient(cx, cy, 1, cx, cy, size * 0.46);
  grad.addColorStop(0, `rgba(${palette.highlightRgb}, 1)`);
  grad.addColorStop(0.28, `rgba(${palette.lightRgb}, 0.84)`);
  grad.addColorStop(0.62, `rgba(${palette.baseRgb}, 0.30)`);
  grad.addColorStop(1, `rgba(${palette.baseRgb}, 0)`);
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(cx, cy, size * 0.48, 0, Math.PI * 2);
  ctx.fill();

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

function createRingVisuals(THREE, world, colorHex) {
  if (!THREE || !world) return null;

  const palette = deriveCupidPalette(colorHex);

  const group = new THREE.Group();
  group.visible = false;
  world.add(group);

  // 1. Scalloped catenary garland / linked-hands glowing ribbon between Cupids
  const maxRibbonPoints = 8 * RIBBON_SEGMENTS_PER_ARC + 1;
  const ribbonPositions = new Float32Array(maxRibbonPoints * 3);
  const ribbonGeo = new THREE.BufferGeometry();
  ribbonGeo.setAttribute('position', new THREE.BufferAttribute(ribbonPositions, 3));
  ribbonGeo.setDrawRange(0, 0);

  const ribbonMat = new THREE.LineBasicMaterial({
    color: palette.baseHex,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    toneMapped: false,
  });
  const ribbonLine = new THREE.Line(ribbonGeo, ribbonMat);
  ribbonLine.frustumCulled = false;
  group.add(ribbonLine);

  // Second slightly higher pale Cupid-tinted accent thread for depth
  const accentPositions = new Float32Array(maxRibbonPoints * 3);
  const accentGeo = new THREE.BufferGeometry();
  accentGeo.setAttribute('position', new THREE.BufferAttribute(accentPositions, 3));
  accentGeo.setDrawRange(0, 0);
  const accentMat = new THREE.LineBasicMaterial({
    color: palette.paleHex,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    toneMapped: false,
  });
  const accentLine = new THREE.Line(accentGeo, accentMat);
  accentLine.frustumCulled = false;
  group.add(accentLine);

  // 2. Pink hearts drifting high up into the sky from the encircling ring
  const heartTex = createCupidHeartTexture(THREE);
  const sparklePositions = new Float32Array(SPARKLE_COUNT * 3);
  const sparkleSeeds = Array.from({ length: SPARKLE_COUNT }, (_, i) => ({
    angle: (i / SPARKLE_COUNT) * Math.PI * 2,
    phase: (i * 0.37) % 1,
    speed: 0.11 + (i % 5) * 0.026,
    radialJitter: ((i % 7) - 3) * 0.45,
    maxHeight: HEART_SKY_HEIGHT + (i % 4) * 8,
    skyOutward: 2.2 + (i % 6) * 1.15,
    driftSpin: (i % 2 === 0 ? 1 : -1) * (0.45 + (i % 4) * 0.18),
  }));
  const sparkleGeo = new THREE.BufferGeometry();
  sparkleGeo.setAttribute('position', new THREE.BufferAttribute(sparklePositions, 3));
  const sparkleMat = new THREE.PointsMaterial({
    map: heartTex,
    color: 0xffffff,
    size: 2.65,
    sizeAttenuation: true,
    transparent: true,
    alphaTest: 0.04,
    opacity: 0,
    blending: THREE.NormalBlending,
    depthWrite: false,
    toneMapped: false,
  });
  const sparkles = new THREE.Points(sparkleGeo, sparkleMat);
  sparkles.frustumCulled = false;
  group.add(sparkles);

  // 4. Mysterious supernatural levitation aura anchored beneath/around Venus when she is encircled
  const levitationGroup = new THREE.Group();
  levitationGroup.visible = false;
  world.add(levitationGroup);

  const shadowTex = createLevitationShadowTexture(THREE, palette);
  const shadowGeo = new THREE.PlaneGeometry(2, 2);
  shadowGeo.rotateX(-Math.PI / 2);
  const shadowMat = new THREE.MeshBasicMaterial({
    map: shadowTex,
    color: 0xffffff,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const shadowMesh = new THREE.Mesh(shadowGeo, shadowMat);
  shadowMesh.renderOrder = 1;
  levitationGroup.add(shadowMesh);

  const glowTex = createLevitationGlowTexture(THREE, palette);
  const glowGeo = new THREE.PlaneGeometry(2, 2);
  glowGeo.rotateX(-Math.PI / 2);
  const glowMat = new THREE.MeshBasicMaterial({
    map: glowTex,
    color: 0xffffff,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
    toneMapped: false,
  });
  const glowMesh = new THREE.Mesh(glowGeo, glowMat);
  glowMesh.renderOrder = 2;
  levitationGroup.add(glowMesh);

  const veilTex = createLevitationVeilTexture(THREE, palette);
  const veilGeo = new THREE.CylinderGeometry(0.76, 1.04, 12.2, 32, 1, true);
  const veilMat = new THREE.MeshBasicMaterial({
    map: veilTex,
    color: palette.lightHex,
    transparent: true,
    opacity: 0,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    toneMapped: false,
  });
  const veilMesh = new THREE.Mesh(veilGeo, veilMat);
  veilMesh.renderOrder = 3;
  levitationGroup.add(veilMesh);

  // Unit-radius torus scaled to auraRadius so luminous rings orbit around Venus's hovering body
  const haloGeo = new THREE.TorusGeometry(1, 0.022, 10, 64);
  const haloMaterials = [
    new THREE.MeshBasicMaterial({
      color: palette.midHex,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
    }),
    new THREE.MeshBasicMaterial({
      color: palette.paleHex,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
    }),
    new THREE.MeshBasicMaterial({
      color: palette.lightHex,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
    }),
  ];
  const haloMeshes = haloMaterials.map((mat) => {
    const mesh = new THREE.Mesh(haloGeo, mat);
    mesh.rotation.x = Math.PI / 2;
    mesh.renderOrder = 3;
    levitationGroup.add(mesh);
    return mesh;
  });

  const moteTex = createSpectralMoteTexture(THREE, palette);
  const motePositions = new Float32Array(LEVITATION_MOTE_COUNT * 3);
  const moteSeeds = Array.from({ length: LEVITATION_MOTE_COUNT }, (_, i) => ({
    angle: (i / LEVITATION_MOTE_COUNT) * Math.PI * 2,
    phase: (i * 0.41) % 1,
    speed: 0.24 + (i % 5) * 0.065,
    radiusFactor: 0.72 + (i % 6) * 0.085,
    swirlDir: i % 2 === 0 ? 1 : -1,
  }));
  const moteGeo = new THREE.BufferGeometry();
  moteGeo.setAttribute('position', new THREE.BufferAttribute(motePositions, 3));
  const moteMat = new THREE.PointsMaterial({
    map: moteTex,
    color: 0xffffff,
    size: 1.35,
    sizeAttenuation: true,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    toneMapped: false,
  });
  const motes = new THREE.Points(moteGeo, moteMat);
  motes.frustumCulled = false;
  motes.renderOrder = 4;
  levitationGroup.add(motes);

  const underLight = typeof THREE.PointLight === 'function'
    ? new THREE.PointLight(palette.midHex, 0, 22, 1.8)
    : null;
  if (underLight) levitationGroup.add(underLight);

  let visualAlpha = 0;
  let levitationAlpha = 0;
  let lastAuraX = 0;
  let lastAuraZ = 0;

  function updateVisuals({ active, phase, mode = 'venus', cx, cz, groundY, radius, orbitPhase, ringTime, ringGuards, reducedMotion, dt, showVisuals, venusPos = null, venusLevitation = 0 }) {
    const targetAlpha = (active && showVisuals && phase === 'encircling' && mode === 'venus' && ringGuards.length >= MIN_RING_GUARDS) ? 1 : 0;
    const rate = targetAlpha > visualAlpha ? 7.5 : 9.5;
    visualAlpha += (targetAlpha - visualAlpha) * (1 - Math.exp(-rate * dt));
    const showRing = visualAlpha >= 0.01 || targetAlpha > 0;
    if (!showRing) {
      visualAlpha = 0;
      group.visible = false;
    } else {
      group.visible = true;
    }

    const levitationTarget = (active && showVisuals && phase === 'encircling' && mode === 'venus' && ringGuards.length >= MIN_RING_GUARDS) ? 1 : 0;
    const levRate = levitationTarget > levitationAlpha ? 4.2 : 8.5;
    levitationAlpha += (levitationTarget - levitationAlpha) * (1 - Math.exp(-levRate * dt));
    if (levitationAlpha < 0.01 && levitationTarget === 0) {
      levitationAlpha = 0;
      levitationGroup.visible = false;
      if (underLight) underLight.intensity = 0;
    } else {
      levitationGroup.visible = true;
      const vx = venusPos ? venusPos.x : (levitationTarget > 0 ? cx : lastAuraX);
      const vz = venusPos ? venusPos.z : (levitationTarget > 0 ? cz : lastAuraZ);
      lastAuraX = vx;
      lastAuraZ = vz;
      const lift = Math.max(0, venusLevitation || 0);
      const liftRatio = clamp(lift / 3.2, 0, 1.2);
      const breathe = reducedMotion ? 1 : 1 + Math.sin(ringTime * 2.15) * 0.06;

      const auraRadius = clamp((radius || 10.6) * 0.56, 5.4, 9.2);

      // Detached ground shadow pool widens and softens slightly as Venus rises higher
      shadowMesh.position.set(vx, groundY + 0.06, vz);
      shadowMesh.scale.setScalar(2.85 + liftRatio * 0.78);
      shadowMat.opacity = levitationAlpha * (0.74 - liftRatio * 0.14);

      // Soft diffuse ambient glow pool beneath her detached shadow
      glowMesh.position.set(vx, groundY + 0.12, vz);
      glowMesh.scale.setScalar((auraRadius * 1.12) * breathe);
      glowMat.opacity = levitationAlpha * (0.58 + (reducedMotion ? 0 : Math.sin(ringTime * 2.4) * 0.08));

      // Translucent spectral updraft veil wrapping around her floating silhouette
      veilMesh.position.set(vx, groundY + lift + 5.6, vz);
      veilMesh.scale.set(auraRadius, 1, auraRadius);
      veilMesh.rotation.y = reducedMotion ? 0 : -ringTime * 0.46;
      veilMat.opacity = levitationAlpha * (reducedMotion ? 0.18 : 0.24 + Math.sin(ringTime * 2.4) * 0.05);

      // Luminous 3D levitation circles orbiting around Venus's hovering body (waist, torso & shoulders)
      {
        const centerHalo = haloMeshes[0];
        const centerMat = haloMaterials[0];
        centerHalo.position.set(
          vx,
          groundY + lift + 5.2 + (reducedMotion ? 0 : Math.sin(ringTime * 1.9) * 0.75),
          vz,
        );
        centerHalo.scale.setScalar(auraRadius * breathe);
        centerHalo.rotation.x = Math.PI / 2 + (reducedMotion ? 0.12 : Math.sin(ringTime * 1.15) * 0.22);
        centerHalo.rotation.y = reducedMotion ? -0.1 : Math.cos(ringTime * 0.95) * 0.18;
        centerHalo.rotation.z = reducedMotion ? 0 : ringTime * 0.55;
        centerMat.opacity = levitationAlpha * (0.78 + (reducedMotion ? 0 : Math.sin(ringTime * 2.5) * 0.1));

        for (let i = 1; i < haloMeshes.length; i++) {
          const halo = haloMeshes[i];
          const mat = haloMaterials[i];
          const offset = (i - 1) * 0.5;
          const cycle = reducedMotion ? (0.26 + (i - 1) * 0.44) : (ringTime * 0.28 + offset) % 1;
          const envelope = Math.sin(cycle * Math.PI);
          const haloY = groundY + lift + 1.2 + cycle * 9.6;
          const haloScale = auraRadius * (i === 1 ? (1.08 - cycle * 0.16) : (0.94 + envelope * 0.16));
          halo.position.set(vx, haloY, vz);
          halo.scale.setScalar(haloScale);
          halo.rotation.x = Math.PI / 2 + (reducedMotion ? (i === 1 ? -0.14 : 0.16) : Math.sin(ringTime * 1.35 + i * 2.1) * 0.24);
          halo.rotation.y = reducedMotion ? (i === 1 ? 0.12 : -0.14) : Math.cos(ringTime * 1.1 + i * 1.6) * 0.20;
          halo.rotation.z = reducedMotion ? 0 : ringTime * (i === 1 ? -0.62 : 0.48);
          mat.opacity = levitationAlpha * (0.22 + envelope * 0.66);
        }
      }

      // Spiraling upward spectral motes floating around Venus's levitating body
      if (!reducedMotion) {
        motes.visible = true;
        for (let i = 0; i < LEVITATION_MOTE_COUNT; i++) {
          const seed = moteSeeds[i];
          const cycle = (seed.phase + ringTime * seed.speed) % 1;
          const swirlAngle = seed.angle + ringTime * 0.85 * seed.swirlDir + cycle * 2.4;
          const radial = auraRadius * seed.radiusFactor * (1.04 - cycle * 0.16) + Math.sin(ringTime * 2.2 + i) * 0.35;
          motePositions[i * 3] = vx + Math.cos(swirlAngle) * radial;
          motePositions[i * 3 + 1] = groundY + 0.8 + cycle * (lift + 10.6);
          motePositions[i * 3 + 2] = vz + Math.sin(swirlAngle) * radial;
        }
        moteGeo.attributes.position.needsUpdate = true;
        moteMat.opacity = levitationAlpha * 0.84;
      } else {
        motes.visible = false;
      }

      // Cupid-tinted under-glow illuminating the undersides of her floating shoes and legs
      if (underLight) {
        underLight.position.set(vx, groundY + 1.35 + lift * 0.2, vz);
        const lightPulse = reducedMotion ? 1 : 1 + Math.sin(ringTime * 2.7) * 0.18;
        underLight.intensity = levitationAlpha * 2.8 * lightPulse;
      }
    }

    if (!showRing) return;

    // Ribbon connecting adjacent Cupids in catenary arcs (like linked hands)
    const count = Math.min(ringGuards.length, 8);
    if (count >= MIN_RING_GUARDS) {
      let ptr = 0;
      if (count === 2) {
        // Bow the two ribbon arcs smoothly around the ring perimeter so they never cut across Venus.
        const a = ringGuards[0].model.position;
        const b = ringGuards[1].model.position;
        const aY = groundY + RING_RIBBON_HEIGHT + (ringGuards[0].encircleHop || 0) * 0.7;
        const bY = groundY + RING_RIBBON_HEIGHT + (ringGuards[1].encircleHop || 0) * 0.7;
        const angA = Math.atan2(a.z - cz, a.x - cx);
        const angB = Math.atan2(b.z - cz, b.x - cx);
        const rA = Math.max(4, Math.hypot(a.x - cx, a.z - cz));
        const rB = Math.max(4, Math.hypot(b.x - cx, b.z - cz));
        const ccwDelta = ((angB - angA) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) || Math.PI;
        const cwDelta = Math.PI * 2 - ccwDelta;
        const halfArcs = [
          { startAng: angA, sweep: ccwDelta, startR: rA, endR: rB, startY: aY, endY: bY, idx: 0 },
          { startAng: angB, sweep: cwDelta, startR: rB, endR: rA, startY: bY, endY: aY, idx: 1 },
        ];
        for (const arc of halfArcs) {
          for (let s = 0; s < RIBBON_SEGMENTS_PER_ARC; s++) {
            const t = s / RIBBON_SEGMENTS_PER_ARC;
            const theta = arc.startAng + arc.sweep * t;
            const rr = arc.startR + (arc.endR - arc.startR) * t;
            const sag = Math.sin(t * Math.PI) * (reducedMotion ? 0.5 : 0.65 + Math.sin(ringTime * 5.2 + arc.idx) * 0.2);
            const x = cx + Math.cos(theta) * rr;
            const z = cz + Math.sin(theta) * rr;
            const y = arc.startY + (arc.endY - arc.startY) * t - sag;
            ribbonPositions[ptr * 3] = x;
            ribbonPositions[ptr * 3 + 1] = y;
            ribbonPositions[ptr * 3 + 2] = z;
            accentPositions[ptr * 3] = x;
            accentPositions[ptr * 3 + 1] = y + 0.45;
            accentPositions[ptr * 3 + 2] = z;
            ptr++;
          }
        }
      } else {
        for (let i = 0; i < count; i++) {
          const a = ringGuards[i].model.position;
          const b = ringGuards[(i + 1) % count].model.position;
          const aY = groundY + RING_RIBBON_HEIGHT + (ringGuards[i].encircleHop || 0) * 0.7;
          const bY = groundY + RING_RIBBON_HEIGHT + (ringGuards[(i + 1) % count].encircleHop || 0) * 0.7;
          const rA = Math.hypot(a.x - cx, a.z - cz);
          const rB = Math.hypot(b.x - cx, b.z - cz);
          for (let s = 0; s < RIBBON_SEGMENTS_PER_ARC; s++) {
            const t = s / RIBBON_SEGMENTS_PER_ARC;
            const sag = Math.sin(t * Math.PI) * (reducedMotion ? 0.55 : 0.7 + Math.sin(ringTime * 5.2 + i) * 0.22);
            let x = a.x + (b.x - a.x) * t;
            let z = a.z + (b.z - a.z) * t;
            // With 3-4 Cupids, bow the chord outward onto the circular ring perimeter so the ribbon never cuts across Venus.
            const rx = x - cx;
            const rz = z - cz;
            const chordR = Math.hypot(rx, rz);
            const targetR = rA + (rB - rA) * t;
            if (chordR > 0.5 && targetR > chordR) {
              const bow = Math.sin(t * Math.PI);
              const blendedR = chordR + (targetR - chordR) * bow;
              const scaleR = blendedR / chordR;
              x = cx + rx * scaleR;
              z = cz + rz * scaleR;
            }
            const y = aY + (bY - aY) * t - sag;
            ribbonPositions[ptr * 3] = x;
            ribbonPositions[ptr * 3 + 1] = y;
            ribbonPositions[ptr * 3 + 2] = z;

            accentPositions[ptr * 3] = x;
            accentPositions[ptr * 3 + 1] = y + 0.45;
            accentPositions[ptr * 3 + 2] = z;
            ptr++;
          }
        }
      }
      // Close the loop back to first point
      ribbonPositions[ptr * 3] = ribbonPositions[0];
      ribbonPositions[ptr * 3 + 1] = ribbonPositions[1];
      ribbonPositions[ptr * 3 + 2] = ribbonPositions[2];
      accentPositions[ptr * 3] = accentPositions[0];
      accentPositions[ptr * 3 + 1] = accentPositions[1];
      accentPositions[ptr * 3 + 2] = accentPositions[2];
      ptr++;

      ribbonGeo.setDrawRange(0, ptr);
      ribbonGeo.attributes.position.needsUpdate = true;
      accentGeo.setDrawRange(0, ptr);
      accentGeo.attributes.position.needsUpdate = true;
      ribbonMat.opacity = visualAlpha * 0.88;
      accentMat.opacity = visualAlpha * 0.65;
    } else {
      ribbonGeo.setDrawRange(0, 0);
      accentGeo.setDrawRange(0, 0);
    }

    // Rising Cupid-colored hearts drifting high up into the sky from the ring perimeter
    if (!reducedMotion) {
      sparkles.visible = true;
      for (let i = 0; i < SPARKLE_COUNT; i++) {
        const seed = sparkleSeeds[i];
        const cycle = (seed.phase + ringTime * seed.speed) % 1;
        const ascent = Math.pow(cycle, 1.08);
        const theta = seed.angle + orbitPhase * 0.45 + cycle * seed.driftSpin;
        const skySpread = cycle * cycle * seed.skyOutward;
        const sway = Math.sin(ringTime * 1.45 + seed.phase * Math.PI * 2) * (0.45 + cycle * 2.4);
        const r = radius + seed.radialJitter + skySpread + sway;
        sparklePositions[i * 3] = cx + Math.cos(theta) * r;
        sparklePositions[i * 3 + 1] = groundY + 1.2 + ascent * seed.maxHeight;
        sparklePositions[i * 3 + 2] = cz + Math.sin(theta) * r;
      }
      sparkleGeo.attributes.position.needsUpdate = true;
      sparkleMat.opacity = visualAlpha * 0.84;
    } else {
      sparkles.visible = false;
    }
  }

  function dispose() {
    group.removeFromParent();
    levitationGroup.removeFromParent();
    ribbonGeo.dispose();
    ribbonMat.dispose();
    accentGeo.dispose();
    accentMat.dispose();
    sparkleGeo.dispose();
    sparkleMat.dispose();
    heartTex?.dispose();
    shadowGeo.dispose();
    shadowMat.dispose();
    shadowTex?.dispose();
    glowGeo.dispose();
    glowMat.dispose();
    glowTex?.dispose();
    veilGeo.dispose();
    veilMat.dispose();
    veilTex?.dispose();
    haloGeo.dispose();
    for (const mat of haloMaterials) mat.dispose();
    moteGeo.dispose();
    moteMat.dispose();
    moteTex?.dispose();
  }

  return { updateVisuals, dispose };
}

export function createCupidEncirclement({
  THREE = null,
  world = null,
  groundLevel = 0,
  color = 0xff7700,
  street,
  random = Math.random,
  onLock,
  onEscape,
} = {}) {
  const visuals = createRingVisuals(THREE, world, color);

  let phase = 'patrol'; // 'patrol' | 'converging' | 'encircling' | 'scattering'
  let mode = 'venus'; // 'venus' (trap Venus inside) | 'item' (proactively encircle & block a Bronze)
  let harassing = false;
  let cooldown = 1.6;
  let proactiveCooldown = 2.4;
  let convergeElapsed = 0;
  let ringTime = 0;
  let scatterTime = 0;
  let orbitPhase = 0;
  let orbitDir = 1;
  let ringCenter = { x: 0, z: 0 };
  let ringGroundY = groundLevel;
  let ringRadius = 10.5;
  let ringInnerRadius = 7.9;
  let ringOuterRadius = 13.9;
  let ringVariant = 'B';
  let ringGuards = [];
  let ringFullCircle = true;
  let ringAnchorAngles = [];
  let itemFrontAngle = 0;
  let itemBlockSlots = [];
  let targetBallId = null;
  let defendedBallId = null;
  let defendedBallTimer = 0;
  let prevVenusPos = null;
  let venusVel = { x: 0, z: 0 };
  const scatterTargets = new Map();

  function radiusForVariant(variant, count) {
    // Keep adjacent Cupids >= 10.6 units apart so they never fight separateCupids (9.8 min).
    const base = variant === 'Q' ? 15.0 : 10.6;
    const minForCount = count > 2 ? MIN_CUPID_SPACING / (2 * Math.sin(Math.PI / count)) : base;
    return Math.max(base, minForCount);
  }

  function innerRadiusForVariant(variant, radius) {
    return variant === 'Q' ? Math.max(9.8, radius - 3.2) : Math.max(6.8, radius - 2.65);
  }

  function outerRadiusForRing(radius) {
    return radius + 1.8;
  }

  function eligibleGuards(guards) {
    return guards.filter(
      g => g && g.model?.visible && g.hasLanded !== false &&
        (g.state === 'walking' || (g.state === 'resting' && g.guardResting)) &&
        !g.handoffMotion && !g.performanceRetired
    );
  }

  function clearGuardFlags(guards) {
    for (const g of guards) {
      g.encirclementManaged = false;
      g.encircling = false;
      g.guardResting = false;
      g.encircleHop = 0;
    }
    ringGuards = [];
    itemBlockSlots = [];
    scatterTargets.clear();
  }

  function reset(guards = []) {
    phase = 'patrol';
    mode = 'venus';
    harassing = false;
    cooldown = 2.5;
    proactiveCooldown = 1.6;
    convergeElapsed = 0;
    ringTime = 0;
    scatterTime = 0;
    targetBallId = null;
    defendedBallId = null;
    defendedBallTimer = 0;
    prevVenusPos = null;
    venusVel = { x: 0, z: 0 };
    clearGuardFlags(guards);
    visuals?.updateVisuals({
      active: false, phase, mode, cx: 0, cz: 0, groundY: groundLevel, radius: ringRadius,
      orbitPhase, ringTime, ringGuards, reducedMotion: false, dt: 0.1, showVisuals: false,
      venusPos: null, venusLevitation: 0,
    });
  }

  function closingRateToward(venusPos, ball) {
    const speed = Math.hypot(venusVel.x, venusVel.z);
    if (speed < 1.5) return 0;
    const dx = ball.x - venusPos.x;
    const dz = ball.z - venusPos.z;
    const dist = Math.hypot(dx, dz);
    if (dist < 0.01) return speed;
    return (venusVel.x * dx + venusVel.z * dz) / dist;
  }

  // Find the most relevant active valid golden ball Venus is trying to reach.
  // Cupids recognize wrong/decoy items (valid === false) and ignore them.
  function findPriorityBall(venusPos, balls) {
    if (!balls?.length) return null;
    let announced = null;
    let nearest = null;
    let nearestDist = Infinity;
    let headingCand = null;
    let headingScore = Infinity;
    for (const b of balls) {
      if (b.valid === false) continue;
      const d = Math.hypot(b.x - venusPos.x, b.z - venusPos.z);
      const closing = closingRateToward(venusPos, b);
      const entry = { ...b, dist: d, closing };
      if (b.announced) announced = entry;
      if (d < nearestDist) {
        nearestDist = d;
        nearest = entry;
      }
      if (closing >= 4.0 && d <= INTERCEPT_ANNOUNCED_RANGE) {
        const score = d - closing * 1.4 - (b.announced ? 14 : 0);
        if (score < headingScore) {
          headingScore = score;
          headingCand = entry;
        }
      }
    }
    if (headingCand) return headingCand;
    if (announced && announced.dist <= INTERCEPT_ANNOUNCED_RANGE) return announced;
    if (nearest && nearest.dist <= INTERCEPT_ANY_BALL_RANGE) return nearest;
    return announced || nearest;
  }

  // Pick a valid uncollected Bronze that Cupids can proactively run to and block/encircle
  // before Venus reaches it. Prioritizes the Bronze Venus is heading toward or nearest to.
  function findProactiveBall(venusPos, balls, available) {
    if (!balls?.length || !available.length) return null;
    const minGuardDist = (ball) => {
      let best = Infinity;
      for (const g of available) {
        const d = Math.hypot(g.model.position.x - ball.x, g.model.position.z - ball.z);
        if (d < best) best = d;
      }
      return best;
    };
    let best = null;
    let bestScore = Infinity;
    for (const b of balls) {
      if (b.valid === false) continue;
      if (defendedBallId && b.id === defendedBallId && defendedBallTimer > 0) continue;
      const venusDist = Math.hypot(b.x - venusPos.x, b.z - venusPos.z);
      if (venusDist < ITEM_RING_CLEARANCE) continue;
      const guardDist = minGuardDist(b);
      if (guardDist > PROACTIVE_GUARD_RANGE) continue;
      const closing = closingRateToward(venusPos, b);
      // Strongly prefer the Bronze Venus is actually walking toward, or the announced Bronze
      // near her path, rather than camping on a distant irrelevant ball.
      const score = venusDist * 0.72 + guardDist * 0.28 - (b.announced ? 26 : 0) - Math.max(0, closing) * 2.2;
      if (score < bestScore) {
        bestScore = score;
        best = { ...b, dist: venusDist, guardDist, closing };
      }
    }
    return best;
  }

  // Pick a valid non-grace Bronze within active harassment range so patrolling Cupids
  // aggressively sprint into Venus's path to body-block and waste her time.
  function findHarassBall(venusPos, balls) {
    if (!balls?.length) return null;
    let best = null;
    let bestScore = Infinity;
    for (const b of balls) {
      if (b.valid === false) continue;
      if (defendedBallId && b.id === defendedBallId && defendedBallTimer > 0) continue;
      const d = Math.hypot(b.x - venusPos.x, b.z - venusPos.z);
      if (d > HARASS_RANGE) continue;
      const closing = closingRateToward(venusPos, b);
      const score = d - (b.announced ? 22 : 0) - Math.max(0, closing) * 2.5;
      if (score < bestScore) {
        bestScore = score;
        best = { ...b, dist: d, closing };
      }
    }
    return best;
  }

  // Assign Cupids to evenly spaced angular slots around a center in cyclic angular order
  // so they converge cleanly without crossing paths.
  function assignRingOrder(activeGuards, cx, cz, baseAngle) {
    const withAngles = activeGuards.map(g => ({
      g,
      ang: Math.atan2(g.model.position.z - cz, g.model.position.x - cx),
    }));
    withAngles.sort((a, b) => a.ang - b.ang);
    const n = withAngles.length;
    if (!n) return [];
    let bestShift = 0;
    let bestCost = Infinity;
    for (let shift = 0; shift < n; shift++) {
      let cost = 0;
      for (let i = 0; i < n; i++) {
        const slotAngle = baseAngle + (i * Math.PI * 2) / n;
        const diff = normalizeAngle(withAngles[(i + shift) % n].ang - slotAngle);
        cost += diff * diff;
      }
      if (cost < bestCost) {
        bestCost = cost;
        bestShift = shift;
      }
    }
    const ordered = [];
    for (let i = 0; i < n; i++) ordered.push(withAngles[(i + bestShift) % n].g);
    return ordered;
  }

  // Project a desired ring point onto walkable street ground (respecting walls, stalls, and vehicles).
  function canWalkStatic(point, fallback) {
    return street?.canWalk ? street.canWalk(point, fallback) : true;
  }

  // Probe static-walkable ground around (cx, cz) to determine how many Cupids
  // comfortably fit without squeezing into each other or into walls/stalls.
  function probeRingSpace(cx, cz, variant, maxCount, preferredAngle = 0) {
    const limit = Math.min(maxCount, MAX_RING_GUARDS);
    const baseR = variant === 'Q' ? 15.0 : 10.6;
    const minVenusR = variant === 'Q' ? 12.2 : 9.2;
    const probes = [];
    for (let j = 0; j < SPACE_PROBE_COUNT; j++) {
      const ang = preferredAngle + (j * Math.PI * 2) / SPACE_PROBE_COUNT;
      let found = null;
      for (const rScale of [1.0, 0.92, 1.12]) {
        const r = Math.max(minVenusR, baseR * rScale);
        const pt = { x: cx + Math.cos(ang) * r, z: cz + Math.sin(ang) * r };
        if (canWalkStatic(pt)) {
          found = { angle: ang, point: pt, r };
          break;
        }
      }
      if (found) probes.push(found);
    }

    const openFraction = probes.length / SPACE_PROBE_COUNT;
    const fullCircle = openFraction >= 0.85;
    if (probes.length < MIN_RING_GUARDS) {
      return { count: 0, fullCircle: false, openFraction, anchors: [], radius: baseR };
    }

    // In wide-open space, prefer the largest evenly-spaced 360° ring where every slot
    // stands on clear ground and keeps >= MIN_CUPID_SPACING from every neighbor.
    if (fullCircle) {
      for (let k = limit; k >= MIN_RING_GUARDS; k--) {
        const r = radiusForVariant(variant, k);
        const minR = Math.max(minVenusR, innerRadiusForVariant(variant, r) + 0.8);
        for (const shift of [0, Math.PI / k]) {
          const slots = [];
          let valid = true;
          for (let i = 0; i < k; i++) {
            const ang = preferredAngle + shift + (i * Math.PI * 2) / k;
            let pt = null;
            for (const rScale of [1.0, 0.92, 1.12]) {
              const rr = Math.max(minR, r * rScale);
              const candidate = { x: cx + Math.cos(ang) * rr, z: cz + Math.sin(ang) * rr };
              if (canWalkStatic(candidate)) { pt = candidate; break; }
            }
            if (!pt) { valid = false; break; }
            if (slots.some(s => Math.hypot(s.point.x - pt.x, s.point.z - pt.z) < MIN_CUPID_SPACING - 0.15)) {
              valid = false;
              break;
            }
            slots.push({ angle: ang, point: pt });
          }
          if (valid) {
            return {
              count: k,
              fullCircle: true,
              openFraction,
              anchors: slots.map(s => s.angle),
              radius: r,
            };
          }
        }
      }
    }

    // In partial or narrow spaces (next to stalls, walls, or alleys), greedily pack
    // the largest set of walkable spots separated by >= MIN_CUPID_SPACING so Cupids
    // never force themselves into a cramped space.
    let bestSet = [];
    for (let start = 0; start < probes.length; start++) {
      const picked = [probes[start]];
      for (let step = 1; step < probes.length && picked.length < limit; step++) {
        const cand = probes[(start + step) % probes.length];
        if (picked.every(p => Math.hypot(p.point.x - cand.point.x, p.point.z - cand.point.z) >= MIN_CUPID_SPACING)) {
          picked.push(cand);
        }
      }
      if (picked.length > bestSet.length) bestSet = picked;
    }

    if (bestSet.length < MIN_RING_GUARDS) {
      return { count: 0, fullCircle: false, openFraction, anchors: [], radius: baseR };
    }

    // Sort picked anchors in cyclic angular order around (cx, cz).
    bestSet.sort((a, b) => normalizeAngle(a.angle - preferredAngle) - normalizeAngle(b.angle - preferredAngle));
    const count = Math.min(bestSet.length, limit);
    return {
      count,
      fullCircle: false,
      openFraction,
      anchors: bestSet.slice(0, count).map(p => p.angle),
      radius: baseR,
    };
  }

  // 3–4 Cupids are enough for Ring Around the Rosie; leave the remaining Cupids
  // free to patrol Igùn Street instead of pulling the entire cast into one ring.
  function desiredRingGuardCount(availableCount) {
    if (availableCount <= PREFERRED_MIN_RING_GUARDS) {
      return Math.min(availableCount, MAX_RING_GUARDS);
    }
    return random() < 0.5 ? PREFERRED_MIN_RING_GUARDS : MAX_RING_GUARDS;
  }

  // Pick the closest `count` Cupids to (cx, cz) so nearby Cupids form the ring
  // and extra Cupids stay free patrolling elsewhere.
  function selectNearestGuards(available, cx, cz, count) {
    if (available.length <= count) return [...available];
    return [...available]
      .sort((a, b) =>
        Math.hypot(a.model.position.x - cx, a.model.position.z - cz) -
        Math.hypot(b.model.position.x - cx, b.model.position.z - cz))
      .slice(0, count);
  }

  // Keep bystander (non-ring) Cupids from wandering into a tight encirclement space.
  function keepBystandersClear(guards, cx, cz, keepOutRadius) {
    for (const g of guards) {
      if (ringGuards.includes(g) || g.encirclementManaged) continue;
      const p = g.model?.position;
      if (!p) continue;
      const dx = p.x - cx;
      const dz = p.z - cz;
      const dist = Math.hypot(dx, dz);
      const t = g.targetPosition;
      const targetInside = t && Math.hypot(t.x - cx, t.z - cz) < keepOutRadius;
      if (dist < keepOutRadius || targetInside) {
        const awayAng = dist > 0.1 ? Math.atan2(dz, dx) : (g.id || 1) * 1.1;
        const safe = walkableSlotPoint(cx, cz, awayAng, keepOutRadius + 10, keepOutRadius + 2, p);
        if (t) {
          t.x = safe.x;
          t.z = safe.z;
        }
      }
    }
  }

  function walkableSlotPoint(cx, cz, angle, targetRadius, minRadius, fallback) {
    const desired = { x: cx + Math.cos(angle) * targetRadius, z: cz + Math.sin(angle) * targetRadius };
    if (canWalkStatic(desired, fallback)) return desired;
    // Try pulling slightly inward/outward along the angle first.
    for (const rScale of [0.88, 0.76, 1.15, 1.3]) {
      const r = Math.max(minRadius, targetRadius * rScale);
      const probe = { x: cx + Math.cos(angle) * r, z: cz + Math.sin(angle) * r };
      if (canWalkStatic(probe, fallback)) return probe;
    }
    // Try slight angular nudges around an obstacle.
    for (const offset of [0.22, -0.22, 0.45, -0.45]) {
      const probe = {
        x: cx + Math.cos(angle + offset) * targetRadius,
        z: cz + Math.sin(angle + offset) * targetRadius,
      };
      if (canWalkStatic(probe, fallback)) return probe;
    }
    return fallback ? { x: fallback.x, z: fallback.z } : desired;
  }

  function moveGuardToward(guard, target, maxSpeed, dt, faceAngle = null) {
    const p = guard.model.position;
    const dx = target.x - p.x;
    const dz = target.z - p.z;
    const dist = Math.hypot(dx, dz);
    let moved = 0;
    if (dist > 0.02) {
      const stepDist = Math.min(dist, maxSpeed * dt);
      const nx = p.x + (dx / dist) * stepDist;
      const nz = p.z + (dz / dist) * stepDist;
      const candidate = { x: nx, z: nz };
      if (canWalkStatic(candidate, p)) {
        p.x = nx;
        p.z = nz;
        moved = stepDist;
      } else if (street?.waypoint) {
        const wp = street.waypoint(p, target);
        const wdx = wp.x - p.x;
        const wdz = wp.z - p.z;
        const wd = Math.hypot(wdx, wdz);
        if (wd > 0.01) {
          const ws = Math.min(wd, maxSpeed * dt);
          const alt = { x: p.x + (wdx / wd) * ws, z: p.z + (wdz / wd) * ws };
          if (canWalkStatic(alt, p)) {
            p.x = alt.x;
            p.z = alt.z;
            moved = ws;
          }
        }
      }
    }

    const desiredYaw = faceAngle !== null
      ? faceAngle
      : dist > 0.15
        ? Math.atan2(dx, dz)
        : guard.model.rotation.y;
    const turn = normalizeAngle(desiredYaw - guard.model.rotation.y);
    guard.model.rotation.y += turn * (1 - Math.exp(-10 * dt));

    if (guard.targetPosition) {
      guard.targetPosition.x = target.x;
      guard.targetPosition.z = target.z;
    }
    if (guard.navAgent) {
      guard.navAgent.teleport(p);
      guard.navRequestedTarget = null;
    }
    return moved;
  }

  function computeItemFrontSlots(cx, cz, frontAngle, count, fallbackPos) {
    const fx = Math.cos(frontAngle);
    const fz = Math.sin(frontAngle);
    const px = -fz;
    const pz = fx;
    const slots = [];
    const farEnoughFromExisting = pt =>
      slots.every(s => Math.hypot(s.x - pt.x, s.z - pt.z) >= MIN_CUPID_SPACING - 0.15);

    for (let i = 0; i < count; i++) {
      const offsetIdx = i - (count - 1) / 2;
      const lateral = offsetIdx * Math.max(ITEM_GUARD_SPACING, MIN_CUPID_SPACING + 0.2);
      const forward = ITEM_GUARD_FRONT_DIST - Math.abs(offsetIdx) * 0.9;
      const candidate = {
        x: cx + fx * forward + px * lateral,
        z: cz + fz * forward + pz * lateral,
      };
      if (canWalkStatic(candidate, fallbackPos) && farEnoughFromExisting(candidate)) {
        slots.push(candidate);
        continue;
      }

      // Search walkable spots across the front arc while preserving >= MIN_CUPID_SPACING
      // so separateCupids never shoves seated blockers out of rest mode.
      let picked = null;
      const baseOffset = offsetIdx * 0.55;
      const angleOffsets = [
        baseOffset,
        baseOffset + 0.28,
        baseOffset - 0.28,
        baseOffset + 0.58,
        baseOffset - 0.58,
        baseOffset + 0.92,
        baseOffset - 0.92,
      ];
      const radii = [ITEM_GUARD_FRONT_DIST, ITEM_GUARD_FRONT_DIST + 2.2, ITEM_GUARD_FRONT_DIST + 4.4, 7.2];
      for (const r of radii) {
        for (const off of angleOffsets) {
          const probe = {
            x: cx + Math.cos(frontAngle + off) * r,
            z: cz + Math.sin(frontAngle + off) * r,
          };
          if (canWalkStatic(probe, fallbackPos) && farEnoughFromExisting(probe)) {
            picked = probe;
            break;
          }
        }
        if (picked) break;
      }
      if (picked) slots.push(picked);
    }

    if (slots.length === 0) {
      slots.push(walkableSlotPoint(cx, cz, frontAngle, ITEM_GUARD_FRONT_DIST, 5.8, fallbackPos));
    }
    return slots;
  }

  function orderGuardsAcrossFront(chosen, cx, cz, frontAngle) {
    const px = -Math.sin(frontAngle);
    const pz = Math.cos(frontAngle);
    return [...chosen].sort(
      (a, b) =>
        ((a.model.position.x - cx) * px + (a.model.position.z - cz) * pz) -
        ((b.model.position.x - cx) * px + (b.model.position.z - cz) * pz)
    );
  }

  function triggerScatter(guards, method) {
    const previousMode = mode;
    phase = 'scattering';
    harassing = false;
    scatterTime = 0;
    cooldown = method === 'timeout' ? 3.2 : 3.8 + random() * 1.4;
    proactiveCooldown = method === 'timeout' ? 3.6 + random() * 1.6 : 4.2 + random() * 2.0;
    if (targetBallId) {
      defendedBallId = targetBallId;
      defendedBallTimer = DEFENDED_BALL_GRACE;
    }
    targetBallId = null;
    itemBlockSlots = [];
    scatterTargets.clear();
    for (let i = 0; i < ringGuards.length; i++) {
      const g = ringGuards[i];
      g.encircling = false;
      g.guardResting = false;
      g.encirclementManaged = true;
      const p = g.model.position;
      const awayAngle = Math.atan2(p.z - ringCenter.z, p.x - ringCenter.x) + (random() - 0.5) * 0.45;
      const dist = 16 + random() * 8;
      const target = walkableSlotPoint(ringCenter.x, ringCenter.z, awayAngle, ringRadius + dist, ringRadius + 4, p);
      scatterTargets.set(g, {
        x: target.x,
        z: target.z,
        spinDir: i % 2 === 0 ? 1 : -1,
      });
    }
    // Any other non-ring guards remain unmanaged.
    for (const g of guards) {
      if (!scatterTargets.has(g)) {
        g.encirclementManaged = false;
        g.encircling = false;
        g.guardResting = false;
        g.encircleHop = 0;
      }
    }
    onEscape?.({ method, mode: previousMode, center: { ...ringCenter } });
  }

  function update({
    delta,
    active = true,
    guards = [],
    venusPos = null,
    venusFootHeight = groundLevel,
    venusLevitation = 0,
    venusVariant = 'B',
    venusRiding = false,
    venusHasWalked = false,
    viewerIdle = false,
    balls = [],
    reducedMotion = false,
    showVisuals = true,
  } = {}) {
    const dt = Math.min(Math.max(delta || 0, 0), 0.1);
    const available = eligibleGuards(guards);

    // If gameplay isn't active, Venus is Giant ('walker') or disguised as Chameleon ('mother'),
    // viewer is idle, or fewer than 2 Cupids exist, stand down cleanly.
    const disguised = venusVariant === 'mother';
    const canOperate = active && !viewerIdle && Boolean(venusPos) && venusHasWalked &&
      venusVariant !== 'walker' && !disguised && available.length >= MIN_RING_GUARDS;

    if (!canOperate) {
      harassing = false;
      if (phase === 'encircling' && (venusVariant === 'walker' || disguised)) {
        triggerScatter(guards, disguised ? 'chameleon' : 'giant');
      } else if (phase !== 'patrol') {
        clearGuardFlags(guards);
        phase = 'patrol';
      }
      prevVenusPos = venusPos ? { x: venusPos.x, z: venusPos.z } : null;
      venusVel = { x: 0, z: 0 };
      visuals?.updateVisuals({
        active: false, phase, mode, cx: ringCenter.x, cz: ringCenter.z, groundY: ringGroundY,
        radius: ringRadius, orbitPhase, ringTime, ringGuards, reducedMotion, dt, showVisuals,
        venusPos, venusLevitation,
      });
      return phase;
    }

    if (prevVenusPos && dt > 1e-4) {
      const vx = clamp((venusPos.x - prevVenusPos.x) / dt, -34, 34);
      const vz = clamp((venusPos.z - prevVenusPos.z) / dt, -34, 34);
      const blend = 1 - Math.exp(-10 * dt);
      venusVel.x += (vx - venusVel.x) * blend;
      venusVel.z += (vz - venusVel.z) * blend;
    }
    prevVenusPos = { x: venusPos.x, z: venusPos.z };

    if (defendedBallTimer > 0) {
      defendedBallTimer = Math.max(0, defendedBallTimer - dt);
      if (defendedBallTimer === 0) defendedBallId = null;
    }

    if (phase === 'patrol') {
      clearGuardFlags(guards);
      harassing = false;
      cooldown = Math.max(0, cooldown - dt);
      proactiveCooldown = Math.max(0, proactiveCooldown - dt);

      const priorityBall = findPriorityBall(venusPos, balls);
      const sameGraceBall = Boolean(priorityBall && defendedBallId && priorityBall.id === defendedBallId && defendedBallTimer > 0);
      const nearAnnounced = Boolean(priorityBall?.announced && priorityBall.dist <= INTERCEPT_ANNOUNCED_RANGE);
      const nearAnyBall = Boolean(priorityBall && priorityBall.dist <= INTERCEPT_ANY_BALL_RANGE);
      const headingToBall = Boolean(priorityBall && priorityBall.closing >= 4.0 && priorityBall.dist <= INTERCEPT_ANNOUNCED_RANGE);

      let started = false;
      // 1. Reactive engagement when Venus is approaching or heading toward a valid Bronze:
      // sometimes rush to block/encircle the item ahead of her, otherwise encircle Venus.
      if (!venusRiding && cooldown <= 0 && !sameGraceBall && (nearAnnounced || nearAnyBall || headingToBall)) {
        const avgGuardToBall = available.reduce((s, g) => s + Math.hypot(g.model.position.x - priorityBall.x, g.model.position.z - priorityBall.z), 0) / available.length;
        const avgGuardToVenus = available.reduce((s, g) => s + Math.hypot(g.model.position.x - venusPos.x, g.model.position.z - venusPos.z), 0) / available.length;
        const cupidsAtBallAhead = priorityBall.dist >= 52 && avgGuardToBall < avgGuardToVenus;
        const preferItemBlock = priorityBall.dist >= ITEM_RING_CLEARANCE &&
          (cupidsAtBallAhead || random() >= (1 - PROACTIVE_INTERCEPT_ITEM_CHANCE));
        if (preferItemBlock) {
          const preferredAngle = Math.atan2(venusPos.z - priorityBall.z, venusPos.x - priorityBall.x);
          const blockerCount = Math.min(available.length, MAX_ITEM_BLOCKERS);
          if (blockerCount >= MIN_RING_GUARDS) {
            mode = 'item';
            phase = 'converging';
            convergeElapsed = 0;
            targetBallId = priorityBall.id ?? null;
            ringVariant = 'B';
            ringCenter = { x: priorityBall.x, z: priorityBall.z };
            ringGroundY = groundLevel + (street?.elevation?.(ringCenter) ?? 0);
            ringFullCircle = false;
            ringAnchorAngles = [];
            itemFrontAngle = preferredAngle;
            ringRadius = ITEM_GUARD_FRONT_DIST;
            ringInnerRadius = 5.5;
            ringOuterRadius = ITEM_GUARD_FRONT_DIST + 2.6;
            orbitPhase = preferredAngle;
            const chosen = selectNearestGuards(available, priorityBall.x, priorityBall.z, blockerCount);
            ringGuards = orderGuardsAcrossFront(chosen, priorityBall.x, priorityBall.z, itemFrontAngle);
            itemBlockSlots = computeItemFrontSlots(ringCenter.x, ringCenter.z, itemFrontAngle, ringGuards.length, ringGuards[0]?.model.position);
            for (const g of guards) {
              const slotIdx = ringGuards.indexOf(g);
              const inRing = slotIdx !== -1;
              const slot = inRing ? itemBlockSlots[slotIdx] : null;
              const alreadyAtSlot = Boolean(slot && Math.hypot(slot.x - g.model.position.x, slot.z - g.model.position.z) <= 2.4);
              g.encirclementManaged = inRing;
              g.encircling = false;
              g.guardResting = alreadyAtSlot;
              g.encircleHop = 0;
            }
            started = true;
          }
        }
        if (!started) {
          const preferredAngle = Math.atan2(priorityBall.z - venusPos.z, priorityBall.x - venusPos.x);
          const space = probeRingSpace(venusPos.x, venusPos.z, venusVariant, desiredRingGuardCount(available.length), preferredAngle);
          if (space.count >= MIN_RING_GUARDS) {
            mode = 'venus';
            phase = 'converging';
            convergeElapsed = 0;
            targetBallId = priorityBall.id ?? null;
            ringVariant = venusVariant;
            ringFullCircle = space.fullCircle;
            ringAnchorAngles = space.anchors;
            ringRadius = space.fullCircle ? radiusForVariant(venusVariant, space.count) : space.radius;
            ringInnerRadius = innerRadiusForVariant(venusVariant, ringRadius);
            ringOuterRadius = outerRadiusForRing(ringRadius);
            orbitPhase = preferredAngle;
            const chosen = selectNearestGuards(available, venusPos.x, venusPos.z, space.count);
            ringGuards = assignRingOrder(chosen, venusPos.x, venusPos.z, orbitPhase);
            for (const g of guards) {
              const inRing = ringGuards.includes(g);
              g.encirclementManaged = inRing;
              g.encircling = false;
              g.guardResting = false;
              g.encircleHop = 0;
            }
            started = true;
          }
        }
      }

      // 2. Proactive item-blocking: even before Venus gets close to an auction item,
      // Cupids sometimes run ahead and sit in rest mode in front of a valid Bronze to deter her.
      if (!started && cooldown <= 0 && proactiveCooldown <= 0) {
        const proactiveBall = findProactiveBall(venusPos, balls, available);
        if (proactiveBall) {
          const preferredAngle = Math.atan2(venusPos.z - proactiveBall.z, venusPos.x - proactiveBall.x);
          const blockerCount = Math.min(available.length, MAX_ITEM_BLOCKERS);
          if (blockerCount >= MIN_RING_GUARDS) {
            mode = 'item';
            phase = 'converging';
            convergeElapsed = 0;
            targetBallId = proactiveBall.id ?? null;
            ringVariant = 'B';
            ringCenter = { x: proactiveBall.x, z: proactiveBall.z };
            ringGroundY = groundLevel + (street?.elevation?.(ringCenter) ?? 0);
            ringFullCircle = false;
            ringAnchorAngles = [];
            itemFrontAngle = preferredAngle;
            ringRadius = ITEM_GUARD_FRONT_DIST;
            ringInnerRadius = 5.5;
            ringOuterRadius = ITEM_GUARD_FRONT_DIST + 2.6;
            orbitPhase = preferredAngle;
            const chosen = selectNearestGuards(available, proactiveBall.x, proactiveBall.z, blockerCount);
            ringGuards = orderGuardsAcrossFront(chosen, proactiveBall.x, proactiveBall.z, itemFrontAngle);
            itemBlockSlots = computeItemFrontSlots(ringCenter.x, ringCenter.z, itemFrontAngle, ringGuards.length, ringGuards[0]?.model.position);
            for (const g of guards) {
              const slotIdx = ringGuards.indexOf(g);
              const inRing = slotIdx !== -1;
              const slot = inRing ? itemBlockSlots[slotIdx] : null;
              const alreadyAtSlot = Boolean(slot && Math.hypot(slot.x - g.model.position.x, slot.z - g.model.position.z) <= 2.4);
              g.encirclementManaged = inRing;
              g.encircling = false;
              g.guardResting = alreadyAtSlot;
              g.encircleHop = 0;
            }
            started = true;
          }
        }
      }

      // 3. Active path-blocking harassment while in patrol / brief cooldown:
      // never stand idle when Venus is going for a valid Bronze — rush directly into
      // the corridor between Venus and the Bronze to body-block her and waste her time!
      if (!started && !venusRiding) {
        const harassBall = findHarassBall(venusPos, balls);
        if (harassBall) {
          const dx = harassBall.x - venusPos.x;
          const dz = harassBall.z - venusPos.z;
          const dist = Math.hypot(dx, dz);
          if (dist > 3.0) {
            const dirX = dx / dist;
            const dirZ = dz / dist;
            const perpX = -dirZ;
            const perpZ = dirX;
            const midX = venusPos.x + dirX * Math.min(dist * 0.45, 22);
            const midZ = venusPos.z + dirZ * Math.min(dist * 0.45, 22);
            const totalScreeners = Math.min(4, available.length);
            const goalLineCount = Math.min(2, totalScreeners);
            const goalLineDefenders = selectNearestGuards(available, harassBall.x, harassBall.z, goalLineCount);
            const remainingForFront = available.filter(g => !goalLineDefenders.includes(g));
            const frontLineBlockers = selectNearestGuards(remainingForFront, midX, midZ, totalScreeners - goalLineDefenders.length);
            const assignments = [
              ...frontLineBlockers.map((g, idx) => ({ g, role: 'front', idx, count: frontLineBlockers.length })),
              ...goalLineDefenders.map((g, idx) => ({ g, role: 'goal', idx, count: goalLineDefenders.length })),
            ];
            if (assignments.length > 0) {
              harassing = true;
              const leadDist = Math.min(dist * 0.46, 12.0);
              const frontDist = Math.min(dist * 0.42, 11.5);
              for (const { g, role, idx, count } of assignments) {
                g.encirclementManaged = true;
                g.encircling = false;
                g.encircleHop = 0;
                let tx, tz;
                if (role === 'front') {
                  // Front-line body-blockers: plant across Venus's path toward the Bronze.
                  const lateral = count === 1 ? 0 : (idx === 0 ? -5.5 : 5.5);
                  tx = venusPos.x + dirX * leadDist + perpX * lateral;
                  tz = venusPos.z + dirZ * leadDist + perpZ * lateral;
                } else {
                  // Goal-line defenders: hustle directly in front of the Bronze facing Venus
                  // and sit down in rest mode once in position to deter her.
                  const lateral = count === 1 ? 0 : (idx === 0 ? -5.6 : 5.6);
                  tx = harassBall.x - dirX * frontDist + perpX * lateral;
                  tz = harassBall.z - dirZ * frontDist + perpZ * lateral;
                }
                const target = canWalkStatic({ x: tx, z: tz }, g.model.position)
                  ? { x: tx, z: tz }
                  : walkableSlotPoint(harassBall.x, harassBall.z, Math.atan2(venusPos.z - harassBall.z, venusPos.x - harassBall.x), 11.0, 8.0, g.model.position);
                const dToTarget = Math.hypot(target.x - g.model.position.x, target.z - g.model.position.z);
                const faceVenusYaw = Math.atan2(venusPos.x - g.model.position.x, venusPos.z - g.model.position.z);
                const isGoalLineDefender = role === 'goal';
                const dToBall = Math.hypot(harassBall.x - g.model.position.x, harassBall.z - g.model.position.z);
                if (dToTarget <= 2.6 || (isGoalLineDefender && dToBall <= ITEM_GUARD_FRONT_DIST + 5.5 && dToTarget <= 4.8)) {
                  // Sit in rest mode once stationed in front of the item/corridor instead of standing upright.
                  g.guardResting = true;
                  g.currentWalkSpeed = 0;
                  g.model.position.y = (g.groundY ?? groundLevel) + (street?.elevation?.(g.model.position) ?? 0);
                  const turn = normalizeAngle(faceVenusYaw - g.model.rotation.y);
                  g.model.rotation.y += turn * (1 - Math.exp(-5.5 * dt));
                  if (g.navAgent) {
                    g.navAgent.teleport(g.model.position);
                    g.navRequestedTarget = null;
                  }
                } else {
                  g.guardResting = false;
                  const speed = clamp(dToTarget * 2.4, 19.0, 33.0);
                  g.currentWalkSpeed = speed;
                  moveGuardToward(g, target, speed, dt, dToTarget < 3.5 ? faceVenusYaw : null);
                  if (g.walkAction) g.walkAction.timeScale = clamp((speed / 10) * (g.gaitCadence || 1), 1.35, 2.5);
                }
              }
            }
          }
        }
      }
    } else if (phase === 'converging') {
      convergeElapsed += dt;
      // Refresh membership in case a Cupid retired or went hidden.
      ringGuards = ringGuards.filter(g => available.includes(g));
      const targetBall = targetBallId ? balls.find(b => b.id === targetBallId && b.valid !== false) : null;
      const targetStillPresent = !targetBallId || Boolean(targetBall);

      if (mode === 'item') {
        const venusToBall = targetBall ? Math.hypot(venusPos.x - targetBall.x, venusPos.z - targetBall.z) : Infinity;
        // If Venus sprints inside the Bronze's circle before Cupids lock it, seamlessly switch
        // to encircling Venus herself instead of locking an outward wall on top of her.
        if (targetBall && !venusRiding && venusToBall < ringRadius + 1.0) {
          const preferredAngle = Math.atan2(targetBall.z - venusPos.z, targetBall.x - venusPos.x);
          const vSpace = probeRingSpace(venusPos.x, venusPos.z, venusVariant, Math.min(available.length, ringGuards.length), preferredAngle);
          if (vSpace.count >= MIN_RING_GUARDS) {
            mode = 'venus';
            ringVariant = venusVariant;
            ringFullCircle = vSpace.fullCircle;
            ringAnchorAngles = vSpace.anchors;
            ringRadius = vSpace.fullCircle ? radiusForVariant(venusVariant, vSpace.count) : vSpace.radius;
            ringInnerRadius = innerRadiusForVariant(venusVariant, ringRadius);
            ringOuterRadius = outerRadiusForRing(ringRadius);
            orbitPhase = preferredAngle;
          } else {
            clearGuardFlags(guards);
            targetBallId = null;
            phase = 'patrol';
            cooldown = 3.0;
            proactiveCooldown = 6.0;
          }
        }
      }

      if (phase === 'converging' && mode === 'item') {
        const anchorCenter = targetBall ? { x: targetBall.x, z: targetBall.z } : ringCenter;
        ringCenter = anchorCenter;
        ringGroundY = groundLevel + (street?.elevation?.(ringCenter) ?? 0);
        const venusToBall = Math.hypot(venusPos.x - ringCenter.x, venusPos.z - ringCenter.z);
        // If Venus goes after a DIFFERENT valid Bronze while Cupids are still running to this one,
        // immediately drop this stale target so Cupids swarm where she actually is!
        const venusChasingOtherBall = !venusRiding && venusToBall > 34 && balls.some(b => {
          if (b.valid === false || b.id === targetBallId) return false;
          if (defendedBallId && b.id === defendedBallId && defendedBallTimer > 0) return false;
          const d = Math.hypot(b.x - venusPos.x, b.z - venusPos.z);
          return d <= INTERCEPT_ANY_BALL_RANGE || (b.announced && d <= INTERCEPT_ANNOUNCED_RANGE);
        });
        const anyAlreadyResting = ringGuards.some(g => g.guardResting);
        if (!anyAlreadyResting) {
          const towardVenus = Math.atan2(venusPos.z - ringCenter.z, venusPos.x - ringCenter.x);
          itemFrontAngle += normalizeAngle(towardVenus - itemFrontAngle) * (1 - Math.exp(-3.5 * dt));
        }
        orbitPhase = itemFrontAngle;
        if (!targetStillPresent || venusChasingOtherBall || ringGuards.length < MIN_RING_GUARDS || convergeElapsed >= ITEM_CONVERGE_TIMEOUT) {
          clearGuardFlags(guards);
          targetBallId = null;
          mode = 'venus';
          phase = 'patrol';
          cooldown = venusChasingOtherBall ? 0 : !targetStillPresent ? Math.max(cooldown, 2.2) : 2.0;
          proactiveCooldown = venusChasingOtherBall ? 1.0 : 3.5 + random() * 2.0;
          visuals?.updateVisuals({
            active: false, phase, mode, cx: ringCenter.x, cz: ringCenter.z, groundY: ringGroundY,
            radius: ringRadius, orbitPhase, ringTime, ringGuards, reducedMotion, dt, showVisuals,
            venusPos, venusLevitation,
          });
          return phase;
        }

        ringVariant = 'B';
        ringFullCircle = false;
        ringAnchorAngles = [];
        ringRadius = ITEM_GUARD_FRONT_DIST;
        ringInnerRadius = 5.5;
        ringOuterRadius = ITEM_GUARD_FRONT_DIST + 2.6;
        if (!anyAlreadyResting || itemBlockSlots.length === 0) {
          ringGuards = orderGuardsAcrossFront(ringGuards, ringCenter.x, ringCenter.z, itemFrontAngle);
          itemBlockSlots = computeItemFrontSlots(ringCenter.x, ringCenter.z, itemFrontAngle, ringGuards.length, ringGuards[0]?.model.position);
          if (itemBlockSlots.length < ringGuards.length && itemBlockSlots.length >= MIN_RING_GUARDS) {
            const kept = ringGuards.slice(0, itemBlockSlots.length);
            for (const g of ringGuards) {
              if (!kept.includes(g)) {
                g.encirclementManaged = false;
                g.encircling = false;
                g.guardResting = false;
                g.encircleHop = 0;
                g.pickNewTarget?.();
              }
            }
            ringGuards = kept;
          }
        }
        keepBystandersClear(guards, ringCenter.x, ringCenter.z, ringRadius + 13);

        let closeEnough = 0;
        let restingCount = 0;
        const n = ringGuards.length;
        for (let i = 0; i < n; i++) {
          const g = ringGuards[i];
          g.encirclementManaged = true;
          g.encircling = false;
          g.encircleHop = 0;
          const slot = itemBlockSlots[i] ?? { x: ringCenter.x + Math.cos(itemFrontAngle) * ITEM_GUARD_FRONT_DIST, z: ringCenter.z + Math.sin(itemFrontAngle) * ITEM_GUARD_FRONT_DIST };
          const distToSlot = Math.hypot(slot.x - g.model.position.x, slot.z - g.model.position.z);
          const faceVenusYaw = Math.atan2(venusPos.x - g.model.position.x, venusPos.z - g.model.position.z);
          // Default to seated rest mode the moment each guard arrives in front of the item,
          // instead of standing upright waiting for stragglers.
          if (g.guardResting || distToSlot <= 2.4) {
            g.guardResting = true;
            g.currentWalkSpeed = 0;
            g.model.position.y = (g.groundY ?? groundLevel) + (street?.elevation?.(g.model.position) ?? 0);
            const turn = normalizeAngle(faceVenusYaw - g.model.rotation.y);
            g.model.rotation.y += turn * (1 - Math.exp(-5.5 * dt));
            if (g.navAgent) {
              g.navAgent.teleport(g.model.position);
              g.navRequestedTarget = null;
            }
            closeEnough++;
            restingCount++;
          } else {
            g.guardResting = false;
            const speed = clamp(distToSlot * 2.8, 22.0, 38.0);
            g.currentWalkSpeed = speed;
            moveGuardToward(g, slot, speed, dt, distToSlot < 3.6 ? faceVenusYaw : null);
            if (g.walkAction) g.walkAction.timeScale = clamp((speed / 10) * (g.gaitCadence || 1), 1.4, 2.6);
            if (distToSlot <= 3.8) closeEnough++;
          }
        }

        const needed = Math.min(n, MIN_RING_GUARDS);
        if (closeEnough >= needed || (restingCount >= 1 && convergeElapsed >= 2.5)) {
          phase = 'encircling';
          ringTime = 0;
          if (itemBlockSlots.length !== ringGuards.length) {
            itemBlockSlots = computeItemFrontSlots(ringCenter.x, ringCenter.z, itemFrontAngle, ringGuards.length, ringGuards[0]?.model.position);
          }
          for (let i = 0; i < ringGuards.length; i++) {
            const g = ringGuards[i];
            const slot = itemBlockSlots[i];
            const distToSlot = slot ? Math.hypot(slot.x - g.model.position.x, slot.z - g.model.position.z) : 0;
            g.encirclementManaged = true;
            g.encircling = false;
            g.guardResting = Boolean(g.guardResting) || distToSlot <= 2.8;
            g.encircleHop = 0;
            if (g.guardResting) g.currentWalkSpeed = 0;
          }
          onLock?.({ mode: 'item', center: { ...ringCenter }, radius: ringRadius, count: ringGuards.length, ballId: targetBallId });
        }
      } else if (phase === 'converging') {
        // Continuously adapt Cupid count to the actual walkable space around Venus so they
        // release extra Cupids instead of squeezing if she enters a narrow spot.
        const priorityBall = findPriorityBall(venusPos, balls);
        const walkedAwayFromItem = !priorityBall || priorityBall.dist > INTERCEPT_ABORT_RANGE;
        if (targetStillPresent && priorityBall && priorityBall.dist > 1) {
          const towardBall = Math.atan2(priorityBall.z - venusPos.z, priorityBall.x - venusPos.x);
          orbitPhase += normalizeAngle(towardBall - orbitPhase) * (1 - Math.exp(-3 * dt));
        }
        const space = probeRingSpace(venusPos.x, venusPos.z, venusVariant, Math.min(available.length, ringGuards.length), orbitPhase);
        if (venusRiding || !targetStillPresent || walkedAwayFromItem || space.count < MIN_RING_GUARDS || ringGuards.length < MIN_RING_GUARDS || convergeElapsed >= CONVERGE_TIMEOUT) {
          clearGuardFlags(guards);
          targetBallId = null;
          phase = 'patrol';
          cooldown = !targetStillPresent ? Math.max(cooldown, 2.2) : walkedAwayFromItem ? 0.9 : 2.0;
          visuals?.updateVisuals({
            active: false, phase, mode, cx: ringCenter.x, cz: ringCenter.z, groundY: ringGroundY,
            radius: ringRadius, orbitPhase, ringTime, ringGuards, reducedMotion, dt, showVisuals,
            venusPos, venusLevitation,
          });
          return phase;
        }

        if (space.count < ringGuards.length) {
          const kept = selectNearestGuards(ringGuards, venusPos.x, venusPos.z, space.count);
          for (const g of ringGuards) {
            if (!kept.includes(g)) {
              g.encirclementManaged = false;
              g.encircling = false;
              g.encircleHop = 0;
              g.pickNewTarget?.();
            }
          }
          ringGuards = assignRingOrder(kept, venusPos.x, venusPos.z, orbitPhase);
        }

        ringVariant = venusVariant;
        ringFullCircle = space.fullCircle;
        ringAnchorAngles = space.anchors;
        ringRadius = space.fullCircle ? radiusForVariant(venusVariant, ringGuards.length) : space.radius;
        ringInnerRadius = innerRadiusForVariant(venusVariant, ringRadius);
        ringOuterRadius = outerRadiusForRing(ringRadius);
        keepBystandersClear(guards, venusPos.x, venusPos.z, ringRadius + 13);

        // Lead slightly ahead of moving Venus so Cupids cut off her path instead of trailing behind.
        const leadX = venusPos.x + clamp(venusVel.x * 0.32, -8.5, 8.5);
        const leadZ = venusPos.z + clamp(venusVel.z * 0.32, -8.5, 8.5);

        let closeEnough = 0;
        const n = ringGuards.length;
        for (let i = 0; i < n; i++) {
          const g = ringGuards[i];
          g.encirclementManaged = true;
          g.encircling = false;
          g.guardResting = false;
          g.encircleHop = 0;
          const slotAngle = ringFullCircle
            ? orbitPhase + (i * Math.PI * 2) / n
            : (ringAnchorAngles[i] ?? (orbitPhase + (i * Math.PI * 2) / n));
          const slot = walkableSlotPoint(leadX, leadZ, slotAngle, ringRadius, ringInnerRadius, g.model.position);
          const distToSlot = Math.hypot(slot.x - g.model.position.x, slot.z - g.model.position.z);
          const speed = clamp(distToSlot * 2.8, 20.0, 36.0);
          g.currentWalkSpeed = speed;
          moveGuardToward(g, slot, speed, dt);
          if (g.walkAction) g.walkAction.timeScale = clamp((speed / 10) * (g.gaitCadence || 1), 1.4, 2.6);
          const radialDist = Math.hypot(g.model.position.x - venusPos.x, g.model.position.z - venusPos.z);
          if (distToSlot <= 4.6 || radialDist <= ringRadius + 4.2) closeEnough++;
        }

        const venusOnGround = venusFootHeight <= groundLevel + (street?.elevation?.(venusPos) ?? 0) + 3.2;
        const needed = Math.max(MIN_RING_GUARDS, Math.ceil(n * 0.75));
        if (venusOnGround && closeEnough >= needed) {
          phase = 'encircling';
          ringTime = 0;
          orbitDir = -orbitDir;
          ringCenter = { x: venusPos.x, z: venusPos.z };
          ringGroundY = groundLevel + (street?.elevation?.(ringCenter) ?? 0);
          const lockedSpace = probeRingSpace(ringCenter.x, ringCenter.z, venusVariant, ringGuards.length, orbitPhase);
          ringFullCircle = lockedSpace.fullCircle;
          ringAnchorAngles = lockedSpace.anchors;
          ringRadius = lockedSpace.fullCircle ? radiusForVariant(venusVariant, ringGuards.length) : lockedSpace.radius;
          ringInnerRadius = innerRadiusForVariant(venusVariant, ringRadius);
          ringOuterRadius = outerRadiusForRing(ringRadius);
          // Re-order cleanly around the locked center to guarantee zero criss-cross.
          ringGuards = assignRingOrder(ringGuards, ringCenter.x, ringCenter.z, ringFullCircle ? orbitPhase : (ringAnchorAngles[0] ?? orbitPhase));
          for (const g of ringGuards) {
            g.encirclementManaged = true;
            g.encircling = true;
            g.guardResting = false;
            g.encircleHop = 0;
          }
          onLock?.({ mode: 'venus', center: { ...ringCenter }, radius: ringRadius, count: ringGuards.length, ballId: targetBallId });
        }
      }
    } else if (phase === 'encircling') {
      ringTime += dt;
      ringGuards = ringGuards.filter(g => available.includes(g));
      const targetBall = targetBallId ? balls.find(b => b.id === targetBallId && b.valid !== false) : null;
      const targetCollected = Boolean(targetBallId && !targetBall);
      if (targetCollected) {
        triggerScatter(guards, 'collected');
      } else if (ringGuards.length < MIN_RING_GUARDS) {
        triggerScatter(guards, 'broken');
      } else if (mode === 'item') {
        if (targetBall) {
          ringCenter = { x: targetBall.x, z: targetBall.z };
          ringGroundY = groundLevel + (street?.elevation?.(ringCenter) ?? 0);
        }
        keepBystandersClear(guards, ringCenter.x, ringCenter.z, ringRadius + 13);

        const venusDist = Math.hypot(venusPos.x - ringCenter.x, venusPos.z - ringCenter.z);
        const footAboveGround = venusFootHeight - ringGroundY;
        const clearedSeatedHeight = footAboveGround >= 5.2;

        // If Venus ignores this guarded Bronze and goes for a DIFFERENT valid Bronze,
        // immediately release this blockade so Cupids pivot right onto her!
        const venusAtOtherValidBall = venusDist > 42 && !venusRiding &&
          balls.some(b => {
            if (b.valid === false || b.id === targetBallId) return false;
            if (defendedBallId && b.id === defendedBallId && defendedBallTimer > 0) return false;
            const d = Math.hypot(b.x - venusPos.x, b.z - venusPos.z);
            return d <= INTERCEPT_ANY_BALL_RANGE || (b.announced && d <= INTERCEPT_ANNOUNCED_RANGE);
          });

        const vaultRadius = ITEM_GUARD_FRONT_DIST + (venusVariant === 'Q' ? 5.2 : 4.2);
        if ((clearedSeatedHeight && venusDist <= vaultRadius) || venusDist <= 6.2) {
          triggerScatter(guards, 'jump');
        } else if (venusAtOtherValidBall) {
          clearGuardFlags(guards);
          targetBallId = null;
          mode = 'venus';
          phase = 'patrol';
          cooldown = 0;
          proactiveCooldown = 1.5;
        } else if (ringTime >= MAX_ITEM_GUARD_DURATION) {
          triggerScatter(guards, 'timeout');
        } else {
          // Cupids lounge in rest mode right in front of the golden ball to deter Venus.
          if (itemBlockSlots.length !== ringGuards.length) {
            itemBlockSlots = computeItemFrontSlots(ringCenter.x, ringCenter.z, itemFrontAngle, ringGuards.length, ringGuards[0]?.model.position);
          }
          const n = ringGuards.length;
          for (let i = 0; i < n; i++) {
            const g = ringGuards[i];
            g.encirclementManaged = true;
            g.encircling = false;
            g.encircleHop = 0;
            const slot = itemBlockSlots[i];
            const faceVenusYaw = Math.atan2(venusPos.x - g.model.position.x, venusPos.z - g.model.position.z);
            const distToSlot = slot ? Math.hypot(slot.x - g.model.position.x, slot.z - g.model.position.z) : 0;
            const distToBall = Math.hypot(ringCenter.x - g.model.position.x, ringCenter.z - g.model.position.z);
            const settledByTime = ringTime >= 2.0 && distToBall <= ITEM_GUARD_FRONT_DIST + 8.5;
            if (slot && distToSlot > 2.4 && !g.guardResting && !settledByTime) {
              const settleSpeed = clamp(distToSlot * 3.4, 12.0, 24.0);
              g.currentWalkSpeed = settleSpeed;
              moveGuardToward(g, slot, settleSpeed, dt, faceVenusYaw);
              if (g.walkAction) g.walkAction.timeScale = clamp((settleSpeed / 10) * (g.gaitCadence || 1), 1.1, 2.0);
            } else {
              g.guardResting = true;
              g.currentWalkSpeed = 0;
              g.model.position.y = (g.groundY ?? groundLevel) + (street?.elevation?.(g.model.position) ?? 0);
              const turn = normalizeAngle(faceVenusYaw - g.model.rotation.y);
              g.model.rotation.y += turn * (1 - Math.exp(-5.5 * dt));
              if (g.navAgent) {
                g.navAgent.teleport(g.model.position);
                g.navRequestedTarget = null;
              }
            }
          }
        }
      } else {
        // Dynamically accommodate if player switched between Biped and Quadruped inside the ring.
        if (ringVariant !== venusVariant) {
          ringVariant = venusVariant;
          ringRadius = radiusForVariant(venusVariant, ringGuards.length);
          ringInnerRadius = innerRadiusForVariant(venusVariant, ringRadius);
          ringOuterRadius = outerRadiusForRing(ringRadius);
        }
        keepBystandersClear(guards, ringCenter.x, ringCenter.z, ringRadius + 13);

        const venusDist = Math.hypot(venusPos.x - ringCenter.x, venusPos.z - ringCenter.z);
        const footAboveGround = venusFootHeight - ringGroundY;
        const clearedWallHeight = footAboveGround >= RING_WALL_HEIGHT * 0.65;

        // Check escape conditions!
        if (venusRiding) {
          triggerScatter(guards, 'ride');
        } else if (
          clearedWallHeight ||
          venusDist >= ringRadius + 1.2
        ) {
          triggerScatter(guards, 'jump');
        } else if (ringTime >= MAX_ENCIRCLE_DURATION) {
          triggerScatter(guards, 'timeout');
        } else {
          // Playful Ring Around the Rosie!
          // In open space, orbit smoothly 360°; in walled/narrow spaces, dance playfully
          // within the open perimeter without pressing Cupids into walls or each other.
          const cadenceBoost = reducedMotion ? 1 : 1 + 0.14 * Math.sin(ringTime * 5.2);
          orbitPhase += orbitDir * ORBIT_ANGULAR_SPEED * cadenceBoost * dt;
          const swayOffset = reducedMotion ? 0 : Math.sin(ringTime * 2.2) * 0.24 * orbitDir;
          const n = ringGuards.length;
          for (let i = 0; i < n; i++) {
            const g = ringGuards[i];
            g.encirclementManaged = true;
            g.encircling = true;
            g.guardResting = false;
            const slotAngle = ringFullCircle
              ? orbitPhase + (i * Math.PI * 2) / n
              : (ringAnchorAngles[i] ?? (orbitPhase + (i * Math.PI * 2) / n)) + swayOffset;
            const slot = walkableSlotPoint(ringCenter.x, ringCenter.z, slotAngle, ringRadius, ringInnerRadius + 0.8, g.model.position);
            // Face along the circle tangent in full orbit, or playfully toward Venus in partial arcs.
            const tangentX = -Math.sin(slotAngle) * orbitDir;
            const tangentZ = Math.cos(slotAngle) * orbitDir;
            const tangentYaw = Math.atan2(tangentX, tangentZ);
            const towardVenusYaw = Math.atan2(ringCenter.x - g.model.position.x, ringCenter.z - g.model.position.z);
            const playfulYaw = ringFullCircle ? tangentYaw - orbitDir * 0.30 : towardVenusYaw;

            const distToSlot = Math.hypot(slot.x - g.model.position.x, slot.z - g.model.position.z);
            const orbitLinearSpeed = Math.max(13.5, ringRadius * ORBIT_ANGULAR_SPEED * 1.45, distToSlot * 5.2);
            g.currentWalkSpeed = orbitLinearSpeed;
            moveGuardToward(g, slot, orbitLinearSpeed, dt, playfulYaw);

            // Playful skipping hop synchronized with Ring Around the Rosie!
            g.encircleHop = reducedMotion
              ? 0
              : Math.abs(Math.sin(ringTime * 5.2 + i * 0.55)) * 1.15;
            if (g.walkAction) g.walkAction.timeScale = 1.55 * (g.gaitCadence || 1);
          }
        }
      }
    } else if (phase === 'scattering') {
      scatterTime += dt;
      const t = clamp(scatterTime / SCATTER_DURATION, 0, 1);
      for (const [g, info] of scatterTargets.entries()) {
        if (!available.includes(g)) continue;
        g.encirclementManaged = true;
        g.encircling = false;
        const speed = 17.5 * (1 - 0.35 * t);
        g.currentWalkSpeed = speed;
        const dx = info.x - g.model.position.x;
        const dz = info.z - g.model.position.z;
        const spinYaw = t < 0.45 && !reducedMotion
          ? g.model.rotation.y + info.spinDir * 8.5 * dt
          : Math.atan2(dx, dz);
        moveGuardToward(g, info, speed, dt, spinYaw);
        // Playful little "we all fall down!" startled hop during early scatter.
        g.encircleHop = (!reducedMotion && t < 0.55)
          ? Math.sin((t / 0.55) * Math.PI) * 1.6
          : 0;
        if (g.walkAction) g.walkAction.timeScale = 2.0 * (g.gaitCadence || 1);
      }

      if (scatterTime >= SCATTER_DURATION) {
        for (const g of scatterTargets.keys()) {
          g.encirclementManaged = false;
          g.encircling = false;
          g.encircleHop = 0;
          g.pickNewTarget?.();
        }
        clearGuardFlags(guards);
        mode = 'venus';
        phase = 'patrol';
      }
    }

    visuals?.updateVisuals({
      active,
      phase,
      mode,
      cx: ringCenter.x,
      cz: ringCenter.z,
      groundY: ringGroundY,
      radius: ringRadius,
      orbitPhase,
      ringTime,
      ringGuards,
      reducedMotion,
      dt,
      showVisuals,
      venusPos,
      venusLevitation,
    });

    return phase;
  }

  function getBarrier() {
    if (phase !== 'encircling' || mode !== 'venus') return null;
    return {
      active: true,
      mode,
      cx: ringCenter.x,
      cz: ringCenter.z,
      radius: ringRadius,
      innerRadius: ringInnerRadius,
      outerRadius: ringOuterRadius,
      wallHeight: RING_WALL_HEIGHT,
      groundY: ringGroundY,
    };
  }

  function isTrapped() {
    return phase === 'encircling' && mode === 'venus';
  }

  function isGuardingItem() {
    return phase === 'encircling' && mode === 'item';
  }

  function shouldBoostJump(venusPos = null) {
    if (phase !== 'encircling') return false;
    if (mode === 'venus') return true;
    if (!venusPos) return true;
    const dist = Math.hypot(venusPos.x - ringCenter.x, venusPos.z - ringCenter.z);
    return dist <= ringOuterRadius + 16;
  }

  function isActive() {
    return phase !== 'patrol';
  }

  function isHarassing() {
    return harassing;
  }

  function onItemCollected(guards = [], itemId = null) {
    if (itemId) {
      defendedBallId = itemId;
      defendedBallTimer = DEFENDED_BALL_GRACE;
    }
    harassing = false;
    if (phase === 'encircling') {
      triggerScatter(guards, 'collected');
    } else if (phase === 'converging') {
      for (const g of ringGuards) g.pickNewTarget?.();
      clearGuardFlags(guards);
      targetBallId = null;
      mode = 'venus';
      phase = 'patrol';
      cooldown = Math.max(cooldown, 2.2);
      proactiveCooldown = Math.max(proactiveCooldown, 2.6);
      visuals?.updateVisuals({
        active: false, phase, mode, cx: ringCenter.x, cz: ringCenter.z, groundY: ringGroundY,
        radius: ringRadius, orbitPhase, ringTime, ringGuards, reducedMotion: false, dt: 0.1, showVisuals: false,
        venusPos: null, venusLevitation: 0,
      });
    } else {
      cooldown = Math.max(cooldown, 2.2);
      proactiveCooldown = Math.max(proactiveCooldown, 2.6);
    }
  }

  function dispose() {
    visuals?.dispose();
  }

  return {
    update,
    reset,
    onItemCollected,
    getBarrier,
    isTrapped,
    isGuardingItem,
    shouldBoostJump,
    isActive,
    isHarassing,
    dispose,
    get phase() { return phase; },
    get mode() { return mode; },
    get targetBallId() { return targetBallId; },
    get center() { return ringCenter; },
    get radius() { return ringRadius; },
    get outerRadius() { return ringOuterRadius; },
    get count() { return ringGuards.length; },
  };
}
