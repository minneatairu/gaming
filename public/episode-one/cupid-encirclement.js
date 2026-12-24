// Playful "Ring Around the Rosie" Cupid encirclement controller.
// Cupids converge around Venus (especially as she nears a golden ball),
// lock into a rotating linked ring wall that blocks walking escape,
// and scatter playfully when Venus jumps out over the circle.

const INTERCEPT_ANNOUNCED_RANGE = 42;
const INTERCEPT_ANY_BALL_RANGE = 28;
const INTERCEPT_ABORT_RANGE = 56;
const DEFENDED_BALL_GRACE = 16;
const CONVERGE_TIMEOUT = 14;
const MAX_ENCIRCLE_DURATION = 22;
const SCATTER_DURATION = 1.9;
const ORBIT_ANGULAR_SPEED = 1.22; // rad/s (~5.15s per joyful revolution)
const RING_WALL_HEIGHT = 7.4; // world units: blocks walking, cleanly cleared by jumping
const RING_RIBBON_HEIGHT = 4.35;
const RING_GROUND_LIFT = 0.09;
const SPARKLE_COUNT = 28;
const RIBBON_SEGMENTS_PER_ARC = 10;
const MIN_CUPID_SPACING = 10.6; // world units center-to-center so Cupids never squeeze together
const MAX_RING_GUARDS = 6;
const MIN_RING_GUARDS = 2;
const SPACE_PROBE_COUNT = 24;

function normalizeAngle(a) {
  return Math.atan2(Math.sin(a), Math.cos(a));
}

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

function createGroundRingTexture(THREE, colorHex) {
  if (typeof document === 'undefined') return null;
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const cx = size / 2;
  const cy = size / 2;
  const r = size * 0.43;
  const color = new THREE.Color(colorHex);
  const rgb = `${Math.round(color.r * 255)}, ${Math.round(color.g * 255)}, ${Math.round(color.b * 255)}`;

  ctx.clearRect(0, 0, size, size);

  // Soft glowing halo band
  const halo = ctx.createRadialGradient(cx, cy, r - 18, cx, cy, r + 18);
  halo.addColorStop(0, `rgba(${rgb}, 0)`);
  halo.addColorStop(0.45, `rgba(${rgb}, 0.24)`);
  halo.addColorStop(0.55, 'rgba(255, 240, 185, 0.55)');
  halo.addColorStop(0.75, `rgba(${rgb}, 0.22)`);
  halo.addColorStop(1, `rgba(${rgb}, 0)`);
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(cx, cy, r + 18, 0, Math.PI * 2);
  ctx.fill();

  // Playful scalloped / dotted Ring Around the Rosie circle
  ctx.strokeStyle = 'rgba(255, 244, 200, 0.85)';
  ctx.lineWidth = 4;
  ctx.setLineDash([12, 10]);
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.stroke();

  // Inner subtle ring
  ctx.setLineDash([]);
  ctx.strokeStyle = `rgba(${rgb}, 0.52)`;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(cx, cy, r - 9, 0, Math.PI * 2);
  ctx.stroke();

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

function createPinkHeartTexture(THREE) {
  if (typeof document === 'undefined') return null;
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  ctx.clearRect(0, 0, size, size);
  ctx.save();

  // Draw a plump, symmetrical Cupid heart centered on the sprite canvas.
  const cx = size * 0.5;
  ctx.beginPath();
  ctx.moveTo(cx, size * 0.84);
  ctx.bezierCurveTo(size * 0.14, size * 0.58, size * 0.10, size * 0.24, size * 0.32, size * 0.19);
  ctx.bezierCurveTo(size * 0.43, size * 0.16, cx, size * 0.25, cx, size * 0.35);
  ctx.bezierCurveTo(cx, size * 0.25, size * 0.57, size * 0.16, size * 0.68, size * 0.19);
  ctx.bezierCurveTo(size * 0.90, size * 0.24, size * 0.86, size * 0.58, cx, size * 0.84);
  ctx.closePath();

  const fill = ctx.createRadialGradient(size * 0.38, size * 0.32, size * 0.04, cx, size * 0.48, size * 0.42);
  fill.addColorStop(0, '#ffd6ec');
  fill.addColorStop(0.38, '#ff69b4');
  fill.addColorStop(1, '#e0247a');

  ctx.shadowColor = 'rgba(255, 105, 180, 0.7)';
  ctx.shadowBlur = 12;
  ctx.fillStyle = fill;
  ctx.fill();

  // Soft glossy highlight on the upper-left lobe for clear readability at a glance.
  ctx.shadowBlur = 0;
  ctx.fillStyle = 'rgba(255, 240, 248, 0.55)';
  ctx.beginPath();
  ctx.ellipse(size * 0.35, size * 0.33, size * 0.08, size * 0.045, -0.55, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

function createRingVisuals(THREE, world, colorHex) {
  if (!THREE || !world) return null;

  const group = new THREE.Group();
  group.visible = false;
  world.add(group);

  // 1. Rotating glowing ground ring
  const groundTex = createGroundRingTexture(THREE, colorHex);
  const groundGeo = new THREE.PlaneGeometry(2, 2);
  groundGeo.rotateX(-Math.PI / 2);
  const groundMat = new THREE.MeshBasicMaterial({
    map: groundTex,
    color: 0xffffff,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
    toneMapped: false,
  });
  const groundMesh = new THREE.Mesh(groundGeo, groundMat);
  group.add(groundMesh);

  // 2. Scalloped catenary garland / linked-hands glowing ribbon between Cupids
  const maxRibbonPoints = 8 * RIBBON_SEGMENTS_PER_ARC + 1;
  const ribbonPositions = new Float32Array(maxRibbonPoints * 3);
  const ribbonGeo = new THREE.BufferGeometry();
  ribbonGeo.setAttribute('position', new THREE.BufferAttribute(ribbonPositions, 3));
  ribbonGeo.setDrawRange(0, 0);

  const ribbonMat = new THREE.LineBasicMaterial({
    color: colorHex,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    toneMapped: false,
  });
  const ribbonLine = new THREE.Line(ribbonGeo, ribbonMat);
  ribbonLine.frustumCulled = false;
  group.add(ribbonLine);

  // Second slightly higher warm gold accent thread for playful depth
  const accentPositions = new Float32Array(maxRibbonPoints * 3);
  const accentGeo = new THREE.BufferGeometry();
  accentGeo.setAttribute('position', new THREE.BufferAttribute(accentPositions, 3));
  accentGeo.setDrawRange(0, 0);
  const accentMat = new THREE.LineBasicMaterial({
    color: 0xffe484,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    toneMapped: false,
  });
  const accentLine = new THREE.Line(accentGeo, accentMat);
  accentLine.frustumCulled = false;
  group.add(accentLine);

  // 3. Playful rising pink hearts around the ring perimeter
  const heartTex = createPinkHeartTexture(THREE);
  const sparklePositions = new Float32Array(SPARKLE_COUNT * 3);
  const sparkleSeeds = Array.from({ length: SPARKLE_COUNT }, (_, i) => ({
    angle: (i / SPARKLE_COUNT) * Math.PI * 2,
    phase: (i * 0.37) % 1,
    speed: 0.45 + (i % 5) * 0.11,
    radialJitter: ((i % 7) - 3) * 0.35,
  }));
  const sparkleGeo = new THREE.BufferGeometry();
  sparkleGeo.setAttribute('position', new THREE.BufferAttribute(sparklePositions, 3));
  const sparkleMat = new THREE.PointsMaterial({
    map: heartTex,
    color: 0xffffff,
    size: 2.35,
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

  let visualAlpha = 0;

  function updateVisuals({ active, phase, cx, cz, groundY, radius, orbitPhase, ringTime, ringGuards, reducedMotion, dt, showVisuals }) {
    const targetAlpha = (active && showVisuals && phase === 'encircling' && ringGuards.length >= MIN_RING_GUARDS) ? 1 : 0;
    const rate = targetAlpha > visualAlpha ? 7.5 : 9.5;
    visualAlpha += (targetAlpha - visualAlpha) * (1 - Math.exp(-rate * dt));
    if (visualAlpha < 0.01 && targetAlpha === 0) {
      visualAlpha = 0;
      group.visible = false;
      return;
    }
    group.visible = true;

    // Ground ring follows the circle center & spins gently with the Cupids
    const pulse = reducedMotion ? 1 : 1 + Math.sin(ringTime * 4.2) * 0.03;
    groundMesh.position.set(cx, groundY + RING_GROUND_LIFT, cz);
    groundMesh.scale.setScalar((radius + 1.6) * pulse);
    groundMesh.rotation.y = reducedMotion ? 0 : -orbitPhase;
    groundMat.opacity = visualAlpha * 0.72;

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
          for (let s = 0; s < RIBBON_SEGMENTS_PER_ARC; s++) {
            const t = s / RIBBON_SEGMENTS_PER_ARC;
            const sag = Math.sin(t * Math.PI) * (reducedMotion ? 0.55 : 0.7 + Math.sin(ringTime * 5.2 + i) * 0.22);
            const x = a.x + (b.x - a.x) * t;
            const z = a.z + (b.z - a.z) * t;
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

    // Rising playful sparkles around the ring perimeter
    if (!reducedMotion) {
      sparkles.visible = true;
      for (let i = 0; i < SPARKLE_COUNT; i++) {
        const seed = sparkleSeeds[i];
        const cycle = (seed.phase + ringTime * seed.speed) % 1;
        const theta = seed.angle + orbitPhase * 0.65;
        const r = radius + seed.radialJitter;
        sparklePositions[i * 3] = cx + Math.cos(theta) * r;
        sparklePositions[i * 3 + 1] = groundY + 0.8 + cycle * (RING_WALL_HEIGHT + 1.8);
        sparklePositions[i * 3 + 2] = cz + Math.sin(theta) * r;
      }
      sparkleGeo.attributes.position.needsUpdate = true;
      sparkleMat.opacity = visualAlpha * 0.78;
    } else {
      sparkles.visible = false;
    }
  }

  function dispose() {
    group.removeFromParent();
    groundGeo.dispose();
    groundMat.dispose();
    groundTex?.dispose();
    ribbonGeo.dispose();
    ribbonMat.dispose();
    accentGeo.dispose();
    accentMat.dispose();
    sparkleGeo.dispose();
    sparkleMat.dispose();
    heartTex?.dispose();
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
  let cooldown = 4.5;
  let convergeElapsed = 0;
  let ringTime = 0;
  let scatterTime = 0;
  let orbitPhase = 0;
  let orbitDir = 1;
  let ringCenter = { x: 0, z: 0 };
  let ringGroundY = groundLevel;
  let ringRadius = 10.5;
  let ringInnerRadius = 7.9;
  let ringVariant = 'B';
  let ringGuards = [];
  let ringFullCircle = true;
  let ringAnchorAngles = [];
  let targetBallId = null;
  let defendedBallId = null;
  let defendedBallTimer = 0;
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

  function eligibleGuards(guards) {
    return guards.filter(
      g => g && g.model?.visible && g.hasLanded !== false &&
        g.state === 'walking' && !g.handoffMotion && !g.performanceRetired
    );
  }

  function clearGuardFlags(guards) {
    for (const g of guards) {
      g.encirclementManaged = false;
      g.encircling = false;
      g.encircleHop = 0;
    }
    ringGuards = [];
    scatterTargets.clear();
  }

  function reset(guards = []) {
    phase = 'patrol';
    cooldown = 5.5;
    convergeElapsed = 0;
    ringTime = 0;
    scatterTime = 0;
    targetBallId = null;
    defendedBallId = null;
    defendedBallTimer = 0;
    clearGuardFlags(guards);
    visuals?.updateVisuals({
      active: false, phase, cx: 0, cz: 0, groundY: groundLevel, radius: ringRadius,
      orbitPhase, ringTime, ringGuards, reducedMotion: false, dt: 0.1, showVisuals: false,
    });
  }

  // Find the most relevant active valid golden ball Venus is trying to reach.
  // Cupids recognize wrong/decoy items (valid === false) and ignore them.
  function findPriorityBall(venusPos, balls) {
    if (!balls?.length) return null;
    let announced = null;
    let nearest = null;
    let nearestDist = Infinity;
    for (const b of balls) {
      if (b.valid === false) continue;
      const d = Math.hypot(b.x - venusPos.x, b.z - venusPos.z);
      if (b.announced) announced = { ...b, dist: d };
      if (d < nearestDist) {
        nearestDist = d;
        nearest = { ...b, dist: d };
      }
    }
    if (announced && announced.dist <= INTERCEPT_ANNOUNCED_RANGE) return announced;
    if (nearest && nearest.dist <= INTERCEPT_ANY_BALL_RANGE) return nearest;
    return announced || nearest;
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

  function triggerScatter(guards, method) {
    phase = 'scattering';
    scatterTime = 0;
    cooldown = method === 'timeout' ? 12 : 11 + random() * 4;
    if (targetBallId) {
      defendedBallId = targetBallId;
      defendedBallTimer = DEFENDED_BALL_GRACE;
    }
    targetBallId = null;
    scatterTargets.clear();
    for (let i = 0; i < ringGuards.length; i++) {
      const g = ringGuards[i];
      g.encircling = false;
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
        g.encircleHop = 0;
      }
    }
    onEscape?.({ method, center: { ...ringCenter } });
  }

  function update({
    delta,
    active = true,
    guards = [],
    venusPos = null,
    venusFootHeight = groundLevel,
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

    // If gameplay isn't active, Venus is Giant ('walker'), viewer is idle, or fewer than 2 Cupids exist,
    // stand down cleanly.
    const canOperate = active && !viewerIdle && Boolean(venusPos) && venusHasWalked &&
      venusVariant !== 'walker' && available.length >= MIN_RING_GUARDS;

    if (!canOperate) {
      if (phase === 'encircling' && venusVariant === 'walker') {
        triggerScatter(guards, 'giant');
      } else if (phase !== 'patrol') {
        clearGuardFlags(guards);
        phase = 'patrol';
      }
      visuals?.updateVisuals({
        active: false, phase, cx: ringCenter.x, cz: ringCenter.z, groundY: ringGroundY,
        radius: ringRadius, orbitPhase, ringTime, ringGuards, reducedMotion, dt, showVisuals,
      });
      return phase;
    }

    if (defendedBallTimer > 0) {
      defendedBallTimer = Math.max(0, defendedBallTimer - dt);
      if (defendedBallTimer === 0) defendedBallId = null;
    }

    if (phase === 'patrol') {
      clearGuardFlags(guards);
      cooldown = Math.max(0, cooldown - dt);
      if (venusRiding) {
        visuals?.updateVisuals({
          active: false, phase, cx: ringCenter.x, cz: ringCenter.z, groundY: ringGroundY,
          radius: ringRadius, orbitPhase, ringTime, ringGuards, reducedMotion, dt, showVisuals,
        });
        return phase;
      }

      const priorityBall = findPriorityBall(venusPos, balls);
      const sameGraceBall = Boolean(priorityBall && defendedBallId && priorityBall.id === defendedBallId && defendedBallTimer > 0);
      const nearAnnounced = Boolean(priorityBall?.announced && priorityBall.dist <= INTERCEPT_ANNOUNCED_RANGE);
      const nearAnyBall = Boolean(priorityBall && priorityBall.dist <= INTERCEPT_ANY_BALL_RANGE);

      // Only attempt encirclement when Venus is approaching an auction item (golden ball),
      // rather than ambushing her continuously throughout the street.
      if (cooldown <= 0 && !sameGraceBall && (nearAnnounced || nearAnyBall)) {
        const preferredAngle = Math.atan2(priorityBall.z - venusPos.z, priorityBall.x - venusPos.x);
        const space = probeRingSpace(venusPos.x, venusPos.z, venusVariant, available.length, preferredAngle);
        if (space.count >= MIN_RING_GUARDS) {
          phase = 'converging';
          convergeElapsed = 0;
          targetBallId = priorityBall.id ?? null;
          ringVariant = venusVariant;
          ringFullCircle = space.fullCircle;
          ringAnchorAngles = space.anchors;
          ringRadius = space.fullCircle ? radiusForVariant(venusVariant, space.count) : space.radius;
          ringInnerRadius = innerRadiusForVariant(venusVariant, ringRadius);
          orbitPhase = preferredAngle;
          const chosen = selectNearestGuards(available, venusPos.x, venusPos.z, space.count);
          ringGuards = assignRingOrder(chosen, venusPos.x, venusPos.z, orbitPhase);
          for (const g of guards) {
            const inRing = ringGuards.includes(g);
            g.encirclementManaged = inRing;
            g.encircling = false;
            g.encircleHop = 0;
          }
        }
      }
    } else if (phase === 'converging') {
      convergeElapsed += dt;
      // Refresh membership in case a Cupid retired or went hidden.
      ringGuards = ringGuards.filter(g => available.includes(g));
      // Continuously adapt Cupid count to the actual walkable space around Venus so they
      // release extra Cupids instead of squeezing if she enters a narrow spot.
      const targetStillPresent = !targetBallId || balls.some(b => b.id === targetBallId && b.valid !== false);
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
        cooldown = !targetStillPresent ? Math.max(cooldown, 7.5) : walkedAwayFromItem ? 2.0 : 3.5;
        visuals?.updateVisuals({
          active: false, phase, cx: ringCenter.x, cz: ringCenter.z, groundY: ringGroundY,
          radius: ringRadius, orbitPhase, ringTime, ringGuards, reducedMotion, dt, showVisuals,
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
      keepBystandersClear(guards, venusPos.x, venusPos.z, ringRadius + 13);

      let closeEnough = 0;
      const n = ringGuards.length;
      for (let i = 0; i < n; i++) {
        const g = ringGuards[i];
        g.encirclementManaged = true;
        g.encircling = false;
        g.encircleHop = 0;
        const slotAngle = ringFullCircle
          ? orbitPhase + (i * Math.PI * 2) / n
          : (ringAnchorAngles[i] ?? (orbitPhase + (i * Math.PI * 2) / n));
        const slot = walkableSlotPoint(venusPos.x, venusPos.z, slotAngle, ringRadius, ringInnerRadius, g.model.position);
        const distToSlot = Math.hypot(slot.x - g.model.position.x, slot.z - g.model.position.z);
        const speed = clamp(distToSlot * 2.5, 14.5, 31.0);
        g.currentWalkSpeed = speed;
        moveGuardToward(g, slot, speed, dt);
        if (g.walkAction) g.walkAction.timeScale = clamp((speed / 10) * (g.gaitCadence || 1), 1.3, 2.5);
        const radialDist = Math.hypot(g.model.position.x - venusPos.x, g.model.position.z - venusPos.z);
        if (distToSlot <= 4.2 || radialDist <= ringRadius + 3.6) closeEnough++;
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
        // Re-order cleanly around the locked center to guarantee zero criss-cross.
        ringGuards = assignRingOrder(ringGuards, ringCenter.x, ringCenter.z, ringFullCircle ? orbitPhase : (ringAnchorAngles[0] ?? orbitPhase));
        for (const g of ringGuards) {
          g.encirclementManaged = true;
          g.encircling = true;
          g.encircleHop = 0;
        }
        onLock?.({ center: { ...ringCenter }, radius: ringRadius, count: ringGuards.length });
      }
    } else if (phase === 'encircling') {
      ringTime += dt;
      ringGuards = ringGuards.filter(g => available.includes(g));
      const targetCollected = Boolean(targetBallId && !balls.some(b => b.id === targetBallId && b.valid !== false));
      if (targetCollected) {
        triggerScatter(guards, 'collected');
      } else if (ringGuards.length < MIN_RING_GUARDS) {
        triggerScatter(guards, 'broken');
      } else {
        // Dynamically accommodate if player switched between Biped and Quadruped inside the ring.
        if (ringVariant !== venusVariant) {
          ringVariant = venusVariant;
          ringRadius = radiusForVariant(venusVariant, ringGuards.length);
          ringInnerRadius = innerRadiusForVariant(venusVariant, ringRadius);
        }
        keepBystandersClear(guards, ringCenter.x, ringCenter.z, ringRadius + 13);

        const venusDist = Math.hypot(venusPos.x - ringCenter.x, venusPos.z - ringCenter.z);
        const footAboveGround = venusFootHeight - ringGroundY;
        const clearedWallHeight = footAboveGround >= RING_WALL_HEIGHT * 0.68;

        // Check escape conditions!
        if (venusRiding) {
          triggerScatter(guards, 'ride');
        } else if (
          (clearedWallHeight && venusDist >= ringRadius - 1.1) ||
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
        phase = 'patrol';
      }
    }

    visuals?.updateVisuals({
      active,
      phase,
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
    });

    return phase;
  }

  function getBarrier() {
    if (phase !== 'encircling') return null;
    return {
      active: true,
      cx: ringCenter.x,
      cz: ringCenter.z,
      radius: ringRadius,
      innerRadius: ringInnerRadius,
      wallHeight: RING_WALL_HEIGHT,
      groundY: ringGroundY,
    };
  }

  function isTrapped() {
    return phase === 'encircling';
  }

  function isActive() {
    return phase !== 'patrol';
  }

  function onItemCollected(guards = [], itemId = null) {
    if (itemId) {
      defendedBallId = itemId;
      defendedBallTimer = DEFENDED_BALL_GRACE;
    }
    if (phase === 'encircling') {
      triggerScatter(guards, 'collected');
    } else if (phase === 'converging') {
      for (const g of ringGuards) g.pickNewTarget?.();
      clearGuardFlags(guards);
      targetBallId = null;
      phase = 'patrol';
      cooldown = Math.max(cooldown, 7.5);
      visuals?.updateVisuals({
        active: false, phase, cx: ringCenter.x, cz: ringCenter.z, groundY: ringGroundY,
        radius: ringRadius, orbitPhase, ringTime, ringGuards, reducedMotion: false, dt: 0.1, showVisuals: false,
      });
    } else {
      cooldown = Math.max(cooldown, 7.5);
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
    isActive,
    dispose,
    get phase() { return phase; },
    get center() { return ringCenter; },
    get radius() { return ringRadius; },
    get count() { return ringGuards.length; },
  };
}
