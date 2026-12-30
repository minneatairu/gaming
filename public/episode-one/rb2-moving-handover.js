// Phase 3A: one moving Bronze handover at a time. No funds or departure are handled here.
export function createRB2MovingHandover({ THREE, world, bronzeHead, street, groundLevel, extraction, player, getPassenger, getMotorcycle, getReceiver, remountReceiver, onCatch }) {
  const saved = new Map();
  const axis = new THREE.Vector3();
  const parentQ = new THREE.Quaternion();
  const worldQ = new THREE.Quaternion();
  const turn = new THREE.Quaternion();
  const hand = new THREE.Vector3();
  const aim = new THREE.Vector3();
  const start = new THREE.Vector3();
  const target = new THREE.Vector3();
  const lastTarget = new THREE.Vector3();
  const velocity = new THREE.Vector3();
  const probe = new THREE.Vector3();
  const carryCenter = new THREE.Vector3();
  const carryForward = new THREE.Vector3();
  const carryLeft = new THREE.Vector3();
  const carryRight = new THREE.Vector3();
  let passengerProvider = getPassenger, motorcycleProvider = getMotorcycle;
  let transferred = false;
  let phase = 'idle', clock = 0, lotId = null, bronze = null, heldBronze = null, heldId = null;
  let flightDuration = .8, catchClock = 0, fallSpeed = 0;
  let carryWeight = 0, twoHanded = false;
  let recovery = null, outcome = null, route = [], replan = 0;
  const previousVelocity = new THREE.Vector3();
  function beginRecovery(fell) {
    const receiver = getReceiver?.();
    if (!receiver) return;
    receiver.leaveMotorcycle();
    recovery = { stage: 'fall', time: 0, fell, origin: receiver.root.position.clone() };
    route = []; replan = 0;
  }
  function updateRecovery(dt) {
    const receiver = getReceiver?.(), bike = motorcycleProvider();
    if (!receiver || !bike || !bronze) return;
    const root = receiver.root;
    const ground = groundLevel + (street.elevation?.(root.position) || 0);
    recovery.time += dt;
    if (recovery.stage === 'fall') {
      const t = smooth(recovery.time / (recovery.fell ? 1.1 : .6));
      const side = new THREE.Vector3(Math.cos(root.rotation.y), 0, -Math.sin(root.rotation.y));
      const landing = recovery.origin.clone().addScaledVector(side, street.scale * .65);
      if (street.canWalk(landing)) {
        root.position.x = THREE.MathUtils.lerp(recovery.origin.x, landing.x, t);
        root.position.z = THREE.MathUtils.lerp(recovery.origin.z, landing.z, t);
      }
      root.position.y = THREE.MathUtils.lerp(recovery.origin.y, ground, t);
      root.rotation.z = recovery.fell ? Math.sin(t * Math.PI) * 1.2 : 0;
      if (t === 1) { recovery.stage = 'retrieve'; recovery.time = 0; }
      return;
    }
    if (recovery.stage === 'pickup') {
      rotate(passengerBones?.chest, root, 'x', Math.sin(Math.PI * Math.min(1, recovery.time / .8)) * .65);
      if (recovery.time < .8) return;
      recovery.stage = 'return'; recovery.time = 0; replan = 0;
    }
    const carrying = recovery.stage === 'return' || recovery.stage === 'remount';
    if (carrying) {
      root.localToWorld(probe.set(0, player.height * .55, player.height * .2));
      bronze.position.copy(probe);
      applyPassengerPose(.6, .8);
    }
    const goal = carrying ? bike.root.position : bronze.position;
    const distance = Math.hypot(goal.x - root.position.x, goal.z - root.position.z);
    if (recovery.stage === 'remount') {
      const t = smooth(recovery.time / .65);
      root.position.copy(recovery.origin).lerp(bike.root.position, t);
      root.position.y += Math.sin(t * Math.PI) * player.height * .3;
      if (t === 1) {
        remountReceiver?.(); recovery = null;
        if (extraction.catch(lotId)) { phase = 'caught'; catchClock = 0; }
      }
      return;
    }
    if (distance < (carrying ? street.scale * 1.3 : player.height * .4)) {
      if (!carrying && phase !== 'dropped') return;
      recovery.stage = carrying ? 'remount' : 'pickup';
      recovery.time = 0; recovery.origin = root.position.clone();
      return;
    }
    replan -= dt;
    if (replan <= 0) {
      route = street.cinematicRoute(root.position, goal).slice(1);
      if (!route.length) { const fallback = street.waypoint(root.position, goal); if (fallback) route = [fallback]; }
      replan = .8;
    }
    const next = route[0];
    if (!next) { replan = 0; return; }
    const dx = next.x - root.position.x, dz = next.z - root.position.z;
    const length = Math.hypot(dx, dz);
    if (length < .6) { route.shift(); return; }
    const travel = Math.min(length, street.scale * 2.8 * dt);
    const candidate = root.position.clone();
    candidate.x += dx / length * travel; candidate.z += dz / length * travel;
    if (street.canWalk(candidate, root.position)) {
      root.position.copy(candidate); root.rotation.y = Math.atan2(dx, dz);
    } else {
      // Probe short tangential steps while the route planner works around traffic.
      for (const angle of [.6, -.6, 1.2, -1.2]) {
        const heading = Math.atan2(dx, dz) + angle;
        candidate.copy(root.position);
        candidate.x += Math.sin(heading) * travel; candidate.z += Math.cos(heading) * travel;
        if (street.canWalk(candidate, root.position)) { root.position.copy(candidate); root.rotation.y = heading; break; }
      }
      replan = 0; route = [];
    }
    root.position.y = groundLevel + (street.elevation?.(root.position) || 0);
  }
  const getBones = root => {
    const bones = new Map();
    root?.traverse?.(node => { if (node.isBone) bones.set(node.name.toLowerCase().replace(/[^a-z0-9]/g, ''), node); });
    const find = (...names) => names.map(name => bones.get(name)).find(Boolean);
    return {
      root, chest: find('spine03x', 'spine03', 'chest'), spine: find('spine02x', 'spine02'),
      neck: find('neckx', 'neck'), head: find('headx', 'head'),
      leftShoulder: find('shoulderl'), rightShoulder: find('shoulderr'),
      leftArm: find('armstretchl'), rightArm: find('armstretchr'),
      leftForearm: find('forearmstretchl'), rightForearm: find('forearmstretchr'),
      leftHand: find('handl'), rightHand: find('handr'),
    };
  };
  let venusBones = null, passengerBones = null;
  function restorePose() {
    for (const [bone, q] of saved) bone.quaternion.copy(q);
    saved.clear();
  }
  function rotate(bone, root, component, angle) {
    if (!bone || Math.abs(angle) < .0001) return;
    if (!saved.has(bone)) saved.set(bone, bone.quaternion.clone());
    root.getWorldQuaternion(worldQ);
    bone.parent.getWorldQuaternion(parentQ);
    parentQ.invert().multiply(worldQ);
    axis.set(component === 'x' ? 1 : 0, component === 'y' ? 1 : 0, component === 'z' ? 1 : 0)
      .applyQuaternion(parentQ).normalize();
    bone.quaternion.premultiply(turn.setFromAxisAngle(axis, angle));
  }
  const smooth = t => { t = THREE.MathUtils.clamp(t, 0, 1); return t * t * (3 - 2 * t); };
  function reset() {
    restorePose();
    if (recovery) remountReceiver?.();
    bronze?.removeFromParent();
    heldBronze?.removeFromParent();
    bronze = null;
    heldBronze = null; heldId = null;
    carryWeight = 0;
    phase = 'idle'; clock = catchClock = 0; lotId = null; fallSpeed = 0;
    transferred = false;
    recovery = null; route = []; outcome = null;
    venusBones = passengerBones = null;
  }
  function holdBronze(id, instance) {
    if (!id || !instance) return false;
    heldId = id; heldBronze = instance;
    // Keep the collected instance and its original scale; only the arm support changes.
    twoHanded = Math.max(bronzeHead.width, bronzeHead.height) > player.height * .31;
    venusBones = getBones(player.visibleModel);
    carryWeight = 0;
    return true;
  }
  function startThrow() {
    const snap = extraction.snapshot();
    if (phase !== 'idle' || !extraction.canThrow() || heldId !== snap.id || !heldBronze ||
      !passengerProvider()?.position || !motorcycleProvider()?.root ||
      !player.visibleModel || player.variant !== 'B') return false;
    if (!extraction.startThrow(snap.id)) return false;
    lotId = snap.id;
    phase = 'anticipation';
    clock = 0;
    venusBones = getBones(player.visibleModel);
    passengerBones = getBones(passengerProvider().root);
    lastTarget.copy(passengerProvider().position);
    velocity.set(0, 0, 0);
    return true;
  }
  function drop() {
    if (!bronze || !lotId) return;
    phase = 'falling';
    fallSpeed = 0;
    extraction.drop(lotId);
  }
  function recollect() {
    if (recovery) return false;
    if (phase !== 'dropped' || !bronze || !player.visibleModel ||
      player.visibleModel.position.distanceTo(bronze.position) > 11.5 || !extraction.recollect(lotId)) return false;
    bronze.removeFromParent();
    heldBronze = bronze; heldId = lotId;
    venusBones = getBones(player.visibleModel);
    carryWeight = 0;
    bronze = null;
    phase = 'idle';
    clock = 0;
    lotId = null;
    return true;
  }
  function droppedPosition() { return phase === 'dropped' && bronze ? bronze.position : null; }
  function update(delta) {
    const dt = Math.min(Math.max(delta, 0), .1);
    if (!transferred && lotId && extraction.snapshot().id !== lotId) { reset(); return; }
    if (recovery) updateRecovery(dt);
    if (phase === 'idle') {
      updateCarrying(dt);
      return;
    }
    if (phase === 'dropped' || phase === 'secured') return;
    if (phase === 'falling') {
      const ground = groundLevel + (street.elevation?.(bronze.position) || 0) + bronzeHead.height * .5;
      fallSpeed += 35 * dt;
      bronze.position.y = Math.max(ground, bronze.position.y - fallSpeed * dt);
      bronze.rotation.z += dt * 3;
      if (bronze.position.y <= ground) { bronze.rotation.set(0, 0, 0); phase = 'dropped'; }
      return;
    }
    clock += dt;
    const passenger = passengerProvider();
    const bike = motorcycleProvider();
    if (!transferred && extraction.snapshot().id !== lotId) { reset(); return; }
    if (!passenger?.position || !bike?.root || !player.visibleModel) {
      if (phase === 'anticipation') {
        extraction.abortThrow(lotId);
        restorePose();
        phase = 'idle'; clock = 0; lotId = null;
      } else if (phase === 'flight') drop();
      else if (phase === 'caught' && bronze) {
        world.attach(bronze);
        phase = 'secured';
      }
      return;
    }
    previousVelocity.copy(velocity);
    velocity.copy(passenger.position).sub(lastTarget).multiplyScalar(1 / Math.max(dt, .016));
    velocity.clampLength(0, 38);
    lastTarget.copy(passenger.position);
    if (phase === 'anticipation') {
      const t = smooth(clock / .44);
      updateCarrying(dt, 1 - t);
      applyVenusPose(t, 0);
      applyPassengerPose(t * .7, 0);
      if (clock >= .44) {
        // Release from the animated hand, using the same GLB model as the street collectible.
        // Begin at the visible carried object's center, so the release cannot pop.
        if (heldBronze) start.copy(heldBronze.position);
        else start.copy(player.visibleModel.position).add(new THREE.Vector3(0, player.height * .72, 0));
        const lead = .8;
        target.copy(passenger.position).addScaledVector(velocity, lead);
        const current = passengerProvider()?.position;
        if (current) target.sub(current).clampLength(0, 14).add(current);
        bronze = heldBronze;
        heldBronze = null; heldId = null;
        carryWeight = 0;
        bronze.position.copy(start);
        world.add(bronze);
        flightDuration = THREE.MathUtils.clamp(start.distanceTo(target) / 30, .55, 1.05);
        clock = 0;
        phase = 'flight';
      }
      return;
    }
    if (phase === 'flight') {
      const t = Math.min(1, clock / flightDuration);
      const follow = smooth(t);
      const landing = probe.copy(passenger.position).addScaledVector(velocity, Math.max(0, flightDuration - clock) * .35);
      target.lerp(landing, 1 - Math.exp(-2 * dt));
      bronze.position.copy(start).lerp(target, follow);
      bronze.position.y += Math.sin(Math.PI * t) * Math.min(8, start.distanceTo(target) * .17);
      bronze.rotation.set(t * Math.PI * 1.15, t * Math.PI * 1.7, t * .45);
      applyVenusPose(1 - smooth(t), smooth(t));
      applyPassengerPose(1, 0);
      if (t >= 1) {
        const close = bronze.position.distanceTo(passenger.position) < 5.5;
        const clear = street.inspectionViewClear(start, passenger.position, bike.vehicle ?? null);
        const miss = bronze.position.distanceTo(passenger.position);
        const movement = velocity.distanceTo(previousVelocity);
        outcome = !clear || !close ? 'missed' : miss > 3.8 ? 'dropped' : movement > 12 ? 'fall' : movement > 4 || miss > 2 ? 'unstable' : 'clean';
        if (['missed', 'dropped', 'fall'].includes(outcome)) { drop(); beginRecovery(outcome === 'fall'); return; }
        if (!extraction.catch(lotId)) { drop(); return; }
        phase = 'caught';
        catchClock = 0;
        window.dispatchEvent(new CustomEvent('venus-rb2-extraction-caught', { detail: { ...extraction.snapshot() } }));
      }
      return;
    }
    if (phase === 'caught') {
      catchClock += dt;
      if (outcome === 'unstable') {
        rotate(passengerBones?.spine, passenger.root, 'z', Math.sin(catchClock * 13) * .25 * Math.exp(-catchClock * 2));
        rotate(passengerBones?.chest, passenger.root, 'x', -.2 * Math.exp(-catchClock * 3));
      }
      // Keep the actual Bronze against the passenger's torso while the bike keeps moving.
      const passengerRoot = passenger.root;
      if (passengerBones?.chest) passengerBones.chest.getWorldPosition(probe);
      else passengerRoot.localToWorld(probe.set(0, 4.7, 1.8));
      bronze.position.lerp(probe, 1 - Math.exp(-13 * dt));
      bronze.rotation.y += dt * 1.2;
      applyPassengerPose(1 - smooth(catchClock / .7) * .65, smooth(catchClock / .7));
      if (catchClock >= 1.1) {
        (passengerBones?.chest || passengerRoot).attach(bronze);
        phase = 'secured';
        onCatch?.(lotId);
      }
    }
  }
  function updateCarrying(dt, releaseWeight = 1) {
    if (!heldBronze || !player.visibleModel || player.variant !== 'B') return;
    const bones = venusBones?.root === player.visibleModel ? venusBones : (venusBones = getBones(player.visibleModel));
    const goal = releaseWeight;
    carryWeight += (goal - carryWeight) * (1 - Math.exp(-12 * dt));
    const support = carryWeight;
    rotate(bones.chest, bones.root, 'x', -.07 * support);
    rotate(bones.rightShoulder, bones.root, 'x', -.26 * support);
    rotate(bones.rightArm, bones.root, 'x', -.62 * support);
    rotate(bones.rightForearm, bones.root, 'x', -.68 * support);
    if (twoHanded) {
      rotate(bones.leftShoulder, bones.root, 'x', -.26 * support);
      rotate(bones.leftArm, bones.root, 'x', -.62 * support);
      rotate(bones.leftForearm, bones.root, 'x', -.68 * support);
    }
    bones.root.updateMatrixWorld(true);
    bones.root.getWorldQuaternion(worldQ);
    carryForward.set(0, 0, 1).applyQuaternion(worldQ);
    if (bones.rightHand) bones.rightHand.getWorldPosition(carryRight);
    else carryRight.copy(bones.root.position).add(new THREE.Vector3(1, player.height * .66, 2));
    if (twoHanded && bones.leftHand) {
      bones.leftHand.getWorldPosition(carryLeft);
      carryCenter.copy(carryRight).add(carryLeft).multiplyScalar(.5);
    } else carryCenter.copy(carryRight);
    // The hands support the lower sides while the form stays in front of the torso.
    carryCenter.addScaledVector(carryForward, Math.max(.35, bronzeHead.width * .18));
    carryCenter.y += bronzeHead.height * .3;
    if (heldBronze.parent !== world) world.add(heldBronze);
    heldBronze.position.copy(carryCenter);
    heldBronze.quaternion.copy(worldQ);
  }
  function applyVenusPose(weight, follow) {
    const bones = venusBones;
    if (!bones?.root) return;
    const passenger = passengerProvider();
    aim.copy(passenger.position).sub(bones.root.position);
    const local = aim.applyQuaternion(bones.root.getWorldQuaternion(worldQ).invert());
    const yaw = THREE.MathUtils.clamp(Math.atan2(local.x, local.z), -.65, .65);
    rotate(bones.spine, bones.root, 'y', yaw * weight * .32);
    rotate(bones.chest, bones.root, 'y', yaw * weight * .46);
    rotate(bones.neck, bones.root, 'y', yaw * weight * .2);
    rotate(bones.rightShoulder, bones.root, 'x', -.8 * weight + .25 * follow);
    rotate(bones.rightArm, bones.root, 'x', -.85 * weight + .45 * follow);
    rotate(bones.rightForearm, bones.root, 'x', -.48 * weight + .3 * follow);
  }
  function applyPassengerPose(weight, retract) {
    const bones = passengerBones;
    if (!bones?.root) return;
    aim.copy(player.visibleModel.position).sub(bones.root.position);
    const local = aim.applyQuaternion(bones.root.getWorldQuaternion(worldQ).invert());
    const yaw = THREE.MathUtils.clamp(Math.atan2(local.x, local.z), -.75, .75);
    rotate(bones.chest, bones.root, 'y', yaw * weight * .42);
    rotate(bones.neck, bones.root, 'y', yaw * weight * .35);
    rotate(bones.head, bones.root, 'y', yaw * weight * .2);
    const reach = weight * (1 - retract * .72);
    rotate(bones.leftArm, bones.root, 'x', -.7 * reach);
    rotate(bones.rightArm, bones.root, 'x', -.7 * reach);
    rotate(bones.leftForearm, bones.root, 'x', -.55 * reach);
    rotate(bones.rightForearm, bones.root, 'x', -.55 * reach);
  }
  return { holdBronze, startThrow, restorePose, update, reset, recollect, droppedPosition,
    markTransferred() { transferred = true; },
    bindDeparture(passenger, motorcycle) { passengerProvider = passenger; motorcycleProvider = motorcycle; },
    get airborne() { return phase === 'anticipation' || phase === 'flight'; },
    get trackingTarget() { return phase === 'flight' ? bronze?.position : null; },
    get recovering() { return Boolean(recovery); },
    get catchOutcome() { return outcome; },
    get recoveryTarget() { return recovery ? getReceiver?.()?.root.position : null; },
    get phase() { return phase; } };
}
