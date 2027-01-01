import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { mouldOkada, AXLE, DRIVER_PEG, DRIVER_SEAT, HANDLEBAR_GRIP, HEADLAMP, PILLION_SEAT, TAIL_LAMP, THIRD_SEAT, WHEEL_RADIUS } from '../public/episode-one/okada.js';

const points = part => Array.from({ length: part.positions.length / 3 }, (_, i) => part.positions.slice(i * 3, i * 3 + 3));
const nearest = (list, at) => Math.min(...list.map(p => Math.hypot(...p.map((v, k) => v - at[k]))));

for (const three of [false, true]) test(`the okada with ${three ? 3 : 2} seats is sound: no broken points, nothing under the road, light to draw`, () => {
  const parts = mouldOkada(three);
  let triangles = 0;
  for (const [name, part] of Object.entries(parts)) {
    assert.ok(part.positions.concat(part.normals, part.colors).every(Number.isFinite), name);
    for (let i = 0; i < part.normals.length; i += 3) assert.ok(Math.abs(Math.hypot(part.normals[i], part.normals[i + 1], part.normals[i + 2]) - 1) < 1e-6);
    if (name !== 'tyre' && name !== 'spokes') assert.ok(points(part).every(p => p[1] > .15 && Math.abs(p[0]) < .5), `${name} stays clear of the road and the next lane`);
    triangles += part.triangles * (name === 'tyre' || name === 'spokes' ? 2 : 1);
  }
  assert.ok(triangles < 50_000, `${triangles} triangles`);
  // A wheel turns about its own middle and just touches the road.
  const reach = Math.max(...points(parts.tyre).map(p => Math.hypot(p[1], p[2])));
  assert.ok(Math.abs(reach - WHEEL_RADIUS) < .002);
  const body = points(parts.paint).concat(points(parts.chrome), points(parts.dark));
  for (const z of [AXLE, -AXLE]) assert.ok(nearest(points(parts.paint).filter(p => Math.abs(p[0]) < .05), [0, WHEEL_RADIUS, z]) > WHEEL_RADIUS, 'mudguards clear the tyres');
  assert.ok(body.every(p => p[2] > -1.35 && p[2] < 1.2));
});

test('riders meet the bike: seats under them, grips in their hands, pegs at their feet', () => {
  const { dark, glow } = mouldOkada(true), list = points(dark);
  for (const [, y, z] of [DRIVER_SEAT, PILLION_SEAT, THIRD_SEAT]) {
    const top = Math.max(...list.filter(p => Math.abs(p[0]) < .03 && Math.abs(p[2] - z) < .02).map(p => p[1]));
    assert.ok(Math.abs(top - y) < .035, `seat at ${z}: ${top} for ${y}`);
  }
  for (const side of [-1, 1]) {
    assert.ok(nearest(list, [side * HANDLEBAR_GRIP[0], HANDLEBAR_GRIP[1], HANDLEBAR_GRIP[2]]) < .04);
    assert.ok(nearest(list, [side * DRIVER_PEG[0], DRIVER_PEG[1], DRIVER_PEG[2]]) < .05);
  }
  for (const lamp of [HEADLAMP, TAIL_LAMP]) assert.ok(nearest(points(glow), lamp) < .05, 'the street lights the road from where the lamps are');
});

test('the game uses the okada everywhere', () => {
  assert.equal(existsSync('public/episode-one/inspector-motorcycle.js'), false);
  const page = readFileSync('public/episode-one.js', 'utf8');
  assert.match(page, /street\.lightMotorcycles\(motorcycles\)/);
  assert.match(page, /setMotorcycleReflections\(silverEnvMap, THREE\)/);
});

test('wear repeats without a seam, and every bike runs the same programs with its dirt elsewhere', async () => {
  const { paintWear, ageMaterial } = await import('../public/episode-one/okada-wear.js');
  const size = 64, map = paintWear(size), at = (x, y, k) => map[(((y + size) % size) * size + (x + size) % size) * 4 + k];
  assert.deepEqual(map, paintWear(size), 'the same every time');
  let seam = 0, inside = 0;
  for (let i = 0; i < size; i++) { seam += Math.abs(at(-1, i, 0) - at(0, i, 0)); inside += Math.abs(at(20, i, 0) - at(21, i, 0)); }
  assert.ok(seam < inside * 2 + size * 4, `${seam} at the seam, ${inside} inside`);
  const THREE = { Vector3: class { constructor(...v) { this.v = v; } }, DataTexture: class {} };
  const shader = () => ({ uniforms: {}, vertexShader: '#include <common>\n#include <begin_vertex>', fragmentShader: '#include <common>\n#include <metalnessmap_fragment>' });
  for (const kind of ['paint', 'chrome', 'dark', 'tyre', 'spokes']) {
    const [a, b] = [22, 23].map(seed => ageMaterial(THREE, {}, kind, seed)), [one, two] = [shader(), shader()];
    a.onBeforeCompile(one); b.onBeforeCompile(two);
    assert.equal(a.customProgramCacheKey(), b.customProgramCacheKey());
    assert.equal(one.fragmentShader, two.fragmentShader);
    assert.notDeepEqual(one.uniforms.wearPlace.value.v, two.uniforms.wearPlace.value.v);
    assert.equal(one.uniforms.wearMap.value, two.uniforms.wearMap.value, 'one texture between them');
  }
});
