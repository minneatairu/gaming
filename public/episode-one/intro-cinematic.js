export const INTRO_TIMING = {
  openingDuration: 10.0,
  statementFadeStart: 4.5,
  statementFadeEnd: 5.4,
  zoomStart: 5.2,
  zoomEnd: 10.0,
  venusStart: 10.0,
  venusDuration: 10.8,
  bronzeStart: 20.8,
  bronzeDuration: 7.6,
  decisionStart: 28.4,
  decisionSettleDuration: 2.2,
  decisionSettledAt: 30.6,
};

const BRIEFING_ORBIT_SECONDS = 4.2;
const BRIEFING_PULLBACK_START = 3.0;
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
    venusStart,
    bronzeStart,
    decisionStart,
    decisionSettledAt,
  } = INTRO_TIMING;

  if (safeTime < openingDuration) {
    const zoomRaw = clamp01((safeTime - zoomStart) / (zoomEnd - zoomStart));
    const zoomProgress = easeInOutCubic(zoomRaw);
    const statementOpacity = safeTime < 0.45
      ? smoothstep(0, 0.45, safeTime)
      : 1 - smoothstep(INTRO_TIMING.statementFadeStart, INTRO_TIMING.statementFadeEnd, safeTime);
    return {
      phase: 'opening',
      subshot: zoomRaw > 0 ? 'zoom' : 'year',
      time: safeTime,
      actProgress: clamp01(safeTime / openingDuration),
      zoomProgress,
      statementOpacity,
      decisionReady: false,
      replayComplete: false,
      ambience: lerp(0.06, 1.0, smoothstep(zoomStart - 0.3, zoomEnd, safeTime)),
      heelEmphasis: 1,
    };
  }

  if (safeTime < bronzeStart) {
    const local = safeTime - venusStart;
    const actProgress = clamp01(local / INTRO_TIMING.venusDuration);
    let subshot = 'heels';
    if (local >= 8.3) subshot = 'face';
    else if (local >= 5.6) subshot = 'editorial';
    else if (local >= 2.9) subshot = 'stride';
    const heelEmphasis = subshot === 'heels' ? 1.85 : subshot === 'stride' ? 1.55 : 1.32;
    return {
      phase: 'venus',
      subshot,
      time: safeTime,
      actProgress,
      zoomProgress: 1,
      statementOpacity: 0,
      decisionReady: false,
      replayComplete: false,
      ambience: lerp(0.82, 0.56, smoothstep(0, 1.4, local)),
      heelEmphasis,
    };
  }

  if (safeTime < decisionStart) {
    const local = safeTime - bronzeStart;
    const actProgress = clamp01(local / INTRO_TIMING.bronzeDuration);
    return {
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

  const local = safeTime - decisionStart;
  const settleProgress = easeOutCubic(clamp01(local / INTRO_TIMING.decisionSettleDuration));
  return {
    phase: 'decision',
    subshot: settleProgress >= 1 ? 'hold' : 'settle',
    time: safeTime,
    actProgress: settleProgress,
    zoomProgress: 1,
    statementOpacity: 0,
    decisionReady: !replay && safeTime >= decisionStart + 0.65,
    replayComplete: replay && safeTime >= decisionStart + 0.25,
    ambience: 0.72,
    heelEmphasis: 1,
    settled: safeTime >= decisionSettledAt,
  };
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
  onState = () => {},
  onEnter = () => {},
  onExit = () => {},
} = {}) {
  const vec = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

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

  const venusPos = vec();
  const prevVenusPos = vec();
  const briefingVenusPos = vec();
  let briefingGate = { x: 0, z: -11 };
  let briefingSideBias = 1;
  const desiredCam = vec();
  const desiredTarget = vec();
  const smoothCam = vec();
  const smoothTarget = vec();
  const handoffStartCam = vec();
  const handoffStartTarget = vec();
  let handoffStartFov = 50;
  let handoffStartBriefingTime = 0;
  const facePos = vec();
  let cameraSeeded = false;

  // Temporary showcase Benin Bronze golden ball matching fund-pickups.js appearance.
  let bronzeMesh = null;
  let bronzeGeometry = null;
  let bronzeMaterial = null;
  let bronzeAnchor = vec(14, ground + 2.1, -118);
  let bronzeStreetSide = 1;

  // Saved state for Replay Intro restoration.
  let savedGameplay = null;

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

  function applyCamera(camPos, targetPos, delta, hardCut = false) {
    const safePos = camPos.clone();
    // Clamp camera height cleanly above street pavement.
    const floorClearance = ground + 1.15;
    if (safePos.y < floorClearance) safePos.y = floorClearance;

    // Prevent walls or stalls from clipping between target and camera.
    const clearance = street?.cinematicCamera?.(targetPos, safePos);
    if (typeof clearance === 'number' && clearance < 0.99) {
      const clamped = Math.max(0.42, clearance);
      safePos.lerpVectors
        ? safePos.lerpVectors(targetPos, safePos, clamped)
        : safePos.copy(targetPos).lerp(safePos, clamped);
      if (safePos.y < floorClearance) safePos.y = floorClearance;
    }

    if (hardCut || !cameraSeeded || reduced() || delta <= 0) {
      smoothCam.copy(safePos);
      smoothTarget.copy(targetPos);
      cameraSeeded = true;
    } else {
      const rate = 1 - Math.exp(-8.5 * Math.min(delta, 0.1));
      smoothCam.lerp(safePos, rate);
      smoothTarget.lerp(targetPos, rate);
    }

    camera.position.copy(smoothCam);
    controls?.target?.copy(smoothTarget);
    camera.lookAt(smoothTarget);
    camera.updateMatrixWorld?.();
  }

  function worldScaleRatio() {
    return (Number.isFinite(street?.scale) && street.scale > 0 ? street.scale : 6.5) / 6.5;
  }

  function venusStartZ() {
    return -32 * worldScaleRatio();
  }

  function venusWalkSpeed() {
    // Smooth editorial runway pace along Igùn Street.
    const base = Number.isFinite(player?.walkSpeed) && player.walkSpeed > 0 ? player.walkSpeed : 8.6;
    return Math.min(Math.max(base * 0.62, 5.2), 7.4);
  }

  function venusDecisionPoint() {
    const z = -44 * worldScaleRatio();
    const x = 0;
    const lift = street?.elevation?.({ x, z }) ?? 0;
    return vec(x, ground + lift, z);
  }

  function poseVenusForOpening(localT, delta) {
    const startZ = venusStartZ();
    // Pre-position Venus walking gently ahead near the zoom handoff so she is already striding
    // smoothly as the 0 portal sweeps past the viewport edges!
    const walkOffset = Math.max(0, localT - INTRO_TIMING.zoomStart) * (venusWalkSpeed() * 0.45);
    const nominal = vec(0, ground, startZ - walkOffset);
    nominal.y = ground + (street?.elevation?.(nominal) ?? 0);
    const dodged = street?.cinematicAvoidVehicle?.(nominal, Math.PI, prevVenusPos, false) ?? nominal;
    venusPos.set(dodged.x, ground + (street?.elevation?.(dodged) ?? 0), dodged.z);
    prevVenusPos.copy(venusPos);
    const walking = localT >= INTRO_TIMING.zoomStart - 0.5;
    if (player?.visibleModel) {
      player.poseForCinematic(venusPos, Math.PI, delta, true, walking);
    }
  }

  function evaluateOpening(snapshot, delta) {
    if (bronzeMesh) bronzeMesh.visible = false;
    poseVenusForOpening(snapshot.time, delta);

    const zt = snapshot.zoomProgress;
    const s = worldScaleRatio();
    // Vista point looking down sunlit Igùn Street through the 0 counter.
    const vistaCam = vec(
      lerp(-2.2, 0.0, smoothstep(0, 0.55, snapshot.actProgress)) * s,
      ground + 11.2 * s,
      lerp(8, -8, smoothstep(0, 0.55, snapshot.actProgress)) * s,
    );
    const vistaTarget = vec(0, ground + 6.5 * s, -145 * s);

    // Exact handoff camera matching Act 2 Shot 2A (low-angle heels close-up).
    const handoffCam = vec(venusPos.x - 4.2, venusPos.y + 1.65, venusPos.z - 5.2);
    const handoffTarget = vec(venusPos.x, venusPos.y + 1.35, venusPos.z);

    desiredCam.copy(vistaCam).lerp(handoffCam, zt);
    desiredTarget.copy(vistaTarget).lerp(handoffTarget, zt);

    setCameraFov(lerp(48, 39, zt));
    applyCamera(desiredCam, desiredTarget, delta, !cameraSeeded);
  }

  function evaluateVenus(snapshot, delta, cut) {
    if (bronzeMesh) bronzeMesh.visible = false;
    const local = snapshot.time - INTRO_TIMING.venusStart;
    const zoomWalkDistance = (INTRO_TIMING.zoomEnd - INTRO_TIMING.zoomStart) * (venusWalkSpeed() * 0.45);
    const travel = zoomWalkDistance + local * venusWalkSpeed();
    const nominal = vec(0, ground, venusStartZ() - travel);
    nominal.y = ground + (street?.elevation?.(nominal) ?? 0);
    const dodged = street?.cinematicAvoidVehicle?.(nominal, Math.PI, prevVenusPos, false) ?? nominal;
    const vx = Number.isFinite(dodged.x) ? dodged.x : 0;
    const vz = Number.isFinite(dodged.z) ? dodged.z : nominal.z;
    const headingYaw = prevVenusPos.distanceTo(vec(vx, ground, vz)) > 0.01
      ? Math.atan2(vx - prevVenusPos.x, vz - prevVenusPos.z)
      : Math.PI;
    venusPos.set(vx, ground + (street?.elevation?.({ x: vx, z: vz }) ?? 0), vz);
    prevVenusPos.copy(venusPos);

    if (player?.visibleModel) {
      player.poseForCinematic(venusPos, headingYaw, delta, true, true);
    }

    const h = Number.isFinite(player?.height) && player.height > 0 ? player.height : 11;
    const openSide = venusPos.x >= 0 ? -1 : 1;

    if (snapshot.subshot === 'heels') {
      // Shot 2A (0.0s–2.9s): Low-angle fashion close-up tracking heels & ankles against pavement.
      const st = clamp01(local / 2.9);
      desiredCam.set(
        venusPos.x + openSide * lerp(4.2, 4.9, st),
        venusPos.y + lerp(1.65, 2.05, st),
        venusPos.z + lerp(-5.2, -2.6, st),
      );
      desiredTarget.set(
        venusPos.x,
        venusPos.y + lerp(1.35, 2.15, st),
        venusPos.z - 0.6,
      );
      setCameraFov(39);
      applyCamera(desiredCam, desiredTarget, delta, false);
      return;
    }

    if (snapshot.subshot === 'stride') {
      // Shot 2B (2.9s–5.6s): Low upward fashion sweep across calves, knees & confident stride.
      const st = clamp01((local - 2.9) / 2.7);
      desiredCam.set(
        venusPos.x + openSide * lerp(6.8, 8.6, st),
        venusPos.y + lerp(2.6, 5.2, st),
        venusPos.z + lerp(-4.8, -6.2, st),
      );
      desiredTarget.set(
        venusPos.x,
        venusPos.y + lerp(h * 0.28, h * 0.54, st),
        venusPos.z - 0.5,
      );
      setCameraFov(40);
      applyCamera(desiredCam, desiredTarget, delta, cut);
      return;
    }

    if (snapshot.subshot === 'editorial') {
      // Shot 2C (5.6s–8.3s): Side 3/4 fashion editorial glide revealing torso, arms & silhouette.
      const st = clamp01((local - 5.6) / 2.7);
      desiredCam.set(
        venusPos.x - openSide * lerp(9.2, 11.4, st),
        venusPos.y + lerp(h * 0.58, h * 0.72, st),
        venusPos.z + lerp(-5.4, -9.2, st),
      );
      desiredTarget.set(
        venusPos.x,
        venusPos.y + lerp(h * 0.56, h * 0.68, st),
        venusPos.z - 0.4,
      );
      setCameraFov(42);
      applyCamera(desiredCam, desiredTarget, delta, cut);
      return;
    }

    // Shot 2D (8.3s–10.8s): Front-quarter fashion portrait reveal of face, sunglasses & full attitude.
    const st = clamp01((local - 8.3) / 2.5);
    if (typeof player?.facePosition === 'function') {
      player.facePosition(facePos);
    } else {
      facePos.set(venusPos.x, venusPos.y + h * 0.82, venusPos.z);
    }
    desiredCam.set(
      venusPos.x + openSide * lerp(4.8, 7.6, st),
      facePos.y + lerp(0.5, 0.85, st),
      venusPos.z - lerp(11.6, 15.2, st),
    );
    desiredTarget.set(
      venusPos.x,
      lerp(facePos.y - 0.35, venusPos.y + h * 0.64, st),
      venusPos.z,
    );
    setCameraFov(40);
    applyCamera(desiredCam, desiredTarget, delta, cut);
  }

  function evaluateBronze(snapshot, delta, cut) {
    ensureBronzeProp();
    if (bronzeMesh) {
      bronzeMesh.visible = true;
      const bob = Math.sin(snapshot.time * 1.45) * 0.14;
      bronzeMesh.position.set(bronzeAnchor.x, bronzeAnchor.y + bob, bronzeAnchor.z);
      bronzeMesh.rotation.y = snapshot.time * 0.35;
    }

    // Keep Venus paused/out of the bronze close-up frame.
    if (player?.visibleModel) {
      player.poseForCinematic(venusPos, Math.PI, 0, false, false);
    }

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
    // Offset focus slightly toward the left side of screen so the golden sphere sits cleanly
    // in the right-of-center focal area, keeping left/lower-left kinetic copy unobstructed.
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

  function evaluateDecision(snapshot, delta, cut) {
    if (bronzeMesh) bronzeMesh.visible = false;
    const anchor = venusDecisionPoint();
    venusPos.copy(anchor);
    prevVenusPos.copy(anchor);

    // Venus stands facing the camera (+Z -> yaw = 0) with her live idle breathing animation.
    if (player?.visibleModel) {
      player.poseForCinematic(venusPos, 0, delta, true, false);
    }

    const h = Number.isFinite(player?.height) && player.height > 0 ? player.height : 11;
    const st = snapshot.actProgress; // 0 -> 1 over decisionSettleDuration, then holds at 1 forever!

    desiredCam.set(
      venusPos.x + lerp(-1.8, 0.0, st),
      venusPos.y + lerp(h * 0.58, h * 0.60, st),
      venusPos.z + lerp(19.5, 24.5, st),
    );
    desiredTarget.set(
      venusPos.x,
      venusPos.y + h * 0.56,
      venusPos.z,
    );

    setCameraFov(44);
    applyCamera(desiredCam, desiredTarget, delta, cut);
  }

  function resolveBriefingSideBias(gate) {
    // Keep camera on the open lateral side relative to the parked collection vehicle (~localX 3.45)
    // and prefer the side with unobstructed clearance from walls/stalls.
    const scale = Number.isFinite(street?.scale) && street.scale > 0 ? street.scale : 6.5;
    const entranceZ = Number.isFinite(street?.entranceZ) ? street.entranceZ : -11;
    const preferred = gate.x >= 3.45 ? 1 : -1;
    const candidates = [preferred, -preferred];
    const targetWorld = vec(
      gate.x * 0.44 * scale,
      ground + 1.85 * scale,
      (entranceZ - (gate.z + 11.5)) * scale,
    );
    let bestSide = preferred;
    let bestScore = -Infinity;
    for (const side of candidates) {
      const camLocalX = side > 0 ? Math.min(7.8, gate.x + 2.3) : Math.max(-2.2, gate.x - 2.1);
      const camLocalZ = gate.z - 5.4;
      const camWorld = vec(camLocalX * scale, ground + 2.75 * scale, (entranceZ - camLocalZ) * scale);
      const clearance = typeof street?.cinematicCamera === 'function'
        ? street.cinematicCamera(targetWorld, camWorld)
        : 1;
      // Penalize lines of sight that pass close to the parked collection vehicle at local (3.45, -5.0).
      const midX = (camLocalX + gate.x) * 0.5;
      const midZ = (camLocalZ + gate.z) * 0.5;
      const collectorDist = Math.hypot(midX - 3.45, midZ + 5.0);
      const score = clearance * 2 + Math.min(collectorDist, 5) * 0.35 + (side === preferred ? 0.25 : 0);
      if (score > bestScore) {
        bestScore = score;
        bestSide = side;
      }
    }
    return bestSide;
  }

  function applyBriefingOrbitAt(orbitTime) {
    const targetPose = resolveGameplayPose();
    const targetFov = targetPose.fov ?? 52.97;
    const clampedTime = reduced() ? BRIEFING_TOTAL_SECONDS : Math.max(0, orbitTime);

    let orbit = 1;
    let pullback = 1;
    let settle = 1;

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

      orbit = smoothstep(0, BRIEFING_ORBIT_SECONDS, clampedTime);
      pullback = smoothstep(BRIEFING_PULLBACK_START, BRIEFING_TOTAL_SECONDS, clampedTime);
      settle = smoothstep(0.35, 1, pullback);

      const angle = endAngle + Math.PI * 2 * orbit;
      const closeRadius = Math.min(BRIEFING_ORBIT_CLOSE_RADIUS, endHorizontalRadius);
      const orbitRadius = lerp(closeRadius, endHorizontalRadius, pullback);
      const targetY = lerp(h * 0.35, endTargetOffsetY, orbit);
      const camY = targetY + lerp(h * 0.22, endCamOffsetY - endTargetOffsetY, orbit);

      desiredTarget.set(briefingVenusPos.x, briefingVenusPos.y + targetY, briefingVenusPos.z);
      desiredCam.set(
        briefingVenusPos.x + Math.sin(angle) * orbitRadius,
        briefingVenusPos.y + camY,
        briefingVenusPos.z + Math.cos(angle) * orbitRadius,
      );

      if (pullback < 1 && typeof street?.cinematicCamera === 'function') {
        const clearance = street.cinematicCamera(desiredTarget, desiredCam);
        if (typeof clearance === 'number' && clearance < 0.99) {
          const pull = lerp(Math.max(0.35, clearance), 1, settle);
          desiredCam.lerpVectors(desiredTarget, desiredCam, pull);
        }
      }

      desiredCam.lerp(targetPose.position, settle);
      desiredTarget.lerp(targetPose.target, settle);

      smoothCam.copy(desiredCam);
      smoothTarget.copy(desiredTarget);
    }

    setCameraFov(targetFov);

    const vp = typeof viewport === 'function' ? viewport() : null;
    if (settle > 1e-4 && vp && vp.width > 0 && vp.height > 0 && typeof camera?.setViewOffset === 'function') {
      camera.setViewOffset(vp.width, vp.height, 0, -vp.height * 0.1 * settle, vp.width, vp.height);
    } else {
      camera?.clearViewOffset?.();
    }

    camera.position.copy(smoothCam);
    controls?.target?.copy(smoothTarget);
    camera.lookAt(smoothTarget);
    camera.updateMatrixWorld?.();
    cameraSeeded = true;

    return { orbit, pullback, settle };
  }

  function evaluateBriefing(delta) {
    if (bronzeMesh) bronzeMesh.visible = false;
    if (player?.visibleModel) {
      player.poseForCinematic(briefingVenusPos, Math.PI, delta, true, false);
    }

    const { pullback } = applyBriefingOrbitAt(briefingTime);
    street?.setCinematicSightline?.(smoothCam, briefingVenusPos, 1.25);

    return {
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
    cameraSeeded = false;
    lastPhase = '';
    lastSubshot = '';
    prevVenusPos.set(0, ground, venusStartZ());
    venusPos.copy(prevVenusPos);
    player?.clearInput?.();
    if (controls) controls.enabled = false;
    camera?.clearViewOffset?.();
    onEnter({ replay: replayMode });

    const snap = computeIntroSnapshot(0, { replay: replayMode });
    evaluateOpening(snap, 0);
    lastPhase = snap.phase;
    lastSubshot = snap.subshot;
    emit(snap);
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

    briefingSideBias = resolveBriefingSideBias(briefingGate);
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

    // During Replay Intro, hold cleanly at the end of Act 3 (after "Repatriation is unconditional.")
    // or transition to replayComplete without initiating decision/gameplay.
    const snap = computeIntroSnapshot(time, { replay: replayMode });
    const phaseChanged = snap.phase !== lastPhase;
    const subshotChanged = snap.subshot !== lastSubshot;
    const hardCut = phaseChanged && !(lastPhase === 'opening' && snap.phase === 'venus')
      || (snap.phase === 'venus' && subshotChanged && snap.subshot !== 'heels');

    if (snap.phase === 'opening') {
      evaluateOpening(snap, delta);
    } else if (snap.phase === 'venus') {
      evaluateVenus(snap, delta, hardCut);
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
    beginHandoff,
    update,
    skipToDecision,
    stop,
    get active() { return active; },
    get replay() { return replayMode; },
    get time() { return time; },
    get phase() { return lastSnapshot.phase; },
    get subshot() { return lastSnapshot.subshot; },
    get ambience() { return active ? lastSnapshot.ambience : 1; },
    get heelEmphasis() { return active ? lastSnapshot.heelEmphasis : 1; },
    get snapshot() { return lastSnapshot; },
  };
}
