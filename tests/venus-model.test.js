import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { OUTPUT, fingerprint } from '../tools/bake-venus.mjs';
import { PARTS, VENUS_URL, wakeVenus } from '../public/episode-one/venus-model.js';
import { POSES, poseFingers } from '../public/episode-one/venus-hands.js';

globalThis.self ??= globalThis;
const file = fs.readFileSync(OUTPUT), load = () => new GLTFLoader().parseAsync(file.buffer.slice(file.byteOffset, file.byteOffset + file.length), '');

test('the saved Venus is made from the sculpting as it stands', async () => {
  const { scene } = await load();
  let record;
  scene.traverse(node => { record ??= node.userData.venus; });
  assert.equal(record.made, fingerprint(), 'run: node tools/bake-venus.mjs');
  assert.ok(OUTPUT.replaceAll('\\', '/').endsWith('public' + VENUS_URL.split('?')[0]));
  assert.ok(file.length < 13e6, `${file.length} bytes`);
});

test('she wakes with her size, hands, face, polish and shoes', async () => {
  const { scene, animations } = await load(), venus = wakeVenus(THREE, scene);
  assert.ok(Math.abs(venus.bounds.max.y - venus.bounds.min.y - .6367) < .001, 'the height the street is scaled to');
  for (const name of PARTS) assert.equal(scene.getObjectByName(name), undefined, `${name} waits for the rest of her`);
  const { nails, face } = venus.dress(null);
  assert.equal(scene.getObjectByName('toe-polish').material, nails.material, 'toes and fingers share their polish');
  assert.deepEqual(Object.keys(venus.body.morphTargetDictionary), ['open', 'purse', 'smile']);
  face.face.smile = 1;
  face.pose();
  assert.equal(face.mouth.morphTargetInfluences[2], 1);
  assert.equal(venus.body.morphTargetInfluences[2], 1);
  const marks = venus.body.geometry.getAttribute('handMark');
  assert.ok(marks.array.some(n => n > 0) && marks.count === venus.body.geometry.attributes.position.count);

  const fingers = venus.body.skeleton.bones.filter(bone => bone.userData.finger), hand = scene.getObjectByName('handl');
  assert.equal(fingers.length, 30);
  assert.deepEqual(Object.keys(fingers[0].userData.finger.poses), Object.keys(POSES));
  poseFingers(hand, 'fist', 1);
  const first = fingers.find(bone => /l$/.test(bone.name));
  assert.ok(first.quaternion.angleTo(first.userData.finger.poses.fist) < 1e-3);
  assert.deepEqual(animations.map(clip => clip.name), ['IDLE BUBBLE GUM', 'walk']);

  const makers = venus.shoeMakers(null), thong = makers.thong();
  assert.equal(thong.parent, scene.getObjectByName('shoes').parent);
  assert.deepEqual(Object.keys(makers), ['thong', 'slingback', 'mule']);
});

test('any other model is left alone', () => assert.equal(wakeVenus(THREE, new THREE.Group()), null));
