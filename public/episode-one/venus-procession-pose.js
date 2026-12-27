// Layer over the mixer only for the two procession shots. Work in the player's
// frame so the same silhouette survives changes in staging yaw and bone axes.
export function createVenusProcessionPose(THREE, root, character) {
  const vec = () => new THREE.Vector3();
  const quat = () => new THREE.Quaternion();
  const bones = new Map();
  const bind = new Map();
  character.motionVisual.traverse(node => {
    if (node.isSkinnedMesh) {
      node.skeleton.bones.forEach((bone, i) => bind.set(bone, node.skeleton.boneInverses[i]));
    }
    if (node.isBone) bones.set(node.name.toLowerCase().replace(/[^a-z0-9]/g, '')
      .replace(/^(mixamorig\d*|def|bip01)/, ''), node);
  });
  const find = (...names) => names.map(name => bones.get(name)).find(Boolean);
  const chest = find('spine03x', 'spine02x', 'upperchest', 'chest', 'spine2', 'spine02');
  const chin = character.neckBone || character.headBone;
  const arms = ['left', 'right'].map((side, i) => {
    const suffix = side[0];
    const part = (...names) => find(...names.flatMap(n => [n + suffix, side + n, suffix + n, n + side]));
    const fingers = [...bones].filter(([name]) =>
      (name.endsWith(suffix) || name.startsWith(side)) && /thumb|index|middle|ring|pinky|little/.test(name));
    return {
      sign: i ? -1 : 1,
      upper: part('armstretch', 'upperarm', 'arm', 'upperarmx', 'shoulderarm'),
      lower: part('forearmstretch', 'forearm', 'lowerarm', 'elbow'),
      hand: part('hand', 'wrist'),
      fingers: fingers.map(([, bone]) => bone),
      index: fingers.find(([name]) => /index0?1/.test(name))?.[1],
      pinky: fingers.find(([name]) => /(?:pinky|little)0?1/.test(name))?.[1],
    };
  });
  if (arms.some(a => !a.upper || !a.lower || !a.hand)) {
    console.warn('Venus procession pose could not resolve both arm chains', [...bones.keys()]);
    return { apply() {}, restore() {} };
  }

  // Restore the unmodified sample before the next mixer tick, including
  // bones with constant tracks that Three may skip on subsequent frames.
  const saved = new Map();
  const held = new Map();
  for (const arm of arms) {
    for (const bone of [arm.upper, arm.lower, arm.hand]) held.set(bone, bone.quaternion.clone());
    // Open the fingers using the authored rest rotations, including thumb spread.
    for (const finger of arm.fingers) {
      if (!bind.has(finger.parent) || !bind.has(finger)) continue;
      const local = bind.get(finger.parent).clone().multiply(bind.get(finger).clone().invert());
      held.set(finger, quat().setFromRotationMatrix(new THREE.Matrix4().extractRotation(local)));
    }
  }
  // Keep the first planted stance while breathing and facial animation continue.
  const hips = find('rootx', 'hips', 'pelvis');
  const stance = hips?.position.clone();
  const idlePosition = vec();
  for (const [name, bone] of bones) {
    if (bone === hips || /^(left|right)?(thigh|shin|upleg|leg|calf|foot|toe)(stretch)?[lr]?$/.test(name)) {
      held.set(bone, bone.quaternion.clone());
    }
  }
  for (const bone of [...held.keys(), chest, chin]) if (bone) saved.set(bone, quat());

  const frame = quat();
  const direction = (x, y, z) => vec().set(x, y, z).normalize().applyQuaternion(frame);
  const between = (a, b) => b.getWorldPosition(vec()).sub(a.getWorldPosition(vec())).normalize();
  function rotate(bone, rotation) {
    const parent = bone.parent.getWorldQuaternion(quat());
    bone.quaternion.premultiply(parent.clone().invert().multiply(rotation).multiply(parent));
  }
  function aim(bone, child, target) {
    rotate(bone, quat().setFromUnitVectors(between(bone, child), target));
  }

  return {
    restore() {
      if (hips) hips.position.copy(idlePosition);
      saved.forEach((q, bone) => bone.quaternion.copy(q));
    },
    apply(time) {
      if (hips) {
        idlePosition.copy(hips.position);
        hips.position.copy(stance);
      }
      saved.forEach((q, bone) => q.copy(bone.quaternion));
      held.forEach((q, bone) => bone.quaternion.copy(q));
      root.getWorldQuaternion(frame);
      const breath = Math.sin(time * 1.65);
      const lateral = direction(1, 0, 0);
      if (chest) rotate(chest, quat().setFromAxisAngle(lateral, -0.075 - 0.012 * breath));
      if (chin) rotate(chin, quat().setFromAxisAngle(lateral, -0.065));
      for (const { upper, lower, hand, sign, index, pinky } of arms) {
        aim(upper, lower, direction(sign, 0.09 + 0.01 * breath, 0.08));
        aim(lower, hand, direction(sign, 0.43 + 0.015 * breath, 0.38));
        if (!index || !pinky) continue;
        // The knuckle line fixes wrist roll independently of the rig's local axes.
        const across = between(pinky, index).multiplyScalar(sign);
        const forward = between(hand, index).add(between(hand, pinky)).normalize();
        const normal = across.cross(forward).normalize();
        const palm = direction(-0.48 * sign, 0.86, 0.5);
        // Supinate through the forearm so the wrist only carries the remaining bend.
        const axis = between(lower, hand);
        const from = normal.clone().projectOnPlane(axis).normalize();
        const to = palm.clone().projectOnPlane(axis).normalize();
        const roll = Math.atan2(axis.dot(from.clone().cross(to)), from.dot(to));
        const twist = quat().setFromAxisAngle(axis, roll);
        rotate(lower, twist);
        forward.applyQuaternion(twist);
        const turn = quat().setFromUnitVectors(normal.applyQuaternion(twist), palm);
        rotate(hand, turn);
        const reach = direction(sign, 0.45, 0.3).projectOnPlane(palm).normalize();
        rotate(hand, quat().setFromUnitVectors(forward.applyQuaternion(turn), reach));
      }
    },
  };
}
