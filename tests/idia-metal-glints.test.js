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

test('shoeMeshes selects Biped and Quadruped shoe meshes while excluding bones and non-shoe meshes', () => {
  const { shoeMeshes } = vm.runInNewContext(
    source.replaceAll('export function', 'function') + '\n({ shoeMeshes })',
  );
  const preparedLeft = { name: 'Shoe_L', isMesh: true };
  const preparedRight = { name: 'Shoe_R', isMesh: true };
  assert.deepEqual([...shoeMeshes({ variant: 'B', shoes: [preparedLeft, preparedRight] })], [preparedLeft, preparedRight]);

  const fallbackParts = [
    { name: 'shoeone', isMesh: true },
    { name: 'ShoeTwo.001', isMesh: true },
    { name: 'ear', isMesh: true },
    { isMesh: true, parent: { name: 'shoe_left' } },
    { isMesh: true, parent: { name: 'shoe', isBone: true } },
  ];
  const visual = { traverseVisible: fn => fallbackParts.forEach(fn) };
  assert.deepEqual([...shoeMeshes({ variant: 'Q', visual })], [fallbackParts[0], fallbackParts[1], fallbackParts[3]]);
});

test('legFootFocusFactor activates on leg/foot focus shots and stays off on upper-body, face, and wide cameras', () => {
  const { legFootFocusFactor } = vm.runInNewContext(
    source.replaceAll('export function', 'function') + '\n({ legFootFocusFactor })',
  );
  const foot = { x: 0, y: -6, z: -40 };
  const h = 11;

  // Intro Act 2A heels close-up.
  assert.equal(legFootFocusFactor({
    camera: { position: { x: -4.5, y: -6 + 1.8, z: -44 } },
    target: { x: 0, y: -6 + 1.6, z: -40.5 },
    footPosition: foot,
    characterHeight: h,
  }), 1);

  // Intro Act 2B calves/knees stride.
  assert.ok(legFootFocusFactor({
    camera: { position: { x: -7.5, y: -6 + 3.6, z: -45.2 } },
    target: { x: 0, y: -6 + h * 0.36, z: -40.5 },
    footPosition: foot,
    characterHeight: h,
  }) > 0.85);

  // BBL Cinematic Shot 1 waist-down stride.
  assert.equal(legFootFocusFactor({
    camera: { position: { x: 9.2, y: -6 + h * 0.46, z: -35 } },
    target: { x: 0, y: -6 + h * 0.45, z: -39.7 },
    footPosition: foot,
    characterHeight: h,
  }), 1);

  // Face close-up must NOT trigger shoe flares.
  assert.equal(legFootFocusFactor({
    camera: { position: { x: 5, y: -6 + h * 0.84, z: -32 } },
    target: { x: 0, y: -6 + h * 0.82, z: -40 },
    footPosition: foot,
    characterHeight: h,
  }), 0);

  // Normal third-person gameplay follow camera must NOT trigger shoe flares.
  assert.equal(legFootFocusFactor({
    camera: { position: { x: 0, y: -6 + 20.8, z: 7.5 } },
    target: { x: 0, y: -6 + 6.9, z: -40 },
    footPosition: foot,
    characterHeight: h,
  }), 0);

  // Briefing 360° orbit is too far for leg/foot focus.
  assert.equal(legFootFocusFactor({
    camera: { position: { x: 28, y: -6 + h * 0.57, z: -40 } },
    target: { x: 0, y: -6 + h * 0.35, z: -40 },
    footPosition: foot,
    characterHeight: h,
  }), 0);

  // Looking away at another street object must NOT trigger shoe flares.
  assert.equal(legFootFocusFactor({
    camera: { position: { x: 14, y: -6 + 2.5, z: -34 } },
    target: { x: 14, y: -6 + 2.0, z: -40 },
    footPosition: foot,
    characterHeight: h,
  }), 0);

  const playerSrc = fs.readFileSync('public/episode-one/idia-player.js', 'utf8');
  assert.match(playerSrc, /shoeMeshes/);
  assert.match(playerSrc, /legFootFocusFactor/);
  assert.match(playerSrc, /shoeGlints/);
});

test('partitionJewelryMeshes separates earrings and necklaces across visuals and SB² accessory rigs', () => {
  const { partitionJewelryMeshes } = vm.runInNewContext(
    source.replaceAll('export function', 'function') + '\n({ partitionJewelryMeshes })',
  );
  const earL = { name: 'ear_left', isMesh: true };
  const earR = { name: 'earring_2', isMesh: true };
  const neck = { name: 'necklace.001', isMesh: true };
  const modelDotNeck = { name: 'model.002', isMesh: true };
  const modelSanitizedNeck = { name: 'model002', isMesh: true };
  const otherModel = { name: 'model.001', isMesh: true };
  const neckline = { name: 'neckline', isMesh: true };
  const boneNeck = { isMesh: true, parent: { name: 'neck', isBone: true } };
  const visual = { traverseVisible: fn => [earL, earR, neck, modelDotNeck, modelSanitizedNeck, otherModel, neckline, boneNeck].forEach(fn) };

  const fromVisual = partitionJewelryMeshes({ variant: 'B', visual });
  assert.deepEqual([...fromVisual.earrings], [earL, earR]);
  assert.deepEqual([...fromVisual.necklace], [neck, modelDotNeck, modelSanitizedNeck]);
  assert.deepEqual([...fromVisual.all], [earL, earR, neck, modelDotNeck, modelSanitizedNeck]);

  const builtInMeshes = new Map([
    ['earrings', [earL]],
    ['necklace', [modelDotNeck]],
  ]);
  const fromRig = partitionJewelryMeshes({ builtInMeshes });
  assert.deepEqual([...fromRig.earrings], [earL]);
  assert.deepEqual([...fromRig.necklace], [modelDotNeck]);
});

test('Society members receive distinct, non-monotonous earring and necklace star flare profiles', () => {
  const { getSb2MemberGlintProfile } = vm.runInNewContext(
    source.replaceAll('export function', 'function') + '\n({ getSb2MemberGlintProfile })',
  );
  const memberIds = ['sb2-2', 'sb2-3', 'sb2-4', 'sb2-7'];
  const profiles = memberIds.map(id => getSb2MemberGlintProfile(id));

  // Every Society member must sparkle on both earrings and necklaces.
  for (const profile of profiles) {
    const earSlots = profile.slots.filter(s => s.kind === 'earrings');
    const neckSlots = profile.slots.filter(s => s.kind === 'necklace');
    assert.ok(earSlots.length >= 2, `${profile.id} should have earring flare slots`);
    assert.ok(neckSlots.length >= 1, `${profile.id} should have necklace flare slots`);
  }

  // Flare counts across the four Society members must all be distinct (non-monotonous).
  const counts = new Set(profiles.map(p => p.slots.length));
  assert.equal(counts.size, memberIds.length, 'Expected unique star flare counts per Society member');

  // Extraction motorcycle pair ($PENDA sb2-2 and CA$H sb2-3) must visibly contrast in count, zones, and cadence.
  const penda = profiles[0];
  const cash = profiles[1];
  assert.notEqual(penda.slots.length, cash.slots.length);
  assert.notEqual(penda.slots[0].zone, cash.slots[0].zone);
  assert.notEqual(penda.burstIntervalMin, cash.burstIntervalMin);
  assert.notEqual(Math.sign(penda.spinRate), Math.sign(cash.spinRate));

  // Venus also includes dedicated necklace and earring slots.
  const venus = getSb2MemberGlintProfile('sb2-venus');
  assert.ok(venus.slots.some(s => s.kind === 'earrings'));
  assert.ok(venus.slots.some(s => s.kind === 'necklace'));
});

test('spatial jewelry zones target distinct regions and multiple members share one star texture safely', () => {
  const ctx = {
    createRadialGradient: () => ({ addColorStop() {} }),
    createLinearGradient: () => ({ addColorStop() {} }),
    fillRect() {}, translate() {}, rotate() {}, beginPath() {}, moveTo() {}, lineTo() {}, closePath() {}, fill() {},
  };
  const fakeDocument = { createElement: () => ({ width: 0, height: 0, getContext: () => ctx }) };
  let texturesCreated = 0;
  let texturesDisposed = 0;
  class Vector3 {
    constructor(x = 0, y = 0, z = 0) { this.x = x; this.y = y; this.z = z; }
    set(x, y, z) { this.x = x; this.y = y; this.z = z; return this; }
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
  class CanvasTexture {
    constructor() { texturesCreated += 1; }
    dispose() { texturesDisposed += 1; }
  }
  const THREE = {
    SRGBColorSpace: 'srgb',
    AdditiveBlending: 'additive',
    CanvasTexture,
    Group,
    Vector3,
    SpriteMaterial,
    Sprite,
  };
  const { createIdiaMetalGlints, buildJewelryGlintSlots, getSb2MemberGlintProfile } = vm.runInNewContext(
    source.replaceAll('export function', 'function') + '\n({ createIdiaMetalGlints, buildJewelryGlintSlots, getSb2MemberGlintProfile })',
    { document: fakeDocument },
  );

  // Two-sided earring coordinates (left x=-1, right x=+1) and wide necklace (left/center/right).
  const makeMesh = (name, coords) => ({
    name,
    isMesh: true,
    geometry: {
      attributes: {
        position: {
          count: coords.length,
          getX: i => coords[i][0],
          getY: i => coords[i][1],
          getZ: i => coords[i][2],
        },
      },
    },
    getVertexPosition(i, out) { out.set(coords[i][0], coords[i][1], coords[i][2]); },
    localToWorld(v) { return v; },
  });

  const earMesh = makeMesh('ear', [
    [-1.0, 1.0, 0], // left-outer upper
    [-0.9, 0.0, 0], // left-outer lower
    [0.9, 0.0, 0],  // right-outer lower
    [1.0, 1.0, 0],  // right-outer upper
  ]);
  const neckMesh = makeMesh('neck', [
    [-1.0, 1.0, 0.4], // left collarbone
    [0.0, 0.0, 0.5],  // center pendant-drop
    [1.0, 1.0, 0.4],  // right collarbone
  ]);

  const jewelry = { earrings: [earMesh], necklace: [neckMesh], all: [earMesh, neckMesh] };
  const rootA = new Group();
  const rootB = new Group();
  const pendaProfile = getSb2MemberGlintProfile('sb2-2');
  const cashProfile = getSb2MemberGlintProfile('sb2-3');

  const glintsA = createIdiaMetalGlints({
    THREE, root: rootA, meshes: jewelry.all, slots: buildJewelryGlintSlots(jewelry, pendaProfile),
    minSize: 10, sizeVariation: 2, wakeCount: 2, wakeStagger: 0, random: () => 0,
  });
  const glintsB = createIdiaMetalGlints({
    THREE, root: rootB, meshes: jewelry.all, slots: buildJewelryGlintSlots(jewelry, cashProfile),
    minSize: 10, sizeVariation: 2, wakeCount: 2, wakeStagger: 0, random: () => 0,
  });

  // Both members must share a single pre-baked star texture.
  assert.equal(texturesCreated, 1);
  assert.equal(glintsA.count, pendaProfile.slots.length);
  assert.equal(glintsB.count, cashProfile.slots.length);

  glintsA.update(0.2, 0.9, { r: 1, g: 0.95, b: 0.9 });
  glintsB.update(0.2, 0.9, { r: 1, g: 0.95, b: 0.9 });

  // $PENDA wakes left-outer earring (x < 0) + pendant-drop necklace (x = 0, y = 0).
  const litA = rootA.children[0].children.filter(s => s.visible);
  assert.ok(litA.some(s => s.position.x < -0.5), 'Expected $PENDA left-outer earring flare');
  assert.ok(litA.some(s => Math.abs(s.position.x) < 0.1 && s.position.y === 0), 'Expected $PENDA pendant-drop necklace flare');

  // CA$H wakes right-outer earring (x > 0) + pendant-drop necklace (x = 0, y = 0).
  const litB = rootB.children[0].children.filter(s => s.visible);
  assert.ok(litB.some(s => s.position.x > 0.5), 'Expected CA$H right-outer earring flare');
  assert.ok(litB.some(s => Math.abs(s.position.x) < 0.1 && s.position.y === 0), 'Expected CA$H pendant-drop necklace flare');

  // Disposing one member must NOT destroy the shared star texture used by other members.
  glintsA.dispose();
  assert.equal(texturesDisposed, 0);
  glintsB.dispose();
});

test('SB² characters and episode-one wire motorcycle rider glints even while ride pose is active', () => {
  const sb2Src = fs.readFileSync('public/episode-one/sb2-characters.js', 'utf8');
  const episodeSrc = fs.readFileSync('public/episode-one.js', 'utf8');
  assert.match(sb2Src, /updateJewelryGlints\(dt,\s*prepared\)/);
  assert.match(sb2Src, /getSb2MemberGlintProfile\(memberId\)/);
  assert.doesNotMatch(sb2Src, /if \(!active \|\| !root\.visible \|\| restoreRidePose\) return;/);
  assert.match(episodeSrc, /if \(extractionRidersReady\) extractionRiderEnsemble\?\.update\?\.\(delta\);/);
  assert.match(episodeSrc, /departure\.ensemble\?\.update\?\.\(delta\);/);
});

test('runway paces the title/loading walker and applies constant-width varying-length star flares with transparentCanvas blending', () => {
  const runwaySrc = fs.readFileSync('public/episode-one/runway.js', 'utf8');
  assert.match(runwaySrc, /WALK_SPEED_SCALE\s*=\s*1\b/);
  assert.match(runwaySrc, /player\.mixer\.update\(dt \* \(exit \? EXIT_SPEED_SCALE : WALK_SPEED_SCALE\)\)/);
  assert.match(runwaySrc, /getSb2MemberGlintProfile\('sb2-venus'\)/);
  assert.match(runwaySrc, /getSharedStarGlintLengthTextures\(THREE\)/);
  assert.match(runwaySrc, /preserveRayWidth:\s*true/);
  assert.match(runwaySrc, /transparentCanvas:\s*true/);

  const drawnLengths = [];
  const drawnWidths = [];
  const fakeCtx = {
    createRadialGradient: () => ({ addColorStop() {} }),
    createLinearGradient: (x0, _y0, x1) => {
      drawnLengths.push(Math.round(Math.abs(x1 - x0) / 2));
      return { addColorStop() {} };
    },
    fillRect() {}, translate() {}, rotate() {}, beginPath() {}, moveTo() {},
    lineTo(_x, y) { if (y > 0) drawnWidths.push(y); },
    closePath() {}, fill() {},
  };
  const fakeDocument = { createElement: () => ({ width: 0, height: 0, getContext: () => fakeCtx }) };
  class Vector3 { constructor(x = 0, y = 0, z = 0) { this.x = x; this.y = y; this.z = z; } set(x, y, z) { this.x = x; this.y = y; this.z = z; return this; } copy(v) { return this.set(v.x, v.y, v.z); } setScalar(s) { return this.set(s, s, s); } }
  class Group { constructor() { this.children = []; this.visible = true; } add(c) { this.children.push(c); } remove(c) { this.children = this.children.filter(x => x !== c); } updateMatrixWorld() {} worldToLocal(v) { return v; } }
  class SpriteMaterial { constructor(opts) { Object.assign(this, opts); this.color = { setRGB() {} }; } dispose() {} }
  class Sprite { constructor(material) { this.material = material; this.layers = { enable() {} }; this.position = new Vector3(); this.scale = new Vector3(1, 1, 1); this.visible = false; } }
  class CanvasTexture {}
  const THREE = {
    SRGBColorSpace: 'srgb', AdditiveBlending: 'additive', CustomBlending: 'custom',
    AddEquation: 'add', SrcAlphaFactor: 'srcAlpha', OneFactor: 'one',
    CanvasTexture, Group, Vector3, SpriteMaterial, Sprite,
  };
  const { createIdiaMetalGlints, getSharedStarGlintLengthTextures } = vm.runInNewContext(
    source.replaceAll('export function', 'function') + '\n({ createIdiaMetalGlints, getSharedStarGlintLengthTextures })',
    { document: fakeDocument },
  );
  const textures = getSharedStarGlintLengthTextures(THREE);
  assert.ok(textures.length >= 5, 'Expected multiple varying-length star flare textures');
  assert.ok(new Set(drawnLengths).size >= 5, 'Expected distinct ray lengths across the texture bank');
  assert.deepEqual([...new Set(drawnWidths)].sort((a, b) => a - b), [0.55, 0.7, 1.5], 'All star variants must maintain identical ray thickness');

  const root = new Group();
  const shoe = {
    isMesh: true,
    geometry: { attributes: { position: { count: 1, getX: () => 0, getY: () => 0 } } },
    getVertexPosition: (_, out) => out.set(0, 0, 0),
    localToWorld: v => v,
  };
  let seq = 0;
  const glints = createIdiaMetalGlints({
    THREE,
    root,
    meshes: [shoe],
    count: 6,
    minSize: 12,
    sizeVariation: 6,
    sizePulse: 0.3,
    wakeCount: 6,
    wakeStagger: 0,
    transparentCanvas: true,
    preserveRayWidth: true,
    textures,
    random: () => ((seq++ % 6) / 6),
  });
  glints.update(0.25, 1.1, null);
  const lit = root.children[0].children.filter(s => s.visible);
  assert.equal(lit.length, 6);
  const mat = lit[0].material;
  assert.equal(mat.blending, 'custom');
  assert.equal(mat.blendSrc, 'srcAlpha');
  assert.equal(mat.blendDst, 'one');
  assert.equal(mat.blendSrcAlpha, 'one');
  assert.equal(mat.blendDstAlpha, 'one');
  assert.ok(lit.every(s => s.scale.x === 12 && s.scale.y === 12), 'Expected uniform sprite scale so every ray keeps identical width');
  assert.ok(new Set(lit.map(s => s.material.map)).size >= 3, 'Expected multiple ray-length textures active simultaneously');
  glints.dispose();
});



