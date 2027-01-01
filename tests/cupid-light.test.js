import test from 'node:test';
import assert from 'node:assert/strict';
import { chooseLights, createCupidLight, CUPID_LIGHTS } from '../public/episode-one/cupid-light.js';

const light = (power, x = 0) => ({ x, y: 0, z: 0, color: [1, 1, 1], power });

test('a CUPID takes the strongest lights near it, and none pops in or out', () => {
  const chosen = chooseLights([.2, .9, .5, .7, .3, 1.2].map(power => light(power)));
  assert.equal(chosen.length, CUPID_LIGHTS);
  assert.ok(chosen[0].power > 1.19);
  // Just before one light overtakes another for the last place, neither shows.
  const swap = chooseLights([1, 1, 1, .5001, .5].map(power => light(power)));
  assert.ok(swap[3].power < .001);
  assert.ok(chooseLights([light(50)])[0].power <= 1.5);
});

test('with no light near, a CUPID keeps the glow it has in the dark', () => {
  class Vector3 { copy({ x, y, z }) { Object.assign(this, { x, y, z }); return this; } }
  class Color {
    setRGB(r, g, b) { Object.assign(this, { r, g, b }); return this; }
    multiplyScalar(n) { return this.setRGB(this.r * n, this.g * n, this.b * n); }
  }
  let earlier = 0;
  const material = { onBeforeCompile() { earlier++; }, customProgramCacheKey: () => 'rim' };
  const lit = createCupidLight({ Vector3, Color }, material);
  const shader = { uniforms: {}, fragmentShader: '#include <lights_fragment_begin>' };
  material.onBeforeCompile(shader);
  assert.equal(earlier, 1, 'the rim glow is still applied');
  assert.equal(material.customProgramCacheKey(), 'rim-street-light');
  assert.match(shader.fragmentShader, /if \(strength <= 0\.0\) continue;/);
  const colors = shader.uniforms.streetColors.value;
  lit.set([light(1, 7)]);
  assert.ok(colors[0].r > .9 && shader.uniforms.streetPlaces.value[0].x === 7);
  lit.set([]);
  assert.ok(colors.every(({ r, g, b }) => r + g + b === 0));
});
