import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as THREE from 'three';
import { BODY_HEIGHT, FOREARM, UPPER_ARM } from '../public/episode-one/venus-arms.js';
import { createHandShape, poseHand, THUMB, sculptHand } from '../public/episode-one/venus-hands.js';

test('Venus alone gets longer arms and a manicure, after she has been measured', () => {
  const player = fs.readFileSync('public/episode-one/idia-player.js', 'utf8');
  const sisters = fs.readFileSync('public/episode-one/sb2-characters.js', 'utf8');
  assert.ok(Math.abs(UPPER_ARM / FOREARM - 1.27) < .02, 'her upper arm is longer than her forearm, as on a real person');
  assert.ok(Math.abs((UPPER_ARM + FOREARM) / BODY_HEIGHT - .332) < .005);
  const measured = player.indexOf('const bounds = new THREE.Box3().setFromObject(model, true)');
  const lengthened = player.indexOf("if (variant === 'B') animations = lengthenArms(THREE, model, animations)");
  assert.ok(measured > 0 && lengthened > measured, 'her height and footprint come from the original model');
  assert.ok(player.indexOf('mixer.clipAction(walkClip)') > lengthened, 'her clips are adjusted before they play');
  assert.ok(player.indexOf('giveHands(THREE, model)') > lengthened, 'her hands go on the longer arms');
  assert.match(player, /const nails = hands \? createNails\(THREE, hands, silverEnvMap\) : null/);
  assert.doesNotMatch(sisters, /venus-arms|venus-hands/);
});

test('each hand has four separate fingers and a thumb', () => {
  const shape = createHandShape(poseHand(THREE)), cut = x => Array.from({ length: 60 }, (_, i) => shape(x, .138, -.06 + i * .0015)).some(far => far < 0);
  let fingers = 0, inside = false;
  for (let x = -.09; x < .09; x += .0005) {
    const now = cut(x);
    if (now && !inside) fingers++;
    inside = now;
  }
  assert.equal(fingers, 4, 'daylight between every finger');
  assert.ok(shape(...THUMB.at) < 0, 'the thumb grows out of the palm');
  assert.ok(shape(0, .04, 0) < 0 && shape(0, 0, 0) < 0, 'the palm runs unbroken to the wrist');
});

test('her hands say where their joints, backs and palms are, for the folds in the skin', () => {
  const { points, marks } = sculptHand(THREE);
  assert.equal(marks.length, points.length);
  assert.ok(marks.every(([joint, facing, on]) => joint >= 0 && joint <= 3 && Math.abs(facing) < 1.01 && on > .7));
  const reach = Math.max(...points.map(([, y]) => y)), tip = points.findIndex(([, y]) => y === reach);
  assert.ok(marks[tip][0] > 2.5, 'her longest finger ends past its last joint');
  assert.ok(points.every(([, y], i) => y > 0 || marks[i][0] < .05), 'and her wrist has none');
});

test('only Venus gets her sandals made again, as geometry of her own, and toenails in her nail polish', () => {
  const player = fs.readFileSync(new URL('../public/episode-one/idia-player.js', import.meta.url), 'utf8');
  const heels = fs.readFileSync(new URL('../public/episode-one/venus-heels.js', import.meta.url), 'utf8');
  assert.match(player, /if \(hands && shoes\.length === 1 && shoes\[0\]\.isSkinnedMesh\) \{\s*plantFeet\(THREE, hands\.body\);\s*tidySandals\(THREE, hands\.body, shoes\[0\]\);\s*createToenails\(THREE, hands\.body, shoes\[0\], nails\.material\);/);
  assert.match(heels, /shoes\.geometry = geometry;/);
  assert.doesNotMatch(heels, /shoes\.geometry\.(?:set|dispose|delete)/);
});

test('every shoe style that is made for Venus has its maker', async () => {
  const player = fs.readFileSync(new URL('../public/episode-one/idia-player.js', import.meta.url), 'utf8');
  const { options } = await import('../public/episode-one/style-options.js');
  const made = options.shoes.filter(shoe => shoe.made).map(shoe => shoe.made);
  assert.deepEqual(made, ['thong', 'slingback', 'mule']);
  for (const name of made) assert.match(player, new RegExp(`${name}: (?:\\(\\)|ready) => create\\w+\\(THREE, hands\\.body, shoes\\[0\\], silverEnvMap`));
});
