import { roofKnockLift } from './roof-knock.js';
import { createRoofBalance } from './venus-roof-balance.js?v=lounge-v2';
import { createStrideWeight } from './venus-stride.js?v=stride-v1';
import { createLandingResponse, placeLandingFoot } from './venus-landing.js?v=landing-v1';
import { measureHipWidth, measureLapHeight, measureSeatPadding, reachableContact, rimAhead } from './surface-contact.js?v=falls-v1';
import { EDGE_SIT, edgeSitPose, footOverEdge } from './venus-edge-sit.js?v=swing-v1';
import { CHAIR_FEET, CHAIR_SIT, chairSitPose, chairStep, createChairRest } from './venus-chair-sit.js?v=swing-v1';
import { poseFingers } from './venus-hands.js?v=falls-v1';
// Visual pose only: the street player retains ownership of trajectory and contacts.
const HAND_ROOM = .2; // Half a hand plus her cuff, as a fraction of thigh length.

export function createVenusJumpPose(THREE, root, visual, { random = Math.random, sway = Math.random } = {}) {
  const bones = new Map();
  visual.traverse(node => { if (node.isBone) bones.set(node.name.toLowerCase().replace(/[^a-z0-9]/g, '').replace(/^(mixamorig\d*|def|bip01)/, ''), node); });
  const find = (...names) => names.map(n => bones.get(n)).find(Boolean);
  const chains = ['left', 'right'].map(side => {
    const suffix = side[0];
    const part = (...names) => find(...names.flatMap(n => [n + suffix, side + n, suffix + n, n + side]));
    return { shoulder: part('shoulder', 'clavicle'), thigh: part('thigh', 'thighstretch', 'upleg'), shin: part('legstretch', 'shin', 'shinstretch', 'leg', 'calf'), foot: part('foot'), arm: part('armstretch', 'upperarm', 'arm'), forearm: part('forearmstretch', 'forearm', 'lowerarm'), hand: part('hand'), finger: part('cmiddle1', 'fmiddle01', 'middle01', 'handmiddle1'), index: part('cindex1', 'findex01'), ring: part('cring1', 'fring01'), pinky: part('cpinky1', 'fpinky01'), thumb: part('cthumb1', 'fthumb01') };
  });
  const chest = find('spine03x', 'spine02x', 'chest', 'spine2');
  const midSpineRaw = find('spine02x', 'spine2');
  const midSpine = midSpineRaw && midSpineRaw !== chest ? midSpineRaw : null;
  const hips = find('rootx', 'hips', 'pelvis');
  let savedHips = null;
  const saved = new Map();
  const roofBalance = createRoofBalance(sway);
  const lowerSpine = find('spine01x', 'spine', 'spine1');
  let idleTime = 0, holdTime = 5 + random() * 5;
  let idleWeight = 0, shift = 0, shiftTarget = 0;
  const head = find('headx', 'head');
  const previousPose = new Map();
  let planted = null;
  let seatSelected = false, seatBlend = 0, seatDir = 0;
  let edgePose = null; // Her limbs on the way down onto a ledge or back up; see venus-edge-sit.js.
  let chairPose = null; // The same for a chair; see venus-chair-sit.js.
  const chairRest = createChairRest(random);
  let edgeRising = 0; // 0 on the way down, 1 on the way up; eased across if she changes her mind halfway.
  const CROSS = { beyond: .2, above: .36, forward: .2, across: .26 }; // Her upper leg over the other knee, in thigh lengths.
  const EDGE_LEAD = 0; // The leg that goes over first.
  let seatSettle = 0, standSettle = 0, seatStandUrgent = false;
  let seatAnkleHeight = null;
  let hipWidth = null;
  let seatPadding = null; // Measured from her model the first time she sits.
  const plantedHands = new Map();
  const handRest = [0, 0];
  const rimHold = [0, 0]; // How far each hand has gone from resting on a roof to holding its edge.
  let lapHeight = null;
  const wantsRest = [0, 0];
  let clinging = 0, braceHold = 0, thrownHold = 0, caught = null; // Holding on while the vehicle brakes, pulls away or turns.
  let feetDown = false; // Something below the seat is close enough to stand her feet on.
  const SIT_DOWN_DURATION = .96;
  const STAND_UP_DURATION = .88;
  const STAND_UP_WALK_DURATION = .58;
  const SEAT_SETTLE_DURATION = .36;
  const STAND_SETTLE_DURATION = .30;
  const roofStretchInterval = () => 6 + random() * 5;
  const SWING_MIN_DURATION = 12;
  const SWING_EXTRA_DURATION = 5;
  const SWING_RISE = 1.25;
  const SWING_RELEASE = 1.4;
  const SWING_FREQ_RAD = 4.1;
  const CROSS_DURATION = 8;
  let seatedLegMode = 'none', lastSeatedLegMode = 'none';
  let seatedLegClock = 0, seatedLegWait = 0, seatedLegDuration = 0;
  let crossedLeg = 0, crossKeepHandsOnRoof = false;
  let swingPhase = 0, swingLead = 0, swingWeight = 0;
  let swingPeak = 1, swingModPhase = 0, swingFreq = SWING_FREQ_RAD;
  let lounging = false, stretchWait = null, stretchHold = 0, stretch = 0, stretchSideways = false;
  const stretchRise = .85, stretchRelease = 1;
  let runBlend = 0, runPhase = 0, runHop = 0;
  let age = 0, launch = 6.8, peak = 0, recovery = 0, intensity = 0;
  let recoveryDuration = .28;
  let landingStyle = 'standard', landingMode = 'two-foot', landingLead = 0;
  let flightStart = null;
  let roofDeparture = false;
  let threePoint = 0;
  const landing = createLandingResponse();
  let landingFeet = null, landingClock = 0;
  let lead = 0;
  const strideWeight = createStrideWeight();
  let gait = null, gaitPose = null, gaitFade = null, brakeStep = null, hipsTurn = null, lastYaw = 0;
  const clamp01 = n => Math.min(1, Math.max(0, n));
  const smooth01 = (value, min, max) => {
    const t = clamp01((value - min) / Math.max(1e-5, max - min));
    return t * t * (3 - 2 * t);
  };
  const quintic01 = t => {
    const s = clamp01(t);
    return s * s * s * (10 + s * (-15 + 6 * s));
  };
  const easeGravityDrop = t => {
    const s = clamp01(t);
    return .5 * (s * s * (2.6 - 1.6 * s)) + .5 * quintic01(s);
  };
  const v = () => new THREE.Vector3();
  const q = () => new THREE.Quaternion();
  function aim(bone, child, direction, blend) {
    if (!bone || !child) return;
    root.updateMatrixWorld(true);
    const current = child.getWorldPosition(v()).sub(bone.getWorldPosition(v())).normalize();
    const target = direction.normalize().applyQuaternion(root.getWorldQuaternion(q()));
    const rotation = q().setFromUnitVectors(current, target);
    const parent = bone.parent.getWorldQuaternion(q());
    const desired = parent.clone().invert().multiply(rotation).multiply(parent).multiply(bone.quaternion);
    bone.quaternion.slerp(desired, blend);
  }
  function flattenPalm(chain, direction, weight, normal = null) {
    const { hand, finger, index, pinky, thumb } = chain;
    if (![finger, index, pinky, thumb].every(joint => joint?.parent === hand)) {
      aim(hand, finger, direction, weight);
      return;
    }

    // The knuckles define the palm plane. The thumb identifies its underside
    // on both mirrored hands, so the wrist bends without rolling palm-up.
    const along = index.position.clone().add(pinky.position).multiplyScalar(.5).normalize();
    const across = index.position.clone().sub(pinky.position);
    const palmNormal = across.cross(along).normalize();
    if (palmNormal.dot(thumb.position) < 0) palmNormal.negate();

    const parentInverse = hand.parent.getWorldQuaternion(q()).invert();
    const frame = root.getWorldQuaternion(q());
    const forward = direction.clone().normalize().applyQuaternion(frame).applyQuaternion(parentInverse);
    const down = (normal ? normal.clone().multiplyScalar(-1).applyQuaternion(frame) : v().set(0, -1, 0)).applyQuaternion(parentInverse);
    const rotation = q().setFromUnitVectors(along, forward);
    const palmDown = palmNormal.applyQuaternion(rotation);
    const roll = Math.atan2(forward.dot(palmDown.clone().cross(down)), palmDown.dot(down));
    hand.quaternion.slerp(q().setFromAxisAngle(forward, roll).multiply(rotation), weight);
  }
  // Each finger as its joints from knuckle to tip.
  function fingerJoints(chain) {
    return [chain.index, chain.finger, chain.ring, chain.pinky].filter(joint => joint?.parent === chain.hand).map(joint => {
      const joints = [joint];
      while (joint = joint.children.find(child => child.isBone)) joints.push(joint);
      return joints;
    });
  }
  // Distances from her wrist to the middle knuckle and from there to the fingertip.
  function measureHand(chain, thighLength) {
    const joints = fingerJoints(chain).find(finger => finger[0] === chain.finger);
    if (!joints) return { knuckle: thighLength * .2, finger: thighLength * .2 };
    const at = bone => root.worldToLocal(bone.getWorldPosition(v()));
    let finger = 0, last = 0;
    for (let i = 1; i < joints.length; i++) finger += last = at(joints[i]).distanceTo(at(joints[i - 1]));
    const knuckle = at(joints[0]).distanceTo(at(chain.hand));
    return { knuckle, finger: finger ? finger + last * .8 : knuckle };
  }
  // Turns her fingers toward a pose of their own; see POSES in venus-hands.js.
  function curlFingers(chain, pose, weight) {
    chain.hand?.traverse?.(bone => { if (bone.userData?.finger && !saved.has(bone)) saved.set(bone, bone.quaternion.clone()); });
    poseFingers(chain.hand, pose, weight);
  }
  // Uncurl the fingers so they lie along whatever the palm is resting on.
  function layFingers(chain, direction, weight) {
    for (const joints of fingerJoints(chain)) {
      for (let i = 0; i < joints.length - 1; i++) {
        if (!saved.has(joints[i])) saved.set(joints[i], joints[i].quaternion.clone());
        aim(joints[i], joints[i + 1], direction.clone(), weight);
      }
    }
  }
  function reachPoint(upper, lower, end, target, pole, weight) {
    const start = root.worldToLocal(upper.getWorldPosition(v()));
    const joint = root.worldToLocal(lower.getWorldPosition(v()));
    const tip = root.worldToLocal(end.getWorldPosition(v()));
    const a = start.distanceTo(joint), b = joint.distanceTo(tip);
    if (Math.min(a, b) < .0001) return;
    const axis = target.clone().sub(start);
    const distance = Math.min(a + b - .0001, Math.max(Math.abs(a - b) + .0001, axis.length()));
    axis.normalize();
    pole.addScaledVector(axis, -pole.dot(axis)).normalize();
    const along = (a * a - b * b + distance * distance) / (2 * distance);
    const bend = Math.sqrt(Math.max(0, a * a - along * along));
    aim(upper, lower, axis.clone().multiplyScalar(along).addScaledVector(pole, bend), weight);
    root.updateMatrixWorld(true);
    const nextJoint = root.worldToLocal(lower.getWorldPosition(v()));
    aim(lower, end, start.addScaledVector(axis, distance).sub(nextJoint), weight);
  }
  function limbLength(chain) {
    const at = bone => root.worldToLocal(bone.getWorldPosition(v()));
    return at(chain.thigh).distanceTo(at(chain.shin)) + at(chain.shin).distanceTo(at(chain.foot));
  }
  function applyRun(delta, distance, running, onStrike) {
    runBlend += ((running ? 1 : 0) - runBlend) * (1 - Math.exp(-delta * 14));
    if (runBlend < .01 || !chains.every(c => c.thigh && c.shin && c.foot)) return false;
    root.updateMatrixWorld(true);
    const local = bone => root.worldToLocal(bone.getWorldPosition(v()));
    const legLength = c => local(c.thigh).distanceTo(local(c.shin)) + local(c.shin).distanceTo(local(c.foot));
    const stride = (legLength(chains[0]) + legLength(chains[1])) * .75;
    if (stride < .001) return false;
    // World travel is scaled to the street and can be several times faster
    // than the rig can cycle its legs. Keep the upper cadence human.
    const advance = Math.min(distance / stride, delta * 1.95);
    const nextPhase = runPhase + advance;
    if (running && runBlend > .5 && advance < .5 && Math.floor(nextPhase * 2) !== Math.floor(runPhase * 2)) onStrike?.();
    runPhase = nextPhase % 1;
    // Both feet leave the ground briefly between steps.
    const float = ((runPhase + .16) % .5) / .2;
    runHop = float < 1 ? Math.sin(Math.PI * float) ** 2 * legLength(chains[0]) * .07 * runBlend : 0;

    for (const bone of [chest, lowerSpine]) {
      if (!bone) continue;
      if (!saved.has(bone)) saved.set(bone, bone.quaternion.clone());
      const axis = v().set(1, 0, 0).applyQuaternion(root.getWorldQuaternion(q()))
        .applyQuaternion(bone.parent.getWorldQuaternion(q()).invert());
      bone.quaternion.premultiply(q().setFromAxisAngle(axis, .12 * runBlend));
    }
    if (chest) {
      // Shoulders turn against the hips, following the arms.
      const axis = v().set(0, 1, 0).applyQuaternion(root.getWorldQuaternion(q()))
        .applyQuaternion(chest.parent.getWorldQuaternion(q()).invert());
      chest.quaternion.premultiply(q().setFromAxisAngle(axis, Math.cos(runPhase * Math.PI * 2) * .13 * runBlend));
    }

    // Let the supporting leg lengthen while the other heel folds back,
    // then drive the knee up and through for the next contact.
    const stance = .38;
    chains.forEach((c, i) => {
      const phase = (runPhase + i * .5) % 1;
      const swing = clamp01((phase - stance) / (1 - stance));
      const flow = swing * swing * (3 - 2 * swing);
      const leg = legLength(c);
      const travel = (phase < stance ? .42 - phase / stance : flow - .58) * leg * 1.02;
      const recovery = Math.sin(Math.PI * swing ** .78) ** 2;
      const lift = recovery * .44 * leg;
      const target = local(c.thigh);
      target.y -= .9 * leg - lift;
      target.z += travel;
      // Push off the toe, then level the shoe before it lands.
      const toe = clamp01((phase - stance * .55) / (stance * .45)) * (1 - smooth01(swing, .45, .95));
      const shoe = q().setFromAxisAngle(v().set(1, 0, 0).applyQuaternion(root.getWorldQuaternion(q())), toe * .85)
        .multiply(c.foot.getWorldQuaternion(q()));
      for (const bone of [c.thigh, c.shin, c.foot, c.arm, c.forearm]) {
        if (bone && !saved.has(bone)) saved.set(bone, bone.quaternion.clone());
      }
      reachPoint(c.thigh, c.shin, c.foot, target, v().set(0, 0, 1), runBlend);
      root.updateMatrixWorld(true);
      c.foot.quaternion.slerp(c.foot.parent.getWorldQuaternion(q()).invert().multiply(shoe), runBlend);

      const armSwing = -Math.cos(phase * Math.PI * 2);
      const side = i ? -1 : 1;
      aim(c.arm, c.forearm, v().set(side * .16, -1, armSwing * .85 - .12), runBlend);
      aim(c.forearm, c.hand, v().set(side * -.06, -.12 + armSwing * .62, .9), runBlend);
    });
    return true;
  }

  // Ties standing, walking, sprinting and stopping together: poses melt into each other,
  // her weight trails her feet, and a sprint ends on a planted foot.
  function applyGait(delta, { running, moving, travel, velocity, braking, reversing, reducedMotion, onStrike }) {
    if (!velocity || !hips || !chains.every(c => c.thigh && c.shin && c.foot)) return false;
    root.updateMatrixWorld(true);
    const frame = root.getWorldQuaternion(q());
    const local = bone => root.worldToLocal(bone.getWorldPosition(v()));
    const facing = v().set(0, 0, 1).applyQuaternion(frame);
    const yaw = Math.atan2(facing.x, facing.z);
    const turned = gaitPose ? Math.atan2(Math.sin(yaw - lastYaw), Math.cos(yaw - lastYaw)) : 0;
    lastYaw = yaw;
    const leg = limbLength(chains[0]);
    const body = strideWeight.step(delta, { x: velocity.x, z: velocity.z, yaw, reducedMotion });
    const tracked = [lowerSpine, chest, ...chains.flatMap(c => [c.thigh, c.shin, c.foot, c.arm, c.forearm])].filter(Boolean);
    for (const bone of tracked) if (!saved.has(bone)) saved.set(bone, bone.quaternion.clone());
    if (head && !saved.has(head)) saved.set(head, head.quaternion.clone());
    if (!savedHips) savedHips = hips.position.clone();
    if (!hipsTurn) hipsTurn = hips.quaternion.clone();
    const standing = chains.map(c => ({ point: local(c.foot), rotation: frame.clone().invert().multiply(c.foot.getWorldQuaternion(q())) }));

    const next = braking ? 'brake' : running ? 'run' : moving ? 'walk' : 'idle';
    if (gaitPose && next !== gait) {
      gaitFade = { ...gaitPose, time: 0 };
      const pace = Math.hypot(velocity.x, velocity.z);
      if (braking && gait === 'run' && pace > 2 && !reducedMotion) {
        const front = gaitPose.feet[1].z > gaitPose.feet[0].z ? 1 : 0;
        const direction = v().set(velocity.x, 0, velocity.z).applyQuaternion(frame.clone().invert()).normalize();
        brakeStep = {
          front, time: 0, landed: false, from: gaitPose.feet.map(p => p.clone()),
          plant: v().set(standing[front].point.x, 0, 0).addScaledVector(direction, leg * .56),
        };
      } else if (next === 'run' || next === 'walk') brakeStep = null;
    }
    gait = next;

    if (gaitFade) {
      gaitFade.time += delta;
      const keep = 1 - smooth01(gaitFade.time, 0, next === 'run' ? .14 : .22);
      if (keep <= 0) gaitFade = null;
      else {
        for (const bone of tracked) {
          const from = gaitFade.bones.get(bone);
          if (from) bone.quaternion.slerp(from, keep);
        }
        hips.position.lerp(gaitFade.hips, keep);
        hips.quaternion.slerp(gaitFade.turn, keep);
      }
    }

    const tip = (bone, x, z, radians) => {
      if (!bone || Math.abs(radians) < 1e-4) return;
      const axis = v().set(x, 0, z).applyQuaternion(root.getWorldQuaternion(q()))
        .applyQuaternion(bone.parent.getWorldQuaternion(q()).invert());
      bone.quaternion.premultiply(q().setFromAxisAngle(axis, radians));
    };
    tip(lowerSpine, 1, 0, body.lean * .5);
    tip(chest, 1, 0, body.lean * .5);
    tip(head, 1, 0, -body.lean * .7);
    tip(lowerSpine, 0, 1, -body.roll * .6);
    tip(chest, 0, 1, -body.roll * .4);
    tip(head, 0, 1, body.roll * .6);

    if (brakeStep) {
      const step = brakeStep;
      step.time += delta;
      // Keep the planted foot still while her body travels over it.
      const along = v().set(velocity.x, 0, velocity.z).applyQuaternion(frame.clone().invert());
      if (along.length() > .01) step.plant.addScaledVector(along.normalize(), -travel);
      step.plant.applyQuaternion(q().setFromAxisAngle(v().set(0, 1, 0), -turned));
      const settle = smooth01(step.time, .3, .56);
      const hold = 1 - settle, sink = smooth01(step.time, 0, .1) * hold;
      const pelvis = local(hips);
      pelvis.y -= leg * .09 * sink;
      pelvis.z -= leg * .05 * sink;
      hips.position.copy(hips.parent.worldToLocal(root.localToWorld(pelvis)));
      root.updateMatrixWorld(true);
      if (!step.landed && step.time >= .06) { step.landed = true; onStrike?.(); }
      chains.forEach((c, i) => {
        const front = i === step.front, home = standing[i].point;
        const plant = step.plant.clone();
        plant.y = home.y;
        // The front foot plants at once; the other swings up beside her, then the front one steps back in.
        const target = front
          ? step.from[i].clone().lerp(plant, smooth01(step.time, 0, .07)).lerp(home, settle)
          : step.from[i].clone().lerp(home, smooth01(step.time, .06, .36));
        const lift = front ? Math.sin(Math.PI * settle) * Math.min(1, plant.distanceTo(home) / leg * 2)
          : Math.sin(Math.PI * smooth01(step.time, .06, .36));
        target.y = Math.max(home.y, target.y) + leg * (front ? .05 : .07) * lift;
        reachPoint(c.thigh, c.shin, c.foot, target, v().set(i ? -.12 : .12, 0, 1), 1);
        root.updateMatrixWorld(true);
        const heel = front ? -.3 * (1 - smooth01(step.time, .04, .16)) : .5 * (1 - smooth01(step.time, .06, .34));
        const sole = frame.clone().multiply(q().setFromAxisAngle(v().set(1, 0, 0), heel)).multiply(standing[i].rotation);
        c.foot.quaternion.copy(c.foot.parent.getWorldQuaternion(q()).invert().multiply(sole));
        const side = i ? -1 : 1;
        aim(c.arm, c.forearm, v().set(side * .5, -.8, front ? -.3 : .4), sink * .6);
        aim(c.forearm, c.hand, v().set(side * .25, -.35, .8), sink * .6);
      });
      if (step.time >= .56) brakeStep = null;
    }
    root.updateMatrixWorld(true);
    gaitPose = {
      bones: new Map(tracked.map(bone => [bone, bone.quaternion.clone()])),
      hips: hips.position.clone(), turn: hips.quaternion.clone(), feet: chains.map(c => local(c.foot)),
    };
    return Boolean(gaitFade || brakeStep);
  }
  function resetGait() {
    if (!gaitPose) return;
    gait = gaitPose = gaitFade = brakeStep = null;
    strideWeight.reset();
  }

  function applyStandingIdle(delta, stationary) {
    idleWeight += ((stationary ? 1 : 0) - idleWeight) * (1 - Math.exp(-delta * 8));
    if (idleWeight < .002) return;
    idleTime += delta;
    if (stationary) {
      holdTime -= delta;
      if (holdTime <= 0) {
        const next = [-1, 0, 1].filter(value => value !== shiftTarget);
        shiftTarget = next[Math.floor(sway() * next.length)];
        holdTime = 5 + sway() * 5;
      }
    }
    shift += (shiftTarget - shift) * (1 - Math.exp(-delta * 2));
    const weight = shift * idleWeight;
    const breath = Math.sin(idleTime * 1.55) * idleWeight;
    const frame = root.getWorldQuaternion(q());
    const local = bone => root.worldToLocal(bone.getWorldPosition(v()));
    function tilt(bone, x, y, z, amount) {
      if (!bone || Math.abs(amount) < 1e-5) return;
      if (!saved.has(bone)) saved.set(bone, bone.quaternion.clone());
      const axis = v().set(x, y, z).applyQuaternion(frame)
        .applyQuaternion(bone.parent.getWorldQuaternion(q()).invert());
      bone.quaternion.premultiply(q().setFromAxisAngle(axis, amount));
    }

    if (stationary && hips && Math.abs(weight) > .002 && chains.every(c => c.thigh && c.shin && c.foot)) {
      const ankles = chains.map(c => ({
        point: local(c.foot),
        rotation: c.foot.getWorldQuaternion(q()),
        pole: local(c.shin).sub(local(c.thigh)),
      }));
      const leg = local(chains[0].thigh).distanceTo(local(chains[0].shin));
      savedHips = hips.position.clone();
      const pelvis = local(hips);
      pelvis.x += leg * .075 * weight;
      // Let the unloaded knee soften while keeping the two shoe targets fixed.
      pelvis.y -= leg * .028 * Math.abs(weight);
      hips.position.copy(hips.parent.worldToLocal(root.localToWorld(pelvis)));
      tilt(hips, 0, 0, 1, weight * .045);
      chains.forEach((c, i) => {
        for (const bone of [c.thigh, c.shin, c.foot]) saved.set(bone, bone.quaternion.clone());
        const { point, rotation, pole } = ankles[i];
        pole.z += leg * .12;
        reachPoint(c.thigh, c.shin, c.foot, point, pole, 1);
        c.foot.quaternion.copy(c.foot.parent.getWorldQuaternion(q()).invert().multiply(rotation));
      });
    }
    tilt(lowerSpine, 0, 0, 1, -weight * .042);
    tilt(chest, 1, 0, 0, breath * .012);
    tilt(chest, 0, 0, 1, -weight * .018);
    chains.forEach((c, i) => {
      const side = i ? -1 : 1;
      const ease = Math.sin(idleTime * (i ? .53 : .71) + i * 2.1) * idleWeight;
      tilt(c.shoulder, 0, 0, 1, side * ease * .014 - weight * .012);
      tilt(c.arm, 1, 0, 0, ease * .018);
      tilt(c.forearm, 0, 0, 1, side * ease * .014);
      tilt(c.hand, 1, 0, 0, ease * .019);
    });
  }

  // Read a world-space surface in her own frame.
  function surfaceFrame(surface) {
    return (x, z) => {
      const point = root.localToWorld(v().set(x, 0, z));
      const y = surface(point.x, point.z);
      return Number.isFinite(y) ? root.worldToLocal(point.set(point.x, y, point.z)).y : -Infinity;
    };
  }
  return {
    // Her torso sways with the vehicle after the pose is solved. Keep the palms where they landed.
    holdHands() {
      if (!plantedHands.size) return;
      root.updateMatrixWorld(true);
      for (const [chain, hold] of plantedHands) {
        reachPoint(chain.arm, chain.forearm, chain.hand, hold.wrist, hold.elbowPole.clone(), 1);
        flattenPalm(chain, hold.fingers, 1, hold.palmNormal);
      }
    },
    // Height of her running step above the ground, in her own units.
    get runHop() { return runHop; },
    restore() { runHop = 0; if (hipsTurn) { hips.quaternion.copy(hipsTurn); hipsTurn = null; } if (savedHips && hips) { hips.position.copy(savedHips); savedHips = null; } saved.forEach((rotation, bone) => bone.quaternion.copy(rotation)); saved.clear(); },
    get seatSelected() { return seatSelected; },
    get seated() { return seatBlend > .01; },
    get seatedBlend() { return seatBlend; },
    // Whether her legs are still and both hands on the edge, and whether she is holding on against a jolt.
    get legsResting() { return seatedLegMode === 'none' && stretch < .01; },
    get bracing() { return braceHold > 0; },
    // Thrown hard enough to grab hold whatever she is doing, and not just a stop or a turn like any other.
    get thrown() { return thrownHold > 0; },
    // Something else has her legs, so she won't start to cross or swing them.
    set lounging(value) { lounging = value; },
    get swingingLegs() { return seatedLegMode === 'swing' && swingWeight > .01; },
    get seatedGazeReady() { return seatSelected && seatBlend > .96 && stretch < .01; },
    get recovering() { return recovery > 0; },
    // Ordinary landings leave her legs free to run on; the others keep their own footwork.
    get landingHoldsFeet() { return recovery > 0 && (threePoint > 0 || landingStyle !== 'standard'); },
    apply({ delta, runDistance = 0, running = false, onRunStrike, velocity = null, braking = false, reversing = false, standFromSeat = false, knock = null, onKnock, groundIdle = false, reducedMotion = false, flipProgress = 0, flipDirection, gapLeap = null, landingStyle: nextLandingStyle = null, landingMode: nextLandingMode = null, landingLead: nextLandingLead = 0, previousFootHeight = 0, departedRoof = false, toggleSeat = false, vault = null, seat = null, climb = null, airborne, jumped, landed = false, impactVelocity = 0, surfaceRelativeSpeed = 0, momentum = null, soft = false, groundBelow = null, landingSurface = null, height = 0, riding = false, vehicle = null, vy, speed, reverse }) {
      const eligible = Boolean(seat && (riding || seat.chair || seat.grounded) && !airborne && !climb && speed < .1 && hips && chains.every(c => c.thigh && c.shin && c.foot));
      if (!eligible || standFromSeat) {
        if (standFromSeat && seatBlend > .01) seatStandUrgent = true;
        seatSelected = false;
      } else if (toggleSeat) {
        seatSelected = !seatSelected;
        if (seatSelected) seatStandUrgent = false;
      }
      const targetSeat = eligible && seatSelected ? 1 : 0;
      const prevSeatBlend = seatBlend;
      if (jumped || airborne || (!riding && !seat?.chair && !seat?.grounded)) {
        seatBlend = 0;
        seatDir = 0;
        seatSettle = 0;
        standSettle = 0;
        seatStandUrgent = false;
        seatAnkleHeight = null;
      } else if (reducedMotion) {
        seatBlend = targetSeat;
        seatDir = 0;
        seatSettle = 0;
        standSettle = 0;
      } else {
        const dtSeat = Math.max(0, Math.min(delta, .1));
        const overEdge = Boolean(seat?.surface && !seat.chair && !seat.feet);
        if (targetSeat > seatBlend + 1e-4) {
          seatDir = 1;
          standSettle = 0;
          seatBlend = Math.min(1, seatBlend + dtSeat / (overEdge ? EDGE_SIT.down : seat?.chair ? CHAIR_SIT.down : SIT_DOWN_DURATION));
          if (seatBlend >= 1 - 1e-4 && prevSeatBlend < 1 - 1e-4) {
            seatBlend = 1;
            seatDir = 0;
            seatSettle = 1;
          }
        } else if (targetSeat < seatBlend - 1e-4 && seat?.chair && !chairRest.settled) {
          seatDir = 0; // Her feet go back to the floor first.
        } else if (targetSeat < seatBlend - 1e-4) {
          seatDir = -1;
          seatSettle = 0;
          const hurried = seatStandUrgent || !eligible;
          const timing = overEdge ? EDGE_SIT : seat?.chair ? CHAIR_SIT : null;
          const riseDuration = timing ? (hurried ? timing.upToWalk : timing.up)
            : hurried ? STAND_UP_WALK_DURATION : STAND_UP_DURATION;
          seatBlend = Math.max(0, seatBlend - dtSeat / riseDuration);
          if (seatBlend <= 1e-4 && prevSeatBlend > 1e-4) {
            seatBlend = 0;
            seatDir = 0;
            seatStandUrgent = false;
            standSettle = 1;
          }
        } else {
          seatBlend = targetSeat;
          seatDir = 0;
        }
        if (seatSettle > 0) seatSettle = Math.max(0, seatSettle - dtSeat / SEAT_SETTLE_DURATION);
        if (standSettle > 0) standSettle = Math.max(0, standSettle - dtSeat / STAND_SETTLE_DURATION);
      }
      if (seat?.chair && seatBlend > .01) chairRest.update(Math.max(0, Math.min(delta, .1)), { down: targetSeat && seatBlend > .96, leaving: !targetSeat, reducedMotion });
      else chairRest.reset();
      const balance = roofBalance.update(delta, vehicle, riding && !airborne && !climb);
      const roofEdgeSeated = Boolean(targetSeat && !knock && !jumped && !seat?.chair && !seat?.feet && !feetDown && seat?.handSupports);
      feetDown = false;
      const jolt = balance && seatBlend > .96 ? Math.hypot(balance.forward, balance.lateral) : 0;
      if (jolt > .025) braceHold = 1.2;
      else braceHold = Math.max(0, braceHold - delta);
      thrownHold = jolt > .11 ? 1.2 : Math.max(0, thrownHold - delta);
      clinging += ((braceHold > 0 ? 1 : 0) - clinging) * (1 - Math.exp(-(braceHold > 0 ? 9 : 2.5) * delta));
      if (!roofEdgeSeated) {
        stretchWait = null;
        stretch = 0;
      } else if (seatBlend > .96 && balance?.speed > .12 && seatedLegMode !== 'swing' && !braceHold && !lounging) {
        stretchWait ??= roofStretchInterval();
        if (stretchWait > 0 && stretchWait <= delta) {
          stretchHold = 5 + random() * 3;
          stretchSideways = random() < .5;
        }
        stretchWait -= delta;
        const elapsed = -stretchWait;
        const duration = stretchRise + stretchHold + stretchRelease;
        const lift = clamp01(Math.min(elapsed / stretchRise, (duration - elapsed) / stretchRelease));
        stretch = elapsed >= 0 ? lift * lift * (3 - 2 * lift) : Math.max(0, stretch - delta / stretchRelease);
        if (elapsed >= duration) stretchWait = roofStretchInterval();
      } else {
        // Braking to a stop or swinging legs releases the stretch cleanly; holding on does it fast.
        if (seatedLegMode !== 'swing') stretchWait = null;
        stretch = Math.max(0, stretch - delta / (braceHold ? .3 : stretchRelease));
      }
      if (!roofEdgeSeated) {
        seatedLegMode = 'none';
        lastSeatedLegMode = 'none';
        seatedLegClock = seatedLegWait = seatedLegDuration = 0;
        crossKeepHandsOnRoof = false;
        swingPhase = 0;
      } else if (seatBlend > .96) {
        if (seatedLegMode === 'none') {
          if (!seatedLegWait) seatedLegWait = 3.5 + random() * 3;
          seatedLegClock = lounging ? 0 : seatedLegClock + delta;
          if (seatedLegClock >= seatedLegWait) {
            const swingChance = reducedMotion
              ? 0
              : lastSeatedLegMode === 'cross'
                ? .72
                : lastSeatedLegMode === 'swing'
                  ? .35
                  : .55;
            if (stretch < .01 && random() < swingChance) {
              seatedLegMode = 'swing';
              lastSeatedLegMode = 'swing';
              seatedLegClock = 0;
              seatedLegDuration = SWING_MIN_DURATION + random() * SWING_EXTRA_DURATION;
              swingPhase = 0;
              swingLead = random() < .5 ? 0 : 1;
              // Vary peak swing depth up to 1.0 (furthest swing), paired with a matching playful cadence.
              swingPeak = .68 + random() * .32;
              swingModPhase = random() * Math.PI * 2;
              swingFreq = SWING_FREQ_RAD * (.86 + .16 * swingPeak);
            } else {
              seatedLegMode = 'cross';
              lastSeatedLegMode = 'cross';
              seatedLegClock = 0;
              seatedLegDuration = CROSS_DURATION;
              crossedLeg = random() < .5 ? 0 : 1;
              crossKeepHandsOnRoof = random() < .5;
            }
          }
        } else if (seatedLegMode === 'swing') {
          seatedLegClock += delta;
          swingPhase += delta * swingFreq;
          const totalSwing = SWING_RISE + seatedLegDuration + SWING_RELEASE;
          if (seatedLegClock >= totalSwing) {
            seatedLegMode = 'none';
            seatedLegClock = seatedLegWait = seatedLegDuration = 0;
          }
        } else {
          seatedLegClock += delta;
          if (seatedLegClock >= seatedLegDuration) {
            seatedLegMode = 'none';
            seatedLegClock = seatedLegWait = seatedLegDuration = 0;
          }
        }
      }
      const crossPhase = seatedLegMode === 'cross' && seatedLegDuration > 0
        ? clamp01(Math.min(seatedLegClock / 1.25, (seatedLegDuration - seatedLegClock) / 1.25))
        : 0;
      if (seat?.chair) crossedLeg = chairRest.leg;
      const crossWeight = seat?.chair ? chairRest.weight : crossPhase * crossPhase * (3 - 2 * crossPhase) * (1 - clinging);
      const totalSwing = SWING_RISE + seatedLegDuration + SWING_RELEASE;
      const swingRamp = seatedLegMode === 'swing' && seatedLegDuration > 0
        ? clamp01(Math.min(seatedLegClock / SWING_RISE, (totalSwing - seatedLegClock) / SWING_RELEASE))
        : 0;
      swingWeight = swingRamp * swingRamp * (3 - 2 * swingRamp) * (1 - clinging);
      const swingEbb = .725 + .275 * Math.sin(swingModPhase + seatedLegClock * .62);
      const swingScale = swingWeight * Math.min(1, swingPeak * swingEbb);
      const roof = seatSelected || seatBlend > .01 ? balance : null;
      if (climb || vault) flightStart = null;
      else if (jumped || (airborne && flightStart === null)) {
        flightStart = previousFootHeight;
        roofDeparture = departedRoof;
        threePoint = 0;
        lead = 1 - lead; // Take turns, so repeated jumps do not mirror each other.
      }
      if (jumped) {
        recovery = 0;
        peak = height;
        planted = null;
        landingStyle = 'standard';
        landingMode = 'two-foot';
      }
      if (airborne) peak = Math.max(peak, height);
      if (landed) {
        const drop = flightStart === null ? 0 : flightStart - height;
        landingStyle = nextLandingStyle || 'standard';
        landingMode = nextLandingMode || 'two-foot';
        landingLead = nextLandingLead ? 1 : 0;
        threePoint = !riding && (drop > .45 || (roofDeparture && drop > .2)) && impactVelocity > (roofDeparture ? 2.5 : 6)
          ? clamp01(.78 + drop * .13 + impactVelocity * .018) : 0;
        flightStart = null;
        intensity = Math.min(1, .15 + impactVelocity / 20 + Math.max(0, peak - height) / 16 + Math.min(.15, surfaceRelativeSpeed / 30));
        recoveryDuration = threePoint
          ? .85 + .15 * threePoint
          : landingStyle === 'running' && landingMode === 'one-foot'
            ? .26 + intensity * .24
            : landingStyle === 'precision'
              ? .26 + intensity * .32
              : .28 + intensity * .4;
        const legSpan = chains[0].shin && chains[0].foot ? limbLength(chains[0]) : 0;
        const floorAt = landingSurface && surfaceFrame(landingSurface);
        landingFeet = null;
        landingClock = 0;
        let missed = 0;
        const travel = momentum
          ? v().set(momentum.x, 0, momentum.z).applyQuaternion(root.getWorldQuaternion(q()).invert()) : v().set(0, 0, 0);
        if (!threePoint && landingStyle === 'standard' && legSpan) {
          root.updateMatrixWorld(true);
          const force = clamp01((impactVelocity - 2) / 8), pace = Math.min(1, Math.abs(travel.z) / 4);
          landingFeet = chains.map((c, i) => {
            const side = i ? -1 : 1, front = i === lead;
            const spot = placeLandingFoot({
              foot: root.worldToLocal(c.foot.getWorldPosition(v())), floorAt, leg: legSpan,
              offsetX: side * legSpan * (.02 + .09 * force),
              offsetZ: legSpan * (front ? .09 + .13 * force + .1 * pace : -.06 - .12 * force),
            });
            if (spot.missed) missed = side;
            return spot;
          });
        }
        const settle = landing.land({ impact: impactVelocity, forward: travel.z, sideways: travel.x, soft, edge: missed, reducedMotion });
        if (landingFeet) recoveryDuration = settle;
        recovery = recoveryDuration;
      }
      const duration = Math.max(.01, recoveryDuration);
      const phase = recovery > 0 ? 1 - recovery / duration : 1;
      const absorption = recovery > 0 ? Math.sin(Math.PI * Math.min(1, phase / .28) / 2) * (1 - Math.max(0, (phase - .28) / .72)) : 0;
      const contact = !airborne && (recovery > 0 || Boolean(roof) || (seat && seatBlend > .01));
      if (climb) { // Posed by venus-climb.js.
        age = 0; peak = height; planted = null; previousPose.clear();
        return false;
      }
      if (!airborne && !contact) {
        age = 0; peak = height; flightStart = null; planted = null; previousPose.clear();
        if (standSettle > .002 && !reducedMotion && hips) {
          const standBounce = Math.sin(Math.PI * (1 - standSettle) * 1.25) * standSettle * standSettle;
          if (chains[0].shin) {
            savedHips = hips.position.clone();
            hips.position.y -= chains[0].shin.position.length() * .026 * standBounce;
          }
          const frameQ = root.getWorldQuaternion(q());
          for (const [bone, angle] of [[lowerSpine, .034 * standBounce], [chest, -.024 * standBounce]]) {
            if (!bone) continue;
            if (!saved.has(bone)) saved.set(bone, bone.quaternion.clone());
            const ax = v().set(1, 0, 0).applyQuaternion(frameQ).applyQuaternion(bone.parent.getWorldQuaternion(q()).invert());
            bone.quaternion.premultiply(q().setFromAxisAngle(ax, angle));
          }
        }
        const gaitState = { running, moving: speed > .08, travel: runDistance, velocity, braking, reversing, reducedMotion, onStrike: onRunStrike };
        if (runDistance > 0 && !braking && applyRun(delta, runDistance, running, onRunStrike)) {
          idleWeight = 0;
          applyGait(delta, gaitState);
          return true;
        }
        if (riding) {
          idleWeight = 0;
          if (chest && balance) {
            if (!saved.has(chest)) saved.set(chest, chest.quaternion.clone());
            const vehicleYaw = Math.PI - vehicle.a;
            const localFrame = chest.parent.getWorldQuaternion(q()).invert()
              .multiply(q().setFromAxisAngle(v().set(0, 1, 0), vehicleYaw));
            chest.quaternion.premultiply(q().setFromAxisAngle(
              v().set(1, 0, 0).applyQuaternion(localFrame), balance.forward * .55,
            ));
            chest.quaternion.premultiply(q().setFromAxisAngle(
              v().set(0, 0, 1).applyQuaternion(localFrame), -balance.lateral * .55,
            ));
          }
        }
        else applyStandingIdle(delta, groundIdle && speed < .08);
        runBlend = 0;
        return applyGait(delta, gaitState);
      }
      resetGait();
      idleWeight = 0;
      const dynamicLanding = contact && recovery > 0 && !roof && !threePoint && seatBlend < .01;
      const freeLanding = dynamicLanding && landingFeet;
      // Run straight out of a landing instead of freezing her stride.
      if (!(freeLanding && runDistance > 0 && applyRun(delta, runDistance, running, onRunStrike))) runBlend = 0;
      const body = dynamicLanding ? landing.step(delta) : null;
      if (body) landingClock += delta;
      const activeOneFootLanding = contact && !roof && !threePoint && seatBlend < .01 && landingMode === 'one-foot' && landingStyle === 'running';
      const activePrecisionLanding = contact && !roof && !threePoint && seatBlend < .01 && landingStyle === 'precision';
      const recoveryRate = speed > .1
        ? (threePoint ? 1.35 : activeOneFootLanding ? 2.0 : 1.7)
        : 1;
      recovery = Math.max(0, recovery - delta * recoveryRate);
      if (jumped) { age = 0; launch = Math.max(6.8, vy); }
      age += delta;
      root.updateMatrixWorld(true);
      // Anchors are relative to the player frame, which already follows the
      // attached vehicle. Walking uses the current gait's foot placement.
      if (contact && (!planted || speed > .1)) {
        planted = chains.map(c => c.foot ? {
          point: root.worldToLocal(c.foot.getWorldPosition(v())),
          rotation: root.getWorldQuaternion(q()).invert().multiply(c.foot.getWorldQuaternion(q())),
        } : null);
      }
      const activeGapLeap = Boolean(airborne && gapLeap && !climb && !vault);
      if (hips && chains[0].shin) {
        savedHips = hips.position.clone();
        const crouch = roof || dynamicLanding
          ? 0
          : contact
            ? absorption * intensity * (activeOneFootLanding ? 1.9 : activePrecisionLanding ? 2.3 : 3)
            : activeGapLeap
              ? .32 * Math.max(0, 1 - age / .10)
              : Math.max(0, 1 - age / .12);
        if (roof) hips.position.x += chains[0].shin.position.length() * (roof.weight - roof.lateral * .15) * roof.blend * seatBlend;
        hips.position.y -= chains[0].shin.position.length() * .08 * crouch;
        if (body && chains[0].foot) {
          // Sink onto the leading leg, hips back, still carrying her momentum.
          const span = limbLength(chains[0]);
          const pelvis = root.worldToLocal(hips.getWorldPosition(v()));
          pelvis.y -= body.hip * span;
          pelvis.z += (body.lean * .12 - Math.max(0, body.hip) * .3) * span * (reverse ? -1 : 1);
          pelvis.x += (body.roll * .2 + (freeLanding && speed < .1 ? (lead ? -1 : 1) * body.hip * .12 : 0)) * span;
          hips.position.copy(hips.parent.worldToLocal(root.localToWorld(pelvis)));
        }
      }
      for (const bone of [lowerSpine, chest, head, ...chains.flatMap(c => [c.thigh, c.shin, c.foot, c.arm, c.forearm])]) if (bone && !saved.has(bone)) saved.set(bone, bone.quaternion.clone());
      const blend = roof ? roof.blend : contact ? Math.min(1, recovery / .12) : Math.min(1, age / (activeGapLeap ? .06 : .075));
      const ascent = contact ? absorption * intensity * .3 : Math.max(0, Math.min(1, vy / launch));
      const tuck = roof ? .7 : contact ? absorption * (.2 + intensity * .65) : Math.max(.12, .45 * Math.max(0, 1 - age / .12), 1 - Math.abs(vy) / launch) * (launch > 8 ? 1 : .72);
      const drive = Math.min(1, speed / 4.8) * (reverse ? -1 : 1);
      const falling = clamp01((-vy - 3) / 6);
      const reaching = airborne && !climb && !vault && !gapLeap && !flipProgress && vy < -1 && Number.isFinite(groundBelow) && groundBelow !== null
        ? smooth01(1 - (height - groundBelow) / (-vy * .3), 0, 1) * .85 : 0;
      const pitchBoneForward = (bone, radians) => {
        if (!bone || Math.abs(radians) < 1e-5) return;
        const parent = bone.parent.getWorldQuaternion(q());
        const axis = v().set(1, 0, 0).applyQuaternion(root.getWorldQuaternion(q())).applyQuaternion(parent.invert());
        bone.quaternion.premultiply(q().setFromAxisAngle(axis, radians));
      };
      const twistBoneYaw = (bone, radians) => {
        if (!bone || Math.abs(radians) < 1e-5) return;
        const parent = bone.parent.getWorldQuaternion(q());
        const axis = v().set(0, 1, 0).applyQuaternion(root.getWorldQuaternion(q())).applyQuaternion(parent.invert());
        bone.quaternion.premultiply(q().setFromAxisAngle(axis, radians));
      };
      const rollBone = (bone, radians) => {
        if (!bone || Math.abs(radians) < 1e-5) return;
        const axis = v().set(0, 0, 1).applyQuaternion(root.getWorldQuaternion(q()))
          .applyQuaternion(bone.parent.getWorldQuaternion(q()).invert());
        bone.quaternion.premultiply(q().setFromAxisAngle(axis, radians));
      };
      if (activeGapLeap && gapLeap.style === 'running') {
        const p = clamp01(gapLeap.progress ?? 0);
        const pushOff = 1 - smooth01(p, .06, .30);
        const midAir = smooth01(p, .06, .26) * (1 - smooth01(p, .68, .96));
        const gather = smooth01(p, .56, .95);
        const leadIdx = gapLeap.leadFoot ? 1 : 0;
        const leadSide = leadIdx === 0 ? 1 : -1;
        const torsoLean = (.24 + .12 * midAir - .06 * gather) * blend;
        pitchBoneForward(lowerSpine, torsoLean * .44);
        pitchBoneForward(chest, torsoLean * .56);
        twistBoneYaw(chest, -leadSide * .14 * (1 - gather * .55) * blend);
        pitchBoneForward(head, -torsoLean * .52);
        chains.forEach((c, i) => {
          const side = i === 0 ? 1 : -1;
          const isLead = i === leadIdx;
          if (isLead) {
            // Leading leg drives forward at takeoff, extends toward the destination, then sets down to strike first.
            const thighY = -.22 * pushOff + -.42 * (1 - pushOff) * (1 - gather) + -.74 * gather;
            const thighZ = .94 * pushOff + .90 * (1 - pushOff) * (1 - gather) + .66 * gather;
            const shinY = -.92 * pushOff + -.86 * (1 - pushOff) * (1 - gather) + -.95 * gather;
            const shinZ = -.34 * pushOff + .46 * (1 - pushOff) * (1 - gather) + .28 * gather;
            aim(c.thigh, c.shin, v().set(side * .07, thighY, thighZ), blend);
            aim(c.shin, c.foot, v().set(0, shinY, shinZ), blend);
            // Ipsilateral arm sweeps back and slightly outward for asymmetric balance, relaxing forward on gather.
            aim(c.arm, c.forearm, v().set(side * (.42 - .12 * gather), -.56 - .08 * gather, -.70 + .82 * gather), blend);
            aim(c.forearm, c.hand, v().set(side * (.26 - .14 * gather), -.42 + .18 * gather, -.24 + .94 * gather), blend);
          } else {
            // Trailing leg pushes off powerfully behind, trails naturally mid-leap, then gathers forward on approach.
            const thighY = -.80 * pushOff + -.74 * (1 - pushOff) * (1 - gather) + -.88 * gather;
            const thighZ = -.58 * pushOff + -.66 * (1 - pushOff) * (1 - gather) + .22 * gather;
            const shinY = -.94 * pushOff + -.56 * (1 - pushOff) * (1 - gather) + -.94 * gather;
            const shinZ = -.34 * pushOff + -.82 * (1 - pushOff) * (1 - gather) + -.26 * gather;
            aim(c.thigh, c.shin, v().set(side * .07, thighY, thighZ), blend);
            aim(c.shin, c.foot, v().set(0, shinY, shinZ), blend);
            // Contralateral arm reaches forward and slightly upward to counterbalance the driving leg.
            aim(c.arm, c.forearm, v().set(side * (.22 + .10 * gather), -.38 - .18 * gather, .88 - .40 * gather), blend);
            aim(c.forearm, c.hand, v().set(side * .08, .12 - .28 * gather, .95 - .15 * gather), blend);
          }
        });
      } else if (activeGapLeap) {
        // Coordinated precision horizontal gap jump (two-foot preparation).
        const p = clamp01(gapLeap.progress ?? 0);
        const gather = smooth01(p, .45, .92);
        const torsoLean = (.15 + .05 * (1 - gather)) * blend;
        pitchBoneForward(lowerSpine, torsoLean * .42);
        pitchBoneForward(chest, torsoLean * .58);
        pitchBoneForward(head, -torsoLean * .45);
        chains.forEach((c, i) => {
          const side = i === 0 ? 1 : -1;
          aim(c.thigh, c.shin, v().set(side * .09, -.56 - .24 * gather, .72 - .16 * gather), blend);
          aim(c.shin, c.foot, v().set(0, -.74 - .22 * gather, -.58 + .82 * gather), blend);
          aim(c.arm, c.forearm, v().set(side * .34, -.46, .58 - .16 * gather), blend);
          aim(c.forearm, c.hand, v().set(side * .12, -.05 - .12 * gather, .86), blend);
        });
      } else {
        if (body) {
          const settle = Math.min(1, recovery / .2);
          pitchBoneForward(lowerSpine, body.lean * .5 * settle);
          pitchBoneForward(chest, body.lean * .6 * settle);
          pitchBoneForward(head, -body.lean * .75 * settle);
          rollBone(lowerSpine, -body.roll * .5 * settle);
          rollBone(chest, -body.roll * .6 * settle);
          if (freeLanding && speed < .1) twistBoneYaw(chest, (lead ? 1 : -1) * body.hip * .5 * settle);
        } else if (chest) {
          if (activeOneFootLanding || activePrecisionLanding) {
            const braceLean = (activeOneFootLanding ? .14 : .12) * absorption * (0.65 + intensity * 0.6) * blend;
            pitchBoneForward(lowerSpine, braceLean * .42);
            pitchBoneForward(chest, braceLean * .58);
          } else {
            const parent = chest.parent.getWorldQuaternion(q());
            const axis = v().set(1, 0, 0).applyQuaternion(root.getWorldQuaternion(q())).applyQuaternion(parent.invert());
            chest.quaternion.premultiply(q().setFromAxisAngle(axis, -(.18 * drive + (contact ? absorption * intensity * .3 : 0)) * blend));
          }
        }
        const trailTouch = activeOneFootLanding ? smooth01(phase, .12, .42) : 1;
        chains.forEach((c, i) => {
          const side = i === 0 ? 1 : -1;
          if (activeOneFootLanding) {
            const isLead = i === landingLead;
            if (isLead) {
              // Lead foot absorbs touchdown first with athletic knee bend.
              aim(c.thigh, c.shin, v().set(side * .06, -1 + tuck * .55, tuck * .95 + .18), blend);
              aim(c.shin, c.foot, v().set(0, -1, -tuck * 1.15 - .12), blend);
              aim(c.arm, c.forearm, v().set(side * (.30 + intensity * .18), -.62, -.12 * (1 - phase) + .24 * phase), blend);
              aim(c.forearm, c.hand, v().set(side * .08, -.28, .66), blend);
            } else {
              // Trailing foot finishes swinging through and sets down smoothly right after the lead foot.
              const swingThrough = 1 - trailTouch;
              aim(c.thigh, c.shin, v().set(side * .06, -.90 + tuck * .35, -.28 * swingThrough + (tuck * .75 + .08) * trailTouch), blend);
              aim(c.shin, c.foot, v().set(0, -.92, -.48 * swingThrough + (-tuck * 1.05) * trailTouch), blend);
              aim(c.arm, c.forearm, v().set(side * (.24 + intensity * .14), -.54, .46 * (1 - phase) + .22 * phase), blend);
              aim(c.forearm, c.hand, v().set(side * .06, -.10, .82), blend);
            }
          } else if (activePrecisionLanding) {
            // Coordinated symmetric two-foot landing absorption.
            aim(c.thigh, c.shin, v().set(side * .08, -1 + tuck * .62, tuck * 1.0 + drive * .10), blend);
            aim(c.shin, c.foot, v().set(0, -1, -tuck * 1.35), blend);
            aim(c.arm, c.forearm, v().set(side * (.28 + intensity * .24), -.58, .36 + absorption * .28), blend);
            aim(c.forearm, c.hand, v().set(side * .08, -.16 + absorption * .16, .82), blend);
          } else if (freeLanding) {
            // Her arms are thrown down and out, then float up to balance. The one opposite the front foot leads.
            const reach = Math.max(-.15, body.arms), swing = i === lead ? -.35 : .75;
            const hold = blend * (speed > .1 ? .75 * Math.exp(-6 * landingClock) : smooth01(recovery, 0, .3));
            aim(c.arm, c.forearm, v().set(side * (.26 + .62 * reach), -.9 + .38 * reach, .12 + swing * reach), hold);
            aim(c.forearm, c.hand, v().set(side * (.1 + .3 * reach), -.6 + .5 * reach, .5 + .35 * reach), hold);
          } else if (!roof) {
            const asym = i ? .9 : 1.1;
            aim(c.thigh, c.shin, v().set(0, -1 + tuck * .65, tuck * asym + drive * .12), blend);
            aim(c.shin, c.foot, v().set(0, -1, -tuck * 1.5 * asym), blend);
            aim(c.arm, c.forearm, v().set((i ? -.22 : .22) * (contact ? 1 + intensity + (riding ? .3 : 0) : 1), -.65, .3 + ascent * .55 + drive * .15), blend);
            aim(c.forearm, c.hand, v().set(0, -.2 + ascent * .65, .8), blend);
            if (reaching > .01) {
              // Reach for the ground just before touching it: front leg out, the other behind, arms spread.
              const front = i === lead;
              aim(c.thigh, c.shin, v().set(side * .1, -1, front ? .42 : -.06), reaching);
              aim(c.shin, c.foot, v().set(0, -1, front ? -.08 : -.4), reaching);
              aim(c.arm, c.forearm, v().set(side * (.4 + .5 * falling), -.6 + .5 * falling, front ? -.2 : .4), reaching);
              aim(c.forearm, c.hand, v().set(side * .3, -.25 + .3 * falling, .6), reaching);
            }
          }
        });
      }
      if (roof) {
        if (chest) {
          chest.quaternion.multiply(q().setFromAxisAngle(v().set(1, 0, 0), roof.forward + roof.breath - (roof.posture === 2 ? .12 : .04)));
          chest.quaternion.multiply(q().setFromAxisAngle(v().set(0, 0, 1), -roof.lateral - roof.weight));
        }
        if (head) head.quaternion.multiply(q().setFromAxisAngle(v().set(0, 1, 0), roof.gaze * roof.blend));
      }
      if (vault && !climb) {
        const support = Math.max(0, 1 - Math.abs(vault.progress - .4) / .22);
        chains.forEach((c, i) => {
          if (vault.kind === 'one-hand' && i === 1) return;
          if (!c.arm || !c.forearm || !c.hand) return;
          root.updateMatrixWorld(true);
          const target = vault.target.clone().sub(c.arm.getWorldPosition(v())).applyQuaternion(root.getWorldQuaternion(q()).invert());
          aim(c.arm, c.forearm, target, support);
          root.updateMatrixWorld(true);
          aim(c.forearm, c.hand, vault.target.clone().sub(c.forearm.getWorldPosition(v())).applyQuaternion(root.getWorldQuaternion(q()).invert()), support);
          aim(c.thigh, c.shin, v().set(vault.kind === 'side' ? .45 : 0, -.2, vault.kind === 'step' && i ? .3 : 1), support);
          aim(c.shin, c.foot, v().set(0, -.5, -.9), support);
        });
      }
      let seatedForward = null;
      edgePose = chairPose = null;
      let seatHandWeight = seatBlend;
      let seatArmRecovery = 0;
      let seatArmLoad = 0;
      let seatHeadLevelWeight = seatBlend;
      if (seat && seatBlend > .01 && hips) {
        root.updateMatrixWorld(true);
        const sittingDown = seatDir >= 0;
        const p = seatBlend;
        const u = 1 - p;
        const seatBounce = !reducedMotion && seatSettle > 0
          ? Math.sin(Math.PI * (1 - seatSettle) * 1.35) * seatSettle * seatSettle
          : 0;
        // Asymmetric gravity-driven phase weights: sitting lowers with forward counterbalance
        // and roof hand catch before swinging legs over; standing plants feet, shifts torso
        // forward, pushes off the roof with hands, and drives upward through the legs.
        let turnWeight = p;
        let hipDrop = p;
        let hipDipFactor = 0;
        let hipBackFactor = 0;
        let forwardLean = 0;
        let reclineWeight = p;
        if (!reducedMotion && p < 1 && seat.surface && !seat.chair && !seat.feet) {
          const rising = sittingDown ? 0 : 1;
          if (prevSeatBlend <= .01 || prevSeatBlend >= .99) edgeRising = rising;
          else edgeRising += Math.sign(rising - edgeRising) * Math.min(Math.abs(rising - edgeRising), Math.max(0, delta) / .3);
          edgePose = edgeSitPose(p, smooth01(edgeRising, 0, 1));
          turnWeight = edgePose.turn;
          hipDrop = edgePose.drop;
          hipBackFactor = edgePose.back;
          forwardLean = edgePose.lean;
          reclineWeight = edgePose.recline;
        } else if (seat.chair) {
          const rising = sittingDown ? 0 : 1;
          if (prevSeatBlend <= .01 || prevSeatBlend >= .99) edgeRising = rising;
          else edgeRising += Math.sign(rising - edgeRising) * Math.min(Math.abs(rising - edgeRising), Math.max(0, delta) / .3);
          chairPose = chairSitPose(p, smooth01(edgeRising, 0, 1));
          turnWeight = chairPose.approach;
          hipDrop = chairPose.drop;
          hipBackFactor = chairPose.back;
          hipDipFactor = .03 * seatBounce;
          forwardLean = chairPose.lean + .03 * seatBounce;
          reclineWeight = chairPose.recline;
        } else if (!reducedMotion) {
          if (sittingDown) {
            turnWeight = smooth01(p, 0, .44);
            hipDrop = easeGravityDrop(p / .78);
            const contactPulse = seatDir > 0 ? Math.exp(-Math.pow((p - .78) / .11, 2)) : 0;
            hipDipFactor = .055 * contactPulse + .042 * seatBounce;
            hipBackFactor = Math.sin(Math.PI * smooth01(p, .04, .78)) * .24;
            forwardLean = Math.sin(Math.PI * smooth01(p, .02, .74)) * .38 + .05 * contactPulse + .045 * seatBounce;
            reclineWeight = smooth01(p, .62, .98);
            seatHandWeight = smooth01(p, .12, .52);
            seatArmLoad = Math.sin(Math.PI * smooth01(p, .44, .88)) * .14 + .06 * seatBounce;
            seatArmRecovery = 0;
          } else {
            turnWeight = 1 - smooth01(u, .46, .96);
            const riseT = clamp01((u - .22) / .72);
            hipDrop = 1 - quintic01(riseT);
            const preLoad = Math.sin(Math.PI * smooth01(u, .04, .36));
            hipDipFactor = .042 * preLoad;
            hipBackFactor = Math.sin(Math.PI * smooth01(u, .10, .84)) * .26;
            reclineWeight = 1 - smooth01(u, 0, .28);
            forwardLean = Math.sin(Math.PI * smooth01(u, .06, .92)) * .44 * (1 - .25 * smooth01(u, .55, .95));
            seatHandWeight = 1 - smooth01(u, .46, .78);
            seatArmLoad = Math.sin(Math.PI * smooth01(u, .04, .54)) * .12;
            seatArmRecovery = Math.sin(Math.PI * smooth01(u, .44, .96));
          }
        }
        seatHeadLevelWeight = clamp01(Math.max(reclineWeight, forwardLean * 1.4, p));

        const hipTarget = seat.target.clone();
        const turn = seat.yaw - root.rotation.y;
        const relativeYaw = Math.atan2(Math.sin(turn), Math.cos(turn));
        const outward = v().set(Math.sin(relativeYaw), 0, Math.cos(relativeYaw));
        const floorAt = seat.surface ? surfaceFrame(seat.surface) : null;
        const seatFloor = root.worldToLocal(seat.target.clone()).y;
        // Measure standing ankle height before visual yaw/hips shift so planted feet sit flush on the roof.
        const { thigh, shin } = chains[0];
        const thighLength = thigh.getWorldPosition(v()).distanceTo(shin.getWorldPosition(v()));
        if (seatAnkleHeight === null || prevSeatBlend <= .01) {
          const sampleAnkle = chains.reduce((sum, c) => sum + Math.max(0, root.worldToLocal(c.foot.getWorldPosition(v())).y), 0) / chains.length;
          seatAnkleHeight = sampleAnkle > .01 ? sampleAnkle : thighLength * .45;
        }
        // How she stands, before any of it: her hips and ankles about her own middle.
        const standing = chairPose && [hips, chains[0].foot, chains[1].foot].map(bone => root.worldToLocal(bone.getWorldPosition(v())));
        // Turn the pelvis and both hip sockets with the visual rig. Aiming
        // sideways from unturned hips sends the far thigh through the near leg.
        const seatedYaw = relativeYaw * turnWeight;
        visual.rotation.y = seatedYaw;
        const forward = v().set(Math.sin(seatedYaw), 0, Math.cos(seatedYaw));
        seatedForward = forward;
        const lateral = v().set(forward.z, 0, -forward.x);
        root.updateMatrixWorld(true);
        const footRotations = chains.map(c => c.foot.getWorldQuaternion(q()));
        const standingFeet = edgePose && chains.map(c => root.worldToLocal(c.foot.getWorldPosition(v())));
        if (edgePose) {
          // Her hips and shoulders turn a little toward the hand taking her weight; her feet stay put.
          visual.rotation.y = seatedYaw + edgePose.twist * (EDGE_LEAD ? -1 : 1);
          root.updateMatrixWorld(true);
        }
        const ankleHeights = seat.chair ? chains.map(c => Math.max(0, root.worldToLocal(c.foot.getWorldPosition(v())).y)) : null;
        // The pelvis joint is above the seat contact surface. Size its offset
        // in world units so it includes the character's rig scale.
        const rootFrame = root.getWorldQuaternion(q());
        const outwardWorld = outward.clone().applyQuaternion(rootFrame);
        seatPadding ??= measureSeatPadding(THREE, visual, chains[0]);
        const padding = thighLength * seatPadding;
        if (floorAt || seat.chair) {
          // Rest the back of her thighs on the surface. The pelvis joint sits below the hip sockets.
          const pelvisY = root.worldToLocal(hips.getWorldPosition(v())).y;
          const socketY = chains.reduce((sum, c) => sum + root.worldToLocal(c.thigh.getWorldPosition(v())).y, 0) / chains.length;
          let support = seatFloor, inset = thighLength * .08;
          if (floorAt) {
            const edge = root.worldToLocal(seat.target.clone());
            // Slide back from the edge as far as her knees still clear the body below it.
            let overhang = 0;
            for (let d = .05; d <= .8; d += .05) {
              if (floorAt(edge.x + outward.x * thighLength * d, edge.z + outward.z * thighLength * d) > seatFloor - thighLength) overhang = d;
            }
            inset = thighLength * Math.min(.5, Math.max(.05, .8 - overhang));
            for (const back of [-.12, 0, .12]) {
              const y = floorAt(edge.x - outward.x * (inset + thighLength * back), edge.z - outward.z * (inset + thighLength * back));
              if (Math.abs(y - seatFloor) < thighLength * .5) support = Math.max(support, y);
            }
          }
          hipTarget.y += support - seatFloor + padding - (socketY - pelvisY);
          hipTarget.addScaledVector(outwardWorld, -inset);
          // On a deep seat, sit far enough forward for her knees to bend over the front edge.
          if (seat.lip) {
            const depth = outward.dot(root.worldToLocal(seat.lip.clone()).sub(root.worldToLocal(seat.target.clone())));
            hipTarget.addScaledVector(outwardWorld, Math.min(thighLength * .5, Math.max(0, depth + inset - thighLength * .92)));
          }
        } else {
          hipTarget.y += thighLength * .36;
          hipTarget.addScaledVector(outwardWorld, -thighLength * .08);
        }
        // From where she stood, back to a spot right in front of the chair.
        const stood = chairPose && seat.from ? root.worldToLocal(seat.from.clone()) : v().set(0, 0, 0);
        const inFront = root.worldToLocal(seat.target.clone()).addScaledVector(outward, thighLength * CHAIR_FEET.stand);
        const standAt = (point, along) => {
          const yaw = relativeYaw * along, at = stood.clone().lerp(inFront, along);
          // Her ankles are a little behind her middle, so set the spot by them.
          const ankles = (standing[1].z + standing[2].z) / 2 * along;
          at.y = stood.y;
          return v().set(point.x * Math.cos(yaw) + point.z * Math.sin(yaw), point.y, point.z * Math.cos(yaw) - point.x * Math.sin(yaw))
            .add(at).addScaledVector(outward, -ankles);
        };
        if (chairPose) {
          const walked = standAt(standing[0], chairPose.approach);
          walked.y -= thighLength * .1 * Math.sin(Math.PI * chairPose.approach); // Soft knees while she steps.
          hips.position.copy(hips.parent.worldToLocal(root.localToWorld(walked)));
        }
        const seatHipLocal = hips.parent.worldToLocal(hipTarget);
        hips.position.lerp(seatHipLocal, hipDrop);
        if (hipDipFactor > 1e-4 || hipBackFactor > 1e-4) {
          root.updateMatrixWorld(true);
          const hipWorld = hips.getWorldPosition(v());
          hipWorld.y -= thighLength * hipDipFactor;
          hipWorld.addScaledVector(outwardWorld, -thighLength * hipBackFactor);
          hips.position.copy(hips.parent.worldToLocal(hipWorld));
        }
        // Bring the shoulders above the rear supports before solving the arms,
        // adding forward torso counterbalance under gravity while descending/rising
        // and a light joyful sway + chest lift once settled and swinging her legs.
        const pitchAxis = lateral.clone().applyQuaternion(rootFrame);
        const rollAxis = forward.clone().applyQuaternion(rootFrame);
        const leadSign = swingLead ? -1 : 1;
        const joySway = Math.sin(swingPhase) * swingScale * leadSign;
        const joyBounce = (.5 - .5 * Math.cos(swingPhase * 2)) * swingScale;
        const torsoChain = [
          [hips, forwardLean * .56, 0],
          [lowerSpine, -.18 * reclineWeight + forwardLean * .42, .018 * joySway * reclineWeight],
          [midSpine, -.04 * reclineWeight + forwardLean * .26, .014 * joySway * reclineWeight],
          [chest, (-.14 - .08 * stretch + .024 * joyBounce) * reclineWeight + forwardLean * .24, .024 * joySway * reclineWeight],
        ];
        if (edgePose) {
          const tilt = edgePose.roll * (EDGE_LEAD ? 1 : -1);
          torsoChain[1][2] += tilt * .6;
          torsoChain[3][2] += tilt * .4;
        }
        for (const [bone, pitch, roll] of torsoChain) {
          if (!bone) continue;
          if (!saved.has(bone)) saved.set(bone, bone.quaternion.clone());
          if (Math.abs(pitch) > 1e-5 || Math.abs(roll) > 1e-5) {
            const parentInv = bone.parent.getWorldQuaternion(q()).invert();
            if (Math.abs(pitch) > 1e-5) {
              const parentAxis = pitchAxis.clone().applyQuaternion(parentInv);
              bone.quaternion.premultiply(q().setFromAxisAngle(parentAxis, pitch));
            }
            if (Math.abs(roll) > 1e-5) {
              const parentRollAxis = rollAxis.clone().applyQuaternion(parentInv);
              bone.quaternion.premultiply(q().setFromAxisAngle(parentRollAxis, roll));
            }
            root.updateMatrixWorld(true);
          }
        }
        if (floorAt && seat.handSupports && lowerSpine && balance && vehicle && !reducedMotion) {
          const tip = (axis, angle) => {
            lowerSpine.quaternion.premultiply(q().setFromAxisAngle(axis.clone().applyQuaternion(lowerSpine.parent.getWorldQuaternion(q()).invert()), angle));
            root.updateMatrixWorld(true);
          };
          // Thrown by the jolt first, then leaning against it. Street z runs opposite to world z.
          const sin = Math.sin(vehicle.a), cos = Math.cos(vehicle.a);
          const force = v().set(sin * balance.forward + cos * balance.lateral, 0, sin * balance.lateral - cos * balance.forward)
            .applyQuaternion(rootFrame.clone().invert());
          caught ??= v().set(0, 0, 0);
          caught.lerp(force, 1 - Math.exp(-3 * delta));
          const sway = caught.clone().multiplyScalar(5.4).addScaledVector(force, -4.3);
          sway.multiplyScalar(reclineWeight * Math.min(1, .25 / Math.max(.25, sway.length())));
          tip(pitchAxis, sway.dot(forward));
          tip(rollAxis, -sway.dot(lateral));
        }
        const seatLocal = root.worldToLocal(seat.target.clone());
        // Solve the supporting leg first so the raised knee can target the
        // far side of that knee rather than just turning toward the midline.
        for (const i of [1 - crossedLeg, crossedLeg]) {
          const c = chains[i];
          const hip = root.worldToLocal(c.thigh.getWorldPosition(v()));
          const center = root.worldToLocal(hips.getWorldPosition(v()));
          const side = lateral.dot(hip.clone().sub(center)) < 0 ? -1 : 1;
          const thighDirection = forward.clone().addScaledVector(lateral, side * (.16 - .12 * clinging)); // Knees together to hold on.
          thighDirection.y = -.08;
          const baseShinForward = (i ? .12 : .24) * (1 - swingWeight) + .17 * swingWeight;
          const shinDirection = forward.clone().multiplyScalar(baseShinForward);
          shinDirection.y = -1;
          let legKick = 0;
          let legPhase = 0;
          if (swingWeight > 0 && !seat.feet) {
            legPhase = swingPhase + (i === swingLead ? 0 : Math.PI);
            const wave = Math.sin(legPhase);
            // Buoyant forward kick with gentle apex hang and clean vehicle-clearing tuck back.
            legKick = wave >= 0
              ? Math.pow(wave, .85)
              : -Math.pow(-wave, 1.15) * .3;
            thighDirection.y += Math.max(0, legKick) * .095 * swingScale;
            thighDirection.addScaledVector(lateral, side * .025 * legKick * swingScale);
            shinDirection.addScaledVector(forward, legKick * .78 * swingScale);
            shinDirection.y += Math.max(0, legKick) * .36 * swingScale;
          } else if (i === crossedLeg && crossWeight > 0) {
            // Lift first so the upper knee clears the supporting thigh on its way across.
            const raise = clamp01(crossWeight * 2);
            const across = clamp01((crossWeight - .35) / .65);
            const supportingKnee = root.worldToLocal(chains[1 - i].shin.getWorldPosition(v()));
            const target = supportingKnee.addScaledVector(lateral, -side * thighLength * .30);
            target.y += floorAt ? Math.max(thighLength * .3, padding * 2) : thighLength * .42;
            thighDirection.y += .5 * raise;
            thighDirection.normalize().lerp(target.sub(hip).normalize(), across);
            shinDirection.addScaledVector(forward, .54 * raise).addScaledVector(lateral, -side * .48 * across);
          } else {
            // A small inward turn makes room for the upper thigh without stacking the shoes.
            thighDirection.addScaledVector(lateral, -side * .26 * crossWeight);
            shinDirection.addScaledVector(lateral, -side * .18 * crossWeight);
          }
          let lowFoot = null;
          if (floorAt) {
            if (i !== crossedLeg || crossWeight < .01) {
              // Lie along the surface: rise over anything under the thigh, droop where it falls away.
              thighDirection.normalize();
              let slope = Math.min(thighDirection.y, -.12) + Math.max(0, legKick) * .09;
              for (const t of [.3, .55, .8, 1]) {
                const y = floorAt(hip.x + thighDirection.x * thighLength * t, hip.z + thighDirection.z * thighLength * t);
                if (Number.isFinite(y)) slope = Math.max(slope, (y + padding * (1.05 - .3 * t) - hip.y) / (thighLength * t));
              }
              thighDirection.y = Math.min(.8, slope);
            }
            thighDirection.normalize();
            const knee = hip.clone().addScaledVector(thighDirection, thighLength);
            const shinLength = c.shin.getWorldPosition(v()).distanceTo(c.foot.getWorldPosition(v()));
            const below = floorAt(knee.x + forward.x * thighLength * .2, knee.z + forward.z * thighLength * .2);
            if (below < seatFloor - thighLength * .25 && knee.y - below - seatAnkleHeight < shinLength * .98) {
              feetDown = true;
              // Something solid is within reach: put the foot down instead of hanging it.
              lowFoot = knee.clone().addScaledVector(forward, thighLength * .2);
              lowFoot.y = below + seatAnkleHeight;
            } else {
              // Hang freely, but swing the calf out until it clears the bodywork.
              const calf = thighLength * .14;
              const blocked = () => {
                const line = shinDirection.clone().normalize();
                return [.3, .6, .85, 1].some(t => {
                  const point = knee.clone().addScaledVector(line, shinLength * t);
                  return floorAt(point.x - forward.x * calf, point.z - forward.z * calf) > point.y;
                });
              };
              for (let tries = 0; tries < 30 && blocked(); tries++) shinDirection.addScaledVector(forward, .04);
            }
          }
          let footPlant = 0;
          let dangleWeight = p;
          let chairFootYaw = 0;
          if (chairPose) {
            const shinLength = c.shin.getWorldPosition(v()).distanceTo(c.foot.getWorldPosition(v()));
            const crossing = i === crossedLeg ? crossWeight : 0, holding = i === crossedLeg ? 0 : crossWeight;
            const step = chairStep(i, chairPose.approach);
            const path = standAt(standing[i + 1], step.at);
            chairFootYaw = relativeYaw * step.at - seatedYaw;
            // At rest her left foot is a little ahead; with her legs crossed the one on the floor tucks under, to stand beneath her knees.
            const reach = CHAIR_FEET[i === 0 ? 'front' : 'back'] * (1 - holding) + CHAIR_FEET.under * holding;
            const rest = seatLocal.clone().addScaledVector(forward, thighLength * reach)
              .addScaledVector(lateral, side * thighLength * (CHAIR_FEET.out * (1 - holding) + CHAIR_FEET.tucked * holding));
            rest.y = Math.max(root.worldToLocal(seat.feet[0].clone()).y + ankleHeights[i], hip.y - shinLength);
            path.lerp(rest, chairPose.settle);
            path.y += thighLength * (.16 * step.lift * Math.min(1, stood.distanceTo(inFront) / thighLength) + .04 * Math.sin(Math.PI * chairPose.settle));
            const legLine = path.clone().sub(hip).normalize();
            const kneePole = v().set(0, legLine.dot(forward), 0).addScaledVector(forward, -legLine.y).normalize()
              .addScaledVector(lateral, side * (.1 - .3 * holding));
            const loose = [c.thigh, c.shin].map(bone => bone.quaternion.clone());
            aim(c.thigh, c.shin, forward.clone(), 1);
            reachPoint(c.thigh, c.shin, c.foot, path, kneePole, 1);
            const taken = smooth01(p, 0, .12); // Her legs are still as she stood at first, and again at the end.
            if (taken < 1) [c.thigh, c.shin].forEach((bone, n) => bone.quaternion.copy(loose[n].slerp(bone.quaternion, taken)));
            if (crossing > 0) {
              // Her knee comes up first, then over the other one, and her calf hangs down beyond it.
              root.updateMatrixWorld(true);
              const at = bone => root.worldToLocal(bone.getWorldPosition(v()));
              const thigh = at(c.shin).sub(at(c.thigh)).normalize(), shin = at(c.foot).sub(at(c.shin)).normalize();
              const up = smooth01(crossing, 0, .55), over = smooth01(crossing, .3, 1);
              const onto = at(chains[1 - i].shin).addScaledVector(lateral, -side * thighLength * CROSS.beyond);
              onto.y += thighLength * CROSS.above;
              thigh.y += .42 * up;
              thigh.normalize().lerp(onto.sub(at(c.thigh)).normalize(), over).normalize();
              const sway = reducedMotion ? 0 : Math.sin(chairRest.clock * 1.7) * .05 * over;
              const hang = forward.clone().multiplyScalar(CROSS.forward + sway).addScaledVector(lateral, -side * CROSS.across).add(v().set(0, -1, 0)).normalize();
              shin.addScaledVector(forward, .5 * up * (1 - over)).normalize().lerp(hang, over).normalize();
              aim(c.thigh, c.shin, thigh, 1);
              aim(c.shin, c.foot, shin, 1);
            }
          } else if (seat.feet) {
            // Knees over the front of the seat, shins straight down, each foot below its own hip.
            const shinLength = c.shin.getWorldPosition(v()).distanceTo(c.foot.getWorldPosition(v()));
            const ground = root.worldToLocal(seat.feet[0].clone()).y;
            const front = seat.lip ? forward.dot(root.worldToLocal(seat.lip.clone()).sub(hip)) + thighLength * .2 : 0;
            const foot = hip.clone().addScaledVector(forward, Math.max(front, thighLength * .96) + shinLength * .08)
              .addScaledVector(lateral, lateral.dot(hip.clone().sub(center)) * .25);
            // If the floor is out of reach her legs hang instead of stretching for it.
            foot.y = Math.max(ground + ankleHeights[i], hip.y - shinLength);
            const chairPlant = reducedMotion ? p : smooth01(p, 0, .14);
            reachPoint(c.thigh, c.shin, c.foot, foot, forward.clone().add(v().set(0, .6, 0)), chairPlant);
          } else if (edgePose || (!reducedMotion && p < .995)) {
            const stagger = (sittingDown ? i : 1 - i) * .06;
            if (sittingDown) {
              footPlant = smooth01(p, .02, .18) * (1 - smooth01(p, .58 + stagger, .86 + stagger));
              dangleWeight = smooth01(p, .62 + stagger, .94 + stagger);
            } else {
              dangleWeight = 1 - smooth01(u, stagger, .36 + stagger);
              footPlant = smooth01(u, .06 + stagger, .38 + stagger) * (1 - smooth01(u, .88, 1));
            }
            if (floorAt) {
              // One foot goes over at a time, while the other holds her up.
              footPlant = 1;
              dangleWeight = i === EDGE_LEAD ? edgePose.lead : edgePose.trail;
              const shinLength = c.shin.getWorldPosition(v()).distanceTo(c.foot.getWorldPosition(v()));
              const rest = lowFoot ?? hip.clone().addScaledVector(thighDirection.clone().normalize(), thighLength)
                .addScaledVector(shinDirection.clone().normalize(), shinLength);
              // Step round to face out, rather than swivelling on planted feet.
              const stepping = clamp01(turnWeight * 2 - i);
              standingFeet[i].y += Math.sin(Math.PI * stepping) * Math.min(1, Math.abs(relativeYaw)) * thighLength * .22;
              const path = footOverEdge(standingFeet[i], rest, dangleWeight, thighLength);
              // Once it is moving, her foot goes out far enough to keep her knee in front of her, not folded up past her ribs.
              const ahead = -.25 + smooth01(dangleWeight, 0, .34) * .7;
              for (let tries = 0; tries < 80; tries++) {
                const line = path.clone().sub(hip), reach = Math.min(thighLength + shinLength, line.length()) / thighLength;
                const shinSpan = shinLength / thighLength, along = (1 - shinSpan * shinSpan + reach * reach) / (2 * reach);
                line.normalize();
                if (along * line.dot(forward) - Math.sqrt(Math.max(0, 1 - along * along)) * line.y >= ahead) break;
                path.addScaledVector(forward, thighLength * .02);
              }
              // The front of her leg, whichever way it points: ahead when she stands on it, up when it is out before her.
              const legLine = path.clone().sub(hip).normalize();
              const kneePole = v().set(0, legLine.dot(forward), 0).addScaledVector(forward, -legLine.y)
                .normalize().addScaledVector(lateral, side * .12).lerp(thighDirection.clone().normalize(), smooth01(dangleWeight, .7, 1));
              // By way of straight ahead, or a thigh folded up against her could twist either way round.
              aim(c.thigh, c.shin, forward.clone(), 1);
              reachPoint(c.thigh, c.shin, c.foot, path, kneePole, 1);
            } else if (footPlant > .01) {
              // Anchor the foot solidly on the roof behind the edge so knees bend and extend under real gravity.
              const strideOffset = (i === 0 ? .06 : -.06) * thighLength;
              const roofFoot = seatLocal.clone()
                .addScaledVector(forward, -thighLength * .28 + strideOffset)
                .addScaledVector(lateral, side * thighLength * .26);
              roofFoot.y = seatLocal.y + seatAnkleHeight;
              const kneePole = forward.clone().multiplyScalar(.85).addScaledVector(lateral, side * .25).add(v().set(0, .35, 0));
              reachPoint(c.thigh, c.shin, c.foot, roofFoot, kneePole, footPlant);
            }
            if (!floorAt && dangleWeight > .01) {
              aim(c.thigh, c.shin, thighDirection, dangleWeight);
              aim(c.shin, c.foot, shinDirection, dangleWeight);
            }
          } else {
            aim(c.thigh, c.shin, thighDirection, p);
            aim(c.shin, c.foot, shinDirection, p);
          }
          if (lowFoot && !edgePose) {
            reachPoint(c.thigh, c.shin, c.foot, lowFoot, forward.clone().add(v().set(0, .6, 0)), dangleWeight);
          }
          // Grounded chairs and roof-planted transition feet keep soles level with the surface,
          // while dangling roof-edge legs follow each shin's natural ankle angle.
          root.updateMatrixWorld(true);
          const footParentInv = c.foot.parent.getWorldQuaternion(q()).invert();
          const flatFoot = footParentInv.clone().multiply(footRotations[i]);
          const relaxedFoot = (saved.get(c.foot) ?? c.foot.quaternion).clone();
          if (swingWeight > 0 && !seat.feet) {
            const anklePoint = .06 * swingWeight + (.06 * Math.max(0, legKick) + .04 * Math.cos(legPhase)) * swingScale;
            const footAxis = pitchAxis.clone().applyQuaternion(footParentInv);
            relaxedFoot.premultiply(q().setFromAxisAngle(footAxis, anklePoint));
          }
          if (chairPose) {
            // Flat on the floor, pointing the way it was put down; loose at the ankle once it hangs.
            const planted = footParentInv.clone().multiply(q().setFromAxisAngle(v().set(0, 1, 0).applyQuaternion(rootFrame), chairFootYaw)).multiply(footRotations[i]);
            c.foot.quaternion.copy(planted).slerp(relaxedFoot, i === crossedLeg ? smooth01(crossWeight, 0, .5) : 0);
          } else if (seat.feet) {
            c.foot.quaternion.slerp(flatFoot, reducedMotion ? p : smooth01(p, 0, .14));
          } else if (lowFoot) {
            c.foot.quaternion.slerp(flatFoot, Math.max(footPlant, dangleWeight));
          } else if (footPlant > .01) {
            c.foot.quaternion.slerp(flatFoot, footPlant);
            if (dangleWeight > .01) c.foot.quaternion.slerp(relaxedFoot, dangleWeight);
          } else {
            c.foot.quaternion.slerp(relaxedFoot, dangleWeight);
          }
        }
      }
      // Carry the last airborne sample into impact instead of snapping back to
      // the underlying idle clip at contact.
      saved.forEach((_, bone) => {
        const previous = previousPose.get(bone);
        const placed = (edgePose || chairPose) && chains.some(c => bone === c.thigh || bone === c.shin || bone === c.foot);
        if (previous && !placed) bone.quaternion.copy(previous.clone().slerp(bone.quaternion, 1 - Math.exp(-24 * delta)));
        previousPose.set(bone, bone.quaternion.clone());
      });
      if (seatedForward && head) {
        // Counter the lean inherited from the torso and neck while keeping
        // her sideways gaze. Only the arm stretch adds a backward tilt.
        root.updateMatrixWorld(true);
        const frame = root.getWorldQuaternion(q());
        const up = v().set(0, 1, 0).applyQuaternion(head.getWorldQuaternion(q())).applyQuaternion(frame.clone().invert());
        const pitch = Math.atan2(up.dot(seatedForward), up.y);
        const axis = v().set(seatedForward.z, 0, -seatedForward.x).applyQuaternion(frame)
          .applyQuaternion(head.parent.getWorldQuaternion(q()).invert());
        head.quaternion.premultiply(q().setFromAxisAngle(axis, (-pitch - .31 * stretch) * seatHeadLevelWeight));
      }
      plantedHands.clear();
      if (seatedForward && seat.handSupports) {
        root.updateMatrixWorld(true);
        const handFloor = seat.surface ? surfaceFrame(seat.surface) : null;
        const seatLevel = root.worldToLocal(seat.target.clone()).y;
        const center = root.worldToLocal(hips.getWorldPosition(v()));
        const lateral = v().set(seatedForward.z, 0, -seatedForward.x);
        const knockingArm = knock && chains.find(chain => chain.arm && chain.forearm && chain.hand);
        // Match each shoulder to the nearest chair arm so the hands cannot
        // swap sides when the visual rig turns into the seated pose.
        const chairSupportOrder = seat.chair && chains.every(chain => chain.arm)
          ? (() => {
              const shoulders = chains.map(chain => root.worldToLocal(chain.arm.getWorldPosition(v())));
              const supports = seat.handSupports.map(point => root.worldToLocal(point.clone()));
              const direct = shoulders[0].clone().sub(supports[0]).lengthSq() + shoulders[1].clone().sub(supports[1]).lengthSq();
              const crossed = shoulders[0].clone().sub(supports[1]).lengthSq() + shoulders[1].clone().sub(supports[0]).lengthSq();
              return direct <= crossed ? [0, 1] : [1, 0];
            })()
          : null;
        // Roofs list their two hand spots in either order; give each arm the one on its own side.
        const spots = seat.handSupports.map(point => root.worldToLocal(point.clone()));
        if (!seat.chair && lateral.dot(spots[0]) > lateral.dot(spots[1])) spots.reverse();
        for (const [chainIndex, chain] of chains.entries()) {
          if (!chain.arm || !chain.forearm || !chain.hand) continue;
          const hip = root.worldToLocal(chain.thigh.getWorldPosition(v()));
          const knee = root.worldToLocal(chain.shin.getWorldPosition(v()));
          const thighLength = hip.distanceTo(knee);
          const sideIndex = chairSupportOrder?.[chainIndex] ?? (lateral.dot(hip.sub(center)) < 0 ? 0 : 1);
          // By where the spot really is: a chair may list its armrests in either order.
          const side = lateral.clone().multiplyScalar(seat.chair ? Math.sign(lateral.dot(spots[sideIndex].clone().sub(center))) || 1 : sideIndex === 0 ? -1 : 1);
          const palm = spots[sideIndex].clone();
          const striking = chain === knockingArm;
          const fingers = seatedForward.clone().multiplyScalar(seat.chair ? 1 : .85)
            .addScaledVector(side, seat.chair ? .08 : .4).normalize();
          let palmNormal = null, offSurface = 0;
          if (handFloor) {
            const shoulder = root.worldToLocal(chain.arm.getWorldPosition(v()));
            const elbow = root.worldToLocal(chain.forearm.getWorldPosition(v()));
            const arm = shoulder.distanceTo(elbow) + elbow.distanceTo(root.worldToLocal(chain.hand.getWorldPosition(v())));
            // Keep the palm, wrist and cuff outside her hip, however far in the arm has to come.
            hipWidth ??= measureHipWidth(THREE, visual, chains, hips);
            const beside = shoulder.clone();
            const out = (hipWidth + HAND_ROOM) * thighLength;
            beside.addScaledVector(side, Math.max(0, out - side.dot(beside.clone().sub(center))));
            palm.addScaledVector(side, Math.max(0, out - side.dot(palm.clone().sub(center))));
            const spot = reachableContact({ shoulder, palm, near: beside, arm, lift: thighLength * .09, floorAt: handFloor,
              level: seatLevel, tolerance: thighLength * .6 });
            if (spot) {
              palm.set(spot.x, spot.y, spot.z);
              const e = thighLength * .12;
              const slope = (dx, dz) => {
                const rise = handFloor(spot.x + dx, spot.z + dz) - handFloor(spot.x - dx, spot.z - dz);
                return Number.isFinite(rise) ? Math.max(-.6, Math.min(.6, rise / (2 * e))) : 0;
              };
              palmNormal = v().set(-slope(e, 0), 1, -slope(0, e)).normalize();
            } else palm.set(beside.x, seatLevel, beside.z); // Reach straight down until it is.
            // Nothing solid in reach once she is down: ease the hand onto her own leg.
            // Decided while she sits still, so a hand never hops off the roof as she sways.
            if (seatBlend < .96) wantsRest[chainIndex] = 0;
            else if (!knock && clinging < .05) wantsRest[chainIndex] = spot ? 0 : 1;
            offSurface = handRest[chainIndex] += (wantsRest[chainIndex] - handRest[chainIndex]) * (1 - Math.exp(-6 * delta));
            if (striking) offSurface = 0;
          }
          const wrist = palm.clone().addScaledVector(fingers, -thighLength * .09);
          // Put the palm over its contact marker with enough height for its thickness.
          wrist.y += thighLength * (.09 + (striking ? roofKnockLift(knock.time) : 0));
          let armrest = null, holding = 0;
          if (handFloor && !seat.chair) {
            // Sitting, she holds on: palms on the edge beside her thighs and fingers over it. One hand sits a little further round.
            const edgePoint = root.worldToLocal(seat.target.clone()), line = palm.clone().addScaledVector(seatedForward, seatedForward.dot(edgePoint.sub(palm)));
            const rim = rimAhead({ x: line.x, z: line.z, dx: seatedForward.x, dz: seatedForward.z, from: -thighLength * .5, to: thighLength * .35,
              floorAt: handFloor, level: seatLevel, drop: thighLength * .25 });
            const wanted = rim === null || striking ? 0 : smooth01(seatBlend, .8, .98);
            rimHold[chainIndex] += (wanted - rimHold[chainIndex]) * (1 - Math.exp((striking ? -24 : -9) * delta)); // To knock, she lets go at once.
            holding = rim === null ? 0 : rimHold[chainIndex] * smooth01(seatBlend, .55, .85);
            if (holding > 0) {
              const toe = chainIndex ? .3 : .16, { knuckle } = measureHand(chain, thighLength);
              const over = seatedForward.clone().addScaledVector(side, toe).normalize();
              const grip = line.clone().addScaledVector(seatedForward, rim).addScaledVector(over, -knuckle * .96);
              const top = handFloor(grip.x, grip.z);
              grip.y = (Number.isFinite(top) ? top : seatLevel) + thighLength * .085;
              wrist.lerp(grip, holding);
              wrist.y += thighLength * .07 * Math.sin(Math.PI * holding); // It lifts to get there, rather than sliding.
              over.y -= .14;
              fingers.lerp(over, holding).normalize();
            }
          }
          const relaxed = Boolean(chain.finger?.userData?.finger);
          if (seat.chair && seat.handFronts) {
            // Lay the whole hand along the armrest, fingertips at its front end, with the
            // wrist raised just enough for her cuff and the knuckles down on the surface.
            const front = root.worldToLocal(seat.handFronts[sideIndex].clone());
            armrest = front.clone().sub(palm).normalize();
            const { knuckle, finger } = measureHand(chain, thighLength);
            const drop = Math.min(.5, thighLength * .06 / knuckle);
            // Fingers that bend hang over the end instead.
            wrist.copy(front).addScaledVector(armrest, -(knuckle * Math.sqrt(1 - drop * drop) + finger * (relaxed ? -.12 : 1)));
            wrist.y += thighLength * .1;
            fingers.copy(armrest).multiplyScalar(Math.sqrt(1 - drop * drop));
            fingers.y -= drop;
            fingers.normalize();
          }
          // With her legs crossed, one hand rests on the raised knee. In a chair or on a roof the other still holds on.
          const oneHand = seat.chair || handFloor, resting = !oneHand ? 0 : chainIndex === crossedLeg && !striking && (seat.chair || !crossKeepHandsOnRoof) ? smooth01(crossWeight, .5, 1) * (1 - stretch) * (seat.chair ? 1 : smooth01(seatBlend, .86, 1)) : 0;
          const lapWeight = Math.max(offSurface * (1 - stretch), oneHand ? resting : crossKeepHandsOnRoof ? 0 : clamp01((crossWeight - .45) / .55) * (1 - stretch));
          if (lapWeight > 0) {
            lapHeight ??= measureLapHeight(THREE, visual, chains[0]);
            const onLeg = (leg, along) => root.worldToLocal(leg.thigh.getWorldPosition(v()))
              .lerp(root.worldToLocal(leg.shin.getWorldPosition(v())), along);
            // Each hand on its own leg, or both on the raised one.
            const lap = onLeg(chain, .6).lerp(onLeg(chains[crossedLeg], chain === chains[crossedLeg] ? .87 : handFloor ? .68 : .52), crossWeight);
            lap.y += thighLength * (lapHeight + (oneHand ? .07 : .12));
            lap.addScaledVector(side, thighLength * .11);
            wrist.lerp(lap, lapWeight);
            fingers.lerp(oneHand ? v().copy(seatedForward).add(v().set(0, -.35, 0)) : seatedForward, lapWeight).normalize();
          }
          const elbowPole = seat.chair
            ? side.clone().addScaledVector(seatedForward, -.85 + .3 * lapWeight)
            : side.clone().addScaledVector(seatedForward, -.58 + (handFloor ? .03 : .38) * lapWeight).addScaledVector(v().set(0, -1, 0), seatArmLoad * .9 + (handFloor ? 1.9 * lapWeight : 0));
          if (seatArmRecovery > .01 && seatHandWeight < .99) {
            const recoveryWeight = seatArmRecovery * (1 - seatHandWeight) * .52;
            const reachOut = side.clone().multiplyScalar(.32).addScaledVector(seatedForward, .36).add(v().set(0, -.82, 0));
            aim(chain.arm, chain.forearm, reachOut, recoveryWeight);
            aim(chain.forearm, chain.hand, side.clone().multiplyScalar(.10).addScaledVector(seatedForward, .62).add(v().set(0, -.68, 0)), recoveryWeight);
          }
          // One hand finds the surface just before the other.
          let handWeight = chairPose ? chairPose.hands[chainIndex] : seatHandWeight;
          if (edgePose) {
            const leading = chainIndex === EDGE_LEAD;
            handWeight = leading ? edgePose.leadHand : Math.max(edgePose.trailHand, edgePose.knee);
            if (!leading && edgePose.trailHand < 1) {
              // Push down on the knee that is still up, until that hand is needed on the roof.
              lapHeight ??= measureLapHeight(THREE, visual, chains[0]);
              const onKnee = knee.clone().addScaledVector(seatedForward, -thighLength * .24);
              onKnee.y += thighLength * (lapHeight + .1);
              onKnee.addScaledVector(side, thighLength * .06);
              wrist.lerp(onKnee, 1 - edgePose.trailHand);
              fingers.lerp(v().copy(seatedForward).add(v().set(0, -.5, 0)), 1 - edgePose.trailHand).normalize();
              palmNormal = null;
            }
          }
          if (handWeight > .01) {
            reachPoint(chain.arm, chain.forearm, chain.hand, wrist, elbowPole.clone(), handWeight);
            saved.set(chain.hand, chain.hand.quaternion.clone());
            flattenPalm(chain, fingers, handWeight, palmNormal);
            // A fist to knock with; otherwise flat on whatever holds her up, or softer on her own leg.
            curlFingers(chain, striking ? 'fist' : seat.chair && relaxed ? 'loose' : 'flat', striking ? handWeight : handWeight * (1 - .6 * lapWeight));
            if (holding > 0) curlFingers(chain, 'rim', holding * handWeight * (1 - lapWeight));
            if (handFloor && lapWeight > 0) curlFingers(chain, 'loose', lapWeight * handWeight);
            if (armrest && !relaxed) layFingers(chain, armrest.add(v().set(0, -.09, 0)), handWeight);
            if (handFloor && handWeight > .99 && stretch < .01) plantedHands.set(chain, { wrist, elbowPole, fingers, palmNormal });
          }
          if (stretch > 0) {
            // Sweep out to the sides on the way up to clear the torso and cuffs.
            const reach = side.clone().multiplyScalar(stretchSideways ? 1 : .35 + .9 * (1 - stretch))
              .addScaledVector(seatedForward, sideIndex === 0 ? .24 : .12);
            reach.y = stretchSideways ? .08 * stretch : stretch;
            aim(chain.arm, chain.forearm, reach.clone(), stretch);
            aim(chain.forearm, chain.hand, reach.clone().addScaledVector(seatedForward, .12), stretch);
            aim(chain.hand, chain.finger, reach, seatBlend * stretch);
          }
          if (striking && knock.strike !== null) onKnock?.(palm, knock.strike);
        }
      }
      if (contact && planted && seatBlend < .01) {
        const trailPlantWeight = activeOneFootLanding ? smooth01(phase, .12, .42) : 1;
        chains.forEach((c, i) => {
          const anchor = planted[i];
          if (!anchor || !c.thigh || !c.shin || !c.foot) return;
          const legPlant = activeOneFootLanding && i !== landingLead ? trailPlantWeight : 1;
          if (legPlant < .01) return;
          root.updateMatrixWorld(true);
          const hip = c.thigh.getWorldPosition(v());
          const knee = c.shin.getWorldPosition(v());
          const foot = c.foot.getWorldPosition(v());
          const a = hip.distanceTo(knee), b = knee.distanceTo(foot);
          if (a < 1e-6 || b < 1e-6) return;
          const foothold = anchor.point.clone();
          if (freeLanding) {
            // Hold the staggered stance through the deepest point, then step each foot back in.
            const spot = landingFeet[i], late = i === lead ? 0 : .16;
            const stepIn = smooth01(phase, .42 + late, .74 + late);
            const hold = speed > .1 ? Math.exp(-11 * landingClock) : 1 - stepIn;
            foothold.x += spot.x * hold;
            foothold.z += spot.z * hold * (reverse ? -1 : 1);
            foothold.y += spot.y * hold + (speed > .1 ? 0 : Math.sin(Math.PI * stepIn) * Math.abs(spot.z) * .35);
          }
          const target = root.localToWorld(foothold);
          const line = target.clone().sub(hip);
          const length = Math.min(a + b - 1e-6, Math.max(Math.abs(a - b) + 1e-6, line.length()));
          line.normalize();
          const forward = v().set(0, 0, 1).applyQuaternion(root.getWorldQuaternion(q()));
          forward.addScaledVector(line, -forward.dot(line)).normalize();
          const along = (a * a - b * b + length * length) / (2 * length);
          const bend = Math.sqrt(Math.max(0, a * a - along * along));
          const kneeTarget = hip.clone().addScaledVector(line, along).addScaledVector(forward, bend);
          const localDirection = direction => direction.applyQuaternion(root.getWorldQuaternion(q()).invert());
          aim(c.thigh, c.shin, localDirection(kneeTarget.sub(hip)), legPlant);
          root.updateMatrixWorld(true);
          aim(c.shin, c.foot, localDirection(target.sub(c.shin.getWorldPosition(v()))), legPlant);
          root.updateMatrixWorld(true);
          const targetFootQuat = c.foot.parent.getWorldQuaternion(q()).invert().multiply(root.getWorldQuaternion(q())).multiply(anchor.rotation);
          c.foot.quaternion.slerp(targetFootQuat, legPlant);
        });
      }
      // Use the foot joints as sole-height references. The hand target stays
      // above the ground plane to allow for fingers and wrist jewelry.
      const preparation = airborne && !climb && !vault && !gapLeap && flightStart !== null
        ? clamp01((flightStart - height + .2) * 1.5) * clamp01((-vy - 2) / 5) * .55 : 0;
      // Carry on from the crouch she reached in the air, rather than popping upright first.
      const brace = clamp01(.5 + phase / .14) * (1 - clamp01((phase - .48) / .52));
      const impact = contact && !roof ? threePoint * brace : 0;
      const lunge = Math.max(preparation, impact);
      if (lunge > .001 && hips && chains.every(c => c.thigh && c.shin && c.foot && c.arm && c.forearm && c.hand)) {
        const local = bone => root.worldToLocal(bone.getWorldPosition(v()));
        const leg = local(chains[lead].thigh).distanceTo(local(chains[lead].shin));
        const direction = reverse ? -1 : 1;
        const pelvis = local(hips);
        const supportSide = lead === 0 ? -1 : 1;
        const ankleHeight = planted?.[lead]?.point.y ?? local(chains[lead].foot).y;
        // Put the pelvis near the front knee's height at impact. A
        // small offset from the standing pose reads as a standing dip.
        const lowHipHeight = ankleHeight + leg * .48;
        pelvis.y += (Math.min(pelvis.y, lowHipHeight) - pelvis.y) * lunge;
        pelvis.x += supportSide * leg * .49 * lunge;
        pelvis.z += leg * .46 * direction * lunge;
        hips.position.copy(hips.parent.worldToLocal(root.localToWorld(pelvis)));
        if (chest) {
          const frame = chest.parent.getWorldQuaternion(q()).invert().multiply(root.getWorldQuaternion(q()));
          const forwardTilt = v().set(1, 0, 0).applyQuaternion(frame);
          const twist = v().set(0, 1, 0).applyQuaternion(frame);
          chest.quaternion.premultiply(q().setFromAxisAngle(forwardTilt, 1.02 * direction * lunge));
          chest.quaternion.premultiply(q().setFromAxisAngle(twist, supportSide * .32 * lunge));
        }
        if (head) head.quaternion.multiply(q().setFromAxisAngle(v().set(1, 0, 0), .23 * direction * lunge));
        chains.forEach((c, index) => {
          const front = index === lead;
          const side = index === 0 ? 1 : -1;
          const foot = planted?.[index]?.point.clone() ?? local(c.foot);
          foot.x += side * leg * (front ? .62 : .47) * lunge;
          foot.z += direction * leg * (front ? 1.12 : -1.08) * lunge;
          const kneePole = front
            ? v().set(side * .52, .95, direction)
            : v().set(side * .42, -1, direction * .12);
          reachPoint(c.thigh, c.shin, c.foot, foot, kneePole, impact ? clamp01(brace * 1.45) : lunge);
          if (!front) {
            const wrist = v().set(side * leg * .48, impact ? leg * .16 : leg * .6, direction * leg * .88);
            reachPoint(c.arm, c.forearm, c.hand, wrist, v().set(side, .25, 0), impact ? Math.min(1, brace * 1.8) : lunge);
          } else {
            aim(c.arm, c.forearm, v().set(side * .65, .48, -direction), lunge);
            aim(c.forearm, c.hand, v().set(side * .3, .15, -direction), lunge);
          }
        });
      }
      if (flipProgress > 0 && flipProgress < 1) {
        const back = flipDirection === 'back';
        const smooth = THREE.MathUtils.smoothstep;
        const windup = smooth(flipProgress, 0, .12) * (1 - smooth(flipProgress, .17, .34));
        const tuck = smooth(flipProgress, back ? .15 : .09, back ? .36 : .29)
          * (1 - smooth(flipProgress, .69, .93));
        const open = smooth(flipProgress, .72, .91) * (1 - smooth(flipProgress, .95, 1));
        const frame = root.getWorldQuaternion(q());
        const bend = (bone, amount) => {
          if (!bone) return;
          if (!saved.has(bone)) saved.set(bone, bone.quaternion.clone());
          const axis = v().set(1, 0, 0).applyQuaternion(frame)
            .applyQuaternion(bone.parent.getWorldQuaternion(q()).invert());
          bone.quaternion.premultiply(q().setFromAxisAngle(axis, amount));
        };
        bend(hips, (back ? -.12 : .14) * windup + .16 * tuck);
        bend(lowerSpine, (back ? -.22 : .28) * windup + .30 * tuck);
        bend(chest, (back ? -.28 : .25) * windup + .34 * tuck);
        bend(head, (back ? -.10 : .12) * windup + .19 * tuck);

        chains.forEach((c, i) => {
          const side = i ? -1 : 1;
          // The backflip reaches up while the front flip sweeps forward.
          aim(c.arm, c.forearm, v().set(side * .18, back ? 1 : .16, back ? .18 : 1), windup);
          aim(c.forearm, c.hand, v().set(side * .12, back ? .88 : -.28, .64), windup);
          // Bring the knees toward the chest and fold the heels beneath the pelvis.
          aim(c.thigh, c.shin, v().set(side * .17, i ? .74 : .83, i ? .67 : .56), tuck);
          aim(c.shin, c.foot, v().set(side * .06, i ? -.58 : -.66, i ? -.81 : -.74), tuck);
          if (tuck > .01 && c.thigh && c.shin && c.arm && c.forearm && c.hand) {
            root.updateMatrixWorld(true);
            const hip = root.worldToLocal(c.thigh.getWorldPosition(v()));
            const knee = root.worldToLocal(c.shin.getWorldPosition(v()));
            const thighLength = hip.distanceTo(knee);
            const wrist = knee.add(v().set(side * .19, i ? -.26 : -.18, .15).multiplyScalar(thighLength));
            reachPoint(c.arm, c.forearm, c.hand, wrist, v().set(side, -.4, -.15), tuck * .9);
          }
          // Keep a soft bend as the feet return beneath the body.
          aim(c.thigh, c.shin, v().set(side * .12, -1, .36), open * .9);
          aim(c.shin, c.foot, v().set(0, -1, -.28), open * .9);
          aim(c.arm, c.forearm, v().set(side * .72, -.58, .48), open * .72);
        });

        // Speed up as the limbs pull in and slow as they open. Rotate the
        // visual rig about the posed body, excluding the hair and shoes.
        const phase = flipProgress + (back ? -.13 : .13) * flipProgress * (1 - flipProgress);
        const fullTurn = Math.PI * 2;
        const turn = fullTurn * phase - .82 * Math.sin(fullTurn * phase);
        const centerBone = hips || chains[0].thigh || chest;
        if (centerBone) {
          root.updateMatrixWorld(true);
          const center = centerBone.getWorldPosition(v());
          if (chest && chest !== centerBone) center.lerp(chest.getWorldPosition(v()), .32);
          for (const chain of chains) {
            if (chain.shin) center.lerp(chain.shin.getWorldPosition(v()), tuck * .11);
          }
          visual.worldToLocal(center);
          visual.quaternion.setFromAxisAngle(v().set(1, 0, 0), back ? -turn : turn);
          visual.position.add(center.clone().sub(center.applyQuaternion(visual.quaternion)));
        }
      }

    },
  };
}
