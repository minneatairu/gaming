// Playful "Ring Around the Rosie" Cupid encirclement controller.
// Cupids converge around Venus (especially as she nears a golden ball),
// lock into a rotating linked ring wall that blocks walking escape,
// and scatter playfully when Venus jumps out over the circle.

const INTERCEPT_ANNOUNCED_RANGE = 68;
const INTERCEPT_ANY_BALL_RANGE = 48;
const PROACTIVE_AMBUSH_DELAY = 14;
const CONVERGE_TIMEOUT = 18;
const MAX_ENCIRCLE_DURATION = 22;
const SCATTER_DURATION = 1.9;
const ORBIT_ANGULAR_SPEED = 1.22; // rad/s (~5.15s per joyful revolution)
const RING_WALL_HEIGHT = 7.4; // world units: blocks walking, cleanly cleared by jumping
const RING_RIBBON_HEIGHT = 4.35;
const RING_GROUND_LIFT = 0.09;
const SPARKLE_COUNT = 28;
const RIBBON_SEGMENTS_PER_ARC = 10;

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

  // 3. Playful rising golden sparkles around the ring perimeter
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
    color: 0xffe07d,
    size: 1.15,
    sizeAttenuation: true,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    toneMapped: false,
  });
  const sparkles = new THREE.Points(sparkleGeo, sparkleMat);
  sparkles.frustumCulled = false;
  group.add(sparkles);

  let visualAlpha = 0;

  function updateVisuals({ active, phase, cx, cz, groundY, radius, orbitPhase, ringTime, ringGuards, reducedMotion, dt, showVisuals }) {
    const targetAlpha = (active && showVisuals && phase === 'encircling' && ringGuards.length >= 3) ? 1 : 0;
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
    if (count >= 3) {
      let ptr = 0;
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
  let patrolElapsed = 0;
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
  const scatterTargets = new Map();

  function radiusForVariant(variant, count) {
    // Keep adjacent Cupids >= 10.5 units apart so they never fight separateCupids (9.8 min).
    const base = variant === 'Q' ? 15.0 : 10.6;
    const minForCount = count > 2 ? 10.2 / (2 * Math.sin(Math.PI / count)) : base;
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
    patrolElapsed = 0;
    convergeElapsed = 0;
    ringTime = 0;
    scatterTime = 0;
    clearGuardFlags(guards);
    visuals?.updateVisuals({
      active: false, phase, cx: 0, cz: 0, groundY: groundLevel, radius: ringRadius,
      orbitPhase, ringTime, ringGuards, reducedMotion: false, dt: 0.1, showVisuals: false,
    });
  }

  // Find the most relevant active golden ball Venus is trying to reach.
  function findPriorityBall(venusPos, balls) {
    if (!balls?.length) return null;
    let announced = null;
    let nearest = null;
    let nearestDist = Infinity;
    for (const b of balls) {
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

  // Project a desired ring point onto static-walkable ground along the ray from ringCenter
  // so Cupids hug walls/stalls instead of clipping into buildings, while still hopping over vehicles.
  function canWalkStatic(point, fallback) {
    if (street?.canWalkIgnoringVehicles) return street.canWalkIgnoringVehicles(point);
    return street?.canWalk ? street.canWalk(point, fallback) : true;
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
    cooldown = method === 'timeout' ? 10 : 8.5 + random() * 3.5;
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

    // If gameplay isn't active, Venus is Giant ('walker'), viewer is idle, or fewer than 3 Cupids exist,
    // stand down cleanly.
    const canOperate = active && !viewerIdle && Boolean(venusPos) && venusHasWalked &&
      venusVariant !== 'walker' && available.length >= 3;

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

      patrolElapsed += dt;
      const priorityBall = findPriorityBall(venusPos, balls);
      const nearAnnounced = Boolean(priorityBall?.announced && priorityBall.dist <= INTERCEPT_ANNOUNCED_RANGE);
      const nearAnyBall = Boolean(priorityBall && priorityBall.dist <= INTERCEPT_ANY_BALL_RANGE);
      const venusInsideStreet = !street?.local || street.local(venusPos).z >= 2;
      const proactiveReady = Boolean(balls?.length && venusInsideStreet && patrolElapsed >= PROACTIVE_AMBUSH_DELAY);

      if (cooldown <= 0 && (nearAnnounced || nearAnyBall || proactiveReady)) {
        phase = 'converging';
        convergeElapsed = 0;
        patrolElapsed = 0;
        ringVariant = venusVariant;
        ringRadius = radiusForVariant(venusVariant, available.length);
        ringInnerRadius = innerRadiusForVariant(venusVariant, ringRadius);
        orbitPhase = priorityBall
          ? Math.atan2(priorityBall.z - venusPos.z, priorityBall.x - venusPos.x)
          : Math.atan2(available[0].model.position.z - venusPos.z, available[0].model.position.x - venusPos.x);
        ringGuards = assignRingOrder(available, venusPos.x, venusPos.z, orbitPhase);
        for (const g of ringGuards) {
          g.encirclementManaged = true;
          g.encircling = false;
          g.encircleHop = 0;
        }
      }
    } else if (phase === 'converging') {
      convergeElapsed += dt;
      // Refresh membership in case a Cupid retired or went hidden.
      ringGuards = ringGuards.filter(g => available.includes(g));
      if (venusRiding || ringGuards.length < 3 || convergeElapsed >= CONVERGE_TIMEOUT) {
        clearGuardFlags(guards);
        phase = 'patrol';
        cooldown = 4.5;
        visuals?.updateVisuals({
          active: false, phase, cx: ringCenter.x, cz: ringCenter.z, groundY: ringGroundY,
          radius: ringRadius, orbitPhase, ringTime, ringGuards, reducedMotion, dt, showVisuals,
        });
        return phase;
      }

      ringVariant = venusVariant;
      ringRadius = radiusForVariant(venusVariant, ringGuards.length);
      ringInnerRadius = innerRadiusForVariant(venusVariant, ringRadius);

      // Anchor slot 0 toward the target golden ball so Cupids naturally intercept between Venus and the ball!
      const priorityBall = findPriorityBall(venusPos, balls);
      if (priorityBall && priorityBall.dist > 1) {
        const towardBall = Math.atan2(priorityBall.z - venusPos.z, priorityBall.x - venusPos.x);
        orbitPhase += normalizeAngle(towardBall - orbitPhase) * (1 - Math.exp(-3 * dt));
      }

      let closeEnough = 0;
      const n = ringGuards.length;
      for (let i = 0; i < n; i++) {
        const g = ringGuards[i];
        g.encirclementManaged = true;
        g.encircling = false;
        g.encircleHop = 0;
        const slotAngle = orbitPhase + (i * Math.PI * 2) / n;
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
      const needed = Math.max(3, Math.ceil(n * 0.75));
      if (venusOnGround && closeEnough >= needed) {
        phase = 'encircling';
        ringTime = 0;
        orbitDir = -orbitDir;
        ringCenter = { x: venusPos.x, z: venusPos.z };
        ringGroundY = groundLevel + (street?.elevation?.(ringCenter) ?? 0);
        // Re-order cleanly around the locked center to guarantee zero criss-cross.
        ringGuards = assignRingOrder(ringGuards, ringCenter.x, ringCenter.z, orbitPhase);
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
      if (ringGuards.length < 3) {
        triggerScatter(guards, 'broken');
      } else {
        // Dynamically accommodate if player switched between Biped and Quadruped inside the ring.
        if (ringVariant !== venusVariant) {
          ringVariant = venusVariant;
          ringRadius = radiusForVariant(venusVariant, ringGuards.length);
          ringInnerRadius = innerRadiusForVariant(venusVariant, ringRadius);
        }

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
          // Gently sway angular speed like a skipping cadence.
          const cadenceBoost = reducedMotion ? 1 : 1 + 0.14 * Math.sin(ringTime * 5.2);
          orbitPhase += orbitDir * ORBIT_ANGULAR_SPEED * cadenceBoost * dt;
          const n = ringGuards.length;
          for (let i = 0; i < n; i++) {
            const g = ringGuards[i];
            g.encirclementManaged = true;
            g.encircling = true;
            const slotAngle = orbitPhase + (i * Math.PI * 2) / n;
            const slot = walkableSlotPoint(ringCenter.x, ringCenter.z, slotAngle, ringRadius, ringInnerRadius + 0.8, g.model.position);
            // Face along the circle tangent, tilted gently inward toward Venus so they playfully watch her.
            const tangentX = -Math.sin(slotAngle) * orbitDir;
            const tangentZ = Math.cos(slotAngle) * orbitDir;
            const tangentYaw = Math.atan2(tangentX, tangentZ);
            const playfulYaw = tangentYaw - orbitDir * 0.30;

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

  function dispose() {
    visuals?.dispose();
  }

  return {
    update,
    reset,
    getBarrier,
    isTrapped,
    isActive,
    dispose,
    get phase() { return phase; },
    get center() { return ringCenter; },
    get radius() { return ringRadius; },
  };
}
