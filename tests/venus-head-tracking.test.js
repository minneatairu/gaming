import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import {
  HEAD_TRACKING_CONFIG,
  resolveHeadNeckBones,
  clipTargetsBoneRotation,
  createVenusHeadTracker,
} from '../public/episode-one/venus-head-tracking.js';

// Exact Three.js right-handed 3D math primitives (YXZ Euler, Quaternion, Group/Bone hierarchy).
class Vector3 {
  constructor(x = 0, y = 0, z = 0) {
    this.x = x;
    this.y = y;
    this.z = z;
  }
  set(x, y, z) {
    this.x = x;
    this.y = y;
    this.z = z;
    return this;
  }
  copy(v) {
    this.x = v.x;
    this.y = v.y;
    this.z = v.z;
    return this;
  }
  clone() {
    return new Vector3(this.x, this.y, this.z);
  }
  add(v) {
    this.x += v.x;
    this.y += v.y;
    this.z += v.z;
    return this;
  }
  normalize() {
    const len = Math.hypot(this.x, this.y, this.z) || 1;
    this.x /= len;
    this.y /= len;
    this.z /= len;
    return this;
  }
  applyQuaternion(q) {
    const x = this.x;
    const y = this.y;
    const z = this.z;
    const qx = q.x;
    const qy = q.y;
    const qz = q.z;
    const qw = q.w;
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

class Euler {
  constructor(x = 0, y = 0, z = 0, order = 'XYZ') {
    this.x = x;
    this.y = y;
    this.z = z;
    this.order = order;
  }
  set(x, y, z, order = this.order) {
    this.x = x;
    this.y = y;
    this.z = z;
    this.order = order;
    return this;
  }
}

class Quaternion {
  constructor(x = 0, y = 0, z = 0, w = 1) {
    this.x = x;
    this.y = y;
    this.z = z;
    this.w = w;
  }
  identity() {
    this.x = 0;
    this.y = 0;
    this.z = 0;
    this.w = 1;
    return this;
  }
  copy(q) {
    this.x = q.x;
    this.y = q.y;
    this.z = q.z;
    this.w = q.w;
    return this;
  }
  clone() {
    return new Quaternion(this.x, this.y, this.z, this.w);
  }
  invert() {
    const lenSq = this.x * this.x + this.y * this.y + this.z * this.z + this.w * this.w || 1;
    this.x = -this.x / lenSq;
    this.y = -this.y / lenSq;
    this.z = -this.z / lenSq;
    this.w = this.w / lenSq;
    return this;
  }
  setFromEuler(euler) {
    const c1 = Math.cos(euler.x / 2);
    const c2 = Math.cos(euler.y / 2);
    const c3 = Math.cos(euler.z / 2);
    const s1 = Math.sin(euler.x / 2);
    const s2 = Math.sin(euler.y / 2);
    const s3 = Math.sin(euler.z / 2);
    if (euler.order === 'YXZ') {
      this.x = s1 * c2 * c3 + c1 * s2 * s3;
      this.y = c1 * s2 * c3 - s1 * c2 * s3;
      this.z = c1 * c2 * s3 - s1 * s2 * c3;
      this.w = c1 * c2 * c3 + s1 * s2 * s3;
    } else {
      this.x = s1 * c2 * c3 + c1 * s2 * s3;
      this.y = c1 * s2 * c3 - s1 * c2 * s3;
      this.z = c1 * c2 * s3 + s1 * s2 * c3;
      this.w = c1 * c2 * c3 - s1 * s2 * s3;
    }
    return this;
  }
  multiplyQuaternions(a, b) {
    const qax = a.x;
    const qay = a.y;
    const qaz = a.z;
    const qaw = a.w;
    const qbx = b.x;
    const qby = b.y;
    const qbz = b.z;
    const qbw = b.w;
    this.x = qax * qbw + qaw * qbx + qay * qbz - qaz * qby;
    this.y = qay * qbw + qaw * qby + qaz * qbx - qax * qbz;
    this.z = qaz * qbw + qaw * qbz + qax * qby - qay * qbx;
    this.w = qaw * qbw - qax * qbx - qay * qby - qaz * qbz;
    return this;
  }
  multiply(q) {
    return this.multiplyQuaternions(this, q);
  }
  premultiply(q) {
    return this.multiplyQuaternions(q, this);
  }
  angleTo(q) {
    const dot = Math.max(-1, Math.min(1, Math.abs(this.x * q.x + this.y * q.y + this.z * q.z + this.w * q.w)));
    return 2 * Math.acos(dot);
  }
}

class Node3D {
  constructor() {
    this.name = '';
    this.parent = null;
    this.children = [];
    this.position = new Vector3();
    this.quaternion = new Quaternion();
    this._worldPos = new Vector3();
    this._worldQuat = new Quaternion();
    this.isBone = false;
  }
  setEuler(x = 0, y = 0, z = 0, order = 'YXZ') {
    this.quaternion.setFromEuler(new Euler(x, y, z, order));
    return this;
  }
  add(child) {
    child.parent = this;
    this.children.push(child);
    return this;
  }
  traverse(fn) {
    fn(this);
    for (const c of this.children) c.traverse(fn);
  }
  updateMatrixWorld(recursive = true) {
    if (this.parent) {
      this._worldQuat.multiplyQuaternions(this.parent._worldQuat, this.quaternion);
      this._worldPos.copy(this.position).applyQuaternion(this.parent._worldQuat).add(this.parent._worldPos);
    } else {
      this._worldQuat.copy(this.quaternion);
      this._worldPos.copy(this.position);
    }
    if (recursive) {
      for (const c of this.children) c.updateMatrixWorld(true);
    }
  }
  getWorldQuaternion(target) {
    return target.copy(this._worldQuat);
  }
  getWorldPosition(target) {
    return target.copy(this._worldPos);
  }
}

class Bone extends Node3D {
  constructor() {
    super();
    this.isBone = true;
  }
}

const THREE = { Vector3, Euler, Quaternion, Group: Node3D, Bone };

function createBipedRig({ venusYaw = 0, rootY = 0 } = {}) {
  const root = new THREE.Group();
  root.position.set(0, rootY, 0);
  root.setEuler(0, venusYaw, 0);

  const spine = new THREE.Bone();
  spine.name = 'spine_03.x';
  spine.position.set(0, 7.5, 0);

  const neck = new THREE.Bone();
  neck.name = 'neck.x';
  neck.position.set(0, 1.5, 0);

  const head = new THREE.Bone();
  head.name = 'head.x';
  head.position.set(0, 0.8, 0);

  root.add(spine);
  spine.add(neck);
  neck.add(head);
  root.updateMatrixWorld(true);

  return { root, spine, neck, head };
}

function createQuadrupedRig({ venusYaw = 0 } = {}) {
  const root = new THREE.Group();
  root.setEuler(0, venusYaw, 0);

  // Auxiliary armature (like quaddd.glb's secondary neck_01/head)
  const auxNeck = new THREE.Bone();
  auxNeck.name = 'neck_01';
  const auxHead = new THREE.Bone();
  auxHead.name = 'head';
  auxNeck.add(auxHead);
  root.add(auxNeck);

  // Primary animated armature with pitched quadruped spine
  const spine = new THREE.Bone();
  spine.name = 'spine_03.x';
  spine.position.set(0, 5.5, 0);
  spine.setEuler(Math.PI * 0.48, 0, 0); // ~86 deg forward pitch like quadruped torso

  const neck = new THREE.Bone();
  neck.name = 'neck.x';
  neck.position.set(0, 1.4, 0);
  neck.setEuler(-0.35, 0, 0);

  const head = new THREE.Bone();
  head.name = 'head.x';
  head.position.set(0, 0.7, 0);

  root.add(spine);
  spine.add(neck);
  neck.add(head);
  root.updateMatrixWorld(true);

  return { root, spine, neck, head, auxNeck, auxHead };
}

function makeGuard({
  id,
  x,
  z,
  y = 0,
  prevX = x,
  prevZ = z,
  state = 'chase',
  visible = true,
  encircling = false,
  bodyHeight = 7.4,
}) {
  return {
    id,
    state,
    encircling,
    bodyHeight,
    model: {
      visible,
      position: new THREE.Vector3(x, y, z),
    },
    previousPosition: new THREE.Vector3(prevX, y, prevZ),
  };
}

function getWorldLookDirection(bone) {
  bone.updateMatrixWorld(true);
  const q = new THREE.Quaternion();
  bone.getWorldQuaternion(q);
  return new THREE.Vector3(0, 0, 1).applyQuaternion(q).normalize();
}

test('resolveHeadNeckBones identifies neck.x -> head.x on both Biped and multi-armature Quadruped rigs', () => {
  const biped = createBipedRig();
  const bipedResolved = resolveHeadNeckBones(biped.root);
  assert.equal(bipedResolved.headBone, biped.head);
  assert.equal(bipedResolved.neckBone, biped.neck);

  const quad = createQuadrupedRig();
  const quadResolved = resolveHeadNeckBones(quad.root);
  assert.equal(quadResolved.headBone, quad.head);
  assert.equal(quadResolved.neckBone, quad.neck, 'must bind parent neck.x rather than unrelated neck_01');
});

test('clipTargetsBoneRotation accurately detects keyframed bone quaternion tracks', () => {
  const clip = {
    tracks: [
      { name: 'spine_03.x.quaternion' },
      { name: 'neck.x.quaternion' },
      { name: 'armature.head.x.quaternion' },
    ],
  };
  assert.equal(clipTargetsBoneRotation(clip, 'neck.x'), true);
  assert.equal(clipTargetsBoneRotation(clip, 'head.x'), true);
  assert.equal(clipTargetsBoneRotation(clip, 'head'), false);
  assert.equal(clipTargetsBoneRotation(null, 'head.x'), false);
});

test('side CUPID triggers a brief glance in the correct 3D world direction, then pauses and returns forward', () => {
  const venusYaw = Math.PI; // Facing -Z; Venus's left is -X, right is +X.
  const rig = createBipedRig({ venusYaw });
  const tracker = createVenusHeadTracker({ THREE, random: () => 0.4 });
  const venusPos = new THREE.Vector3(0, 0, 0);

  // CUPID approaching from Venus's left (-X)
  const leftGuard = makeGuard({ id: 1, x: -16, z: -2, prevX: -17, prevZ: -2 });
  const dt = 1 / 60;
  let peakYaw = 0;
  let sawGlance = false;
  let sawReturnToNeutral = false;
  let worldLookAtPeak = null;

  for (let step = 0; step < 300; step++) {
    // Simulate keyframed animation resetting local pose each frame before procedural overlay
    rig.neck.quaternion.identity();
    rig.head.quaternion.identity();

    const state = tracker.update({
      delta: dt,
      enabled: true,
      root: rig.root,
      headBone: rig.head,
      neckBone: rig.neck,
      headAnimated: true,
      neckAnimated: true,
      venusPos,
      venusYaw,
      venusHeight: 11,
      guards: [leftGuard],
    });

    if (state.mode === 'glancing') {
      sawGlance = true;
      if (state.yaw > peakYaw) {
        peakYaw = state.yaw;
        worldLookAtPeak = getWorldLookDirection(rig.head);
      }
    }
    if (sawGlance && state.mode !== 'glancing' && Math.abs(state.yaw) < 0.03) {
      sawReturnToNeutral = true;
      break;
    }
  }

  assert.equal(sawGlance, true, 'Venus should glance toward an approaching side CUPID');
  assert.equal(sawReturnToNeutral, true, 'Venus should return to forward-facing after holding the brief glance');
  assert.ok(peakYaw > 0.45 && peakYaw <= HEAD_TRACKING_CONFIG.maxSideYaw + 1e-4, `peakYaw=${peakYaw} should respect side anatomical limit`);
  assert.ok(worldLookAtPeak && worldLookAtPeak.x < -0.45, `head should turn toward world -X (Venus left), got x=${worldLookAtPeak?.x}`);
});

test('pitched Quadruped rig turns head toward side CUPID in world space without axis inversion', () => {
  const venusYaw = 0; // Facing +Z; Venus's right is -X
  const rig = createQuadrupedRig({ venusYaw });
  const baseNeckQ = rig.neck.quaternion.clone();
  const baseHeadQ = rig.head.quaternion.clone();
  const tracker = createVenusHeadTracker({ THREE, random: () => 0.5 });

  // CUPID on Venus's right (-X)
  const rightGuard = makeGuard({ id: 2, x: -15, z: 3, prevX: -16, prevZ: 3 });
  let peakYaw = 0;
  let peakLook = getWorldLookDirection(rig.head);

  for (let step = 0; step < 90; step++) {
    rig.neck.quaternion.copy(baseNeckQ);
    rig.head.quaternion.copy(baseHeadQ);
    const state = tracker.update({
      delta: 1 / 60,
      enabled: true,
      root: rig.root,
      headBone: rig.head,
      neckBone: rig.neck,
      headAnimated: true,
      neckAnimated: true,
      venusPos: new THREE.Vector3(0, 0, 0),
      venusYaw,
      venusHeight: 11,
      guards: [rightGuard],
    });
    if (state.yaw < peakYaw) {
      peakYaw = state.yaw;
      peakLook = getWorldLookDirection(rig.head);
    }
  }

  const peakAzimuth = Math.atan2(peakLook.x, peakLook.z);
  assert.ok(peakYaw < -0.45, `expected negative yaw toward right side, got ${peakYaw}`);
  assert.ok(peakLook.x < -0.25, `quadruped head should rotate toward world -X, got x=${peakLook.x}`);
  assert.ok(peakAzimuth < -0.45, `quadruped horizontal look azimuth should match right-side glance, got ${peakAzimuth}`);
});

test('rear pursuing CUPID triggers occasional over-the-shoulder glance within anatomical limits and longer pauses', () => {
  const venusYaw = 0; // Facing +Z; behind is -Z
  const rig = createBipedRig({ venusYaw });
  const tracker = createVenusHeadTracker({ THREE, random: () => 0.5 });
  const rearGuard = makeGuard({ id: 7, x: 4, z: -18, prevX: 4, prevZ: -19.5 });

  let overShoulderCount = 0;
  let wasGlancing = false;
  let maxAbsYaw = 0;

  // Simulate 5.5 seconds of rear pursuit
  for (let step = 0; step < 330; step++) {
    rig.neck.quaternion.identity();
    rig.head.quaternion.identity();
    const state = tracker.update({
      delta: 1 / 60,
      enabled: true,
      root: rig.root,
      headBone: rig.head,
      neckBone: rig.neck,
      headAnimated: true,
      neckAnimated: true,
      venusPos: new THREE.Vector3(0, 0, 0),
      venusYaw,
      venusHeight: 11,
      guards: [rearGuard],
    });
    if (state.mode === 'glancing' && !wasGlancing) {
      assert.equal(state.context, 'behind');
      overShoulderCount++;
    }
    wasGlancing = state.mode === 'glancing';
    maxAbsYaw = Math.max(maxAbsYaw, Math.abs(state.yaw));
  }

  assert.ok(overShoulderCount >= 1 && overShoulderCount <= 2, `rear glances should be occasional over 5.5s, got ${overShoulderCount}`);
  assert.ok(maxAbsYaw > HEAD_TRACKING_CONFIG.maxSideYaw * 0.9, 'over-the-shoulder glance should turn past casual side glance');
  assert.ok(maxAbsYaw <= HEAD_TRACKING_CONFIG.maxOverShoulderYaw + 1e-4, `over-the-shoulder yaw ${maxAbsYaw} exceeded limit`);
});

test('surrounded state shifts gaze between multiple nearby CUPIDs and prioritizes closest threat', () => {
  const venusYaw = 0;
  const rig = createBipedRig({ venusYaw });
  const tracker = createVenusHeadTracker({ THREE, random: () => 0.35 });

  const guards = [
    makeGuard({ id: 10, x: 13, z: 4, prevX: 14, prevZ: 4, encircling: true }),   // closest, left
    makeGuard({ id: 11, x: -16, z: 3, prevX: -17, prevZ: 3, encircling: true }), // close, right
    makeGuard({ id: 12, x: 2, z: -34, prevX: 2, prevZ: -34, encircling: false }), // far behind
  ];

  const seenTargets = [];
  let prevTarget = null;
  for (let step = 0; step < 260; step++) {
    rig.neck.quaternion.identity();
    rig.head.quaternion.identity();
    const state = tracker.update({
      delta: 1 / 60,
      enabled: true,
      root: rig.root,
      headBone: rig.head,
      neckBone: rig.neck,
      headAnimated: true,
      neckAnimated: true,
      venusPos: new THREE.Vector3(0, 0, 0),
      venusYaw,
      venusHeight: 11,
      guards,
      encircled: true,
      harassing: true,
    });
    if (state.targetId !== null && state.targetId !== prevTarget) {
      seenTargets.push(state.targetId);
      prevTarget = state.targetId;
    }
  }

  assert.equal(seenTargets[0], 10, 'closest immediate CUPID should be prioritized first');
  assert.ok(seenTargets.includes(11), 'Venus should periodically shift gaze to another surrounding CUPID');
  assert.ok(!seenTargets.includes(12), 'distant non-threatening CUPID should not override close encircling CUPIDs');
});

test('angular velocity cap prevents rapid head snaps and clearing threats smoothly returns to 0', () => {
  const rig = createBipedRig();
  const tracker = createVenusHeadTracker({ THREE, random: () => 0.5 });
  const guard = makeGuard({ id: 1, x: 14, z: 2, prevX: 15, prevZ: 2 });
  const dt = 1 / 60;

  let prevYaw = 0;
  let maxStepYaw = 0;
  for (let step = 0; step < 80; step++) {
    rig.neck.quaternion.identity();
    rig.head.quaternion.identity();
    const state = tracker.update({
      delta: dt,
      enabled: true,
      root: rig.root,
      headBone: rig.head,
      neckBone: rig.neck,
      headAnimated: true,
      neckAnimated: true,
      venusPos: new THREE.Vector3(0, 0, 0),
      venusYaw: 0,
      venusHeight: 11,
      guards: [guard],
    });
    maxStepYaw = Math.max(maxStepYaw, Math.abs(state.yaw - prevYaw));
    prevYaw = state.yaw;
  }

  assert.ok(
    maxStepYaw <= HEAD_TRACKING_CONFIG.maxYawSpeed * dt + 1e-5,
    `yaw step ${maxStepYaw} exceeded angular speed cap ${HEAD_TRACKING_CONFIG.maxYawSpeed * dt}`,
  );
  assert.ok(Math.abs(prevYaw) > 0.35, 'should be actively glancing before threats clear');

  // Remove all CUPIDs and confirm smooth return to 0
  let finalState = null;
  for (let step = 0; step < 120; step++) {
    rig.neck.quaternion.identity();
    rig.head.quaternion.identity();
    finalState = tracker.update({
      delta: dt,
      enabled: true,
      root: rig.root,
      headBone: rig.head,
      neckBone: rig.neck,
      headAnimated: true,
      neckAnimated: true,
      venusPos: new THREE.Vector3(0, 0, 0),
      venusYaw: 0,
      venusHeight: 11,
      guards: [],
    });
  }
  assert.equal(finalState.yaw, 0);
  assert.equal(finalState.pitch, 0);
  assert.equal(finalState.roll, 0);
});

test('non-animated rig bones do not accumulate drift and reset({ immediate: true }) zeroes state', () => {
  const rig = createBipedRig();
  const tracker = createVenusHeadTracker({ THREE, random: () => 0.5 });
  const guard = makeGuard({ id: 5, x: 14, z: 2, prevX: 15, prevZ: 2 });

  // Do NOT reset rig.neck/head quaternions between frames (simulating un-keyframed rig)
  for (let step = 0; step < 60; step++) {
    tracker.update({
      delta: 1 / 60,
      enabled: true,
      root: rig.root,
      headBone: rig.head,
      neckBone: rig.neck,
      headAnimated: false,
      neckAnimated: false,
      venusPos: new THREE.Vector3(0, 0, 0),
      venusYaw: 0,
      venusHeight: 11,
      guards: [guard],
    });
  }

  // Disable tracking (e.g., entering cinematic) and let it return cleanly to exact identity
  for (let step = 0; step < 120; step++) {
    tracker.update({
      delta: 1 / 60,
      enabled: false,
      root: rig.root,
      headBone: rig.head,
      neckBone: rig.neck,
      headAnimated: false,
      neckAnimated: false,
      venusPos: new THREE.Vector3(0, 0, 0),
      venusYaw: 0,
      venusHeight: 11,
      guards: [guard],
    });
  }

  assert.ok(rig.head.quaternion.angleTo(new THREE.Quaternion()) < 1e-3, 'un-keyframed head bone should return cleanly without drift');
  assert.ok(rig.neck.quaternion.angleTo(new THREE.Quaternion()) < 1e-3, 'un-keyframed neck bone should return cleanly without drift');

  tracker.reset({ immediate: true });
  assert.equal(tracker.state.yaw, 0);
  assert.equal(tracker.state.mode, 'idle');
});

test('idia-player.js and episode-one.js wire head tracking safely around gameplay and cinematics', () => {
  const idiaSource = readFileSync(new URL('../public/episode-one/idia-player.js', import.meta.url), 'utf8');
  const episodeSource = readFileSync(new URL('../public/episode-one.js', import.meta.url), 'utf8');

  assert.match(idiaSource, /venus-head-tracking\.js/, 'idia-player.js should import venus-head-tracking.js');
  assert.match(idiaSource, /resolveHeadNeckBones/, 'idia-player.js should resolve Venus head and neck bones');
  assert.match(idiaSource, /headTracker\.update\(/, 'idia-player.js should apply procedural head tracking after mixer update');
  assert.match(idiaSource, /poseForCinematic\([^)]*\)\s*\{[\s\S]*?headTracker\.reset\(\{\s*immediate:\s*true\s*\}\)/, 'cinematic posing must reset head tracking');
  assert.match(episodeSource, /getThreatContext/, 'episode-one.js should pass live CUPID threat context to createIdiaPlayer');
  assert.match(episodeSource, /encirclement\.isTrapped\(\)/, 'episode-one.js should reuse existing encirclement proximity state');
});

test('applyPose turns Venus head subtly toward a left-side camera without drift and returns cleanly to neutral', () => {
  const rig = createBipedRig({ venusYaw: 0 });
  const tracker = createVenusHeadTracker({ THREE, random: () => 0.5 });

  // Apply a subtle positive yaw (~0.6 rad) matching the alias-creation side glance toward Venus's left (+X).
  const applied = tracker.applyPose({
    root: rig.root,
    headBone: rig.head,
    neckBone: rig.neck,
    headAnimated: false,
    neckAnimated: false,
    yaw: 0.6,
    pitch: -0.02,
    roll: -0.03,
  });
  assert.ok(Math.abs(applied.yaw - 0.6) < 1e-4);

  rig.root.updateMatrixWorld(true);
  const headWorldQuat = rig.head.getWorldQuaternion(new THREE.Quaternion());
  const headFwd = new THREE.Vector3(0, 0, 1).applyQuaternion(headWorldQuat);
  assert.ok(headFwd.x > 0.45 && headFwd.z > 0.7, `head should turn gently toward +X viewer without going fully frontal (fwd=${headFwd.x.toFixed(2)},${headFwd.z.toFixed(2)})`);

  // Repeated frames at the same pose must not accumulate drift.
  for (let i = 0; i < 10; i++) {
    tracker.applyPose({
      root: rig.root,
      headBone: rig.head,
      neckBone: rig.neck,
      headAnimated: false,
      neckAnimated: false,
      yaw: 0.6,
      pitch: -0.02,
      roll: -0.03,
    });
  }
  rig.root.updateMatrixWorld(true);
  const headFwdRepeated = new THREE.Vector3(0, 0, 1).applyQuaternion(rig.head.getWorldQuaternion(new THREE.Quaternion()));
  assert.ok(Math.abs(headFwdRepeated.x - headFwd.x) < 1e-3, 'applyPose must not accumulate rotational drift');

  // Returning to zero restores exact side-profile neutral orientation.
  tracker.applyPose({
    root: rig.root,
    headBone: rig.head,
    neckBone: rig.neck,
    headAnimated: false,
    neckAnimated: false,
    yaw: 0,
    pitch: 0,
    roll: 0,
  });
  assert.ok(rig.head.quaternion.angleTo(new THREE.Quaternion()) < 1e-4);
  assert.ok(rig.neck.quaternion.angleTo(new THREE.Quaternion()) < 1e-4);
});

test('applyPose supports anatomical chest -> neck -> head follow-through without drift and returns cleanly to neutral', () => {
  const rig = createBipedRig({ venusYaw: 0 });
  const resolved = resolveHeadNeckBones(rig.root);
  assert.equal(resolved.headBone, rig.head);
  assert.equal(resolved.neckBone, rig.neck);
  assert.equal(resolved.chestBone, rig.spine);

  const tracker = createVenusHeadTracker({ THREE, random: () => 0.5 });
  for (let i = 0; i < 8; i++) {
    tracker.applyPose({
      root: rig.root,
      headBone: rig.head,
      neckBone: rig.neck,
      chestBone: rig.spine,
      headAnimated: false,
      neckAnimated: false,
      chestAnimated: false,
      yaw: 0.58,
      pitch: 0.04,
      roll: -0.05,
      headYaw: 0.32,
      headPitch: 0.025,
      headRoll: -0.042,
      neckYaw: 0.19,
      neckPitch: 0.011,
      neckRoll: -0.008,
      chestYaw: 0.07,
      chestPitch: 0.004,
      chestRoll: 0,
    });
  }
  assert.ok(rig.spine.quaternion.angleTo(new THREE.Quaternion()) > 0.05, 'chest should subtly follow the turn');
  assert.ok(rig.neck.quaternion.angleTo(new THREE.Quaternion()) > 0.15, 'neck should share the turn');
  assert.ok(rig.head.quaternion.angleTo(new THREE.Quaternion()) > 0.25, 'head should carry the lead share');

  tracker.applyPose({
    root: rig.root,
    headBone: rig.head,
    neckBone: rig.neck,
    chestBone: rig.spine,
    headAnimated: false,
    neckAnimated: false,
    chestAnimated: false,
    yaw: 0,
    pitch: 0,
    roll: 0,
    headYaw: 0,
    headPitch: 0,
    headRoll: 0,
    neckYaw: 0,
    neckPitch: 0,
    neckRoll: 0,
    chestYaw: 0,
    chestPitch: 0,
    chestRoll: 0,
  });
  assert.ok(rig.spine.quaternion.angleTo(new THREE.Quaternion()) < 1e-4);
  assert.ok(rig.neck.quaternion.angleTo(new THREE.Quaternion()) < 1e-4);
  assert.ok(rig.head.quaternion.angleTo(new THREE.Quaternion()) < 1e-4);
});


test('environmental glances return to neutral and give way to an approaching CUPID', () => {
  const rig = createBipedRig();
  const tracker = createVenusHeadTracker({ THREE, random: () => .4 });
  const advance = (frames, guards = []) => {
    let state;
    for (let i = 0; i < frames; i++) {
      tracker.restorePose();
      state = tracker.update({
        delta: 1 / 60, root: rig.root, headBone: rig.head, neckBone: rig.neck,
        venusPos: rig.root.position, guards,
        getAmbientTargets: () => [{ kind: 'bronze', id: 'lot', x: 4, y: 2, z: 7 }],
      });
    }
    return state;
  };
  assert.ok(advance(24).yaw > .1);
  assert.ok(Math.abs(advance(220).yaw) < .02, 'the same Bronze does not keep retriggering');
  tracker.reset();
  advance(85);
  const cupid = makeGuard({ id: 42, x: -9, z: 7, prevX: -10, prevZ: 8 });
  assert.ok(advance(24, [cupid]).yaw < 0, 'the CUPID takes over the glance');
});

test('Venus glances at a mirror in passing and checks both cheeks when she stops at it', () => {
  const mirror = { id: 'U-00001:-1', x: 5, y: 15, z: 8 };
  const run = (frames, extra) => {
    const rig = createBipedRig();
    const tracker = createVenusHeadTracker({ THREE, random: () => .4 });
    const yaws = [];
    for (let i = 0; i < frames; i++) {
      tracker.restorePose();
      yaws.push(tracker.update({
        delta: 1 / 60, root: rig.root, headBone: rig.head, neckBone: rig.neck,
        venusPos: rig.root.position, guards: [], mirror, ...extra,
      }).yaw);
    }
    return yaws;
  };
  const passing = run(300, { standing: false });
  assert.ok(passing[50] > .2, 'a glance toward it');
  assert.ok(Math.abs(passing.at(-1)) < .02, 'only one per mirror');
  const standing = run(60 * 6, { standing: true });
  const spread = standing.slice(100);
  assert.ok(Math.max(...spread) - Math.min(...spread) > .35, 'she turns one cheek, then the other');
  assert.ok(Math.max(...run(200, { standing: true, encircled: true }).map(Math.abs)) < .02, 'not while surrounded');
});

test('Venus turns to the transformer when it blows, but not while running or surrounded', () => {
  const run = extra => {
    const rig = createBipedRig();
    const tracker = createVenusHeadTracker({ THREE, random: () => .4 });
    const yaws = [];
    for (let i = 0; i < 260; i++) {
      tracker.restorePose();
      yaws.push(tracker.update({
        delta: 1 / 60, root: rig.root, headBone: rig.head, neckBone: rig.neck, venusPos: rig.root.position, guards: [],
        notice: i < 110 ? { kind: 'blast', x: 60, y: 90, z: 40 } : null, standing: true, ...extra,
      }).yaw);
    }
    return yaws;
  };
  const still = run({});
  assert.ok(still[30] > .6, 'a quick turn');
  assert.ok(Math.abs(still.at(-1)) < .02, 'then back to what she was doing');
  assert.ok(run({ standing: false })[60] < still[60] * .7, 'only a glance while walking');
  assert.ok(Math.max(...run({ standing: false, running: true }).map(Math.abs)) < .001);
  assert.ok(Math.max(...run({ encircled: true }).map(Math.abs)) < .001);
});
