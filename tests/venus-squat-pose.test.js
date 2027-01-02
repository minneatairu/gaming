import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { poseMotorcycleRider } from '../public/episode-one/briefing-motorcycle.js';
import { createVenusJumpPose } from '../public/episode-one/venus-jump-pose.js';
import { createVenusSquatPose } from '../public/episode-one/venus-squat-pose.js';

// Minimal Three.js Vector3 / Quaternion / Object3D math stub for deterministic skeleton unit tests.
class Vector3 {
  constructor(x = 0, y = 0, z = 0) { this.x = x; this.y = y; this.z = z; }
  set(x, y, z) { this.x = x; this.y = y; this.z = z; return this; }
  copy(v) { this.x = v.x; this.y = v.y; this.z = v.z; return this; }
  clone() { return new Vector3(this.x, this.y, this.z); }
  add(v) { this.x += v.x; this.y += v.y; this.z += v.z; return this; }
  sub(v) { this.x -= v.x; this.y -= v.y; this.z -= v.z; return this; }
  addScaledVector(v, s) { this.x += v.x * s; this.y += v.y * s; this.z += v.z * s; return this; }
  multiplyScalar(s) { this.x *= s; this.y *= s; this.z *= s; return this; }
  lerp(v, t) { return this.addScaledVector(v.clone().sub(this), t); }
  distanceTo(v) { return this.clone().sub(v).length(); }
  lengthSq() { return this.x * this.x + this.y * this.y + this.z * this.z; }
  length() { return Math.sqrt(this.lengthSq()); }
  normalize() { const l = this.length() || 1; this.x /= l; this.y /= l; this.z /= l; return this; }
  negate() { this.x = -this.x; this.y = -this.y; this.z = -this.z; return this; }
  cross(o) {
    const { x, y, z } = this;
    this.x = y * o.z - z * o.y; this.y = z * o.x - x * o.z; this.z = x * o.y - y * o.x;
    return this;
  }
  dot(v) { return this.x * v.x + this.y * v.y + this.z * v.z; }
  applyQuaternion(q) {
    const { x, y, z } = this;
    const { x: qx, y: qy, z: qz, w: qw } = q;
    const ix = qw * x + qy * z - qz * y;
    const iy = qw * y + qz * x - qx * z;
    const iz = qw * z + qx * y - qy * x;
    const iw = -qx * x - qy * y - qz * z;
    this.x = ix * qw + iw * -qx + iy * -qz - iz * -qy;
    this.y = iy * qw + iw * -qy + iz * -qx - ix * -qz;
    this.z = iz * qw + iw * -qz + ix * -qy - iy * -qx;
    return this;
  }
}

class Quaternion {
  constructor(x = 0, y = 0, z = 0, w = 1) { this.x = x; this.y = y; this.z = z; this.w = w; }
  copy(q) { this.x = q.x; this.y = q.y; this.z = q.z; this.w = q.w; return this; }
  clone() { return new Quaternion(this.x, this.y, this.z, this.w); }
  invert() { this.x = -this.x; this.y = -this.y; this.z = -this.z; return this; }
  normalize() {
    const l = Math.hypot(this.x, this.y, this.z, this.w) || 1;
    this.x /= l; this.y /= l; this.z /= l; this.w /= l;
    return this;
  }
  multiply(q) { return this.multiplyQuaternions(this, q); }
  premultiply(q) { return this.multiplyQuaternions(q, this); }
  multiplyQuaternions(a, b) {
    const { x: ax, y: ay, z: az, w: aw } = a;
    const { x: bx, y: by, z: bz, w: bw } = b;
    this.x = aw * bx + ax * bw + ay * bz - az * by;
    this.y = aw * by - ax * bz + ay * bw + az * bx;
    this.z = aw * bz + ax * by - ay * bx + az * bw;
    this.w = aw * bw - ax * bx - ay * by - az * bz;
    return this;
  }
  setFromAxisAngle(axis, angle) {
    const half = angle * 0.5;
    const s = Math.sin(half);
    this.x = axis.x * s;
    this.y = axis.y * s;
    this.z = axis.z * s;
    this.w = Math.cos(half);
    return this;
  }
  setFromUnitVectors(from, to) {
    let r = from.dot(to) + 1;
    if (r < 1e-6) {
      r = 0;
      if (Math.abs(from.x) > Math.abs(from.z)) {
        this.x = -from.y; this.y = from.x; this.z = 0; this.w = r;
      } else {
        this.x = 0; this.y = -from.z; this.z = from.y; this.w = r;
      }
    } else {
      this.x = from.y * to.z - from.z * to.y;
      this.y = from.z * to.x - from.x * to.z;
      this.z = from.x * to.y - from.y * to.x;
      this.w = r;
    }
    return this.normalize();
  }
  slerp(qb, t) {
    if (t <= 0) return this;
    if (t >= 1) return this.copy(qb);
    let { x, y, z, w } = this;
    let { x: bx, y: by, z: bz, w: bw } = qb;
    let cosHalf = x * bx + y * by + z * bz + w * bw;
    if (cosHalf < 0) {
      bx = -bx; by = -by; bz = -bz; bw = -bw;
      cosHalf = -cosHalf;
    }
    if (cosHalf >= 0.9999) {
      this.x = x + (bx - x) * t;
      this.y = y + (by - y) * t;
      this.z = z + (bz - z) * t;
      this.w = w + (bw - w) * t;
      return this.normalize();
    }
    const halfTheta = Math.acos(cosHalf);
    const sinHalf = Math.sqrt(1 - cosHalf * cosHalf);
    const rA = Math.sin((1 - t) * halfTheta) / sinHalf;
    const rB = Math.sin(t * halfTheta) / sinHalf;
    this.x = x * rA + bx * rB;
    this.y = y * rA + by * rB;
    this.z = z * rA + bz * rB;
    this.w = w * rA + bw * rB;
    return this;
  }
}

class Node {
  constructor(name, isBone = false, pos = [0, 0, 0], quat = [0, 0, 0, 1]) {
    this.name = name;
    this.isBone = isBone;
    this.position = new Vector3(...pos);
    this.quaternion = new Quaternion(...quat);
    this.children = [];
    this.rotation = { y: 0 };
    this.parent = null;
    this._worldPos = new Vector3();
    this._worldQuat = new Quaternion();
  }
  add(...children) {
    for (const c of children) {
      c.parent = this;
      this.children.push(c);
    }
    return this;
  }
  traverse(fn) {
    fn(this);
    for (const c of this.children) c.traverse(fn);
  }
  updateMatrixWorld() {
    if (this.parent) {
      this._worldPos.copy(this.position).applyQuaternion(this.parent._worldQuat).add(this.parent._worldPos);
      this._worldQuat.multiplyQuaternions(this.parent._worldQuat, this.quaternion);
    } else {
      this._worldPos.copy(this.position);
      this._worldQuat.copy(this.quaternion);
    }
    for (const c of this.children) c.updateMatrixWorld();
  }
  updateWorldMatrix() {
    let root = this;
    while (root.parent) root = root.parent;
    root.updateMatrixWorld();
  }
  localToWorld(point) { return point.applyQuaternion(this._worldQuat).add(this._worldPos); }
  getWorldPosition(out) { return out.copy(this._worldPos); }
  getWorldQuaternion(out) { return out.copy(this._worldQuat); }
  worldToLocal(point) { return point.sub(this._worldPos).applyQuaternion(this._worldQuat.clone().invert()); }
}

const THREE_STUB = { Vector3, Quaternion };

function buildVenusBipedRig() {
  // Exact bone names and rest transforms from biped-optimized.glb.
  const root = new Node('playerRoot', false);
  const visual = new Node('visual', false);
  root.add(visual);

  const hips = new Node('root.x', true, [0.028, 1.154, 0.018], [0, 0, 0, 1]);
  const s1 = new Node('spine_01.x', true, [0, 0.143, 0], [0, 0, 0, 1]);
  const s2 = new Node('spine_02.x', true, [0, 0.092, 0], [-0.004, 0, 0, 1]);
  const s3 = new Node('spine_03.x', true, [0, 0.11, 0], [-0.036, 0, 0.01, 0.999]);
  const neck = new Node('neck.x', true, [0, 0.233, 0], [0.039, 0, -0.01, 0.999]);
  const head = new Node('head.x', true, [0, 0.043, 0], [0.001, 0, 0, 1]);
  hips.add(s1); s1.add(s2); s2.add(s3); s3.add(neck); neck.add(head);

  const thighL = new Node('thigh_stretch.l', true, [0.119, 0.077, 0], [0.71, 0.06, 0.702, 0.02]);
  const shinL = new Node('leg_stretch.l', true, [0, 0.433, 0], [0, 0, 0.214, 0.977]);
  const footL = new Node('foot.l', true, [0, 0.569, 0], [0.221, 0.669, -0.26, 0.66]);
  const toesL = new Node('toes_01.l', true, [0, 0.209, 0], [0, -0.88, -0.475, 0]);
  hips.add(thighL); thighL.add(shinL); shinL.add(footL); footL.add(toesL);

  const thighR = new Node('thigh_stretch.r', true, [-0.134, 0.074, 0], [0.692, -0.044, -0.72, 0.036]);
  const shinR = new Node('leg_stretch.r', true, [0, 0.432, 0], [0, 0, -0.208, 0.978]);
  const footR = new Node('foot.r', true, [0, 0.549, 0], [0.195, -0.665, 0.25, 0.676]);
  const toesR = new Node('toes_01.r', true, [0, 0.213, 0], [0.031, 0.88, 0.474, 0.018]);
  hips.add(thighR); thighR.add(shinR); shinR.add(footR); footR.add(toesR);

  const shL = new Node('shoulder.l', true, [0.032, 0.145, -0.044], [-0.489, -0.471, -0.519, 0.52]);
  const uArmL = new Node('arm_stretch.l', true, [0, 0.135, 0], [-0.588, -0.01, 0.009, 0.809]);
  const fArmL = new Node('forearm_stretch.l', true, [0, 0.255, 0], [0, 0, -0.155, 0.988]);
  const handL = new Node('hand.l', true, [0, 0.268, 0], [-0.046, 0.023, 0.079, 0.996]);
  s3.add(shL); shL.add(uArmL); uArmL.add(fArmL); fArmL.add(handL);

  const shR = new Node('shoulder.r', true, [-0.041, 0.148, -0.06], [-0.469, 0.491, 0.52, 0.519]);
  const uArmR = new Node('arm_stretch.r', true, [0, 0.135, 0], [-0.587, 0.019, 0.001, 0.809]);
  const fArmR = new Node('forearm_stretch.r', true, [0, 0.255, 0], [0, 0, 0.177, 0.984]);
  const handR = new Node('hand.r', true, [0, 0.282, 0], [-0.098, 0.003, -0.127, 0.987]);
  s3.add(shR); shR.add(uArmR); uArmR.add(fArmR); fArmR.add(handR);

  visual.add(hips);
  root.updateMatrixWorld();

  return {
    root,
    character: { variant: 'B', visual, motionVisual: visual, neckBone: neck, headBone: head },
    bones: { hips, s1, s2, s3, neck, head, thighL, shinL, footL, toesL, thighR, shinR, footR, toesR, uArmL, fArmL, handL, uArmR, fArmR, handR },
  };
}

test('createVenusSquatPose folds Venus biped knees deep, lowers hips relative to feet, keeps feet planted, and restores cleanly', () => {
  const { root, character, bones } = buildVenusBipedRig();
  const squat = createVenusSquatPose(THREE_STUB, root, character);
  assert.equal(squat.supported, true);

  const standHipY = bones.hips.getWorldPosition(new Vector3()).y;
  const standFootLY = bones.footL.getWorldPosition(new Vector3()).y;
  const standHeightAboveAnkle = standHipY - standFootLY;
  const standThighLQuat = bones.thighL.quaternion.clone();

  // Blend into full squat (reducedMotion snaps immediately for exact pose inspection).
  const weight = squat.update({ delta: 0.016, squatting: true, moving: false, reducedMotion: true });
  assert.equal(weight, 1);
  root.updateMatrixWorld();

  const squatHipPos = bones.hips.getWorldPosition(new Vector3());
  const squatKneeL = bones.shinL.getWorldPosition(new Vector3());
  const squatKneeR = bones.shinR.getWorldPosition(new Vector3());
  const squatFootL = bones.footL.getWorldPosition(new Vector3());
  const squatFootR = bones.footR.getWorldPosition(new Vector3());
  const squatToesL = bones.toesL.getWorldPosition(new Vector3());

  // Hips drop substantially closer to ankles (deep athletic squat, ~0.5–0.65m drop on 1.8m rig).
  const squatHeightAboveAnkle = squatHipPos.y - squatFootL.y;
  assert.ok(
    standHeightAboveAnkle - squatHeightAboveAnkle > 0.45,
    `expected deep hip drop (>0.45), got ${(standHeightAboveAnkle - squatHeightAboveAnkle).toFixed(3)}`,
  );

  // Knees project forward (+Z) ahead of hips and spread slightly outward (+/-X).
  assert.ok(squatKneeL.z > squatHipPos.z + 0.3, 'left knee should project forward in squat');
  assert.ok(squatKneeR.z > squatHipPos.z + 0.3, 'right knee should project forward in squat');
  assert.ok(squatKneeL.x > squatKneeR.x + 0.4, 'knees should splay naturally outward');

  // Ankles tuck back behind knees under the center of mass, and toes stay flat below ankles.
  assert.ok(squatFootL.z < squatKneeL.z - 0.25, 'left ankle should fold back behind knee');
  assert.ok(squatFootR.z < squatKneeR.z - 0.25, 'right ankle should fold back behind knee');
  assert.ok(squatToesL.y < squatFootL.y - 0.12, 'foot should remain planted flat, not dangling');

  // Restoring before the next mixer update returns bones to exact original quaternions.
  squat.restore();
  assert.ok(Math.abs(bones.thighL.quaternion.x - standThighLQuat.x) < 1e-6);
  assert.ok(Math.abs(bones.thighL.quaternion.w - standThighLQuat.w) < 1e-6);

  squat.reset();
  let enteringWeight = 0;
  for (let frame = 0; frame < 48; frame++) {
    squat.restore();
    enteringWeight = squat.update({ delta: 1 / 60, squatting: true });
    if (frame === 11) assert.ok(enteringWeight < .6, 'Venus is still lowering after 200 ms');
  }
  assert.ok(enteringWeight > .98, 'the squat settles after about 800 ms');

  // Smoothly blends back to standing when leaving a vehicle roof.
  squat.update({ delta: 0.016, squatting: true, reducedMotion: true });
  squat.restore();
  const midWeight = squat.update({ delta: 0.05, squatting: false, reducedMotion: false });
  assert.ok(midWeight > 0 && midWeight < 1, 'should smoothly ease out of squat when jumping off vehicle');
});

test('idia-player wires vehicle-roof squat pose cleanly before alignShoesToGround and restores before mixer.update', () => {
  const source = readFileSync('public/episode-one/idia-player.js', 'utf8');
  assert.match(source, /import \{ createVenusSquatPose \} from '\.\/venus-squat-pose\.js(?:\?[^']+)?';/);
  const restoreIdx = source.indexOf('squatPose?.restore();');
  const mixerIdx = source.indexOf('character.mixer.update(', restoreIdx);
  const updateIdx = source.indexOf('squatPose?.update({');
  const alignIdx = source.indexOf('alignShoesToGround();', updateIdx);
  assert.ok(restoreIdx > 0 && restoreIdx < mixerIdx, 'squatPose.restore() must run before mixer.update()');
  assert.ok(updateIdx > mixerIdx && updateIdx < alignIdx, 'squatPose.update() must run after mixer.update() and before alignShoesToGround()');
  assert.match(source, /squatting:\s*Boolean\(player\.ride\)/);
});

test('front and back flips draw the heels close to the hips before opening for contact', () => {
  const THREE = { ...THREE_STUB, MathUtils: {
    smoothstep(value, min, max) {
      const t = Math.max(0, Math.min(1, (value - min) / (max - min)));
      return t * t * (3 - 2 * t);
    },
  } };
  for (const flipDirection of ['front', 'back']) {
    const { root, character, bones } = buildVenusBipedRig();
    const visual = character.motionVisual;
    const pose = createVenusJumpPose(THREE, root, visual);
    const measure = flipProgress => {
      pose.restore();
      visual.quaternion.setFromAxisAngle(new Vector3(1, 0, 0), 0);
      visual.position.set(0, 0, 0);
      pose.apply({ delta: .025, airborne: true, vy: 0, speed: 0, flipDirection, flipProgress });
      root.updateMatrixWorld();
      const hip = bones.hips.getWorldPosition(new Vector3());
      const heels = [bones.footL, bones.footR].map(foot => hip.distanceTo(foot.getWorldPosition(new Vector3())));
      return { reach: (heels[0] + heels[1]) / 2, axis: visual.quaternion.x };
    };
    const takeoff = measure(.1);
    const tucked = measure(.51);
    const opening = measure(.91);
    assert.ok(tucked.reach < takeoff.reach * .65);
    assert.ok(opening.reach > tucked.reach * 1.6);
    assert.ok(tucked.axis * (flipDirection === 'front' ? 1 : -1) > .9);
    assert.deepEqual(root.position, new Vector3());
    assert.equal(root.quaternion.x, 0);
  }
});

test('Venus running alternates foot contacts and restores the authored pose', () => {
  const { root, character, bones } = buildVenusBipedRig();
  const pose = createVenusJumpPose(THREE_STUB, root, character.motionVisual);
  const originalShin = bones.shinL.quaternion.clone();
  let strikes = 0;
  const footGaps = [], hops = [];
  for (let frame = 0; frame < 60; frame++) {
    pose.restore();
    assert.equal(pose.apply({
      delta: 1 / 60, speed: 4.5, running: true, runDistance: 4.5 * 16 / 60,
      onRunStrike: () => strikes++,
    }), true);
    hops.push(pose.runHop);
    root.updateMatrixWorld();
    footGaps.push(bones.footL.getWorldPosition(new Vector3()).y - bones.footR.getWorldPosition(new Vector3()).y);
  }
  assert.ok(Math.max(...footGaps) > .1 && Math.min(...footGaps) < -.1);
  assert.ok(strikes >= 3 && strikes <= 4);
  assert.ok(Math.max(...hops) > .02 && Math.min(...hops) === 0, 'she leaves the ground between steps and lands again');
  pose.restore();
  assert.deepEqual(bones.shinL.quaternion, originalShin);
});

test('the raised leg passes beyond the supporting knee and shoe at a roof edge', () => {
  const { root, character, bones } = buildVenusBipedRig();
  const pose = createVenusJumpPose(THREE_STUB, root, character.motionVisual, { random: () => .9 });
  const vehicle = { x: 0, z: 0, a: 0 };
  const seat = { yaw: 0, target: new Vector3(), handSupports: [
    new Vector3(-.4, 0, -.3), new Vector3(.4, 0, -.3),
  ] };
  // Wait + settle + cross.
  for (let frame = 0; frame < 280; frame++) {
    pose.restore();
    pose.apply({ delta: .04, speed: 0, riding: true, vehicle, seat, toggleSeat: frame === 0 });
  }
  root.updateMatrixWorld();
  const kneeL = bones.shinL.getWorldPosition(new Vector3());
  const kneeR = bones.shinR.getWorldPosition(new Vector3());
  const footL = bones.footL.getWorldPosition(new Vector3());
  const footR = bones.footR.getWorldPosition(new Vector3());
  assert.ok(Math.abs(kneeL.y - kneeR.y) > .1, 'one knee is raised');
  assert.ok(kneeR.x - kneeL.x > .025, 'knees swap sides past each other');
  assert.ok(footR.x - footL.x > .14, 'shoes have a distinct sideways separation');
});

test('Venus sometimes gently swings her legs with joy for at least 12 seconds in the default roof-edge seated pose', () => {
  const { root, character, bones } = buildVenusBipedRig();
  const pose = createVenusJumpPose(THREE_STUB, root, character.motionVisual, { random: () => .1 });
  const vehicle = { x: 0, z: 0, a: 0 };
  const seat = { yaw: 0, target: new Vector3(), handSupports: [
    new Vector3(-.4, 0, -.3), new Vector3(.4, 0, -.3),
  ] };
  const dt = .05;
  let swingStart = null;
  let swingEnd = null;
  let maxFootLZ = -Infinity, minFootLZ = Infinity;
  let maxFootRZ = -Infinity, minFootRZ = Infinity;
  let maxOppDiff = 0;
  let maxKneeHeightDiff = 0;
  const restFootL = bones.footL.quaternion.clone();
  const restFootR = bones.footR.quaternion.clone();
  let maxAnkleBend = 0;
  for (let frame = 0; frame < 520; frame++) { // 26s total
    const t = frame * dt;
    pose.restore();
    pose.apply({ delta: dt, speed: 0, riding: true, vehicle, seat, toggleSeat: frame === 0 });
    root.updateMatrixWorld();
    if (pose.swingingLegs) {
      if (swingStart === null) swingStart = t;
      swingEnd = t;
      const footL = bones.footL.getWorldPosition(new Vector3());
      const footR = bones.footR.getWorldPosition(new Vector3());
      const kneeL = bones.shinL.getWorldPosition(new Vector3());
      const kneeR = bones.shinR.getWorldPosition(new Vector3());
      maxFootLZ = Math.max(maxFootLZ, footL.z);
      minFootLZ = Math.min(minFootLZ, footL.z);
      maxFootRZ = Math.max(maxFootRZ, footR.z);
      minFootRZ = Math.min(minFootRZ, footR.z);
      maxOppDiff = Math.max(maxOppDiff, Math.abs(footL.z - footR.z));
      maxKneeHeightDiff = Math.max(maxKneeHeightDiff, Math.abs(kneeL.y - kneeR.y));
      const qDot = (a, b) => Math.min(1, Math.abs(a.x * b.x + a.y * b.y + a.z * b.z + a.w * b.w));
      maxAnkleBend = Math.max(maxAnkleBend, 2 * Math.acos(qDot(bones.footL.quaternion, restFootL)), 2 * Math.acos(qDot(bones.footR.quaternion, restFootR)));
    } else if (swingStart !== null && swingEnd !== null) {
      break;
    }
  }
  assert.ok(swingStart !== null && swingEnd !== null, 'Venus should enter joyful roof-edge leg swinging');
  const duration = swingEnd - swingStart;
  assert.ok(duration >= 12, `roof-edge leg swing must last at least 12 seconds (got ${duration.toFixed(2)}s)`);
  assert.ok(maxFootLZ - minFootLZ > .30, `left foot should swing well forward and back (range=${(maxFootLZ - minFootLZ).toFixed(3)})`);
  assert.ok(maxFootRZ - minFootRZ > .30, `right foot should swing well forward and back (range=${(maxFootRZ - minFootRZ).toFixed(3)})`);
  assert.ok(maxOppDiff > .25, `legs should swing in smooth alternating opposition (maxDiff=${maxOppDiff.toFixed(3)})`);
  assert.ok(maxKneeHeightDiff < .08, `legs stay in the default uncrossed roof-edge pose while swinging (kneeDiff=${maxKneeHeightDiff.toFixed(3)})`);
  assert.ok(maxAnkleBend < .26, `swinging ankles should follow the shin naturally without bending backward (maxAnkleBend=${maxAnkleBend.toFixed(3)} rad)`);

  // Reduced motion and grounded chairs must not trigger roof-edge leg swinging.
  const reducedRig = buildVenusBipedRig();
  const reducedPose = createVenusJumpPose(THREE_STUB, reducedRig.root, reducedRig.character.motionVisual, { random: () => .1 });
  for (let frame = 0; frame < 300; frame++) {
    reducedPose.restore();
    reducedPose.apply({ delta: dt, speed: 0, riding: true, reducedMotion: true, vehicle, seat, toggleSeat: frame === 0 });
    assert.equal(reducedPose.swingingLegs, false, 'reduced motion should skip leg swinging');
  }
});

test('roof-edge cross-leg sometimes keeps hands on the roof and leg swinging varies smoothly up to full reach', () => {
  const vehicle = { x: 0, z: 0, a: 0 };
  const seat = { yaw: 0, target: new Vector3(), handSupports: [
    new Vector3(-.4, 0, -.3), new Vector3(.4, 0, -.3),
  ] };
  const runCross = seq => {
    let idx = 0;
    const { root, character, bones } = buildVenusBipedRig();
    const pose = createVenusJumpPose(THREE_STUB, root, character.motionVisual, {
      random: () => seq[Math.min(idx++, seq.length - 1)],
    });
    for (let frame = 0; frame < 190; frame++) {
      pose.restore();
      pose.apply({ delta: .05, speed: 0, riding: true, vehicle, seat, toggleSeat: frame === 0 });
    }
    root.updateMatrixWorld();
    return {
      handLZ: bones.handL.getWorldPosition(new Vector3()).z,
      handRZ: bones.handR.getWorldPosition(new Vector3()).z,
      kneeDiff: Math.abs(bones.shinL.getWorldPosition(new Vector3()).y - bones.shinR.getWorldPosition(new Vector3()).y),
    };
  };
  // random sequence: holdTime(.5), seatedLegWait(.1), swingChance-roll(.9 -> cross), crossedLeg(.1), keepHands(.1 -> true)
  const handsOnRoof = runCross([.5, .1, .9, .1, .1]);
  assert.ok(handsOnRoof.kneeDiff > .08, 'legs are crossed');
  assert.ok(handsOnRoof.handLZ < -.1 && handsOnRoof.handRZ < -.1, 'hands stay back on the roof when keepHands is chosen');

  // Same cross-leg trigger with keepHands roll .9 -> moves hands forward onto lap/knee
  const handsOnLap = runCross([.5, .1, .9, .1, .9]);
  assert.ok(handsOnLap.kneeDiff > .08, 'legs are crossed');
  assert.ok(handsOnLap.handLZ > handsOnRoof.handLZ + .15 || handsOnLap.handRZ > handsOnRoof.handRZ + .15,
    'hands still move forward onto the lap on other crosses');

  // Compare a gentler swing bout vs a fuller swing bout to confirm varying degrees with full swing as the ceiling.
  const measureSwingPeaks = seq => {
    let idx = 0;
    const { root, character, bones } = buildVenusBipedRig();
    const pose = createVenusJumpPose(THREE_STUB, root, character.motionVisual, {
      random: () => seq[Math.min(idx++, seq.length - 1)],
    });
    const peaks = [];
    let prevZ = null, prevRising = false;
    let maxZ = -Infinity;
    for (let frame = 0; frame < 520; frame++) {
      pose.restore();
      pose.apply({ delta: .05, speed: 0, riding: true, vehicle, seat, toggleSeat: frame === 0 });
      root.updateMatrixWorld();
      if (pose.swingingLegs) {
        const z = bones.footL.getWorldPosition(new Vector3()).z;
        maxZ = Math.max(maxZ, z);
        if (prevZ !== null) {
          const rising = z > prevZ;
          if (prevRising && !rising && frame > 140) peaks.push(prevZ);
          prevRising = rising;
        }
        prevZ = z;
      } else if (peaks.length) break;
    }
    return { peaks, maxZ };
  };
  // seq: holdTime, seatedLegWait, swingRoll(.1->swing), duration, swingLead, swingPeak, swingModPhase
  const gentle = measureSwingPeaks([.5, .05, .1, .2, .1, .05, .0]);
  const full = measureSwingPeaks([.5, .05, .1, .2, .1, .99, .25]);
  assert.ok(full.maxZ > gentle.maxZ + .04, `full swing reaches further than gentle swing (full=${full.maxZ.toFixed(3)}, gentle=${gentle.maxZ.toFixed(3)})`);
  assert.ok(full.peaks.length >= 4, 'multiple swing peaks sampled during bout');
  const peakSpread = Math.max(...full.peaks) - Math.min(...full.peaks);
  assert.ok(peakSpread > .06, `swing peaks should vary smoothly within a bout (spread=${peakSpread.toFixed(3)})`);
});

test('each squat wrist settles just above and behind its own knee', () => {
  const { root, character, bones } = buildVenusBipedRig();
  const squat = createVenusSquatPose(THREE_STUB, root, character);
  squat.update({ delta: .016, squatting: true, reducedMotion: true });
  squat.braceOnRoof();
  root.updateMatrixWorld();
  for (const side of ['L', 'R']) {
    const wrist = bones['hand' + side].getWorldPosition(new Vector3());
    const knee = bones['shin' + side].getWorldPosition(new Vector3());
    assert.ok(Math.abs(wrist.x - knee.x) < .035, 'wrist tracks the knee laterally');
    assert.ok(wrist.y > knee.y + .07 && wrist.y < knee.y + .14, 'wrist is close above the knee');
    assert.ok(wrist.z < knee.z && wrist.z > knee.z - .09, 'palm can reach across the knee');
  }
});

test('Venus can sit on a stationary chair and blend back out without a vehicle', () => {
  const { root, character, bones } = buildVenusBipedRig();
  const pose = createVenusJumpPose(THREE_STUB, root, character.motionVisual);
  const seat = {
    chair: true, yaw: 0, target: new Vector3(0, .57, -.15),
    feet: [new Vector3(-.14, 0, .25), new Vector3(.14, 0, .25)],
    handSupports: [new Vector3(-.38, .87, .02), new Vector3(.38, .87, .02)],
  };
  const standingHeight = bones.hips.getWorldPosition(new Vector3()).y;
  for (let frame = 0; frame < 85; frame++) {
    pose.restore();
    pose.apply({ delta: .04, speed: 0, seat, toggleSeat: frame === 0 });
  }
  assert.equal(pose.seatSelected, true);
  assert.ok(bones.hips.getWorldPosition(new Vector3()).y < standingHeight - .25);
  for (let frame = 0; frame < 85; frame++) {
    pose.restore();
    pose.apply({ delta: .04, speed: 0, seat, standFromSeat: true });
  }
  assert.equal(pose.seated, false);
});

test('Venus sits on a chair with her feet on the floor at first, whichever way round its foot spots are listed', () => {
  for (const flip of [1, -1]) {
    const { root, character, bones } = buildVenusBipedRig();
    const pose = createVenusJumpPose(THREE_STUB, root, character.motionVisual);
    const seat = {
      chair: true, yaw: 0, target: new Vector3(0, .57, -.15), lip: new Vector3(0, .57, .12),
      feet: [new Vector3(-.14 * flip, 0, .25), new Vector3(.14 * flip, 0, .25)],
      handSupports: [new Vector3(-.38 * flip, .87, .02), new Vector3(.38 * flip, .87, .02)],
    };
    for (let frame = 0; frame < 52; frame++) {
      pose.restore();
      pose.apply({ delta: .04, speed: 0, seat, toggleSeat: frame === 0 });
    }
    root.updateMatrixWorld(true);
    const at = bone => bone.getWorldPosition(new Vector3());
    const legs = ['L', 'R'].map(k => [bones['thigh' + k], bones['shin' + k], bones['foot' + k]].map(at));
    for (const [hip, knee, foot] of legs) {
      assert.ok(hip.x * knee.x > 0 && hip.x * foot.x > 0, 'knee and foot stay on their own side');
      assert.ok(knee.z > hip.z && knee.y > foot.y, 'knees bend over the front');
    }
  }
});

test('on a chair her hands lie along the armrests with the fingers uncurled', () => {
  const { root, character, bones } = buildVenusBipedRig();
  const fingers = [];
  for (const [hand, k] of [[bones.handL, 'l'], [bones.handR, 'r']]) {
    for (const [name, offset] of [['index', .03], ['middle', .01], ['ring', -.01], ['pinky', -.03]]) {
      const curl = [0, 0, k === 'l' ? .35 : -.35, .94];
      const knuckle = new Node(`c_${name}1.${k}`, true, [0, .09, offset], curl);
      const middle = new Node(`c_${name}2.${k}`, true, [0, .045, 0], curl);
      const tip = new Node(`c_${name}3.${k}`, true, [0, .03, 0], curl);
      hand.add(knuckle); knuckle.add(middle); middle.add(tip);
      fingers.push([knuckle, middle, tip]);
    }
    hand.add(new Node(`c_thumb1.${k}`, true, [k === 'l' ? -.012 : .012, .03, .035], [0, 0, 0, 1]));
  }
  const pose = createVenusJumpPose(THREE_STUB, root, character.motionVisual);
  const seat = {
    chair: true, yaw: 0, target: new Vector3(0, .57, -.15), lip: new Vector3(0, .57, .12),
    feet: [new Vector3(-.14, 0, .25), new Vector3(.14, 0, .25)],
    handSupports: [new Vector3(-.38, .87, .02), new Vector3(.38, .87, .02)],
    handFronts: [new Vector3(-.38, .85, .3), new Vector3(.38, .85, .3)],
  };
  const curled = fingers[0][0].quaternion.clone();
  for (let frame = 0; frame < 52; frame++) {
    pose.restore();
    pose.apply({ delta: .04, speed: 0, seat, toggleSeat: frame === 0 });
  }
  root.updateMatrixWorld(true);
  const at = bone => bone.getWorldPosition(new Vector3());
  for (const joints of fingers) {
    const [knuckle, middle, tip] = joints.map(at);
    assert.ok(tip.clone().sub(knuckle).normalize().z > .95, 'fingers point along the armrest');
    assert.ok(Math.abs(tip.y - .86) < .05 && Math.abs(knuckle.y - .86) < .06, 'fingers rest on its surface');
    assert.ok(tip.z < .31 && middle.z > knuckle.z, 'fingertips stay on the armrest');
  }
  pose.restore();
  assert.deepEqual(fingers[0][0].quaternion, curled);
});

test('once she has settled in a chair she crosses her legs, and puts both feet down before she gets up', () => {
  const { root, character, bones } = buildVenusBipedRig();
  const pose = createVenusJumpPose(THREE_STUB, root, character.motionVisual);
  const seat = {
    chair: true, yaw: 0, target: new Vector3(0, .57, -.15), lip: new Vector3(0, .57, .12),
    feet: [new Vector3(-.14, 0, .25), new Vector3(.14, 0, .25)],
    handSupports: [new Vector3(-.38, .87, .02), new Vector3(.38, .87, .02)],
  };
  const at = bone => bone.getWorldPosition(new Vector3());
  const run = (seconds, options = {}) => {
    for (let frame = 0; frame < seconds * 50; frame++) {
      pose.restore();
      pose.apply({ delta: .02, speed: 0, seat, toggleSeat: false, ...options });
    }
    root.updateMatrixWorld(true);
  };
  pose.apply({ delta: .02, speed: 0, seat, toggleSeat: true });
  run(5);
  const [low, high] = [at(bones.footL), at(bones.footR)].sort((a, b) => a.y - b.y);
  assert.ok(high.y > low.y + .05, 'one foot hangs');
  const [hipL, hipR] = [at(bones.thighL), at(bones.thighR)], [kneeL, kneeR] = [at(bones.shinL), at(bones.shinR)];
  assert.ok(Math.abs(kneeL.x - kneeR.x) < Math.abs(hipL.x - hipR.x), 'her knees come together');
  run(.3, { standFromSeat: true });
  assert.ok(pose.seatedBlend > .99, 'she is still down while she uncrosses');
  run(.2, { standFromSeat: true });
  assert.ok(Math.abs(at(bones.footL).y - at(bones.footR).y) < .03, 'both feet are down');
  run(2, { standFromSeat: true });
  assert.equal(pose.seated, false);
});

test('a landing answers its force, staggers her feet and lets her run straight on', () => {
  const land = (impactVelocity, after = {}) => {
    const { root, character, bones } = buildVenusBipedRig();
    const pose = createVenusJumpPose(THREE_STUB, root, character.motionVisual);
    const rest = bones.shinL.quaternion.clone(), standing = bones.hips.getWorldPosition(new Vector3()).y;
    for (let i = 0; i < 4; i++) {
      pose.restore();
      pose.apply({ delta: .04, airborne: true, jumped: i === 0, vy: -4, speed: 0, height: .3, groundBelow: 0 });
    }
    let lowest = standing, spread = 0;
    for (let i = 0; i < 12; i++) {
      pose.restore();
      pose.apply({ delta: .03, airborne: false, landed: i === 0, impactVelocity, momentum: { x: 0, z: 0 },
        landingSurface: i ? null : () => 0, height: 0, vy: 0, speed: 0, ...after });
      root.updateMatrixWorld();
      lowest = Math.min(lowest, bones.hips.getWorldPosition(new Vector3()).y);
      spread = Math.max(spread, Math.abs(bones.footL.getWorldPosition(new Vector3()).z - bones.footR.getWorldPosition(new Vector3()).z));
      assert.equal(pose.landingHoldsFeet, false);
    }
    pose.restore();
    assert.deepEqual(bones.shinL.quaternion, rest);
    return { dip: standing - lowest, spread };
  };
  const hop = land(4.6), heavy = land(9.3);
  assert.ok(hop.dip > .05 && heavy.dip > hop.dip * 2, `hop ${hop.dip} heavy ${heavy.dip}`);
  assert.ok(heavy.spread > hop.spread && hop.spread > .08, 'a wider stance for a harder landing');
  land(4.6, { speed: 5, running: true, runDistance: 1.2 });
});

test('the motorcycle seat solver accepts the sanitized names from GLTFLoader', () => {
  const { root, character, bones } = buildVenusBipedRig();
  character.motionVisual.traverse(node => { node.name = node.name.replace(/\./g, ''); });
  const base = bones.hips.position.clone();
  const fit = { seat: [0, .80, -.24], peg: [.24, .39, -.25], grip: [.31, 1.28, .07], lean: .34 };
  const restore = poseMotorcycleRider(THREE_STUB, root, character.motionVisual, fit, 1);
  assert.equal(typeof restore, 'function');
  root.updateMatrixWorld();
  const hipMid = bones.thighL.getWorldPosition(new Vector3()).lerp(bones.thighR.getWorldPosition(new Vector3()), .5);
  assert.ok(hipMid.distanceTo(new Vector3(0, .895, -.24)) < .001);
  restore();
  assert.deepEqual(bones.hips.position, base);
});

test('running leap extends leading leg forward, trails push-off leg behind, leans torso forward, swings arms asymmetrically, and gathers trailing leg before landing', () => {
  const { root, character, bones } = buildVenusBipedRig();
  const pose = createVenusJumpPose(THREE_STUB, root, character.motionVisual);
  root.updateMatrixWorld();
  const restHeadZ = bones.head.getWorldPosition(new Vector3()).z;

  const sample = (progress, jumped = false) => {
    pose.restore();
    pose.apply({
      delta: .05,
      airborne: true,
      jumped,
      vy: 3.2 * (1 - progress * 2),
      speed: 4.5,
      height: 2.6 + Math.sin(progress * Math.PI) * 0.5,
      previousFootHeight: 2.6,
      departedRoof: true,
      gapLeap: { style: 'running', landingMode: 'one-foot', progress, leadFoot: 0, distance: 3.4, deltaY: -0.26 },
    });
    root.updateMatrixWorld();
    return {
      footLZ: bones.footL.getWorldPosition(new Vector3()).z,
      footRZ: bones.footR.getWorldPosition(new Vector3()).z,
      kneeLZ: bones.shinL.getWorldPosition(new Vector3()).z,
      kneeRZ: bones.shinR.getWorldPosition(new Vector3()).z,
      handLZ: bones.handL.getWorldPosition(new Vector3()).z,
      handRZ: bones.handR.getWorldPosition(new Vector3()).z,
      headZ: bones.head.getWorldPosition(new Vector3()).z,
      hipsY: bones.hips.getWorldPosition(new Vector3()).y,
    };
  };

  // Warm up entry blend across takeoff and inspect mid-flight and approach gather.
  sample(0.02, true);
  const takeoff = sample(0.08);
  const mid = sample(0.42);
  const midSteady = sample(0.46);
  const approach = sample(0.92);

  // Single-leg push-off & split stride: leading (left) leg forward, trailing (right) leg extended behind.
  assert.ok(takeoff.kneeLZ > takeoff.kneeRZ + 0.15, 'leading knee drives ahead of push-off leg at takeoff');
  assert.ok(midSteady.footLZ > 0.25, `leading foot extends toward destination (got ${midSteady.footLZ.toFixed(3)})`);
  assert.ok(midSteady.footRZ < -0.25, `trailing foot extends behind Venus (got ${midSteady.footRZ.toFixed(3)})`);

  // Forward torso inclination tilts head/upper torso forward (+Z).
  assert.ok(midSteady.headZ > restHeadZ + 0.08, `torso inclines forward during running leap (headZ=${midSteady.headZ.toFixed(3)}, rest=${restHeadZ.toFixed(3)})`);

  // Asymmetric contralateral arms: right arm (opposite leading left leg) forward, left arm swept back.
  assert.ok(midSteady.handRZ > midSteady.handLZ + 0.25, `arms move asymmetrically for balance (handRZ=${midSteady.handRZ.toFixed(3)}, handLZ=${midSteady.handLZ.toFixed(3)})`);

  // Trailing leg gradually comes forward as Venus approaches the destination.
  assert.ok(approach.footRZ > midSteady.footRZ + 0.20, `trailing leg gathers forward on approach (mid=${midSteady.footRZ.toFixed(3)}, approach=${approach.footRZ.toFixed(3)})`);

  // Suppress three-point crouch prep during bus-to-keke descent (hips stay upright, not dropped low).
  assert.ok(mid.hipsY > 1.0 && approach.hipsY > 1.0, 'gap leap does not crouch into three-point preparation');
});

test('running leap lands one-foot-first while precision jump uses coordinated two-foot landing, and idia-player does not force squat on landing', () => {
  const sampleLanding = (landingStyle, landingMode) => {
    const { root, character, bones } = buildVenusBipedRig();
    const pose = createVenusJumpPose(THREE_STUB, root, character.motionVisual);
    const vehicle = { x: 0, z: 0, a: 0 };
    // Prime airborne leap state then touch down.
    for (const p of [0.1, 0.5, 0.9]) {
      pose.restore();
      pose.apply({
        delta: .04, airborne: true, jumped: p === 0.1, vy: -2.2, speed: 3.5, height: 2.5,
        gapLeap: { style: landingStyle, landingMode, progress: p, leadFoot: 0, distance: 3, deltaY: 0 },
      });
    }
    pose.restore();
    pose.apply({
      delta: .03, airborne: false, landed: true, riding: true, vehicle,
      impactVelocity: 3.8, surfaceRelativeSpeed: 2.5, height: 2.2, vy: 0, speed: 2.5,
      landingStyle, landingMode, landingLead: 0,
    });
    root.updateMatrixWorld();
    const touchL = bones.footL.getWorldPosition(new Vector3());
    const touchR = bones.footR.getWorldPosition(new Vector3());
    return { touchL, touchR, recovering: pose.recovering };
  };

  const oneFoot = sampleLanding('running', 'one-foot');
  assert.equal(oneFoot.recovering, true);
  assert.ok(oneFoot.touchL.z > oneFoot.touchR.z + 0.12,
    `running leap lands lead foot ahead of trailing foot (leadZ=${oneFoot.touchL.z.toFixed(3)}, trailZ=${oneFoot.touchR.z.toFixed(3)})`);

  const twoFoot = sampleLanding('precision', 'two-foot');
  assert.equal(twoFoot.recovering, true);
  assert.ok(Math.abs(twoFoot.touchL.z - twoFoot.touchR.z) < 0.08,
    `precision jump lands symmetrically on both feet (diff=${Math.abs(twoFoot.touchL.z - twoFoot.touchR.z).toFixed(3)})`);

  // Verify idia-player delays roofIdle on landing so Venus is never forced into an automatic squat.
  const idiaSource = readFileSync('public/episode-one/idia-player.js', 'utf8');
  assert.match(idiaSource, /roofIdle\.update\(step,\s*player\.ride,\s*roofIsIdle,\s*!landed && steering\)/);
  assert.match(idiaSource, /gapLeap:\s*motion\.gapLeap,\s*landingStyle,\s*landingMode,\s*landingLead/);
});

test('roof-edge sitting and standing obey gravity with forward torso counterbalance, planted roof feet, and hand bracing', () => {
  const { root, character, bones } = buildVenusBipedRig();
  const pose = createVenusJumpPose(THREE_STUB, root, character.motionVisual, { random: () => .5 });
  const vehicle = { x: 0, z: 0, a: 0 };
  const seat = {
    yaw: 0,
    target: new Vector3(0, 0, 0),
    handSupports: [new Vector3(-.4, 0, -.3), new Vector3(.4, 0, -.3)],
  };
  const pos = bone => bone.getWorldPosition(new Vector3());
  const standHipY = pos(bones.hips).y;

  // Sit down: sample mid-descent (~0.36s, p ≈ 0.37) and settled seated (~1.2s).
  let midSit = null;
  for (let frame = 0; frame < 32; frame++) {
    pose.restore();
    pose.apply({ delta: .04, speed: 0, riding: true, vehicle, seat, toggleSeat: frame === 0 });
    root.updateMatrixWorld();
    if (frame === 8) {
      midSit = {
        hips: pos(bones.hips),
        chest: pos(bones.neck),
        footL: pos(bones.footL),
        handL: pos(bones.handL),
      };
    }
  }
  const seated = {
    hips: pos(bones.hips),
    chest: pos(bones.neck),
    footL: pos(bones.footL),
  };

  // During descent, upper torso pitches forward ahead of hips (gravity counterbalance) rather than leaning backward in midair.
  assert.ok(midSit.chest.z > midSit.hips.z + 0.10,
    `torso should lean forward while lowering into roof seat (chestZ=${midSit.chest.z.toFixed(3)}, hipZ=${midSit.hips.z.toFixed(3)})`);
  // During descent, feet stay planted on the roof (above y = 0, behind edge) instead of dangling prematurely.
  assert.ok(midSit.footL.y > 0.12 && midSit.footL.z < 0.05,
    `feet stay grounded on the roof while lowering (footY=${midSit.footL.y.toFixed(3)}, footZ=${midSit.footL.z.toFixed(3)})`);
  // Once seated, hips drop low and torso relaxes back behind hips while feet dangle forward/down.
  assert.ok(seated.hips.y < standHipY - 0.5, 'hips settle low onto roof surface');
  assert.ok(seated.chest.z < seated.hips.z - 0.08,
    `torso leans back casually once seated (chestZ=${seated.chest.z.toFixed(3)}, hipZ=${seated.hips.z.toFixed(3)})`);
  assert.ok(seated.footL.z > midSit.footL.z + 0.2, 'legs swing out over edge after hips land');

  // Stand up: sample early rear-hand push-off (~0.16s), mid-rise drive (~0.32s), and finished standing.
  let earlyStand = null;
  let midStand = null;
  for (let frame = 0; frame < 32; frame++) {
    pose.restore();
    pose.apply({ delta: .04, speed: 0, riding: true, vehicle, seat, toggleSeat: frame === 0 });
    root.updateMatrixWorld();
    if (frame === 3) {
      earlyStand = {
        hips: pos(bones.hips),
        handL: pos(bones.handL),
      };
    }
    if (frame === 7) {
      midStand = {
        hips: pos(bones.hips),
        chest: pos(bones.neck),
        footL: pos(bones.footL),
        handL: pos(bones.handL),
      };
    }
  }

  // While rising against gravity, hands push off the roof behind hips, feet tuck onto roof, and torso leans forward over feet.
  assert.ok(earlyStand.handL.z < earlyStand.hips.z - 0.10,
    `hands push off roof behind hips during initial push-off (handZ=${earlyStand.handL.z.toFixed(3)}, hipZ=${earlyStand.hips.z.toFixed(3)})`);
  assert.ok(midStand.chest.z > midStand.hips.z + 0.12,
    `torso must lean forward over feet when standing up (chestZ=${midStand.chest.z.toFixed(3)}, hipZ=${midStand.hips.z.toFixed(3)})`);
  assert.ok(midStand.handL.z < midStand.hips.z,
    `hands stay behind hips while releasing from the roof (handZ=${midStand.handL.z.toFixed(3)}, hipZ=${midStand.hips.z.toFixed(3)})`);
  assert.ok(midStand.footL.z < seated.footL.z - 0.20,
    `dangling feet tuck back onto roof before driving up (standFootZ=${midStand.footL.z.toFixed(3)}, seatedFootZ=${seated.footL.z.toFixed(3)})`);
  assert.equal(pose.seated, false, 'Venus completes standing transition cleanly');
});

test('standing up from a roof squat shifts the torso forward over the feet', () => {
  // Shift the torso forward over feet while driving upward.
  const squatRig = buildVenusBipedRig();
  const squat = createVenusSquatPose(THREE_STUB, squatRig.root, squatRig.character);
  squat.update({ delta: .016, squatting: true, reducedMotion: true });
  squatRig.root.updateMatrixWorld();
  const settledTorsoOffset = squatRig.bones.s3.getWorldPosition(new Vector3()).z - squatRig.bones.hips.getWorldPosition(new Vector3()).z;

  let peakRiseForwardOffset = -Infinity;
  for (let frame = 0; frame < 45; frame++) {
    squat.restore();
    squat.update({ delta: .02, squatting: false, reducedMotion: false });
    squatRig.root.updateMatrixWorld();
    const offset = squatRig.bones.s3.getWorldPosition(new Vector3()).z - squatRig.bones.hips.getWorldPosition(new Vector3()).z;
    peakRiseForwardOffset = Math.max(peakRiseForwardOffset, offset);
  }
  assert.ok(peakRiseForwardOffset > settledTorsoOffset + 0.05,
    `standing up from squat drives torso forward for gravity counterbalance (peak=${peakRiseForwardOffset.toFixed(3)}, settled=${settledTorsoOffset.toFixed(3)})`);
});



test('a known surface brings the hips, palms and heels into real contact with it', () => {
  // Edge at z = 0: solid roof behind it, open air in front.
  const surface = (_x, z) => z <= 0 ? 0 : -Infinity;
  const y = bone => bone.getWorldPosition(new Vector3()).y;
  const { root, character, bones } = buildVenusBipedRig();
  const pose = createVenusJumpPose(THREE_STUB, root, character.motionVisual, { random: () => .5 });
  const seat = { yaw: 0, target: new Vector3(), surface,
    handSupports: [new Vector3(-.4, 0, -.9), new Vector3(.4, 0, -.9)] };
  const sit = extra => { pose.restore(); pose.apply({ delta: .04, speed: 0, riding: true, vehicle: { x: 0, z: 0, a: 0 }, seat, ...extra }); };
  for (let frame = 0; frame < 40; frame++) sit({ toggleSeat: frame === 0 });
  root.updateMatrixWorld();
  const socket = (y(bones.thighL) + y(bones.thighR)) / 2;
  assert.ok(socket > .06 && socket < .12, `hip sockets rest just above the roof (${socket.toFixed(3)})`);
  for (const hand of [bones.handL, bones.handR]) {
    assert.ok(y(hand) > 0 && y(hand) < .08, `an out-of-reach palm target is pulled in until it touches (${y(hand).toFixed(3)})`);
  }
  assert.ok(y(bones.footL) < -.3, 'legs hang over the open edge');
});

test('she gets down onto a ledge and back up one leg at a time, leaning on a hand', () => {
  const surface = (_x, z) => z <= 0 ? 0 : -Infinity;
  const { root, character, bones } = buildVenusBipedRig();
  const pose = createVenusJumpPose(THREE_STUB, root, character.motionVisual, { random: () => .5, sway: () => .5 });
  const seat = { yaw: 0, target: new Vector3(), surface,
    handSupports: [new Vector3(-.4, 0, -.3), new Vector3(.4, 0, -.3)] };
  const at = bone => bone.getWorldPosition(new Vector3());
  const move = toggleSeat => {
    const frames = [];
    for (let i = 0; i < 90; i++) {
      pose.restore();
      pose.apply({ delta: .02, speed: 0, riding: true, vehicle: { x: 0, z: 0, a: 0 }, seat, toggleSeat: toggleSeat && i === 0 });
      root.updateMatrixWorld();
      frames.push({ p: pose.seatedBlend, lead: at(bones.footL), trail: at(bones.footR), kneeL: at(bones.shinL), kneeR: at(bones.shinR),
        hips: at(bones.hips), neck: at(bones.neck), hand: at(bones.handL) });
    }
    return frames;
  };
  const standing = [at(bones.footL), at(bones.footR)];
  const check = frames => {
    const moving = frames.filter(f => f.p > .02 && f.p < .98);
    for (const f of moving) {
      assert.ok(f.lead.y < standing[0].y + .2 && f.trail.y < standing[1].y + .2, `no foot hops up (${f.p.toFixed(2)})`);
      assert.ok(f.kneeR.z > f.hips.z && f.kneeL.z > f.hips.z, `her knees stay in front of her (${f.p.toFixed(2)})`);
    }
    assert.ok(moving.some(f => f.lead.y < -.05 && f.trail.y > 0), 'one foot is over the edge while the other still stands');
    assert.ok(moving.every(f => !(f.trail.y < -.05 && f.lead.y > 0)), 'and always the same one');
    assert.ok(Math.max(...moving.map(f => f.neck.z - f.hips.z)) > .15, 'she leans forward over her feet');
    assert.ok(moving.some(f => f.hand.y < .1 && f.hips.y > .15), 'a hand is down before her hips are');
  };
  check(move(true));
  assert.equal(pose.seatedBlend, 1);
  check(move(true));
  assert.equal(pose.seatedBlend, 0);
});

test('sitting on an edge she holds on to it beside her thighs, rather than laying her hands out behind', () => {
  const { root, character, bones } = buildVenusBipedRig();
  const pose = createVenusJumpPose(THREE_STUB, root, character.motionVisual, { random: () => .9, sway: () => .5 });
  const seat = { yaw: 0, target: new Vector3(), surface: (_x, z) => z <= 0 ? 0 : -Infinity,
    handSupports: [new Vector3(-.4, 0, -.3), new Vector3(.4, 0, -.3)] };
  const at = bone => bone.getWorldPosition(new Vector3()), hands = () => [at(bones.handL), at(bones.handR)];
  const sit = extra => { pose.restore(); pose.apply({ delta: .02, speed: 0, riding: true, vehicle: { x: 0, z: 0, a: 0 }, seat, ...extra }); root.updateMatrixWorld(true); };
  for (let frame = 0; frame < 160; frame++) {
    const before = hands(), settling = pose.seatedBlend > .8;
    sit({ toggleSeat: frame === 0 });
    if (settling) hands().forEach((hand, i) => assert.ok(hand.distanceTo(before[i]) < .04, `a hand jumps (${frame}: ${hand.distanceTo(before[i]).toFixed(3)})`));
  }
  const thigh = at(bones.thighL).distanceTo(at(bones.shinL));
  for (const hand of hands()) {
    assert.ok(hand.z < 0 && hand.z > -.3 * thigh, `her palm is at the edge (${hand.z.toFixed(3)})`);
    assert.ok(hand.y > 0 && hand.y < .15 * thigh);
  }
});

test('on a vehicle roof she sits upright, sways with the braking, and a knock lifts one hand', () => {
  const surface = (_x, z) => z <= 0 ? 0 : -Infinity;
  const { root, character, bones } = buildVenusBipedRig();
  const pose = createVenusJumpPose(THREE_STUB, root, character.motionVisual, { random: () => .9, sway: () => .5 });
  const vehicle = { x: 0, z: 0, a: Math.PI / 2 }; // Driving along the line of her shoulders.
  const seat = { yaw: 0, target: new Vector3(), surface,
    handSupports: [new Vector3(-.4, 0, -.9), new Vector3(.4, 0, -.9)] };
  const at = bone => bone.getWorldPosition(new Vector3());
  const sit = extra => { pose.restore(); pose.apply({ delta: .04, speed: 0, riding: true, vehicle, seat, ...extra }); root.updateMatrixWorld(); };
  const drive = (frames, speed) => { const seen = []; for (let i = 0; i < frames; i++) { vehicle.x += speed(i) * .04; sit(); seen.push([at(bones.neck), at(bones.handL), at(bones.handR)]); } return seen; };
  const spread = (seen, i) => Math.max(...seen.map(s => s[i].x)) - Math.min(...seen.map(s => s[i].x));
  for (let frame = 0; frame < 50; frame++) sit({ toggleSeat: frame === 0 });
  const steady = drive(40, () => 0);
  assert.ok(at(bones.neck).z > at(bones.hips).z - .3, 'she does not recline');
  const braking = drive(40, i => Math.max(0, 4 - i * .25));
  assert.ok(spread(braking, 0) > spread(steady, 0) + .02, `her body answers the brakes (${spread(braking, 0).toFixed(3)})`);
  drive(60, () => 0);
  const down = [at(bones.handL).y, at(bones.handR).y];
  sit({ knock: { time: .1, strike: null } });
  const lifted = Math.max(at(bones.handL).y - down[0], at(bones.handR).y - down[1]);
  assert.ok(lifted > .05, `one hand lifts to knock (${lifted.toFixed(3)})`);
});
