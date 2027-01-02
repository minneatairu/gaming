import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { createExpression, quietMouth } from '../public/episode-one/venus-face.js';

const clip = () => new THREE.AnimationClip('IDLE BUBBLE GUM', 3, [
  new THREE.VectorKeyframeTrack('Bone004.position', [0, 1], [0, 0, 0, 1, 1, 1]),
  new THREE.QuaternionKeyframeTrack('Bone012.quaternion', [0, 1], [0, 0, 0, 1, 0, 0, 0, 1]),
  new THREE.QuaternionKeyframeTrack('headx.quaternion', [0, 1], [0, 0, 0, 1, 0, 0, 0, 1]),
  new THREE.VectorKeyframeTrack('Bone013.position', [0, 1], [0, 0, 0, 1, 1, 1]),
  new THREE.VectorKeyframeTrack('Bone013.scale', [0, 1, 2, 3, 4, 5, 6], [0, .1, .18, 0, .1, .8, 0].flatMap(v => [v, v, v])),
]);

test('her clips stop pulling her lips about, and only a real bubble shows', () => {
  const original = clip(), [quiet] = quietMouth([original]);
  assert.deepEqual(quiet.tracks.map(track => track.name), ['headx.quaternion', 'Bone013.position', 'Bone013.scale']);
  const sizes = track => Array.from({ length: 7 }, (_, i) => +track.values[i * 3].toFixed(2));
  assert.deepEqual(sizes(quiet.tracks[2]), [0, 0, 0, 0, .1, .8, 0]);
  assert.equal(original.tracks.length, 5);
  assert.deepEqual(sizes(original.tracks[4]), [0, .1, .18, 0, .1, .8, 0], 'her sisters keep theirs');
});

const run = (face, seconds, bubble, still) => { const seen = []; for (let t = 0; t < seconds; t += 1 / 60) { face.update(1 / 60, bubble(t), still); seen.push({ open: face.open, purse: face.purse, smile: face.smile }); } return seen; };

test('she chews, purses her lips round a bubble and smiles when it pops', () => {
  const face = createExpression(() => .5);
  const chewing = run(face, 8, () => 0);
  assert.ok(Math.max(...chewing.map(s => s.open)) > .1 && Math.min(...chewing.slice(60).map(s => s.open)) < .02, 'she chews and rests');
  run(face, .8, t => t);
  assert.ok(face.purse > .9 && face.smile < .05);
  const after = run(face, 1, () => 0);
  assert.ok(Math.max(...after.map(s => s.open)) > .3, 'it pops');
  assert.ok(face.smile > .8 && face.purse < .05);
  run(face, 4, () => 0);
  assert.ok(face.smile < .05);
});

test('with reduced motion her mouth rests, but still blows', () => {
  const face = createExpression(() => .5);
  assert.ok(run(face, 8, () => 0, true).every(s => !s.open && !s.purse && !s.smile));
  run(face, .8, t => t, true);
  assert.ok(face.purse > .9);
  assert.ok(run(face, 2, () => 0, true).every(s => s.smile < .01));
});

test('only Venus gets the face, and after her skin is finished', () => {
  const tool = readFileSync(new URL('../tools/bake-venus.mjs', import.meta.url), 'utf8');
  assert.match(tool, /face\.giveFace\(THREE, body\);\s+animations = face\.quietMouth\(/);
  assert.ok(tool.indexOf('face.giveFace(') > tool.indexOf('mend.mendSkin(') && tool.indexOf('face.giveFace(') > tool.indexOf('feet.plantFeet('));
  const player = readFileSync(new URL('../public/episode-one/idia-player.js', import.meta.url), 'utf8');
  assert.ok(player.indexOf('venus?.dress(') > player.indexOf('applyBodysuitHead(THREE, node'));
});
