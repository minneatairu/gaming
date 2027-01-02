const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const test = require('node:test');
const source = fs.readFileSync('public/episode-one/cast.js', 'utf8').replaceAll('export function', 'function');
const api = vm.runInNewContext(source + '\n({ chooseCupidColor, chooseOrangeCupidCount })');

test('Cupid population is chosen as four, five or six for a fresh scene', () => {
  assert.equal(api.chooseOrangeCupidCount(() => 0), 4);
  assert.equal(api.chooseOrangeCupidCount(() => 1 / 3), 5);
  assert.equal(api.chooseOrangeCupidCount(() => 2 / 3), 6);
  assert.equal(api.chooseOrangeCupidCount(() => 0.999), 6);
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

test('generic Cupid materials get the cast color while gold and facial details are preserved', () => {
  const finish = vm.runInNewContext(source + '\nfinishCupidMesh');
  const finishes = { body: {}, ear: {} };
  const eyes = { name: 'Eyes' };
  const gold = { name: 'Material.002', metalness: .8, color: { r: .9, g: .6, b: .1 } };
  const mesh = { name: 'Mesh_0', material: [{ name: 'Material.001' }, eyes, gold] };
  finish(mesh, finishes, true);
  assert.deepEqual(mesh.material, [finishes.body, eyes, finishes.ear]);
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

  // The Chameleon ('mother') adopts the active CUPID cast color (orange or emerald green).
  for (const cupidColor of [0xff7700, 0x00a86b]) {
    const body = { name: 'body', isMesh: true, layers: { enable() {} }, material: original };
    finish({ traverse(fn) { fn(body); } }, 'mother', gold, (mat, hex) => { mat.rim = hex; }, () => 0, undefined, cupidColor);
    assert.equal(body.material.color.hex, cupidColor);
    assert.equal(body.material.rim, cupidColor);
  }
});

test('intro Walker always wears leopard print and gold without rolling a color', () => {
  const finish = vm.runInNewContext(source + '\nfinishUnlockedPlayer');
  const print = {}, gold = {};
  const mesh = { isMesh: true, layers: { enable() {} }, material: [{ name: 'body' }, { name: 'Gold.001' }] };
  finish({ traverse: fn => fn(mesh) }, 'walker', gold, null, () => assert.fail('random color'), print);
  assert.equal(mesh.material[0], print);
  assert.equal(mesh.material[1], gold);
});

test('all six walking CUPIDs register with finite camera bounds after sizing', () => {
  const runtime = fs.readFileSync('public/episode-one.js', 'utf8');
  class Vector {
    constructor(x = 0, y = 0, z = 0) { Object.assign(this, { x, y, z }); }
    clone() { return new Vector(this.x, this.y, this.z); }
    divideScalar(s) { this.x /= s; this.y /= s; this.z /= s; return this; }
  }
  class Box {
    constructor(min, max) { Object.assign(this, { min, max }); }
    setFromObject(model) {
      const size = model.scale.x;
      this.min = new Vector(-size, 0, -size);
      this.max = new Vector(size, 4 * size, size);
      return this;
    }
    getSize() { return new Vector(this.max.x - this.min.x, this.max.y - this.min.y, this.max.z - this.min.z); }
    getCenter() { return new Vector(0, this.max.y / 2, 0); }
  }
  const guards = [], guardsById = [];
  vm.runInNewContext(
    runtime.slice(runtime.indexOf('        function scaleCupid('), runtime.indexOf('        function addCollectionPassenger(')) +
    runtime.slice(runtime.indexOf('        function createCupidCast('), runtime.indexOf('        function updateOrangeGroupFormation(')) +
    '\ncreateCupidCast({ scene: {} });',
    {
      THREE: { Box3: Box, Vector3: Vector, MathUtils: { lerp: (a, b, t) => a + (b - a) * t } },
      SkeletonUtils: { clone: () => ({
        traverse() {}, position: {}, scale: { x: 1, setScalar(s) { this.x = s; } },
      }) },
      AutonomousGuard: class {
        constructor(model, mixer, action, position, speed, id) { Object.assign(this, { id, radius: 0.5 }); }
      },
      createPowerReaction: () => null, cupidEarringMeshes: () => [], buildCupidEarringGlintSlots: () => [], fullOrangeCupidCount: 6, numGuards: null, cupidFinishes: {}, guards, guardsById,
      cupidMapTracker: null, PATROL_PHASE: 0, GROUND_LEVEL: 0, WALK_SPEED: 2.4,
      controls: { minDistance: 1 }, applyCastFill() {}, rotatingWorld: { add() {} },
      street: { cupidSpawns: n => Array.from({ length: n }, (_, i) => ({ x: i * 4, z: -80 })) },
      seatedCupidClip() {}, loadingElement: { style: {} }, setTimeout() {},
    },
  );
  assert.equal(guards.length, 6);
  for (const guard of guards) {
    assert.equal(guardsById[guard.id], guard);
    assert.equal(guard.bodyHeight, 9.5);
    assert.equal(guard.focusTarget.y, 2);
    assert.equal(guard.cameraBounds.max.y, 4);
    assert.ok(Number.isFinite(guard.portraitTarget.z));
  }
});
