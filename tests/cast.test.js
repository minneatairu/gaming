const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const test = require('node:test');
const source = fs.readFileSync('public/episode-one/cast.js', 'utf8').replaceAll('export function', 'function');
const api = vm.runInNewContext(source + '\n({ chooseCupidColor, chooseOrangeCupidCount })');

test('Cupid population is chosen as two or three for a fresh scene', () => {
  assert.equal(api.chooseOrangeCupidCount(() => 0), 2);
  assert.equal(api.chooseOrangeCupidCount(() => 0.49), 2);
  assert.equal(api.chooseOrangeCupidCount(() => 0.5), 3);
  assert.equal(api.chooseOrangeCupidCount(() => 0.999), 3);
});

test('the cast is emerald one quarter of the time and otherwise orange', () => {
  assert.equal(api.chooseCupidColor(() => 0.249), 0x00a86b);
  assert.equal(api.chooseCupidColor(() => 0.25), 0xff7700);
});

test('only the body changes color and earrings remain gold in both casts', () => {
  const { createCupidFinishes, finishCupidMesh } = vm.runInNewContext(source + '\n({ createCupidFinishes, finishCupidMesh })');
  const THREE = { MeshStandardMaterial: class { constructor(options) { Object.assign(this, options); } } };
  for (const color of [0xff7700, 0x00a86b]) {
    const finishes = createCupidFinishes(THREE, color);
    const body = { name: 'body' };
    const ear = { name: 'ear', material: [{}, {}] };
    const split = { name: 'primitive', parent: { name: 'Ear.001' } };
    const other = { name: 'wings', material: 'original' };
    for (const mesh of [body, ear, split, other]) finishCupidMesh(mesh, finishes);
    assert.equal(body.material.color, color);
    assert.equal(ear.material[0].color, 0xffd700);
    assert.equal(ear.material[1], split.material);
    assert.equal(other.material, 'original');
  }
});

test('emerald Cupid map marker matches the body', () => {
  const runtime = fs.readFileSync('public/episode-one.js', 'utf8');
  const marker = { style: {} };
  vm.runInNewContext(runtime.slice(runtime.indexOf("marker.className = 'episode-map-dot'"), runtime.indexOf('marker.hidden = true;', runtime.indexOf("marker.className = 'episode-map-dot'"))), { marker, cupidColor: 0x00a86b });
  assert.equal(marker.style.color, '#00a86b');
});
