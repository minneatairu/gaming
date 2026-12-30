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
 * Four Sisterhood members walk clockwise around stationary Venus at the center,
 * maintaining exact 90° spacing and consistent distance along a predetermined circle.
 */
export const SISTERHOOD_PROCESSION_CONFIG = Object.freeze({
  radius: 14.8,
  angularSpeed: 0.32, // rad/s clockwise (~18.3 deg/s, ~5.28 u/s ceremonial pace)
  direction: -1, // decreasing polar angle = clockwise when viewed from above (+Y)
  walkTimeScale: 0.66, // slow, deliberate stride matched to circular path speed (~4.8 u/step)
  startAngleOffset: 0.24, // places one member immediately striding through Shot 4's foreground
});

const CIRCLE_STEP = (Math.PI * 2) / 4;
const PROCESSION_WALK_OFFSETS = Object.freeze([0.08, 0.39, 0.7, 1.01]);

/**
 * Modular 5-member circular ceremonial procession layout for Shots 4 and 5.
 * Venus remains stationary at the exact center (offsetX = 0, offsetZ = 0) with a subtle
 * idle animation while the four active members orbit clockwise at evenly spaced 90° intervals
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
  ...['sb2-2', 'sb2-3', 'sb2-4', 'sb2-7'].map((memberId, index) => {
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
 * Shot 5 hard-cuts to an elevated, oblique wide-angle view revealing all five characters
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
    camForwardEnd: 35.0,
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
    orbitRadiusStart: 34.0,
    orbitRadiusEnd: 23.0,
    camHeightFactorStart: 0.47,
    camHeightFactorEnd: 0.43,
    targetForwardLead: 0,
    targetHeightFactorStart: 0.67,
    targetHeightFactorEnd: 0.76,
  }),
});

const BRIEFING_TOTAL_SECONDS = 5.2;
const BRIEFING_MEMBER_IDS = ['sb2-venus', 'sb2-2', 'sb2-3', 'sb2-4', 'sb2-7'];
const BRIEFING_NAME_DELAY = 0.58;
const BRIEFING_BIKE_SPEED = 17;
const BRIEFING_BIKE_GREETING_SECONDS = 1.35;
const BRIEFING_DISMOUNT_START = .30;
const BRIEFING_DISMOUNT_DURATION = .95;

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

function lerpAngle(a, b, t) {
  const diff = Math.atan2(Math.sin(b - a), Math.cos(b - a));
  return a + diff * t;
}

function buildCubicBezierPath(p0, p1, p2, p3, samples = 36) {
  const cumLen = [0];
  const evalAt = t => {
    const u = 1 - t;
    const x = u * u * u * p0.x + 3 * u * u * t * p1.x + 3 * u * t * t * p2.x + t * t * t * p3.x;
    const z = u * u * u * p0.z + 3 * u * u * t * p1.z + 3 * u * t * t * p2.z + t * t * t * p3.z;
    const dx = 3 * u * u * (p1.x - p0.x) + 6 * u * t * (p2.x - p1.x) + 3 * t * t * (p3.x - p2.x);
    const dz = 3 * u * u * (p1.z - p0.z) + 6 * u * t * (p2.z - p1.z) + 3 * t * t * (p3.z - p2.z);
    const ddx = 6 * u * (p2.x - 2 * p1.x + p0.x) + 6 * t * (p3.x - 2 * p2.x + p1.x);
    const ddz = 6 * u * (p2.z - 2 * p1.z + p0.z) + 6 * t * (p3.z - 2 * p2.z + p1.z);
    const speedSq = dx * dx + dz * dz;
    const yaw = speedSq > 1e-8 ? Math.atan2(dx, dz) : Math.PI;
    const curvature = speedSq > 1e-8 ? (dz * ddx - dx * ddz) / Math.pow(speedSq, 1.5) : 0;
    return { x, z, yaw, curvature };
  };
  let prev = evalAt(0);
  for (let i = 1; i <= samples; i++) {
    const cur = evalAt(i / samples);
    cumLen.push(cumLen[i - 1] + Math.hypot(cur.x - prev.x, cur.z - prev.z));
    prev = cur;
  }
  const total = cumLen[samples];
  return {
    length: total,
    sample(dist) {
      const target = Math.max(0, Math.min(total, dist));
      let lo = 0, hi = samples;
      while (lo + 1 < hi) {
        const mid = (lo + hi) >> 1;
        if (cumLen[mid] <= target) lo = mid;
        else hi = mid;
      }
      const segLen = Math.max(1e-6, cumLen[hi] - cumLen[lo]);
      const t = (lo + (target - cumLen[lo]) / segLen) / samples;
      return evalAt(t);
    },
  };
}

function obbsOverlap2D(ax, az, ayaw, aHalfW, aHalfL, bx, bz, byaw, bHalfW, bHalfL, margin = 0) {
  const dx = bx - ax;
  const dz = bz - az;
  const bound = Math.hypot(aHalfW, aHalfL) + Math.hypot(bHalfW, bHalfL) + margin;
  if (dx * dx + dz * dz >= bound * bound) return false;
  const sa = Math.sin(ayaw), ca = Math.cos(ayaw);
  const sb = Math.sin(byaw), cb = Math.cos(byaw);
  // Forward axes = (sin(yaw), cos(yaw)); right axes = (cos(yaw), -sin(yaw)).
  const axes = [
    [ca, -sa],
    [sa, ca],
    [cb, -sb],
    [sb, cb],
  ];
  for (let i = 0; i < 4; i++) {
    const nx = axes[i][0], nz = axes[i][1];
    const dist = Math.abs(dx * nx + dz * nz);
    const rA = Math.abs(ca * nx - sa * nz) * aHalfW + Math.abs(sa * nx + ca * nz) * aHalfL;
    const rB = Math.abs(cb * nx - sb * nz) * bHalfW + Math.abs(sb * nx + cb * nz) * bHalfL;
    if (dist >= rA + rB + margin) return false;
  }
  return true;
}

export function briefingBikesOverlap(a, b, margin = 0) {
  const unitA = a.unit || 15;
  const unitB = b.unit || 15;
  return obbsOverlap2D(
    a.x, a.z, a.yaw, unitA * .44, unitA * 1.18,
    b.x, b.z, b.yaw, unitB * .44, unitB * 1.18,
    margin,
  );
}

function sampleBriefingBikePath(path, travel) {
  const { direction } = path;
  if (travel <= path.approachLength) {
    if (travel < path.entryLen) {
      return {
        x: path.entryStartX - direction * travel,
        z: path.entryZ,
        yaw: -direction * Math.PI / 2,
        curvature: 0,
        inTurn: false,
      };
    }
    if (travel < path.entryLen + path.turnLen) {
      const u = (travel - path.entryLen) / Math.max(1e-6, path.turnLen);
      const phi = u * Math.PI;
      const envelope = smoothstep(0, .14, u) * (1 - smoothstep(.86, 1, u));
      return {
        x: path.turnCenterX - direction * path.radius * Math.sin(phi),
        z: path.turnCenterZ + path.radius * Math.cos(phi),
        yaw: Math.atan2(-direction * Math.cos(phi), -Math.sin(phi)),
        curvature: (-direction / path.radius) * envelope,
        inTurn: true,
      };
    }
    const rollOut = travel - path.entryLen - path.turnLen;
    return {
      x: path.turnCenterX + direction * rollOut,
      z: path.stopZ,
      yaw: direction * Math.PI / 2,
      curvature: 0,
      inTurn: false,
    };
  }
  const exitDist = travel - path.approachLength;
  if (path.exitThroughArch && path.archCurve) {
    if (exitDist <= path.archCurve.length) {
      const sample = path.archCurve.sample(exitDist);
      return { ...sample, inTurn: false, inStreet: false };
    }
    const straight = exitDist - path.archCurve.length;
    return {
      x: path.archX,
      z: path.archZ - straight,
      yaw: Math.PI,
      curvature: 0,
      inTurn: false,
      inStreet: true,
      streetDist: straight,
    };
  }
  return {
    x: path.stopX + direction * exitDist,
    z: path.stopZ,
    yaw: direction * Math.PI / 2,
    curvature: 0,
    inTurn: false,
    inStreet: false,
  };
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
  // Beat 1 (Shot 3 hero glance): calm beat after gum pop (1.85s) -> fluid asymmetric turn-in (1.15s) -> alive eye contact (1.60s) -> relaxed look-away (1.15s) -> settle (0.45s)
  Object.freeze({ lead: 1.85, turnIn: 1.15, hold: 1.60, turnOut: 1.15, tail: 0.45, yaw: 0.58, pitch: 0.038, roll: -0.048 }),
  // Beat 2: relaxed pause -> softer briefer glance -> look away
  Object.freeze({ lead: 3.1, turnIn: 1.12, hold: 1.35, turnOut: 1.18, tail: 1.25, yaw: 0.54, pitch: 0.032, roll: -0.040 }),
  // Beat 3: relaxed pause -> slightly warmer glance -> look away
  Object.freeze({ lead: 2.8, turnIn: 1.18, hold: 1.65, turnOut: 1.20, tail: 1.37, yaw: 0.60, pitch: 0.040, roll: -0.052 }),
]);

const ALIAS_GLANCE_TOTAL_SECONDS = ALIAS_GLANCE_CYCLES.reduce(
  (sum, c) => sum + c.lead + c.turnIn + c.hold + c.turnOut + c.tail,
  0,
);

function smootherstep01(t) {
  const x = clamp01(t);
  return x * x * x * (x * (x * 6 - 15) + 10);
}

// Asymmetric organic turn-in: zero-velocity start, early natural pickup, long cushioned settle into eye contact.
function easeNaturalTurnIn(u) {
  const c = clamp01(u);
  return smootherstep01(1 - Math.pow(1 - c, 1.45));
}

// Relaxed organic look-away: slightly softer release so returning never looks like reversing the turn-in.
function easeNaturalTurnOut(u) {
  const c = clamp01(u);
  return 1 - smootherstep01(1 - Math.pow(1 - c, 1.25));
}

function sampleGlanceEnvelope(local, start, turnIn, hold, turnOut) {
  const inEnd = start + turnIn;
  const holdEnd = inEnd + hold;
  const outEnd = holdEnd + turnOut;
  if (local <= start || local >= outEnd) {
    return { weight: 0, inProgress: 0, holdProgress: 0, outProgress: 0, inArc: 0, outArc: 0 };
  }
  if (local < inEnd) {
    const u = clamp01((local - start) / Math.max(0.01, turnIn));
    return {
      weight: easeNaturalTurnIn(u),
      inProgress: u,
      holdProgress: 0,
      outProgress: 0,
      inArc: Math.pow(Math.sin(u * Math.PI), 1.2),
      outArc: 0,
    };
  }
  if (local < holdEnd) {
    return {
      weight: 1,
      inProgress: 1,
      holdProgress: clamp01((local - inEnd) / Math.max(0.01, hold)),
      outProgress: 0,
      inArc: 0,
      outArc: 0,
    };
  }
  const u = clamp01((local - holdEnd) / Math.max(0.01, turnOut));
  return {
    weight: easeNaturalTurnOut(u),
    inProgress: 1,
    holdProgress: 1,
    outProgress: u,
    inArc: 0,
    outArc: Math.pow(Math.sin(u * Math.PI), 1.2),
  };
}

/**
 * Computes Venus's natural, anatomical head -> neck -> upper-chest turn toward the viewer
 * in the Meet Venus portrait:
 * - Head leads smoothly, neck follows ~80ms behind, upper chest gently yields ~160ms behind.
 * - Asymmetric ease-out deceleration with a subtle dipping arc instead of a flat robotic swivel.
 * - Slight downward eye-line pitch toward the slightly low-angle lens and a delayed warm head tilt.
 * - Subtle living breathing/settle micro-motion while holding eye contact.
 */
export function computeAliasGlance(timeSeconds, { reducedMotion = false, out = null } = {}) {
  const target = out ?? {
    yaw: 0,
    pitch: 0,
    roll: 0,
    weight: 0,
    headYaw: 0,
    headPitch: 0,
    headRoll: 0,
    neckYaw: 0,
    neckPitch: 0,
    neckRoll: 0,
    chestYaw: 0,
    chestPitch: 0,
    chestRoll: 0,
  };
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

  // Staggered anatomical chain: head leads, neck follows, upper chest subtly yields.
  const headEnv = sampleGlanceEnvelope(local, cycle.lead, cycle.turnIn, cycle.hold, cycle.turnOut);
  const neckEnv = sampleGlanceEnvelope(
    local,
    cycle.lead + 0.08,
    cycle.turnIn + 0.06,
    Math.max(0.2, cycle.hold - 0.08),
    cycle.turnOut + 0.06,
  );
  const chestEnv = sampleGlanceEnvelope(
    local,
    cycle.lead + 0.16,
    cycle.turnIn + 0.12,
    Math.max(0.15, cycle.hold - 0.16),
    cycle.turnOut + 0.10,
  );
  // Subtle confident head tilt (roll) blooms gently right as eye contact settles.
  const rollEnv = sampleGlanceEnvelope(
    local,
    cycle.lead + 0.22,
    cycle.turnIn + 0.10,
    Math.max(0.15, cycle.hold - 0.18),
    Math.max(0.4, cycle.turnOut - 0.06),
  );

  const scale = reducedMotion ? 0.58 : 1;
  const microScale = reducedMotion ? 0 : 1;

  // Alive eye-contact micro-settle & gentle breath sway during the hold so she never looks frozen.
  const holdActive = headEnv.weight >= 0.999 && headEnv.holdProgress > 0 && headEnv.holdProgress < 1;
  const hp = headEnv.holdProgress;
  const holdBlend = holdActive ? Math.sin(hp * Math.PI) : 0;
  const microYaw = microScale * holdBlend * (0.015 - 0.006 * Math.sin(hp * Math.PI * 2));
  const microPitch = microScale * holdBlend * (0.009 * Math.sin(hp * Math.PI * 1.5));
  const microRoll = microScale * holdBlend * (-0.011);

  // Subtle downward U-arc during horizontal sweeps so the head moves organically instead of on a flat rail.
  const turnArc = scale * (headEnv.inArc * 0.032 + headEnv.outArc * 0.020);

  const headYaw = cycle.yaw * 0.56 * scale * headEnv.weight + microYaw * 0.72;
  const neckYaw = cycle.yaw * 0.33 * scale * neckEnv.weight + microYaw * 0.28;
  const chestYaw = cycle.yaw * 0.11 * scale * chestEnv.weight;

  const headPitch = cycle.pitch * 0.62 * scale * headEnv.weight + turnArc * 0.70 + microPitch * 0.75;
  const neckPitch = cycle.pitch * 0.28 * scale * neckEnv.weight + turnArc * 0.30 + microPitch * 0.25;
  const chestPitch = cycle.pitch * 0.10 * scale * chestEnv.weight;

  const totalRoll = cycle.roll * scale * rollEnv.weight + microRoll;
  const headRoll = totalRoll * 0.84;
  const neckRoll = totalRoll * 0.16;
  const chestRoll = 0;

  target.weight = headEnv.weight;
  target.headYaw = headYaw;
  target.headPitch = headPitch;
  target.headRoll = headRoll;
  target.neckYaw = neckYaw;
  target.neckPitch = neckPitch;
  target.neckRoll = neckRoll;
  target.chestYaw = chestYaw;
  target.chestPitch = chestPitch;
  target.chestRoll = chestRoll;

  target.yaw = headYaw + neckYaw + chestYaw;
  target.pitch = headPitch + neckPitch + chestPitch;
  target.roll = headRoll + neckRoll + chestRoll;
  return target;
}

export function createIntroCinematic({
  THREE,
  world,
  camera,
  controls,
  street,
  player,
  bronzeHead = null,
  ground = -6,
  reduced = () => false,
  viewport = null,
  cathedralAnchor = null,
  sisterhoodConfig = null,
  sisterhoodActors = null,
  sisterhoodEnsemble = null,
  briefingMotorcycle = null,
  createBriefingBikeAudio = null,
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
  let mode = 'intro'; // 'intro' | 'briefing' | 'handoff'
  let time = 0;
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
  let briefingSlots = [];
  let briefingBikes = [];
  let briefingRevealCount = 0;
  let briefingMembersReady = false;
  let briefingVenusBike = null;
  let pendingBriefingHandoff = null;
  let briefingBikeUnit = null;
  let briefingNameCuePlayed = false;
  let briefingToken = 0;
  let briefingFov = 42;
  const briefingCamera = vec();
  const briefingTarget = vec();
  const briefingLabelPosition = vec();

  const venusPos = vec();
  const prevVenusPos = vec();
  const briefingVenusPos = vec();
  const briefingGazeTarget = vec();
  const briefingRiderPosition = vec();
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
  const facePos = vec();
  const venusPortraitAnchor = vec();
  const venusPortraitAnchorOffset = vec();
  const portraitBounds = typeof THREE?.Box3 === 'function' ? new THREE.Box3() : null;
  let venusPortraitAnchorValid = false;
  let venusPortraitHeight = 11;
  let venusPortraitTopY = ground + 11;
  let venusPortraitTopOffsetY = 11;
  const aliasHeadLook = {
    yaw: 0,
    pitch: 0,
    roll: 0,
    weight: 0,
    headYaw: 0,
    headPitch: 0,
    headRoll: 0,
    neckYaw: 0,
    neckPitch: 0,
    neckRoll: 0,
    chestYaw: 0,
    chestPitch: 0,
    chestRoll: 0,
  };
  let cameraSeeded = false;

  // Showcase the same Bronze head used by the street pickups.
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
    const inIntroRange = entry => {
      const [x, z] = entry;
      return Number.isFinite(x) && Number.isFinite(z) && z <= -45 * s && z >= -240 * s;
    };
    const chosen = positions.find(entry => inIntroRange(entry) && entry[4] !== 'stall_roof')
      ?? positions.find(inIntroRange)
      ?? positions.find(entry => entry[4] !== 'stall_roof')
      ?? positions[0]
      ?? [14 * s, -118 * s];
    const bx = chosen[0];
    const bz = chosen[1];
    const surfaceLift = Number.isFinite(chosen[2]) ? chosen[2] : (street?.elevation?.({ x: bx, z: bz }) ?? 0);
    const baseOffset = bronzeHead ? bronzeHead.height / 2 + (surfaceLift > 0 ? 0.08 : 0.25) : 2.05;
    bronzeAnchor.set(bx, ground + baseOffset + surfaceLift, bz);
    bronzeStreetSide = bx >= 0 ? 1 : -1;
  }

  function ensureBronzeProp() {
    if (bronzeMesh || !world) return;
    pickBronzeAnchor();
    if (bronzeHead) {
      bronzeMesh = bronzeHead.clone();
    } else {
      if (typeof THREE.SphereGeometry !== 'function') return;
      bronzeGeometry = new THREE.SphereGeometry(1.5, 32, 24);
      bronzeMaterial = new THREE.MeshStandardMaterial({
        color: 0xffd352,
        emissive: 0xff9500,
        emissiveIntensity: 0.62,
        roughness: 0.24,
        metalness: 0.32,
      });
      bronzeMesh = new THREE.Mesh(bronzeGeometry, bronzeMaterial);
    }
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
      venusPortraitTopOffsetY = measuredTopY - venusPos.y;
      venusPortraitAnchorOffset.set(
        venusPortraitAnchor.x - venusPos.x,
        venusPortraitAnchor.y - venusPos.y,
        venusPortraitAnchor.z - venusPos.z,
      );
    } else {
      venusPortraitAnchor.set(
        venusPos.x + venusPortraitAnchorOffset.x,
        venusPos.y + venusPortraitAnchorOffset.y,
        venusPos.z + venusPortraitAnchorOffset.z,
      );
      venusPortraitTopY = venusPos.y + venusPortraitTopOffsetY;
    }
    return venusPortraitHeight;
  }

  // Meet Venus reuses the former alias-screen portrait: casual chewing and occasional eye contact.
  function evaluateVenus(snapshot, delta, cut) {
    evaluateVenusPortrait(delta, cut, Math.max(0, snapshot.time - INTRO_TIMING.venusStart));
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
  // Gradually orbits counter-clockwise around the group, opposing the four Sisterhood members' clockwise walk for dynamic parallax.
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

    // Lead the look-at gently along the foreground walkers' tangential forward motion while keeping all five framed.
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

  // Shot 6 — Unconditional Repatriation: Benin Bronze close-up & controlled orbital movement
  function evaluateBronze(snapshot, delta, cut) {
    street?.setCinematicSightline?.(null);
    ensureBronzeProp();
    if (bronzeMesh) {
      bronzeMesh.visible = true;
      const bob = Math.sin(snapshot.time * 1.45) * 0.14;
      bronzeMesh.position.set(bronzeAnchor.x, bronzeAnchor.y + bob, bronzeAnchor.z);
      bronzeMesh.rotation.y = snapshot.time * 0.35;
    }

    // Deactivate the four additional SB² instances immediately after Shot 5 and keep Venus clear of the Bronze frame.
    if (player?.visibleModel) {
      player.poseForCinematic(venusPos, Math.PI, 0, false, false);
    }
    hideAdditionalSisterhoodActors();

    const st = snapshot.actProgress;
    // Orbit slowly on the open-road side of the roadside stall so nothing obscures the Bronze.
    const baseAngle = bronzeStreetSide > 0 ? -Math.PI * 0.5 : Math.PI * 0.5;
    const orbitAngle = baseAngle + lerp(-0.32, 0.34, easeInOutCubic(st));
    const bronzeFrameScale = bronzeHead ? bronzeHead.height / 4.8 : 1;
    const radius = lerp(bronzeHead ? 9.5 * bronzeFrameScale : 6.8, bronzeHead ? 8.2 * bronzeFrameScale : 5.7, smoothstep(0, 1, st));

    desiredCam.set(
      bronzeAnchor.x + Math.sin(orbitAngle) * radius,
      bronzeAnchor.y + lerp(1.05, 0.65, st),
      bronzeAnchor.z + Math.cos(orbitAngle) * radius,
    );
    // Offset focus slightly so the Bronze head sits right-of-center while left copy stays unobstructed.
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

  // Meet Venus: a confident three-quarter tracking close-up framed on the right
  // as she walks down Igùn Street blowing/popping her bubblegum with occasional subtle glances.
  function evaluateVenusPortrait(delta, cut, portraitTime = 0) {
    if (bronzeMesh) bronzeMesh.visible = false;
    hideAdditionalSisterhoodActors();
    camera?.clearViewOffset?.();

    const stage = currentStage();
    const walking = !reduced();
    const walkSpeed = walking ? venusWalkSpeed() * 0.85 : 0;
    const travel = walking ? (portraitTime - INTRO_TIMING.venusDuration * 0.5) * walkSpeed : 0;
    venusPos.set(
      stage.anchor.x + Math.sin(stage.facingYaw) * travel,
      stage.anchor.y,
      stage.anchor.z + Math.cos(stage.facingYaw) * travel,
    );
    if (walking && typeof street?.elevation === 'function') {
      venusPos.y = ground + street.elevation(venusPos);
    }
    prevVenusPos.copy(venusPos);

    computeAliasGlance(portraitTime, { reducedMotion: reduced(), out: aliasHeadLook });

    if (player?.visibleModel) {
      player.poseForCinematic(venusPos, stage.facingYaw, delta, true, walking, {
        resetIdle: Boolean(cut),
        walkBubble: walking,
        walkTimeScale: 0.72,
        gumAudio: true,
        gumPopLead: true,
        casualChew: false,
        headLook: aliasHeadLook,
      });
    }

    const portraitH = measureVenusPortraitBounds(cut);

    // Three-quarter portrait tracking her stride in the center of the frame.
    const portraitYaw = stage.facingYaw + (40 * Math.PI / 180);
    const distance = portraitH * 0.64;
    const targetY = venusPortraitTopY - portraitH * 0.25;
    const camY = targetY - portraitH * 0.066;

    const fov = 30;

    desiredTarget.set(
      venusPortraitAnchor.x,
      targetY,
      venusPortraitAnchor.z,
    );
    desiredCam.set(
      venusPortraitAnchor.x + Math.sin(portraitYaw) * distance,
      camY,
      venusPortraitAnchor.z + Math.cos(portraitYaw) * distance,
    );

    street?.setCinematicSightline?.(desiredCam, venusPos, 2.2);
    setCameraFov(fov);
    applyCamera(desiredCam, desiredTarget, delta, Boolean(cut || walking), fov);
  }

  function setBriefingReveal(count) {
    if (!active || mode !== 'briefing') return;
    const next = Math.min(briefingSlots.length, Math.max(0, Math.floor(Number(count) || 0)));
    const firstNew = briefingRevealCount;
    for (let i = briefingRevealCount; i < next; i++) {
      briefingSlots[i].enteredAt = briefingTime + (i - firstNew) * 0.62;
    }
    briefingRevealCount = next;
  }

  function frameBriefingCamera() {
    const vp = typeof viewport === 'function' ? viewport() : null;
    const aspect = Math.max(0.5, Math.min(2.4, (vp?.width || 1280) / (vp?.height || 720)));
    const narrow = aspect < 1;
    const spacing = narrow ? 3.3 : 5.1;
    const span = Math.max(0, briefingSlots.length - 1) * spacing;
    const centerX = (briefingSlots[0]?.x ?? briefingVenusPos.x) + span * 0.5;
    const lateralShift = narrow ? 0 : 11.5;
    const halfWidthNeeded = narrow ? span * 0.72 + 3 : lateralShift + span * 0.55 + 3;
    const baseDistance = Math.max(narrow ? 39 : 42, halfWidthNeeded / (Math.tan(briefingFov * Math.PI / 360) * aspect * 0.77));
    const h = Number.isFinite(player?.height) && player.height > 0 ? player.height : 11;
    const extraBikeSize = Math.max(0, (briefingBikeUnit ?? h) - h);
    briefingTarget.set(centerX - lateralShift, briefingVenusPos.y + h * (narrow ? 0.88 : 0.56) + extraBikeSize * .85, briefingVenusPos.z);
    const distance = baseDistance + extraBikeSize * 2.5;
    // From ahead of the first bike, the approach shows its front and flank together.
    // Ease toward a more open view of both riders as they reach Venus.
    const passAngle = briefingBikes.length
      ? lerp(.49, .35, reduced() ? 1 : smoothstep(2, 6, briefingTime))
      : 0;
    briefingCamera.set(briefingTarget.x + Math.tan(passAngle) * distance,
      briefingVenusPos.y + h * .82 + extraBikeSize * .85, briefingVenusPos.z + distance);
    camera?.clearViewOffset?.();
    setCameraFov(briefingFov);
    camera.position.copy(briefingCamera);
    controls?.target?.copy(briefingTarget);
    camera.lookAt(briefingTarget);
    camera.updateMatrixWorld?.();
    cameraSeeded = true;
  }

  function clearBriefingBikes() {
    player?.clearBriefingRidePose?.();
    briefingVenusBike = null;
    pendingBriefingHandoff = null;
    for (const group of briefingBikes) {
      if (!group.exited) {
        group.audio?.stop();
        group.bike?.dispose();
      }
      group.exited = true;
    }
    briefingBikes = [];
  }

  function revealBriefingName(slot, position, width, height) {
    if (!briefingNameCuePlayed && typeof window !== 'undefined' && !reduced()) {
      briefingNameCuePlayed = true;
      window.dispatchEvent(new CustomEvent('venus-cinematic-text-cue', {
        detail: { cue: 'beneficiaries', owner: 'funding' },
      }));
    }
    slot.label ??= typeof document !== 'undefined'
      ? document.querySelector(`.fund-mission-name[data-member-id="${slot.id}"]`)
      : null;
    if (!slot.label) return;
    briefingLabelPosition.copy(position).project(camera);
    const onscreen = Math.abs(briefingLabelPosition.x) < 1 && Math.abs(briefingLabelPosition.y) < 1;
    if (!onscreen) {
      delete slot.label.dataset.visible;
      return;
    }
    slot.label.style.left = `${(briefingLabelPosition.x + 1) * width * .5}px`;
    slot.label.style.top = `${(1 - briefingLabelPosition.y) * height * .5}px`;
    slot.label.dataset.visible = 'true';
  }

  function updateBriefingMembers(delta, departuresOnly = false) {
    const ensemble = resolveEnsemble();
    const h = Number.isFinite(player?.height) && player.height > 0 ? player.height : 11;
    const vp = typeof viewport === 'function' ? viewport() : null;
    const width = vp?.width || 1280, height = vp?.height || 720;
    const leader = briefingSlots.find(slot => slot.id === 'sb2-venus');
    const venusRiding = briefingVenusBike && !briefingVenusBike.venusDismounted && !briefingVenusBike.exited;
    if (!departuresOnly && !venusRiding) {
      if (leader && briefingTime >= leader.enteredAt) {
        const elapsed = briefingTime - leader.enteredAt, walking = !briefingVenusBike?.venusDismounted && !reduced() && elapsed < .85;
        const x = leader.x - (walking ? 5 * (1 - clamp01(elapsed / .85)) : 0);
        const y = ground + (street?.elevation?.(slotPosScratch.set(x, ground, leader.z)) ?? 0);
        leader.position ??= vec();
        leader.position.set(x, y, leader.z);
        leader.yaw = reduced() ? Math.PI : lerp(Math.PI / 2, Math.PI, smoothstep(.65, 1.15, elapsed));
        player?.poseForCinematic?.(leader.position, leader.yaw, delta, true, walking, { walkIdleFade: true });
        if (!walking || elapsed >= BRIEFING_NAME_DELAY) {
          revealBriefingName(leader, slotPosScratch.set(x, y + h * .08, leader.z), width, height);
        }
      } else player?.poseForCinematic?.(briefingVenusPos, Math.PI, delta, Boolean(briefingVenusBike?.venusDismounted), false);
    } else if (!departuresOnly && !briefingVenusBike.active) {
      player?.poseForCinematic?.(briefingVenusPos, Math.PI, delta, false, false);
    }

    const multiBike = briefingBikes.length > 1;
    const scale = Number.isFinite(street?.scale) && street.scale > 0 ? street.scale : 6.5;
    const entranceZ = Number.isFinite(street?.entranceZ) ? street.entranceZ : -11;
    const streetVehicles = Array.isArray(street?.vehicles) ? street.vehicles : [];

    // Sample a briefing bike's live world pose, including any active street traffic lane offset.
    const evalGroupPose = (grp, travel) => {
      const s = sampleBriefingBikePath(grp.path, travel);
      const offsetX = s.inStreet ? (grp.streetOffsetX ?? 0) : 0;
      return {
        x: s.x + offsetX,
        z: s.z,
        yaw: s.yaw,
        curvature: s.curvature,
        inTurn: s.inTurn,
        inStreet: Boolean(s.inStreet),
        streetDist: s.streetDist ?? 0,
        unit: grp.bike?.unit ?? h,
      };
    };

    const overlapsStreetTraffic = (bx, bz, byaw, unit, margin = .25 * scale) => {
      const bHalfW = unit * .44;
      const bHalfL = unit * 1.18;
      for (const v of streetVehicles) {
        if (!v || v.remove || v.extractionBike) continue;
        const vx = v.x * scale;
        const vz = (entranceZ - v.z) * scale;
        const vHalfW = (Number.isFinite(v.width) ? v.width : 1.7) * .5 * scale;
        const vHalfL = (Number.isFinite(v.length) ? v.length : 4.2) * .5 * scale;
        if (obbsOverlap2D(bx, bz, byaw, bHalfW, bHalfL, vx, vz, -(v.a || 0), vHalfW, vHalfL, margin)) {
          return true;
        }
      }
      return false;
    };

    const isOccludedBehindVehicle = (bx, by, bz, unit) => {
      if (!camera?.position || !streetVehicles.length) return false;
      const camX = camera.position.x, camY = camera.position.y, camZ = camera.position.z;
      const dzTotal = bz - camZ;
      if (Math.abs(dzTotal) < 1e-3) return false;
      const bHalfW = unit * .42;
      const bHalfL = unit * 1.10;
      const riderTopY = by + unit * 1.15;
      for (const v of streetVehicles) {
        if (!v || v.remove || v.extractionBike) continue;
        const vx = v.x * scale;
        const vz = (entranceZ - v.z) * scale;
        const vHalfW = (Number.isFinite(v.width) ? v.width : 1.7) * .5 * scale;
        const vHalfL = (Number.isFinite(v.length) ? v.length : 4.2) * .5 * scale;
        // Vehicle must sit strictly between the camera and the motorcycle.
        const t = (vz - camZ) / dzTotal;
        if (t <= .06 || t >= .95) continue;
        if ((camZ - vz) < vHalfL + scale * .3 || (vz - bz) < vHalfL + bHalfL * .35) continue;
        const vSpanX = Math.abs(Math.cos(v.a || 0)) * vHalfW + Math.abs(Math.sin(v.a || 0)) * vHalfL;
        const vTopY = ground + ((v.type === 'bus' ? 2.2 : 1.98) * scale);
        const leftAtV = camX + ((bx - bHalfW) - camX) * t;
        const rightAtV = camX + ((bx + bHalfW) - camX) * t;
        const topAtV = camY + (riderTopY - camY) * t;
        if (leftAtV >= vx - vSpanX && rightAtV <= vx + vSpanX && topAtV <= vTopY) {
          return true;
        }
      }
      return false;
    };

    for (const group of briefingBikes) {
      const { slots, direction, lane } = group;
      if (group.exited || (departuresOnly && !group.active)) continue;
      if (!group.bike && !departuresOnly && briefingMembersReady &&
          slots.some(slot => briefingTime >= slot.enteredAt)) {
        const bike = briefingMotorcycle.create(THREE, slots.length + Number(group === briefingVenusBike), briefingBikeUnit ?? h, lane);
        group.bike = bike;
        // Keep the bikes on the camera side of standing Venus with disjoint twin U-turn corridors.
        const stopZ = briefingVenusPos.z + h * (.52 + lane * .48);
        group.z = stopZ;
        const aspect = Math.max(.5, Math.min(2.4, width / height));
        const horizontalHalfFov = Math.atan(Math.tan(briefingFov * Math.PI / 360) * aspect);
        const cameraAngle = Math.atan2(briefingTarget.x - briefingCamera.x, briefingCamera.z - briefingTarget.z);
        const edgeX = (side, zAt = stopZ) => briefingCamera.x + (briefingCamera.z - zAt) *
          Math.tan(cameraAngle + side * horizontalHalfFov);
        const alignedEdgeX = (side, zAt = stopZ) => briefingCamera.x + side * (briefingCamera.z - zAt) *
          Math.tan(briefingFov * Math.PI / 360) * aspect;
        const padding = bike.extent + h * .3;
        const stopX = multiBike
          ? (leader?.x ?? briefingVenusPos.x) + (direction > 0 ? bike.unit * 1.85 : -bike.unit * 2.45)
          : (leader?.x ?? briefingVenusPos.x) + direction * bike.unit * (.90 + lane * .15);
        group.stopX = stopX;
        // Dramatic steep 180-degree U-turn entry right in front of the camera before stopping beside Venus.
        const maxRadius = multiBike ? bike.unit * .52 : bike.unit * .70;
        const minRadius = multiBike ? bike.unit * .46 : bike.unit * .48;
        const radius = Math.max(minRadius, Math.min(maxRadius, (briefingCamera.z - stopZ) * .24));
        const rollIn = bike.unit * (multiBike ? .75 : 1.05);
        const turnCenterX = stopX - direction * rollIn;
        const turnCenterZ = stopZ + radius;
        const entryZ = stopZ + radius * 2;
        const frustumEntryEdge = edgeX(direction, entryZ);
        const alignedEntryEdge = alignedEdgeX(direction, entryZ);
        const offscreenEdge = direction > 0
          ? Math.max(frustumEntryEdge, alignedEntryEdge)
          : Math.min(frustumEntryEdge, alignedEntryEdge);
        const entryStartX = offscreenEdge + direction * padding;
        const entryLen = Math.max(bike.unit * 1.2, direction * (entryStartX - turnCenterX));
        const turnLen = Math.PI * radius;
        const approachLength = entryLen + turnLen + rollIn;

        const archX = 0;
        const archZ = entranceZ * scale;
        const archDz = Math.max(bike.unit * 1.5, stopZ - archZ);
        let archCurve = null;
        let streetExitZ = archZ;
        if (group.exitThroughArch) {
          const leadIn = direction < 0
            ? Math.max(bike.unit * 1.1, Math.abs(stopX - archX) * .58)
            : bike.unit * .95;
          archCurve = buildCubicBezierPath(
            { x: stopX, z: stopZ },
            { x: stopX + direction * leadIn, z: stopZ },
            { x: archX, z: archZ + archDz * .52 },
            { x: archX, z: archZ },
          );
          // Minimum depth inside Igùn Street before considering disappearance (far dark/fog check runs past this).
          streetExitZ = archZ - Math.max(75, 11 * scale);
        }
        group.path = {
          direction,
          stopX,
          stopZ,
          radius,
          turnCenterX,
          turnCenterZ,
          entryZ,
          entryStartX: turnCenterX + direction * entryLen,
          entryLen,
          turnLen,
          approachLength,
          exitThroughArch: Boolean(group.exitThroughArch),
          archX,
          archZ,
          archCurve,
          streetExitZ,
        };
        group.start = reduced() ? stopX : group.path.entryStartX;
        group.end = edgeX(direction, stopZ) + direction * padding;
        group.travel = reduced() ? approachLength : 0;
        group.bank = 0;
        group.speed = 0;
        group.streetOffsetX = 0;
        group.streetLatVel = 0;
        const initialPose = evalGroupPose(group, group.travel);
        group.pose = initialPose;
        const position = { x: initialPose.x, y: ground + (street?.elevation?.({ x: initialPose.x, z: initialPose.z }) ?? 0), z: initialPose.z };
        bike.move(position.x, position.y, position.z, initialPose.yaw, group.travel, 0);
        world?.add?.(bike.root);
        const token = briefingToken;
        Promise.allSettled(slots.map(slot => ensemble.activateMember(slot.id, { position, yaw: initialPose.yaw, animation: 'idle', form: 'B' }))).then(results => {
          if (token !== briefingToken || mode !== 'briefing' || results.some((result, index) =>
            result.status === 'rejected' || !result.value?.setMotorcyclePose?.(briefingMotorcycle.pose, bike.seats[index], bike.unit))) {
            slots.forEach(slot => ensemble.deactivateMember?.(slot.id));
            if (!group.exited) bike.dispose();
            group.exited = true;
            return;
          }
          slots.forEach((slot, index) => {
            const member = results[index].value;
            slot.member = member;
          });
          group.active = true;
          bike.root.visible = true;
        });
      }
      if (!group.active) continue;
      const bikePath = group.path;
      const bike = group.bike;
      const topSpeed = BRIEFING_BIKE_SPEED * Math.max(1, bike.unit / h);
      const brakeDistance = topSpeed * .75;
      const remaining = Math.max(0, bikePath.approachLength - group.travel);
      const currentPose = evalGroupPose(group, group.travel);
      let desiredSpeed = 0;
      let glance = 0;
      let steppingApproach = false;
      if (reduced()) {
        glance = 1;
      } else if (remaining > .001) {
        steppingApproach = true;
        const stageSpeed = currentPose.inTurn
          ? topSpeed * 1.05
          : (group.travel < bikePath.entryLen ? topSpeed * 1.48 : topSpeed * 1.05);
        desiredSpeed = stageSpeed * Math.sqrt(Math.min(1, remaining / brakeDistance));
        glance = .65 * (1 - smoothstep(0, brakeDistance, remaining));
      } else {
        group.greetingTime = (group.greetingTime ?? 0) + delta;
        const departureTime = Math.max(0, group.greetingTime - BRIEFING_BIKE_GREETING_SECONDS);
        let exitSpeed = topSpeed;
        if (bikePath.exitThroughArch) {
          // Accelerate naturally down Igùn Street once through the arch so the bike rides into the dark.
          const straightBoost = currentPose.inStreet
            ? lerp(1.32, 2.35, smoothstep(0, bike.unit * 2.5, currentPose.streetDist))
            : 1.32;
          exitSpeed = topSpeed * straightBoost;
        }
        desiredSpeed = exitSpeed * smoothstep(0, .85, departureTime);
        glance = lerp(.65, 1, smoothstep(0, .28, group.greetingTime)) *
          (1 - smoothstep(0, .55, departureTime));
      }

      // Live swept-OBB collision avoidance between briefing motorcycles: prevents bikes from
      // ever crossing into each other during twin U-turns, stops, or departures.
      let speed = desiredSpeed;
      if (!reduced() && speed > 1e-4) {
        const unit = bike.unit;
        for (const other of briefingBikes) {
          if (other === group || !other.active || other.exited || !other.bike || !other.path) continue;
          const otherPose = other.pose ?? evalGroupPose(other, other.travel);
          const otherSpeed = other.speed ?? 0;
          const otherStopped = otherSpeed < .5 && Math.abs(other.path.approachLength - other.travel) <= .05;
          const iHavePriority = !otherStopped && (
            (currentPose.inTurn && !otherPose.inTurn) ||
            (currentPose.inTurn === otherPose.inTurn && group.lane < other.lane)
          );
          const lookDistances = iHavePriority
            ? [.20, .60]
            : [.20, .60, 1.10, 1.65, 2.30, 3.00];
          const timeHorizons = iHavePriority ? [0] : [0, .25, .55, .85];
          const checkMargin = unit * (iHavePriority ? .12 : .22);
          let conflictDist = Infinity;
          for (const mult of lookDistances) {
            const probeDist = mult * unit;
            const probeTravel = steppingApproach
              ? Math.min(bikePath.approachLength, group.travel + probeDist)
              : group.travel + probeDist;
            const probePose = evalGroupPose(group, probeTravel);
            let hit = false;
            for (const horizon of timeHorizons) {
              const otherPredTravel = other.travel + otherSpeed * horizon;
              const otherPred = horizon === 0 ? otherPose : evalGroupPose(other, otherPredTravel);
              if (briefingBikesOverlap(probePose, otherPred, checkMargin)) {
                hit = true;
                break;
              }
            }
            if (hit) {
              conflictDist = probeDist;
              break;
            }
          }
          if (conflictDist < Infinity) {
            const safeGap = Math.max(0, conflictDist - unit * .55);
            const yieldCap = safeGap <= .01 ? 0 : Math.sqrt(safeGap * topSpeed * 1.45);
            speed = Math.min(speed, yieldCap);
          }
        }
        // Hard OBB contact guard: never step into penetration against any other briefing motorcycle.
        const stepLen = steppingApproach ? Math.min(remaining, delta * speed) : delta * speed;
        if (stepLen > 1e-5) {
          const candPose = evalGroupPose(group, group.travel + stepLen);
          for (const other of briefingBikes) {
            if (other === group || !other.active || other.exited || !other.bike || !other.path) continue;
            const otherPose = other.pose ?? evalGroupPose(other, other.travel);
            if (briefingBikesOverlap(candPose, otherPose, bike.unit * .12)) {
              speed = 0;
              break;
            }
          }
        }
      }

      // Smoothly weave around street buses/kekes when riding northward inside Igùn Street.
      let laneYawAdjust = 0;
      let laneBankAdjust = 0;
      if (!reduced() && currentPose.inStreet && streetVehicles.length) {
        const curX = bikePath.archX + (group.streetOffsetX ?? 0);
        const curZ = currentPose.z;
        const lookAhead = Math.max(bike.unit * 5.0, speed * 2.2);
        const corridorBlocked = (targetX, backPad = 0) => {
          for (let d = -backPad; d <= lookAhead; d += bike.unit * .65) {
            if (overlapsStreetTraffic(targetX, curZ - d, Math.PI, bike.unit, .28 * scale)) return true;
          }
          return false;
        };
        let desiredOffset = group.streetOffsetX ?? 0;
        const aheadBlocked = corridorBlocked(curX, 0);
        if (aheadBlocked) {
          const laneCandidates = [0, -2.15 * scale, 2.15 * scale, -3.15 * scale, 3.15 * scale, -3.85 * scale, 3.85 * scale]
            .sort((a, b) => Math.abs(a - curX) - Math.abs(b - curX));
          const openLane = laneCandidates.find(lx => !corridorBlocked(lx, bike.unit * .5));
          if (openLane !== undefined) {
            desiredOffset = openLane - bikePath.archX;
          }
          // Ease forward speed while steering laterally out of an imminent vehicle bumper.
          if (overlapsStreetTraffic(curX, curZ - Math.max(bike.unit * 1.6, speed * .65), Math.PI, bike.unit, .22 * scale)) {
            speed = Math.min(speed, topSpeed * .35);
          }
        } else {
          // Gently recenter toward open roadway once fully past the vehicle alongside us.
          if (!corridorBlocked(bikePath.archX, bike.unit * 1.35)) desiredOffset = 0;
        }
        const prevOffset = group.streetOffsetX ?? 0;
        const diff = desiredOffset - prevOffset;
        const maxLatSpeed = Math.max(22, speed * .65);
        const stepLat = Math.max(-maxLatSpeed * delta, Math.min(maxLatSpeed * delta, diff));
        const nextOffset = prevOffset + stepLat;
        const candX = bikePath.archX + nextOffset;
        if (!overlapsStreetTraffic(candX, curZ - delta * speed, Math.PI, bike.unit, .14 * scale)) {
          group.streetOffsetX = nextOffset;
        } else if (!overlapsStreetTraffic(candX, curZ, Math.PI, bike.unit, .10 * scale)) {
          // Brake forward motion while still allowing the lateral weave around a close vehicle.
          group.streetOffsetX = nextOffset;
          speed = 0;
        } else if (overlapsStreetTraffic(curX, curZ - delta * speed, Math.PI, bike.unit, .12 * scale)) {
          speed = 0;
        }
        const appliedLat = (group.streetOffsetX ?? 0) - prevOffset;
        const latVel = delta > 1e-4 ? appliedLat / delta : 0;
        group.streetLatVel = lerp(group.streetLatVel ?? 0, latVel, 1 - Math.exp(-8 * delta));
        if (speed > 1) {
          laneYawAdjust = Math.atan2(group.streetLatVel, -speed) - Math.PI;
          laneYawAdjust = Math.atan2(Math.sin(laneYawAdjust), Math.cos(laneYawAdjust));
          laneBankAdjust = Math.max(-.34, Math.min(.34, -group.streetLatVel / Math.max(12, speed) * .55));
        }
      }

      if (!reduced()) {
        if (steppingApproach) group.travel += Math.min(remaining, delta * speed);
        else group.travel += delta * speed;
      }
      group.speed = speed;

      const poseSample = evalGroupPose(group, group.travel);
      const x = poseSample.x, z = poseSample.z;
      const y = ground + (street?.elevation?.({ x, z }) ?? 0);
      const yaw = poseSample.yaw + laneYawAdjust;
      group.pose = { x, z, yaw, inTurn: poseSample.inTurn, inStreet: poseSample.inStreet, unit: bike.unit };
      const speedFactor = Math.min(1, speed / Math.max(1, topSpeed * .52));
      const rawBank = poseSample.inTurn
        ? -poseSample.curvature * bikePath.radius * .62 * speedFactor
        : -poseSample.curvature * bikePath.radius * .55 * speedFactor + laneBankAdjust;
      const targetBank = Math.max(-.62, Math.min(.62, rawBank));
      group.bank = reduced() ? 0 : lerp(group.bank ?? 0, targetBank, 1 - Math.exp(-10 * delta));
      const bank = Math.abs(group.bank) < 1e-4 ? 0 : group.bank;
      const pastArchStraight = bikePath.exitThroughArch && poseSample.inStreet && z < bikePath.archZ - bike.extent * 1.5;
      const passedSideExit = !bikePath.exitThroughArch && group.travel > bikePath.approachLength && (x - group.end) * direction >= 0;
      let shouldDispose = false;
      if (pastArchStraight) {
        // Keep the northward Igùn Street motorcycle visible until it rides deep into the dark fog,
        // passes fully behind a taller street vehicle, or leaves the viewer's camera perspective.
        const camX = camera?.position?.x ?? 0;
        const camY = camera?.position?.y ?? 0;
        const camZ = camera?.position?.z ?? 0;
        const distFromCam = Math.hypot(x - camX, y - camY, z - camZ);
        const rawFogFar = world?.fog?.far ?? world?.parent?.fog?.far;
        const darkHorizon = Number.isFinite(rawFogFar) && rawFogFar > 0
          ? rawFogFar + 12
          : Math.max(240, 31 * scale);
        const northStreetEnd = bikePath.archZ - Math.max(600, 120 * scale);
        const vanishedInDark = (z <= bikePath.streetExitZ && distFromCam >= darkHorizon) || z <= northStreetEnd;
        const hiddenBehindTraffic = isOccludedBehindVehicle(x, y, z, bike.unit);
        let outOfView = false;
        if (z <= bikePath.streetExitZ && typeof briefingLabelPosition.project === 'function') {
          const projected = briefingLabelPosition.set(x, y + h * .45, z);
          projected.project(camera);
          outOfView = Math.abs(projected.x) > 1.35 || Math.abs(projected.y) > 1.4 || projected.z < -1 || projected.z > 1;
        }
        shouldDispose = vanishedInDark || hiddenBehindTraffic || outOfView;
      } else if (passedSideExit) {
        let remainsInView = false;
        if (typeof briefingLabelPosition.project === 'function') {
          const projected = briefingLabelPosition.set(x, y + h * .45, z);
          projected.project(camera);
          remainsInView = Math.abs(projected.x) < 1.4 &&
            Math.abs(projected.y) < 1.45 && projected.z > -1 && projected.z < 1;
        }
        shouldDispose = !remainsInView;
      }
      if (shouldDispose) {
        group.exited = true;
        group.audio?.stop();
        bike.dispose();
        for (const slot of slots) {
          if (slot.label) delete slot.label.dataset.visible;
          ensemble?.deactivateMember?.(slot.id);
        }
        continue;
      }
      bike.move(x, y, z, yaw, group.travel, bank);
      if (!reduced()) {
        group.audio ??= createBriefingBikeAudio?.();
        group.audio?.update(x, y + bike.unit * .45, z, speed / topSpeed);
      }
      if (group === briefingVenusBike && !group.venusDismounted) {
        const fit = bike.seats[slots.length];
        const elapsed = group.greetingTime ?? 0;
        const dismount = reduced() ? 1 : smoothstep(BRIEFING_DISMOUNT_START,
          BRIEFING_DISMOUNT_START + BRIEFING_DISMOUNT_DURATION, elapsed);
        const standX = leader?.x ?? briefingVenusPos.x;
        const standZ = leader?.z ?? briefingVenusPos.z;
        const standY = ground + (street?.elevation?.({ x: standX, z: standZ }) ?? 0);
        const stand = slotPosScratch.set(standX, standY, standZ);
        const ride = briefingRiderPosition.set(x, y, z).lerp(stand, dismount);
        const rideYaw = lerpAngle(yaw, Math.PI, dismount);
        if (dismount >= 1 || !player.poseForBriefingMotorcycle(ride, rideYaw, briefingMotorcycle.pose, fit, bike.unit, dismount, bank, delta, bike.root)) {
          group.venusDismounted = true;
          player.poseForCinematic?.(stand, Math.PI, 0, true, false);
          if (leader) {
            leader.position ??= vec();
            leader.position.copy(stand);
            leader.yaw = Math.PI;
          }
        } else if (!departuresOnly && leader && briefingTime >= leader.enteredAt) {
          revealBriefingName(leader, briefingGazeTarget.set(
            x + Math.sin(yaw) * fit.seat[2] * bike.unit,
            y + h * .15,
            z + Math.cos(yaw) * fit.seat[2] * bike.unit,
          ), width, height);
        }
      }
      const venus = leader?.position ?? briefingVenusPos;
      briefingGazeTarget.set(venus.x, venus.y + h * 1.7, venus.z);
      slots.forEach((slot, index) => {
        slot.member.setPosition(x, y, z);
        slot.member.setRotationY?.(yaw, bank);
        slot.member.lookFromMotorcycle?.(briefingGazeTarget, glance);
        if (!departuresOnly && briefingTime >= slot.enteredAt) {
          const [,, seatZ] = bike.seats[index].seat;
          revealBriefingName(slot, slotPosScratch.set(
            x + Math.sin(yaw) * seatZ * bike.unit,
            y + h * .15,
            z + Math.cos(yaw) * seatZ * bike.unit,
          ), width, height);
        }
      });
    }
    if (briefingMembersReady && (!departuresOnly || active)) ensemble?.update?.(delta);
  }

  function evaluateBriefing(delta) {
    if (bronzeMesh) bronzeMesh.visible = false;
    frameBriefingCamera();
    updateBriefingMembers(delta);
    street?.setCinematicSightline?.(briefingCamera, briefingTarget, 1.25);

    return {
      shot: 7,
      phase: 'briefing',
      subshot: briefingRevealCount >= briefingSlots.length ? 'settled' : 'reveal',
      time: briefingTime,
      actProgress: clamp01(briefingTime / BRIEFING_TOTAL_SECONDS),
      zoomProgress: 1,
      statementOpacity: 0,
      decisionReady: false,
      replayComplete: false,
      ambience: 0.82,
      heelEmphasis: 1,
      settled: briefingRevealCount >= briefingSlots.length,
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
    const rawT = handoffDuration > 0 ? clamp01(handoffTime / handoffDuration) : 1;
    const settle = smoothstep(0, 1, rawT);
    const targetPose = resolveGameplayPose();
    smoothCam.copy(handoffStartCam).lerp(targetPose.position, settle);
    smoothTarget.copy(handoffStartTarget).lerp(targetPose.target, settle);
    setCameraFov(lerp(handoffStartFov, targetPose.fov ?? 52.97, settle));
    camera.position.copy(smoothCam);
    controls?.target?.copy(smoothTarget);
    camera.lookAt(smoothTarget);
    camera.updateMatrixWorld?.();
    const venusSlot = briefingSlots.find(slot => slot.id === 'sb2-venus' && slot.position);
    if (venusSlot) {
      slotPosScratch.copy(venusSlot.position).lerp(briefingVenusPos, settle);
      const handoffYaw = lerp(venusSlot.yaw, Math.PI, settle);
      player?.poseForCinematic?.(slotPosScratch, handoffYaw, delta, true, settle < 1);
    } else {
      player?.poseForCinematic?.(briefingVenusPos, Math.PI, delta, settle > 0.35, false);
    }
    advanceBriefingDepartures(delta);
    resolveEnsemble()?.update?.(delta);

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
      ++briefingToken;
      keepRidingMembers();
      player?.poseForCinematic?.(briefingVenusPos, Math.PI, 0, true, false);
      const done = handoffCallback;
      handoffCallback = null;
      done?.();
    }
    return snap;
  }

  function keepRidingMembers() {
    const ensemble = resolveEnsemble();
    for (const slot of briefingSlots) if (slot.label) delete slot.label.dataset.visible;
    briefingBikes = briefingBikes.filter(group => {
      if (group.active && !group.exited && !reduced()) return true;
      if (group.active && !group.exited) {
        for (const slot of group.slots) ensemble?.deactivateMember?.(slot.id);
      }
      if (!group.exited) {
        group.audio?.stop();
        group.bike?.dispose();
      }
      group.exited = true;
      return false;
    });
    briefingSlots = [];
    if (!briefingBikes.length) ensemble?.deactivateAll?.();
  }

  function advanceBriefingDepartures(delta) {
    if (!briefingBikes.some(group => group.active && !group.exited)) return;
    updateBriefingMembers(Math.min(delta, .1), true);
    briefingBikes = briefingBikes.filter(group => !group.exited);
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
    if (briefingSlots.length || briefingBikes.length) {
      ++briefingToken;
      clearBriefingBikes();
      resolveEnsemble()?.deactivateAll?.();
      briefingSlots = [];
    }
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

  function beginBriefing({ beneficiaryIds = [] } = {}) {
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
    clearBriefingBikes();
    ++briefingToken;
    briefingRevealCount = 0;
    briefingMembersReady = false;
    briefingBikeUnit = null;
    briefingNameCuePlayed = false;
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

    const selected = new Set(beneficiaryIds);
    const ids = BRIEFING_MEMBER_IDS.filter(id => selected.has(id));
    if (!ids.length) ids.push('sb2-venus');
    const vp = typeof viewport === 'function' ? viewport() : null;
    const aspect = (vp?.width || 1280) / (vp?.height || 720);
    const spacing = aspect < 1 ? 3.3 : 5.1;
    const span = (ids.length - 1) * spacing;
    briefingSlots = ids.map((id, index) => {
      const x = wx - span * 0.65 + index * spacing;
      return { id, x, z: wz - (index % 2) * 3.2,
        enteredAt: NaN, position: null, label: null };
    });
    const riders = briefingSlots.filter(slot => slot.id !== 'sb2-venus');
    if (briefingMotorcycle) {
      const ridesWithVenus = ids.length > 1 && typeof player?.poseForBriefingMotorcycle === 'function';
      for (let i = 0; i < riders.length;) {
        const lane = briefingBikes.length;
        const carriesVenus = ridesWithVenus && lane === 0;
        const count = briefingMotorcycle.capacity - Number(carriesVenus);
        const group = { slots: riders.slice(i, i + count), lane, direction: lane % 2 ? -1 : 1, travel: 0, exitThroughArch: false };
        briefingBikes.push(group);
        if (carriesVenus) briefingVenusBike = group;
        i += count;
      }
      if (briefingBikes.length > 0) {
        // Route the solo bike — or the arch-facing second bike in twin-bike briefings — north through the Igùn Street arch.
        briefingBikes[briefingBikes.length - 1].exitThroughArch = true;
      }
    }
    const token = briefingToken;
    Promise.resolve(resolveEnsemble()?.ensureMembers?.(ids.filter(id => id !== 'sb2-venus'), 'B'))
      .then(members => {
        if (token !== briefingToken || mode !== 'briefing') return;
        const length = briefingBikes.length ? members?.[0]?.getMotorcycleLegLength?.() : null;
        // The inspector fits the chassis to a rider with a .82-unit hip-to-ankle length.
        if (Number.isFinite(length) && length > 0) briefingBikeUnit = length / .82;
        briefingMembersReady = true;
      })
      .catch(() => {});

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
    if (briefingVenusBike && !briefingVenusBike.venusDismounted && !briefingVenusBike.exited && !reduced()) {
      pendingBriefingHandoff = { onComplete, deadline: briefingTime + 5 };
      return lastSnapshot;
    }
    mode = 'handoff';
    for (const slot of briefingSlots) if (slot.label) delete slot.label.dataset.visible;
    handoffTime = 0;
    handoffDone = false;
    handoffDuration = reduced() ? 0 : 1.15;
    handoffCallback = typeof onComplete === 'function' ? onComplete : null;
    handoffStartCam.copy(camera?.position ?? smoothCam);
    handoffStartTarget.copy(controls?.target ?? smoothTarget);
    handoffStartFov = Number.isFinite(camera?.fov) ? camera.fov : 52.97;
    player?.prepareBriefingHandoffCamera?.();
    camera?.clearViewOffset?.();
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

    if (mode === 'briefing') {
      briefingTime += delta;
      const snap = evaluateBriefing(delta);
      if (pendingBriefingHandoff && (briefingVenusBike.venusDismounted ||
          briefingVenusBike.exited || briefingTime >= pendingBriefingHandoff.deadline)) {
        const { onComplete } = pendingBriefingHandoff;
        pendingBriefingHandoff = null;
        if (!briefingVenusBike.venusDismounted) {
          briefingVenusBike.exited = true;
          briefingVenusBike.audio?.stop();
          briefingVenusBike.bike?.dispose();
          for (const slot of briefingVenusBike.slots) resolveEnsemble()?.deactivateMember?.(slot.id);
          player?.clearBriefingRidePose?.();
        }
        return beginHandoff(onComplete);
      }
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
    if (!active && !bronzeMesh && !briefingSlots.length && !briefingBikes.length) {
      pendingHandoff?.();
      return;
    }
    active = false;
    ++briefingToken;
    if (preservePose && !restoreGameplay && (mode === 'briefing' || mode === 'handoff')) {
      keepRidingMembers();
    } else {
      briefingSlots = [];
      clearBriefingBikes();
      hideAdditionalSisterhoodActors();
    }
    mode = 'intro';
    cameraSeeded = false;
    disposeBronzeProp();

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
    beginBriefing,
    setBriefingReveal,
    beginHandoff,
    advanceBriefingDepartures,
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
