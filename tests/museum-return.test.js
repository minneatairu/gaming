const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const test = require('node:test');
const source = fs.readFileSync('public/episode-one/museum-return.js', 'utf8').replaceAll('export function', 'function');
class Vector {
  constructor(x = 0, y = 0, z = 0) { Object.assign(this, { x, y, z }); }
  copy(v) { Object.assign(this, v); return this; }
  clone() { return new Vector(this.x, this.y, this.z); }
  sub(v) { this.x -= v.x; this.y -= v.y; this.z -= v.z; return this; }
  length() { return Math.hypot(this.x, this.y, this.z); }
  normalize() { const n = this.length() || 1; this.x /= n; this.y /= n; this.z /= n; return this; }
  addScaledVector(v, n) { this.x += v.x * n; this.y += v.y * n; this.z += v.z * n; return this; }
}

test('museum opens with one or two random members of the current cast', () => {
  const api = vm.runInNewContext(source + '\n({ chooseMuseumOpeningCast })');
  const guards = ['a', 'b', 'c', 'd'];
  const one = api.chooseMuseumOpeningCast(guards, () => 0.1);
  const two = api.chooseMuseumOpeningCast(guards, () => 0.9);
  assert.equal(one.present.length, 1); assert.equal(two.present.length, 2);
  assert.notEqual(one.present[0], two.present[0]);
  assert.equal(new Set([...one.present, ...one.arriving]).size, guards.length);
  assert.deepEqual(guards, ['a', 'b', 'c', 'd']);
});

test('CUPIDs walk back gradually and the museum can wait for the photoshoot', () => {
  for (const [random, showMuseum] of [[.1, true], [.9, true], [.1, false], [.9, false]]) {
    const math = Object.create(Math); math.random = () => random;
    const api = vm.runInNewContext(source + '\n({ createMuseumReturn })', { Math: math });
    const guards = Array.from({ length: 4 }, (_, i) => ({ model: {
      position: new Vector(i * 4, 0, 0), rotation: { y: 0 }, visible: false }, handoffMotion: true }));
    let museum = 0, done = 0;
    const arrivals = [];
    const sequence = api.createMuseumReturn({ THREE: { Vector3: Vector }, guards,
      camera: { position: new Vector(0, 10, 40) }, controls: { target: new Vector() },
      world: { worldToLocal: value => value }, onDetach() {},
      onArrive(guard) { guard.handoffMotion = false; arrivals.push(guard); },
      onMuseumAppear() { museum++; },
    });
    sequence.begin(() => done++, { showMuseum });
    const count = random < 0.5 ? 1 : 2;
    assert.equal(guards.filter(g => g.model.visible).length, count);
    sequence.update(1);
    assert.equal(museum, 0); assert.equal(done, 0);
    sequence.update(0.6);
    assert.equal(museum, Number(showMuseum));
    assert.equal(guards.filter(g => g.model.visible).length, count + 1);
    const walking = guards.find(g => g.model.visible && g.handoffMotion);
    const previous = walking.model.position.clone();
    sequence.update(0.1);
    assert.ok(walking.model.position.clone().sub(previous).length() > 0);
    for (let i = 0; i < 500 && sequence.active; i++) sequence.update(0.1);
    assert.equal(done, 1); assert.equal(museum, Number(showMuseum));
    assert.equal(arrivals.length, guards.length);
    assert.ok(guards.every(g => g.model.visible && !g.handoffMotion));
    sequence.update(1); assert.equal(done, 1);
  }
});
