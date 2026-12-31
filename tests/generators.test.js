import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createGenerators, FIRST_PULL, generatorUniforms, unpackGenerator } from '../public/episode-one/generators.js';
import { createPowerAudio } from '../public/episode-one/nepa.js';

const places = [-1, 1].flatMap(side => [20, 50, 80].map(stallZ => ({ x: side * 6.5, z: stallZ + 2, side, way: 1, stallZ, exhaust: [side * 6.6, .2, stallZ + 2.2] })));
const run = (set, seconds, each = () => {}) => { for (let t = 0; t < seconds - 1e-9; t += .02) { set.update(.02); each(t); } };

test('in the dark one generator coughs before it catches, and the others follow one by one', () => {
  const set = createGenerators(places);
  set.outage();
  run(set, FIRST_PULL - .1);
  assert.ok(set.units.every(unit => unit.engine === 0) && !set.lit, 'first the street is simply dark');
  let coughs = 0, was = 0;
  const started = new Map();
  run(set, 16, t => {
    const most = Math.max(...set.units.map(unit => unit.engine));
    if (!started.size && most > .2 && was <= .2) coughs++;
    was = most;
    for (const unit of set.units) if (unit.state === 'running' && !started.has(unit)) started.set(unit, t);
  });
  assert.ok(coughs >= 3, `${coughs} coughs`);
  const times = [...started.values()].sort((a, b) => a - b);
  assert.equal(times.length, 6);
  assert.ok(times.at(-1) - times[0] > 2);
  for (const unit of set.units) assert.ok(unit.power > .5 && unit.power < .72, 'weaker than NEPA');
});

test('its light stays at its own stall', () => {
  const set = createGenerators(places);
  set.outage(false, true);
  run(set, .1);
  assert.ok(set.at(7, 50) > .5);
  assert.equal(set.at(7, 56), 0);
  assert.equal(set.at(0, 50), 0, 'not in the road');
});

test('when power returns each one splutters out after its own stretch is lit', () => {
  const set = createGenerators(places);
  set.outage(false, true);
  run(set, .1);
  set.restore(unit => unit.stallZ / 20);
  run(set, .8);
  assert.ok(set.units.every(unit => unit.state === 'running'));
  run(set, 9);
  assert.ok(set.units.every(unit => unit.state === 'off' && !unit.power));
  set.outage(); run(set, 1); set.restore(() => 0); run(set, 8);
  assert.ok(!set.lit, 'a short cut never gets them started');
});

test('reduced motion only fades the light in', () => {
  const set = createGenerators(places);
  set.outage(true);
  let steepest = 0, last = 0;
  run(set, 20, () => { const p = set.units[0].power; steepest = Math.max(steepest, Math.abs(p - last)); last = p; });
  assert.ok(last > .5 && steepest < .02);
  assert.deepEqual(set.shake(set.units[0], 3), [0, 0]);
  assert.equal(set.puffs.length, 0);
});

test('the shader gives the bulbs the same generator light as the game does', () => {
  const set = createGenerators(places);
  set.outage(false, true);
  run(set, .3);
  const body = generatorUniforms.slice(generatorUniforms.indexOf('void feedBulbs'))
    .replace('void feedBulbs(vec3 at)', 'function feedBulbs(at)').replace(/int i/, 'let i').replace(/vec4 g=generators\[i\]/, 'let g=named(generators,i)').replace(/(\d)\.(?!\d)/g, '$1.0');
  const bulbs = new Function('generators', 'at', `const { abs, max } = Math, street = 0, blackout = 1, streetSet = 1;
    const smoothstep = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
    const named = (all, i) => ({ x: all[i * 4], y: all[i * 4 + 1], z: all[i * 4 + 2] });
    let bulbPower; ${body} feedBulbs(at); return bulbPower;`);
  for (const [x, z] of [[7, 50], [-7, 20], [4.4, 80], [7, 53.5], [0, 50], [7, 65]]) {
    assert.ok(Math.abs(bulbs(set.uniforms, { x, z }) - set.at(x, z)) < 1e-6, `${x} ${z}`);
  }
});

test('neighbours answer the bang a moment later, unless the game stops first', async t => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const before = globalThis.fetch, started = [];
  t.after(() => { globalThis.fetch = before; });
  globalThis.fetch = async () => ({ ok: true, arrayBuffer: async () => ({}) });
  const ctx = {
    state: 'running', currentTime: 0, decodeAudioData: async () => ({ duration: 3 }),
    createBufferSource: () => ({ connect() {}, disconnect() {}, stop() {}, start(at) { started.push(at); } }),
  };
  const play = createPowerAudio(ctx, node => node);
  for (let i = 0; i < 8; i++) await null;
  play('off', {}, .3, 1);
  assert.equal(started.length, 0);
  t.mock.timers.tick(1000);
  assert.equal(started.length, 1);
  play('on', {}, 0, 1);
  play.stop();
  t.mock.timers.tick(2000);
  assert.equal(started.length, 1);
});

test('the generator model is light, stands on the ground and is credited', () => {
  const file = readFileSync(new URL('../public/episode-one/generator.bin', import.meta.url));
  const shape = unpackGenerator(file.buffer.slice(file.byteOffset, file.byteOffset + file.byteLength));
  assert.ok(shape.length / 36 <= 13000);
  const low = [9, 9, 9], high = [-9, -9, -9];
  for (let i = 0; i < shape.length; i += 12) for (let k = 0; k < 3; k++) { low[k] = Math.min(low[k], shape[i + k]); high[k] = Math.max(high[k], shape[i + k]); }
  assert.ok(shape.every(Number.isFinite));
  assert.ok(Math.abs(low[1]) < .001 && high[1] < .5 && high[0] - low[0] < .51 && high[2] - low[2] < .37);
  const about = readFileSync(new URL('../components/venus-scene/SceneInfoModal.tsx', import.meta.url), 'utf8');
  for (const part of ['Rigdhi', 'CC BY-NC 4.0', 'creativecommons.org/licenses/by-nc/4.0', 'simplified']) assert.ok(about.includes(part), part);
});
