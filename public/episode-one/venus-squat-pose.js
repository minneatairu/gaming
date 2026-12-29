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

const SQUAT_ENTER_RATE = 3.8;
const SQUAT_EXIT_RATE = 12.0;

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
      restore() {},
      update() { return 0; },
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
  let swayTime = 0;
  let reclining = false;
  let braceWeight = 0;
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
    swayTime = 0;
    reclining = false;
    braceWeight = 0;
    scanDelay = null;
    scan = null;
  }

  function update({
    delta = 0,
    squatting = false,
    reclined = false,
    moving = false,
    depth = 1,
    reducedMotion = false,
  } = {}) {
    const dt = Math.max(0, Math.min(delta, 0.1));
    const target = squatting ? Math.max(0, Math.min(1, depth)) : 0;

    if (reducedMotion) {
      blend = target;
    } else if (dt > 0) {
      const rate = target > blend ? SQUAT_ENTER_RATE : SQUAT_EXIT_RATE;
      blend += (target - blend) * (1 - Math.exp(-rate * dt));
    }

    if (squatting) reclining = reclined && !isQuad && arms.length === 2;
    braceWeight = 0;
    if (blend < 0.002 && !squatting) {
      blend = 0;
      swayTime = 0;
      reclining = false;
      scanDelay = null;
      scan = null;
      return 0;
    }

    // Smoothstep weight so entering and standing up from the squat feels weighted and organic.
    const w = blend * blend * (3 - 2 * blend);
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
        restFootInRoot.set(leg.foot, _frameInv.clone().multiply(_curWorldQ));
      }
    }

    // Slightly ease the leg fold if Venus is actively shuffling on the roof while squatting.
    const legWeight = moving ? w * 0.72 : w;
    const armWeight = moving ? w * 0.68 : w;

    // Local X = character left/right pitch axis; local Y = character up axis.
    localDir(1, 0, 0, _axis);
    localDir(0, 1, 0, _upAxis);

    // 1. Pelvis tilts gently forward into the squat for a centered base of support.
    if (hips) {
      const pelvisPitch = (reclining ? -.10 : isQuad ? 0.08 : 0.14) + 0.014 * breath;
      _worldDelta.setFromAxisAngle(_axis, pelvisPitch * w);
      rotateBoneWorld(hips, _worldDelta, 1);
    }

    // 2. Fold thighs forward & outward, bend shins back beneath the center of mass,
    //    and keep feet planted flat on the vehicle roof with a natural slight toe-out.
    for (const leg of legs) {
      const s = leg.sign;
      if (reclining) {
        const raised = s > 0;
        localDir(s * .29, raised ? .66 : -.04, raised ? .77 : .97, _targetDir);
        aimBone(leg.thigh, leg.shin, _targetDir, legWeight);
        localDir(s * .10, raised ? -.72 : -.04, raised ? .59 : 1, _targetDir);
        aimBone(leg.shin, leg.foot, _targetDir, legWeight);
      } else if (leg.group === 'biped') {
        const thighY = isQuad ? -0.10 : (0.12 - 0.02 * breath + 0.012 * roadMicro);
        localDir(s * 0.34, thighY, 0.93, _targetDir);
        aimBone(leg.thigh, leg.shin, _targetDir, legWeight);

        localDir(s * -0.05, -0.74, -0.67, _targetDir);
        aimBone(leg.shin, leg.foot, _targetDir, legWeight);
      } else if (leg.group === 'quadRear') {
        // Quadruped rear legs crouch deep into a predatory roof perch.
        localDir(s * 0.22, -0.30, 0.92, _targetDir);
        aimBone(leg.thigh, leg.shin, _targetDir, legWeight);

        localDir(s * -0.04, -0.68, -0.73, _targetDir);
        aimBone(leg.shin, leg.foot, _targetDir, legWeight);
      } else {
        // Quadruped front legs brace low and wide on the roof.
        localDir(s * 0.24, -0.42, -0.87, _targetDir);
        aimBone(leg.thigh, leg.shin, _targetDir, legWeight);

        localDir(s * 0.08, -0.78, 0.62, _targetDir);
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

    // 3. Lean the torso forward cleanly over the planted feet, then counter-pitch neck & head
    //    so Venus keeps her chin level and eyes scanning the street ahead.
    const spinePitchScale = isQuad ? 0.6 : reclining ? -2.25 : 1;
    const glancePhase = ((swayTime + 1.5) % 6.5 - 4.6) / 1.65;
    const glance = reclining && !reducedMotion && glancePhase > 0 && glancePhase < 1
      ? Math.sin(Math.PI * glancePhase) ** 2 : 0;
    if (spine1) {
      _worldDelta.setFromAxisAngle(_axis, (0.12 + 0.01 * breath) * spinePitchScale * w);
      rotateBoneWorld(spine1, _worldDelta, 1);
    }
    if (spine2) {
      _worldDelta.setFromAxisAngle(_axis, (0.10 + 0.008 * breath) * spinePitchScale * w);
      rotateBoneWorld(spine2, _worldDelta, 1);
    }
    if (spine3) {
      _worldDelta.setFromAxisAngle(_axis, (0.08 - 0.008 * breath) * spinePitchScale * w);
      rotateBoneWorld(spine3, _worldDelta, 1);
    }
    if (neck) {
      _worldDelta.setFromAxisAngle(_axis, (reclining ? -.10 - .18 * glance : -0.22 * spinePitchScale) * w);
      rotateBoneWorld(neck, _worldDelta, 1);
    }
    if (head) {
      _worldDelta.setFromAxisAngle(_axis, (reclining ? -.04 - .21 * glance : -0.18 * spinePitchScale) * w);
      rotateBoneWorld(head, _worldDelta, 1);
    }

    if (head && !isQuad && !reclining && !reducedMotion && ((squatting && !moving) || scan)) {
      updateHeadScan(squatting && !moving ? dt : 0, w);
    } else if (reclining || reducedMotion) {
      scan = null;
      scanDelay = null;
    }

    if (!isQuad) braceWeight = armWeight;
    if (reclining) return w;

    // 4. Athletic balanced arm stance: elbows braced outside the knees, forearms forward.
    for (const arm of arms) {
      const s = arm.sign;
      localDir(s * 0.42, -0.72 + 0.02 * breath, 0.55, _targetDir);
      aimBone(arm.upper, arm.lower, _targetDir, armWeight);

      localDir(s * -0.05, -0.24 + 0.015 * breath, 0.97, _targetDir);
      aimBone(arm.lower, arm.hand, _targetDir, armWeight);
    }

    return w;
  }

  // Solve wrist contact after the shoes have established the roof plane and knee positions.
  function braceOnRoof() {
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
      if (reclining) {
        target = new THREE.Vector3(arm.sign * span * .78, span * .10, -span * .57)
          .applyQuaternion(_frame).add(origin);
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
        localDir(arm.sign * (reclining ? .45 : .08), reclining ? -.13 : -.24, .9, _targetDir);
        aimBone(arm.hand, arm.finger, _targetDir, braceWeight);
      }
    }
  }

  return {
    supported,
    get blend() { return blend; },
    restore,
    update,
    braceOnRoof,
    reset,
  };
}
