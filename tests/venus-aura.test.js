import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { backScore, createAuraMood, createLightSlots, createVenusAura } from '../public/episode-one/venus-aura.js';

const at = { x: 0, y: 0, z: 0 }, eye = { x: 0, y: 0, z: 10 };
const lamp = (id, z, w = 1) => ({ id, x: 0, y: 0, z, r: 1, g: 1, b: 1, w });

test('a light behind her counts for more than the same light in front', () => {
  assert.ok(backScore(lamp('a', -5), at, eye) > backScore(lamp('a', 5), at, eye) * 3);
});

test('a slot fades its light out before it takes another', () => {
  const lights = createLightSlots(1);
  for (let i = 0; i < 60; i++) lights.update(1 / 60, [lamp('a', -5)], at, eye);
  assert.equal(lights.slots[0].id, 'a');
  assert.ok(lights.slots[0].w > .95);
  let last = lights.slots[0].w, swapped = false;
  for (let i = 0; i < 120; i++) {
    lights.update(1 / 60, [lamp('b', -5)], at, eye);
    const { id, w } = lights.slots[0];
    if (id === 'b' && !swapped) { swapped = true; assert.ok(last < .02); }
    assert.ok(Math.abs(w - last) < .15);
    last = w;
  }
  assert.ok(swapped && last > .9);
});

test('two slots never hold the same light', () => {
  const lights = createLightSlots(3);
  for (let i = 0; i < 60; i++) lights.update(1 / 60, [lamp('a', -5), lamp('b', -4)], at, eye);
  assert.deepEqual(lights.slots.map(s => s.id).sort(), ['a', 'b', null].sort());
});

const run = (mood, seconds, power, { speed = 0, calm = false } = {}) => {
  const place = { x: 0, y: 0, z: 0 };
  for (let i = 0; i < seconds * 60; i++) { place.x += speed / 60; mood.update(1 / 60, place, 1, power, 0, calm); }
  return mood.glow;
};

test('her glow rises over a few seconds of darkness and goes when the light returns', () => {
  const mood = createAuraMood();
  assert.ok(run(mood, 2, 1) < .02);
  const early = run(mood, .3, 0), late = run(mood, 6, 0);
  assert.ok(early < .2 && late > .45, `${early} ${late}`);
  assert.ok(run(mood, 4, 1) < .05);
});

test('it gathers as she moves, flares on a landing and ignores a jump in the camera', () => {
  const still = createAuraMood(), moving = createAuraMood();
  assert.ok(run(moving, 6, 0, { speed: 3 }) > run(still, 6, 0) + .1);

  const fall = createAuraMood();
  let y = 3;
  for (let i = 0; i < 40; i++) fall.update(1 / 60, { x: 0, y: y = Math.max(0, y - .1), z: 0 }, 1, 0, 0);
  assert.ok(fall.flare > .5);

  const cut = createAuraMood();
  cut.update(1 / 60, at, 1, 0, 0);
  cut.update(1 / 60, { x: 40, y: 9, z: 0 }, 1, 0, 0);
  cut.update(1 / 60, { x: 40, y: 9, z: 0 }, 1, 0, 0);
  assert.equal(cut.flare, 0);
});

test('Reduced motion keeps the glow but holds it steady', () => {
  const mood = createAuraMood();
  run(mood, 12, 0, { calm: true });
  const one = mood.glow;
  run(mood, 1, 0, { calm: true });
  assert.ok(Math.abs(mood.glow - one) < .001);
  assert.equal(mood.time, 0);
});

test('it wraps a finish once, keeps what was there, and switches off with the visuals', () => {
  class Vector4 { constructor(x = 0, y = 0, z = 0, w = 0) { this.set(x, y, z, w); } set(x, y, z, w) { Object.assign(this, { x, y, z, w }); } }
  class Color { setRGB(r, g, b) { Object.assign(this, { r, g, b }); } }
  const aura = createVenusAura({ Vector4, Color });
  let ran = 0;
  const material = { isMeshStandardMaterial: true, onBeforeCompile() { ran++; }, customProgramCacheKey: () => 'head' };
  const model = { traverse: visit => visit({ isMesh: true, material }) };
  aura.dress(model); aura.dress(model);
  const shader = { uniforms: {}, fragmentShader: 'void main(){\n#include <lights_fragment_end>\n}' };
  material.onBeforeCompile(shader);
  assert.equal(ran, 1);
  assert.equal(material.customProgramCacheKey(), 'head-aura');
  assert.equal(shader.fragmentShader.split('#include <lights_fragment_end>').length, 2);
  assert.ok(shader.uniforms.auraAt && shader.uniforms.auraMood);
  aura.update(.016, { model, street: {}, place: at, height: 1, eye, on: false });
  assert.equal(aura.state.w, 0);
});

test('the street reports lamps while there is power and headlights even without it', () => {
  const source = fs.readFileSync('public/episode-one/igun-street.js', 'utf8');
  const from = source.indexOf('  function outlineLights(point) {'), to = source.indexOf('  const lightSample = {', from);
  let power = 1;
  const world = {
    scale: 1, groundLevel: 0, entranceZ: 0, settings: { street: 1, vehicle: 1 }, lamps: [[4, 6, 0]], warmLights: [], neonSigns: [],
    powerGrid: { at: () => power }, generators: { at: () => 0 }, sparks: { flash: 0 }, shadeColor: (_, c) => c,
    traffic: [{ x: 0, z: -8, a: 0 }], model: () => ({ lights: [{ kind: 2, p: [-1, 1, 2] }, { kind: 2, p: [1, 1, 2] }] }),
    humpVehicleHeight: () => 0, C: (v, a, b) => Math.max(a, Math.min(b, v)), toWorld: (x, y, z) => ({ x, y, z: -z }),
  };
  const lightsAt = vm.runInNewContext(`${source.slice(from, to)}\noutlineLights`, world);
  const ids = z => Array.from(lightsAt({ x: 0, y: 1, z }), l => l.id.replace(/\d+/, ''));
  assert.ok(ids(0).includes('lamp'));
  power = 0;
  const dark = [...ids(0), ...ids(18)];
  assert.ok(!dark.includes('lamp'));
  assert.ok(dark.some(id => id === 'carh'));
});
