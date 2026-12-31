// Procedural vehicle-roof squat posture layered over Venus's skeleton after AnimationMixer.update.
// Works in the player's local frame (matching venus-procession-pose.js) so the posture
// stays consistent regardless of vehicle heading, camera yaw, or rig-specific local bone axes.
//
// Audited biped-optimized.glb skeleton:
//   root.x -> spine_01.x -> spine_02.x -> spine_03.x -> neck.x -> head.x
//   root.x -> thigh_stretch.{l,r} -> leg_stretch.{l,r} -> foot.{l,r} -> toes_01.{l,r}
//   spine_03.x -> shoulder.{l,r} -> arm_stretch.{l,r} -> forearm_stretch.{l,r} -> hand.{l,r}
// Audited quaddd.glb skeleton (quadruped legs + upper torso):
//   pelvis -> thigh_{l,r} -> calf_{l,r} -> foot_{l,r} -> ball_{l,r}
//   root.x -> thigh_stretch.{l,r} -> leg_stretch.{l,r} -> foot.{l,r}
//   spine_03.x -> thigh_stretch_dupli_001.{l,r} -> leg_stretch_dupli_001.{l,r} -> foot_dupli_001.{l,r}

import { measureHipWidth, measureSeatPadding, reachableContact } from './surface-contact.js?v=hand-room-v1';

const SQUAT_ENTER_DURATION = 0.76;
const SQUAT_EXIT_DURATION = 0.62;
const RECLINE_ENTER_DURATION = 0.92;
const RECLINE_EXIT_DURATION = 0.78;
const SQUAT_URGENT_EXIT_DURATION = 0.24;
const BOTTOM_SETTLE_DURATION = 0.34;
const TOP_SETTLE_DURATION = 0.28;

function clamp01(value) {
  return value <= 0 ? 0 : value >= 1 ? 1 : value;
}

function smooth01(value, min, max) {
  const t = clamp01((value - min) / Math.max(1e-5, max - min));
  return t * t * (3 - 2 * t);
}

function quintic01(t) {
  const s = clamp01(t);
  return s * s * s * (10 + s * (-15 + 6 * s));
}

// Controlled hinge start that accelerates gently with gravity into a weighted arrival.
function easeGravityDrop(t) {
  const s = clamp01(t);
  return 0.5 * (s * s * (2.6 - 1.6 * s)) + 0.5 * quintic01(s);
}

function normalizeBoneName(name) {
  return String(name || '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '')
    .replace(/^(?:mixamorig\d*|def|bip01)/, '');
}

function resolveLegChain(find, side, sign, suffixNames) {
  const s = side[0];
  const pick = (...bases) => find(
    ...bases.flatMap(n => [n + s, side + n, s + n, n + side, ...suffixNames.map(x => n + x + s)]),
  );
  const thigh = pick('thighstretch', 'thigh', 'upleg');
  const shin = pick('legstretch', 'calf', 'shin', 'leg', 'lowerleg');
  const foot = pick('foot', 'ankle');
  const toes = pick('toes01', 'toebase', 'toes', 'toe', 'ball');
  return thigh && shin && foot ? { side, sign, thigh, shin, foot, toes } : null;
}

export function createVenusSquatPose(THREE, root, character) {
  const bonesByNorm = new Map();
  const bonesByRaw = new Map();
  const rootObj = character?.visual || character?.motionVisual || root;
  rootObj?.traverse?.(node => {
    if (!node.isBone) return;
    bonesByRaw.set(node.name, node);
    const norm = normalizeBoneName(node.name);
    if (!bonesByNorm.has(norm)) bonesByNorm.set(norm, node);
  });

  const find = (...names) => {
    for (const name of names) {
      if (bonesByRaw.has(name)) return bonesByRaw.get(name);
      const norm = normalizeBoneName(name);
      if (bonesByNorm.has(norm)) return bonesByNorm.get(norm);
    }
    return null;
  };

  const isQuad = character?.variant === 'Q';

  // Primary biped/torso skeleton chains
  const hips = isQuad
    ? (find('pelvis', 'root.x', 'rootx', 'hips') || null)
    : (find('root.x', 'rootx', 'hips', 'pelvis') || null);
  const spine1 = isQuad
    ? find('spine_01', 'spine_01.x', 'spine1', 'spine')
    : find('spine_01.x', 'spine01x', 'spine1', 'spine');
  const spine2 = isQuad
    ? find('spine_02', 'spine_02.x', 'spine2')
    : find('spine_02.x', 'spine02x', 'spine2');
  const spine3 = isQuad
    ? find('spine_03', 'spine_03.x', 'upperchest', 'chest')
    : find('spine_03.x', 'spine03x', 'upperchest', 'chest');
  const neck = character?.neckBone || find('neck.x', 'neck_01', 'neck');
  const head = character?.headBone || find('head.x', 'head');

  const legs = [];
  if (isQuad) {
    // Upper torso humanoid legs (pelvis -> thigh/calf/foot)
    for (const [side, sign] of [['left', 1], ['right', -1]]) {
      const s = side[0];
      const thigh = find(`thigh_${s}`);
      const shin = find(`calf_${s}`);
      const foot = find(`foot_${s}`);
      const toes = find(`ball_${s}`);
      if (thigh && shin && foot) legs.push({ side, sign, thigh, shin, foot, toes, group: 'biped' });
    }
    // Quadruped rear & front legs
    for (const [side, sign] of [['left', 1], ['right', -1]]) {
      const s = side[0];
      const rearThigh = find(`thigh_stretch.${s}`);
      const rearShin = find(`leg_stretch.${s}`);
      const rearFoot = find(`foot.${s}`);
      const rearToes = find(`toes_01.${s}`);
      if (rearThigh && rearShin && rearFoot) {
        legs.push({ side, sign, thigh: rearThigh, shin: rearShin, foot: rearFoot, toes: rearToes, group: 'quadRear' });
      }
      const frontThigh = find(`thigh_stretch_dupli_001.${s}`);
      const frontShin = find(`leg_stretch_dupli_001.${s}`);
      const frontFoot = find(`foot_dupli_001.${s}`);
      const frontToes = find(`toes_01_dupli_001.${s}`);
      if (frontThigh && frontShin && frontFoot) {
        legs.push({ side, sign, thigh: frontThigh, shin: frontShin, foot: frontFoot, toes: frontToes, group: 'quadFront' });
      }
    }
  } else {
    for (const [side, sign] of [['left', 1], ['right', -1]]) {
      const chain = resolveLegChain(find, side, sign, []);
      if (chain) legs.push({ ...chain, group: 'biped' });
    }
  }

  const arms = [];
  for (const [side, sign] of [['left', 1], ['right', -1]]) {
    const s = side[0];
    const upper = find(`arm_stretch.${s}`, `upperarm_${s}`, `upperarm${s}`, `${side}arm`, `${side}upperarm`);
    const lower = find(`forearm_stretch.${s}`, `lowerarm_${s}`, `forearm${s}`, `${side}forearm`, `${side}lowerarm`);
    const hand = find(`hand.${s}`, `hand_${s}`, `hand${s}`, `${side}hand`);
    const finger = find(`c_middle1.${s}`, `f_middle.01.${s}`, `middle01.${s}`, `${side}handmiddle1`);
    const leg = legs.find(leg => leg.side === side && leg.group === 'biped');
    if (upper && lower && hand) arms.push({ side, sign, upper, lower, hand, finger, leg });
  }

  const supported = legs.length >= 2;
  if (!supported) {
    return {
      supported: false,
      get blend() { return 0; },
      get reclining() { return false; },
      get exiting() { return false; },
      restore() {},
      update() { return 0; },
      braceOnRoof() {},
      reset() {},
    };
  }

  // Reusable scratch math objects (zero allocations in the per-frame render loop).
  const _frame = new THREE.Quaternion();
  const _frameInv = new THREE.Quaternion();
  const _parentWorldQ = new THREE.Quaternion();
  const _parentWorldQInv = new THREE.Quaternion();
  const _worldDelta = new THREE.Quaternion();
  const _localDelta = new THREE.Quaternion();
  const _targetQ = new THREE.Quaternion();
  const _curWorldQ = new THREE.Quaternion();
  const _restFootWorldQ = new THREE.Quaternion();
  const _toeOutQ = new THREE.Quaternion();
  const _posA = new THREE.Vector3();
  const _posB = new THREE.Vector3();
  const _dir = new THREE.Vector3();
  const _targetDir = new THREE.Vector3();
  const _axis = new THREE.Vector3();
  const _upAxis = new THREE.Vector3();

  // Capture saved base transforms per frame so restore() returns unmodified mixer bones cleanly.
  const trackedBones = new Set();
  for (const b of [hips, spine1, spine2, spine3, neck, head]) if (b) trackedBones.add(b);
  for (const leg of legs) {
    trackedBones.add(leg.thigh);
    trackedBones.add(leg.shin);
    trackedBones.add(leg.foot);
    if (leg.toes) trackedBones.add(leg.toes);
  }
  for (const arm of arms) {
    trackedBones.add(arm.upper);
    trackedBones.add(arm.lower);
    trackedBones.add(arm.hand);
  }

  const savedQuat = new Map();
  for (const bone of trackedBones) savedQuat.set(bone, new THREE.Quaternion());
  const savedHipsPos = new THREE.Vector3();
  const quadRoot = isQuad ? find('root.x') : null;
  const savedQuadRootPos = new THREE.Vector3();
  let applied = false;
  let blend = 0;
  let transitionDir = 0;
  let bottomSettle = 0;
  let topSettle = 0;
  let swayTime = 0;
  let reclining = false;
  let braceWeight = 0;
  let braceReclineMix = 0;
  let reclineSettle = 0, squatSettle = 0;
  let scanDelay = null;
  let scan = null;

  function updateHeadScan(dt, weight) {
    if (scanDelay === null) scanDelay = 1.6 + Math.random() * 4.4;
    if (!scan) {
      scanDelay -= dt;
      if (scanDelay > 0) return;
      const side = Math.random() < .5 ? -1 : 1;
      scan = {
        elapsed: 0,
        duration: 2.3 + Math.random() * 2.5,
        from: side * (.18 + Math.random() * .20),
        to: (Math.random() < .65 ? -side : side) * (.25 + Math.random() * .34),
        pitch: (Math.random() - .45) * .22,
      };
    }
    scan.elapsed += dt;
    const phase = Math.min(1, scan.elapsed / scan.duration);
    const middle = phase * phase * (3 - 2 * phase);
    const envelope = Math.sin(Math.PI * phase) ** 2 * weight;
    const yaw = (scan.from + (scan.to - scan.from) * middle) * envelope;
    _worldDelta.setFromAxisAngle(localDir(0, 1, 0, _targetDir), yaw);
    rotateBoneWorld(head, _worldDelta, 1);
    _worldDelta.setFromAxisAngle(localDir(1, 0, 0, _targetDir), scan.pitch * envelope);
    rotateBoneWorld(head, _worldDelta, 1);
    if (phase === 1) {
      scan = null;
      scanDelay = 2.5 + Math.random() * 5.5;
    }
  }

  // Capture each foot's standing local-to-root orientation on first rest frame so soles stay flat on roofs.
  const restFootInRoot = new Map();
  let restAnkleHeight = 0;
  let hipWidth = null;
  let seatPadding = null;

  function refreshMatrixWorld() {
    root.updateMatrixWorld(true);
  }

  function localDir(x, y, z, out) {
    return out.set(x, y, z).normalize().applyQuaternion(_frame);
  }

  function betweenWorld(a, b, out) {
    a.getWorldPosition(_posA);
    b.getWorldPosition(_posB);
    return out.copy(_posB).sub(_posA).normalize();
  }

  function rotateBoneWorld(bone, worldQ, weight) {
    if (!bone || !bone.parent || weight <= 0) return;
    bone.parent.getWorldQuaternion(_parentWorldQ);
    _parentWorldQInv.copy(_parentWorldQ).invert();
    _localDelta.copy(_parentWorldQInv).multiply(worldQ).multiply(_parentWorldQ);
    _targetQ.copy(_localDelta).multiply(bone.quaternion);
    if (weight >= 0.9999) {
      bone.quaternion.copy(_targetQ);
    } else {
      bone.quaternion.slerp(_targetQ, weight);
    }
    bone.updateMatrixWorld(true);
  }

  function aimBone(bone, child, targetWorldDir, weight) {
    if (!bone || !child || weight <= 0) return;
    betweenWorld(bone, child, _dir);
    if (_dir.lengthSq() < 1e-8) return;
    _worldDelta.setFromUnitVectors(_dir, targetWorldDir);
    rotateBoneWorld(bone, _worldDelta, weight);
  }

  function restore() {
    if (!applied) return;
    applied = false;
    if (hips) hips.position.copy(savedHipsPos);
    if (quadRoot && quadRoot !== hips) quadRoot.position.copy(savedQuadRootPos);
    for (const [bone, q] of savedQuat) bone.quaternion.copy(q);
  }

  function reset() {
    restore();
    blend = 0;
    transitionDir = 0;
    bottomSettle = 0;
    topSettle = 0;
    swayTime = 0;
    reclining = false;
    braceWeight = 0;
    braceReclineMix = 0;
    scanDelay = null;
    scan = null;
  }

  function update({
    delta = 0,
    squatting = false,
    reclined = false,
    moving = false,
    urgent = false,
    depth = 1,
    reducedMotion = false,
  } = {}) {
    const dt = Math.max(0, Math.min(delta, 0.1));
    const target = squatting ? clamp01(depth) : 0;
    if (squatting) reclining = reclined && !isQuad && arms.length === 2;

    const prevBlend = blend;
    if (reducedMotion) {
      blend = target;
      transitionDir = 0;
      bottomSettle = 0;
      topSettle = 0;
    } else if (dt > 0) {
      if (target > blend + 1e-4) {
        const enterDuration = reclining ? RECLINE_ENTER_DURATION : SQUAT_ENTER_DURATION;
        transitionDir = 1;
        topSettle = 0;
        blend = Math.min(target, blend + dt / enterDuration);
        if (blend >= target - 1e-4 && prevBlend < target - 1e-4 && target > 0.5) {
          blend = target;
          transitionDir = 0;
          bottomSettle = 1;
        }
      } else if (target < blend - 1e-4) {
        const exitDuration = urgent
          ? SQUAT_URGENT_EXIT_DURATION
          : (reclining ? RECLINE_EXIT_DURATION : SQUAT_EXIT_DURATION);
        transitionDir = -1;
        bottomSettle = 0;
        blend = Math.max(target, blend - dt / exitDuration);
        if (blend <= target + 1e-4 && prevBlend > target + 1e-4 && target === 0) {
          blend = 0;
          transitionDir = 0;
          topSettle = urgent ? 0 : 1;
        }
      } else {
        blend = target;
        transitionDir = 0;
      }
      if (bottomSettle > 0) bottomSettle = Math.max(0, bottomSettle - dt / BOTTOM_SETTLE_DURATION);
      if (topSettle > 0) topSettle = Math.max(0, topSettle - dt / TOP_SETTLE_DURATION);
    }

    braceWeight = 0;
    braceReclineMix = 0;
    if (blend < 0.002 && !squatting && topSettle <= 0.002) {
      blend = 0;
      transitionDir = 0;
      bottomSettle = 0;
      topSettle = 0;
      swayTime = 0;
      reclining = false;
      scanDelay = null;
      scan = null;
      return 0;
    }

    swayTime += reducedMotion ? 0 : dt;
    const breath = reducedMotion ? 0 : Math.sin(swayTime * 2.1);
    const roadMicro = reducedMotion ? 0 : Math.sin(swayTime * 5.2 + 0.6) * 0.5;

    // Save the unmodified mixer pose so the next frame's mixer update starts cleanly.
    if (hips) savedHipsPos.copy(hips.position);
    if (quadRoot && quadRoot !== hips) savedQuadRootPos.copy(quadRoot.position);
    for (const [bone, q] of savedQuat) q.copy(bone.quaternion);
    applied = true;

    refreshMatrixWorld();
    root.getWorldQuaternion(_frame);
    _frameInv.copy(_frame).invert();

    // Capture standing rest foot orientations relative to root on first available standing frame.
    if (restFootInRoot.size < legs.length) {
      for (const leg of legs) {
        if (restFootInRoot.has(leg.foot)) continue;
        leg.foot.getWorldQuaternion(_curWorldQ);
        restAnkleHeight = Math.max(restAnkleHeight, root.worldToLocal(leg.foot.getWorldPosition(new THREE.Vector3())).y);
        restFootInRoot.set(leg.foot, _frameInv.clone().multiply(_curWorldQ));
      }
    }

    // Local X = character left/right pitch axis; local Y = character up axis.
    localDir(1, 0, 0, _axis);
    localDir(0, 1, 0, _upAxis);

    // Subtle damped standing settle right after pushing upright against gravity.
    if (blend < 0.002 && topSettle > 0.002) {
      const topBounce = Math.sin(Math.PI * (1 - topSettle) * 1.25) * topSettle * topSettle;
      if (spine1) {
        _worldDelta.setFromAxisAngle(_axis, 0.028 * topBounce);
        rotateBoneWorld(spine1, _worldDelta, 1);
      }
      if (spine2) {
        _worldDelta.setFromAxisAngle(_axis, 0.022 * topBounce);
        rotateBoneWorld(spine2, _worldDelta, 1);
      }
      if (spine3) {
        _worldDelta.setFromAxisAngle(_axis, -0.020 * topBounce);
        rotateBoneWorld(spine3, _worldDelta, 1);
      }
      if (neck) {
        _worldDelta.setFromAxisAngle(_axis, -0.018 * topBounce);
        rotateBoneWorld(neck, _worldDelta, 1);
      }
      return 0;
    }

    // Compute asymmetric gravity-driven phase weights for lowering vs standing up.
    const exiting = transitionDir < 0;
    const u = 1 - blend;
    const bottomBounce = reducedMotion || bottomSettle <= 0
      ? 0
      : Math.sin(Math.PI * (1 - bottomSettle) * 1.35) * bottomSettle * bottomSettle;

    let legW;
    let torsoW;
    let reclinePoseW = reclining ? 1 : 0;
    let forwardDrive = 0; // Extra forward torso counterbalance ("nose over toes") under gravity.
    let depthImpulse = 0; // Extra hip/knee compression at bottom catch or pre-rise quad load.
    let handPushWeight = 0;

    if (reducedMotion) {
      legW = blend;
      torsoW = blend;
      reclinePoseW = reclining ? blend : 0;
      handPushWeight = blend;
    } else if (!exiting) {
      // Lowering under gravity: controlled hinge -> gravity-assisted drop -> soft catch cushion.
      legW = easeGravityDrop(blend);
      const arrivalCatch = transitionDir > 0
        ? Math.exp(-Math.pow((blend - 0.90) / 0.13, 2)) * smooth01(blend, 0.40, 0.78)
        : 0;
      depthImpulse = 0.075 * arrivalCatch + 0.060 * bottomBounce;
      if (reclining) {
        // Lower into a crouch first with forward counterbalance and early rear-hand catch,
        // then lean back into the reclined roof sit once hips are near the surface.
        reclinePoseW = smooth01(blend, 0.46, 0.98);
        torsoW = reclinePoseW;
        forwardDrive = Math.sin(Math.PI * smooth01(blend, 0.02, 0.56)) * 0.22 + 0.045 * bottomBounce;
        handPushWeight = smooth01(blend, 0.16, 0.54);
      } else {
        torsoW = smooth01(blend, 0.00, 0.88);
        forwardDrive = Math.sin(Math.PI * smooth01(blend, 0.02, 0.86)) * 0.15 + 0.055 * (arrivalCatch + bottomBounce);
        handPushWeight = smooth01(blend, 0.42, 0.94);
      }
    } else if (reclining) {
      // Rising from roof recline: push off rear hands, pitch torso forward & tuck legs under hips,
      // then drive upward through the legs against gravity before uncurling upright.
      reclinePoseW = 1 - smooth01(u, 0.00, 0.46);
      const riseT = clamp01((u - 0.30) / 0.66);
      legW = Math.max(0, 1 - quintic01(riseT));
      torsoW = reclinePoseW;
      depthImpulse = Math.sin(Math.PI * smooth01(u, 0.12, 0.46)) * 0.06;
      forwardDrive = Math.sin(Math.PI * smooth01(u, 0.14, 0.90)) * 0.38;
      handPushWeight = 1 - smooth01(u, 0.42, 0.72);
    } else {
      // Standing up from squat: load quads & lean torso forward over toes, push off knees,
      // drive legs up on a heavy quintic curve while torso uncurls later.
      const riseT = clamp01(u / 0.96);
      legW = Math.max(0, 1 - quintic01(riseT));
      torsoW = 1 - smooth01(u, 0.34, 0.96);
      depthImpulse = Math.sin(Math.PI * smooth01(u, 0.00, 0.32)) * 0.065;
      forwardDrive = Math.sin(Math.PI * smooth01(u, 0.00, 0.88)) * 0.28;
      handPushWeight = 1 - smooth01(u, 0.28, 0.64);
    }

    const w = legW;
    squatSettle = clamp01(legW * 1.6);
    reclineSettle = reclining ? clamp01(reclinePoseW * legW) : 0;
    // Slightly ease the leg fold if Venus is actively shuffling on the roof while squatting.
    const moveScale = moving && !exiting ? 0.72 : 1;
    const armMoveScale = moving && !exiting ? 0.68 : 1;
    const legWeight = clamp01(legW * moveScale);
    const armWeight = clamp01(w * armMoveScale);

    // 1. Pelvis tilts forward for gravity counterbalance, or tilts gently back once settled in recline.
    if (hips) {
      const basePelvis = reclining
        ? (0.14 * (1 - reclinePoseW) - 0.10 * reclinePoseW)
        : (isQuad ? 0.08 : 0.14);
      const pelvisPitch = (basePelvis + 0.014 * breath) * torsoW + forwardDrive * 0.28 + depthImpulse * 0.42;
      _worldDelta.setFromAxisAngle(_axis, pelvisPitch);
      rotateBoneWorld(hips, _worldDelta, 1);
    }

    // 2. Fold thighs forward & outward, bend shins back beneath the center of mass,
    //    and keep feet planted flat on the vehicle roof with a natural slight toe-out.
    for (const leg of legs) {
      const s = leg.sign;
      if (reclining) {
        const raised = s > 0;
        // Blend smoothly between grounded crouch (during descent/rise) and asymmetric roof recline.
        const crouchThighY = 0.12 + depthImpulse * 1.1;
        const reclineThighX = s * .29, reclineThighY = raised ? .66 : -.04, reclineThighZ = raised ? .77 : .97;
        const thighX = s * 0.34 + (reclineThighX - s * 0.34) * reclinePoseW;
        const thighY = crouchThighY + (reclineThighY - crouchThighY) * reclinePoseW;
        const thighZ = 0.93 + (reclineThighZ - 0.93) * reclinePoseW;
        localDir(thighX, thighY, thighZ, _targetDir);
        aimBone(leg.thigh, leg.shin, _targetDir, legWeight);

        const crouchShinZ = -0.67 - depthImpulse * 0.9;
        const reclineShinX = s * .10, reclineShinY = raised ? -.72 : -.04, reclineShinZ = raised ? .59 : 1;
        const shinX = s * -0.05 + (reclineShinX - s * -0.05) * reclinePoseW;
        const shinY = -0.74 + (reclineShinY - -0.74) * reclinePoseW;
        const shinZ = crouchShinZ + (reclineShinZ - crouchShinZ) * reclinePoseW;
        localDir(shinX, shinY, shinZ, _targetDir);
        aimBone(leg.shin, leg.foot, _targetDir, legWeight);
      } else if (leg.group === 'biped') {
        const thighY = isQuad
          ? (-0.10 + depthImpulse * 0.85)
          : (0.12 + depthImpulse * 1.25 - 0.02 * breath + 0.012 * roadMicro);
        localDir(s * (0.34 + depthImpulse * 0.25), thighY, 0.93, _targetDir);
        aimBone(leg.thigh, leg.shin, _targetDir, legWeight);

        localDir(s * -0.05, -0.74 + depthImpulse * 0.25, -0.67 - depthImpulse * 0.95, _targetDir);
        aimBone(leg.shin, leg.foot, _targetDir, legWeight);
      } else if (leg.group === 'quadRear') {
        // Quadruped rear legs crouch deep into a predatory roof perch.
        localDir(s * 0.22, -0.30 + depthImpulse * 0.9, 0.92, _targetDir);
        aimBone(leg.thigh, leg.shin, _targetDir, legWeight);

        localDir(s * -0.04, -0.68, -0.73 - depthImpulse * 0.7, _targetDir);
        aimBone(leg.shin, leg.foot, _targetDir, legWeight);
      } else {
        // Quadruped front legs brace low and wide on the roof.
        localDir(s * 0.24, -0.42 + depthImpulse * 0.8, -0.87, _targetDir);
        aimBone(leg.thigh, leg.shin, _targetDir, legWeight);

        localDir(s * 0.08, -0.78, 0.62 + depthImpulse * 0.6, _targetDir);
        aimBone(leg.shin, leg.foot, _targetDir, legWeight);
      }

      // Level the foot back onto the roof surface with a subtle outward turn matching the knees.
      const baseFootLocal = restFootInRoot.get(leg.foot);
      if (baseFootLocal && leg.foot.parent) {
        _toeOutQ.setFromAxisAngle(_upAxis, s * (leg.group === 'biped' ? 0.24 : 0.12) * legWeight);
        _restFootWorldQ.copy(_frame).multiply(baseFootLocal);
        _restFootWorldQ.premultiply(_toeOutQ);
        leg.foot.parent.getWorldQuaternion(_parentWorldQ);
        _parentWorldQInv.copy(_parentWorldQ).invert();
        _targetQ.copy(_parentWorldQInv).multiply(_restFootWorldQ);
        leg.foot.quaternion.slerp(_targetQ, legWeight);
        leg.foot.updateMatrixWorld(true);
      }
    }

    // 3. Lean the torso forward cleanly over the planted feet (with extra forward drive during
    //    lowering/rising against gravity), then counter-pitch neck & head so eyes stay level.
    const spinePitchScale = isQuad ? 0.6 : reclining ? -2.25 : 1;
    const glancePhase = ((swayTime + 1.5) % 6.5 - 4.6) / 1.65;
    const glance = reclining && !reducedMotion && reclinePoseW > 0.85 && glancePhase > 0 && glancePhase < 1
      ? Math.sin(Math.PI * glancePhase) ** 2 : 0;
    const driveSpine1 = forwardDrive * 0.42 + depthImpulse * 0.30;
    const driveSpine2 = forwardDrive * 0.34 + depthImpulse * 0.22;
    const driveSpine3 = forwardDrive * 0.24 + depthImpulse * 0.14;
    if (spine1) {
      _worldDelta.setFromAxisAngle(_axis, (0.12 + 0.01 * breath) * spinePitchScale * torsoW + driveSpine1);
      rotateBoneWorld(spine1, _worldDelta, 1);
    }
    if (spine2) {
      _worldDelta.setFromAxisAngle(_axis, (0.10 + 0.008 * breath) * spinePitchScale * torsoW + driveSpine2);
      rotateBoneWorld(spine2, _worldDelta, 1);
    }
    if (spine3) {
      _worldDelta.setFromAxisAngle(_axis, (0.08 - 0.008 * breath) * spinePitchScale * torsoW + driveSpine3);
      rotateBoneWorld(spine3, _worldDelta, 1);
    }
    if (neck) {
      const baseNeck = reclining ? (-0.10 - 0.18 * glance) * reclinePoseW : -0.22 * spinePitchScale * torsoW;
      _worldDelta.setFromAxisAngle(_axis, baseNeck - forwardDrive * 0.55 - depthImpulse * 0.28);
      rotateBoneWorld(neck, _worldDelta, 1);
    }
    if (head) {
      const baseHead = reclining ? (-0.04 - 0.21 * glance) * reclinePoseW : -0.18 * spinePitchScale * torsoW;
      _worldDelta.setFromAxisAngle(_axis, baseHead - forwardDrive * 0.45 - depthImpulse * 0.20);
      rotateBoneWorld(head, _worldDelta, 1);
    }

    if (head && !isQuad && !reclining && !reducedMotion && ((squatting && !moving) || scan)) {
      updateHeadScan(squatting && !moving ? dt : 0, w);
    } else if (reclining || reducedMotion) {
      scan = null;
      scanDelay = null;
    }

    if (!isQuad) {
      braceWeight = clamp01(handPushWeight * armMoveScale);
      braceReclineMix = reclining ? 1 : 0;
    }
    if (reclining) {
      // During initial stand-up release or early crouch before hands touch the roof,
      // add light natural arm counterbalance so arms never pop between idle and braced IK.
      const balanceArm = clamp01((1 - handPushWeight) * Math.sin(Math.PI * blend)) * 0.55;
      if (balanceArm > 0.01) {
        for (const arm of arms) {
          const s = arm.sign;
          localDir(s * 0.34, -0.78, 0.38, _targetDir);
          aimBone(arm.upper, arm.lower, _targetDir, balanceArm);
          localDir(s * 0.08, -0.42, 0.88, _targetDir);
          aimBone(arm.lower, arm.hand, _targetDir, balanceArm);
        }
      }
      return w;
    }

    // 4. Athletic balanced arm stance: reach slightly forward/outward during lowering & rising
    //    to counterbalance center of mass, then settle elbows cleanly outside the knees.
    const swingOut = Math.sin(Math.PI * blend) * (exiting ? 0.22 : 0.14);
    for (const arm of arms) {
      const s = arm.sign;
      localDir(s * (0.42 + swingOut * 0.6), -0.72 + 0.02 * breath + depthImpulse * 0.2, 0.55 + swingOut, _targetDir);
      aimBone(arm.upper, arm.lower, _targetDir, armWeight);

      localDir(s * -0.05, -0.24 + 0.015 * breath - swingOut * 0.3, 0.97, _targetDir);
      aimBone(arm.lower, arm.hand, _targetDir, armWeight);
    }

    return w;
  }

  function reachJoint(upper, lower, end, target, pole, weight) {
    const start = upper.getWorldPosition(new THREE.Vector3());
    const joint = lower.getWorldPosition(new THREE.Vector3());
    const a = start.distanceTo(joint), b = joint.distanceTo(end.getWorldPosition(new THREE.Vector3()));
    if (Math.min(a, b) < .001) return;
    const line = target.clone().sub(start);
    const distance = Math.max(Math.abs(a - b) + .001, Math.min((a + b) * .995, line.length()));
    line.normalize();
    pole.addScaledVector(line, -pole.dot(line)).normalize();
    const along = (a * a - b * b + distance * distance) / (2 * distance);
    const bend = Math.sqrt(Math.max(0, a * a - along * along));
    aimBone(upper, lower, line.clone().multiplyScalar(along).addScaledVector(pole, bend).normalize(), weight);
    refreshMatrixWorld();
    aimBone(lower, end, start.addScaledVector(line, distance).sub(lower.getWorldPosition(new THREE.Vector3())).normalize(), weight);
    refreshMatrixWorld();
  }

  // Lower the recline until her weight is really on the roof, then lay each leg on it.
  function settleRecline(floorAt) {
    const weight = reclineSettle;
    if (weight <= 0 || !hips) return;
    refreshMatrixWorld();
    const local = bone => root.worldToLocal(bone.getWorldPosition(new THREE.Vector3()));
    const thighLength = local(legs[0].thigh).distanceTo(local(legs[0].shin));
    seatPadding ??= measureSeatPadding(THREE, rootObj, legs[0]);
    const padding = seatPadding * thighLength;
    const pelvis = local(hips);
    const floor = floorAt(pelvis.x, pelvis.z);
    if (!Number.isFinite(floor)) return;
    const socketY = legs.reduce((sum, leg) => sum + local(leg.thigh).y, 0) / legs.length;
    pelvis.y += (floor + padding - socketY) * weight;
    hips.position.copy(hips.parent.worldToLocal(root.localToWorld(pelvis)));
    refreshMatrixWorld();
    for (const leg of legs) {
      const raised = leg.sign > 0;
      const hip = local(leg.thigh), knee = local(leg.shin), ankle = local(leg.foot);
      const shinLength = knee.distanceTo(ankle);
      const target = raised
        ? new THREE.Vector3(hip.x + leg.sign * thighLength * .22, 0, hip.z + (thighLength + shinLength) * .62)
        : new THREE.Vector3(hip.x + leg.sign * thighLength * .3, 0, hip.z + (thighLength + shinLength) * .97);
      const ground = floorAt(target.x, target.z);
      // The bent leg stands on its sole. The long one rests on the heel, toes up.
      target.y = (Number.isFinite(ground) ? ground : floor) + (raised ? restAnkleHeight : thighLength * .16);
      const pole = new THREE.Vector3(leg.sign * .12, 1, .1).applyQuaternion(_frame);
      reachJoint(leg.thigh, leg.shin, leg.foot, root.localToWorld(target), pole, weight);
      const rest = restFootInRoot.get(leg.foot);
      if (!rest) continue;
      _restFootWorldQ.copy(_frame).multiply(rest);
      if (!raised) {
        localDir(1, 0, 0, _axis);
        _toeOutQ.setFromAxisAngle(_axis, -1.05);
        _restFootWorldQ.premultiply(_toeOutQ);
      }
      leg.foot.parent.getWorldQuaternion(_parentWorldQ);
      _targetQ.copy(_parentWorldQInv.copy(_parentWorldQ).invert()).multiply(_restFootWorldQ);
      leg.foot.quaternion.slerp(_targetQ, weight);
      leg.foot.updateMatrixWorld(true);
    }
  }

  // Solve wrist contact after the shoes have established the roof plane and knee positions.
  // surface(x, z) returns the world height of the roof there, when its shape is known.
  function braceOnRoof(surface = null) {
    if (blend < .002) return;
    root.getWorldQuaternion(_frame);
    const floorAt = surface && ((x, z) => {
      const point = root.localToWorld(new THREE.Vector3(x, 0, z));
      const y = surface(point.x, point.z);
      return Number.isFinite(y) ? root.worldToLocal(point.set(point.x, y, point.z)).y : -Infinity;
    });
    if (floorAt && reclining) settleRecline(floorAt);
    else if (floorAt && hips && !isQuad && squatSettle > 0) {
      // Close any gap left under her soles once the knees have folded.
      refreshMatrixWorld();
      const gap = Math.min(...legs.map(leg => {
        const ankle = root.worldToLocal(leg.foot.getWorldPosition(new THREE.Vector3()));
        return ankle.y - floorAt(ankle.x, ankle.z) - restAnkleHeight;
      }));
      if (Number.isFinite(gap) && gap > 0) {
        const pelvis = root.worldToLocal(hips.getWorldPosition(new THREE.Vector3()));
        pelvis.y -= gap * squatSettle;
        hips.position.copy(hips.parent.worldToLocal(root.localToWorld(pelvis)));
        refreshMatrixWorld();
      }
    }
    if (braceWeight <= 0) return;
    refreshMatrixWorld();
    root.getWorldQuaternion(_frame);
    const origin = root.getWorldPosition(new THREE.Vector3());
    for (const arm of arms) {
      const shoulder = arm.upper.getWorldPosition(new THREE.Vector3());
      const elbow = arm.lower.getWorldPosition(new THREE.Vector3());
      const wrist = arm.hand.getWorldPosition(new THREE.Vector3());
      const upper = shoulder.distanceTo(elbow), lower = elbow.distanceTo(wrist);
      if (Math.min(upper, lower) < .001) continue;
      const span = upper + lower;
      let target;
      if (braceReclineMix > 0.5) {
        target = new THREE.Vector3(arm.sign * span * .78, span * .10, -span * .57);
        if (floorAt) {
          const from = root.worldToLocal(shoulder.clone()), pelvis = root.worldToLocal(hips.getWorldPosition(new THREE.Vector3()));
          const level = floorAt(pelvis.x, pelvis.z);
          target.set(from.x + arm.sign * span * .28, 0, Math.min(from.z, pelvis.z) - span * .3);
          const thigh = arm.leg ? arm.leg.thigh.getWorldPosition(new THREE.Vector3()).distanceTo(arm.leg.shin.getWorldPosition(new THREE.Vector3())) : span * .8;
          hipWidth ??= measureHipWidth(THREE, rootObj, legs, hips);
          // Come down beside her hip, never through it.
          const near = from.clone();
          near.x = pelvis.x + arm.sign * Math.max(arm.sign * (from.x - pelvis.x), (hipWidth + .2) * thigh);
          target.x = pelvis.x + arm.sign * Math.max(arm.sign * (target.x - pelvis.x), (hipWidth + .2) * thigh);
          const spot = reachableContact({ shoulder: from, near, palm: target, arm: span, lift: span * .08, floorAt, level, tolerance: span * .3 });
          if (spot) target.set(spot.x, spot.y + span * .08, spot.z);
          else target.set(near.x, level + span * .08, from.z);
        }
        target.applyQuaternion(_frame).add(origin);
      } else {
        if (!arm.leg) continue;
        const knee = arm.leg.shin.getWorldPosition(new THREE.Vector3());
        const hip = arm.leg.thigh.getWorldPosition(new THREE.Vector3());
        const thighLength = hip.distanceTo(knee);
        // Place the wrist just behind the kneecap, so the palm rests on top
        // and the fingers drape forward rather than hovering past the knee.
        target = new THREE.Vector3(0, thighLength * .25, -thighLength * .14)
          .applyQuaternion(_frame).add(knee);
      }
      const line = target.clone().sub(shoulder);
      const distance = Math.max(Math.abs(upper - lower) + .001, Math.min(span - .001, line.length()));
      line.normalize();
      const pole = new THREE.Vector3(arm.sign, 0, -.12).applyQuaternion(_frame);
      pole.addScaledVector(line, -pole.dot(line)).normalize();
      const along = (upper * upper - lower * lower + distance * distance) / (2 * distance);
      const bend = Math.sqrt(Math.max(0, upper * upper - along * along));
      aimBone(arm.upper, arm.lower, line.clone().multiplyScalar(along).addScaledVector(pole, bend).normalize(), braceWeight);
      refreshMatrixWorld();
      const elbowNow = arm.lower.getWorldPosition(new THREE.Vector3());
      const wristTarget = shoulder.clone().addScaledVector(line, distance);
      aimBone(arm.lower, arm.hand, wristTarget.sub(elbowNow).normalize(), braceWeight);
      if (arm.finger) {
        localDir(arm.sign * (braceReclineMix > 0.5 ? .45 : .08), braceReclineMix > 0.5 ? -.13 : -.24, .9, _targetDir);
        aimBone(arm.hand, arm.finger, _targetDir, braceWeight);
      }
    }
  }

  return {
    supported,
    get blend() { return blend; },
    get reclining() { return reclining; },
    get exiting() { return transitionDir < 0; },
    restore,
    update,
    braceOnRoof,
    reset,
  };
}
