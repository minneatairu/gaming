import {
  buildInspectorMotorcycle, DRIVER_SEAT, DRIVER_PEG, PILLION_SEAT,
  PILLION_PEG, THIRD_SEAT, THIRD_PEG, WHEEL_RADIUS,
} from './inspector-motorcycle.js?v=three-rider-briefing-v1';

export const MOTORCYCLE_CAPACITY = 3;

export function createBriefingMotorcycle(THREE, count, unit, lane = 0) {
  const plateNumber = `U-${String(22 + lane).padStart(5, '0')}`;
  const { root, wheels, grip } = buildInspectorMotorcycle(THREE, plateNumber, count === MOTORCYCLE_CAPACITY);
  const extent = new THREE.Box3().setFromObject(root);
  const seats = [
    { seat: DRIVER_SEAT, peg: DRIVER_PEG, grip, lean: THREE.MathUtils.degToRad(26) },
    { seat: PILLION_SEAT, peg: PILLION_PEG, grip: [.165, DRIVER_SEAT[1] + .095 + .14, DRIVER_SEAT[2] + .04], lean: THREE.MathUtils.degToRad(26) },
    { seat: THIRD_SEAT, peg: THIRD_PEG, grip: [.165, PILLION_SEAT[1] + .095 + .14, PILLION_SEAT[2] + .04], lean: THREE.MathUtils.degToRad(26) },
  ].slice(0, count);
  const geometries = new Set();
  const materials = new Set();
  const textures = new Set();
  root.traverse(node => {
    if (!node.isMesh) return;
    geometries.add(node.geometry);
    for (const material of Array.isArray(node.material) ? node.material : [node.material]) {
      materials.add(material);
      for (const value of Object.values(material)) {
        if (value?.isTexture) textures.add(value);
      }
    }
  });
  root.visible = false;
  root.scale.setScalar(unit);
  let runningLamp = null;

  return {
    root, seats, unit, extent: unit * Math.max(-extent.min.z, extent.max.z),
    setRunning(running) {
      if (!runningLamp && running) {
        const geometry = new THREE.BoxGeometry(.19, .035, .035);
        const material = new THREE.MeshStandardMaterial({ color: 0xfff4d8, emissive: 0xffe6b0, emissiveIntensity: 2, toneMapped: false });
        runningLamp = new THREE.Mesh(geometry, material);
        runningLamp.position.set(0, .89, .67);
        root.add(runningLamp); geometries.add(geometry); materials.add(material);
      }
      if (runningLamp) runningLamp.visible = running;
    },
    move(x, y, z, yaw, travel, bank = 0, pitch = 0, bump = 0) {
      root.position.set(x, y + bump, z);
      if (root.rotation.order !== 'YXZ') root.rotation.order = 'YXZ';
      root.rotation.y = yaw;
      root.rotation.x = pitch;
      root.rotation.z = bank;
      for (const wheel of wheels) wheel.rotation.x = travel / (WHEEL_RADIUS * unit);
    },
    dispose() {
      root.removeFromParent();
      for (const geometry of geometries) geometry.dispose();
      for (const material of materials) material.dispose();
      for (const texture of textures) texture.dispose();
    },
  };
}

// Plant the pelvis on the saddle, then solve each two-bone chain toward its
// chassis-local grip or peg, using the inspector's outward elbow/knee poles.
export function poseMotorcycleRider(THREE, root, model, fit, unit) {
  const bones = new Map();
  const boneKey = name => name.toLowerCase().replace(/[^a-z0-9]/g, '');
  const skinned = [], bubbles = [];
  model.traverse(node => {
    if (node.isBone) bones.set(boneKey(node.name), node);
    if (node.isSkinnedMesh) skinned.push([node, node.frustumCulled]);
    if (node.isMesh && /^circle$/i.test(node.name)) bubbles.push([node, node.visible]);
  });
  const pelvis = bones.get('rootx');
  const requiredLimbs = ['thighstretch', 'legstretch', 'foot', 'armstretch', 'forearmstretch', 'hand'];
  if (!pelvis || !['l', 'r'].every(side => requiredLimbs.every(name => bones.has(name + side)))) return null;
  for (const [mesh] of skinned) mesh.frustumCulled = false;
  for (const [mesh] of bubbles) mesh.visible = false;
  const saved = [...bones.values()].map(bone => [bone, bone.position.clone(), bone.quaternion.clone()]);
  const vec = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
  const quat = () => new THREE.Quaternion();
  const world = bone => bone.getWorldPosition(vec());
  const anchor = ([x, y, z]) => root.localToWorld(vec(x * unit, y * unit, z * unit));
  function rotate(bone, worldRotation) {
    const parent = bone.parent.getWorldQuaternion(quat());
    bone.quaternion.premultiply(parent.clone().invert().multiply(worldRotation).multiply(parent));
    bone.updateWorldMatrix(true, true);
  }
  function aim(bone, next, direction, weight = 1) {
    const from = world(next).sub(world(bone));
    if (from.lengthSq() < 1e-8) return;
    const rotation = quat().setFromUnitVectors(from.normalize(), direction.normalize());
    rotate(bone, quat().slerp(rotation, weight));
  }
  function reach(upper, lower, end, target, pole) {
    if (!upper || !lower || !end) return;
    const start = world(upper), joint = world(lower);
    const a = start.distanceTo(joint), b = joint.distanceTo(world(end));
    if (Math.min(a, b) < .001) return;
    const line = target.sub(start);
    const distance = Math.max(Math.abs(a - b) + .001, Math.min(a + b - .001, line.length()));
    line.normalize();
    pole.addScaledVector(line, -pole.dot(line)).normalize();
    const along = (a * a - b * b + distance * distance) / (2 * distance);
    const knee = line.clone().multiplyScalar(along).addScaledVector(pole, Math.sqrt(Math.max(0, a * a - along * along)));
    aim(upper, lower, knee);
    aim(lower, end, start.addScaledVector(line, distance).sub(world(lower)));
  }
  root.updateWorldMatrix(true, true);
  const frame = root.getWorldQuaternion(quat());
  const targetHip = anchor([fit.seat[0], fit.seat[1] + .095, fit.seat[2]]);
  const hipMid = world(bones.get('thighstretchl')).lerp(world(bones.get('thighstretchr')), .5);
  const pelvisTarget = world(pelvis).add(targetHip).sub(hipMid);
  pelvis.position.copy(pelvis.parent.worldToLocal(pelvisTarget));
  const sideAxis = vec(1, 0, 0).applyQuaternion(frame);
  for (const name of ['spine_01.x', 'spine_02.x', 'spine_03.x']) {
    const spine = bones.get(boneKey(name));
    if (spine) rotate(spine, quat().setFromAxisAngle(sideAxis, fit.lean / 3));
  }
  const neck = bones.get('neckx');
  if (neck) rotate(neck, quat().setFromAxisAngle(sideAxis, -fit.lean * .8));
  for (const [suffix, side] of [['l', 1], ['r', -1]]) {
    const part = name => bones.get(boneKey(name) + suffix);
    const foot = part('foot');
    const toe = part('toes_01');
    reach(part('thigh_stretch'), part('leg_stretch'), foot,
      anchor([side * fit.peg[0], fit.peg[1] + .055, fit.peg[2] - .02]),
      vec(side * .45, 0, 1).applyQuaternion(frame));
    // Apply the inspector's toe alignment after the ankle reaches the peg.
    if (toe) aim(foot, toe, vec(0, -.10, 1).applyQuaternion(frame), .85);
    const hand = part('hand'), middle = part('c_middle1');
    reach(part('arm_stretch'), part('forearm_stretch'), hand,
      anchor([side * fit.grip[0], fit.grip[1], fit.grip[2]]),
      vec(side, -.35, -.4).applyQuaternion(frame));
    if (hand && middle) aim(hand, middle, vec(0, -.45, 1).applyQuaternion(frame));
  }
  const head = bones.get('headx');
  const headRest = head?.quaternion.clone();
  const neckRest = neck?.quaternion.clone();
  const localTarget = vec();
  const up = vec(0, 1);
  const ridingBase = saved.map(([bone]) => [bone, bone.position.clone(), bone.quaternion.clone()]);
  let stuntTime = 0, rise = 0;
  let seatedBones;
  const restore = () => {
    for (const [mesh, cull] of skinned) mesh.frustumCulled = cull;
    for (const [mesh, visible] of bubbles) mesh.visible = visible;
    for (const [bone, position, rotation] of saved) {
      bone.position.copy(position);
      bone.quaternion.copy(rotation);
    }
  };
  restore.blendOut = progress => {
    seatedBones ??= saved.map(([bone]) => [bone.position.clone(), bone.quaternion.clone()]);
    saved.forEach(([bone, position, rotation], index) => {
      bone.position.copy(seatedBones[index][0]).lerp(position, progress);
      bone.quaternion.copy(seatedBones[index][1]).slerp(rotation, progress);
    });
  };
  restore.lookAt = (target, weight) => {
    if (!head || !neck) return;
    head.quaternion.copy(headRest);
    neck.quaternion.copy(neckRest);
    root.worldToLocal(localTarget.copy(target));
    const localHead = root.worldToLocal(world(head));
    localTarget.sub(localHead);
    const yaw = THREE.MathUtils.clamp(Math.atan2(localTarget.x, localTarget.z), -1.1, 1.1) * weight;
    const worldUp = up.clone().applyQuaternion(root.getWorldQuaternion(quat()));
    rotate(neck, quat().setFromAxisAngle(worldUp, yaw * .40));
    rotate(head, quat().setFromAxisAngle(worldUp, yaw * .60));
  };
  restore.stunt = (dt, target, receiver, intensity, acceleration, caught = false) => {
    for (const [bone, position, rotation] of ridingBase) {
      bone.position.copy(position); bone.quaternion.copy(rotation);
    }
    stuntTime += Math.min(.05, dt);
    const pulse = Math.pow(Math.max(0, Math.sin(stuntTime * 4)), 4);
    const desired = caught ? .04 : intensity * (receiver ? .12 + pulse * .16 : .13);
    rise += (desired - rise) * (1 - Math.exp(-9 * dt));
    root.updateWorldMatrix(true, true);
    const frame = root.getWorldQuaternion(quat());
    const hip = world(pelvis).add(vec(0, rise * unit, 0).applyQuaternion(frame));
    pelvis.position.copy(pelvis.parent.worldToLocal(hip));
    const direction = root.worldToLocal(target.clone());
    const turn = THREE.MathUtils.clamp(Math.atan2(direction.x, direction.z), -1.35, 1.35) * intensity;
    for (const name of ['spine01x', 'spine02x', 'spine03x']) {
      const bone = bones.get(name);
      if (!bone) continue;
      rotate(bone, quat().setFromAxisAngle(vec(0, 1, 0).applyQuaternion(frame), turn * (receiver ? .28 : .08)));
      rotate(bone, quat().setFromAxisAngle(vec(1, 0, 0).applyQuaternion(frame), THREE.MathUtils.clamp(acceleration * .001, -.14, .16) / 3));
    }
    for (const [suffix, side] of [['l', 1], ['r', -1]]) {
      const part = name => bones.get(name + suffix);
      reach(part('thighstretch'), part('legstretch'), part('foot'),
        anchor([side * fit.peg[0], fit.peg[1] + .055, fit.peg[2] - .02]), vec(side * .45, 0, 1).applyQuaternion(frame));
      const grip = receiver && !caught
        ? [side * (.23 + intensity * .25) + Math.sin(turn) * .22, fit.grip[1] + intensity * (.18 + pulse * .24), fit.grip[2] + Math.cos(turn) * intensity * .25]
        : [side * fit.grip[0], fit.grip[1], fit.grip[2]];
      reach(part('armstretch'), part('forearmstretch'), part('hand'), anchor(grip), vec(side, -.25, -.4).applyQuaternion(frame));
    }
    restore.lookAt(target, intensity);
  };
  return restore;
}
