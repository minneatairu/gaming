const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const source = fs.readFileSync('public/episode-one/idia-metal-glints.js', 'utf8');
const context = vm.createContext({});
vm.runInContext(source.slice(0, source.indexOf('export function createIdiaMetalGlints')).replace('export function', 'function'), context);
test('metal glints brighten and fade smoothly with no lingering endpoints', () => {
  assert.equal(context.glintEnvelope(0), 0);
  assert.equal(context.glintEnvelope(1), 0);
  assert.equal(context.glintEnvelope(1.1), 0);
  assert.equal(context.glintEnvelope(0.5), 1);
  assert.ok(context.glintEnvelope(0.1) < 0.05);
  assert.ok(Math.abs(context.glintEnvelope(0.25) - context.glintEnvelope(0.75)) < 1e-10);
});

test('only Biped ear and neck meshes receive glints', () => {
  const { jewelryMeshes } = vm.runInNewContext(source.replaceAll('export function', 'function') + '\n({ jewelryMeshes })');
  const parts = ['ear', 'Neck.001', 'glasses', 'shoe', 'mask', 'neckline'].map(name => ({ name, isMesh: true }));
  parts.push({ isMesh: true, parent: { name: 'ear_2' } }, { isMesh: true, parent: { name: 'neck', isBone: true } });
  const visual = { traverseVisible: fn => parts.forEach(fn) };
  assert.deepEqual([...jewelryMeshes({ variant: 'B', visual })], [parts[0], parts[1], parts[6]]);
  assert.equal(jewelryMeshes({ variant: 'Q', visual }).length, 0);
});

test('star flares stay dark without light, wake immediately in light, and apply light tint', () => {
  const ctx = {
    createRadialGradient: () => ({ addColorStop() {} }),
    createLinearGradient: () => ({ addColorStop() {} }),
    fillRect() {}, translate() {}, rotate() {}, beginPath() {}, moveTo() {}, lineTo() {}, closePath() {}, fill() {},
  };
  const fakeDocument = { createElement: () => ({ width: 0, height: 0, getContext: () => ctx }) };
  class Vector3 {
    constructor(x = 0, y = 0, z = 0) { this.x = x; this.y = y; this.z = z; }
    copy(v) { this.x = v.x; this.y = v.y; this.z = v.z; return this; }
    setScalar(s) { this.x = this.y = this.z = s; return this; }
  }
  class Group {
    constructor() { this.children = []; this.visible = true; }
    add(child) { this.children.push(child); }
    remove(child) { this.children = this.children.filter(c => c !== child); }
    updateMatrixWorld() {}
    worldToLocal(v) { return v; }
  }
  class SpriteMaterial {
    constructor(opts) {
      Object.assign(this, opts);
      this.color = { r: 1, g: 1, b: 1, setRGB(r, g, b) { this.r = r; this.g = g; this.b = b; } };
    }
    dispose() {}
  }
  class Sprite {
    constructor(material) {
      this.material = material;
      this.layers = { enable() {} };
      this.position = new Vector3();
      this.scale = new Vector3(1, 1, 1);
      this.visible = false;
    }
  }
  const THREE = {
    SRGBColorSpace: 'srgb',
    AdditiveBlending: 'additive',
    CanvasTexture: class { dispose() {} },
    Group, Vector3, SpriteMaterial, Sprite,
  };
  const { createIdiaMetalGlints } = vm.runInNewContext(
    source.replaceAll('export function', 'function') + '\n({ createIdiaMetalGlints })',
    { document: fakeDocument },
  );
  const root = new Group();
  const mesh = {
    name: 'ear',
    geometry: { attributes: { position: { count: 4 } } },
    getVertexPosition(_idx, out) { out.x = 1; out.y = 2; out.z = 3; },
    localToWorld(v) { return v; },
  };
  const glints = createIdiaMetalGlints({ THREE, root, meshes: [mesh], count: 3, minSize: 10, sizeVariation: 2, random: () => 0.5 });
  const group = root.children[0];

  // Darkness / NEPA blackout suppresses flares completely.
  glints.update(0.2, 0, { r: 1, g: 1, b: 1 });
  assert.equal(group.visible, false);
  assert.equal(group.children.some(s => s.visible), false);

  // Stepping under a warm lamp wakes flares immediately and tints them.
  glints.update(0.35, 0.9, { r: 1, g: 0.88, b: 0.69 });
  assert.equal(group.visible, true);
  const litSprites = group.children.filter(s => s.visible);
  assert.ok(litSprites.length >= 1, 'Expected at least one flare to wake immediately on entering light');
  assert.ok(litSprites[0].material.opacity > 0);
  assert.equal(litSprites[0].material.color.r, 1);
  assert.equal(litSprites[0].material.color.g, 0.88);
  assert.equal(litSprites[0].material.color.b, 0.69);

  // Stepping back into shadow / blackout immediately hides active flares.
  glints.update(0.1, 0, { r: 1, g: 1, b: 1 });
  assert.equal(group.visible, false);
  assert.equal(group.children.some(s => s.visible), false);
});

test('street lightAt responds to lamps, neon signs, NEPA blackout, and headlights', () => {
  const streetSource = fs.readFileSync('public/episode-one/igun-street.js', 'utf8');
  const start = streetSource.indexOf('const lightSample = {');
  const end = streetSource.indexOf('function dispose()', start);
  assert.ok(start > 0 && end > start, 'Expected lightAt definition in igun-street.js');
  const snippet = streetSource.slice(start, end);
  const harness = {
    scale: 6.5,
    groundLevel: 0,
    entranceZ: 100,
    nepa: false,
    settings: { street: 0.9, vehicle: 1 },
    lamps: [[0, 5.07, 100]],
    stallLights: [],
    neonSigns: [{ spec: { color: '#ff33aa' }, side: -1, front: -5, z: 80, bottom: 2, top: 4 }],
    traffic: [],
    rgb: () => [1, 0.2, 0.67],
    model: () => ({ lights: [{ kind: 2, p: [0, 0.8, -1.5] }] }),
    humpVehicleHeight: () => 0,
    C: (v, a, b) => Math.max(a, Math.min(b, v)),
  };
  const lightAt = vm.runInNewContext(`${snippet}\nlightAt`, harness);

  // Directly under streetlamp (x=0, y=1.4m, z=100 => world x=0, y=9.1, z=0)
  const underLamp = lightAt({ x: 0, y: 9.1, z: 0 });
  assert.ok(underLamp.intensity > 0.7, `Expected strong light under lamp, got ${underLamp.intensity}`);
  assert.ok(underLamp.r > underLamp.b, 'Expected warm lamp tint');

  // Dark stretch far from lamp and neon (street z=50 => world z=(100-50)*6.5=325)
  const inDark = lightAt({ x: 0, y: 9.1, z: 325 });
  assert.equal(inDark.intensity, 0);

  // NEPA blackout kills streetlamps
  harness.nepa = true;
  const blackoutUnderLamp = lightAt({ x: 0, y: 9.1, z: 0 });
  assert.equal(blackoutUnderLamp.intensity, 0);

  // Oncoming vehicle headlights illuminate Venus even during NEPA blackout
  // Vehicle at street (0, 105) facing -Z (a=0 => dir=-1 => fx=0, fz=-1; headlight at z=105-1.5=103.5 shining toward z=100)
  harness.traffic.push({ x: 0, z: 105, a: 0, remove: false, brake: false });
  const inHeadlights = lightAt({ x: 0, y: 9.1, z: 0 });
  assert.ok(inHeadlights.intensity > 0.4, `Expected headlight glare during blackout, got ${inHeadlights.intensity}`);
});

