// Chassis-local anchors adapted from the supplied rider/seat inspector.
// +Z points forward, +X is the rider's left, and Y is measured from the road.
export const MOTORCYCLE_CAPACITY = 3;
const tireRadius = .315;
const saddleZ = [-.24, -.89, -1.54];
const saddleY = [.80, .905, .905];

export function createBriefingMotorcycle(THREE, count, unit) {
  const root = new THREE.Group();
  root.visible = false;
  root.scale.setScalar(unit);
  const seats = saddleZ.slice(0, Math.min(count, MOTORCYCLE_CAPACITY)).map((z, i) => ({
    seat: [0, saddleY[i], z],
    peg: [i ? .34 : .26, i ? .47 : .39, z + (i ? .11 : -.01)],
    grip: i ? [.34, saddleY[i] - .015, z - .02] : [.34, .97, .43],
    lean: i ? .18 : THREE.MathUtils.degToRad(26),
  }));
  const rearAxle = count > 2 ? -1.71 : count > 1 ? -1.07 : -.72;
  const frontAxle = .72;
  const materials = {
    paint: new THREE.MeshStandardMaterial({ color: 0xb91c1c, metalness: .55, roughness: .25 }),
    black: new THREE.MeshStandardMaterial({ color: 0x211e1f, roughness: .79 }),
    steel: new THREE.MeshStandardMaterial({ color: 0x98978f, metalness: .82, roughness: .34 }),
    rim: new THREE.MeshStandardMaterial({ color: 0xdc2626, metalness: .5, roughness: .35 }),
    fork: new THREE.MeshStandardMaterial({ color: 0xc69b4c, metalness: .72, roughness: .30 }),
    dark: new THREE.MeshStandardMaterial({ color: 0x343638, metalness: .57, roughness: .48 }),
    lamp: new THREE.MeshStandardMaterial({ color: 0xffe9ba, emissive: 0xffdd9b, emissiveIntensity: 1.2 }),
    tail: new THREE.MeshStandardMaterial({ color: 0xb5281d, emissive: 0x76130c }),
  };
  function mesh(geometry, material, parent = root) {
    const part = new THREE.Mesh(geometry, materials[material]);
    part.castShadow = true;
    part.receiveShadow = true;
    parent.add(part);
    return part;
  }
  function rounded(size, position, material) {
    const part = mesh(new THREE.SphereGeometry(1, 12, 8), material);
    part.scale.set(...size);
    part.position.set(...position);
    return part;
  }
  function tube(a, b, radius, material, parent = root) {
    const start = new THREE.Vector3(...a), end = new THREE.Vector3(...b);
    const direction = end.clone().sub(start);
    const part = mesh(new THREE.CylinderGeometry(radius, radius, direction.length(), 8), material, parent);
    part.position.copy(start).lerp(end, .5);
    part.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), direction.normalize());
  }
  const wheels = [rearAxle, frontAxle].map(z => {
    const wheel = new THREE.Group();
    root.add(wheel);
    wheel.position.set(0, tireRadius, z);
    for (const [radius, thickness, material] of [[.256, .059, 'black'], [.203, .019, 'rim']]) {
      const ring = mesh(new THREE.TorusGeometry(radius, thickness, 8, 24), material, wheel);
      ring.rotation.y = Math.PI / 2;
    }
    for (let i = 0; i < 7; i++) {
      const a = i * Math.PI * 2 / 7;
      tube([0, 0, 0], [0, Math.cos(a) * .207, Math.sin(a) * .207], .012, 'steel', wheel);
    }
    tube([-.089, 0, 0], [.089, 0, 0], .065, 'dark', wheel);
    return wheel;
  });
  // Adapt the inspector's sculpted red tank and radiator shroud silhouettes.
  function bodywork(shape, depth, bevel, material = 'paint') {
    const geometry = new THREE.ExtrudeGeometry(shape, {
      depth, bevelEnabled: true, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 2, curveSegments: 8,
    });
    geometry.translate(0, 0, -depth * .5);
    geometry.rotateY(-Math.PI / 2);
    return mesh(geometry, material);
  }
  const tank = new THREE.Shape();
  tank.moveTo(-.18, .74);
  tank.quadraticCurveTo(-.04, .90, .10, 1);
  tank.quadraticCurveTo(.26, 1.06, .39, .98);
  tank.quadraticCurveTo(.45, .92, .42, .79);
  tank.lineTo(.18, .73);
  tank.closePath();
  bodywork(tank, .27, .039);
  const shroud = new THREE.Shape();
  shroud.moveTo(.12, .66);
  shroud.lineTo(.39, .78);
  shroud.lineTo(.45, .91);
  shroud.lineTo(.28, .84);
  shroud.lineTo(.16, .72);
  shroud.closePath();
  for (const side of [-1, 1]) bodywork(shroud, .025, .013).position.x = side * .195;
  const belly = new THREE.Shape();
  belly.moveTo(-.18, .22);
  belly.lineTo(.28, .23);
  belly.lineTo(.39, .34);
  belly.lineTo(.25, .32);
  belly.lineTo(-.14, .31);
  belly.closePath();
  bodywork(belly, .24, .012, 'dark');
  const engine = mesh(new THREE.BoxGeometry(.34, .33, .42), 'dark');
  engine.position.set(0, .48, .05);
  const radiator = mesh(new THREE.BoxGeometry(.36, .25, .065), 'black');
  radiator.position.set(0, .57, .36);
  radiator.rotation.x = -.18;
  const fuelCap = mesh(new THREE.CylinderGeometry(.052, .056, .018, 12), 'steel');
  fuelCap.position.set(0, 1.055, .24);
  fuelCap.rotation.x = -.14;
  rounded([.115, .055, .25], [0, .61, .73], 'paint');
  rounded([.116, .065, .26], [0, .65, rearAxle], 'paint');
  rounded([.105, .080, .035], [0, .94, .58], 'lamp');
  rounded([.095, .036, .038], [0, .73, rearAxle - .23], 'tail');
  for (const side of [-1, 1]) {
    tube([side * .092, .34, frontAxle], [side * .092, .95, .39], .026, 'fork');
    tube([side * .17, .54, -.16], [side * .08, .315, rearAxle], .043, 'dark');
    tube([side * .16, .44, -.18], [side * .18, .41, rearAxle - .18], .046, 'steel');
    tube([side * .15, .49, -.38], [side * .19, .72, .28], .030, 'paint');
    const [gripX, gripY, gripZ] = seats[0].grip;
    tube([side * .07, .93, .43], [side * gripX, gripY, gripZ], .020, 'steel');
    tube([side * (gripX - .06), gripY, gripZ], [side * (gripX + .04), gripY, gripZ], .027, 'black');
  }
  for (const [index, { seat, peg, grip }] of seats.entries()) {
    rounded([.18, .062, .23], [0, seat[1] - .04, seat[2]], 'black');
    for (const side of [-1, 1]) {
      tube([side * .12, peg[1], peg[2]], [side * peg[0], peg[1], peg[2]], .018, 'steel');
      if (index) {
        tube([side * grip[0], grip[1], grip[2] - .14], [side * grip[0], grip[1], grip[2] + .08], .016, 'steel');
        for (const offset of [-.14, .08]) {
          tube([side * .15, seat[1] - .07, grip[2] + offset],
            [side * grip[0], grip[1], grip[2] + offset], .014, 'steel');
        }
      }
    }
  }
  return {
    root, seats, unit, extent: unit * (Math.max(frontAxle, -rearAxle) + tireRadius),
    move(x, y, z, yaw, travel) {
      root.position.set(x, y, z);
      root.rotation.y = yaw;
      for (const wheel of wheels) wheel.rotation.x = travel / (tireRadius * unit);
    },
    dispose() {
      root.removeFromParent();
      root.traverse(node => node.geometry?.dispose());
      for (const material of Object.values(materials)) material.dispose();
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
  function aim(bone, next, direction) {
    rotate(bone, quat().setFromUnitVectors(world(next).sub(world(bone)).normalize(), direction.normalize()));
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
    const footRotation = foot.getWorldQuaternion(quat());
    reach(part('thigh_stretch'), part('leg_stretch'), foot,
      anchor([side * fit.peg[0], fit.peg[1] + .13, fit.peg[2] - .075]),
      vec(side * .45, 0, 1).applyQuaternion(frame));
    foot.quaternion.copy(foot.parent.getWorldQuaternion(quat()).invert().multiply(footRotation));
    const hand = part('hand'), middle = part('c_middle1');
    reach(part('arm_stretch'), part('forearm_stretch'), hand,
      anchor([side * fit.grip[0], fit.grip[1], fit.grip[2]]),
      vec(side, -.35, -.4).applyQuaternion(frame));
    if (hand && middle) aim(hand, middle, vec(0, -.45, 1).applyQuaternion(frame));
  }
  return () => {
    for (const [mesh, cull] of skinned) mesh.frustumCulled = cull;
    for (const [mesh, visible] of bubbles) mesh.visible = visible;
    for (const [bone, position, rotation] of saved) {
      bone.position.copy(position);
      bone.quaternion.copy(rotation);
    }
  };
}
