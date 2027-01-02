import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { ARM_LENGTH } from '../public/episode-one/venus-arms.js';

test('Venus alone gets longer arms and a manicure, after she has been measured', () => {
  const player = fs.readFileSync('public/episode-one/idia-player.js', 'utf8');
  const sisters = fs.readFileSync('public/episode-one/sb2-characters.js', 'utf8');
  assert.ok(ARM_LENGTH > 1 && ARM_LENGTH < 1.25);
  const measured = player.indexOf('const bounds = new THREE.Box3().setFromObject(model, true)');
  const lengthened = player.indexOf("if (variant === 'B') animations = lengthenArms(THREE, model, animations)");
  assert.ok(measured > 0 && lengthened > measured, 'her height and footprint come from the original model');
  assert.ok(player.indexOf('mixer.clipAction(walkClip)') > lengthened, 'her clips are adjusted before they play');
  assert.match(player, /if \(variant === 'B'\) createNails\(THREE, model, silverEnvMap\)/);
  assert.doesNotMatch(sisters, /venus-arms/);
});
