// Context-aware procedural head and neck tracking for Venus.
// Operates additively on top of Venus's existing skeletal animations (idle/walk/hop)
// using her existing neck.x -> head.x (or neck -> head) rig bones, without affecting
// player movement, camera orientation, or scripted cinematics.

export const HEAD_TRACKING_CONFIG = Object.freeze({
  awarenessRange: 42,
  closeThreatRange: 24,
  immediateRange: 16,
  sideMinYaw: 0.42, // ~24 deg
  behindMinYaw: 2.12, // ~121 deg
  maxSideYaw: 1.02, // ~58 deg combined neck + head
  maxOverShoulderYaw: 1.26, // ~72 deg combined neck + head
  maxSingleBoneYaw: 0.78, // ~45 deg fallback when no neck bone exists
  maxPitchUp: -0.24, // ~-14 deg
  maxPitchDown: 0.34, // ~+19.5 deg
  maxRoll: 0.075, // ~4.3 deg subtle posture tilt
  neckYawShare: 0.38,
  neckPitchShare: 0.35,
  turnLambda: 5.4,
  returnLambda: 3.7,
  maxYawSpeed: 2.55, // rad/s cap prevents rapid snaps
  maxPitchSpeed: 1.55, // rad/s cap
  maxRollSpeed: 0.9,
});

function clamp(value, lo, hi) {
  return Math.max(lo, Math.min(hi, value));
}

function cleanBoneName(name) {
  return String(name || '').replace(/[^a-z0-9]/gi, '').toLowerCase();
}

function moveToward(current, target, maxDelta) {
  const diff = target - current;
  if (Math.abs(diff) <= maxDelta) return target;
  return current + Math.sign(diff) * maxDelta;
}

/**
 * Audits a character rig to locate Venus's head and neck bones.
 * Prefers the exact parent neck bone of the resolved head bone so multi-armature
 * assets (e.g., Quadruped Q) always bind a matching neck -> head chain.
 */
export function resolveHeadNeckBones(model, preferredHeadBone = null) {
  let headBone = preferredHeadBone || null;
  let fallbackNeck = null;
  let fallbackChest = null;

  if (model && typeof model.traverse === 'function') {
    model.traverse(node => {
      if (!node?.isBone) return;
      const clean = cleanBoneName(node.name);
      if (!headBone) {
        if (/^(?:mixamorig\d*|def|bip01)?headx$/.test(clean)) headBone = node;
        else if (/^(?:mixamorig\d*|def|bip01)?head$/.test(clean)) headBone = node;
      } else if (
        !preferredHeadBone &&
        !/headx$/.test(cleanBoneName(headBone.name)) &&
        /^(?:mixamorig\d*|def|bip01)?headx$/.test(clean)
      ) {
        headBone = node;
      }
      if (!fallbackNeck) {
        if (/^(?:mixamorig\d*|def|bip01)?neckx$/.test(clean)) fallbackNeck = node;
        else if (/^(?:mixamorig\d*|def|bip01)?neck(?:0?1)?$/.test(clean)) fallbackNeck = node;
      } else if (
        !/neckx$/.test(cleanBoneName(fallbackNeck.name)) &&
        /^(?:mixamorig\d*|def|bip01)?neckx$/.test(clean)
      ) {
        fallbackNeck = node;
      }
      if (!fallbackChest) {
        if (/^(?:mixamorig\d*|def|bip01)?(?:spine0?3x|upperchest|chest)$/.test(clean)) fallbackChest = node;
        else if (/^(?:mixamorig\d*|def|bip01)?spine0?2x?$/.test(clean)) fallbackChest = node;
      } else if (
        !/spine0?3x$/.test(cleanBoneName(fallbackChest.name)) &&
        /^(?:mixamorig\d*|def|bip01)?spine0?3x$/.test(clean)
      ) {
        fallbackChest = node;
      }
    });
  }

  let neckBone = null;
  if (headBone?.parent?.isBone && /neck/i.test(headBone.parent.name || '')) {
    neckBone = headBone.parent;
  } else if (fallbackNeck && fallbackNeck !== headBone) {
    neckBone = fallbackNeck;
  }

  let chestBone = null;
  if (neckBone?.parent?.isBone && /spine|chest/i.test(neckBone.parent.name || '')) {
    chestBone = neckBone.parent;
  } else if (fallbackChest && fallbackChest !== headBone && fallbackChest !== neckBone) {
    chestBone = fallbackChest;
  }

  return { headBone, neckBone, chestBone };
}

/**
 * Checks whether an AnimationClip keyframes rotation on a specific bone.
 */
export function clipTargetsBoneRotation(clip, boneName) {
  if (!clip || !Array.isArray(clip.tracks) || !boneName) return false;
  const exact = `${boneName}.quaternion`;
  const dotSuffix = `.${exact}`;
  for (const track of clip.tracks) {
    const name = track?.name;
    if (!name) continue;
    if (name === exact || name.endsWith(dotSuffix)) return true;
  }
  return false;
}

/**
 * Creates a procedural context-aware head/neck look-at controller for Venus.
 * Reuses live CUPID guard arrays and encirclement state without per-frame allocations.
 */
// How she poses at a mirror: until this second, turned by, tipped by, tilted by.
const VANITY_POSES = [
  [1.6, 0, 0, 0], [3.4, 0.3, 0.02, 0.07], [5.2, -0.3, 0.02, -0.07], [6.8, 0.06, -0.1, 0.04],
  [8.2, 0, 0.12, -0.05], [9.5, 0, 0, 0.03],
];

export function createVenusHeadTracker({ THREE, random = Math.random, config = {} } = {}) {
  const cfg = { ...HEAD_TRACKING_CONFIG, ...config };

  // Pre-allocated math scratch objects (zero GC in render loop).
  const rootWorldQuat = new THREE.Quaternion();
  const rootWorldQuatInv = new THREE.Quaternion();
  const parentWorldQuat = new THREE.Quaternion();
  const parentWorldQuatInv = new THREE.Quaternion();
  const worldDeltaQuat = new THREE.Quaternion();
  const localDeltaQuat = new THREE.Quaternion();
  const additiveEuler = new THREE.Euler(0, 0, 0, 'YXZ');
  const headWorldPos = new THREE.Vector3();

  // Reusable candidate pool (typical CUPID count is 4-10).
  const candidatePool = [];
  let candidateCount = 0;

  let mode = 'idle'; // 'idle' | 'glancing' | 'returning'
  let activeGuardId = null;
  let lastGuardId = null;
  let activeContext = 'none'; // 'none' | 'side' | 'behind' | 'surrounded' | 'front'
  let holdTimer = 0;
  let pauseTimer = 0.45;
  let cooldownSinceGlance = 0;
  let shoulderBias = 1;

  // Current smoothed combined angles (radians) in Venus character space.
  let currentYaw = 0;
  let ambientClock = 0, ambientUntil = 0, nextAmbientCheck = 0;
  let ambientTarget = null;
  let vanityTime = 0, glancedMirror = null, glanceAgainAt = 0, glanceUntil = 0;
  const recentAmbient = new Map();
  let currentPitch = 0;
  let currentRoll = 0;
  let targetYaw = 0;
  let targetPitch = 0;
  let targetRoll = 0;

  // Track last applied bone deltas so rigs without keyframed head/neck/chest tracks never drift.
  let appliedToHead = null;
  let appliedToNeck = null;
  let appliedToChest = null;
  const lastHeadDelta = new THREE.Quaternion();
  const lastNeckDelta = new THREE.Quaternion();
  const lastChestDelta = new THREE.Quaternion();
  const undoQuat = new THREE.Quaternion();

  function randRange(min, max) {
    const raw = random();
    const r = Number.isFinite(raw) ? clamp(raw, 0, 1) : 0.5;
    return min + (max - min) * r;
  }

  // Clear procedural rotations before another animation layer samples the rig.
  function restorePose() {
    for (const [bone, delta] of [[appliedToHead, lastHeadDelta], [appliedToNeck, lastNeckDelta], [appliedToChest, lastChestDelta]]) {
      if (bone) bone.quaternion.premultiply(undoQuat.copy(delta).invert());
      delta.identity();
    }
    appliedToHead = appliedToNeck = appliedToChest = null;
  }

  function reset({ immediate = true } = {}) {
    mode = 'idle';
    ambientTarget = null;
    nextAmbientCheck = ambientClock + .6;
    activeGuardId = null;
    lastGuardId = null;
    activeContext = 'none';
    holdTimer = 0;
    pauseTimer = 0.45;
    cooldownSinceGlance = 0;
    targetYaw = 0;
    targetPitch = 0;
    targetRoll = 0;
    if (immediate) {
      currentYaw = 0;
      currentPitch = 0;
      currentRoll = 0;
      appliedToHead = null;
      appliedToNeck = null;
      appliedToChest = null;
      lastHeadDelta.identity();
      lastNeckDelta.identity();
      lastChestDelta.identity();
    }
  }

  function nextCandidateSlot() {
    if (candidateCount >= candidatePool.length) {
      candidatePool.push({
        id: null,
        dist: 0,
        relYaw: 0,
        relPitch: 0,
        sector: 'front',
        approaching: false,
        encircling: false,
        score: 0,
      });
    }
    return candidatePool[candidateCount++];
  }

  function evaluateCandidates({
    guards,
    venusPos,
    venusYaw,
    venusEyeY,
    encircled = false,
  }) {
    candidateCount = 0;
    if (!Array.isArray(guards) || !guards.length || !venusPos) {
      return { closeCount: 0, urgentCandidate: null, closest: null };
    }

    const fwdX = Math.sin(venusYaw);
    const fwdZ = Math.cos(venusYaw);
    // Right-handed Y-up: up(0,1,0) x fwd(sin,0,cos) = (cos, 0, -sin) = Venus's left.
    const leftX = Math.cos(venusYaw);
    const leftZ = -Math.sin(venusYaw);

    let closeCount = 0;
    let urgentCandidate = null;
    let closest = null;

    for (let i = 0; i < guards.length; i++) {
      const g = guards[i];
      if (!g || !g.model || !g.model.visible) continue;
      if (g.state === 'hidden' || g.state === 'waiting') continue;
      const gp = g.model.position;
      if (!gp) continue;

      const dx = gp.x - venusPos.x;
      const dz = gp.z - venusPos.z;
      const dist = Math.hypot(dx, dz);
      if (dist > cfg.awarenessRange || dist < 0.05) continue;

      const fwdDot = dx * fwdX + dz * fwdZ;
      const leftDot = dx * leftX + dz * leftZ;
      const relYaw = Math.atan2(leftDot, fwdDot);
      const absYaw = Math.abs(relYaw);

      let sector = 'front';
      if (absYaw > cfg.behindMinYaw) sector = 'behind';
      else if (absYaw > cfg.sideMinYaw) sector = 'side';

      let approaching = false;
      if (g.previousPosition) {
        const prevDist = Math.hypot(g.previousPosition.x - venusPos.x, g.previousPosition.z - venusPos.z);
        approaching = prevDist - dist > 0.015;
      }

      const guardEyeY = gp.y + (Number.isFinite(g.bodyHeight) && g.bodyHeight > 0 ? g.bodyHeight * 0.82 : 6.0);
      // Positive X rotation tilts head downward in +Z-forward Y-up space.
      const relPitch = Math.atan2(venusEyeY - guardEyeY, Math.max(dist, 3.0));

      const proximity = clamp(1 - dist / cfg.awarenessRange, 0, 1);
      let score = proximity * proximity * 1.4;
      const isEncircling = Boolean(g.encircling || g.encirclementManaged);
      if (isEncircling) score += 0.42;
      if (approaching) score += 0.34;
      if (sector === 'side') score += 0.22;
      else if (sector === 'front' && dist <= cfg.closeThreatRange) score += 0.28;
      else if (sector === 'behind' && (approaching || isEncircling || dist <= cfg.closeThreatRange)) score += 0.14;

      const slot = nextCandidateSlot();
      slot.id = g.id ?? i;
      slot.dist = dist;
      slot.relYaw = relYaw;
      slot.relPitch = relPitch;
      slot.sector = sector;
      slot.approaching = approaching;
      slot.encircling = isEncircling;
      slot.score = score;

      if (dist <= cfg.closeThreatRange) {
        closeCount++;
        if (sector !== 'behind' && (dist <= cfg.immediateRange || approaching)) {
          if (!urgentCandidate || dist < urgentCandidate.dist) {
            urgentCandidate = slot;
          }
        }
      }

      if (!closest || dist < closest.dist) {
        closest = slot;
      }
    }

    if (encircled && candidateCount > 0) {
      closeCount = Math.max(closeCount, candidateCount);
    }

    return { closeCount, urgentCandidate, closest };
  }

  function findCandidateById(id) {
    if (id === null || id === undefined) return null;
    for (let i = 0; i < candidateCount; i++) {
      if (candidatePool[i].id === id) return candidatePool[i];
    }
    return null;
  }

  function pickNextTarget({ surrounded, avoidId = null }) {
    let best = null;
    let bestScore = -Infinity;
    let fallback = null;
    let fallbackScore = -Infinity;

    for (let i = 0; i < candidateCount; i++) {
      const c = candidatePool[i];
      // Ignore passive distant CUPIDs far behind Venus when she is not being pursued or surrounded.
      if (!surrounded && c.sector === 'behind' && !c.approaching && !c.encircling && c.dist > cfg.closeThreatRange) {
        continue;
      }
      // Slight preference against glancing at the exact same CUPID twice when surrounded.
      if (c.score > fallbackScore) {
        fallback = c;
        fallbackScore = c.score;
      }
      if (avoidId !== null && c.id === avoidId) continue;
      if (c.score > bestScore) {
        best = c;
        bestScore = c.score;
      }
    }

    return best || fallback;
  }

  function computeAnglesForCandidate(candidate, context, hasNeck) {
    if (!candidate) return { yaw: 0, pitch: 0, roll: 0 };

    const yawLimit = hasNeck
      ? (context === 'behind' ? cfg.maxOverShoulderYaw : cfg.maxSideYaw)
      : cfg.maxSingleBoneYaw;

    let desiredYaw;
    if (context === 'behind') {
      // Over-the-shoulder glance: turn toward the side the pursuing CUPID leans toward.
      const sign = Math.abs(Math.sin(candidate.relYaw)) > 0.16
        ? Math.sign(candidate.relYaw)
        : shoulderBias;
      desiredYaw = sign * yawLimit;
    } else {
      desiredYaw = clamp(candidate.relYaw, -yawLimit, yawLimit);
    }

    const desiredPitch = clamp(candidate.relPitch * 0.65, cfg.maxPitchUp, cfg.maxPitchDown);
    // Subtle natural counter-tilt during stronger side / over-the-shoulder glances.
    const yawRatio = clamp(desiredYaw / Math.max(0.01, yawLimit), -1, 1);
    const desiredRoll = -yawRatio * cfg.maxRoll * (context === 'behind' ? 1.0 : 0.6);

    return { yaw: desiredYaw, pitch: desiredPitch, roll: desiredRoll };
  }

  function applyBoneRotation(bone, yaw, pitch, roll, isAnimated, lastDeltaRef, prevBoneRef) {
    if (!bone || !bone.parent) return null;

    // If the active clip does NOT keyframe this bone's rotation, undo our prior frame's delta first.
    if (!isAnimated && prevBoneRef === bone) {
      undoQuat.copy(lastDeltaRef).invert();
      bone.quaternion.premultiply(undoQuat);
      bone.updateMatrixWorld(false);
    }

    if (Math.abs(yaw) < 1e-4 && Math.abs(pitch) < 1e-4 && Math.abs(roll) < 1e-4) {
      lastDeltaRef.identity();
      return bone;
    }

    additiveEuler.set(pitch, yaw, roll, 'YXZ');
    // Character-root space additive rotation transformed cleanly into world space.
    worldDeltaQuat.setFromEuler(additiveEuler);
    worldDeltaQuat.premultiply(rootWorldQuat).multiply(rootWorldQuatInv);

    // Transform world-space delta into bone.parent's local space so premultiply works on any rig orientation.
    bone.parent.getWorldQuaternion(parentWorldQuat);
    parentWorldQuatInv.copy(parentWorldQuat).invert();
    localDeltaQuat.copy(parentWorldQuatInv).multiply(worldDeltaQuat).multiply(parentWorldQuat);

    bone.quaternion.premultiply(localDeltaQuat);
    bone.updateMatrixWorld(false);

    lastDeltaRef.copy(localDeltaQuat);
    return bone;
  }

  function update({
    delta = 0,
    enabled = true,
    reducedMotion = false,
    root,
    headBone,
    neckBone = null,
    headAnimated = true,
    neckAnimated = true,
    venusPos,
    venusYaw = 0,
    venusHeight = 11,
    guards = [],
    getAmbientTargets,
    mirror = null,
    notice = null,
    gaze = null,
    standing = false,
    running = false,
    seated = false,
    encircled = false,
    harassing = false,
  }) {
    if (!root || !headBone) {
      return { mode: 'idle', context: 'none', targetId: null, yaw: 0, pitch: 0, roll: 0 };
    }

    const dt = Math.max(0, Math.min(Number.isFinite(delta) ? delta : 0, 0.1));
    const hasNeck = Boolean(neckBone && neckBone !== headBone);

    // Update world matrices once so bone parent transforms & eye height reflect the current animation frame.
    root.updateMatrixWorld(true);
    root.getWorldQuaternion(rootWorldQuat);
    rootWorldQuatInv.copy(rootWorldQuat).invert();
    headBone.getWorldPosition(headWorldPos);
    const venusEyeY = Number.isFinite(headWorldPos.y)
      ? headWorldPos.y + venusHeight * 0.04
      : (venusPos?.y ?? 0) + venusHeight * 0.86;

    if (!enabled) {
      mode = 'returning';
      activeGuardId = null;
      activeContext = 'none';
      targetYaw = 0;
      targetPitch = 0;
      targetRoll = 0;
    } else {
      const { closeCount, urgentCandidate } = evaluateCandidates({
        guards,
        venusPos,
        venusYaw,
        venusEyeY,
        encircled,
      });

      const surrounded = Boolean(encircled || closeCount >= 2);
      cooldownSinceGlance += dt;

      if (candidateCount === 0) {
        if (mode === 'glancing') {
          mode = 'returning';
          activeGuardId = null;
          activeContext = 'none';
        }
        targetYaw = 0;
        targetPitch = 0;
        targetRoll = 0;
      } else if (mode === 'glancing') {
        const current = findCandidateById(activeGuardId);
        holdTimer -= dt;
        if (!current || holdTimer <= 0) {
          lastGuardId = activeGuardId;
          activeGuardId = null;
          cooldownSinceGlance = 0;

          if (surrounded && candidateCount >= 2) {
            // Brief natural beat before shifting gaze to another surrounding CUPID.
            mode = 'idle';
            activeContext = 'surrounded';
            pauseTimer = randRange(0.28, 0.65);
            targetYaw = currentYaw * 0.35;
            targetPitch = 0;
            targetRoll = 0;
          } else {
            mode = 'returning';
            const wasBehind = activeContext === 'behind';
            activeContext = 'none';
            pauseTimer = wasBehind
              ? randRange(1.75, 3.25)
              : (harassing ? randRange(0.75, 1.45) : randRange(1.05, 2.2));
            targetYaw = 0;
            targetPitch = 0;
            targetRoll = 0;
          }
        } else {
          // Gently track the chosen CUPID while holding the glance (respecting anatomical limits).
          const desired = computeAnglesForCandidate(current, activeContext, hasNeck);
          const motionScale = reducedMotion ? 0.55 : 1;
          targetYaw = desired.yaw * motionScale;
          targetPitch = desired.pitch * motionScale;
          targetRoll = desired.roll * motionScale;
        }
      } else {
        if (mode === 'returning' && Math.abs(currentYaw) < 0.025 && Math.abs(currentPitch) < 0.025) {
          mode = 'idle';
        }

        if (mode === 'idle') {
          pauseTimer -= dt;
          // Only allow an urgent side/front interrupt for a *different* newly approaching CUPID
          // so Venus always takes a natural forward pause before glancing at the same CUPID again.
          const allowUrgentInterrupt = Boolean(
            urgentCandidate &&
            urgentCandidate.id !== lastGuardId &&
            cooldownSinceGlance >= 0.55
          );
          if (pauseTimer <= 0 || allowUrgentInterrupt) {
            const avoidId = surrounded && candidateCount >= 2 ? lastGuardId : null;
            const picked = pickNextTarget({ surrounded, avoidId });
            if (picked) {
              activeGuardId = picked.id;
              if (surrounded) {
                activeContext = picked.sector === 'behind' ? 'behind' : 'surrounded';
              } else if (picked.sector === 'behind') {
                activeContext = 'behind';
                shoulderBias = -shoulderBias;
              } else if (picked.sector === 'side') {
                activeContext = 'side';
              } else {
                activeContext = 'front';
              }

              mode = 'glancing';
              holdTimer = activeContext === 'behind'
                ? randRange(0.68, 1.12)
                : activeContext === 'surrounded'
                  ? randRange(0.65, 1.2)
                  : randRange(0.68, 1.18);

              const desired = computeAnglesForCandidate(picked, activeContext, hasNeck);
              const motionScale = reducedMotion ? 0.55 : 1;
              targetYaw = desired.yaw * motionScale;
              targetPitch = desired.pitch * motionScale;
              targetRoll = desired.roll * motionScale;
            } else {
              pauseTimer = randRange(0.6, 1.2);
              targetYaw = 0;
              targetPitch = 0;
              targetRoll = 0;
            }
          } else {
            targetYaw = 0;
            targetPitch = 0;
            targetRoll = 0;
          }
        } else {
          // Returning smoothly to forward-facing pose.
          targetYaw = 0;
          targetPitch = 0;
          targetRoll = 0;
        }
      }
    }

    ambientClock += dt;
    if (!enabled || candidateCount || encircled || harassing || !getAmbientTargets) {
      ambientTarget = null;
    } else {
      if (ambientClock >= ambientUntil) ambientTarget = null;
      if (!ambientTarget && ambientClock >= nextAmbientCheck) {
        nextAmbientCheck = ambientClock + .3;
        for (const candidate of getAmbientTargets()) {
          const recent = recentAmbient.get(candidate.kind);
          if (recent?.id === candidate.id && recent.until > ambientClock) continue;
          const dx = candidate.x - venusPos.x, dz = candidate.z - venusPos.z;
          const yaw = Math.atan2(dx * Math.cos(venusYaw) - dz * Math.sin(venusYaw), dx * Math.sin(venusYaw) + dz * Math.cos(venusYaw));
          if (Math.abs(yaw) > 1.45 || Math.hypot(dx, dz) < .1) continue;
          ambientTarget = candidate;
          ambientUntil = ambientClock + (running ? .36 : seated ? 1.35 : .85);
          nextAmbientCheck = ambientUntil + 2.4;
          recentAmbient.set(candidate.kind, { id: candidate.id, until: ambientClock + 14 });
          break;
        }
      }
      if (ambientTarget) {
        const dx = ambientTarget.x - venusPos.x, dz = ambientTarget.z - venusPos.z;
        const amount = (running ? .45 : .78) * (reducedMotion ? .65 : 1);
        const yaw = Math.atan2(dx * Math.cos(venusYaw) - dz * Math.sin(venusYaw), dx * Math.sin(venusYaw) + dz * Math.cos(venusYaw));
        const pitch = Math.atan2(venusEyeY - ambientTarget.y, Math.max(Math.hypot(dx, dz), 3));
        targetYaw = clamp(yaw, -.84, .84) * amount;
        targetPitch = clamp(pitch, -.22, .42) * amount;
        targetRoll = -targetYaw * .06;
      }
    }

    // Her reflection beats everything but a crowd: a quick glance in passing, and when she
    // stands at a mirror, both cheeks, a lifted chin, then a rest before the next look.
    let admiring = false;
    if (!enabled || encircled || harassing || !mirror) {
      vanityTime = 0;
    } else {
      const dx = mirror.x - venusPos.x, dz = mirror.z - venusPos.z;
      const yaw = Math.atan2(dx * Math.cos(venusYaw) - dz * Math.sin(venusYaw), dx * Math.sin(venusYaw) + dz * Math.cos(venusYaw));
      if (standing) vanityTime += dt;
      else {
        vanityTime = 0;
        if (!candidateCount && !running && !(mirror.id === glancedMirror && ambientClock < glanceAgainAt)) {
          glancedMirror = mirror.id;
          glanceAgainAt = ambientClock + 14;
          glanceUntil = ambientClock + 1.1;
        }
      }
      const phase = vanityTime % 13;
      admiring = Math.abs(yaw) < 1.7 && (standing ? phase < 9.5 : ambientClock < glanceUntil);
      if (admiring) {
        ambientTarget = null;
        const pose = standing && !reducedMotion ? VANITY_POSES.find(([until]) => phase < until) : VANITY_POSES[0];
        const pitch = Math.atan2(venusEyeY - mirror.y, Math.max(Math.hypot(dx, dz), 3));
        targetYaw = clamp(clamp(yaw, -1.15, 1.15) + pose[1], -1.26, 1.26);
        targetPitch = clamp(pitch * 0.6, -0.34, 0.2) + pose[2];
        targetRoll = pose[3];
      }
    }

    // The transformer going up, or the light coming back: a quick turn of the head that never
    // takes hold while she is running or has CUPIDs to deal with.
    const noticing = Boolean(enabled && notice && !encircled && !harassing && !running);
    if (noticing) {
      const dx = notice.x - venusPos.x, dz = notice.z - venusPos.z, blast = notice.kind === 'blast';
      const yaw = Math.atan2(dx * Math.cos(venusYaw) - dz * Math.sin(venusYaw), dx * Math.sin(venusYaw) + dz * Math.cos(venusYaw));
      const amount = (standing || seated ? 1 : 0.55) * (reducedMotion ? 0.6 : 1);
      targetYaw = clamp(yaw, -1.15, 1.15) * amount;
      targetPitch = clamp(Math.atan2(venusEyeY - notice.y, Math.max(Math.hypot(dx, dz), 3)), -0.34, 0.2) * amount;
      targetRoll = blast ? -targetYaw * 0.06 : 0.05 * amount;
    }

    // At home she has something to look at all the time, much of it far above her.
    const gazing = Boolean(enabled && gaze && !noticing && !admiring && !candidateCount);
    if (gazing) {
      const dx = gaze.x - venusPos.x, dz = gaze.z - venusPos.z;
      const yaw = Math.atan2(dx * Math.cos(venusYaw) - dz * Math.sin(venusYaw), dx * Math.sin(venusYaw) + dz * Math.cos(venusYaw));
      const amount = (standing || seated ? 1 : running ? 0.4 : 0.7) * (reducedMotion ? 0.6 : 1);
      ambientTarget = null;
      targetYaw = clamp(yaw, -1.15, 1.15) * amount;
      targetPitch = clamp(Math.atan2(venusEyeY - gaze.y, Math.max(Math.hypot(dx, dz), 3)), -0.66, 0.42) * amount;
      targetRoll = -targetYaw * 0.07;
    }

    // Frame-rate independent exponential damping + angular velocity cap for organic human movement.
    const lambda = noticing && notice.kind === 'blast' ? 9 : mode === 'glancing' || ambientTarget || admiring || noticing || gazing ? cfg.turnLambda : cfg.returnLambda;
    const blend = 1 - Math.exp(-lambda * dt);
    const speedScale = reducedMotion ? 0.65 : noticing && notice.kind === 'blast' ? 1.7 : 1;
    const desiredNextYaw = currentYaw + (targetYaw - currentYaw) * blend;
    const desiredNextPitch = currentPitch + (targetPitch - currentPitch) * blend;
    const desiredNextRoll = currentRoll + (targetRoll - currentRoll) * blend;

    currentYaw = moveToward(currentYaw, desiredNextYaw, cfg.maxYawSpeed * speedScale * dt);
    currentPitch = moveToward(currentPitch, desiredNextPitch, cfg.maxPitchSpeed * speedScale * dt);
    currentRoll = moveToward(currentRoll, desiredNextRoll, cfg.maxRollSpeed * speedScale * dt);

    // Snap tiny residuals to exact 0 when returning to neutral.
    if (mode !== 'glancing' && Math.abs(targetYaw) < 1e-4 && Math.abs(currentYaw) < 0.0015) currentYaw = 0;
    if (mode !== 'glancing' && Math.abs(targetPitch) < 1e-4 && Math.abs(currentPitch) < 0.0015) currentPitch = 0;
    if (mode !== 'glancing' && Math.abs(targetRoll) < 1e-4 && Math.abs(currentRoll) < 0.0015) currentRoll = 0;

    // Distribute combined gaze angles anatomically between neck and head bones.
    if (hasNeck) {
      const neckYaw = currentYaw * cfg.neckYawShare;
      const neckPitch = currentPitch * cfg.neckPitchShare;
      const headYaw = currentYaw - neckYaw;
      const headPitch = currentPitch - neckPitch;

      appliedToNeck = applyBoneRotation(neckBone, neckYaw, neckPitch, 0, neckAnimated, lastNeckDelta, appliedToNeck);
      appliedToHead = applyBoneRotation(headBone, headYaw, headPitch, currentRoll, headAnimated, lastHeadDelta, appliedToHead);
    } else {
      const clampedYaw = clamp(currentYaw, -cfg.maxSingleBoneYaw, cfg.maxSingleBoneYaw);
      appliedToHead = applyBoneRotation(headBone, clampedYaw, currentPitch, currentRoll, headAnimated, lastHeadDelta, appliedToHead);
    }

    return {
      mode,
      context: activeContext,
      targetId: activeGuardId,
      yaw: currentYaw,
      pitch: currentPitch,
      roll: currentRoll,
    };
  }

  function applyPose({
    root,
    headBone,
    neckBone = null,
    chestBone = null,
    headAnimated = true,
    neckAnimated = true,
    chestAnimated = true,
    yaw = 0,
    pitch = 0,
    roll = 0,
    headYaw = null,
    headPitch = null,
    headRoll = null,
    neckYaw = null,
    neckPitch = null,
    neckRoll = null,
    chestYaw = 0,
    chestPitch = 0,
    chestRoll = 0,
  }) {
    if (!root || !headBone) {
      return { yaw: 0, pitch: 0, roll: 0 };
    }
    const hasNeck = Boolean(neckBone && neckBone !== headBone);
    const hasChest = Boolean(chestBone && chestBone !== headBone && chestBone !== neckBone);
    const yawLimit = hasNeck ? cfg.maxSideYaw : cfg.maxSingleBoneYaw;
    const clampedYaw = clamp(Number.isFinite(yaw) ? yaw : 0, -yawLimit, yawLimit);
    const clampedPitch = clamp(Number.isFinite(pitch) ? pitch : 0, cfg.maxPitchUp, cfg.maxPitchDown);
    const clampedRoll = clamp(Number.isFinite(roll) ? roll : 0, -cfg.maxRoll, cfg.maxRoll);

    root.updateMatrixWorld(true);
    root.getWorldQuaternion(rootWorldQuat);
    rootWorldQuatInv.copy(rootWorldQuat).invert();

    currentYaw = clampedYaw;
    currentPitch = clampedPitch;
    currentRoll = clampedRoll;

    let appliedChestYaw = 0;
    let appliedChestPitch = 0;
    let appliedChestRoll = 0;
    if (hasChest) {
      appliedChestYaw = clamp(Number.isFinite(chestYaw) ? chestYaw : 0, -0.14, 0.14);
      appliedChestPitch = clamp(Number.isFinite(chestPitch) ? chestPitch : 0, -0.08, 0.08);
      appliedChestRoll = clamp(Number.isFinite(chestRoll) ? chestRoll : 0, -0.06, 0.06);
      appliedToChest = applyBoneRotation(
        chestBone,
        appliedChestYaw,
        appliedChestPitch,
        appliedChestRoll,
        chestAnimated,
        lastChestDelta,
        appliedToChest,
      );
      chestBone.updateMatrixWorld(true);
    }

    const useSegmentAngles = Number.isFinite(headYaw) || Number.isFinite(neckYaw);
    if (hasNeck) {
      let nextNeckYaw;
      let nextNeckPitch;
      let nextNeckRoll;
      let nextHeadYaw;
      let nextHeadPitch;
      let nextHeadRoll;

      if (useSegmentAngles) {
        const remYaw = clampedYaw - appliedChestYaw;
        const remPitch = clampedPitch - appliedChestPitch;
        const remRoll = clampedRoll - appliedChestRoll;
        nextNeckYaw = clamp(
          Number.isFinite(neckYaw) ? neckYaw : remYaw * cfg.neckYawShare,
          -yawLimit * 0.55,
          yawLimit * 0.55,
        );
        nextNeckPitch = clamp(
          Number.isFinite(neckPitch) ? neckPitch : remPitch * cfg.neckPitchShare,
          cfg.maxPitchUp * 0.55,
          cfg.maxPitchDown * 0.55,
        );
        nextNeckRoll = clamp(Number.isFinite(neckRoll) ? neckRoll : 0, -cfg.maxRoll * 0.45, cfg.maxRoll * 0.45);
        // When chestBone is absent, fold any unapplied chest yaw smoothly into head/neck so total gaze still matches.
        const missingChestYaw = hasChest ? 0 : (Number.isFinite(chestYaw) ? chestYaw : 0);
        const missingChestPitch = hasChest ? 0 : (Number.isFinite(chestPitch) ? chestPitch : 0);
        nextHeadYaw = clamp(
          (Number.isFinite(headYaw) ? headYaw : remYaw - nextNeckYaw) + missingChestYaw * 0.65,
          -cfg.maxSingleBoneYaw,
          cfg.maxSingleBoneYaw,
        );
        nextNeckYaw = clamp(nextNeckYaw + missingChestYaw * 0.35, -yawLimit * 0.55, yawLimit * 0.55);
        nextHeadPitch = clamp(
          (Number.isFinite(headPitch) ? headPitch : remPitch - nextNeckPitch) + missingChestPitch,
          cfg.maxPitchUp,
          cfg.maxPitchDown,
        );
        nextHeadRoll = clamp(
          Number.isFinite(headRoll) ? headRoll : remRoll - nextNeckRoll,
          -cfg.maxRoll,
          cfg.maxRoll,
        );
      } else {
        nextNeckYaw = clampedYaw * cfg.neckYawShare;
        nextNeckPitch = clampedPitch * cfg.neckPitchShare;
        nextNeckRoll = 0;
        nextHeadYaw = clampedYaw - nextNeckYaw;
        nextHeadPitch = clampedPitch - nextNeckPitch;
        nextHeadRoll = clampedRoll;
      }

      appliedToNeck = applyBoneRotation(neckBone, nextNeckYaw, nextNeckPitch, nextNeckRoll, neckAnimated, lastNeckDelta, appliedToNeck);
      neckBone.updateMatrixWorld(true);
      appliedToHead = applyBoneRotation(headBone, nextHeadYaw, nextHeadPitch, nextHeadRoll, headAnimated, lastHeadDelta, appliedToHead);
    } else {
      appliedToHead = applyBoneRotation(headBone, clampedYaw, clampedPitch, clampedRoll, headAnimated, lastHeadDelta, appliedToHead);
    }

    return { yaw: clampedYaw, pitch: clampedPitch, roll: clampedRoll };
  }

  return {
    update,
    applyPose,
    restorePose,
    reset,
    get state() {
      return {
        mode,
        context: activeContext,
        targetId: activeGuardId,
        yaw: currentYaw,
        pitch: currentPitch,
        roll: currentRoll,
      };
    },
  };
}
