import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createClinicDoor } from '../public/episode-one/clinic-door.js';
import { playClinicDoorSound } from '../public/episode-one/clinic-door-audio.js';
import { createBblCinematic } from '../public/episode-one/bbl-cinematic.js';
import { bblShots } from '../public/episode-one/cinematic.js';

function createMockThree() {
  class Vector3 {
    constructor(x = 0, y = 0, z = 0) { Object.assign(this, { x, y, z }); }
    set(x, y, z) { this.x = x; this.y = y; this.z = z; return this; }
    clone() { return new Vector3(this.x, this.y, this.z); }
    copy(v) { this.x = v.x; this.y = v.y; this.z = v.z; return this; }
    add(v) { this.x += v.x; this.y += v.y; this.z += v.z; return this; }
    sub(v) { this.x -= v.x; this.y -= v.y; this.z -= v.z; return this; }
    lerp(v, t) {
      this.x += (v.x - this.x) * t;
      this.y += (v.y - this.y) * t;
      this.z += (v.z - this.z) * t;
      return this;
    }
    distanceTo(v) { return Math.hypot(this.x - v.x, this.y - v.y, this.z - v.z); }
    lengthSq() { return this.x * this.x + this.y * this.y + this.z * this.z; }
    length() { return Math.hypot(this.x, this.y, this.z); }
  }
  class Object3D {
    constructor() {
      this.children = [];
      this.position = new Vector3();
      this.rotation = { x: 0, y: 0, z: 0, set(x, y, z) { this.x = x; this.y = y; this.z = z; } };
      this.scale = new Vector3(1, 1, 1);
      this.parent = null;
      this.visible = true;
    }
    add(child) {
      child.parent = this;
      this.children.push(child);
      return this;
    }
    removeFromParent() {
      if (!this.parent) return;
      this.parent.children = this.parent.children.filter(c => c !== this);
      this.parent = null;
    }
  }
  class Group extends Object3D {}
  class BoxGeometry {
    constructor(w, h, d) { this.w = w; this.h = h; this.d = d; this.disposed = false; }
    dispose() { this.disposed = true; }
  }
  class CylinderGeometry {
    constructor(rt, rb, h, segs) { this.rt = rt; this.rb = rb; this.h = h; this.segs = segs; this.disposed = false; }
    dispose() { this.disposed = true; }
  }
  class MeshStandardMaterial {
    constructor(opts = {}) { Object.assign(this, opts); this.disposed = false; }
    dispose() { this.disposed = true; }
  }
  class Mesh extends Object3D {
    constructor(geometry, material) {
      super();
      this.geometry = geometry;
      this.material = material;
    }
  }
  return {
    Vector3,
    Group,
    BoxGeometry,
    CylinderGeometry,
    MeshStandardMaterial,
    Mesh,
    SRGBColorSpace: 'srgb',
    RepeatWrapping: 1000,
    MathUtils: {
      clamp: (x, a, b) => Math.min(b, Math.max(a, x)),
      degToRad: d => d * Math.PI / 180,
      lerp: (a, b, t) => a + (b - a) * t,
    },
  };
}

test('createClinicDoor builds reflective bi-parting sliding glass door assembly that slides symmetrically and responds to NEPA power', () => {
  const THREE = createMockThree();
  for (const side of [1, -1]) {
    const door = createClinicDoor({
      THREE,
      clinic: {
        side,
        door: { x: side * 140, y: -1.68, z: -320 },
        doorWidth: 36,
        doorHeight: 46,
        doorOpeningHeight: 42,
      },
    });
    assert.ok(door, 'door controller should be created');
    assert.equal(door.sliding, true, 'clinic door should be configured as a sliding door');
    assert.equal(door.group.children.length, 3, 'root should contain static frame plus left and right sliding leaves');
    assert.ok(door.group.children[0].children.length >= 20, 'outer storefront frame should include jambs, operator header, track, motion sensor and floor rail');
    assert.ok(door.leftPivot.children.length >= 20, 'left sliding leaf should include slim stiles, reflective glass, hangers, and pulls');
    assert.ok(door.rightPivot.children.length >= 20, 'right sliding leaf should include slim stiles, reflective glass, hangers, pulls, and astragal');

    const glassMesh = door.leftPivot.children.find(child => child.material?.transparent && child.material?.roughness <= 0.08);
    assert.ok(glassMesh, 'sliding leaf should include highly reflective mirror-glass material');
    assert.ok(glassMesh.material.metalness >= 0.75, 'sliding glass should have strong specular reflectivity');

    assert.equal(door.group.children[0].children.some(child => child.material?.transparent), false, 'no fixed transom glass remains above the doors');
    for (const leaf of [door.leftPivot, door.rightPivot]) {
      const top = Math.max(...leaf.children.map(child => child.position.y + child.geometry.h / 2)) + leaf.position.y;
      assert.ok(top > 42 * .88 && top <= 42, 'both leaves fill the entrance up to the overhead operator');
    }

    const leftClosedZ = door.leftPivot.position.z;
    const rightClosedZ = door.rightPivot.position.z;

    door.setOpen(1);
    assert.ok(door.leftPivot.position.z < leftClosedZ - 10, 'left leaf should slide outward along -Z');
    assert.ok(door.rightPivot.position.z > rightClosedZ + 10, 'right leaf should slide outward along +Z symmetrically');
    assert.equal(door.leftPivot.rotation.y, 0, 'sliding leaves must not swing around Y');
    assert.equal(door.rightPivot.rotation.y, 0, 'sliding leaves must not swing around Y');

    door.setOpen(0, { rattle: 0.03 });
    assert.ok(door.leftPivot.position.z < leftClosedZ - 0.05, 'rattle offset should slightly shudder closed sliding leaves in the track');
    assert.ok(door.rightPivot.position.z > rightClosedZ + 0.05, 'rattle offset should symmetrically shudder right sliding leaf');

    door.setPower(false);
    door.setPower(true);
    door.dispose();
  }
});

test('playClinicDoorSound synthesizes distinct Web Audio graphs for door-open, door-close, and door-bang', () => {
  function makeFakeCtx() {
    const started = { oscillators: 0, buffers: 0, filters: 0 };
    const param = () => ({
      value: 0,
      setValueAtTime() {},
      linearRampToValueAtTime() {},
      exponentialRampToValueAtTime() {},
    });
    const nodeBase = () => ({
      connect(next) { return next; },
      disconnect() {},
    });
    return {
      started,
      currentTime: 1.5,
      sampleRate: 44100,
      createBuffer(_ch, len) { return { getChannelData: () => new Float32Array(len) }; },
      createBufferSource() {
        return {
          ...nodeBase(),
          start() { started.buffers++; },
          stop() {},
        };
      },
      createOscillator() {
        return {
          ...nodeBase(),
          type: 'sine',
          frequency: param(),
          start() { started.oscillators++; },
          stop() {},
        };
      },
      createBiquadFilter() {
        started.filters++;
        return { ...nodeBase(), type: 'lowpass', frequency: param(), Q: param() };
      },
      createGain() {
        return { ...nodeBase(), gain: param() };
      },
    };
  }

  for (const cue of ['door-open', 'door-close', 'door-bang']) {
    const ctx = makeFakeCtx();
    const dest = {};
    const played = playClinicDoorSound(ctx, dest, cue);
    assert.equal(played, true, `${cue} should be handled`);
    assert.ok(ctx.started.buffers >= 2, `${cue} should synthesize layered filtered noise transients`);
    assert.ok(ctx.started.oscillators >= 1, `${cue} should synthesize tonal resonance`);
  }

  const ctx = makeFakeCtx();
  assert.equal(playClinicDoorSound(ctx, {}, 'unknown-cue'), false);
});

test('Quadrupedal Clinic cinematic plays door-open, door-bang on first entry, door-open on reveal, and door-close on exit', async () => {
  const THREE = createMockThree();
  const origin = new THREE.Vector3(0, 0, 0);
  const arrival = new THREE.Vector3(10, 0, 0);
  const inside = new THREE.Vector3(24, 0, 0);
  const clinic = {
    side: 1,
    arrival,
    reveal: arrival,
    approach: new THREE.Vector3(14, 0, 0),
    threshold: new THREE.Vector3(16, 0, 0),
    porch: new THREE.Vector3(18, 0, 0),
    inside,
    lookout: new THREE.Vector3(0, 8, 8),
    facade: new THREE.Vector3(18, 12, 0),
    facadeWidth: 24,
    facadeHeight: 24,
    door: new THREE.Vector3(18, 0, 0),
    doorWidth: 32,
    doorHeight: 42,
    doorOpeningHeight: 38,
  };
  const permanentDoor = createClinicDoor({ THREE, clinic });
  const world = new THREE.Group();
  world.add(permanentDoor.group);

  const elements = new Map();
  const get = id => {
    if (!elements.has(id)) {
      elements.set(id, Object.assign(new EventTarget(), {
        textContent: '',
        dataset: {},
        style: {},
        focus() {},
        toggleAttribute() {},
        querySelector: get,
        querySelectorAll: () => [],
      }));
    }
    return elements.get(id);
  };

  const cues = [];
  let maxRattleSeen = 0;
  const origSetOpen = permanentDoor.setOpen;
  permanentDoor.setOpen = (open, opts = {}) => {
    if (opts.rattle) maxRattleSeen = Math.max(maxRattleSeen, opts.rattle);
    origSetOpen(open, opts);
  };

  const cinema = createBblCinematic({
    THREE,
    root: { dataset: {}, querySelector: get, querySelectorAll: () => [] },
    world,
    camera: { position: new THREE.Vector3(0, 10, 20), fov: 50, aspect: 1.6, lookAt() {}, updateProjectionMatrix() {} },
    controls: { target: new THREE.Vector3() },
    street: {
      cinematicClinic: () => clinic,
      cinematicRoute: () => [origin, arrival],
      cinematicCamera: () => 1,
      elevation: () => 0,
      local: () => ({ x: 5, z: 0 }),
    },
    player: {
      height: 11,
      walkSpeed: 10,
      visibleModel: { position: origin, rotation: { y: 0 } },
      async switchPlayer() {},
      clearInput() {},
      poseForCinematic() {},
      relocate() {},
      followCamera() {},
    },
    ground: 0,
    companion: () => null,
    reduced: () => false,
    clinicDoor: permanentDoor,
    lighting: { get: () => false, set() {} },
    sound: cue => cues.push(cue),
    onReady() {},
    onRestore() {},
    config: { ...bblShots, achievement: 0.1, lapse: 0.4, silence: 0.1, reveal: 0.8, orbit: 0.8 },
  });

  cinema.start();
  await Promise.resolve();
  // Walk to clinic and pause for confirmation.
  for (let i = 0; i < 40; i++) cinema.update(0.1);
  assert.equal(cinema.awaitingEntrance, true);
  assert.equal(cinema.confirmEntrance(), true);

  // Step through initial clinic entry, 24h lapse, reveal exit, and closing orbit.
  for (let i = 0; i < 80; i++) {
    cinema.update(0.08);
    await Promise.resolve();
  }

  const doorCues = cues.filter(c => c.startsWith('door-'));
  assert.deepEqual(doorCues, ['door-open', 'door-bang', 'door-open', 'door-close'],
    `expected exact door sound sequence, got ${JSON.stringify(doorCues)}`);
  assert.ok(maxRattleSeen > 0, 'initial entry bang should drive physical door frame rattle');

  // Exiting cinematic keeps the permanent door mounted and closed on the clinic building.
  cinema.exit();
  assert.equal(permanentDoor.group.parent, world, 'permanent Quadrupedal Clinic door must remain mounted after cinematic exit');
  assert.equal(permanentDoor.open, 0);

  // Verify runtime wiring in episode-one.js.
  const runtimeSrc = readFileSync('public/episode-one.js', 'utf8');
  assert.match(runtimeSrc, /createClinicDoor/);
  assert.match(runtimeSrc, /playClinicDoorSound/);
  assert.match(runtimeSrc, /clinicDoor:\s*permanentClinicDoor/);
});
