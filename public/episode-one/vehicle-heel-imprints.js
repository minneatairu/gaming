// Procedural high-heel vehicle imprint atlas and ultra-lightweight curved-surface decal builder.
// Designed for zero external assets, 1 quad (2 triangles) per mark, and realistic stiletto-scale dents.

const PI = Math.PI;
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

export const HEEL_IMPRINT_ATLAS_SIZE = 256;
export const MAX_VEHICLE_IMPRINTS = 64;

// 2x2 atlas UV rects (with small inset padding so mipmaps/linear filtering never bleed across cells).
// Cell (0,0): stiletto landing imprint A (heel tip at bottom v0, subtle forefoot scuff toward v1)
// Cell (1,0): stiletto landing imprint B (mirrored/varied scratch pattern)
// Cell (0,1): compact stiletto walk heel-tap dent
// Cell (1,1): side/bonnet collision graze scuff
const CELL_PAD = 6 / HEEL_IMPRINT_ATLAS_SIZE;
export const IMPRINT_ATLAS_CELLS = Object.freeze({
  landA: { u0: 0 + CELL_PAD, v0: 0 + CELL_PAD, u1: 0.5 - CELL_PAD, v1: 0.5 - CELL_PAD },
  landB: { u0: 0.5 + CELL_PAD, v0: 0 + CELL_PAD, u1: 1 - CELL_PAD, v1: 0.5 - CELL_PAD },
  tap: { u0: 0 + CELL_PAD, v0: 0.5 + CELL_PAD, u1: 0.5 - CELL_PAD, v1: 1 - CELL_PAD },
  graze: { u0: 0.5 + CELL_PAD, v0: 0.5 + CELL_PAD, u1: 1 - CELL_PAD, v1: 1 - CELL_PAD },
});

function createPrng(seed) {
  let state = seed >>> 0;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

function drawStilettoPuncture(ctx, cx, cy, scale, rng, includeHeelScuff = false) {
  // 1. Subtle broad sheet-metal concavity shadow around the impact point.
  const dishR = 24 * scale;
  const dishGrad = ctx.createRadialGradient(cx, cy, 1.5 * scale, cx, cy, dishR);
  dishGrad.addColorStop(0, 'rgba(20, 15, 10, 0.58)');
  dishGrad.addColorStop(0.32, 'rgba(28, 21, 13, 0.36)');
  dishGrad.addColorStop(0.66, 'rgba(34, 26, 16, 0.14)');
  dishGrad.addColorStop(1, 'rgba(34, 26, 16, 0)');
  ctx.fillStyle = dishGrad;
  ctx.beginPath();
  ctx.arc(cx, cy, dishR, 0, PI * 2);
  ctx.fill();

  // 2. Directional concave bevel: darkened upper-left inner wall, bright pinched-paint/metal lower-right rim.
  const bevelR = 13.5 * scale;
  const shadowGrad = ctx.createRadialGradient(
    cx - 2.4 * scale,
    cy - 2.4 * scale,
    0.8 * scale,
    cx - 1.2 * scale,
    cy - 1.2 * scale,
    bevelR,
  );
  shadowGrad.addColorStop(0, 'rgba(14, 11, 8, 0.72)');
  shadowGrad.addColorStop(0.48, 'rgba(24, 18, 12, 0.34)');
  shadowGrad.addColorStop(1, 'rgba(24, 18, 12, 0)');
  ctx.fillStyle = shadowGrad;
  ctx.beginPath();
  ctx.arc(cx - 1.2 * scale, cy - 1.2 * scale, bevelR, 0, PI * 2);
  ctx.fill();

  // Bright caught-light crescent on the pinched metal lip opposite the inner shadow.
  ctx.save();
  ctx.strokeStyle = 'rgba(224, 216, 200, 0.68)';
  ctx.lineWidth = 2.0 * scale;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(cx + 0.6 * scale, cy + 0.6 * scale, 6.2 * scale, -0.35, 1.95);
  ctx.stroke();

  // Subtle exposed bare-steel specular fleck on the rim lip.
  ctx.strokeStyle = 'rgba(244, 240, 232, 0.78)';
  ctx.lineWidth = 1.15 * scale;
  ctx.beginPath();
  ctx.arc(cx + 0.8 * scale, cy + 0.8 * scale, 5.2 * scale, 0.15, 1.45);
  ctx.stroke();
  ctx.restore();

  // 3. Exposed primer / bare-metal ring around the pinpoint stiletto heel tip.
  ctx.save();
  ctx.translate(cx, cy);
  ctx.fillStyle = 'rgba(150, 144, 134, 0.62)';
  ctx.beginPath();
  ctx.ellipse(0.3 * scale, 0.3 * scale, 5.4 * scale, 4.9 * scale, 0.15, 0, PI * 2);
  ctx.fill();

  // 4. Crisp D-shaped stiletto heel tap gouge core (flat front edge facing +Y toe, rounded rear).
  ctx.fillStyle = 'rgba(24, 21, 18, 0.94)';
  ctx.beginPath();
  const rw = 3.7 * scale;
  const rh = 3.5 * scale;
  ctx.moveTo(-rw * 0.92, rh * 0.36);
  ctx.lineTo(rw * 0.92, rh * 0.36);
  ctx.bezierCurveTo(rw * 1.05, -rh * 0.68, -rw * 1.05, -rh * 0.68, -rw * 0.92, rh * 0.36);
  ctx.closePath();
  ctx.fill();

  // Inner dark pit accent for crisp depth read at close camera distances.
  ctx.fillStyle = 'rgba(10, 9, 8, 0.96)';
  ctx.beginPath();
  ctx.ellipse(-0.3 * scale, -0.3 * scale, 2.2 * scale, 2.0 * scale, 0, 0, PI * 2);
  ctx.fill();

  // Razor-thin chipped-steel lip along the front flat edge of the stiletto tap.
  ctx.strokeStyle = 'rgba(232, 228, 220, 0.82)';
  ctx.lineWidth = 0.95 * scale;
  ctx.beginPath();
  ctx.moveTo(-rw * 0.82, rh * 0.48);
  ctx.lineTo(rw * 0.82, rh * 0.48);
  ctx.stroke();

  // 5. Delicate radial hairline paint-stress cracks / micro-scratches.
  const crackCount = includeHeelScuff ? 4 : 5;
  for (let i = 0; i < crackCount; i++) {
    const angle = (i / crackCount) * PI * 2 + (rng() - 0.5) * 0.55;
    const inner = (4.8 + rng() * 1.2) * scale;
    const outer = inner + (4.5 + rng() * 7.5) * scale;
    const mid = (inner + outer) * 0.5;
    const bend = (rng() - 0.5) * 2.2 * scale;
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    const px = -sin * bend;
    const py = cos * bend;

    ctx.strokeStyle = i % 2 === 0 ? 'rgba(214, 208, 196, 0.46)' : 'rgba(28, 22, 16, 0.44)';
    ctx.lineWidth = (0.7 + rng() * 0.45) * scale;
    ctx.beginPath();
    ctx.moveTo(cos * inner, sin * inner);
    ctx.quadraticCurveTo(cos * mid + px, sin * mid + py, cos * outer, sin * outer);
    ctx.stroke();
  }

  // Optional tiny directional heel-slide micro-scuff for walking taps.
  if (includeHeelScuff) {
    const scuffGrad = ctx.createLinearGradient(0, -10 * scale, 0, 14 * scale);
    scuffGrad.addColorStop(0, 'rgba(30, 24, 18, 0)');
    scuffGrad.addColorStop(0.45, 'rgba(42, 34, 26, 0.24)');
    scuffGrad.addColorStop(1, 'rgba(195, 188, 176, 0)');
    ctx.strokeStyle = scuffGrad;
    ctx.lineWidth = 4.2 * scale;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(0, -7 * scale);
    ctx.lineTo((rng() - 0.5) * 3 * scale, 12 * scale);
    ctx.stroke();
  }

  ctx.restore();
}

function drawForefootSoleScuff(ctx, cx, cy, scale, rng, mirror = 1) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(mirror, 1);

  // Soft, shallow pressure dent + rubber/sole smudge beneath the ball of the platform heel.
  ctx.save();
  ctx.scale(0.68, 1.0);
  const soleR = 27 * scale;
  const soleGrad = ctx.createRadialGradient(0, 1 * scale, 2 * scale, 0, 0, soleR);
  soleGrad.addColorStop(0, 'rgba(30, 24, 17, 0.34)');
  soleGrad.addColorStop(0.48, 'rgba(38, 30, 21, 0.22)');
  soleGrad.addColorStop(0.78, 'rgba(46, 37, 26, 0.08)');
  soleGrad.addColorStop(1, 'rgba(46, 37, 26, 0)');
  ctx.fillStyle = soleGrad;
  ctx.beginPath();
  ctx.arc(0, 0, soleR, 0, PI * 2);
  ctx.fill();
  ctx.restore();

  // Crisp almond platform-sole outer kiss rim (faint, broken arcs like a real heel landing scuff).
  ctx.strokeStyle = 'rgba(218, 210, 194, 0.28)';
  ctx.lineWidth = 1.45 * scale;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.ellipse(0.8 * scale, 1.2 * scale, 11.2 * scale, 18.2 * scale, -0.06, -0.55, 1.15);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(26, 20, 14, 0.34)';
  ctx.lineWidth = 1.3 * scale;
  ctx.beginPath();
  ctx.ellipse(-0.6 * scale, -0.5 * scale, 11.0 * scale, 17.8 * scale, -0.06, 2.1, 3.65);
  ctx.stroke();

  // 3 delicate micro-scuff streaks along the forward sliding direction of the sole.
  for (let i = 0; i < 3; i++) {
    const sx = (-4.5 + i * 4.5 + (rng() - 0.5) * 2.0) * scale;
    const sy0 = (-9 + rng() * 5) * scale;
    const sy1 = sy0 + (11 + rng() * 8) * scale;
    const g = ctx.createLinearGradient(sx, sy0, sx, sy1);
    g.addColorStop(0, 'rgba(220, 214, 202, 0)');
    g.addColorStop(0.5, i === 1 ? 'rgba(226, 220, 208, 0.26)' : 'rgba(32, 25, 18, 0.24)');
    g.addColorStop(1, 'rgba(220, 214, 202, 0)');
    ctx.strokeStyle = g;
    ctx.lineWidth = (0.85 + rng() * 0.5) * scale;
    ctx.beginPath();
    ctx.moveTo(sx, sy0);
    ctx.lineTo(sx + (rng() - 0.5) * 2.2 * scale, sy1);
    ctx.stroke();
  }

  ctx.restore();
}

function drawLandingCell(ctx, ox, oy, cellSize, seed, mirror) {
  const rng = createPrng(seed);
  const cx = ox + cellSize * 0.5;
  // Heel tip sits near v = 0.26 (bottom of cell); forefoot extends toward v = 0.69 (top of cell).
  const heelY = oy + cellSize * 0.26;
  const toeY = oy + cellSize * 0.67;

  ctx.save();
  ctx.beginPath();
  ctx.rect(ox + 2, oy + 2, cellSize - 4, cellSize - 4);
  ctx.clip();

  drawForefootSoleScuff(ctx, cx + mirror * 1.2, toeY, 0.92, rng, mirror);
  drawStilettoPuncture(ctx, cx - mirror * 0.8, heelY, 1.0, rng, false);

  ctx.restore();
}

function drawTapCell(ctx, ox, oy, cellSize, seed) {
  const rng = createPrng(seed);
  const cx = ox + cellSize * 0.5;
  const cy = oy + cellSize * 0.48;

  ctx.save();
  ctx.beginPath();
  ctx.rect(ox + 2, oy + 2, cellSize - 4, cellSize - 4);
  ctx.clip();

  drawStilettoPuncture(ctx, cx, cy, 1.08, rng, true);

  ctx.restore();
}

function drawGrazeCell(ctx, ox, oy, cellSize, seed) {
  const rng = createPrng(seed);
  const cx = ox + cellSize * 0.5;
  const cy = oy + cellSize * 0.5;

  ctx.save();
  ctx.beginPath();
  ctx.rect(ox + 2, oy + 2, cellSize - 4, cellSize - 4);
  ctx.clip();

  // Soft shallow side-panel crease shadow.
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(1.0, 0.54);
  const g = ctx.createRadialGradient(0, -4, 4, 0, 0, 44);
  g.addColorStop(0, 'rgba(24, 19, 14, 0.52)');
  g.addColorStop(0.55, 'rgba(34, 27, 20, 0.24)');
  g.addColorStop(1, 'rgba(34, 27, 20, 0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(0, 0, 44, 0, PI * 2);
  ctx.fill();
  ctx.restore();

  // Directional metallic graze streaks.
  for (let i = 0; i < 6; i++) {
    const dy = (i - 2.5) * 4.8 + (rng() - 0.5) * 2.2;
    const halfLen = 20 + rng() * 20;
    const grad = ctx.createLinearGradient(cx - halfLen, cy + dy, cx + halfLen, cy + dy);
    const bright = i % 2 === 0;
    const col = bright ? '226, 222, 214' : '30, 24, 18';
    const alpha = bright ? 0.52 : 0.46;
    grad.addColorStop(0, `rgba(${col}, 0)`);
    grad.addColorStop(0.28, `rgba(${col}, ${alpha})`);
    grad.addColorStop(0.72, `rgba(${col}, ${alpha * 0.85})`);
    grad.addColorStop(1, `rgba(${col}, 0)`);
    ctx.strokeStyle = grad;
    ctx.lineWidth = 1.0 + rng() * 1.4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(cx - halfLen, cy + dy);
    ctx.quadraticCurveTo(cx, cy + dy + (rng() - 0.5) * 3.5, cx + halfLen, cy + dy + (rng() - 0.5) * 2.5);
    ctx.stroke();
  }

  ctx.restore();
}

export function paintHeelImprintAtlas(canvasEl) {
  const size = HEEL_IMPRINT_ATLAS_SIZE;
  canvasEl.width = size;
  canvasEl.height = size;
  const ctx = canvasEl.getContext('2d');
  ctx.clearRect(0, 0, size, size);

  const half = size / 2;
  drawLandingCell(ctx, 0, 0, half, 0x51a7c9, 1);
  drawLandingCell(ctx, half, 0, half, 0x9b3e71, -1);
  drawTapCell(ctx, 0, half, half, 0x2c8f45);
  drawGrazeCell(ctx, half, half, half, 0x7d4219);

  return canvasEl;
}

// Matches igun-street.js bus and keke roof geometry + curvedBody warp so decals sit flush on the roof.
export function sampleVehicleRoofSurface(type, u, w) {
  if (type === 'bus') {
    const half = 0.93;
    const top = 2.03;
    const sections = [-1.32, -1.16, 1.7, 1.91];
    const hs = [2.09, 2.2, 2.2, 2.09];
    const cw = clamp(w, sections[0], sections[3]);
    let h = 2.2;
    for (let i = 0; i < 3; i++) {
      if (cw <= sections[i + 1]) {
        const t = (cw - sections[i]) / (sections[i + 1] - sections[i]);
        h = hs[i] + (hs[i + 1] - hs[i]) * clamp(t, 0, 1);
        break;
      }
    }
    const end = clamp((Math.abs(cw) - 1.32) / 0.7, 0, 1);
    const widthWarp = Math.max(0.75, 1 - 0.055 * end * end - 0.065);
    const rawX = clamp(u / widthWarp, -half, half);
    const ax = Math.abs(rawX);
    let y = h;
    if (ax > half * 0.94) {
      const t = clamp((ax - half * 0.94) / (half * 0.06), 0, 1);
      y = (h - 0.035) + (top - (h - 0.035)) * t;
    } else if (ax > half * 0.72) {
      const t = clamp((ax - half * 0.72) / (half * 0.22), 0, 1);
      y = h - 0.035 * t;
    }
    const edge = clamp((ax - 0.73) / 0.23, 0, 1);
    const mid = clamp((y - 0.42) / 1.45, 0, 1);
    return y + 0.004 * Math.sin(rawX * 4.6 + cw * 3.2) * edge * mid * (1 - end);
  }

  // Keke roof profile (matches igun-street.js keke() roof array).
  const profile = [
    [-0.645, 0.53, 1.86],
    [-0.47, 0.6, 1.94],
    [-0.15, 0.66, 1.98],
    [0.58, 0.69, 1.98],
    [0.85, 0.65, 1.93],
    [1.01, 0.6, 1.84],
  ];
  const cw = clamp(w, profile[0][0], profile[profile.length - 1][0]);
  let halfW = 0.66;
  let h = 1.98;
  for (let i = 0; i < profile.length - 1; i++) {
    if (cw <= profile[i + 1][0]) {
      const t = clamp((cw - profile[i][0]) / (profile[i + 1][0] - profile[i][0]), 0, 1);
      halfW = profile[i][1] + (profile[i + 1][1] - profile[i][1]) * t;
      h = profile[i][2] + (profile[i + 1][2] - profile[i][2]) * t;
      break;
    }
  }
  const end = clamp((-cw - 0.42) / 0.76, 0, 1);
  const rawX = clamp(u / Math.max(0.8, 1 - 0.04 * end), -halfW, halfW);
  const ax = Math.abs(rawX);
  let y = h;
  if (ax > halfW * 0.96) {
    const t = clamp((ax - halfW * 0.96) / (halfW * 0.04), 0, 1);
    y = (h - 0.045) + (1.79 - (h - 0.045)) * t;
  } else if (ax > halfW * 0.7) {
    const t = clamp((ax - halfW * 0.7) / (halfW * 0.26), 0, 1);
    y = h - 0.045 * t;
  }
  const mid = clamp((y - 0.36) / 1.35, 0, 1);
  return y + 0.004 * Math.sin(rawX * 5.4 + cw * 2.9) * mid * (1 - end);
}

export function getRoofBounds(type) {
  if (type === 'bus') {
    return { halfWidth: 0.74, front: -1.24, back: 1.72 };
  }
  return { halfWidth: 0.46, front: -0.46, back: 0.84 };
}

export function worldDirectionToVehicleLocal(dirX, dirZ, vehicleYaw) {
  if (!Number.isFinite(dirX) || !Number.isFinite(dirZ)) return null;
  const len = Math.hypot(dirX, dirZ);
  if (len < 1e-4) return null;
  const nx = dirX / len;
  const nz = dirZ / len;
  const c = Math.cos(vehicleYaw);
  const s = Math.sin(vehicleYaw);
  return {
    fwdU: nx * c - nz * s,
    fwdW: nx * s + nz * c,
  };
}

export function recordVehicleImprint(marks, options) {
  const {
    type,
    u,
    w,
    action,
    impactVelocity = 0,
    footHeight = 0,
    vehicleScale = 1.18,
    vehicleLength = type === 'bus' ? 4.2 : 2.3,
    fwdU = 0,
    fwdW = -1,
    side = null,
    random = Math.random,
  } = options;

  const bounds = getRoofBounds(type);
  const isCollision = action === 'collision';
  const speed = Math.max(0, impactVelocity);

  let surface = 'roof';
  let axis = 1;
  let cy = 0;
  let kind = 'landA';
  let halfW = 0.046;
  let halfL = 0.105;
  let intensity = 0.82;
  let cx = u;
  let cz = w;

  // Normalize local forward vector (default along vehicle length).
  const fLen = Math.hypot(fwdU, fwdW);
  const dirU = fLen > 1e-4 ? fwdU / fLen : 0;
  const dirW = fLen > 1e-4 ? fwdW / fLen : -1;

  if (isCollision) {
    surface = Math.abs(u / bounds.halfWidth) > Math.abs(w / (vehicleLength * 0.5)) ? 'door' : 'bonnet';
    axis = surface === 'door' ? Math.sign(u) || 1 : -1;
    cy = clamp(footHeight / vehicleScale + 0.55, 0.58, (type === 'bus' ? 2.02 : 1.72) - 0.18);
    kind = 'graze';
    halfW = clamp(0.068 + speed * 0.008, 0.068, 0.115);
    halfL = clamp(0.042 + speed * 0.005, 0.042, 0.072);
    intensity = clamp(0.55 + speed * 0.08, 0.55, 0.92);
  } else if (action === 'walk') {
    kind = 'tap';
    // Realistic compact stiletto heel tap (~6-7.5 cm total feathered patch; actual pit is ~1.5 cm).
    halfW = 0.027 + random() * 0.005;
    halfL = 0.032 + random() * 0.006;
    intensity = clamp(0.52 + speed * 0.06 + random() * 0.14, 0.5, 0.78);
  } else {
    // Full stiletto high-heel landing imprint: crisp heel tip pit + subtle forward platform sole rub.
    // Width ~10-12.5 cm, Length ~22-26 cm (including soft feathered margin).
    kind = side === 'R' ? 'landB' : side === 'L' ? 'landA' : (random() < 0.5 ? 'landA' : 'landB');
    const impactBoost = clamp(speed * 0.0022, 0, 0.012);
    halfW = 0.045 + impactBoost;
    halfL = 0.098 + impactBoost * 1.4;
    intensity = clamp(0.72 + speed * 0.055, 0.72, 0.96);
    // Offset quad center slightly forward so the stiletto puncture (at v = 0.26) sits right under Venus's heel tip.
    const heelOffset = halfL * 0.46;
    cx += dirU * heelOffset;
    cz += dirW * heelOffset;
  }

  // Keep roof imprints safely inside the flat/beveled roof deck so corners never overhang into air.
  if (surface === 'roof') {
    const reachU = Math.abs(dirU) * halfL + Math.abs(dirW) * halfW;
    const reachW = Math.abs(dirW) * halfL + Math.abs(dirU) * halfW;
    const maxU = Math.max(0.08, bounds.halfWidth - reachU * 0.75);
    const minW = bounds.front + reachW * 0.75;
    const maxW = bounds.back - reachW * 0.75;
    cx = clamp(cx, -maxU, maxU);
    cz = clamp(cz, Math.min(minW, maxW), Math.max(minW, maxW));
  }

  // Merge repeated strikes on virtually the same heel spot instead of stacking overlapping blobs.
  const mergeDist = surface === 'roof' ? (action === 'walk' ? 0.032 : 0.048) : 0.09;
  const existing = marks.find(
    (m) =>
      m.surface === surface &&
      Math.hypot(m.u - cx, m.w - cz, (m.y - cy) * 0.6) < mergeDist,
  );
  if (existing) {
    existing.intensity = Math.min(0.98, Math.max(existing.intensity, intensity) + 0.08);
    // Upgrade a faint walk tap to a full landing imprint if Venus lands right on top of it.
    if (existing.kind === 'tap' && (kind === 'landA' || kind === 'landB')) {
      existing.kind = kind;
      existing.halfW = halfW;
      existing.halfL = halfL;
      existing.dirU = dirU;
      existing.dirW = dirW;
    } else {
      existing.halfW = Math.min(existing.halfW * 1.04, isCollision ? 0.125 : 0.062);
      existing.halfL = Math.min(existing.halfL * 1.04, isCollision ? 0.08 : 0.125);
    }
    existing.hits = (existing.hits || 1) + 1;
    return existing;
  }

  if (marks.length >= MAX_VEHICLE_IMPRINTS) {
    marks.shift();
  }
  const mark = {
    u: cx,
    w: cz,
    y: cy,
    surface,
    axis,
    kind,
    halfW,
    halfL,
    dirU,
    dirW,
    intensity,
    hits: 1,
  };
  marks.push(mark);
  return mark;
}

// Emits 1 quad (2 triangles = 6 vertices = 72 floats) per mark into `out` matching igun-street's
// 12-float vertex layout: [px, py, pz, r, g, b, a, u, v, nx, ny, nz].
// Here vertex `a` stores imprint opacity/intensity and `rgb` stores subtle surface tint (white = neutral).
export function buildVehicleDamageGeometry(type, marks, out = []) {
  const roofLift = 0.004;
  const sideLift = 0.006;

  for (let i = 0; i < marks.length; i++) {
    const m = marks[i];
    const cell = IMPRINT_ATLAS_CELLS[m.kind] || IMPRINT_ATLAS_CELLS.landA;
    const alpha = clamp(m.intensity ?? 0.82, 0.15, 1.0);

    let p0, p1, p2, p3;
    let nx = 0, ny = 1, nz = 0;

    if (m.surface === 'door') {
      const planeX = m.axis * (type === 'bus' ? 0.935 : 0.68) + m.axis * sideLift;
      const hw = m.halfW;
      const hl = m.halfL;
      p0 = [planeX, m.y - hl, m.w - hw];
      p1 = [planeX, m.y - hl, m.w + hw];
      p2 = [planeX, m.y + hl, m.w + hw];
      p3 = [planeX, m.y + hl, m.w - hw];
      nx = m.axis; ny = 0; nz = 0;
    } else if (m.surface === 'bonnet') {
      const planeZ = -(type === 'bus' ? 2.04 : 1.2) - sideLift;
      const hw = m.halfW;
      const hl = m.halfL;
      p0 = [m.u - hw, m.y - hl, planeZ];
      p1 = [m.u + hw, m.y - hl, planeZ];
      p2 = [m.u + hw, m.y + hl, planeZ];
      p3 = [m.u - hw, m.y + hl, planeZ];
      nx = 0; ny = 0; nz = -1;
    } else {
      // Oriented roof quad aligned with Venus's shoe forward direction (dirU, dirW).
      // Right vector perpendicular to forward in vehicle local (u, w) plane: (dirW, -dirU).
      const fu = m.dirU;
      const fw = m.dirW;
      const ru = fw;
      const rw = -fu;
      const hw = m.halfW;
      const hl = m.halfL;

      const u0 = m.u - ru * hw - fu * hl;
      const w0 = m.w - rw * hw - fw * hl;
      const u1 = m.u + ru * hw - fu * hl;
      const w1 = m.w + rw * hw - fw * hl;
      const u2 = m.u + ru * hw + fu * hl;
      const w2 = m.w + rw * hw + fw * hl;
      const u3 = m.u - ru * hw + fu * hl;
      const w3 = m.w - rw * hw + fw * hl;

      p0 = [u0, sampleVehicleRoofSurface(type, u0, w0) + roofLift, w0];
      p1 = [u1, sampleVehicleRoofSurface(type, u1, w1) + roofLift, w1];
      p2 = [u2, sampleVehicleRoofSurface(type, u2, w2) + roofLift, w2];
      p3 = [u3, sampleVehicleRoofSurface(type, u3, w3) + roofLift, w3];
      nx = 0; ny = 1; nz = 0;
    }

    // Two triangles: (p0, p1, p2) and (p0, p2, p3) -> 6 vertices = 2 triangles per mark.
    out.push(
      p0[0], p0[1], p0[2], 1, 1, 1, alpha, cell.u0, cell.v0, nx, ny, nz,
      p1[0], p1[1], p1[2], 1, 1, 1, alpha, cell.u1, cell.v0, nx, ny, nz,
      p2[0], p2[1], p2[2], 1, 1, 1, alpha, cell.u1, cell.v1, nx, ny, nz,

      p0[0], p0[1], p0[2], 1, 1, 1, alpha, cell.u0, cell.v0, nx, ny, nz,
      p2[0], p2[1], p2[2], 1, 1, 1, alpha, cell.u1, cell.v1, nx, ny, nz,
      p3[0], p3[1], p3[2], 1, 1, 1, alpha, cell.u0, cell.v1, nx, ny, nz,
    );
  }

  return out;
}
