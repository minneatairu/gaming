// Additive, spring-damped vehicle motion. The vehicle remains the source of truth;
// this layer never changes the player's position, contact points, or action poses.
export function createVenusVehicleResponse(THREE, root, character) {
  const bones = new Map();
  character.visual.traverse(node => {
    if (node.isBone) bones.set(node.name.toLowerCase().replace(/[^a-z0-9]/g, '').replace(/^(?:mixamorig\d*|def|bip01)/, ''), node);
  });
  const find = (...names) => names.map(name => bones.get(name)).find(Boolean);
  const parts = {
    pelvis: find('rootx', 'hips', 'pelvis'),
    spine: find('spine01x', 'spine01', 'spine1', 'spine'),
    upperSpine: find('spine02x', 'spine02', 'spine2'),
    chest: find('spine03x', 'spine03', 'chest'),
    neck: find('neckx', 'neck'),
    leftShoulder: find('shoulderl', 'leftshoulder'), rightShoulder: find('shoulderr', 'rightshoulder'),
    leftThigh: find('thighstretchl', 'thighl'), rightThigh: find('thighstretchr', 'thighr'),
    leftKnee: find('legstretchl', 'calfl', 'shinl'), rightKnee: find('legstretchr', 'calfr', 'shinr'),
  };
  const saved = new Map();
  const axis = new THREE.Vector3();
  const parentQ = new THREE.Quaternion();
  const rotation = new THREE.Quaternion();
  const localAxis = new THREE.Vector3();
  const channels = ['fore', 'side', 'impact'].map(() => ({ x: 0, v: 0 }));
  let last = null;
  let velocity = 0, verticalVelocity = 0, turnRate = 0;

  function restore() {
    for (const [bone, quaternion] of saved) bone.quaternion.copy(quaternion);
    saved.clear();
  }
  function reset() {
    restore();
    last = null;
    velocity = verticalVelocity = turnRate = 0;
    for (const channel of channels) channel.x = channel.v = 0;
  }
  function add(bone, x = 0, y = 0, z = 0) {
    if (!bone || Math.abs(x) + Math.abs(y) + Math.abs(z) < 0.00005) return;
    if (!saved.has(bone)) saved.set(bone, bone.quaternion.clone());
    // Interpret all reaction axes in the character's frame, independent of bone bind axes.
    root.getWorldQuaternion(parentQ);
    bone.parent?.getWorldQuaternion(rotation);
    parentQ.premultiply(rotation.invert());
    for (const [component, amount] of [[0, x], [1, y], [2, z]]) {
      if (Math.abs(amount) < 0.00005) continue;
      axis.set(component === 0 ? 1 : 0, component === 1 ? 1 : 0, component === 2 ? 1 : 0);
      localAxis.copy(axis).applyQuaternion(parentQ).normalize();
      bone.quaternion.premultiply(rotation.setFromAxisAngle(localAxis, amount));
      // Recompute the parent's frame after changing an ancestor bone.
      root.getWorldQuaternion(parentQ);
      bone.parent?.getWorldQuaternion(rotation);
      parentQ.premultiply(rotation.invert());
    }
  }
  function spring(channel, target, dt, frequency) {
    const omega = frequency * 2 * Math.PI;
    const offset = channel.x - target;
    const term = channel.v + omega * offset;
    const decay = Math.exp(-omega * dt);
    channel.x = target + (offset + term * dt) * decay;
    channel.v = (channel.v - omega * term * dt) * decay;
    return channel.x;
  }
  function update({ vehicle, x, y, z, yaw, delta, mode = 'standing', weight = 1, speed: suppliedSpeed = 0 }) {
    restore();
    if (!vehicle || !weight || delta <= 0) { reset(); return; }
    const dt = Math.min(delta, 0.05);
    const sample = { vehicle, x, y, z, yaw };
    if (!last || last.vehicle !== vehicle || Math.hypot(x - last.x, z - last.z) > 2.5 || Math.abs(y - last.y) > 0.8) {
      last = sample;
      velocity = Math.max(0, suppliedSpeed);
      verticalVelocity = turnRate = 0;
      return;
    }
    const dx = x - last.x, dz = z - last.z;
    const observedSpeed = Math.hypot(dx, dz) / dt;
    const forward = dx * Math.sin(yaw) + dz * Math.cos(yaw);
    const signedSpeed = Math.sign(forward || 1) * observedSpeed;
    const acceleration = THREE.MathUtils.clamp((signedSpeed - velocity) / dt, -13, 13);
    const rawTurn = Math.atan2(Math.sin(yaw - last.yaw), Math.cos(yaw - last.yaw)) / dt;
    turnRate += (THREE.MathUtils.clamp(rawTurn, -2.2, 2.2) - turnRate) * (1 - Math.exp(-9 * dt));
    const rise = (y - last.y) / dt;
    const impact = THREE.MathUtils.clamp((rise - verticalVelocity) / dt, -18, 18);
    velocity = signedSpeed;
    verticalVelocity = rise;
    last = sample;
    const severity = THREE.MathUtils.clamp((observedSpeed + Math.max(0, suppliedSpeed)) * 0.15, 0, 1);
    const response = weight * severity;
    const fore = spring(channels[0], THREE.MathUtils.clamp(-acceleration * 0.006, -0.075, 0.075) * response, dt, 2.0);
    const side = spring(channels[1], THREE.MathUtils.clamp(-turnRate * signedSpeed * 0.008, -0.085, 0.085) * response, dt, 1.8);
    const bump = spring(channels[2], THREE.MathUtils.clamp(-impact * 0.003, -0.05, 0.05) * response, dt, 2.9);
    const posture = mode === 'motorcycle' ? 0.48 : mode === 'seated' ? 0.72 : mode === 'squatting' ? 0.7 : 1;
    const pitch = fore * posture, roll = side * posture, absorb = bump * posture;
    // Seated hips stay put on the surface, so her waist takes up the sway instead.
    const planted = mode === 'seated';
    if (!planted) add(parts.pelvis, pitch * 0.45 + absorb * 0.4, 0, roll * 0.65);
    add(parts.spine, pitch * (planted ? 0.85 : 0.4) - absorb * 0.2, 0, roll * (planted ? 1 : 0.35));
    add(parts.upperSpine, pitch * 0.3 - absorb * 0.25, 0, -roll * 0.25);
    add(parts.chest, pitch * 0.25, 0, -roll * 0.35);
    add(parts.leftShoulder, -absorb * 0.35, 0, -roll * 0.22);
    add(parts.rightShoulder, -absorb * 0.35, 0, -roll * 0.22);
    add(parts.neck, -pitch * 0.42 - absorb * 0.25, 0, -roll * 0.3);
    if (planted) return; // Seated legs are already resting on something.
    const knee = mode === 'standing' || mode === 'squatting' ? 0.34 : 0.16;
    add(parts.leftThigh, absorb * knee, 0, roll * 0.1);
    add(parts.rightThigh, absorb * knee, 0, roll * 0.1);
    add(parts.leftKnee, -absorb * knee * 0.8);
    add(parts.rightKnee, -absorb * knee * 0.8);
  }
  return { restore, reset, update };
}
