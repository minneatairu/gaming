import test from 'node:test';
import assert from 'node:assert/strict';
import { createPowerGrid, createSparks, gridUniforms, pickTransformer, sagAt, SAG_SECONDS } from '../public/episode-one/power-grid.js';
import { powerSamples } from '../public/episode-one/power-audio.js';
import { createPowerCycle, WARNING_SECONDS } from '../public/episode-one/nepa.js';

const run = (grid, seconds) => { for (let t = 0; t < seconds - 1e-9; t += .02) grid.update(.02); };

test('darkness runs outward from the transformer and power returns the same way, one building last', () => {
  const grid = createPowerGrid([-1, 40]);
  grid.set(false, 50);
  run(grid, .5);
  assert.ok(grid.at(7, 50) === 0 && grid.at(7, 100) === 1, 'Near goes first, far is still lit');
  run(grid, 4);
  assert.ok(grid.dark && grid.at(7, 130) === 0);
  assert.equal(grid.takeEvents().filter(event => event.kind === 'clunk').length, 11);
  grid.set(true, 50);
  run(grid, 1.2);
  assert.ok(grid.at(7, 40) === 1 && grid.at(-8, 40) === 0 && grid.at(7, 120) === 0);
  run(grid, 8);
  assert.ok(grid.settled && grid.at(-8, 40) === 1 && grid.supply(7, 0) === 1);
});

test('restarts change at once, and reduced motion fades everything together without a surge', () => {
  const grid = createPowerGrid();
  grid.set(false);
  assert.ok(grid.dark);
  grid.set(true);
  assert.equal(grid.supply(0, 0), 1);
  grid.warn(true); grid.set(false, 0, true); run(grid, .7);
  assert.equal(grid.at(7, 0), grid.at(7, 120));
  assert.ok(grid.at(7, 0) > .1 && grid.at(7, 0) < .9);
  assert.deepEqual(grid.takeEvents(), []);
});

test('the sag before an outage only dips slowly, never like a strobe', () => {
  let turns = [];
  for (let t = .01, last = 0; t < SAG_SECONDS; t += .01) {
    const way = Math.sign(sagAt(t) - sagAt(t - .01));
    if (way && way !== last) { turns.push(t); last = way; }
    assert.ok(sagAt(t) > .4 && sagAt(t) <= 1);
  }
  assert.ok(turns.length <= 4, String(turns));
});

test('the shader works out the same supply as the game does', () => {
  const body = gridUniforms.slice(gridUniforms.indexOf('void feed'))
    .replace('void feed(vec3 at)', 'function feed(at)').replace(/float /g, 'let ').replace(/(\d)\.(?!\d)/g, '$1.0');
  const feed = new Function('grid', 'gridPace', 'at', `
    const { abs, floor, max, exp, sign } = Math, streetSet = 1, ambSet = 1, mix = (a, b, t) => a + (b - a) * t;
    const step = (e, x) => x < e ? 0 : 1, smoothstep = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
    let street, amb, blackout, ember, restrike; ${body} feed(at); return street;`);
  const names = values => Object.fromEntries(values.map((value, i) => ['xyzw'[i], value]));
  const grid = createPowerGrid([1, 61]);
  for (const on of [false, true]) {
    grid.set(on, 37);
    for (let i = 0; i < 60; i++) {
      run(grid, .14);
      for (const [x, z] of [[-7, 3], [7, 37], [8, 61], [-8, 61], [0, 118]]) {
        const { grid: g, gridPace } = grid.uniforms;
        assert.ok(Math.abs(feed(names(g), names(gridPace), { x, z }) - grid.supply(x, z)) < 1e-9, `${on} ${x} ${z}`);
      }
    }
  }
});

test('sparks fall, bounce on the road and burn out; the flash is a single pulse', () => {
  const sparks = createSparks();
  sparks.burst([7, 5.7, 40]);
  let peaks = 0, before = 0, rising = true;
  for (let t = 0; t < 5; t += 1 / 60) {
    sparks.update(1 / 60);
    if (rising && sparks.flash < before) { peaks++; rising = false; } else if (sparks.flash > before) rising = true;
    before = sparks.flash;
    assert.ok(sparks.drops.every(drop => drop.y >= .02));
  }
  assert.equal(peaks, 1);
  assert.ok(!sparks.drops.length && !sparks.smoke.length && sparks.flash === 0);
});

test('the transformer that blows is one ahead of the player', () => {
  const places = [[7, 5, 10], [-7, 5, 52], [7, 5, 80]];
  assert.equal(pickTransformer(places, { x: 0, z: 35, yaw: 0 }), places[1]);
  assert.equal(pickTransformer(places, { x: 0, z: 25, yaw: Math.PI }), places[0]);
});

test('an outage in play is warned of once; restarts are not staged', () => {
  const seen = [], cycle = createPowerCycle((dark, staged = false) => seen.push([dark, staged]), () => {}, () => .5, () => seen.push('warn'));
  cycle(0);
  for (let i = 0; i < 80; i++) cycle(1 - (i === 0 ? .5 : 0));
  assert.deepEqual(seen, [[false, false], 'warn', [true, true]]);
  assert.equal(WARNING_SECONDS, SAG_SECONDS);
  cycle.restore({ blackout: false, remaining: 50 });
  assert.deepEqual(seen.at(-1), [false, false]);
});

test('the sounds are clean, and the bang hits at once and dies away', () => {
  for (const kind of ['strain', 'bang', 'clunk']) {
    const out = powerSamples(kind, 24000);
    assert.ok(out.every(value => Math.abs(value) <= 1) && Math.abs(out.at(-1)) < .01);
  }
  const bang = powerSamples('bang', 24000), loud = (a, b) => bang.slice(a * 24000, b * 24000).reduce((sum, value) => sum + value * value, 0) / (b - a);
  assert.ok(loud(0, .15) > loud(1.2, 1.35) * 20);
});
