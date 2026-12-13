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

test('unlocked players tint bodies and share reflective gold across accessory groups', () => {
  const finish = vm.runInNewContext(source + '\nfinishUnlockedPlayer');
  const gold = {};
  const original = { name: 'base', clone: () => ({ color: { setHex(hex) { this.hex = hex; } } }) };
  for (const [variant, random, color] of [
    ['walker', 0, 0x50c878], ['walker', 0.9, 0x1d8ee5], ['mother', 0, 0x00a86b],
  ]) {
    const mesh = name => ({ name, isMesh: true, layers: { enable() {} }, material: original });
    const body = mesh('body');
    const names = ['shoeOne', 'shoeTwo', 'cowrie'];
    if (variant === 'mother') names.push('ShoeThree', 'shoe_four', 'neckOne', 'neckTwo', 'earring', 'vain', 'Model.001');
    const accessories = names.map(name => ({ ...mesh('primitive'), parent: { name } }));
    const mixed = { ...mesh('mesh'), material: [original, { name: 'Gold.001' }] };
    const model = { traverse(fn) { [body, mixed, ...accessories].forEach(fn); } };
    finish(model, variant, gold, (mat, hex) => { mat.rim = hex; }, () => random);
    assert.equal(body.material.color.hex, color);
    if (variant === 'mother') assert.equal(body.material.rim, color);
    assert.equal(mixed.material[0].color.hex, color);
    assert.equal(mixed.material[1], gold);
    for (const item of accessories) assert.equal(item.material, gold);
  }
});

test('the intro Walker replaces only blue with leopard print and keeps gold', () => {
  const finish = vm.runInNewContext(source + '\nfinishUnlockedPlayer');
  const print = {}, gold = {};
  for (const roll of [0, 0.9]) {
    const body = { name: 'body', clone: () => ({ color: { setHex(hex) { this.hex = hex; } } }) };
    const mesh = { isMesh: true, layers: { enable() {} }, material: [body, { name: 'Gold.001' }] };
    finish({ traverse: fn => fn(mesh) }, 'walker', gold, null, () => roll, () => print);
    if (roll === 0) assert.equal(mesh.material[0].color.hex, 0x50c878);
    else assert.equal(mesh.material[0], print);
    assert.equal(mesh.material[1], gold);
  }
});
