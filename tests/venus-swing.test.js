import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { SWING, swingAt } from '../public/episode-one/venus-swing.js';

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
    assert.ok(span(bend) < span(swing), 'more from the shoulder than the elbow');
    assert.ok(Math.min(...bend) > 5, 'never locked straight');
    const apart = Math.abs(swing.indexOf(Math.max(...swing)) - foot.indexOf(Math.max(...foot)));
    assert.ok(Math.min(apart, STEPS - apart) <= STEPS * .1, 'forward with the opposite foot');
  }
});

test('the swing is smooth and its loop closes', async () => {
  const { clip, frames } = await walked;
  for (const side of ['l', 'r']) {
    for (let i = 0; i < STEPS; i++) assert.ok(Math.abs(frames[i][side].swing - frames[(i + 1) % STEPS][side].swing) < 4);
    const { values } = clip.tracks.find(({ name }) => name === `arm_stretch${side}.quaternion`), ends = [0, values.length - 4].map(n => new THREE.Quaternion().fromArray(values, n));
    assert.ok(ends[0].angleTo(ends[1]) < 1e-3);
  }
});

test('each part follows the one before, and her hand droops at both ends', () => {
  for (const arm of SWING) {
    const peak = part => { const list = Array.from({ length: 200 }, (_, i) => part(swingAt(i / 200 - .25, arm))); return list.indexOf(Math.max(...list)); };
    assert.ok(peak(pose => pose.forward) < peak(pose => pose.bend) && peak(pose => pose.bend) < peak(pose => pose.curl(1, 0)));
    assert.ok(swingAt(0, arm).wrist < 0 && swingAt(.5, arm).wrist > 0);
  }
});
