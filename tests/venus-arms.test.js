import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { BODY_HEIGHT, FOREARM, UPPER_ARM } from '../public/episode-one/venus-arms.js';
import { createHandShape, FINGERS, THUMB } from '../public/episode-one/venus-hands.js';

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
  const straight = Object.values(FINGERS).map(({ at: [x, y, z], fan, bones, thick }) => {
    const long = bones.reduce((sum, bone) => sum + bone, 0), lean = fan * Math.PI / 180;
    return { limbs: [[x, y, z, x + Math.sin(lean) * long, y + Math.cos(lean) * long, z, ...thick]] };
  });
  const shape = createHandShape(straight);
  let fingers = 0, inside = false;
  for (let x = -.09; x < .09; x += .0005) {
    const now = shape(x, .15, -.003) < 0;
    if (now && !inside) fingers++;
    inside = now;
  }
  assert.equal(fingers, 4, 'daylight between every finger');
  assert.ok(shape(...THUMB.at) < 0, 'the thumb grows out of the palm');
  assert.ok(shape(0, .04, 0) < 0 && shape(0, 0, 0) < 0, 'the palm runs unbroken to the wrist');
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
