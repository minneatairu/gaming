export const INTRO_TIMING = {
  openingStart: 0.0,
  openingDuration: 6.2,
  zoomStart: 2.2,
  zoomEnd: 6.2,
  repatriationStart: 6.2,
  repatriationDuration: 5.8,
  venusStart: 12.0,
  venusDuration: 6.2,
  sisterhoodStart: 18.2,
  sisterhoodDuration: 6.2,
  ambitionStart: 24.4,
  ambitionDuration: 5.4,
  bronzeStart: 29.8,
  bronzeDuration: 5.8,
  decisionStart: 35.6,
  decisionSettleDuration: 1.8,
  decisionSettledAt: 37.4,
};

export const INTRO_SHOTS = Object.freeze([
  Object.freeze({ shot: 1, phase: 'opening', title: '2097', start: INTRO_TIMING.openingStart, duration: INTRO_TIMING.openingDuration }),
  Object.freeze({ shot: 2, phase: 'repatriation', title: 'Repatriation', start: INTRO_TIMING.repatriationStart, duration: INTRO_TIMING.repatriationDuration }),
  Object.freeze({ shot: 3, phase: 'venus', title: 'Introduce Venus', start: INTRO_TIMING.venusStart, duration: INTRO_TIMING.venusDuration }),
  Object.freeze({ shot: 4, phase: 'sisterhood', title: 'Introduce the Sisterhood', start: INTRO_TIMING.sisterhoodStart, duration: INTRO_TIMING.sisterhoodDuration }),
  Object.freeze({ shot: 5, phase: 'ambition', title: 'Collective Ambition', start: INTRO_TIMING.ambitionStart, duration: INTRO_TIMING.ambitionDuration }),
  Object.freeze({ shot: 6, phase: 'bronze', title: 'Unconditional Repatriation', start: INTRO_TIMING.bronzeStart, duration: INTRO_TIMING.bronzeDuration }),
  Object.freeze({ shot: 7, phase: 'decision', title: 'FUND/HOLD Decision', start: INTRO_TIMING.decisionStart, duration: Infinity }),
]);

/**
 * Ceremonial circular procession parameters shared seamlessly across Shots 4 and 5.
 * Six Sisterhood members walk clockwise around stationary Venus at the center,
 * maintaining exact 60° spacing and consistent distance along a predetermined circle.
 */
export const SISTERHOOD_PROCESSION_CONFIG = Object.freeze({
  radius: 16.5,
  angularSpeed: 0.32, // rad/s clockwise (~18.3 deg/s, ~5.28 u/s ceremonial pace)
  direction: -1, // decreasing polar angle = clockwise when viewed from above (+Y)
  walkTimeScale: 0.66, // slow, deliberate stride matched to circular path speed (~4.8 u/step)
  startAngleOffset: 0.24, // places one member immediately striding through Shot 4's foreground
});

const CIRCLE_STEP = (Math.PI * 2) / 6;
const PROCESSION_WALK_OFFSETS = Object.freeze([0.08, 0.31, 0.57, 0.79, 1.04, 1.29]);

/**
 * Modular 7-member circular ceremonial procession layout for Shots 4 and 5.
 * Venus remains stationary at the exact center (offsetX = 0, offsetZ = 0) with a subtle
 * idle animation while SB²-2 through SB²-7 orbit clockwise at evenly spaced 60° intervals
 * with staggered walking animation phases to avoid mechanically synchronized footsteps.
 */
export const SISTERHOOD_FORMATION_SLOTS = Object.freeze([
  Object.freeze({
    memberId: 'sb2-venus',
    role: 'Leader',
    isCenter: true,
    offsetX: 0.0,
    offsetZ: 0.0,
    radius: 0.0,
    baseAngle: 0.0,
    yawOffset: 0.0,
    animation: 'idle',
    phaseOffset: 0.0,
    timeScale: 1.0,
  }),
  ...['sb2-2', 'sb2-3', 'sb2-4', 'sb2-5', 'sb2-6', 'sb2-7'].map((memberId, index) => {
    const baseAngle = SISTERHOOD_PROCESSION_CONFIG.startAngleOffset + index * CIRCLE_STEP;
    const radius = SISTERHOOD_PROCESSION_CONFIG.radius;
    return Object.freeze({
      memberId,
      role: 'Member',
      isCenter: false,
      offsetX: Number((radius * Math.sin(baseAngle)).toFixed(4)),
      offsetZ: Number((radius * Math.cos(baseAngle)).toFixed(4)),
      radius,
      baseAngle,
      yawOffset: 0.0,
      animation: 'walk',
      phaseOffset: PROCESSION_WALK_OFFSETS[index],
      timeScale: SISTERHOOD_PROCESSION_CONFIG.walkTimeScale,
    });
  }),
]);

/**
 * Configurable stage placement, procession motion, and camera presets for Shots 4 and 5.
 *
 * Shot 4 positions a tight ground-level camera grazing the outer rim of the circle to
 * frame only the Sisterhood's deliberate footsteps, legs, and heels while concealing
 * their upper bodies, Venus, and the circular formation.
 * Shot 5 hard-cuts to an elevated, oblique wide-angle view revealing all seven characters
 * and the surrounding Igùn Street environment without resetting the continuous procession.
 */
export const DEFAULT_SISTERHOOD_CINEMATIC_CONFIG = Object.freeze({
  fallbackStage: Object.freeze({
    x: 0,
    z: -44,
    facingYaw: 0,
  }),
  procession: SISTERHOOD_PROCESSION_CONFIG,
  shot4: Object.freeze({
    fov: 30,
    camForwardStart: 33.8,
    camForwardEnd: 39.0,
    camRightStart: 16.2,
    camRightEnd: 8.0,
    camHeightFactorStart: 0.185,
    camHeightFactorEnd: 0.42,
    targetRightStart: -6.2,
    targetRightEnd: 0,
    targetForward: 17.8,
    targetForwardEnd: 0,
    targetHeightFactorStart: 0.28,
    targetHeightFactorEnd: 0.69,
  }),
  shot5: Object.freeze({
    fov: 42,
    fovEnd: 38,
    orbitAngleStart: -0.62,
    orbitAngleEnd: 0.24,
    orbitRadiusStart: 37.0,
    orbitRadiusEnd: 23.0,
    camHeightFactorStart: 0.47,
    camHeightFactorEnd: 0.43,
    targetForwardLead: 0,
    targetHeightFactorStart: 0.67,
    targetHeightFactorEnd: 0.76,
  }),
});

const BRIEFING_TOTAL_SECONDS = 5.2;
const BRIEFING_ORBIT_CLOSE_RADIUS = 28;
const BRIEFING_SETTLE_HANDOFF_SECONDS = 0.25;

function clamp01(value) {
  return Math.max(0, Math.min(1, value));
}

function smoothstep(edge0, edge1, x) {
  if (edge1 <= edge0) return x >= edge1 ? 1 : 0;
  const t = clamp01((x - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
}

function easeInOutCubic(t) {
  const c = clamp01(t);
  return c < 0.5 ? 4 * c * c * c : 1 - Math.pow(-2 * c + 2, 3) / 2;
}

function easeOutCubic(t) {
  const c = clamp01(t);
  return 1 - Math.pow(1 - c, 3);
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

export function computeIntroSnapshot(time, { replay = false } = {}) {
  const safeTime = Math.max(0, Number.isFinite(time) ? time : 0);
  const {
    openingDuration,
    zoomStart,
    zoomEnd,
    repatriationStart,
    repatriationDuration,
    venusStart,
    venusDuration,
    sisterhoodStart,
    sisterhoodDuration,
    ambitionStart,
    ambitionDuration,
    bronzeStart,
    bronzeDuration,
    decisionStart,
    decisionSettleDuration,
    decisionSettledAt,
  } = INTRO_TIMING;

  // Shot 1 — 2097
  if (safeTime < repatriationStart) {
    const zoomRaw = clamp01((safeTime - zoomStart) / (zoomEnd - zoomStart));
    const zoomProgress = easeInOutCubic(zoomRaw);
    return {
      shot: 1,
      phase: 'opening',
      subshot: zoomRaw > 0 ? 'zoom' : 'year',
      time: safeTime,
      actProgress: clamp01(safeTime / openingDuration),
      zoomProgress,
      statementOpacity: 0,
      decisionReady: false,
      replayComplete: false,
      ambience: lerp(0.08, 0.95, smoothstep(zoomStart - 0.25, zoomEnd, safeTime)),
      heelEmphasis: 1,
    };
  }

  // Shot 2 — Repatriation (establishing Igùn Street)
  if (safeTime < venusStart) {
    const local = safeTime - repatriationStart;
    const actProgress = clamp01(local / repatriationDuration);
    const statementOpacity = local < 0.55
      ? smoothstep(0.15, 0.55, local)
      : 1 - smoothstep(repatriationDuration - 0.6, repatriationDuration - 0.12, local);
    return {
      shot: 2,
      phase: 'repatriation',
      subshot: 'establishing',
      time: safeTime,
      actProgress,
      zoomProgress: 1,
      statementOpacity,
      decisionReady: false,
      replayComplete: false,
      ambience: lerp(0.95, 0.86, actProgress),
      heelEmphasis: 1,
    };
  }

  // Shot 3 — Introduce Venus (slightly low-angle 3/4 bubblegum close-up with slow push-in)
  if (safeTime < sisterhoodStart) {
    const local = safeTime - venusStart;
    const actProgress = clamp01(local / venusDuration);
    return {
      shot: 3,
      phase: 'venus',
      subshot: 'portrait',
      time: safeTime,
      actProgress,
      zoomProgress: 1,
      statementOpacity: 0,
      decisionReady: false,
      replayComplete: false,
      ambience: lerp(0.72, 0.48, smoothstep(0, 1.4, local)),
      heelEmphasis: 1,
    };
  }

  // Shot 4 — Introduce the Sisterhood (SB² group composition / temporary Venus stage)
  if (safeTime < ambitionStart) {
    const local = safeTime - sisterhoodStart;
    const actProgress = clamp01(local / sisterhoodDuration);
    return {
      shot: 4,
      phase: 'sisterhood',
      subshot: 'formation',
      time: safeTime,
      actProgress,
      zoomProgress: 1,
      statementOpacity: 0,
      decisionReady: false,
      replayComplete: false,
      ambience: 0.66,
      heelEmphasis: 1,
    };
  }

  // Shot 5 — Collective Ambition (tighter angle on Sisterhood / Venus)
  if (safeTime < bronzeStart) {
    const local = safeTime - ambitionStart;
    const actProgress = clamp01(local / ambitionDuration);
    return {
      shot: 5,
      phase: 'ambition',
      subshot: 'closeup',
      time: safeTime,
      actProgress,
      zoomProgress: 1,
      statementOpacity: 0,
      decisionReady: false,
      replayComplete: false,
      ambience: 0.68,
      heelEmphasis: 1,
    };
  }

  // Shot 6 — Unconditional Repatriation (Benin Bronze close-up orbit)
  if (safeTime < decisionStart) {
    const local = safeTime - bronzeStart;
    const actProgress = clamp01(local / bronzeDuration);
    return {
      shot: 6,
      phase: 'bronze',
      subshot: 'orbit',
      time: safeTime,
      actProgress,
      zoomProgress: 1,
      statementOpacity: 0,
      decisionReady: false,
      replayComplete: false,
      ambience: 0.76,
      heelEmphasis: 1,
    };
  }

  // Shot 7 — FUND / HOLD Decision
  const local = safeTime - decisionStart;
  const settleProgress = easeOutCubic(clamp01(local / decisionSettleDuration));
  return {
    shot: 7,
    phase: 'decision',
    subshot: settleProgress >= 1 ? 'hold' : 'settle',
    time: safeTime,
    actProgress: settleProgress,
    zoomProgress: 1,
    statementOpacity: 0,
    decisionReady: !replay && safeTime >= decisionStart + 0.55,
    replayComplete: replay && safeTime >= decisionStart + 0.25,
    ambience: 0.72,
    heelEmphasis: 1,
    settled: safeTime >= decisionSettledAt,
  };
}

export function resolveSisterhoodStage({
  street,
  ground = -6,
  cathedralAnchor = null,
  sisterhoodConfig = null,
  scaleRatio = 1,
} = {}) {
  const customAnchor = typeof cathedralAnchor === 'function' ? cathedralAnchor() : cathedralAnchor;
  if (customAnchor && Number.isFinite(customAnchor.x) && Number.isFinite(customAnchor.z)) {
    const y = Number.isFinite(customAnchor.y)
      ? customAnchor.y
      : ground + (street?.elevation?.(customAnchor) ?? 0);
    return {
      anchor: { x: customAnchor.x, y, z: customAnchor.z },
      facingYaw: Number.isFinite(customAnchor.facingYaw) ? customAnchor.facingYaw : 0,
      hasCathedral: true,
    };
  }

  // Modular configurable fallback stage along open Igùn Street until the Unconditional Cathedral is constructed.
  const fallback = sisterhoodConfig?.fallbackStage ?? DEFAULT_SISTERHOOD_CINEMATIC_CONFIG.fallbackStage;
  const x = (Number.isFinite(fallback.x) ? fallback.x : 0) * scaleRatio;
  const z = (Number.isFinite(fallback.z) ? fallback.z : -44) * scaleRatio;
  const lift = street?.elevation?.({ x, z }) ?? 0;
  return {
    anchor: { x, y: ground + lift, z },
    facingYaw: Number.isFinite(fallback.facingYaw) ? fallback.facingYaw : 0,
    hasCathedral: false,
  };
}

/**
 * Evaluates a Sisterhood member's world position and tangential facing yaw along the
 * predetermined clockwise circular procession around Venus at `processionTime` seconds.
 */
export function computeProcessionSlotTransform({
  stage,
  slot,
  processionTime = 0,
  ground = -6,
  street = null,
  processionConfig = SISTERHOOD_PROCESSION_CONFIG,
}) {
  if (slot.isCenter || slot.memberId === 'sb2-venus') {
    const wx = stage.anchor.x;
    const wz = stage.anchor.z;
    const wy = ground + (street?.elevation?.({ x: wx, z: wz }) ?? 0);
    return { wx, wy, wz, yaw: stage.facingYaw + (slot.yawOffset || 0), angle: stage.facingYaw };
  }

  const radius = Number.isFinite(processionConfig?.radius) && processionConfig.radius > 0
    ? processionConfig.radius
    : (slot.radius ?? SISTERHOOD_PROCESSION_CONFIG.radius);
  const angularSpeed = Number.isFinite(processionConfig?.angularSpeed)
    ? processionConfig.angularSpeed
    : SISTERHOOD_PROCESSION_CONFIG.angularSpeed;
  const direction = processionConfig?.direction === 1 ? 1 : -1; // -1 = clockwise viewed from +Y
  const safeTime = Math.max(0, Number.isFinite(processionTime) ? processionTime : 0);

  const angle = stage.facingYaw + (slot.baseAngle || 0) + direction * angularSpeed * safeTime;
  const wx = stage.anchor.x + radius * Math.sin(angle);
  const wz = stage.anchor.z + radius * Math.cos(angle);
  const wy = ground + (street?.elevation?.({ x: wx, z: wz }) ?? 0);
  // Character local +Z forward = (sin(yaw), 0, cos(yaw)).
  // For clockwise motion (dAngle/dt < 0), velocity tangent is (-cos(angle), 0, sin(angle)) => yaw = angle - PI/2.
  const yaw = angle + direction * (Math.PI / 2);
  return { wx, wy, wz, yaw, angle };
}

const ALIAS_GLANCE_CYCLES = Object.freeze([
  // Beat 1: side profile for 2.6s -> subtle turn toward viewer (0.75s) -> brief eye contact (1.35s) -> look away (0.85s) -> rest (1.65s)
  Object.freeze({ lead: 2.6, turnIn: 0.75, hold: 1.35, turnOut: 0.85, tail: 1.65, yaw: 0.62, pitch: -0.025, roll: -0.035 }),
  // Beat 2: relaxed pause (3.4s) -> slightly softer briefer glance (1.15s) -> look away
  Object.freeze({ lead: 3.4, turnIn: 0.78, hold: 1.15, turnOut: 0.88, tail: 1.39, yaw: 0.56, pitch: -0.018, roll: -0.028 }),
  // Beat 3: relaxed pause (3.0s) -> slightly warmer glance (1.55s) -> look away
  Object.freeze({ lead: 3.0, turnIn: 0.8, hold: 1.55, turnOut: 0.9, tail: 1.55, yaw: 0.64, pitch: -0.028, roll: -0.038 }),
]);

const ALIAS_GLANCE_TOTAL_SECONDS = ALIAS_GLANCE_CYCLES.reduce(
  (sum, c) => sum + c.lead + c.turnIn + c.hold + c.turnOut + c.tail,
  0,
);

function smootherstep01(t) {
  const x = clamp01(t);
  return x * x * x * (x * (x * 6 - 15) + 10);
}

/**
 * Computes Venus's subtle, occasional head-turn toward the viewer during alias creation.
 * Starts at 0 (calm side profile looking away), occasionally turns gently toward the viewer
 * for brief eye contact without turning frontal, then smoothly looks away again.
 */
export function computeAliasGlance(timeSeconds, { reducedMotion = false, out = null } = {}) {
  const target = out ?? { yaw: 0, pitch: 0, roll: 0, weight: 0 };
  const t = Number.isFinite(timeSeconds) && timeSeconds > 0
    ? timeSeconds % ALIAS_GLANCE_TOTAL_SECONDS
    : 0;

  let cursor = 0;
  let cycle = ALIAS_GLANCE_CYCLES[0];
  let local = t;
  for (let i = 0; i < ALIAS_GLANCE_CYCLES.length; i++) {
    const c = ALIAS_GLANCE_CYCLES[i];
    const dur = c.lead + c.turnIn + c.hold + c.turnOut + c.tail;
    if (t < cursor + dur || i === ALIAS_GLANCE_CYCLES.length - 1) {
      cycle = c;
      local = t - cursor;
      break;
    }
    cursor += dur;
  }

  const turnInEnd = cycle.lead + cycle.turnIn;
  const holdEnd = turnInEnd + cycle.hold;
  const turnOutEnd = holdEnd + cycle.turnOut;

  let weight = 0;
  let microSettle = 0;
  if (local >= cycle.lead && local < turnInEnd) {
    weight = smootherstep01((local - cycle.lead) / cycle.turnIn);
  } else if (local >= turnInEnd && local < holdEnd) {
    weight = 1;
    if (!reducedMotion) {
      const holdP = (local - turnInEnd) / cycle.hold;
      microSettle = Math.sin(holdP * Math.PI) * 0.014;
    }
  } else if (local >= holdEnd && local < turnOutEnd) {
    weight = 1 - smootherstep01((local - holdEnd) / cycle.turnOut);
  }

  const scale = reducedMotion ? 0.58 : 1;
  target.weight = weight;
  target.yaw = (cycle.yaw * scale + microSettle) * weight;
  target.pitch = cycle.pitch * scale * weight;
  target.roll = cycle.roll * scale * weight;
  return target;
}

export function createIntroCinematic({
  THREE,
  world,
  camera,
  controls,
  street,
  player,
  ground = -6,
  reduced = () => false,
  viewport = null,
  cathedralAnchor = null,
  sisterhoodConfig = null,
  sisterhoodActors = null,
  sisterhoodEnsemble = null,
  onSisterhoodStaged = null,
  onState = () => {},
  onEnter = () => {},
  onExit = () => {},
} = {}) {
  const vec = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

  const mergedSisterhoodConfig = {
    fallbackStage: {
      ...DEFAULT_SISTERHOOD_CINEMATIC_CONFIG.fallbackStage,
      ...(sisterhoodConfig?.fallbackStage || {}),
    },
    procession: {
      ...DEFAULT_SISTERHOOD_CINEMATIC_CONFIG.procession,
      ...(sisterhoodConfig?.procession || {}),
    },
    shot4: {
      ...DEFAULT_SISTERHOOD_CINEMATIC_CONFIG.shot4,
      ...(sisterhoodConfig?.shot4 || {}),
    },
    shot5: {
      ...DEFAULT_SISTERHOOD_CINEMATIC_CONFIG.shot5,
      ...(sisterhoodConfig?.shot5 || {}),
    },
  };

  let active = false;
  let replayMode = false;
  let mode = 'intro'; // 'intro' | 'username' | 'briefing' | 'handoff'
  let time = 0;
  let usernameTime = 0;
  let briefingTime = 0;
  let handoffTime = 0;
  let handoffDuration = 1.25;
  let handoffDone = false;
  let handoffCallback = null;
  let lastSnapshot = computeIntroSnapshot(0);
  let lastSubshot = '';
  let lastPhase = '';
  let ensemblePrewarmed = false;
  let ensembleStaged = false;
  let ensembleStagingToken = 0;
  let sisterhoodStagedNotified = false;
  let latestProcessionTime = 0;

  const venusPos = vec();
  const prevVenusPos = vec();
  const briefingVenusPos = vec();
  let briefingGate = { x: 0, z: -11 };
  const desiredCam = vec();
  const desiredTarget = vec();
  const smoothCam = vec();
  const smoothTarget = vec();
  const safeCamScratch = vec();
  const slotPosScratch = vec();
  const vistaCamScratch = vec();
  const vistaTargetScratch = vec();
  const handoffCamScratch = vec();
  const handoffTargetScratch = vec();
  const nominalScratch = vec();
  const headingScratch = vec();
  const handoffStartCam = vec();
  const handoffStartTarget = vec();
  let handoffStartFov = 50;
  let handoffStartBriefingTime = 0;
  const facePos = vec();
  const venusPortraitAnchor = vec();
  const portraitBounds = typeof THREE?.Box3 === 'function' ? new THREE.Box3() : null;
  let venusPortraitAnchorValid = false;
  let venusPortraitHeight = 11;
  let venusPortraitTopY = ground + 11;
  const aliasHeadLook = { yaw: 0, pitch: 0, roll: 0, weight: 0 };
  let cameraSeeded = false;

  // Temporary showcase Benin Bronze golden ball matching fund-pickups.js appearance.
  let bronzeMesh = null;
  let bronzeGeometry = null;
  let bronzeMaterial = null;
  let bronzeAnchor = vec(14, ground + 2.1, -118);
  let bronzeStreetSide = 1;

  // Saved state for Replay Intro restoration.
  let savedGameplay = null;

  function worldScaleRatio() {
    return (Number.isFinite(street?.scale) && street.scale > 0 ? street.scale : 6.5) / 6.5;
  }

  function pickBronzeAnchor() {
    const positions = Array.isArray(street?.pickupPositions) ? street.pickupPositions : [];
    const s = worldScaleRatio();
    const chosen = positions.find(([x, z]) => Number.isFinite(x) && Number.isFinite(z) && z <= -45 * s && z >= -240 * s)
      ?? positions[0]
      ?? [14 * s, -118 * s];
    const bx = chosen[0];
    const bz = chosen[1];
    const lift = street?.elevation?.({ x: bx, z: bz }) ?? 0;
    bronzeAnchor.set(bx, ground + 2.05 + lift, bz);
    bronzeStreetSide = bx >= 0 ? 1 : -1;
  }

  function ensureBronzeProp() {
    if (bronzeMesh || !world || typeof THREE.SphereGeometry !== 'function') return;
    pickBronzeAnchor();
    bronzeGeometry = new THREE.SphereGeometry(1.5, 32, 24);
    bronzeMaterial = new THREE.MeshStandardMaterial({
      color: 0xffd352,
      emissive: 0xff9500,
      emissiveIntensity: 0.62,
      roughness: 0.24,
      metalness: 0.32,
    });
    bronzeMesh = new THREE.Mesh(bronzeGeometry, bronzeMaterial);
    bronzeMesh.position.copy(bronzeAnchor);
    bronzeMesh.visible = false;
    world.add(bronzeMesh);
  }

  function disposeBronzeProp() {
    if (bronzeMesh) {
      world?.remove?.(bronzeMesh);
      bronzeMesh = null;
    }
    bronzeGeometry?.dispose?.();
    bronzeGeometry = null;
    bronzeMaterial?.dispose?.();
    bronzeMaterial = null;
  }

  function setCameraFov(nextFov) {
    if (!camera || !Number.isFinite(nextFov)) return;
    if (Math.abs((camera.fov ?? 50) - nextFov) > 0.01) {
      camera.fov = nextFov;
      camera.updateProjectionMatrix?.();
    }
  }

  function applyCamera(camPos, targetPos, delta, hardCut = false, preserveFov = null) {
    safeCamScratch.copy(camPos);
    // Clamp camera height cleanly above street pavement.
    const floorClearance = ground + 1.15;
    if (safeCamScratch.y < floorClearance) safeCamScratch.y = floorClearance;

    // Prevent walls or stalls from clipping between target and camera.
    const clearance = street?.cinematicCamera?.(targetPos, safeCamScratch);
    if (typeof clearance === 'number' && clearance < 0.99) {
      const clamped = Math.max(0.42, clearance);
      safeCamScratch.lerpVectors
        ? safeCamScratch.lerpVectors(targetPos, safeCamScratch, clamped)
        : safeCamScratch.copy(targetPos).lerp(safeCamScratch, clamped);
      if (safeCamScratch.y < floorClearance) safeCamScratch.y = floorClearance;
      if (preserveFov !== null) {
        // Keep the intended vertical coverage when obstacles shorten the camera boom.
        setCameraFov(2 * Math.atan(Math.tan(preserveFov * Math.PI / 360) / clamped) * 180 / Math.PI);
      }
    }

    if (hardCut || !cameraSeeded || reduced() || delta <= 0) {
      smoothCam.copy(safeCamScratch);
      smoothTarget.copy(targetPos);
      cameraSeeded = true;
    } else {
      const rate = 1 - Math.exp(-8.5 * Math.min(delta, 0.1));
      smoothCam.lerp(safeCamScratch, rate);
      smoothTarget.lerp(targetPos, rate);
    }

    camera.position.copy(smoothCam);
    controls?.target?.copy(smoothTarget);
    camera.lookAt(smoothTarget);
    camera.updateMatrixWorld?.();
  }

  function venusStartZ() {
    return -32 * worldScaleRatio();
  }

  function venusWalkSpeed() {
    // Smooth editorial runway pace along Igùn Street.
    const base = Number.isFinite(player?.walkSpeed) && player.walkSpeed > 0 ? player.walkSpeed : 8.6;
    return Math.min(Math.max(base * 0.62, 5.2), 7.4);
  }

  function currentStage() {
    return resolveSisterhoodStage({
      street,
      ground,
      cathedralAnchor,
      sisterhoodConfig: mergedSisterhoodConfig,
      scaleRatio: worldScaleRatio(),
    });
  }

  function resolveEnsemble() {
    return typeof sisterhoodEnsemble === 'function' ? sisterhoodEnsemble() : sisterhoodEnsemble;
  }

  function prewarmSisterhoodEnsemble() {
    if (ensemblePrewarmed) return;
    const ensemble = resolveEnsemble();
    if (!ensemble?.ensureMembers) return;
    ensemblePrewarmed = true;
    // Lazily clone & bind the 6 additional SB² members offscreen during Shots 1–3 so
    // they activate instantaneously on Shot 4 without any frame hitch or extra GLB loads.
    Promise.resolve(ensemble.ensureMembers(undefined, 'B')).catch(() => {
      ensemblePrewarmed = false;
    });
  }

  function computeSlotWorldTransform(stage, slot, processionTime = latestProcessionTime) {
    return computeProcessionSlotTransform({
      stage,
      slot,
      processionTime,
      ground,
      street,
      processionConfig: mergedSisterhoodConfig.procession,
    });
  }

  function updateEnsembleCircularTransforms(stage, processionTime) {
    const ensemble = resolveEnsemble();
    if (!ensemble) return;
    for (const slot of SISTERHOOD_FORMATION_SLOTS) {
      if (slot.memberId === 'sb2-venus') continue;
      const member = ensemble.getMember?.(slot.memberId);
      if (!member) continue;
      const { wx, wy, wz, yaw } = computeSlotWorldTransform(stage, slot, processionTime);
      member.setPosition(wx, wy, wz);
      member.setRotationY(yaw);
    }
  }

  function stageEnsembleInFormation(stage, processionTime = 0) {
    const ensemble = resolveEnsemble();
    if (!ensemble) return;
    if (ensembleStaged) return;

    const token = ++ensembleStagingToken;
    ensembleStaged = true;

    const placeMembers = () => {
      if (!active || !ensembleStaged || token !== ensembleStagingToken) return;
      const liveTime = latestProcessionTime;
      const walkTimeScale = mergedSisterhoodConfig.procession.walkTimeScale;
      for (const slot of SISTERHOOD_FORMATION_SLOTS) {
        if (slot.memberId === 'sb2-venus') continue;
        const member = ensemble.getMember?.(slot.memberId);
        if (!member) continue;
        const { wx, wy, wz, yaw } = computeSlotWorldTransform(stage, slot, liveTime);
        member.setPosition(wx, wy, wz);
        member.setRotationY(yaw);
        member.setActive(true);
        member.setAnimation(slot.animation || 'walk', {
          timeScale: Number.isFinite(walkTimeScale) ? walkTimeScale : (slot.timeScale ?? 0.56),
          phaseOffset: slot.phaseOffset ?? 0,
        });
        member.update(0);
      }
      if (!sisterhoodStagedNotified) {
        sisterhoodStagedNotified = true;
        onSisterhoodStaged?.();
      }
    };

    // Check if all 6 members already have form 'B' loaded synchronously so there is zero async frame gap.
    const allLoaded = SISTERHOOD_FORMATION_SLOTS.every(slot => {
      if (slot.memberId === 'sb2-venus') return true;
      const member = ensemble.getMember?.(slot.memberId);
      return Boolean(member && member.loadedForms?.includes?.('B'));
    });

    if (allLoaded) {
      placeMembers();
    } else if (ensemble.ensureMembers) {
      Promise.resolve(ensemble.ensureMembers(undefined, 'B'))
        .then(placeMembers)
        .catch(() => {
          if (token === ensembleStagingToken) ensembleStaged = false;
        });
    } else {
      placeMembers();
    }
  }

  function poseVenusSoloAtStage(stage, delta, visible) {
    venusPos.set(stage.anchor.x, stage.anchor.y, stage.anchor.z);
    prevVenusPos.copy(venusPos);
    if (player?.visibleModel) {
      player.poseForCinematic(venusPos, stage.facingYaw, delta, visible, false);
    }
  }

  function poseSisterhoodFormation(stage, processionTime, delta, visible) {
    latestProcessionTime = Math.max(0, Number.isFinite(processionTime) ? processionTime : 0);

    // Venus remains stationary at the exact center of the circle with an open-arm pose layered over idle.
    const venusSlot = SISTERHOOD_FORMATION_SLOTS[0];
    const venusTransform = computeSlotWorldTransform(stage, venusSlot, latestProcessionTime);
    venusPos.set(venusTransform.wx, venusTransform.wy, venusTransform.wz);
    prevVenusPos.copy(venusPos);
    if (player?.visibleModel) {
      player.poseForCinematic(venusPos, venusTransform.yaw, delta, visible, false, { processionTime: latestProcessionTime });
    }

    // Activate once on Shot 4 entry and advance continuously across Shots 4 and 5 without resetting.
    const ensemble = resolveEnsemble();
    if (ensemble) {
      if (visible) {
        const wasStaged = ensembleStaged;
        stageEnsembleInFormation(stage, latestProcessionTime);
        if (wasStaged) {
          updateEnsembleCircularTransforms(stage, latestProcessionTime);
        }
        if (delta > 0) ensemble.update?.(delta);
      } else {
        hideAdditionalSisterhoodActors();
      }
    }

    // Modular compatibility hook for custom actor maps (used in unit tests or future overrides).
    const actors = typeof sisterhoodActors === 'function' ? sisterhoodActors() : sisterhoodActors;
    if (!actors) return;
    for (const slot of SISTERHOOD_FORMATION_SLOTS) {
      if (slot.memberId === 'sb2-venus') continue;
      const actor = typeof actors.get === 'function' ? actors.get(slot.memberId) : actors[slot.memberId];
      if (!actor || typeof actor.poseForCinematic !== 'function') continue;
      const { wx, wy, wz, yaw } = computeSlotWorldTransform(stage, slot, latestProcessionTime);
      slotPosScratch.set(wx, wy, wz);
      actor.poseForCinematic(slotPosScratch, yaw, delta, visible, true);
    }
  }

  function hideAdditionalSisterhoodActors() {
    player?.clearProcessionPose?.();
    ensembleStagingToken += 1;
    if (ensembleStaged) {
      ensembleStaged = false;
    }
    const ensemble = resolveEnsemble();
    if (ensemble && typeof ensemble.deactivateAll === 'function') {
      ensemble.deactivateAll();
    }

    const actors = typeof sisterhoodActors === 'function' ? sisterhoodActors() : sisterhoodActors;
    if (!actors) return;
    for (const slot of SISTERHOOD_FORMATION_SLOTS) {
      if (slot.memberId === 'sb2-venus') continue;
      const actor = typeof actors.get === 'function' ? actors.get(slot.memberId) : actors[slot.memberId];
      if (actor && typeof actor.poseForCinematic === 'function') {
        actor.poseForCinematic(slotPosScratch.set(0, ground, 0), 0, 0, false, false);
      }
    }
  }

  // Shot 1 — 2097: Zero-portal vista smoothly zooming into live Igùn Street
  function evaluateOpening(snapshot, delta) {
    if (bronzeMesh) bronzeMesh.visible = false;
    hideAdditionalSisterhoodActors();

    // Keep Venus positioned out of the establishing foreground during the 2097 portal zoom.
    const startZ = venusStartZ();
    venusPos.set(0, ground + (street?.elevation?.({ x: 0, z: startZ }) ?? 0), startZ);
    prevVenusPos.copy(venusPos);
    if (player?.visibleModel) {
      player.poseForCinematic(venusPos, Math.PI, delta, false, false);
    }

    const zt = snapshot.zoomProgress;
    const s = worldScaleRatio();
    vistaCamScratch.set(
      lerp(-2.2, 0.0, smoothstep(0, 0.6, snapshot.actProgress)) * s,
      ground + 11.8 * s,
      lerp(12, 2, smoothstep(0, 0.6, snapshot.actProgress)) * s,
    );
    vistaTargetScratch.set(0, ground + 6.8 * s, -155 * s);

    // Exact handoff camera matching Shot 2's Igùn Street establishing glide start.
    handoffCamScratch.set(0.0, ground + 10.6 * s, -10 * s);
    handoffTargetScratch.set(0.0, ground + 5.8 * s, -165 * s);

    desiredCam.copy(vistaCamScratch).lerp(handoffCamScratch, zt);
    desiredTarget.copy(vistaTargetScratch).lerp(handoffTargetScratch, zt);

    setCameraFov(lerp(48, 46, zt));
    applyCamera(desiredCam, desiredTarget, delta, !cameraSeeded);
  }

  // Shot 2 — Repatriation: Cinematic establishing glide down Igùn Street
  function evaluateRepatriation(snapshot, delta) {
    if (bronzeMesh) bronzeMesh.visible = false;
    hideAdditionalSisterhoodActors();

    // Pre-stage Venus at her Shot 3 start mark, hidden until Shot 3 cuts in.
    const startZ = venusStartZ();
    venusPos.set(0, ground + (street?.elevation?.({ x: 0, z: startZ }) ?? 0), startZ);
    prevVenusPos.copy(venusPos);
    if (player?.visibleModel) {
      player.poseForCinematic(venusPos, Math.PI, delta, false, false);
    }

    const s = worldScaleRatio();
    const st = easeInOutCubic(snapshot.actProgress);
    desiredCam.set(
      lerp(0.0, 2.6 * s, st),
      ground + lerp(10.6 * s, 7.6 * s, st),
      lerp(-10 * s, -62 * s, st),
    );
    desiredTarget.set(
      lerp(0.0, -1.8 * s, st),
      ground + lerp(5.8 * s, 4.4 * s, st),
      lerp(-165 * s, -205 * s, st),
    );

    setCameraFov(lerp(46, 44, st));
    applyCamera(desiredCam, desiredTarget, delta, false);
  }

  function measureVenusPortraitBounds(cut) {
    const h = Number.isFinite(player?.height) && player.height > 0 ? player.height : 11;
    if (cut || !venusPortraitAnchorValid) {
      if (player?.visibleModel && typeof player?.facePosition === 'function') {
        player.facePosition(facePos);
        venusPortraitAnchor.copy(facePos);
        venusPortraitAnchorValid = true;
      } else {
        venusPortraitAnchor.set(venusPos.x, venusPos.y + h * 0.84, venusPos.z);
        venusPortraitAnchorValid = Boolean(player?.visibleModel);
      }

      // Measure Venus's actual rendered world-space bounds (feet to crown) so framing stays
      // locked onto her full face even when the live skinned GLB scale exceeds nominal player.height.
      let measuredHeight = null;
      let measuredTopY = null;
      if (player?.visibleModel && portraitBounds && typeof player.visibleModel.traverse === 'function') {
        player.visibleModel.updateMatrixWorld?.(true);
        portraitBounds.makeEmpty?.();
        player.visibleModel.traverse(node => {
          if (!node || !node.visible) return;
          if (node.isSkinnedMesh || (node.isMesh && !node.isSprite)) {
            portraitBounds.expandByObject?.(node, true);
          }
        });
        if (!portraitBounds.isEmpty?.()) {
          const boxHeight = portraitBounds.max.y - portraitBounds.min.y;
          if (Number.isFinite(boxHeight) && boxHeight > 1) {
            measuredHeight = boxHeight;
            measuredTopY = portraitBounds.max.y;
          }
        }
      }
      if (!Number.isFinite(measuredHeight) || !Number.isFinite(measuredTopY)) {
        const anchorLift = venusPortraitAnchor.y - venusPos.y;
        // On biped-optimized.glb, head.x sits at ~0.74 of rendered height (+ h*0.055 in facePosition).
        measuredHeight = anchorLift > h * 0.95
          ? Math.max(h, (anchorLift - h * 0.055) / 0.74)
          : h;
        measuredTopY = venusPos.y + measuredHeight;
      }
      venusPortraitHeight = measuredHeight;
      venusPortraitTopY = measuredTopY;
    }
    return venusPortraitHeight;
  }

  // Shot 3 — Introduce Venus: Slightly low-angle three-quarter bubblegum close-up with slow cinematic push-in
  function evaluateVenus(snapshot, delta, cut) {
    if (bronzeMesh) bronzeMesh.visible = false;
    hideAdditionalSisterhoodActors();
    camera?.clearViewOffset?.();

    const stage = currentStage();
    venusPos.set(stage.anchor.x, stage.anchor.y, stage.anchor.z);
    prevVenusPos.copy(venusPos);

    if (player?.visibleModel) {
      player.poseForCinematic(venusPos, stage.facingYaw, delta, true, false, {
        resetIdle: Boolean(cut),
        gumAudio: true,
      });
    }

    const portraitH = measureVenusPortraitBounds(cut);
    // Gentle continuous dolly push-in (mostly linear with soft ends so movement starts immediately and feels theatrical).
    const st = lerp(snapshot.actProgress, easeInOutCubic(snapshot.actProgress), 0.35);
    // Front three-quarter close-up angle aligned with Venus's head turn in IDLE BUBBLE GUM so full face, earrings, and bubble stay clear.
    const portraitYaw = stage.facingYaw + lerp(0.42, 0.34, st);
    // Intimate cinematic close-up focused tightly on Venus's face (forehead, eyes, earrings, bubblegum, and chin).
    const distance = lerp(portraitH * 0.44, portraitH * 0.34, st);

    // Center vertically between Venus's eyes and mouth/bubblegum so her full face fills the letterboxed close-up cleanly.
    const targetY = venusPortraitTopY - lerp(portraitH * 0.182, portraitH * 0.192, st);
    // Subtle slightly-low camera angle for a relaxed, confident, unbothered presence without clipping her forehead or chin.
    const camY = targetY - lerp(portraitH * 0.018, portraitH * 0.012, st);

    // Shift look-at gently screen-left so Venus's face sits cleanly right-of-center away from the bottom-left "Meet Venus" title.
    const rightX = Math.cos(portraitYaw);
    const rightZ = -Math.sin(portraitYaw);
    const leftShift = lerp(portraitH * 0.040, portraitH * 0.028, st);

    desiredTarget.set(
      venusPortraitAnchor.x - rightX * leftShift,
      targetY,
      venusPortraitAnchor.z - rightZ * leftShift,
    );
    desiredCam.set(
      venusPortraitAnchor.x + Math.sin(portraitYaw) * distance - rightX * (leftShift * 0.35),
      camY,
      venusPortraitAnchor.z + Math.cos(portraitYaw) * distance - rightZ * (leftShift * 0.35),
    );

    // Keep foreground traffic out of the portrait sightline while retaining Igùn Street behind Venus.
    street?.setCinematicSightline?.(desiredCam, venusPos, 2.2);

    const fov = lerp(34, 31, st);
    setCameraFov(fov);
    // Preserve intended vertical framing even if passing street obstacles momentarily shorten the camera boom.
    applyCamera(desiredCam, desiredTarget, delta, cut, fov);
  }

  // Shot 4 — Introduce the Sisterhood: Ground-level view of deliberate walking legs and feet
  // Conceals upper bodies, Venus, and the circular formation through tight street-level framing.
  function evaluateSisterhood(snapshot, delta, cut) {
    if (bronzeMesh) bronzeMesh.visible = false;
    const stage = currentStage();
    const processionTime = Math.max(0, snapshot.time - INTRO_TIMING.sisterhoodStart);
    poseSisterhoodFormation(stage, processionTime, delta, true);

    const h = Number.isFinite(player?.height) && player.height > 0 ? player.height : 11;
    const st = easeInOutCubic(snapshot.actProgress);
    const cosY = Math.cos(stage.facingYaw);
    const sinY = Math.sin(stage.facingYaw);
    const cfg = mergedSisterhoodConfig.shot4;

    const camForward = lerp(cfg.camForwardStart, cfg.camForwardEnd, st);
    const camRight = lerp(cfg.camRightStart, cfg.camRightEnd, st);
    const camHeight = lerp(h * cfg.camHeightFactorStart, h * cfg.camHeightFactorEnd, st);
    const targetRight = Number.isFinite(cfg.targetRightStart)
      ? lerp(cfg.targetRightStart, cfg.targetRightEnd ?? cfg.targetRightStart, st)
      : (cfg.targetRight ?? 0);

    desiredCam.set(
      stage.anchor.x + camRight * cosY + camForward * sinY,
      stage.anchor.y + camHeight,
      stage.anchor.z - camRight * sinY + camForward * cosY,
    );
    desiredTarget.set(
      stage.anchor.x + targetRight * cosY + lerp(cfg.targetForward, cfg.targetForwardEnd ?? cfg.targetForward, st) * sinY,
      stage.anchor.y + lerp(h * cfg.targetHeightFactorStart, h * cfg.targetHeightFactorEnd, st),
      stage.anchor.z - targetRight * sinY + lerp(cfg.targetForward, cfg.targetForwardEnd ?? cfg.targetForward, st) * cosY,
    );

    street?.setCinematicSightline?.(desiredCam, desiredTarget);
    setCameraFov(cfg.fov);
    applyCamera(desiredCam, desiredTarget, delta, cut);
  }

  // Shot 5 — Collective Ambition: Hard cut to elevated, oblique wide-angle formation reveal
  // Gradually orbits counter-clockwise around the group, opposing the six Sisterhood members' clockwise walk for dynamic parallax.
  function evaluateAmbition(snapshot, delta, cut) {
    if (bronzeMesh) bronzeMesh.visible = false;
    const stage = currentStage();
    const processionTime = Math.max(0, snapshot.time - INTRO_TIMING.sisterhoodStart);
    poseSisterhoodFormation(stage, processionTime, delta, true);

    const h = Number.isFinite(player?.height) && player.height > 0 ? player.height : 11;
    // Blend linear + cubic ease so the orbital sweep glides immediately on cut and softens cleanly at exit.
    const st = lerp(snapshot.actProgress, easeInOutCubic(snapshot.actProgress), 0.35);
    const cfg = mergedSisterhoodConfig.shot5;
    const processionDirection = mergedSisterhoodConfig.procession?.direction === 1 ? 1 : -1;
    const orbitDirection = -processionDirection; // counter-clockwise when procession walks clockwise

    const orbitSweep = lerp(cfg.orbitAngleStart, cfg.orbitAngleEnd, st);
    const orbitAngle = stage.facingYaw + (orbitDirection === 1 ? orbitSweep : -orbitSweep);
    const orbitRadius = lerp(cfg.orbitRadiusStart, cfg.orbitRadiusEnd, st);
    const camHeight = lerp(h * cfg.camHeightFactorStart, h * cfg.camHeightFactorEnd, st);

    // Lead the look-at gently along the foreground walkers' tangential forward motion while keeping all seven framed.
    const forwardTangentX = processionDirection * Math.cos(orbitAngle);
    const forwardTangentZ = -processionDirection * Math.sin(orbitAngle);
    const targetLead = Number.isFinite(cfg.targetForwardLead) ? cfg.targetForwardLead : 0;

    desiredCam.set(
      stage.anchor.x + Math.sin(orbitAngle) * orbitRadius,
      stage.anchor.y + camHeight,
      stage.anchor.z + Math.cos(orbitAngle) * orbitRadius,
    );
    desiredTarget.set(
      stage.anchor.x + forwardTangentX * targetLead,
      stage.anchor.y + lerp(h * cfg.targetHeightFactorStart, h * cfg.targetHeightFactorEnd, st),
      stage.anchor.z + forwardTangentZ * targetLead,
    );

    street?.setCinematicSightline?.(desiredCam, desiredTarget);
    const revealFov = lerp(cfg.fov, cfg.fovEnd ?? cfg.fov, st);
    setCameraFov(revealFov);
    applyCamera(desiredCam, desiredTarget, delta, cut, revealFov);
  }

  // Shot 6 — Unconditional Repatriation: Golden Benin Bronze close-up & controlled orbital movement
  function evaluateBronze(snapshot, delta, cut) {
    street?.setCinematicSightline?.(null);
    ensureBronzeProp();
    if (bronzeMesh) {
      bronzeMesh.visible = true;
      const bob = Math.sin(snapshot.time * 1.45) * 0.14;
      bronzeMesh.position.set(bronzeAnchor.x, bronzeAnchor.y + bob, bronzeAnchor.z);
      bronzeMesh.rotation.y = snapshot.time * 0.35;
    }

    // Deactivate the six additional SB² instances immediately after Shot 5 and keep Venus clear of the Bronze frame.
    if (player?.visibleModel) {
      player.poseForCinematic(venusPos, Math.PI, 0, false, false);
    }
    hideAdditionalSisterhoodActors();

    const st = snapshot.actProgress;
    // Orbit slowly on the open-road side of the roadside stall so nothing obscures the Bronze.
    const baseAngle = bronzeStreetSide > 0 ? -Math.PI * 0.5 : Math.PI * 0.5;
    const orbitAngle = baseAngle + lerp(-0.32, 0.34, easeInOutCubic(st));
    const radius = lerp(6.8, 5.7, smoothstep(0, 1, st));

    desiredCam.set(
      bronzeAnchor.x + Math.sin(orbitAngle) * radius,
      bronzeAnchor.y + lerp(1.05, 0.65, st),
      bronzeAnchor.z + Math.cos(orbitAngle) * radius,
    );
    // Offset focus slightly so the golden sphere sits cleanly right-of-center while left copy stays unobstructed.
    const tangentX = Math.cos(orbitAngle);
    const tangentZ = -Math.sin(orbitAngle);
    desiredTarget.set(
      bronzeAnchor.x - tangentX * 1.15,
      bronzeAnchor.y - 0.12,
      bronzeAnchor.z - tangentZ * 1.15,
    );

    setCameraFov(36);
    applyCamera(desiredCam, desiredTarget, delta, cut);
  }

  // Shot 7 — FUND / HOLD Decision: Low-angle 3/4 perspective (~37° off-center) with giant legs
  // framed in the right third, full street/bus/checkerboard/heels visibility, and slow lateral drift.
  function evaluateDecision(snapshot, delta, cut) {
    street?.setCinematicSightline?.(null);
    if (bronzeMesh) bronzeMesh.visible = false;
    const stage = currentStage();
    hideAdditionalSisterhoodActors();
    poseVenusSoloAtStage(stage, delta, true);

    const h = Number.isFinite(player?.height) && player.height > 0 ? player.height : 11;
    const st = easeOutCubic(snapshot.actProgress); // 0 -> 1 settle over decisionSettleDuration
    const local = Math.max(0, snapshot.time - INTRO_TIMING.decisionStart);

    // Three-quarter off-center angle (~37° viewer-left of Venus's front axis, sweeping gently within 30°–45°).
    const baseAngle = stage.facingYaw - (37 * Math.PI) / 180;
    const radius = lerp(25.5, 27.5, st);
    const baseCamX = stage.anchor.x + Math.sin(baseAngle) * radius;
    const baseCamZ = stage.anchor.z + Math.cos(baseAngle) * radius;

    // Camera horizontal screen-right unit vector for lateral drift and right-third leg placement.
    const rightX = Math.cos(baseAngle);
    const rightZ = -Math.sin(baseAngle);

    // Subtle, slow lateral camera glide (~18s period) while awaiting the player's decision.
    const driftEnvelope = reduced() ? 0 : smoothstep(0, INTRO_TIMING.decisionSettleDuration, local);
    const lateralDrift = driftEnvelope * Math.sin(local * 0.35) * 2.0;

    // Shift look-at screen-left so the giant legs sit cleanly in the right third while opening Igùn Street on the left.
    const targetLeftShift = lerp(5.4, 5.8, st);
    const targetDrift = lateralDrift * 0.35;

    desiredCam.set(
      baseCamX + rightX * lateralDrift,
      stage.anchor.y + lerp(h * 0.22, h * 0.23, st),
      baseCamZ + rightZ * lateralDrift,
    );
    desiredTarget.set(
      stage.anchor.x - rightX * targetLeftShift + rightX * targetDrift,
      stage.anchor.y + lerp(h * 0.60, h * 0.62, st),
      stage.anchor.z - rightZ * targetLeftShift + rightZ * targetDrift,
    );

    const decisionFov = 46;
    setCameraFov(decisionFov);
    applyCamera(desiredCam, desiredTarget, delta, cut, decisionFov);
  }

  // FUND Branch — Alias Creation: Stationary side-profile medium close-up of Venus framed on the right
  // while casually chewing her gum and occasionally turning her head subtly toward the viewer for brief eye contact.
  function evaluateUsername(delta, cut) {
    if (bronzeMesh) bronzeMesh.visible = false;
    hideAdditionalSisterhoodActors();
    camera?.clearViewOffset?.();

    const stage = currentStage();
    venusPos.set(stage.anchor.x, stage.anchor.y, stage.anchor.z);
    prevVenusPos.copy(venusPos);

    computeAliasGlance(usernameTime, { reducedMotion: reduced(), out: aliasHeadLook });

    if (player?.visibleModel) {
      player.poseForCinematic(venusPos, stage.facingYaw, delta, true, false, {
        resetIdle: Boolean(cut),
        gumAudio: false,
        casualChew: true,
        headLook: aliasHeadLook,
      });
    }

    const portraitH = measureVenusPortraitBounds(cut);

    // Stationary side-profile view (~72° off Venus's torso forward on her left side):
    // Venus faces screen-left across the frame from the right side, leaving clean negative space on the left.
    const portraitYaw = stage.facingYaw + 1.26;
    // Medium close-up capturing Venus's profile, earrings, casual chewing, and upper shoulders inside letterbox bars.
    const distance = portraitH * 0.56;
    const targetY = venusPortraitTopY - portraitH * 0.205;
    const camY = targetY - portraitH * 0.012;

    const fov = 34;
    const vp = typeof viewport === 'function' ? viewport() : null;
    const aspect = vp && vp.width > 0 && vp.height > 0
      ? Math.max(0.75, Math.min(2.2, vp.width / vp.height))
      : 16 / 9;
    const halfW = distance * Math.tan((fov * Math.PI) / 360) * aspect;
    // Shift look-at screen-left so Venus sits comfortably toward the right side of the frame,
    // opening clean negative space on the left for the compact left-aligned alias interface.
    const rightFraction = aspect >= 1.15 ? 0.36 : 0.16;
    const leftShift = Math.min(portraitH * 0.125, halfW * rightFraction);

    const rightX = Math.cos(portraitYaw);
    const rightZ = -Math.sin(portraitYaw);

    desiredTarget.set(
      venusPortraitAnchor.x - rightX * leftShift,
      targetY,
      venusPortraitAnchor.z - rightZ * leftShift,
    );
    desiredCam.set(
      venusPortraitAnchor.x + Math.sin(portraitYaw) * distance - rightX * (leftShift * 0.28),
      camY,
      venusPortraitAnchor.z + Math.cos(portraitYaw) * distance - rightZ * (leftShift * 0.28),
    );

    street?.setCinematicSightline?.(desiredCam, venusPos, 2.2);
    setCameraFov(fov);
    applyCamera(desiredCam, desiredTarget, delta, cut, fov);

    return {
      shot: 7,
      phase: 'username',
      subshot: 'portrait',
      time: usernameTime,
      actProgress: 1,
      zoomProgress: 1,
      statementOpacity: 0,
      decisionReady: false,
      replayComplete: false,
      ambience: 0.48,
      heelEmphasis: 0.35,
      settled: true,
    };
  }

  function applyBriefingOrbitAt(orbitTime) {
    const targetPose = resolveGameplayPose();
    const targetFov = targetPose.fov ?? 52.97;
    const clampedTime = reduced() ? BRIEFING_TOTAL_SECONDS : Math.max(0, orbitTime);

    let progress = 1;

    if (clampedTime >= BRIEFING_TOTAL_SECONDS) {
      smoothCam.copy(targetPose.position);
      smoothTarget.copy(targetPose.target);
    } else {
      const endAngle = Math.atan2(
        targetPose.position.x - briefingVenusPos.x,
        targetPose.position.z - briefingVenusPos.z,
      );
      const endHorizontalRadius = Math.hypot(
        targetPose.position.x - briefingVenusPos.x,
        targetPose.position.z - briefingVenusPos.z,
      );
      const endTargetOffsetY = targetPose.target.y - briefingVenusPos.y;
      const endCamOffsetY = targetPose.position.y - briefingVenusPos.y;
      const h = Number.isFinite(player?.height) && player.height > 0 ? player.height : 11;

      // Keep rotation, pullback, vertical pitch, and viewOffset on one unified curve so
      // the 360° orbit decelerates smoothly into the gameplay pose with no secondary upward jerk.
      progress = smoothstep(0, BRIEFING_TOTAL_SECONDS, clampedTime);

      const angle = endAngle + Math.PI * 2 * progress;
      const closeRadius = Math.min(BRIEFING_ORBIT_CLOSE_RADIUS, endHorizontalRadius);
      const orbitRadius = lerp(closeRadius, endHorizontalRadius, progress);
      const targetY = lerp(h * 0.35, endTargetOffsetY, progress);
      const startElevation = Math.atan2(h * 0.22, Math.max(1, closeRadius));
      const endElevation = Math.atan2(endCamOffsetY - endTargetOffsetY, Math.max(1, endHorizontalRadius));
      const elevation = lerp(startElevation, endElevation, progress);
      const camY = targetY + Math.tan(elevation) * orbitRadius;

      desiredTarget.set(
        lerp(briefingVenusPos.x, targetPose.target.x, progress),
        briefingVenusPos.y + targetY,
        lerp(briefingVenusPos.z, targetPose.target.z, progress),
      );
      desiredCam.set(
        briefingVenusPos.x + Math.sin(angle) * orbitRadius,
        briefingVenusPos.y + camY,
        briefingVenusPos.z + Math.cos(angle) * orbitRadius,
      );

      if (progress < 1 && typeof street?.cinematicCamera === 'function') {
        const clearance = street.cinematicCamera(desiredTarget, desiredCam);
        if (typeof clearance === 'number' && clearance < 0.99) {
          const release = smoothstep(0.75, 1, progress);
          const pull = lerp(Math.max(0.35, clearance), 1, release);
          desiredCam.lerpVectors(desiredTarget, desiredCam, pull);
        }
      }

      smoothCam.copy(desiredCam);
      smoothTarget.copy(desiredTarget);
    }

    setCameraFov(targetFov);

    const vp = typeof viewport === 'function' ? viewport() : null;
    if (progress > 1e-4 && vp && vp.width > 0 && vp.height > 0 && typeof camera?.setViewOffset === 'function') {
      camera.setViewOffset(vp.width, vp.height, 0, -vp.height * 0.1 * progress, vp.width, vp.height);
    } else {
      camera?.clearViewOffset?.();
    }

    camera.position.copy(smoothCam);
    controls?.target?.copy(smoothTarget);
    camera.lookAt(smoothTarget);
    camera.updateMatrixWorld?.();
    cameraSeeded = true;

    return { orbit: progress, pullback: progress, settle: progress };
  }

  function evaluateBriefing(delta) {
    if (bronzeMesh) bronzeMesh.visible = false;
    hideAdditionalSisterhoodActors();
    if (player?.visibleModel) {
      player.poseForCinematic(briefingVenusPos, Math.PI, delta, true, false);
    }

    const { pullback } = applyBriefingOrbitAt(briefingTime);
    street?.setCinematicSightline?.(smoothCam, briefingVenusPos, 1.25);

    return {
      shot: 7,
      phase: 'briefing',
      subshot: pullback >= 1 ? 'settled' : 'orbit',
      time: briefingTime,
      actProgress: clamp01(briefingTime / BRIEFING_TOTAL_SECONDS),
      zoomProgress: 1,
      statementOpacity: 0,
      decisionReady: false,
      replayComplete: false,
      ambience: lerp(0.68, 1.0, pullback),
      heelEmphasis: 1,
      settled: pullback >= 1,
    };
  }

  function resolveGameplayPose() {
    if (typeof player?.getGameplayCameraPose === 'function') {
      const pose = player.getGameplayCameraPose();
      if (pose?.position && pose?.target) return pose;
    }
    const scale = Number.isFinite(street?.scale) && street.scale > 0 ? street.scale : 6.5;
    const entranceZ = Number.isFinite(street?.entranceZ) ? street.entranceZ : -11;
    const cameraScale = 6.5 / scale;
    const position = vec(
      briefingGate.x * scale,
      ground + 3.21 * cameraScale * scale,
      (entranceZ - (briefingGate.z - 7.5 * cameraScale)) * scale,
    );
    const target = vec(
      briefingGate.x * scale,
      ground + 1.06 * cameraScale * scale,
      (entranceZ - briefingGate.z) * scale,
    );
    return { position, target, fov: 52.97 };
  }

  function evaluateHandoff(delta) {
    if (bronzeMesh) bronzeMesh.visible = false;
    hideAdditionalSisterhoodActors();
    if (player?.visibleModel) {
      player.poseForCinematic(briefingVenusPos, Math.PI, delta, true, false);
    }

    const rawT = handoffDuration > 0 ? clamp01(handoffTime / handoffDuration) : 1;
    const orbitTime = reduced()
      ? BRIEFING_TOTAL_SECONDS
      : lerp(handoffStartBriefingTime, BRIEFING_TOTAL_SECONDS, rawT);
    const { settle } = applyBriefingOrbitAt(orbitTime);

    const complete = rawT >= 1;
    const snap = {
      shot: 7,
      phase: 'handoff',
      subshot: complete ? 'complete' : 'glide',
      time: handoffTime,
      actProgress: rawT,
      zoomProgress: 1,
      statementOpacity: 0,
      decisionReady: false,
      replayComplete: false,
      ambience: lerp(0.68, 1.0, Math.max(settle, rawT)),
      heelEmphasis: 1,
      settled: complete,
      handoffComplete: complete,
    };

    if (complete && !handoffDone) {
      handoffDone = true;
      const done = handoffCallback;
      handoffCallback = null;
      done?.();
    }
    return snap;
  }

  function emit(snapshot) {
    lastSnapshot = snapshot;
    onState({
      ...snapshot,
      active,
      replay: replayMode,
    });
  }

  function start({ replay = false } = {}) {
    if (active && mode === 'intro' && replayMode === replay) return;
    replayMode = Boolean(replay);
    mode = 'intro';
    handoffCallback = null;
    handoffDone = false;
    street?.setCinematicSightline?.(null);

    if (replayMode && !savedGameplay) {
      savedGameplay = {
        camPos: camera?.position?.clone?.() ?? null,
        target: controls?.target?.clone?.() ?? null,
        fov: camera?.fov ?? 50,
        venusPos: player?.visibleModel?.position?.clone?.() ?? null,
        venusYaw: player?.visibleModel?.rotation?.y ?? Math.PI,
      };
    }

    active = true;
    time = 0;
    latestProcessionTime = 0;
    cameraSeeded = false;
    venusPortraitAnchorValid = false;
    lastPhase = '';
    lastSubshot = '';
    sisterhoodStagedNotified = false;
    prevVenusPos.set(0, ground, venusStartZ());
    venusPos.copy(prevVenusPos);
    player?.clearInput?.();
    if (controls) controls.enabled = false;
    camera?.clearViewOffset?.();
    onEnter({ replay: replayMode });
    prewarmSisterhoodEnsemble();

    const snap = computeIntroSnapshot(0, { replay: replayMode });
    evaluateOpening(snap, 0);
    lastPhase = snap.phase;
    lastSubshot = snap.subshot;
    emit(snap);
  }

  function beginUsername() {
    const wasActive = active;
    active = true;
    replayMode = false;
    mode = 'username';
    usernameTime = 0;
    handoffCallback = null;
    handoffDone = false;
    cameraSeeded = false;
    venusPortraitAnchorValid = false;
    disposeBronzeProp();
    hideAdditionalSisterhoodActors();
    player?.clearInput?.();
    if (controls) controls.enabled = false;
    camera?.clearViewOffset?.();
    if (!wasActive) onEnter({ replay: false });

    const snap = evaluateUsername(0, true);
    lastPhase = snap.phase;
    lastSubshot = snap.subshot;
    emit(snap);
    return snap;
  }

  function beginBriefing() {
    const wasActive = active;
    active = true;
    replayMode = false;
    mode = 'briefing';
    briefingTime = 0;
    handoffTime = 0;
    handoffDone = false;
    handoffCallback = null;
    cameraSeeded = false;
    disposeBronzeProp();
    hideAdditionalSisterhoodActors();
    player?.clearInput?.();
    if (controls) controls.enabled = false;
    camera?.clearViewOffset?.();
    if (!wasActive) onEnter({ replay: false });

    const gate = street?.spawn?.() ?? { x: 0, z: street?.entranceZ ?? -11 };
    briefingGate = { x: gate.x, z: gate.z };
    player?.relocate?.({ x: briefingGate.x, z: briefingGate.z, heading: 0 });

    const scale = Number.isFinite(street?.scale) && street.scale > 0 ? street.scale : 6.5;
    const entranceZ = Number.isFinite(street?.entranceZ) ? street.entranceZ : -11;
    const wx = briefingGate.x * scale;
    const wz = (entranceZ - briefingGate.z) * scale;
    const wy = ground + (street?.elevation?.({ x: wx, z: wz }) ?? 0);
    briefingVenusPos.set(wx, wy, wz);
    venusPos.copy(briefingVenusPos);
    prevVenusPos.copy(briefingVenusPos);

    const snap = evaluateBriefing(0);
    lastPhase = snap.phase;
    lastSubshot = snap.subshot;
    emit(snap);
    return snap;
  }

  function beginHandoff(onComplete) {
    if (!active) {
      beginBriefing();
    }
    mode = 'handoff';
    handoffTime = 0;
    handoffDone = false;
    handoffStartBriefingTime = Math.min(BRIEFING_TOTAL_SECONDS, Math.max(0, briefingTime));
    const remaining = Math.max(0, BRIEFING_TOTAL_SECONDS - handoffStartBriefingTime);
    if (reduced()) {
      handoffDuration = 0;
    } else if (remaining <= 0.05) {
      handoffDuration = BRIEFING_SETTLE_HANDOFF_SECONDS;
    } else {
      handoffDuration = Math.min(1.25, Math.max(0.45, remaining));
    }
    handoffCallback = typeof onComplete === 'function' ? onComplete : null;
    handoffStartCam.copy(camera?.position ?? smoothCam);
    handoffStartTarget.copy(controls?.target ?? smoothTarget);
    handoffStartFov = Number.isFinite(camera?.fov) ? camera.fov : 52.97;
    street?.setCinematicSightline?.(null);

    const snap = evaluateHandoff(0);
    lastPhase = snap.phase;
    lastSubshot = snap.subshot;
    emit(snap);
    return snap;
  }

  function update(rawDelta = 0) {
    if (!active) return lastSnapshot;
    const delta = Math.max(0, Math.min(Number.isFinite(rawDelta) ? rawDelta : 0, 0.1));

    if (mode === 'username') {
      usernameTime += delta;
      const snap = evaluateUsername(delta, false);
      lastPhase = snap.phase;
      lastSubshot = snap.subshot;
      emit(snap);
      return snap;
    }

    if (mode === 'briefing') {
      briefingTime += delta;
      const snap = evaluateBriefing(delta);
      lastPhase = snap.phase;
      lastSubshot = snap.subshot;
      emit(snap);
      return snap;
    }

    if (mode === 'handoff') {
      handoffTime += delta;
      const snap = evaluateHandoff(delta);
      lastPhase = snap.phase;
      lastSubshot = snap.subshot;
      emit(snap);
      return snap;
    }

    time += delta;

    const snap = computeIntroSnapshot(time, { replay: replayMode });
    const phaseChanged = snap.phase !== lastPhase;
    // Shot 1 -> Shot 2 glides seamlessly through the 2097 zero portal; all other shot transitions cut cleanly.
    const hardCut = phaseChanged && !(lastPhase === 'opening' && snap.phase === 'repatriation');

    if (snap.phase === 'opening') {
      evaluateOpening(snap, delta);
    } else if (snap.phase === 'repatriation') {
      evaluateRepatriation(snap, delta);
    } else if (snap.phase === 'venus') {
      evaluateVenus(snap, delta, hardCut);
    } else if (snap.phase === 'sisterhood') {
      evaluateSisterhood(snap, delta, hardCut);
    } else if (snap.phase === 'ambition') {
      evaluateAmbition(snap, delta, hardCut);
    } else if (snap.phase === 'bronze') {
      evaluateBronze(snap, delta, hardCut);
    } else {
      evaluateDecision(snap, delta, hardCut);
    }

    lastPhase = snap.phase;
    lastSubshot = snap.subshot;
    emit(snap);
    return snap;
  }

  function skipToDecision() {
    if (!active || mode !== 'intro') {
      start({ replay: false });
    }
    time = INTRO_TIMING.decisionSettledAt;
    cameraSeeded = false;
    const snap = computeIntroSnapshot(time, { replay: replayMode });
    evaluateDecision(snap, 0, true);
    lastPhase = snap.phase;
    lastSubshot = snap.subshot;
    emit(snap);
    return snap;
  }

  function stop({ restoreGameplay = false, preservePose = false } = {}) {
    street?.setCinematicSightline?.(null);
    const pendingHandoff = handoffCallback;
    handoffCallback = null;
    if (!active && !bronzeMesh) {
      pendingHandoff?.();
      return;
    }
    active = false;
    mode = 'intro';
    cameraSeeded = false;
    disposeBronzeProp();
    hideAdditionalSisterhoodActors();

    if (restoreGameplay && savedGameplay) {
      if (savedGameplay.venusPos && player?.visibleModel) {
        player.poseForCinematic(savedGameplay.venusPos, savedGameplay.venusYaw, 0, true, false);
      }
      if (savedGameplay.camPos && camera?.position) camera.position.copy(savedGameplay.camPos);
      if (savedGameplay.target && controls?.target) controls.target.copy(savedGameplay.target);
      setCameraFov(savedGameplay.fov);
      camera?.lookAt?.(controls?.target ?? vec());
    } else if (!preservePose && player?.relocate) {
      // Restore Venus cleanly to the start of Igùn Street ready for gameplay when FUND is chosen directly.
      const gate = street?.spawn?.() ?? { x: 0, z: street?.entranceZ ?? -11 };
      player.relocate({ x: gate.x, z: gate.z, heading: 0 });
    }

    savedGameplay = null;
    replayMode = false;
    onExit({ restoreGameplay, preservePose });
    pendingHandoff?.();
    emit({
      ...lastSnapshot,
      active: false,
    });
  }

  return {
    start,
    beginUsername,
    beginBriefing,
    beginHandoff,
    update,
    skipToDecision,
    stop,
    get active() { return active; },
    get replay() { return replayMode; },
    get time() { return time; },
    get shot() { return lastSnapshot.shot; },
    get phase() { return lastSnapshot.phase; },
    get subshot() { return lastSnapshot.subshot; },
    get ambience() { return active ? lastSnapshot.ambience : 1; },
    get heelEmphasis() { return active ? lastSnapshot.heelEmphasis : 1; },
    get snapshot() { return lastSnapshot; },
  };
}
