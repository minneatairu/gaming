import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { swingAt } from '../public/episode-one/venus-swing.js';
import { createArmDrift, DRIFT, wander } from '../public/episode-one/venus-arm-drift.js';

globalThis.self ??= globalThis;
const DEGREE = Math.PI / 180, STEPS = 48;
const walked = (async () => {
  const file = fs.readFileSync(new URL('../public/episode-one/venus.glb', import.meta.url));
  const { scene, animations } = await new GLTFLoader().parseAsync(file.buffer.slice(file.byteOffset, file.byteOffset + file.length), '');
  const clip = animations.find(({ name }) => name === 'walk'), mixer = new THREE.AnimationMixer(scene);
  mixer.clipAction(clip).play();
  const at = name => scene.getObjectByName(name).getWorldPosition(new THREE.Vector3());
  return { clip, frames: Array.from({ length: STEPS }, (_, i) => {
    mixer.setTime(clip.duration * i / STEPS);
    scene.updateMatrixWorld(true);
    return Object.fromEntries(['l', 'r'].map(side => {
      const shoulder = at('arm_stretch' + side), elbow = at('forearm_stretch' + side), hand = at('hand' + side), upper = elbow.clone().sub(shoulder);
      return [side, { swing: Math.atan2(upper.z, -upper.y) / DEGREE, bend: upper.angleTo(hand.sub(elbow)) / DEGREE, foot: at('foot' + side).z }];
    }));
  }) };
})();
const span = list => Math.max(...list) - Math.min(...list);

test('her arms swing from the shoulder, against her legs', async () => {
  const { frames } = await walked;
  for (const [side, other] of [['l', 'r'], ['r', 'l']]) {
    const swing = frames.map(frame => frame[side].swing), bend = frames.map(frame => frame[side].bend), foot = frames.map(frame => frame[other].foot);
    assert.ok(span(swing) > 28 && span(swing) < 42, `${side} swings ${span(swing)}`);
    assert.ok(span(bend) > 15 && Math.min(...bend) > 12, 'her elbow folds, and is never locked straight');
    assert.ok(swing.reduce((a, b) => a + b) / STEPS < -2, 'she carries her arms more behind her than in front');
    const apart = Math.abs(swing.indexOf(Math.max(...swing)) - foot.indexOf(Math.max(...foot)));
    assert.ok(Math.min(apart, STEPS - apart) <= STEPS * .1, 'forward with the opposite foot');
  }
});

test('the swing is smooth and its loop closes', async () => {
  const { clip, frames } = await walked;
  for (const side of ['l', 'r']) {
    for (let i = 0; i < STEPS; i++) assert.ok(Math.abs(frames[i][side].swing - frames[(i + 1) % STEPS][side].swing) < 4.5);
    const { values } = clip.tracks.find(({ name }) => name === `arm_stretch${side}.quaternion`), ends = [0, values.length - 4].map(n => new THREE.Quaternion().fromArray(values, n));
    assert.ok(ends[0].angleTo(ends[1]) < 1e-3);
  }
});

test('her arms are loose: the two differ, they hang still behind her, and her hand comes last', () => {
  for (const which of [0, 1]) {
    const list = Array.from({ length: 200 }, (_, i) => swingAt(i / 200 - .5, which)), peak = part => { const all = list.map(part); return all.indexOf(Math.max(...all)); };
    assert.ok(peak(pose => pose.forward) < peak(pose => pose.wrist) && peak(pose => pose.wrist) < peak(pose => pose.curl(1, 0)));
    // A plain wave is at its middle half of the time; an elbow rests straight for longer than it is folded.
    const bend = list.map(pose => pose.bend), middle = (Math.max(...bend) + Math.min(...bend)) / 2;
    assert.ok(bend.filter(v => v < middle).length > 110);
    assert.ok(span(list.map(pose => pose.inward)) > 25, 'her forearm comes across her in front and trails out behind');
  }
  assert.ok(Math.abs(swingAt(0, 0).forward - swingAt(0, 1).forward) > 2);
});

test('no two strides are quite the same, and standing still undoes it', async () => {
  const file = fs.readFileSync(new URL('../public/episode-one/venus.glb', import.meta.url));
  const { scene } = await new GLTFLoader().parseAsync(file.buffer.slice(file.byteOffset, file.byteOffset + file.length), '');
  scene.updateMatrixWorld(true);
  const bones = ['arm_stretchl', 'forearm_stretchl', 'handl', 'arm_stretchr'].map(name => scene.getObjectByName(name)), before = bones.map(bone => bone.quaternion.clone());
  const drift = createArmDrift(THREE, scene), off = () => bones.map((bone, i) => bone.quaternion.angleTo(before[i]) / DEGREE), seen = [];
  for (let i = 0; i < 1200; i++) {
    const was = bones[0].quaternion.clone();
    drift.update(1 / 60, true);
    assert.ok(was.angleTo(bones[0].quaternion) / DEGREE < .3, 'it never jerks');
    if (i > 60 && i % 73 === 0) seen.push(off()[0]);
  }
  assert.ok(span(seen) > .8 && Math.max(...off()) < DRIFT.bend * 2, 'it wanders, and does not build up while a clip holds still');
  for (let i = 0; i < 240; i++) drift.update(1 / 60, false);
  assert.ok(Math.max(...off()) < 1e-3);
  for (let t = 0; t < 500; t++) assert.ok(Math.abs(wander(t * .7, 3)) <= 1);
});
