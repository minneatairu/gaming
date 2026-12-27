const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const ts = require('typescript');
const React = require('react');
const { renderToStaticMarkup } = require('react-dom/server');

class Vec3 {
  constructor(x = 0, y = 0, z = 0) {
    this.x = x;
    this.y = y;
    this.z = z;
  }
  set(x, y, z) { this.x = x; this.y = y; this.z = z; return this; }
  clone() { return new Vec3(this.x, this.y, this.z); }
  copy(other) { this.x = other.x; this.y = other.y; this.z = other.z; return this; }
  lerp(other, t) {
    this.x += (other.x - this.x) * t;
    this.y += (other.y - this.y) * t;
    this.z += (other.z - this.z) * t;
    return this;
  }
  lerpVectors(a, b, t) {
    this.x = a.x + (b.x - a.x) * t;
    this.y = a.y + (b.y - a.y) * t;
    this.z = a.z + (b.z - a.z) * t;
    return this;
  }
  distanceTo(other) {
    return Math.hypot(this.x - other.x, this.y - other.y, this.z - other.z);
  }
}

class LayersStub {
  constructor() { this.mask = 1; }
  set(channel) { this.mask = 1 << channel; }
  enable(channel) { this.mask |= (1 << channel); }
  disable(channel) { this.mask &= ~(1 << channel); }
  isEnabled(channel) { return Boolean(this.mask & (1 << channel)); }
}

class Object3DStub {
  constructor(name = '') {
    this.name = name;
    this.position = new Vec3();
    this.rotation = { x: 0, y: 0, z: 0 };
    this.visible = true;
    this.children = [];
    this.parent = null;
    this.layers = new LayersStub();
  }
  add(...items) {
    for (const item of items) {
      item.parent = this;
      this.children.push(item);
    }
  }
  remove(...items) {
    for (const item of items) {
      this.children = this.children.filter(c => c !== item);
      if (item.parent === this) item.parent = null;
    }
  }
  traverse(fn) {
    fn(this);
    for (const child of this.children) child.traverse(fn);
  }
  updateMatrixWorld() {}
  updateWorldMatrix() {}
  getWorldPosition(out = new Vec3()) { return out.copy(this.position); }
}

function makeThreePortraitStub() {
  class LightStub extends Object3DStub {
    constructor() {
      super('light');
      this.isLight = true;
      this.target = new Object3DStub('light-target');
    }
  }
  return {
    Vector3: Vec3,
    Vector4: class {
      constructor(x = 0, y = 0, z = 0, w = 0) { this.x = x; this.y = y; this.z = z; this.w = w; }
      set(x, y, z, w) { this.x = x; this.y = y; this.z = z; this.w = w; return this; }
      copy(o) { return this.set(o.x, o.y, o.z, o.w); }
    },
    Color: class {
      constructor(hex = 0) { this.hex = hex; }
      copy(o) { this.hex = o.hex; return this; }
    },
    Box3: class {
      constructor() {
        this.min = new Vec3(Infinity, Infinity, Infinity);
        this.max = new Vec3(-Infinity, -Infinity, -Infinity);
      }
      setFromObject(obj) {
        const p = obj.position ?? new Vec3();
        this.min.set(p.x - 1.8, p.y, p.z - 1.2);
        this.max.set(p.x + 1.8, p.y + 10.6, p.z + 1.2);
        return this;
      }
      isEmpty() { return false; }
      getCenter(out = new Vec3()) {
        return out.set((this.min.x + this.max.x) * 0.5, (this.min.y + this.max.y) * 0.5, (this.min.z + this.max.z) * 0.5);
      }
      getSize(out = new Vec3()) {
        return out.set(this.max.x - this.min.x, this.max.y - this.min.y, this.max.z - this.min.z);
      }
    },
    Group: class extends Object3DStub {},
    PerspectiveCamera: class extends Object3DStub {
      constructor(fov, aspect) {
        super('camera');
        this.fov = fov;
        this.aspect = aspect;
      }
      lookAt() {}
      updateProjectionMatrix() {}
    },
    HemisphereLight: LightStub,
    DirectionalLight: LightStub,
    SphereGeometry: class { dispose() {} },
    MeshStandardMaterial: class { dispose() {} },
    Mesh: class extends Object3DStub {
      constructor(geometry, material) {
        super('mesh');
        this.isMesh = true;
        this.geometry = geometry;
        this.material = material;
      }
    },
  };
}

function loadTs(file, imports = {}) {
  const mod = { exports: {} };
  const code = ts.transpileModule(fs.readFileSync(file, 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020, jsx: ts.JsxEmit.ReactJSX },
  }).outputText;
  vm.runInNewContext(code, {
    module: mod,
    exports: mod.exports,
    require: name => imports[name] ?? require(name),
  });
  return mod.exports;
}

test('Shots 4 & 5 stage a continuous clockwise ceremonial procession around Venus with ground-level Shot 4 leg framing, elevated oblique wide Shot 5 reveal, and immediate deactivation after Shot 5', async () => {
  const {
    createIntroCinematic,
    SISTERHOOD_FORMATION_SLOTS,
    SISTERHOOD_PROCESSION_CONFIG,
    DEFAULT_SISTERHOOD_CINEMATIC_CONFIG,
    resolveSisterhoodStage,
    computeProcessionSlotTransform,
  } = await import('../public/episode-one/intro-cinematic.js');

  // Verify circular formation geometry: Venus centered, 6 Sisterhood members evenly spaced at 60° intervals, staggered walk phases.
  assert.equal(SISTERHOOD_FORMATION_SLOTS.length, 7);
  assert.equal(SISTERHOOD_FORMATION_SLOTS[0].memberId, 'sb2-venus');
  assert.equal(SISTERHOOD_FORMATION_SLOTS[0].isCenter, true);
  assert.equal(SISTERHOOD_FORMATION_SLOTS[0].offsetX, 0);
  assert.equal(SISTERHOOD_FORMATION_SLOTS[0].offsetZ, 0);

  const walkers = SISTERHOOD_FORMATION_SLOTS.slice(1);
  assert.equal(walkers.length, 6, 'six Sisterhood members must orbit Venus');
  const expectedRadius = SISTERHOOD_PROCESSION_CONFIG.radius;
  const expectedStep = (Math.PI * 2) / 6;
  for (let i = 0; i < walkers.length; i++) {
    const slot = walkers[i];
    assert.equal(slot.animation, 'walk');
    const r = Math.hypot(slot.offsetX, slot.offsetZ);
    assert.ok(Math.abs(r - expectedRadius) < 0.01, `${slot.memberId} must lie on radius ${expectedRadius}, got ${r}`);
    const next = walkers[(i + 1) % walkers.length];
    const diff = ((next.baseAngle - slot.baseAngle) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2);
    assert.ok(Math.abs(diff - expectedStep) < 1e-4, 'adjacent Sisterhood members must be spaced evenly at 60°');
  }
  const uniqueWalkPhases = new Set(walkers.map(s => s.phaseOffset));
  assert.equal(uniqueWalkPhases.size, 6, 'all 6 walking members must have distinct staggered walk phase offsets');

  // Verify clockwise motion (viewed from +Y) and tangential orientation along the circular path.
  const testStage = { anchor: { x: 0, y: -6, z: -44 }, facingYaw: 0 };
  const t0 = computeProcessionSlotTransform({ stage: testStage, slot: walkers[0], processionTime: 0, ground: -6 });
  const t1 = computeProcessionSlotTransform({ stage: testStage, slot: walkers[0], processionTime: 0.25, ground: -6 });
  const rx = t0.wx - testStage.anchor.x;
  const rz = t0.wz - testStage.anchor.z;
  const vx = (t1.wx - t0.wx) / 0.25;
  const vz = (t1.wz - t0.wz) / 0.25;
  const crossY = rz * vx - rx * vz;
  assert.ok(crossY < 0, `procession must move clockwise when viewed from above (+Y), got crossY=${crossY}`);
  const speed = Math.hypot(vx, vz);
  const faceDot = (Math.sin(t0.yaw) * vx + Math.cos(t0.yaw) * vz) / speed;
  assert.ok(faceDot > 0.99, `walking character must face tangentially along direction of travel (dot=${faceDot})`);

  // Verify stage & camera coordinates are configurable for future Unconditional Cathedral relocation.
  const customStage = resolveSisterhoodStage({
    street: { elevation: () => 0.5 },
    ground: -6,
    cathedralAnchor: { x: 18, z: -120, facingYaw: Math.PI * 0.25 },
  });
  assert.equal(customStage.hasCathedral, true);
  assert.equal(customStage.anchor.x, 18);
  assert.equal(customStage.anchor.z, -120);
  assert.equal(customStage.facingYaw, Math.PI * 0.25);
  assert.ok(DEFAULT_SISTERHOOD_CINEMATIC_CONFIG.shot4.fov < DEFAULT_SISTERHOOD_CINEMATIC_CONFIG.shot5.fov);

  // Build mock SB² ensemble mirroring Phase 4B.1 API.
  const npcIds = ['sb2-2', 'sb2-3', 'sb2-4', 'sb2-5', 'sb2-6', 'sb2-7'];
  let ensureCalls = 0;
  let updateCalls = 0;
  let deactivateAllCalls = 0;
  const members = new Map(npcIds.map(id => {
    const state = {
      id,
      active: false,
      loadedForms: ['B'],
      position: new Vec3(),
      yaw: 0,
      animation: null,
      phaseOffset: null,
      timeScale: null,
      setAnimationCalls: 0,
      setPosition(x, y, z) { this.position.set(x, y, z); },
      setRotationY(yaw) { this.yaw = yaw; },
      setActive(v) { this.active = Boolean(v); },
      setAnimation(mode, opts = {}) {
        this.setAnimationCalls += 1;
        this.animation = mode;
        this.phaseOffset = opts.phaseOffset;
        this.timeScale = opts.timeScale;
      },
      update() {},
    };
    return [id, state];
  }));

  const sisterhoodEnsemble = {
    getMember: id => members.get(id) || null,
    ensureMembers: async () => { ensureCalls += 1; return [...members.values()]; },
    update: dt => { if (dt > 0) updateCalls += 1; },
    deactivateAll: () => {
      deactivateAllCalls += 1;
      for (const m of members.values()) m.active = false;
    },
    getActiveCount: () => [...members.values()].filter(m => m.active).length,
  };

  const THREE = makeThreePortraitStub();
  const camera = {
    position: new Vec3(),
    fov: 50,
    lookAt() {},
    updateProjectionMatrix() {},
    updateMatrixWorld() {},
    clearViewOffset() {},
  };
  const controls = { target: new Vec3(), enabled: true };
  let lastVenusPose = null;
  const player = {
    height: 11,
    walkSpeed: 8.6,
    visibleModel: { position: new Vec3(), rotation: { y: 0 } },
    clearInput() {},
    relocate() {},
    poseForCinematic(pos, yaw, dt, visible, walking) {
      lastVenusPose = { pos: pos.clone(), yaw, visible, walking };
    },
    facePosition(out = new Vec3()) { return out.set(0, 3.2, -44); },
  };
  const street = {
    scale: 6.5,
    entranceZ: -11,
    pickupPositions: [[14, -120]],
    elevation: () => 0,
    cinematicCamera: () => 1,
    cinematicAvoidVehicle: p => p,
    setCinematicSightline() {},
    spawn: () => ({ x: 0, z: -11 }),
  };

  function projectToCamera(worldPoint, aspect = 16 / 9) {
    const cam = camera.position;
    const target = controls.target;
    const dx = target.x - cam.x;
    const dy = target.y - cam.y;
    const dz = target.z - cam.z;
    const horizontal = Math.hypot(dx, dz);
    const length = Math.hypot(horizontal, dy);
    const forward = { x: dx / length, y: dy / length, z: dz / length };
    const right = { x: -dz / horizontal, y: 0, z: dx / horizontal };
    const up = { x: -dx * dy / (horizontal * length), y: horizontal / length, z: -dz * dy / (horizontal * length) };
    const tanHalfFov = Math.tan(camera.fov * Math.PI / 360);
    const x = worldPoint.x - cam.x;
    const y = worldPoint.y - cam.y;
    const z = worldPoint.z - cam.z;
    const depth = x * forward.x + y * forward.y + z * forward.z;
    const ndcX = (x * right.x + y * right.y + z * right.z) / (depth * tanHalfFov * aspect);
    const ndcY = (x * up.x + y * up.y + z * up.z) / (depth * tanHalfFov);
    return { depth, ndcX, ndcY };
  }

  let stagedCallbackCount = 0;
  const cinema = createIntroCinematic({
    THREE,
    world: { add() {}, remove() {} },
    camera,
    controls,
    street,
    player,
    sisterhoodEnsemble,
    onSisterhoodStaged: () => { stagedCallbackCount += 1; },
    ground: -6,
  });

  // Shots 1–3: ensemble prewarms clones offscreen and ZERO NPCs are active.
  cinema.start();
  assert.equal(ensureCalls, 1, 'ensemble should prewarm once on cinematic start');
  assert.equal(sisterhoodEnsemble.getActiveCount(), 0, 'Shot 1 must have 0 active NPCs');
  for (let i = 0; i < 180; i++) cinema.update(0.1); // t = 18.0 (still Shot 3)
  assert.equal(cinema.shot, 3);
  assert.equal(sisterhoodEnsemble.getActiveCount(), 0, 'Shots 1–3 must keep all 6 NPCs inactive');

  // Shot 4: all 6 NPCs activate synchronously in clockwise circular walk around stationary Venus;
  // camera sits close to street level framing walking legs/feet while concealing upper bodies & Venus.
  for (let i = 0; i < 6; i++) cinema.update(0.1); // t = 18.6 (early Shot 4)
  assert.equal(cinema.shot, 4);
  assert.equal(sisterhoodEnsemble.getActiveCount(), 6, 'all 6 additional SB² members must be active in Shot 4');
  assert.equal(stagedCallbackCount, 1, 'onSisterhoodStaged should trigger portrait caching once');
  assert.equal(lastVenusPose.pos.x, 0, 'Venus must remain stationary at the center in Shot 4');
  assert.equal(lastVenusPose.walking, false, 'Venus must remain stationary with idle animation at center');

  const shot4VenusPos = lastVenusPose.pos.clone();
  const shot4EarlyPositions = new Map();
  const shot4Phases = new Set();
  for (const id of npcIds) {
    const m = members.get(id);
    assert.equal(m.animation, 'walk', `${id} must play walking animation around Venus`);
    assert.ok(m.timeScale > 0.35 && m.timeScale < 0.8, `${id} should walk at a slow, deliberate pace`);
    shot4Phases.add(m.phaseOffset);
    shot4EarlyPositions.set(id, m.position.clone());
    const distFromVenus = Math.hypot(m.position.x - shot4VenusPos.x, m.position.z - shot4VenusPos.z);
    assert.ok(Math.abs(distFromVenus - expectedRadius) < 0.05, `${id} must maintain consistent radius from Venus`);
  }
  assert.equal(shot4Phases.size, 6, 'all 6 NPC members must have distinct walking phase offsets');

  const shot4CamPos = camera.position.clone();
  const shot4Fov = camera.fov;
  assert.ok(shot4CamPos.y < shot4VenusPos.y + player.height * 0.22, 'Shot 4 camera must be close to street level');
  assert.ok(shot4Fov <= 30, 'Shot 4 should use tight ground-level framing to conceal upper bodies and formation');

  // Verify Shot 4 conceals Venus & upper bodies while showing foreground walking feet/legs.
  const venusProjShot4 = projectToCamera(new Vec3(shot4VenusPos.x, shot4VenusPos.y + player.height * 0.5, shot4VenusPos.z));
  assert.ok(Math.abs(venusProjShot4.ndcX) > 1.0, `Shot 4 must conceal Venus outside the frame (ndcX=${venusProjShot4.ndcX.toFixed(2)})`);
  let foregroundFeetVisible = 0;
  for (const m of members.values()) {
    const feetProj = projectToCamera(new Vec3(m.position.x, m.position.y + 0.3, m.position.z));
    const headProj = projectToCamera(new Vec3(m.position.x, m.position.y + player.height * 0.85, m.position.z));
    if (feetProj.depth > 5 && feetProj.depth < 24 && Math.abs(feetProj.ndcX) < 0.95 && Math.abs(feetProj.ndcY) < 0.82) {
      foregroundFeetVisible += 1;
      assert.ok(headProj.ndcY > 0.82, `Shot 4 must conceal upper bodies of foreground walkers (head ndcY=${headProj.ndcY.toFixed(2)})`);
    }
  }
  assert.ok(foregroundFeetVisible >= 1, 'Shot 4 must visibly frame foreground Sisterhood legs and feet');

  // Advance to the end of Shot 4 (t = 24.3, one frame before Shot 5 hard cut) and confirm continuous clockwise progress.
  for (let i = 0; i < 57; i++) cinema.update(0.1); // t = 24.3 (last step of Shot 4)
  assert.equal(cinema.shot, 4);
  const preCutPositions = new Map();
  for (const id of npcIds) {
    const m = members.get(id);
    preCutPositions.set(id, m.position.clone());
    assert.ok(m.position.distanceTo(shot4EarlyPositions.get(id)) > 5.0, `${id} must walk continuously throughout Shot 4`);
  }

  // Reproduce a street collision clamp in Shot 5 to ensure wide-angle framing still shows all 7 characters.
  street.cinematicCamera = () => 0.42;

  // Hard cut into Shot 5 (t = 24.4 -> 24.5): continuous positions & animations (zero reset), elevated oblique wide reveal.
  cinema.update(0.1); // t = 24.4 (Shot 5 entry frame)
  assert.equal(cinema.shot, 5);
  assert.equal(sisterhoodEnsemble.getActiveCount(), 6, 'all 6 additional SB² members must remain active in Shot 5');
  assert.equal(stagedCallbackCount, 1, 'Shot 4 -> Shot 5 must not re-stage the Sisterhood');
  assert.ok(lastVenusPose.pos.distanceTo(shot4VenusPos) < 1e-4, 'Venus must remain stationary at the center across Shot 4 -> Shot 5');
  assert.equal(lastVenusPose.walking, false);

  const expectedStepArc = expectedRadius * SISTERHOOD_PROCESSION_CONFIG.angularSpeed * 0.1;
  for (const id of npcIds) {
    const m = members.get(id);
    assert.equal(m.setAnimationCalls, 1, `${id} walking animation must NOT reset between Shot 4 and Shot 5`);
    const cutDelta = m.position.distanceTo(preCutPositions.get(id));
    assert.ok(
      Math.abs(cutDelta - expectedStepArc) < 0.08,
      `${id} position must continue smoothly across the Shot 4 -> Shot 5 cut (delta=${cutDelta.toFixed(3)}, expected=${expectedStepArc.toFixed(3)})`,
    );
  }

  const shot5StartCam = camera.position.clone();
  const shot5StartAngle = Math.atan2(shot5StartCam.x - lastVenusPose.pos.x, shot5StartCam.z - lastVenusPose.pos.z);
  assert.ok(shot5StartCam.y > shot4VenusPos.y + player.height * 1.15, 'Shot 5 must hard-cut to an elevated camera');
  assert.ok(Math.abs(shot5StartCam.x) > 4.0, 'Shot 5 must frame the formation from an oblique angle');
  assert.ok(camera.fov > shot4Fov + 20, 'Shot 5 must widen dramatically compared to Shot 4 ground-level view');

  // Verify ALL SEVEN characters (feet to heads) stay visible inside the frame while the camera gradually orbits counter-clockwise.
  function assertAllSevenVisible() {
    for (const pos of [lastVenusPose.pos, ...[...members.values()].map(m => m.position)]) {
      for (const height of [0, player.height]) {
        const proj = projectToCamera(new Vec3(pos.x, pos.y + height, pos.z));
        assert.ok(proj.depth > 0 && Math.abs(proj.ndcY) < 0.9 && Math.abs(proj.ndcX) < 0.95,
          `all 7 characters (feet & heads) must stay inside Shot 5 frame (depth=${proj.depth.toFixed(1)}, x=${proj.ndcX.toFixed(2)}, y=${proj.ndcY.toFixed(2)})`);
      }
    }
  }
  assertAllSevenVisible();
  let prevOrbitAngle = shot5StartAngle;
  for (let i = 0; i < 44; i++) {
    cinema.update(0.1); // t = 28.8 (late Shot 5)
    assertAllSevenVisible();
    const curAngle = Math.atan2(camera.position.x - lastVenusPose.pos.x, camera.position.z - lastVenusPose.pos.z);
    assert.ok(curAngle >= prevOrbitAngle - 1e-4, `Shot 5 camera must orbit smoothly counter-clockwise without reversing (prev=${prevOrbitAngle.toFixed(3)}, cur=${curAngle.toFixed(3)})`);
    prevOrbitAngle = curAngle;
  }
  const shot5EndAngle = Math.atan2(camera.position.x - lastVenusPose.pos.x, camera.position.z - lastVenusPose.pos.z);
  const totalOrbitSweep = shot5EndAngle - shot5StartAngle;
  assert.ok(totalOrbitSweep > 0.85, `Shot 5 camera must gradually orbit counter-clockwise opposite the group's clockwise walk (sweep=${totalOrbitSweep.toFixed(2)} rad)`);
  // Verify look-at target subtly leads in the forward clockwise tangent direction rather than staying rigidly frozen at center.
  const endTangentX = -Math.cos(shot5EndAngle);
  const endTangentZ = Math.sin(shot5EndAngle);
  const targetLeadDot =
    (controls.target.x - lastVenusPose.pos.x) * endTangentX +
    (controls.target.z - lastVenusPose.pos.z) * endTangentZ;
  assert.ok(targetLeadDot > 1.0, `Shot 5 look-at target should subtly lead the group's forward movement (leadDot=${targetLeadDot.toFixed(2)})`);
  assert.equal(cinema.shot, 5);
  for (const id of npcIds) {
    const m = members.get(id);
    const distFromVenus = Math.hypot(m.position.x - lastVenusPose.pos.x, m.position.z - lastVenusPose.pos.z);
    assert.ok(Math.abs(distFromVenus - expectedRadius) < 0.05, `${id} must stay at consistent circle radius through Shot 5`);
    assert.ok(m.position.distanceTo(preCutPositions.get(id)) > 5.0, `${id} must keep walking clockwise throughout Shot 5`);
  }
  assert.ok(updateCalls > 80, 'ensemble walk animations must update continuously during Shots 4 and 5');

  // Shot 6: all 6 additional SB² members are immediately deactivated.
  for (let i = 0; i < 20; i++) cinema.update(0.1); // t = 30.8 (Shot 6)
  assert.equal(cinema.shot, 6);
  assert.equal(sisterhoodEnsemble.getActiveCount(), 0, 'all 6 additional SB² members must be deactivated immediately after Shot 5');
  assert.ok(deactivateAllCalls >= 1);

  // Shot 7: Venus stands alone, 6 additional SB² members stay deactivated.
  for (let i = 0; i < 70; i++) cinema.update(0.1); // t = 37.8 (Shot 7 settled)
  assert.equal(cinema.shot, 7);
  assert.equal(sisterhoodEnsemble.getActiveCount(), 0, 'Shot 7 must keep all 6 NPC instances deactivated');
  assert.equal(lastVenusPose.visible, true);

  // Briefing (Shot 9) and Stop (gameplay): 6 additional SB² members stay deactivated.
  cinema.beginBriefing();
  assert.equal(sisterhoodEnsemble.getActiveCount(), 0, 'Shot 9 briefing must keep all 6 NPC instances deactivated');
  cinema.stop({ restoreGameplay: false });
  assert.equal(sisterhoodEnsemble.getActiveCount(), 0, 'gameplay must have 0 active SB² NPC instances');
});

test('SB² portrait cache renders 3D instances once, reuses cached data URLs without re-rendering, deactivates NPCs afterward, and invalidates Venus on customization', async () => {
  const {
    createSb2PortraitCache,
    computePortraitCameraFrame,
  } = await import('../public/episode-one/sb2-portraits.js');

  // Check editorial 3:4 portrait framing math
  const frame = computePortraitCameraFrame({
    centerX: 0,
    centerZ: -44,
    topY: 4.6,
    height: 10.6,
    facingYaw: 0,
  });
  assert.ok(frame.distance > 7 && frame.distance < 12, 'portrait camera should frame head + shoulders cleanly');
  assert.ok(frame.target.y < 4.6 && frame.target.y > 1.5, 'target should center on face & upper torso');

  const THREE = makeThreePortraitStub();
  const scene = new THREE.Group();
  scene.background = 'sky';
  scene.fog = 'fog';

  let renderCalls = 0;
  let mainFrameRestores = 0;
  const renderer = {
    domElement: { width: 1280, height: 720 },
    shadowMap: { enabled: true },
    autoClear: true,
    getPixelRatio: () => 1,
    getViewport: out => out.set(0, 0, 1280, 720),
    setViewport() {},
    getScissor: out => out.set(0, 0, 1280, 720),
    setScissor() {},
    getScissorTest: () => false,
    setScissorTest() {},
    getClearColor: out => out.copy({ hex: 0x111111 }),
    getClearAlpha: () => 1,
    setClearColor() {},
    clear() {},
    render() { renderCalls += 1; },
  };

  let styleSig = 'leopard|silver|default|earrings:1';
  const styleListeners = new Set();
  const venusStyle = {
    getSignature: () => styleSig,
    subscribe: fn => { styleListeners.add(fn); return () => styleListeners.delete(fn); },
  };

  const venusRoot = new THREE.Group();
  const venusMotion = new THREE.Group();
  const venusVisual = new THREE.Group();
  venusVisual.add(new THREE.Mesh({}, {}));
  venusMotion.add(venusVisual);
  venusRoot.add(venusMotion);
  // Even if Venus visual is temporarily hidden (e.g. during Shot 6), capture should succeed & restore visibility.
  venusVisual.visible = false;

  const idiaPlayer = {
    variant: 'B',
    height: 10.6,
    visibleModel: venusRoot,
    facePosition: out => out.set(0, 3.6, -44),
  };

  const npcIds = ['sb2-2', 'sb2-3', 'sb2-4', 'sb2-5', 'sb2-6', 'sb2-7'];
  const npcMap = new Map(npcIds.map(id => {
    const root = new THREE.Group();
    const visual = new THREE.Group();
    visual.add(new THREE.Mesh({}, {}));
    root.add(visual);
    return [id, {
      id,
      root,
      active: false,
      height: 10.6,
      ensureForm: async () => ({ visual }),
      setPosition(x, y, z) { root.position.set(x, y, z); },
      setRotationY(y) { root.rotation.y = y; },
      setActive(v) { this.active = Boolean(v); root.visible = this.active; },
      setAnimation() {},
      update() {},
      getHeadWorldPosition: out => out.set(0, 3.6, -44),
    }];
  }));

  const ensemble = {
    getMember: id => npcMap.get(id),
    ensureMembers: async () => [...npcMap.values()],
  };

  const colorRegistry = {
    get: id => ({ baseColor: `#${id.slice(-1)}00000`, spotColor: '#111111' }),
    subscribe: () => () => {},
  };

  let snapshotSeq = 0;
  const createCanvas = () => ({
    width: 240,
    height: 320,
    getContext: () => ({
      clearRect() {},
      createRadialGradient: () => ({ addColorStop() {} }),
      fillRect() {},
      drawImage() {},
    }),
    toDataURL: () => `data:image/webp;base64,PORTRAIT_${++snapshotSeq}`,
  });

  const portraitCache = createSb2PortraitCache({
    THREE,
    scene,
    renderer,
    idiaPlayer,
    ensemble,
    venusStyle,
    colorRegistry,
    renderMainFrame: () => { mainFrameRestores += 1; },
    createCanvas,
  });

  // First ensureAll renders all 7 members once, restores scene/NPC states, and caches results.
  const firstSnap = await portraitCache.ensureAll();
  assert.equal(Object.keys(firstSnap).length, 7, 'all 7 SB² portraits must be generated');
  assert.equal(renderCalls, 7, 'initial capture should render each of the 7 members exactly once');
  assert.equal(mainFrameRestores, 1, 'main frame should be redrawn after batch capture');
  assert.equal(venusVisual.visible, false, 'Venus prior visibility state must be restored');
  assert.equal(scene.background, 'sky', 'scene background must be restored');
  assert.equal(scene.fog, 'fog', 'scene fog must be restored');
  for (const m of npcMap.values()) {
    assert.equal(m.active, false, `${m.id} must be deactivated immediately after portrait capture`);
  }

  // Second ensureAll hits cache with ZERO additional renders.
  const secondSnap = await portraitCache.ensureAll();
  assert.deepEqual(secondSnap, firstSnap);
  assert.equal(renderCalls, 7, 'cached portraits must be reused without continuous re-rendering');

  // Customizing Venus invalidates & re-renders ONLY Venus, keeping SB²-2..SB²-7 cached.
  styleSig = 'snow|gold|default|earrings:1';
  for (const fn of styleListeners) fn({ signature: styleSig });
  const thirdSnap = await portraitCache.ensureAll();
  assert.equal(renderCalls, 8, 'customizing Venus should re-render only Venus (1 render, not 7)');
  assert.notEqual(thirdSnap['sb2-venus'], firstSnap['sb2-venus'], 'Venus portrait must refresh after customization');
  for (const id of npcIds) {
    assert.equal(thirdSnap[id], firstSnap[id], `${id} portrait must stay cached when only Venus changes`);
  }
  portraitCache.dispose();
});

test('Shot 8 MissionBriefing renders cached 3D SB² portrait images in permanent order while preserving #E9B5CB illumination, dimming, and labels', () => {
  const sisterhood = loadTs('lib/sisterhood.ts');
  const funding = loadTs('app/one/funding.ts');
  const sisterhoodContext = loadTs('app/one/SisterhoodMissionContext.tsx', { '@/lib/sisterhood': sisterhood });
  const sisterhoodPortrait = loadTs('app/one/SisterhoodPortrait.tsx', { '@/lib/sisterhood': sisterhood });
  const gameButton = loadTs('components/GameButton.tsx', {});
  const usernameMod = loadTs('app/one/username.ts');
  const playerUsernameMod = loadTs('app/one/PlayerUsername.tsx', { './username': usernameMod });
  const MissionBriefing = loadTs('app/one/MissionBriefing.tsx', {
    '@/components/GameButton': gameButton,
    '@/lib/sisterhood': sisterhood,
    './counterAudio': { playMoneyCounterTick() {}, playMoneyCounterComplete() {} },
    './funding': funding,
    './SisterhoodMissionContext': sisterhoodContext,
    './PlayerUsername': playerUsernameMod,
    './username': usernameMod,
    './SisterhoodPortrait': sisterhoodPortrait,
    './missionHints': loadTs('app/one/missionHints.ts'),
  }).default;

  const mockPortraits = Object.fromEntries(
    sisterhood.SISTERHOOD_MEMBERS.map((m, idx) => [m.id, `data:image/webp;base64,SB2_RENDER_${idx + 1}`]),
  );
  const mission = sisterhood.createSisterhoodMission({ beneficiaryIds: ['sb2-venus', 'sb2-3', 'sb2-6'] });

  const html = renderToStaticMarkup(
    React.createElement(
      sisterhoodContext.SisterhoodMissionContext.Provider,
      { value: mission },
      React.createElement(MissionBriefing, {
        cinematic: true,
        reduced: true,
        initialShot: 8,
        playerCount: 19,
        mission,
        portraits: mockPortraits,
      }),
    ),
  );

  // All 7 cached 3D portrait images appear in permanent order with zero SVG placeholders left.
  assert.equal((html.match(/sb2-portrait-placeholder/g) || []).length, 0, 'cached 3D portraits must replace temporary SVG placeholders');
  for (let i = 1; i <= 7; i++) {
    assert.ok(html.includes(`data:image/webp;base64,SB2_RENDER_${i}`), `expected cached 3D portrait #${i} in Shot 8`);
  }
  const memberIdsInOrder = [...html.matchAll(/data-member-id="([^"]+)"/g)].map(m => m[1]);
  assert.deepEqual(memberIdsInOrder, ['sb2-venus', 'sb2-2', 'sb2-3', 'sb2-4', 'sb2-5', 'sb2-6', 'sb2-7']);
  assert.equal((html.match(/data-selected="true"/g) || []).length, 3);
  assert.equal((html.match(/data-selected="false"/g) || []).length, 4);
  assert.equal((html.match(/data-illuminated="true"/g) || []).length, 3);
  assert.match(html, /<strong class="fund-shot8-count">3 BBLs<\/strong>/);

  // Verify episode-one.js keeps the Sisterhood ensemble walk silent (no heel-click audio on duplicates).
  const runtime = fs.readFileSync('public/episode-one.js', 'utf8');
  assert.match(runtime, /createSb2PortraitCache/);
  assert.match(runtime, /sisterhoodEnsemble:\s*sb2Ensemble/);
  assert.doesNotMatch(runtime, /createSb2Ensemble\(\{[^}]*onHeelStrike/s);
  assert.match(runtime, /export async function ensureSisterhoodPortraits/);
});
