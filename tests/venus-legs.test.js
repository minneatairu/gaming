import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as THREE from 'three';
import { STANCE, STRAIGHT, easeSnaps, evenTrack, straightenLegs } from '../public/episode-one/venus-legs.js';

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
  const sized = crouched(), holder = new THREE.Group();
  holder.add(sized.model);
  holder.scale.setScalar(5.3); // Resized, as the game does, and not yet brought up to date.
  straightenLegs(THREE, sized.model, [sized.clip])[0].tracks.forEach((track, i) => track.values.forEach((value, k) => assert.ok(Math.abs(value - clip.tracks[i].values[k]) < 1e-4, `${track.name} ${k}`)));
  assert.equal(JSON.stringify(legs.clip), kept, 'her sisters share the original clip');
  for (const time of [0, 1, 2]) {
    const now = stand(legs, clip, time), apart = key => now.l[key].x - now.r[key].x;
    assert.ok(Math.abs(apart('foot') / apart('hip') - STANCE) < .04, 'feet a little closer than her hips');
    assert.ok(Math.abs(now.l.foot.x + now.r.foot.x - now.l.hip.x - now.r.hip.x) < .02, 'and even');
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
  const tool = fs.readFileSync(new URL('../tools/bake-venus.mjs', import.meta.url), 'utf8');
  assert.match(tool, /animations = legs\.straightenLegs\(THREE, model, animations\)/);
  assert.doesNotMatch(fs.readFileSync(new URL('../public/episode-one/society-characters.js', import.meta.url), 'utf8'), /venus-legs/);
});

test('a jolt in her walk is taken out, and the loop closes', () => {
  const COUNT = 31, turn = new THREE.Quaternion(), X = new THREE.Vector3(1, 0, 0);
  const angle = i => Math.sin(i / 30 * Math.PI * 2) * .4 + (i === 12 ? .5 : 0) + (i === 30 ? .3 : 0); // One bad key, and an end that misses its start.
  const values = Array.from({ length: COUNT }, (_, i) => turn.setFromAxisAngle(X, angle(i)).toArray().map(n => (i % 2 ? -n : n))).flat();
  const track = new THREE.QuaternionKeyframeTrack('leg_stretchl.quaternion', Array.from({ length: COUNT }, (_, i) => i / 25), values), kept = [...track.values];
  const even = evenTrack(track, 4), at = (from, i) => new THREE.Quaternion().fromArray(from.values, i * 4);
  const worst = from => Math.max(...Array.from({ length: 29 }, (_, i) => Math.abs(at(from, i).angleTo(at(from, i + 1)) - at(from, i + 1).angleTo(at(from, i + 2)))));
  assert.deepEqual([...track.values], kept, 'her sisters share the original');
  assert.ok(worst(even) < worst(track) * .35, `${worst(even)} from ${worst(track)}`);
  assert.ok(at(even, 0).angleTo(at(even, 30)) < 1e-3);
  for (let i = 1; i < COUNT; i++) assert.ok(at(even, i).dot(at(even, i - 1)) > 0, 'never the long way round');
});

test('her own walk is kept, but for the few keys where a knee gives way at once', () => {
  const COUNT = 30, X = new THREE.Vector3(1, 0, 0), bends = Array.from({ length: COUNT + 1 }, (_, i) => (i % COUNT >= 12 && i % COUNT < 20 ? 55 : 2));
  const track = new THREE.QuaternionKeyframeTrack('leg_stretchl.quaternion', bends.map((_, i) => i / 24), bends.flatMap(bend => new THREE.Quaternion().setFromAxisAngle(X, bend * Math.PI / 180).toArray()));
  const clip = new THREE.AnimationClip('walk', COUNT / 24, [track]), kept = [...track.values];
  const [eased] = easeSnaps(clip, [{ bends, names: ['leg_stretchl'] }]).tracks, at = (from, i) => new THREE.Quaternion().fromArray(from.values, i * 4);
  const jump = from => at(from, 11).angleTo(at(from, 12));
  assert.deepEqual([...track.values], kept);
  assert.ok(jump(eased) < jump(track) * .5);
  for (let i = 0; i <= COUNT; i++) if (Math.abs(i - 11.5) > 4) assert.deepEqual([...eased.values.slice(i * 4, i * 4 + 4)], kept.slice(i * 4, i * 4 + 4), `key ${i} is untouched`);
});
