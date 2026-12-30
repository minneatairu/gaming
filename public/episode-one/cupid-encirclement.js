// Playful "Ring Around the Rosie" Cupid encirclement controller.
// Cupids converge around Venus (especially as she nears a Bronze),
// lock into a rotating linked ring wall that blocks walking escape,
// and scatter playfully when Venus jumps out over the circle.

const INTERCEPT_ANNOUNCED_RANGE = 42;
const INTERCEPT_ANY_BALL_RANGE = 32;
const INTERCEPT_ABORT_RANGE = 52;
const HARASS_RANGE = 46;
const PROACTIVE_GUARD_RANGE = 140;
const PROACTIVE_VENUS_RANGE = 68;
const PROACTIVE_VENUS_UNANNOUNCED_RANGE = 52;
const PROACTIVE_VENUS_ABORT_RANGE = 96;
const OBSERVE_WATCH_ENTER = 44;
const OBSERVE_WATCH_EXIT = 50;
const OBSERVE_YIELD_ENTER = 17.5;
const OBSERVE_YIELD_EXIT = 19.5;
const OBSERVE_PATH_LOOKAHEAD = 25;
const OBSERVE_PATH_HALF_WIDTH = 10.5;
const ITEM_RING_CLEARANCE = 24;
const PROACTIVE_INTERCEPT_ITEM_CHANCE = 0.15;
const DEFENDED_BALL_GRACE = 5.5;
const ESCAPE_COOLDOWN_MIN = 8.0;
const ESCAPE_COOLDOWN_MAX = 12.0;
const CONVERGE_TIMEOUT = 14;
const ITEM_CONVERGE_TIMEOUT = 16;
const MAX_ENCIRCLE_DURATION = 22;
const MAX_ITEM_GUARD_DURATION = 13;
const DEFAULT_CUPID_COLLECT_DURATION = 2.0; // consecutive seconds of completed Venus encirclement before CUPIDs collect the targeted Bronze
const SCATTER_DURATION = 1.35;
const ORBIT_ANGULAR_SPEED = 1.22; // rad/s (~5.15s per joyful revolution)
const RING_WALL_HEIGHT = 7.4; // world units: blocks walking, cleanly cleared by jumping
const RING_RIBBON_HEIGHT = 4.35;
const LEVITATION_MOTE_COUNT = 26;
const RIBBON_SEGMENTS_PER_ARC = 24;
const HALO_TUBE_RATIO = 0.016;
const MIN_CUPID_SPACING = 10.6; // world units center-to-center so Cupids never squeeze together
const MAX_RING_GUARDS = 4;
const MAX_ITEM_BLOCKERS = 3;
const ITEM_GUARD_FRONT_DIST = 9.0;
const ITEM_GUARD_SPACING = 10.4;
const PREFERRED_MIN_RING_GUARDS = 3;
const MIN_RING_GUARDS = 2;
const SPACE_PROBE_COUNT = 36;
const FULL_CIRCLE_SAMPLES = 36;
const SLOT_CLEARANCE_MARGIN = 1.6;
const MAX_PARTIAL_SWAY = 0.18;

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

function createHypnoticBandTexture(THREE, repeats = 6) {
  if (typeof document === 'undefined') return null;
  const width = 256;
  const height = 32;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  ctx.clearRect(0, 0, width, height);
  // Smooth sinusoidal luminous pulse wave along U (hypnotic flowing glow, no hard dashes)
  const img = ctx.createImageData(width, height);
  const data = img.data;
  for (let x = 0; x < width; x++) {
    const u = (x / width) * Math.PI * 2;
    const wave = 0.42 + 0.58 * Math.pow(0.5 + 0.5 * Math.sin(u), 1.4);
    for (let y = 0; y < height; y++) {
      const vNorm = Math.abs((y + 0.5) / height - 0.5) * 2;
      const core = 0.58 + 0.42 * Math.cos(vNorm * Math.PI * 0.5);
      const alpha = Math.round(clamp(wave * core, 0, 1) * 255);
      const idx = (y * width + x) * 4;
      data[idx] = 255;
      data[idx + 1] = 255;
      data[idx + 2] = 255;
      data[idx + 3] = alpha;
    }
  }
  ctx.putImageData(img, 0, 0);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(repeats, 1);
  return texture;
}

// Fill a pre-allocated non-indexed 4-sided cylindrical tube BufferGeometry around a closed loop
// of points with an exact uniform world-space tube radius so every Ring Around the Rosie line
// has identical thickness from every viewing angle.
function writeUniformClosedTube(pts, segCount, tubeRadius, posArray, uvArray) {
  if (segCount < 3) return 0;
  const ringX = new Float32Array((segCount + 1) * 4);
  const ringY = new Float32Array((segCount + 1) * 4);
  const ringZ = new Float32Array((segCount + 1) * 4);

  for (let k = 0; k <= segCount; k++) {
    const idx = k % segCount;
    const prevIdx = (idx - 1 + segCount) % segCount;
    const nextIdx = (idx + 1) % segCount;
    const px = pts[idx * 3];
    const py = pts[idx * 3 + 1];
    const pz = pts[idx * 3 + 2];

    let tx = pts[nextIdx * 3] - pts[prevIdx * 3];
    let ty = pts[nextIdx * 3 + 1] - pts[prevIdx * 3 + 1];
    let tz = pts[nextIdx * 3 + 2] - pts[prevIdx * 3 + 2];
    const tLen = Math.hypot(tx, ty, tz) || 1;
    tx /= tLen;
    ty /= tLen;
    tz /= tLen;

    // Orthonormal cross-section frame (N = normalize(T x Up), B = normalize(N x T))
    let nx = -tz;
    let ny = 0;
    let nz = tx;
    const nLen = Math.hypot(nx, ny, nz);
    if (nLen > 1e-4) {
      nx /= nLen;
      nz /= nLen;
    } else {
      nx = 1;
      ny = 0;
      nz = 0;
    }
    let bx = ny * tz - nz * ty;
    let by = nz * tx - nx * tz;
    let bz = nx * ty - ny * tx;
    const bLen = Math.hypot(bx, by, bz) || 1;
    bx /= bLen;
    by /= bLen;
    bz /= bLen;

    const base = k * 4;
    ringX[base] = px + nx * tubeRadius;
    ringY[base] = py + ny * tubeRadius;
    ringZ[base] = pz + nz * tubeRadius;

    ringX[base + 1] = px + bx * tubeRadius;
    ringY[base + 1] = py + by * tubeRadius;
    ringZ[base + 1] = pz + bz * tubeRadius;

    ringX[base + 2] = px - nx * tubeRadius;
    ringY[base + 2] = py - ny * tubeRadius;
    ringZ[base + 2] = pz - nz * tubeRadius;

    ringX[base + 3] = px - bx * tubeRadius;
    ringY[base + 3] = py - by * tubeRadius;
    ringZ[base + 3] = pz - bz * tubeRadius;
  }

  let vPtr = 0;
  for (let i = 0; i < segCount; i++) {
    const u0 = i / segCount;
    const u1 = (i + 1) / segCount;
    const aBase = i * 4;
    const bBase = (i + 1) * 4;
    for (let f = 0; f < 4; f++) {
      const fNext = (f + 1) & 3;
      const v0 = f * 0.25;
      const v1 = (f + 1) * 0.25;

      const a0 = aBase + f;
      const a1 = aBase + fNext;
      const b0 = bBase + f;
      const b1 = bBase + fNext;

      // Triangle 1: a0 -> b0 -> b1
      posArray[vPtr * 3] = ringX[a0]; posArray[vPtr * 3 + 1] = ringY[a0]; posArray[vPtr * 3 + 2] = ringZ[a0];
      uvArray[vPtr * 2] = u0; uvArray[vPtr * 2 + 1] = v0; vPtr++;

      posArray[vPtr * 3] = ringX[b0]; posArray[vPtr * 3 + 1] = ringY[b0]; posArray[vPtr * 3 + 2] = ringZ[b0];
      uvArray[vPtr * 2] = u1; uvArray[vPtr * 2 + 1] = v0; vPtr++;

      posArray[vPtr * 3] = ringX[b1]; posArray[vPtr * 3 + 1] = ringY[b1]; posArray[vPtr * 3 + 2] = ringZ[b1];
      uvArray[vPtr * 2] = u1; uvArray[vPtr * 2 + 1] = v1; vPtr++;

      // Triangle 2: a0 -> b1 -> a1
      posArray[vPtr * 3] = ringX[a0]; posArray[vPtr * 3 + 1] = ringY[a0]; posArray[vPtr * 3 + 2] = ringZ[a0];
      uvArray[vPtr * 2] = u0; uvArray[vPtr * 2 + 1] = v0; vPtr++;

      posArray[vPtr * 3] = ringX[b1]; posArray[vPtr * 3 + 1] = ringY[b1]; posArray[vPtr * 3 + 2] = ringZ[b1];
      uvArray[vPtr * 2] = u1; uvArray[vPtr * 2 + 1] = v1; vPtr++;

      posArray[vPtr * 3] = ringX[a1]; posArray[vPtr * 3 + 1] = ringY[a1]; posArray[vPtr * 3 + 2] = ringZ[a1];
      uvArray[vPtr * 2] = u0; uvArray[vPtr * 2 + 1] = v1; vPtr++;
    }
  }
  return vPtr;
}

function createRingVisuals(THREE, world, colorHex) {
  if (!THREE || !world) return null;

  const palette = deriveCupidPalette(colorHex);

  const group = new THREE.Group();
  group.visible = false;
  world.add(group);

  // 1. Twin counter-weaving hypnotic glowing garlands between Cupids (exact uniform tube width)
  const maxRibbonSegments = 8 * RIBBON_SEGMENTS_PER_ARC;
  const maxTubeVertices = maxRibbonSegments * 24;
  const ribbonCurvePoints = new Float32Array((maxRibbonSegments + 1) * 3);
  const accentCurvePoints = new Float32Array((maxRibbonSegments + 1) * 3);

  const ribbonPositions = new Float32Array(maxTubeVertices * 3);
  const ribbonUvs = new Float32Array(maxTubeVertices * 2);
  const ribbonGeo = new THREE.BufferGeometry();
  ribbonGeo.setAttribute('position', new THREE.BufferAttribute(ribbonPositions, 3));
  ribbonGeo.setAttribute('uv', new THREE.BufferAttribute(ribbonUvs, 2));
  ribbonGeo.setDrawRange(0, 0);

  const ribbonTex = createHypnoticBandTexture(THREE, 8);
  const ribbonMat = new THREE.MeshBasicMaterial({
    map: ribbonTex,
    color: palette.baseHex,
    transparent: true,
    opacity: 0,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    toneMapped: false,
  });
  const ribbonLine = new THREE.Mesh(ribbonGeo, ribbonMat);
  ribbonLine.frustumCulled = false;
  ribbonLine.renderOrder = 3;
  group.add(ribbonLine);

  // Counter-phased twin hypnotic helix strand with identical uniform width
  const accentPositions = new Float32Array(maxTubeVertices * 3);
  const accentUvs = new Float32Array(maxTubeVertices * 2);
  const accentGeo = new THREE.BufferGeometry();
  accentGeo.setAttribute('position', new THREE.BufferAttribute(accentPositions, 3));
  accentGeo.setAttribute('uv', new THREE.BufferAttribute(accentUvs, 2));
  accentGeo.setDrawRange(0, 0);

  const accentTex = createHypnoticBandTexture(THREE, 8);
  const accentMat = new THREE.MeshBasicMaterial({
    map: accentTex,
    color: palette.paleHex,
    transparent: true,
    opacity: 0,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    toneMapped: false,
  });
  const accentLine = new THREE.Mesh(accentGeo, accentMat);
  accentLine.frustumCulled = false;
  accentLine.renderOrder = 3;
  group.add(accentLine);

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

  // Unit-radius torus with uniform tube thickness shared across all hypnotic levitation rings
  const haloGeo = new THREE.TorusGeometry(1, HALO_TUBE_RATIO, 12, 80);
  const haloTextures = [
    createHypnoticBandTexture(THREE, 5),
    createHypnoticBandTexture(THREE, 5),
    createHypnoticBandTexture(THREE, 5),
  ];
  const haloMaterials = [
    new THREE.MeshBasicMaterial({
      map: haloTextures[0],
      color: palette.midHex,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
    }),
    new THREE.MeshBasicMaterial({
      map: haloTextures[1],
      color: palette.paleHex,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
    }),
    new THREE.MeshBasicMaterial({
      map: haloTextures[2],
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

      // Synchronized gyroscopic levitation rings orbiting Venus — all identical diameter & tube width
      {
        const phaseStep = (Math.PI * 2) / haloMeshes.length;
        for (let i = 0; i < haloMeshes.length; i++) {
          const halo = haloMeshes[i];
          const mat = haloMaterials[i];
          const phase = i * phaseStep;
          const dir = i % 2 === 0 ? 1 : -1;
          const wave = reducedMotion ? Math.sin(phase) : Math.sin(ringTime * 1.65 + phase);
          const tiltWave = reducedMotion ? Math.cos(phase) : Math.cos(ringTime * 1.15 + phase);
          const haloY = groundY + lift + 5.4 + wave * 1.55;
          halo.position.set(vx, haloY, vz);
          // Lock every levitation ring to the exact same radius so none appears larger or thicker
          halo.scale.setScalar(auraRadius);
          halo.rotation.x = Math.PI / 2 + (reducedMotion ? 0.24 * dir : Math.sin(ringTime * 1.25 + phase) * 0.38);
          halo.rotation.y = reducedMotion ? 0.22 * tiltWave : Math.cos(ringTime * 1.05 + phase) * 0.34;
          halo.rotation.z = reducedMotion ? phase : ringTime * 1.45 * dir + phase;
          if (haloTextures[i] && !reducedMotion) {
            haloTextures[i].offset.x = (haloTextures[i].offset.x - dt * 1.35 * dir + 1) % 1;
          }
          const pulse = reducedMotion ? 0.14 : (0.5 + 0.5 * Math.sin(ringTime * 2.8 + phase)) * 0.28;
          mat.opacity = levitationAlpha * (0.64 + pulse);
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

    // Twin hypnotic braided garlands connecting adjacent Cupids at the exact same tube width as the halos
    const auraRadius = clamp((radius || 10.6) * 0.56, 5.4, 9.2);
    const uniformTubeRadius = auraRadius * HALO_TUBE_RATIO;
    const count = Math.min(ringGuards.length, 8);
    if (count >= MIN_RING_GUARDS) {
      let ptr = 0;
      const totalSegs = count * RIBBON_SEGMENTS_PER_ARC;
      const writeHelixPoint = (baseX, baseY, baseZ, sampleIdx) => {
        const loopFrac = sampleIdx / totalSegs;
        const helixPhase = loopFrac * Math.PI * 2 * 4 - (reducedMotion ? 0 : ringTime * 3.4);
        const vWave = Math.sin(helixPhase) * (reducedMotion ? 0.32 : 0.56);
        const rWave = Math.cos(helixPhase) * (reducedMotion ? 0.18 : 0.34);
        const dx = baseX - cx;
        const dz = baseZ - cz;
        const radLen = Math.hypot(dx, dz) || 1;
        const outX = dx / radLen;
        const outZ = dz / radLen;

        ribbonCurvePoints[ptr * 3] = baseX + outX * rWave;
        ribbonCurvePoints[ptr * 3 + 1] = baseY + vWave;
        ribbonCurvePoints[ptr * 3 + 2] = baseZ + outZ * rWave;

        accentCurvePoints[ptr * 3] = baseX - outX * rWave;
        accentCurvePoints[ptr * 3 + 1] = baseY - vWave;
        accentCurvePoints[ptr * 3 + 2] = baseZ - outZ * rWave;
        ptr++;
      };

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
            const sag = Math.sin(t * Math.PI) * (reducedMotion ? 0.45 : 0.62 + Math.sin(ringTime * 3.8 + arc.idx) * 0.18);
            const x = cx + Math.cos(theta) * rr;
            const z = cz + Math.sin(theta) * rr;
            const y = arc.startY + (arc.endY - arc.startY) * t - sag;
            writeHelixPoint(x, y, z, ptr);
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
            const sag = Math.sin(t * Math.PI) * (reducedMotion ? 0.5 : 0.65 + Math.sin(ringTime * 3.8 + i) * 0.18);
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
            writeHelixPoint(x, y, z, ptr);
          }
        }
      }

      const ribbonVerts = writeUniformClosedTube(ribbonCurvePoints, ptr, uniformTubeRadius, ribbonPositions, ribbonUvs);
      const accentVerts = writeUniformClosedTube(accentCurvePoints, ptr, uniformTubeRadius, accentPositions, accentUvs);

      ribbonGeo.setDrawRange(0, ribbonVerts);
      ribbonGeo.attributes.position.needsUpdate = true;
      ribbonGeo.attributes.uv.needsUpdate = true;
      accentGeo.setDrawRange(0, accentVerts);
      accentGeo.attributes.position.needsUpdate = true;
      accentGeo.attributes.uv.needsUpdate = true;

      if (!reducedMotion) {
        if (ribbonTex) ribbonTex.offset.x = (ribbonTex.offset.x - dt * 1.15 + 1) % 1;
        if (accentTex) accentTex.offset.x = (accentTex.offset.x + dt * 1.15 + 1) % 1;
      }

      const shimmerA = reducedMotion ? 0.86 : 0.74 + 0.2 * Math.sin(ringTime * 3.1);
      const shimmerB = reducedMotion ? 0.78 : 0.74 + 0.2 * Math.cos(ringTime * 3.1);
      ribbonMat.opacity = visualAlpha * shimmerA;
      accentMat.opacity = visualAlpha * shimmerB;
    } else {
      ribbonGeo.setDrawRange(0, 0);
      accentGeo.setDrawRange(0, 0);
    }

  }

  function dispose() {
    group.removeFromParent();
    levitationGroup.removeFromParent();
    ribbonGeo.dispose();
    ribbonMat.dispose();
    ribbonTex?.dispose();
    accentGeo.dispose();
    accentMat.dispose();
    accentTex?.dispose();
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
    for (const tex of haloTextures) tex?.dispose();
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
  onCupidCollect,
  collectDuration = DEFAULT_CUPID_COLLECT_DURATION,
} = {}) {
  const configuredCollectDuration =
    typeof collectDuration === 'number' && Number.isFinite(collectDuration) && collectDuration > 0
      ? collectDuration
      : collectDuration === Infinity
        ? Infinity
        : DEFAULT_CUPID_COLLECT_DURATION;
  const visuals = createRingVisuals(THREE, world, color);
  const worldRangeScale = (Number.isFinite(street?.scale) && street.scale > 0 ? street.scale : 6.5) / 6.5;
  const interceptAnnouncedRange = INTERCEPT_ANNOUNCED_RANGE * worldRangeScale;
  const interceptAnyBallRange = INTERCEPT_ANY_BALL_RANGE * worldRangeScale;
  const interceptAbortRange = INTERCEPT_ABORT_RANGE * worldRangeScale;
  const harassRange = HARASS_RANGE * worldRangeScale;
  const proactiveGuardRange = PROACTIVE_GUARD_RANGE * worldRangeScale;
  const proactiveVenusRange = PROACTIVE_VENUS_RANGE * worldRangeScale;
  const proactiveVenusUnannouncedRange = PROACTIVE_VENUS_UNANNOUNCED_RANGE * worldRangeScale;
  const proactiveVenusAbortRange = PROACTIVE_VENUS_ABORT_RANGE * worldRangeScale;
  const observeRangeScale = Math.min(worldRangeScale, 1.3);
  const observeWatchEnter = OBSERVE_WATCH_ENTER * observeRangeScale;
  const observeWatchExit = OBSERVE_WATCH_EXIT * observeRangeScale;
  const observePathLookahead = OBSERVE_PATH_LOOKAHEAD * worldRangeScale;
  const itemRingClearance = ITEM_RING_CLEARANCE * worldRangeScale;
  const switchBallThreshold = 34 * worldRangeScale;
  const otherBallThreshold = 42 * worldRangeScale;

  let phase = 'patrol'; // 'patrol' | 'converging' | 'encircling' | 'scattering'
  let mode = 'venus'; // 'venus' (trap Venus inside) | 'item' (proactively encircle & block a Bronze)
  let harassing = false;
  let soloBlocking = false;
  let observingCount = 0;
  let cooldown = 1.6;
  let proactiveCooldown = 2.4;
  let escapeCooldown = 0;
  let convergeElapsed = 0;
  let ringTime = 0;
  let itemConfrontTime = 0;
  let collectHoldTime = 0;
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
  let ringAnchorSlots = [];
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
    const base = variant === 'Q' ? 18.0 : 10.6;
    const minForCount = count > 2 ? MIN_CUPID_SPACING / (2 * Math.sin(Math.PI / count)) : base;
    return Math.max(base, minForCount);
  }

  function innerRadiusForVariant(variant, radius) {
    return variant === 'Q' ? Math.max(12.0, radius - 3.2) : Math.max(6.8, radius - 2.65);
  }

  function outerRadiusForRing(radius) {
    return radius + 1.8;
  }

  function eligibleGuards(guards) {
    return guards.filter(
      g => g && g.model?.visible && g.hasLanded !== false &&
        g.state === 'walking' &&
        !g.handoffMotion && !g.performanceRetired
    );
  }

  function clearGuardFlags(guards) {
    for (const g of guards) {
      g.encirclementManaged = false;
      g.encircling = false;
      g.holdingPosition = false;
      g.observingVenus = false;
      g.passiveYieldTarget = null;
      g.encircleHop = 0;
      g.ringDetachTime = 0;
      g.soloBarking = false;
    }
    ringGuards = [];
    ringAnchorAngles = [];
    ringAnchorSlots = [];
    itemBlockSlots = [];
    scatterTargets.clear();
  }

  function maxAngularGapAround(selectedGuards, cx, cz) {
    if (selectedGuards.length < 2) return Math.PI * 2;
    const angles = selectedGuards
      .map(g => Math.atan2(g.model.position.z - cz, g.model.position.x - cx))
      .sort((a, b) => a - b);
    let maxGap = 0;
    for (let i = 0; i < angles.length; i++) {
      const next = i + 1 < angles.length ? angles[i + 1] : angles[0] + Math.PI * 2;
      const gap = next - angles[i];
      if (gap > maxGap) maxGap = gap;
    }
    return maxGap;
  }

  function reset(guards = []) {
    phase = 'patrol';
    mode = 'venus';
    harassing = false;
    soloBlocking = false;
    observingCount = 0;
    cooldown = 2.5;
    proactiveCooldown = 1.6;
    escapeCooldown = 0;
    convergeElapsed = 0;
    ringTime = 0;
    itemConfrontTime = 0;
    collectHoldTime = 0;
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

  // Find the most relevant active valid Bronze Venus is trying to reach.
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
      if (closing >= 4.0 && d <= harassRange) {
        const score = d - closing * 1.4 - (b.announced ? 14 : 0);
        if (score < headingScore) {
          headingScore = score;
          headingCand = entry;
        }
      }
    }
    if (headingCand) return headingCand;
    if (announced && announced.dist <= interceptAnnouncedRange) return announced;
    if (nearest && nearest.dist <= interceptAnyBallRange) return nearest;
    return announced || nearest;
  }

  // Pick a valid uncollected Bronze that Cupids can proactively guard once Venus
  // begins approaching its stretch of Igùn Street. While she is simply exploring
  // elsewhere, Cupids stay passive and observant rather than sprinting across the street.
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
      if (venusDist < itemRingClearance) continue;
      const closing = closingRateToward(venusPos, b);
      if (!b.announced && closing < 4.0) continue;
      const baseVenusCap = b.announced ? proactiveVenusRange : proactiveVenusUnannouncedRange;
      const venusCap = closing >= 3.0 ? Math.max(baseVenusCap, proactiveVenusRange + 8 * worldRangeScale) : baseVenusCap;
      if (venusDist > venusCap) continue;
      const guardDist = minGuardDist(b);
      if (guardDist > proactiveGuardRange) continue;
      const score = venusDist * 0.72 + guardDist * 0.28 - (b.announced ? 26 : 0) - Math.max(0, closing) * 2.2;
      if (score < bestScore) {
        bestScore = score;
        best = { ...b, dist: venusDist, guardDist, closing };
      }
    }
    return best;
  }

  // Pick a valid non-grace Bronze only when Venus is genuinely approaching it so Cupids
  // become alert and obstruct her approach without interfering when she is just walking the street.
  function findHarassBall(venusPos, balls) {
    if (!balls?.length) return null;
    let best = null;
    let bestScore = Infinity;
    for (const b of balls) {
      if (b.valid === false) continue;
      if (defendedBallId && b.id === defendedBallId && defendedBallTimer > 0) continue;
      const d = Math.hypot(b.x - venusPos.x, b.z - venusPos.z);
      if (d > harassRange) continue;
      const closing = closingRateToward(venusPos, b);
      const approaching = d <= interceptAnyBallRange ||
        (b.announced && d <= interceptAnnouncedRange) ||
        (closing >= 3.0 && d <= harassRange);
      if (!approaching) continue;
      const score = d - (b.announced ? 16 : 0) - Math.max(0, closing) * 2.5;
      if (score < bestScore) {
        bestScore = score;
        best = { ...b, dist: d, closing };
      }
    }
    return best;
  }

  // While Venus is simply exploring Igùn Street (not approaching an auction item), nearby Cupids
  // stay passive and calmly observe her from a respectful distance — stepping aside if she walks
  // directly toward them so they never obstruct her from simply walking.
  function updatePassiveObservation(available, venusPos, venusRiding, prevObserving, dt) {
    observingCount = 0;
    if (!venusPos || venusRiding) return;
    const vSpeed = Math.hypot(venusVel.x, venusVel.z);
    const moving = vSpeed > 1.0;
    const vDirX = moving ? venusVel.x / vSpeed : 0;
    const vDirZ = moving ? venusVel.z / vSpeed : 0;

    for (const g of available) {
      if (g.encirclementManaged || g.encircling) continue;
      const p = g.model.position;
      const rx = p.x - venusPos.x;
      const rz = p.z - venusPos.z;
      const dist = Math.hypot(rx, rz);
      const wasObs = prevObserving.has(g);

      const ahead = moving ? (rx * vDirX + rz * vDirZ) : 0;
      const lateral = moving ? (rx * (-vDirZ) + rz * vDirX) : 0;
      const blockingLane = moving && ahead > 0 && ahead < observePathLookahead &&
        Math.abs(lateral) < OBSERVE_PATH_HALF_WIDTH;
      const yieldDist = wasObs ? OBSERVE_YIELD_ENTER : OBSERVE_YIELD_EXIT;
      const tooClose = dist < yieldDist;

      if (tooClose || blockingLane) {
        g.observingVenus = false;
        // Pick a clear step-aside point off Venus's walking line so she passes unobstructed.
        let picked = null;
        if (blockingLane) {
          const sideSign = lateral >= 0 ? 1 : -1;
          const lateralTarget = Math.max(OBSERVE_PATH_HALF_WIDTH + 5.0, Math.abs(lateral) + 7.0);
          for (const sign of [sideSign, -sideSign]) {
            const cand = {
              x: venusPos.x + vDirX * Math.max(ahead, 8) + (-vDirZ) * lateralTarget * sign,
              z: venusPos.z + vDirZ * Math.max(ahead, 8) + vDirX * lateralTarget * sign,
            };
            if (canWalkStatic(cand, p)) {
              picked = cand;
              break;
            }
          }
        }
        if (!picked) {
          const awayAngle = dist > 0.1 ? Math.atan2(rz, rx) : (g.id || 1) * 1.3;
          const targetDist = OBSERVE_YIELD_EXIT + 5.5;
          for (const off of [0, 0.55, -0.55, 1.1, -1.1]) {
            const cand = {
              x: venusPos.x + Math.cos(awayAngle + off) * targetDist,
              z: venusPos.z + Math.sin(awayAngle + off) * targetDist,
            };
            if (canWalkStatic(cand, p)) {
              picked = cand;
              break;
            }
          }
        }
        g.passiveYieldTarget = picked;
        continue;
      }

      const watchLimit = wasObs ? observeWatchExit : observeWatchEnter;
      if (dist <= watchLimit) {
        g.observingVenus = true;
        g.passiveYieldTarget = null;
        observingCount += 1;
        const faceVenusYaw = Math.atan2(venusPos.x - p.x, venusPos.z - p.z);
        const turn = normalizeAngle(faceVenusYaw - g.model.rotation.y);
        g.model.rotation.y += turn * (1 - Math.exp(-3.4 * dt));
      } else {
        g.observingVenus = false;
        g.passiveYieldTarget = null;
      }
    }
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

  // Assign Cupids to partial-arc slots minimizing total squared travel distance
  // (guaranteed non-crossing in 2D) while preserving the slots' monotonic arc order.
  function assignArcOrder(activeGuards, cx, cz, slots) {
    const n = activeGuards.length;
    if (!n) return [];
    if (!slots || slots.length < n) return assignRingOrder(activeGuards, cx, cz, slots?.[0]?.angle ?? 0);
    if (n <= 4) {
      let bestOrder = null;
      let bestCost = Infinity;
      const used = new Array(n).fill(false);
      const current = new Array(n);
      const search = (slotIdx, cost) => {
        if (cost >= bestCost) return;
        if (slotIdx === n) {
          bestCost = cost;
          bestOrder = current.slice();
          return;
        }
        const target = slots[slotIdx].point;
        for (let i = 0; i < n; i++) {
          if (used[i]) continue;
          const p = activeGuards[i].model.position;
          const dx = p.x - target.x;
          const dz = p.z - target.z;
          used[i] = true;
          current[slotIdx] = activeGuards[i];
          search(slotIdx + 1, cost + dx * dx + dz * dz);
          used[i] = false;
        }
      };
      search(0, 0);
      if (bestOrder) return bestOrder;
    }
    const startAng = slots[0].angle;
    const endAng = slots[n - 1].angle;
    const arcSpan = ((endAng - startAng) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2);
    const gapMid = normalizeAngle(endAng + (Math.PI * 2 - arcSpan) * 0.5);
    const progressFromGap = ang => ((ang - gapMid) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2);
    return [...activeGuards].sort((a, b) => {
      const angA = Math.atan2(a.model.position.z - cz, a.model.position.x - cx);
      const angB = Math.atan2(b.model.position.z - cz, b.model.position.x - cx);
      return progressFromGap(angA) - progressFromGap(angB);
    });
  }

  // Project a desired ring point onto walkable street ground (respecting walls, stalls, and vehicles).
  function canWalkStatic(point, fallback) {
    return street?.canWalk ? street.canWalk(point, fallback) : true;
  }

  // True when a point has extra breathing room around it so Cupids don't wedge
  // themselves tightly against stall posts or house walls.
  function hasClearMargin(point, margin = SLOT_CLEARANCE_MARGIN) {
    if (!canWalkStatic(point)) return false;
    if (margin <= 0) return true;
    return (
      canWalkStatic({ x: point.x + margin, z: point.z }, point) &&
      canWalkStatic({ x: point.x - margin, z: point.z }, point) &&
      canWalkStatic({ x: point.x, z: point.z + margin }, point) &&
      canWalkStatic({ x: point.x, z: point.z - margin }, point)
    );
  }

  // Verify the entire 360° circular orbit path at `radius` is free of stall posts,
  // poles, and walls before allowing full-circle orbiting.
  function isFullRingClear(cx, cz, radius) {
    for (let i = 0; i < FULL_CIRCLE_SAMPLES; i++) {
      const ang = (i * Math.PI * 2) / FULL_CIRCLE_SAMPLES;
      const pt = { x: cx + Math.cos(ang) * radius, z: cz + Math.sin(ang) * radius };
      if (!canWalkStatic(pt)) return false;
    }
    return true;
  }

  // Order partial-arc anchors sequentially starting just after the largest angular gap
  // so the open arc never wraps back across a stall or wall.
  function orderArcSlots(picked) {
    if (picked.length <= 1) return picked;
    const sorted = [...picked].sort((a, b) => normalizeAngle(a.angle) - normalizeAngle(b.angle));
    let largestGap = -1;
    let startIdx = 0;
    for (let i = 0; i < sorted.length; i++) {
      const curr = normalizeAngle(sorted[i].angle);
      const next = normalizeAngle(sorted[(i + 1) % sorted.length].angle);
      const gap = ((next - curr) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) || Math.PI * 2;
      if (gap > largestGap) {
        largestGap = gap;
        startIdx = (i + 1) % sorted.length;
      }
    }
    const ordered = [];
    for (let i = 0; i < sorted.length; i++) ordered.push(sorted[(startIdx + i) % sorted.length]);
    return ordered;
  }

  // Compute safe per-slot angular sway bounds [swayMin, swayMax] so swaying Cupids
  // in a partial arc near stalls never collide with stall posts or crowd each other.
  function attachSafeSwayBounds(cx, cz, slots) {
    const step = 0.03;
    const maxSteps = Math.round(MAX_PARTIAL_SWAY / step);
    const results = slots.map(s => ({ ...s, swayMin: 0, swayMax: 0 }));
    for (let i = 0; i < results.length; i++) {
      const slot = results[i];
      for (const dir of [-1, 1]) {
        let best = 0;
        let prevPt = slot.point;
        for (let k = 1; k <= maxSteps; k++) {
          const offset = dir * k * step;
          const pt = {
            x: cx + Math.cos(slot.angle + offset) * slot.r,
            z: cz + Math.sin(slot.angle + offset) * slot.r,
          };
          if (!canWalkStatic(pt, prevPt)) break;
          // Ensure swayed position stays clear of every neighbor's base & worst-case swayed position.
          let crowded = false;
          for (let j = 0; j < results.length; j++) {
            if (j === i) continue;
            const other = results[j];
            if (Math.hypot(pt.x - other.point.x, pt.z - other.point.z) < MIN_CUPID_SPACING) {
              crowded = true;
              break;
            }
          }
          if (crowded) break;
          best = offset;
          prevPt = pt;
        }
        if (dir < 0) slot.swayMin = best;
        else slot.swayMax = best;
      }
    }
    return results;
  }

  // Probe static-walkable ground around (cx, cz) to determine how many Cupids
  // comfortably fit without squeezing into each other or into walls/stalls.
  function probeRingSpace(cx, cz, variant, maxCount, preferredAngle = 0) {
    const limit = Math.min(maxCount, MAX_RING_GUARDS);
    const baseR = variant === 'Q' ? 18.0 : 10.6;
    const minVenusR = variant === 'Q' ? 14.6 : 9.2;
    const probes = [];
    for (let j = 0; j < SPACE_PROBE_COUNT; j++) {
      const ang = preferredAngle + (j * Math.PI * 2) / SPACE_PROBE_COUNT;
      let found = null;
      // Prefer spots outside stall posts with extra clearance margin first, then fall back to exact walkable spots.
      for (const requireMargin of [true, false]) {
        for (const rScale of [1.0, 1.16, 1.32, 0.92]) {
          const r = Math.max(minVenusR, baseR * rScale);
          const pt = { x: cx + Math.cos(ang) * r, z: cz + Math.sin(ang) * r };
          const ok = requireMargin ? hasClearMargin(pt, SLOT_CLEARANCE_MARGIN) : canWalkStatic(pt);
          if (ok) {
            found = { angle: ang, point: pt, r, buffered: requireMargin };
            break;
          }
        }
        if (found) break;
      }
      if (found) probes.push(found);
    }

    const openFraction = probes.length / SPACE_PROBE_COUNT;
    if (probes.length < MIN_RING_GUARDS) {
      return { count: 0, fullCircle: false, openFraction, anchors: [], slots: [], radius: baseR };
    }

    // Only allow a 360° full-circle orbit when the ENTIRE perimeter at radius `r`
    // is completely free of stall posts, poles, and walls.
    if (openFraction >= 0.95) {
      for (let k = limit; k >= MIN_RING_GUARDS; k--) {
        const r = radiusForVariant(variant, k);
        if (!isFullRingClear(cx, cz, r)) continue;
        const slots = [];
        let valid = true;
        for (let i = 0; i < k; i++) {
          const ang = preferredAngle + (i * Math.PI * 2) / k;
          const pt = { x: cx + Math.cos(ang) * r, z: cz + Math.sin(ang) * r };
          if (slots.some(s => Math.hypot(s.point.x - pt.x, s.point.z - pt.z) < MIN_CUPID_SPACING - 0.15)) {
            valid = false;
            break;
          }
          slots.push({ angle: ang, point: pt, r, buffered: true, swayMin: -MAX_PARTIAL_SWAY, swayMax: MAX_PARTIAL_SWAY });
        }
        if (valid) {
          return {
            count: k,
            fullCircle: true,
            openFraction,
            anchors: slots.map(s => s.angle),
            slots,
            radius: r,
          };
        }
      }
    }

    // In partial or stall-adjacent spaces, pick the cleanest walkable spots separated by
    // >= MIN_CUPID_SPACING, favoring buffered spots cleanly outside stall posts.
    let bestSet = [];
    let bestScore = -Infinity;
    for (let start = 0; start < probes.length; start++) {
      const picked = [probes[start]];
      for (let step = 1; step < probes.length && picked.length < limit; step++) {
        const cand = probes[(start + step) % probes.length];
        if (picked.every(p => Math.hypot(p.point.x - cand.point.x, p.point.z - cand.point.z) >= MIN_CUPID_SPACING)) {
          picked.push(cand);
        }
      }
      const bufferedCount = picked.reduce((s, p) => s + (p.buffered ? 1 : 0), 0);
      let minPair = Infinity;
      for (let a = 0; a < picked.length; a++) {
        for (let b = a + 1; b < picked.length; b++) {
          minPair = Math.min(minPair, Math.hypot(picked[a].point.x - picked[b].point.x, picked[a].point.z - picked[b].point.z));
        }
      }
      const score = picked.length * 100 + bufferedCount * 12 + (Number.isFinite(minPair) ? Math.min(minPair, 30) * 0.2 : 0);
      if (score > bestScore) {
        bestScore = score;
        bestSet = picked;
      }
    }

    if (bestSet.length < MIN_RING_GUARDS) {
      return { count: 0, fullCircle: false, openFraction, anchors: [], slots: [], radius: baseR };
    }

    const ordered = orderArcSlots(bestSet.slice(0, Math.min(bestSet.length, limit)));
    const safeSlots = attachSafeSwayBounds(cx, cz, ordered);
    const avgRadius = safeSlots.reduce((s, p) => s + p.r, 0) / safeSlots.length;
    return {
      count: safeSlots.length,
      fullCircle: false,
      openFraction,
      anchors: safeSlots.map(p => p.angle),
      slots: safeSlots,
      radius: avgRadius,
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

  // For partial-arc encirclements near stalls/walls/corridors, greedily match the
  // closest available guards directly to each open slot instead of the slot centroid
  // (which collapses to Venus in corridors) or behind an obstructing wall.
  function selectGuardsForSpace(pool, cx, cz, space) {
    const walkablePool = pool.filter(g => canWalkStatic(g.model.position));
    const source = walkablePool.length >= space.count ? walkablePool : pool;
    if (source.length <= space.count) return [...source];
    if (!space.fullCircle && space.slots?.length >= space.count) {
      const chosen = [];
      const usedGuards = new Set();
      const usedSlots = new Set();
      while (chosen.length < space.count) {
        let bestGuard = null;
        let bestSlotIdx = -1;
        let bestDist = Infinity;
        for (let si = 0; si < space.count; si++) {
          if (usedSlots.has(si)) continue;
          const pt = space.slots[si].point;
          for (const g of source) {
            if (usedGuards.has(g)) continue;
            const d = Math.hypot(g.model.position.x - pt.x, g.model.position.z - pt.z);
            if (d < bestDist) {
              bestDist = d;
              bestGuard = g;
              bestSlotIdx = si;
            }
          }
        }
        if (!bestGuard) break;
        usedGuards.add(bestGuard);
        usedSlots.add(bestSlotIdx);
        chosen.push(bestGuard);
      }
      if (chosen.length === space.count) return chosen;
    }
    return selectNearestGuards(source, cx, cz, space.count);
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

  function moveGuardToward(guard, target, maxSpeed, dt, faceAngle = null, { allowWaypoint = true } = {}) {
    if (guard.trafficYieldSeconds > 0) return 0;
    const p = guard.model.position;
    const wallInWay = street?.lineClear && !street.lineClear(p, target);
    const destination = wallInWay ? (allowWaypoint ? street.waypoint(p, target) : p) : target;
    const dx = destination.x - p.x;
    const dz = destination.z - p.z;
    const dist = Math.hypot(dx, dz);
    let moved = 0;
    if (dist > 0.02) {
      const stepDist = Math.min(dist, maxSpeed * dt);
      const baseAngle = Math.atan2(dz, dx);
      const nx = p.x + (dx / dist) * stepDist;
      const nz = p.z + (dz / dist) * stepDist;
      const candidate = { x: nx, z: nz };
      if (canWalkStatic(candidate, p)) {
        p.x = nx;
        p.z = nz;
        moved = stepDist;
      } else {
        // First try smooth local slide deflections around stall posts/edges before any BFS waypoint.
        for (const deflection of [0.35, -0.35, 0.72, -0.72, 1.08, -1.08]) {
          const slideDist = stepDist * (Math.abs(deflection) > 0.8 ? 0.65 : 0.85);
          const alt = {
            x: p.x + Math.cos(baseAngle + deflection) * slideDist,
            z: p.z + Math.sin(baseAngle + deflection) * slideDist,
          };
          if (canWalkStatic(alt, p)) {
            p.x = alt.x;
            p.z = alt.z;
            moved = slideDist;
            break;
          }
        }
        if (moved === 0 && !wallInWay && allowWaypoint && dist > 3.5 && street?.waypoint) {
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
    }

    const desiredYaw = faceAngle !== null && !wallInWay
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
      // so separateCupids does not shove blockers out of position.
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
    observingCount = 0;
    collectHoldTime = 0;
    itemConfrontTime = 0;
    scatterTime = 0;
    const escapeWait = ESCAPE_COOLDOWN_MIN + random() * (ESCAPE_COOLDOWN_MAX - ESCAPE_COOLDOWN_MIN);
    cooldown = escapeWait;
    proactiveCooldown = previousMode === 'item' ? Math.max(escapeWait, 12.0) : escapeWait;
    escapeCooldown = escapeWait;
    if (targetBallId) {
      defendedBallId = targetBallId;
      defendedBallTimer = Math.max(DEFENDED_BALL_GRACE, escapeWait);
    }
    targetBallId = null;
    itemBlockSlots = [];
    scatterTargets.clear();
    for (let i = 0; i < ringGuards.length; i++) {
      const g = ringGuards[i];
      g.encircling = false;
      g.holdingPosition = false;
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
        g.holdingPosition = false;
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
    soloBlocking = false;
    for (const g of guards) g.soloBarking = false;

    // A lone CUPID cannot make a ring. Intercept Venus on the approach to a
    // Bronze instead, and keep retargeting as she changes direction.
    if (active && !viewerIdle && venusPos && venusHasWalked && !venusRiding &&
        venusVariant !== 'walker' && venusVariant !== 'mother' && available.length === 1) {
      if (phase !== 'patrol') {
        clearGuardFlags(guards);
        phase = 'patrol';
      }
      const g = available[0];
      const ball = findPriorityBall(venusPos, balls);
      const guardDistance = Math.hypot(g.model.position.x - venusPos.x, g.model.position.z - venusPos.z);
      const defendingBall = ball && ball.dist <= harassRange &&
        !(ball.id === defendedBallId && defendedBallTimer > 0);
      if (defendingBall || guardDistance < 36 * worldRangeScale) {
        const vx = prevVenusPos ? venusPos.x - prevVenusPos.x : 0;
        const vz = prevVenusPos ? venusPos.z - prevVenusPos.z : 0;
        const moving = Math.hypot(vx, vz) > 0.015;
        const dx = defendingBall ? ball.x - venusPos.x : moving ? vx : venusPos.x - g.model.position.x;
        const dz = defendingBall ? ball.z - venusPos.z : moving ? vz : venusPos.z - g.model.position.z;
        const distance = Math.max(0.001, Math.hypot(dx, dz));
        const lead = defendingBall ? Math.min(8, Math.max(3.8, distance * 0.36)) : 5.5;
        const desired = { x: venusPos.x + dx / distance * lead, z: venusPos.z + dz / distance * lead };
        const target = canWalkStatic(desired, g.model.position)
          ? desired
          : walkableSlotPoint(venusPos.x, venusPos.z, Math.atan2(dz, dx),
              ITEM_GUARD_FRONT_DIST, 8, g.model.position);
        const gap = Math.hypot(target.x - g.model.position.x, target.z - g.model.position.z);
        const faceVenus = Math.atan2(venusPos.x - g.model.position.x, venusPos.z - g.model.position.z);
        g.encirclementManaged = true;
        g.holdingPosition = gap < 1.6;
        if (g.holdingPosition) {
          g.currentWalkSpeed = 0;
          g.model.rotation.y += normalizeAngle(faceVenus - g.model.rotation.y) * (1 - Math.exp(-7 * dt));
          g.navAgent?.teleport(g.model.position);
          g.navRequestedTarget = null;
        } else {
          const speed = clamp(gap * 2.5, 18, 32);
          g.currentWalkSpeed = speed;
          moveGuardToward(g, target, speed, dt, gap < 5 ? faceVenus : null);
        }
        g.soloBarking = guardDistance < 18 * worldRangeScale;
        harassing = true;
        soloBlocking = g.soloBarking;
      } else {
        g.encirclementManaged = false;
        g.holdingPosition = false;
        harassing = false;
      }
      observingCount = 0;
      defendedBallTimer = Math.max(0, defendedBallTimer - dt);
      if (defendedBallTimer === 0) defendedBallId = null;
      prevVenusPos = { x: venusPos.x, z: venusPos.z };
      visuals?.updateVisuals({ active: false, phase, mode, cx: ringCenter.x, cz: ringCenter.z,
        groundY: ringGroundY, radius: ringRadius, orbitPhase, ringTime, ringGuards,
        reducedMotion, dt, showVisuals: false, venusPos, venusLevitation });
      return phase;
    }

    // If gameplay isn't active, Venus is Giant ('walker') or disguised as Chameleon ('mother'),
    // viewer is idle, or fewer than 2 Cupids exist, stand down cleanly.
    const disguised = venusVariant === 'mother';
    const canOperate = active && !viewerIdle && Boolean(venusPos) && venusHasWalked &&
      venusVariant !== 'walker' && !disguised && available.length >= MIN_RING_GUARDS;

    if (!canOperate) {
      harassing = false;
      soloBlocking = false;
      observingCount = 0;
      if (phase === 'encircling' && (venusVariant === 'walker' || disguised)) {
        triggerScatter(guards, disguised ? 'chameleon' : 'giant');
      } else if (phase !== 'patrol') {
        clearGuardFlags(guards);
        collectHoldTime = 0;
        phase = 'patrol';
      } else {
        for (const g of guards) {
          g.observingVenus = false;
          g.passiveYieldTarget = null;
        }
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
      const prevObserving = new WeakSet(guards.filter(g => g.observingVenus));
      clearGuardFlags(guards);
      harassing = false;
      observingCount = 0;
      collectHoldTime = 0;
      cooldown = Math.max(0, cooldown - dt);
      proactiveCooldown = Math.max(0, proactiveCooldown - dt);
      escapeCooldown = Math.max(0, escapeCooldown - dt);

      const priorityBall = findPriorityBall(venusPos, balls);
      const sameGraceBall = Boolean(priorityBall && defendedBallId && priorityBall.id === defendedBallId && defendedBallTimer > 0);
      const nearAnnounced = Boolean(priorityBall?.announced && priorityBall.dist <= interceptAnnouncedRange);
      const nearAnyBall = Boolean(priorityBall && priorityBall.dist <= interceptAnyBallRange);
      const headingToBall = Boolean(priorityBall && priorityBall.closing >= 4.0 && priorityBall.dist <= harassRange);

      let started = false;
      // 1. Reactive engagement when Venus is approaching or heading toward a valid Bronze:
      // sometimes rush to block/encircle the item ahead of her, otherwise encircle Venus.
      if (!venusRiding && cooldown <= 0 && !sameGraceBall && (nearAnnounced || nearAnyBall || headingToBall)) {
        const avgGuardToBall = available.reduce((s, g) => s + Math.hypot(g.model.position.x - priorityBall.x, g.model.position.z - priorityBall.z), 0) / available.length;
        const avgGuardToVenus = available.reduce((s, g) => s + Math.hypot(g.model.position.x - venusPos.x, g.model.position.z - venusPos.z), 0) / available.length;
        const cupidsAtBallAhead = priorityBall.dist >= switchBallThreshold && avgGuardToBall < avgGuardToVenus;
        const itemRollThreshold = cupidsAtBallAhead ? 0.72 : (1 - PROACTIVE_INTERCEPT_ITEM_CHANCE);
        const preferItemBlock = available.length > 2 && priorityBall.dist >= itemRingClearance && random() >= itemRollThreshold;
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
              g.holdingPosition = alreadyAtSlot;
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
            ringAnchorSlots = space.slots;
            ringRadius = space.fullCircle ? radiusForVariant(venusVariant, space.count) : space.radius;
            ringInnerRadius = innerRadiusForVariant(venusVariant, ringRadius);
            ringOuterRadius = outerRadiusForRing(ringRadius);
            orbitPhase = preferredAngle;
            const chosen = selectGuardsForSpace(available, venusPos.x, venusPos.z, space);
            ringGuards = space.fullCircle
              ? assignRingOrder(chosen, venusPos.x, venusPos.z, orbitPhase)
              : assignArcOrder(chosen, venusPos.x, venusPos.z, space.slots);
            for (const g of guards) {
              const inRing = ringGuards.includes(g);
              g.encirclementManaged = inRing;
              g.encircling = false;
              g.holdingPosition = false;
              g.encircleHop = 0;
            }
            started = true;
          }
        }
      }

      // 2. Proactive item-blocking: even before Venus gets close to an auction item,
      // Cupids sometimes run ahead and guard a valid Bronze to deter her.
      if (!started && available.length > 2 && cooldown <= 0 && proactiveCooldown <= 0) {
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
              g.holdingPosition = alreadyAtSlot;
              g.encircleHop = 0;
            }
            started = true;
          }
        }
      }

      // 3. Active path-blocking harassment while in patrol / brief cooldown:
      // never stand idle when Venus is going for a valid Bronze — rush directly into
      // the corridor between Venus and the Bronze to body-block her and waste her time!
      // Respect the full 8-12s post-escape cooldown after Venus breaks free.
      if (!started && !venusRiding && escapeCooldown <= 0) {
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
                  // and hold position once in place to deter her.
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
                if (isGoalLineDefender && (dToTarget <= 2.6 || (dToBall <= ITEM_GUARD_FRONT_DIST + 5.5 && dToTarget <= 4.8))) {
                  // Goal-line defenders hold position directly in front of the Bronze during cooldown.
                  g.holdingPosition = true;
                  g.currentWalkSpeed = 0;
                  g.model.position.y = (g.groundY ?? groundLevel) + (street?.elevation?.(g.model.position) ?? 0);
                  const turn = normalizeAngle(faceVenusYaw - g.model.rotation.y);
                  g.model.rotation.y += turn * (1 - Math.exp(-5.5 * dt));
                  if (g.navAgent) {
                    g.navAgent.teleport(g.model.position);
                    g.navRequestedTarget = null;
                  }
                } else if (!isGoalLineDefender && dToTarget <= 1.8) {
                  // Front-line interceptors stay upright and alert facing Venus instead of sitting down.
                  g.holdingPosition = false;
                  g.currentWalkSpeed = 0;
                  g.model.position.y = (g.groundY ?? groundLevel) + (street?.elevation?.(g.model.position) ?? 0);
                  const turn = normalizeAngle(faceVenusYaw - g.model.rotation.y);
                  g.model.rotation.y += turn * (1 - Math.exp(-6.5 * dt));
                  if (g.navAgent) {
                    g.navAgent.teleport(g.model.position);
                    g.navRequestedTarget = null;
                  }
                } else {
                  g.holdingPosition = false;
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

      // 4. Passive observation while Venus is simply exploring Igùn Street:
      // Cupids calmly watch her from a respectful distance and step aside if she walks toward them.
      if (!started && !harassing) {
        updatePassiveObservation(available, venusPos, venusRiding, prevObserving, dt);
      }
    } else if (phase === 'converging') {
      observingCount = 0;
      convergeElapsed += dt;
      // Refresh membership in case a Cupid retired or went hidden.
      ringGuards = ringGuards.filter(g => available.includes(g));
      const targetBall = targetBallId ? balls.find(b => b.id === targetBallId && b.valid !== false) : null;
      const targetStillPresent = !targetBallId || Boolean(targetBall);

      if (mode === 'item') {
        const venusToBall = targetBall ? Math.hypot(venusPos.x - targetBall.x, venusPos.z - targetBall.z) : Infinity;
        // If Venus closes in on the Bronze before Cupids lock an item blockade, seamlessly switch
        // to encircling Venus herself instead of sitting down at the ball while she runs past.
        if (targetBall && !venusRiding && venusToBall < Math.max(ringRadius + 15.0, 24.0)) {
          const preferredAngle = Math.atan2(targetBall.z - venusPos.z, targetBall.x - venusPos.x);
          const vSpace = probeRingSpace(venusPos.x, venusPos.z, venusVariant, Math.min(available.length, ringGuards.length), preferredAngle);
          if (vSpace.count >= MIN_RING_GUARDS) {
            mode = 'venus';
            ringVariant = venusVariant;
            ringFullCircle = vSpace.fullCircle;
            ringAnchorAngles = vSpace.anchors;
            ringAnchorSlots = vSpace.slots;
            ringRadius = vSpace.fullCircle ? radiusForVariant(venusVariant, vSpace.count) : vSpace.radius;
            ringInnerRadius = innerRadiusForVariant(venusVariant, ringRadius);
            ringOuterRadius = outerRadiusForRing(ringRadius);
            orbitPhase = preferredAngle;
            if (vSpace.count < ringGuards.length) {
              const kept = selectGuardsForSpace(ringGuards, venusPos.x, venusPos.z, vSpace);
              for (const g of ringGuards) {
                if (!kept.includes(g)) {
                  g.encirclementManaged = false;
                  g.encircling = false;
                  g.holdingPosition = false;
                  g.encircleHop = 0;
                  g.pickNewTarget?.();
                }
              }
              ringGuards = kept;
            }
            ringGuards = vSpace.fullCircle
              ? assignRingOrder(ringGuards, venusPos.x, venusPos.z, orbitPhase)
              : assignArcOrder(ringGuards, venusPos.x, venusPos.z, vSpace.slots);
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
        const venusChasingOtherBall = !venusRiding && venusToBall > switchBallThreshold && balls.some(b => {
          if (b.valid === false || b.id === targetBallId) return false;
          if (defendedBallId && b.id === defendedBallId && defendedBallTimer > 0) return false;
          const d = Math.hypot(b.x - venusPos.x, b.z - venusPos.z);
          return d <= interceptAnyBallRange || (b.announced && d <= interceptAnnouncedRange);
        });
        const anyAlreadyHolding = ringGuards.some(g => g.holdingPosition);
        if (!anyAlreadyHolding) {
          const towardVenus = Math.atan2(venusPos.z - ringCenter.z, venusPos.x - ringCenter.x);
          itemFrontAngle += normalizeAngle(towardVenus - itemFrontAngle) * (1 - Math.exp(-3.5 * dt));
        }
        orbitPhase = itemFrontAngle;
        const venusLeftItemNeighborhood = venusToBall > proactiveVenusAbortRange;
        if (!targetStillPresent || venusChasingOtherBall || venusLeftItemNeighborhood || ringGuards.length < MIN_RING_GUARDS || convergeElapsed >= ITEM_CONVERGE_TIMEOUT) {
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
        if (!anyAlreadyHolding || itemBlockSlots.length === 0) {
          ringGuards = orderGuardsAcrossFront(ringGuards, ringCenter.x, ringCenter.z, itemFrontAngle);
          itemBlockSlots = computeItemFrontSlots(ringCenter.x, ringCenter.z, itemFrontAngle, ringGuards.length, ringGuards[0]?.model.position);
          if (itemBlockSlots.length < ringGuards.length && itemBlockSlots.length >= MIN_RING_GUARDS) {
            const kept = ringGuards.slice(0, itemBlockSlots.length);
            for (const g of ringGuards) {
              if (!kept.includes(g)) {
                g.encirclementManaged = false;
                g.encircling = false;
                g.holdingPosition = false;
                g.encircleHop = 0;
                g.pickNewTarget?.();
              }
            }
            ringGuards = kept;
          }
        }
        keepBystandersClear(guards, ringCenter.x, ringCenter.z, ringRadius + 13);

        let closeEnough = 0;
        let holdingCount = 0;
        const n = ringGuards.length;
        for (let i = 0; i < n; i++) {
          const g = ringGuards[i];
          g.encirclementManaged = true;
          g.encircling = false;
          g.encircleHop = 0;
          const slot = itemBlockSlots[i] ?? { x: ringCenter.x + Math.cos(itemFrontAngle) * ITEM_GUARD_FRONT_DIST, z: ringCenter.z + Math.sin(itemFrontAngle) * ITEM_GUARD_FRONT_DIST };
          const distToSlot = Math.hypot(slot.x - g.model.position.x, slot.z - g.model.position.z);
          const faceVenusYaw = Math.atan2(venusPos.x - g.model.position.x, venusPos.z - g.model.position.z);
          // Hold each guard on its front-of-item slot once it arrives,
          // tightly enough that outer blockers do not leave a walkable gap beside the center guard.
          if (g.holdingPosition || distToSlot <= 0.95) {
            g.holdingPosition = true;
            g.currentWalkSpeed = 0;
            g.model.position.y = (g.groundY ?? groundLevel) + (street?.elevation?.(g.model.position) ?? 0);
            const turn = normalizeAngle(faceVenusYaw - g.model.rotation.y);
            g.model.rotation.y += turn * (1 - Math.exp(-5.5 * dt));
            if (g.navAgent) {
              g.navAgent.teleport(g.model.position);
              g.navRequestedTarget = null;
            }
            closeEnough++;
            holdingCount++;
          } else {
            g.holdingPosition = false;
            const speed = clamp(distToSlot * 2.8, 22.0, 38.0);
            g.currentWalkSpeed = speed;
            moveGuardToward(g, slot, speed, dt, distToSlot < 3.6 ? faceVenusYaw : null);
            if (g.walkAction) g.walkAction.timeScale = clamp((speed / 10) * (g.gaitCadence || 1), 1.4, 2.6);
            if (distToSlot <= 1.2) closeEnough++;
          }
        }

        const needed = Math.min(n, MIN_RING_GUARDS);
        if (closeEnough >= needed || (holdingCount >= 1 && convergeElapsed >= 2.5)) {
          phase = 'encircling';
          ringTime = 0;
          itemConfrontTime = 0;
          if (itemBlockSlots.length !== ringGuards.length) {
            itemBlockSlots = computeItemFrontSlots(ringCenter.x, ringCenter.z, itemFrontAngle, ringGuards.length, ringGuards[0]?.model.position);
          }
          for (let i = 0; i < ringGuards.length; i++) {
            const g = ringGuards[i];
            const slot = itemBlockSlots[i];
            const distToSlot = slot ? Math.hypot(slot.x - g.model.position.x, slot.z - g.model.position.z) : 0;
            g.encirclementManaged = true;
            g.encircling = false;
            g.holdingPosition = Boolean(g.holdingPosition) || distToSlot <= 1.2;
            g.encircleHop = 0;
            if (g.holdingPosition) g.currentWalkSpeed = 0;
          }
          onLock?.({ mode: 'item', center: { ...ringCenter }, radius: ringRadius, count: ringGuards.length, ballId: targetBallId });
        }
      } else if (phase === 'converging') {
        // Continuously adapt Cupid count to the actual walkable space around Venus so they
        // release extra Cupids instead of squeezing if she enters a narrow spot.
        const priorityBall = findPriorityBall(venusPos, balls);
        const walkedAwayFromItem = !priorityBall || priorityBall.dist > interceptAbortRange;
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
          const kept = selectGuardsForSpace(ringGuards, venusPos.x, venusPos.z, space);
          for (const g of ringGuards) {
            if (!kept.includes(g)) {
              g.encirclementManaged = false;
              g.encircling = false;
              g.holdingPosition = false;
              g.encircleHop = 0;
              g.pickNewTarget?.();
            }
          }
          ringGuards = space.fullCircle
            ? assignRingOrder(kept, venusPos.x, venusPos.z, orbitPhase)
            : assignArcOrder(kept, venusPos.x, venusPos.z, space.slots);
        } else if (!space.fullCircle) {
          ringGuards = assignArcOrder(ringGuards, venusPos.x, venusPos.z, space.slots);
        }

        ringVariant = venusVariant;
        ringFullCircle = space.fullCircle;
        ringAnchorAngles = space.anchors;
        ringAnchorSlots = space.slots;
        ringRadius = space.fullCircle ? radiusForVariant(venusVariant, ringGuards.length) : space.radius;
        ringInnerRadius = innerRadiusForVariant(venusVariant, ringRadius);
        ringOuterRadius = outerRadiusForRing(ringRadius);
        keepBystandersClear(guards, venusPos.x, venusPos.z, ringRadius + 13);

        // In wide-open space, gently lead moving Venus from afar and tighten directly onto
        // her true position as Cupids close in, so they never lock onto a lead point from afar.
        const avgDistToVenus = ringGuards.reduce((sum, g) => sum + Math.hypot(g.model.position.x - venusPos.x, g.model.position.z - venusPos.z), 0) / Math.max(1, ringGuards.length);
        const leadScale = clamp((avgDistToVenus - (ringRadius + 5.0)) / 18.0, 0, 1);
        const leadX = ringFullCircle ? venusPos.x + clamp(venusVel.x * 0.32, -8.5, 8.5) * leadScale : venusPos.x;
        const leadZ = ringFullCircle ? venusPos.z + clamp(venusVel.z * 0.32, -8.5, 8.5) * leadScale : venusPos.z;

        const arrivedGuards = [];
        const unarrivedGuards = [];
        const n = ringGuards.length;
        for (let i = 0; i < n; i++) {
          const g = ringGuards[i];
          g.encirclementManaged = true;
          g.encircling = false;
          g.holdingPosition = false;
          g.encircleHop = 0;
          g.ringDetachTime = 0;
          const anchor = !ringFullCircle ? ringAnchorSlots[i] : null;
          const slotAngle = ringFullCircle
            ? orbitPhase + (i * Math.PI * 2) / n
            : (anchor?.angle ?? (orbitPhase + (i * Math.PI * 2) / n));
          const targetR = anchor?.r ?? ringRadius;
          const slot = anchor && canWalkStatic(anchor.point, g.model.position)
            ? anchor.point
            : walkableSlotPoint(leadX, leadZ, slotAngle, targetR, ringInnerRadius, g.model.position);
          const distToSlot = Math.hypot(slot.x - g.model.position.x, slot.z - g.model.position.z);
          const speed = clamp(distToSlot * 2.8, 20.0, 36.0);
          g.currentWalkSpeed = speed;
          moveGuardToward(g, slot, speed, dt);
          if (g.walkAction) g.walkAction.timeScale = clamp((speed / 10) * (g.gaitCadence || 1), 1.4, 2.6);

          // Only count a Cupid as ready to lock Ring Around the Rosie when it is physically
          // at the ring perimeter around Venus's actual position with clear line of sight.
          const radialDist = Math.hypot(g.model.position.x - venusPos.x, g.model.position.z - venusPos.z);
          const actualSlotX = venusPos.x + Math.cos(slotAngle) * targetR;
          const actualSlotZ = venusPos.z + Math.sin(slotAngle) * targetR;
          const distToActualSlot = Math.hypot(actualSlotX - g.model.position.x, actualSlotZ - g.model.position.z);
          const alignedWithSlot = radialDist > 0.5 && (
            ((g.model.position.x - venusPos.x) * Math.cos(slotAngle) +
             (g.model.position.z - venusPos.z) * Math.sin(slotAngle)) / radialDist
          ) >= 0.45;
          const hasLineOfSight = !street?.lineClear || street.lineClear(g.model.position, venusPos);
          const withinRingReach = radialDist >= Math.max(3.5, ringInnerRadius - 2.5) && radialDist <= targetR + 3.5;
          if (withinRingReach && hasLineOfSight && (distToActualSlot <= 4.2 || alignedWithSlot)) {
            arrivedGuards.push(g);
          } else {
            unarrivedGuards.push({ g, radialDist });
          }
        }

        const venusOnGround = venusFootHeight <= groundLevel + (street?.elevation?.(venusPos) ?? 0) + 3.2;
        const allArrived = arrivedGuards.length === n && n >= MIN_RING_GUARDS;
        const partialReady =
          !allArrived &&
          arrivedGuards.length >= MIN_RING_GUARDS &&
          (
            convergeElapsed >= 2.2 ||
            (arrivedGuards.length >= Math.max(MIN_RING_GUARDS, n - 1) &&
              unarrivedGuards.every(u => u.radialDist > ringRadius + 14.0))
          );
        const surroundOk = !ringFullCircle || (
          arrivedGuards.length >= MIN_RING_GUARDS &&
          maxAngularGapAround(arrivedGuards, venusPos.x, venusPos.z) <= (arrivedGuards.length >= 3 ? Math.PI * 1.05 : Math.PI * 1.30)
        );
        if (venusOnGround && (allArrived || partialReady) && surroundOk) {
          const lockCenter = { x: venusPos.x, z: venusPos.z };
          // Never pull distant unarrived Cupids into a locked ring — only Cupids physically
          // surrounding Venus right now may participate in Ring Around the Rosie.
          const lockCandidates = arrivedGuards;
          const lockedSpace = probeRingSpace(lockCenter.x, lockCenter.z, venusVariant, lockCandidates.length, orbitPhase);
          if (lockedSpace.count < MIN_RING_GUARDS) {
            clearGuardFlags(guards);
            targetBallId = null;
            phase = 'patrol';
            cooldown = 2.0;
          } else {
            const kept = lockedSpace.count < lockCandidates.length
              ? selectGuardsForSpace(lockCandidates, lockCenter.x, lockCenter.z, lockedSpace)
              : lockCandidates;
            for (const g of ringGuards) {
              if (!kept.includes(g)) {
                g.encirclementManaged = false;
                g.encircling = false;
                g.holdingPosition = false;
                g.encircleHop = 0;
                g.ringDetachTime = 0;
                g.pickNewTarget?.();
              }
            }
            ringGuards = kept;
            phase = 'encircling';
            ringTime = 0;
            collectHoldTime = 0;
            orbitDir = -orbitDir;
            ringCenter = lockCenter;
            ringGroundY = groundLevel + (street?.elevation?.(ringCenter) ?? 0);
            ringFullCircle = lockedSpace.fullCircle;
            ringAnchorAngles = lockedSpace.anchors;
            ringAnchorSlots = lockedSpace.slots;
            ringRadius = lockedSpace.fullCircle ? radiusForVariant(venusVariant, ringGuards.length) : lockedSpace.radius;
            ringInnerRadius = innerRadiusForVariant(venusVariant, ringRadius);
            ringOuterRadius = outerRadiusForRing(ringRadius);
            // Re-order cleanly around the locked center to guarantee zero criss-cross.
            ringGuards = ringFullCircle
              ? assignRingOrder(ringGuards, ringCenter.x, ringCenter.z, orbitPhase)
              : assignArcOrder(ringGuards, ringCenter.x, ringCenter.z, ringAnchorSlots);
            for (const g of ringGuards) {
              g.encirclementManaged = true;
              g.encircling = true;
              g.holdingPosition = false;
              g.encircleHop = 0;
              g.ringDetachTime = 0;
            }
            onLock?.({ mode: 'venus', center: { ...ringCenter }, radius: ringRadius, count: ringGuards.length, ballId: targetBallId });
          }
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
        const venusAngle = Math.atan2(venusPos.z - ringCenter.z, venusPos.x - ringCenter.x);
        const flankOffset = Math.abs(normalizeAngle(venusAngle - itemFrontAngle));
        if (!venusRiding && venusDist <= 28.0) {
          itemConfrontTime += dt;
        } else {
          itemConfrontTime = Math.max(0, itemConfrontTime - dt * 1.5);
        }

        // If Venus ignores this guarded Bronze and goes for a DIFFERENT valid Bronze,
        // immediately release this blockade so Cupids pivot right onto her!
        const venusAtOtherValidBall = venusDist > otherBallThreshold && !venusRiding &&
          balls.some(b => {
            if (b.valid === false || b.id === targetBallId) return false;
            if (defendedBallId && b.id === defendedBallId && defendedBallTimer > 0) return false;
            const d = Math.hypot(b.x - venusPos.x, b.z - venusPos.z);
            return d <= interceptAnyBallRange || (b.announced && d <= interceptAnnouncedRange);
          });

        const vaultRadius = ITEM_GUARD_FRONT_DIST + (venusVariant === 'Q' ? 5.2 : 4.2);
        const venusWanderedAway = ringTime >= 2.0 && venusDist > proactiveVenusAbortRange;
        // If Venus flanks around seated blockers, pushes past their line without jumping,
        // or lingers confronting them for >4.2s, leave their positions and encircle Venus.
        const venusFlankingBlockers = !venusRiding && !clearedSeatedHeight && flankOffset > 0.72 && venusDist <= 28.0;
        const venusBreachedLine = !venusRiding && !clearedSeatedHeight && venusDist <= ITEM_GUARD_FRONT_DIST + 1.5;
        const venusLingeringAtBlockers = !venusRiding && !clearedSeatedHeight && itemConfrontTime >= 4.2 && venusDist <= 26.0;
        let escalatedToVenus = false;
        if (!clearedSeatedHeight && (venusFlankingBlockers || venusBreachedLine || venusLingeringAtBlockers)) {
          const preferredAngle = Math.atan2(ringCenter.z - venusPos.z, ringCenter.x - venusPos.x);
          const vSpace = probeRingSpace(venusPos.x, venusPos.z, venusVariant, desiredRingGuardCount(available.length), preferredAngle);
          if (vSpace.count >= MIN_RING_GUARDS) {
            mode = 'venus';
            phase = 'converging';
            convergeElapsed = 0;
            itemConfrontTime = 0;
            ringVariant = venusVariant;
            ringFullCircle = vSpace.fullCircle;
            ringAnchorAngles = vSpace.anchors;
            ringAnchorSlots = vSpace.slots;
            ringRadius = vSpace.fullCircle ? radiusForVariant(venusVariant, vSpace.count) : vSpace.radius;
            ringInnerRadius = innerRadiusForVariant(venusVariant, ringRadius);
            ringOuterRadius = outerRadiusForRing(ringRadius);
            orbitPhase = preferredAngle;
            itemBlockSlots = [];
            const chosen = selectGuardsForSpace(available, venusPos.x, venusPos.z, vSpace);
            ringGuards = vSpace.fullCircle
              ? assignRingOrder(chosen, venusPos.x, venusPos.z, orbitPhase)
              : assignArcOrder(chosen, venusPos.x, venusPos.z, vSpace.slots);
            for (const g of guards) {
              const inRing = ringGuards.includes(g);
              g.encirclementManaged = inRing;
              g.encircling = false;
              g.holdingPosition = false;
              g.observingVenus = false;
              g.encircleHop = 0;
              if (!inRing) g.pickNewTarget?.();
            }
            escalatedToVenus = true;
          }
        }

        if (escalatedToVenus) {
          // Switched seamlessly from seated item blockade into active Venus encirclement.
        } else if ((clearedSeatedHeight && venusDist <= vaultRadius) || venusDist <= 6.2) {
          triggerScatter(guards, 'jump');
        } else if (venusAtOtherValidBall || venusWanderedAway) {
          clearGuardFlags(guards);
          targetBallId = null;
          itemConfrontTime = 0;
          mode = 'venus';
          phase = 'patrol';
          cooldown = venusAtOtherValidBall ? 0 : 1.5;
          proactiveCooldown = venusAtOtherValidBall ? 1.5 : 8.0;
        } else if (ringTime >= MAX_ITEM_GUARD_DURATION) {
          triggerScatter(guards, 'timeout');
        } else {
          // Cupids guard the Bronze while remaining upright and yielding to traffic.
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
            if (slot && distToSlot > 0.95 && !g.holdingPosition && !settledByTime) {
              const settleSpeed = clamp(distToSlot * 3.4, 12.0, 24.0);
              g.currentWalkSpeed = settleSpeed;
              moveGuardToward(g, slot, settleSpeed, dt, faceVenusYaw);
              if (g.walkAction) g.walkAction.timeScale = clamp((settleSpeed / 10) * (g.gaitCadence || 1), 1.1, 2.0);
            } else {
              g.holdingPosition = true;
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
          const adapted = probeRingSpace(ringCenter.x, ringCenter.z, venusVariant, ringGuards.length, orbitPhase);
          if (adapted.count >= MIN_RING_GUARDS) {
            if (adapted.count < ringGuards.length) {
              const kept = selectGuardsForSpace(ringGuards, ringCenter.x, ringCenter.z, adapted);
              for (const g of ringGuards) {
                if (!kept.includes(g)) {
                  g.encirclementManaged = false;
                  g.encircling = false;
                  g.holdingPosition = false;
                  g.encircleHop = 0;
                  g.pickNewTarget?.();
                }
              }
              ringGuards = kept;
            }
            ringFullCircle = adapted.fullCircle;
            ringAnchorAngles = adapted.anchors;
            ringAnchorSlots = adapted.slots;
            ringRadius = adapted.fullCircle ? radiusForVariant(venusVariant, ringGuards.length) : adapted.radius;
            ringInnerRadius = innerRadiusForVariant(venusVariant, ringRadius);
            ringOuterRadius = outerRadiusForRing(ringRadius);
            ringGuards = ringFullCircle
              ? assignRingOrder(ringGuards, ringCenter.x, ringCenter.z, orbitPhase)
              : assignArcOrder(ringGuards, ringCenter.x, ringCenter.z, ringAnchorSlots);
          } else {
            ringRadius = radiusForVariant(venusVariant, ringGuards.length);
            ringInnerRadius = innerRadiusForVariant(venusVariant, ringRadius);
            ringOuterRadius = outerRadiusForRing(ringRadius);
          }
        }
        keepBystandersClear(guards, ringCenter.x, ringCenter.z, ringRadius + 13);

        // Drop any Cupid that gets separated far from Venus (e.g. blocked by traffic or obstacles)
        // so Cupids can never keep Venus trapped in a Ring Around the Rosie from a distance.
        const stillClose = [];
        for (const g of ringGuards) {
          const gDist = Math.hypot(g.model.position.x - ringCenter.x, g.model.position.z - ringCenter.z);
          const gLos = !street?.lineClear || street.lineClear(g.model.position, ringCenter);
          if (gDist > ringRadius + 8.5 || !gLos) {
            g.ringDetachTime = (g.ringDetachTime || 0) + dt;
          } else {
            g.ringDetachTime = 0;
          }
          if (gDist > ringRadius + 13.0 || g.ringDetachTime >= 0.65) {
            g.encirclementManaged = false;
            g.encircling = false;
            g.holdingPosition = false;
            g.encircleHop = 0;
            g.ringDetachTime = 0;
            g.pickNewTarget?.();
          } else {
            stillClose.push(g);
          }
        }
        ringGuards = stillClose;

        const venusDist = Math.hypot(venusPos.x - ringCenter.x, venusPos.z - ringCenter.z);
        const footAboveGround = venusFootHeight - ringGroundY;
        const clearedWallHeight = footAboveGround >= RING_WALL_HEIGHT * 0.65;

        // Check escape conditions before advancing CUPID collection hold time so
        // Venus always has the full configurable window to escape (jump, ride, power-up).
        if (ringGuards.length < MIN_RING_GUARDS) {
          triggerScatter(guards, 'broken');
        } else if (venusRiding) {
          triggerScatter(guards, 'ride');
        } else if (
          clearedWallHeight ||
          venusDist >= ringRadius + 1.2
        ) {
          triggerScatter(guards, 'jump');
        } else {
          // Track consecutive sustained encirclement while a valid eligible Bronze is targeted.
          if (targetBall && targetBall.valid !== false && typeof onCupidCollect === 'function' && Number.isFinite(configuredCollectDuration)) {
            collectHoldTime += dt;
          } else {
            collectHoldTime = 0;
          }
          if (
            targetBall &&
            targetBall.valid !== false &&
            typeof onCupidCollect === 'function' &&
            Number.isFinite(configuredCollectDuration) &&
            collectHoldTime >= configuredCollectDuration
          ) {
            const collectedBallId = targetBall.id;
            const collectedCenter = { ...ringCenter };
            collectHoldTime = 0;
            const transferred = onCupidCollect({
              ballId: collectedBallId,
              cupidId: ringGuards[0]?.id,
              ball: targetBall,
              center: collectedCenter,
              count: ringGuards.length,
              duration: configuredCollectDuration,
            });
            if (transferred !== false) {
              triggerScatter(guards, 'cupid-collected');
            }
          } else if (ringTime >= MAX_ENCIRCLE_DURATION) {
            triggerScatter(guards, 'timeout');
          } else {
          // Playful Ring Around the Rosie!
          // In wide-open space, orbit smoothly 360°; near stalls/walls, dance playfully
          // within each Cupid's verified stall-clear sway window so they never glitch into posts.
          const cadenceBoost = reducedMotion ? 1 : 1 + 0.14 * Math.sin(ringTime * 5.2);
          orbitPhase += orbitDir * ORBIT_ANGULAR_SPEED * cadenceBoost * dt;
          const rawSway = reducedMotion ? 0 : Math.sin(ringTime * 2.2) * MAX_PARTIAL_SWAY * orbitDir;
          const n = ringGuards.length;
          for (let i = 0; i < n; i++) {
            const g = ringGuards[i];
            g.encirclementManaged = true;
            g.encircling = true;
            g.holdingPosition = false;
            let slotAngle;
            let slot;
            if (ringFullCircle) {
              slotAngle = orbitPhase + (i * Math.PI * 2) / n;
              const desired = {
                x: ringCenter.x + Math.cos(slotAngle) * ringRadius,
                z: ringCenter.z + Math.sin(slotAngle) * ringRadius,
              };
              if (canWalkStatic(desired, g.model.position)) {
                slot = desired;
              } else {
                // Only happens if a dynamic vehicle crosses the open circle: gently nudge without teleporting.
                slot = g.model.position;
                for (const rScale of [1.06, 0.94, 1.12]) {
                  const r = Math.max(ringInnerRadius + 0.8, ringRadius * rScale);
                  const probe = { x: ringCenter.x + Math.cos(slotAngle) * r, z: ringCenter.z + Math.sin(slotAngle) * r };
                  if (canWalkStatic(probe, g.model.position)) {
                    slot = probe;
                    break;
                  }
                }
              }
            } else {
              const anchor = ringAnchorSlots[i];
              if (anchor) {
                const clampedSway = clamp(rawSway, anchor.swayMin, anchor.swayMax);
                slotAngle = anchor.angle + clampedSway;
                const desired = {
                  x: ringCenter.x + Math.cos(slotAngle) * anchor.r,
                  z: ringCenter.z + Math.sin(slotAngle) * anchor.r,
                };
                if (canWalkStatic(desired, g.model.position)) {
                  slot = desired;
                } else if (canWalkStatic(anchor.point, g.model.position)) {
                  slot = anchor.point;
                } else {
                  slot = g.model.position;
                }
              } else {
                slotAngle = ringAnchorAngles[i] ?? (orbitPhase + (i * Math.PI * 2) / n);
                slot = g.model.position;
              }
            }
            // Face along the circle tangent in full orbit, or playfully toward Venus in partial arcs.
            const tangentX = -Math.sin(slotAngle) * orbitDir;
            const tangentZ = Math.cos(slotAngle) * orbitDir;
            const tangentYaw = Math.atan2(tangentX, tangentZ);
            const towardVenusYaw = Math.atan2(ringCenter.x - g.model.position.x, ringCenter.z - g.model.position.z);
            const playfulYaw = ringFullCircle ? tangentYaw - orbitDir * 0.30 : towardVenusYaw;

            const distToSlot = Math.hypot(slot.x - g.model.position.x, slot.z - g.model.position.z);
            const orbitLinearSpeed = Math.max(13.5, ringRadius * ORBIT_ANGULAR_SPEED * 1.45, distToSlot * 4.2);
            g.currentWalkSpeed = orbitLinearSpeed;
            moveGuardToward(g, slot, orbitLinearSpeed, dt, playfulYaw, { allowWaypoint: !ringFullCircle && distToSlot > 9.0 });

            // Playful skipping hop synchronized with Ring Around the Rosie!
            g.encircleHop = reducedMotion
              ? 0
              : Math.abs(Math.sin(ringTime * 5.2 + i * 0.55)) * 1.15;
            if (g.walkAction) g.walkAction.timeScale = 1.55 * (g.gaitCadence || 1);
          }
          }
        }
      }
    } else if (phase === 'scattering') {
      scatterTime += dt;
      cooldown = Math.max(0, cooldown - dt);
      proactiveCooldown = Math.max(0, proactiveCooldown - dt);
      escapeCooldown = Math.max(0, escapeCooldown - dt);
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

  function isSoloBlocking() {
    return soloBlocking;
  }

  function isAlert() {
    return phase !== 'patrol' || harassing;
  }

  function isObserving() {
    return phase === 'patrol' && !harassing && observingCount > 0;
  }

  function onItemCollected(guards = [], itemId = null) {
    if (itemId) {
      defendedBallId = itemId;
      defendedBallTimer = DEFENDED_BALL_GRACE;
    }
    harassing = false;
    soloBlocking = false;
    for (const g of guards) g.soloBarking = false;
    observingCount = 0;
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
    isSoloBlocking,
    isAlert,
    isObserving,
    dispose,
    get phase() { return phase; },
    get mode() { return mode; },
    get targetBallId() { return targetBallId; },
    get center() { return ringCenter; },
    get radius() { return ringRadius; },
    get outerRadius() { return ringOuterRadius; },
    get count() { return ringGuards.length; },
    get escapeCooldown() { return escapeCooldown; },
    get collectDuration() { return configuredCollectDuration; },
    get collectHoldTime() { return collectHoldTime; },
  };
}
