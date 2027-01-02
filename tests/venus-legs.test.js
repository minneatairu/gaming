import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as THREE from 'three';
import { STRAIGHT, straightenLegs } from '../public/episode-one/venus-legs.js';

// A bare pair of legs, standing with one hip dropped, both knees bent and the left foot out wide.
function crouched() {
  const model = new THREE.Group(), bones = {}, add = (name, parent, x, y, z = 0) => {
    const bone = bones[name] = new THREE.Bone();
    bone.name = name;
    bone.position.set(x, y, z);
    parent.add(bone);
    return bone;
  };
  const hips = add('rootx', model, 0, 1.16);
  add('spine_01x', hips, 0, .1);
  for (const [side, out] of [['l', 1], ['r', -1]]) add('foot' + side, add('leg_stretch' + side, add('thigh_stretch' + side, hips, out * .12, 0), 0, -.43), 0, -.55);
  const turn = (x, z) => new THREE.Quaternion().setFromEuler(new THREE.Euler(x, 0, z));
  const poses = { rootx: turn(0, -.1), thigh_stretchl: turn(-.35, .2), leg_stretchl: turn(.7, .15), thigh_stretchr: turn(-.25, 0), leg_stretchr: turn(.55, 0), footl: turn(-.3, 0), footr: turn(-.3, 0) };
  const tracks = Object.entries(poses).map(([name, q]) => new THREE.QuaternionKeyframeTrack(name + '.quaternion', [0, 2], [...q.toArray(), ...q.toArray()]));
  tracks.push(new THREE.VectorKeyframeTrack('rootx.position', [0, 2], [0, 1.16, 0, 0, 1.16, 0]));
  return { model, bones, clip: new THREE.AnimationClip('idle', 2, tracks) };
}
function stand({ model, bones }, clip, time) {
  for (const track of clip.tracks) { const [name, part] = track.name.split('.'); bones[name][part].fromArray(track.createInterpolant().evaluate(time)); }
  model.updateMatrixWorld(true);
  const at = name => bones[name].getWorldPosition(new THREE.Vector3());
  return Object.fromEntries(['l', 'r'].map(side => {
    const hip = at('thigh_stretch' + side), knee = at('leg_stretch' + side), foot = at('foot' + side);
    return [side, { hip, knee, foot, turn: bones['foot' + side].getWorldQuaternion(new THREE.Quaternion()), bend: knee.clone().sub(hip).angleTo(foot.clone().sub(knee)) * 180 / Math.PI }];
  }));
}

test('Venus stands on nearly straight legs, knees over her feet and feet where they were', () => {
  const legs = crouched(), before = stand(legs, legs.clip, 0), kept = JSON.stringify(legs.clip);
  const [clip] = straightenLegs(THREE, legs.model, [legs.clip]);
  assert.equal(JSON.stringify(legs.clip), kept, 'her sisters share the original clip');
  for (const time of [0, 1, 2]) {
    const now = stand(legs, clip, time);
    for (const [side, out] of [['l', 1], ['r', -1]]) {
      const { hip, knee, foot, turn, bend } = now[side];
      assert.ok(bend >= STRAIGHT - .5 && bend < before[side].bend * .8, `${side} bends ${bend}`);
      assert.ok(Math.abs(foot.y - before[side].foot.y) < 1e-4 && Math.abs(foot.z - before[side].foot.z) < 1e-4, 'on the floor as before');
      assert.ok(turn.angleTo(before[side].turn) < 1e-3, 'and turned as before');
      const line = hip.x + (foot.x - hip.x) * (hip.y - knee.y) / (hip.y - foot.y);
      assert.ok((knee.x - line) * out > -.001, 'no knee falls inward');
    }
  }
});

test('only Venus has her clips straightened', () => {
  const player = fs.readFileSync(new URL('../public/episode-one/idia-player.js', import.meta.url), 'utf8');
  assert.match(player, /if \(hands\) \{[^}]*straightenLegs\(THREE, model, animations\)/);
  assert.doesNotMatch(fs.readFileSync(new URL('../public/episode-one/sb2-characters.js', import.meta.url), 'utf8'), /venus-legs/);
});
