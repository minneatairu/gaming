const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

function makeVec3Class() {
  return class Vector3 {
    constructor(x = 0, y = 0, z = 0) {
      this.x = x;
      this.y = y;
      this.z = z;
    }
    clone() {
      return new Vector3(this.x, this.y, this.z);
    }
    copy(v) {
      this.x = v.x;
      this.y = v.y;
      this.z = v.z;
      return this;
    }
    set(x, y, z) {
      this.x = x;
      this.y = y;
      this.z = z;
      return this;
    }
    lerp(v, t) {
      this.x += (v.x - this.x) * t;
      this.y += (v.y - this.y) * t;
      this.z += (v.z - this.z) * t;
      return this;
    }
    lerpVectors(a, b, t) {
      this.x = a.x + (b.x - a.x) * t;
      this.y = a.y + (b.y - a.y) * t;
      this.z = a.z + (b.z - a.z) * t;
      return this;
    }
    distanceTo(v) {
      return Math.hypot(this.x - v.x, this.y - v.y, this.z - v.z);
    }
  };
}

test('360° intro spin smoothly starts from the live camera and settles directly into the gameplay pose with zero jerk-back', () => {
  const source = fs.readFileSync('public/episode-one/idia-player.js', 'utf8');
  const Vector3 = makeVec3Class();
  const THREE = {
    Vector3,
    MathUtils: {
      lerp: (a, b, t) => a + (b - a) * t,
      smoothstep: (x, min, max) => {
        if (x <= min) return 0;
        if (x >= max) return 1;
        const t = (x - min) / (max - min);
        return t * t * (3 - 2 * t);
      },
    },
  };

  const constantsBlock = source.slice(
    source.indexOf('const MIN_CAMERA_DISTANCE'),
    source.indexOf('const SHOE_CLEARANCE'),
  );
  const fnBlock = source.slice(
    source.indexOf('  function updateEntranceCamera(delta)'),
    source.indexOf('  window.addEventListener(\'keydown\''),
  );

  const rootWorld = new Vector3(24.05, -2, -40.95);
  const endPose = {
    position: new Vector3(24.05, 18.86, 5.75),
    target: new Vector3(24.05, 4.9, -40.95),
    fov: 52.97,
  };

  const camera = {
    position: endPose.position.clone(),
    fov: endPose.fov,
    projectionUpdates: 0,
    matrixUpdates: 0,
    lookedAt: new Vector3(),
    updateProjectionMatrix() { this.projectionUpdates += 1; },
    lookAt(t) { this.lookedAt.copy(t); },
    updateMatrixWorld() { this.matrixUpdates += 1; },
  };
  const controls = {
    enabled: false,
    target: endPose.target.clone(),
  };

  let walkingEnabled = false;
  const ctx = vm.createContext({
    THREE,
    camera,
    controls,
    character: { height: 11, variant: 'B' },
    root: { getWorldPosition: out => out.copy(rootWorld) },
    street: { cinematicCamera: () => 1 },
    entranceRootPos: new Vector3(),
    entranceOrbitPos: new Vector3(),
    entranceOrbitTarget: new Vector3(),
    entranceCamera: {
      elapsed: 0,
      angle: 0.9, // intentionally stale pre-relocate angle
      controlsEnabled: true,
      started: false,
      startPos: null,
      startTarget: null,
      startFov: 50,
    },
    reducedMotion: () => false,
    getGameplayCameraPose: () => ({
      position: endPose.position.clone(),
      target: endPose.target.clone(),
      fov: endPose.fov,
    }),
    enableWalkingControls() { walkingEnabled = true; },
  });

  vm.runInContext(`${constantsBlock}\n${fnBlock}`, ctx);

  // Step through the full 360° orbit + settle at 60fps and verify smooth continuity on every frame.
  let maxFrameStep = 0;
  let minRadius = Infinity;
  let crossedOppositeSide = false;
  let prevPos = camera.position.clone();
  let frames = 0;

  while (ctx.entranceCamera && frames < 600) {
    ctx.updateEntranceCamera(1 / 60);
    const stepDist = camera.position.distanceTo(prevPos);
    maxFrameStep = Math.max(maxFrameStep, stepDist);
    const radialDist = Math.hypot(camera.position.x - rootWorld.x, camera.position.z - rootWorld.z);
    minRadius = Math.min(minRadius, radialDist);
    if (camera.position.z < rootWorld.z - 20) crossedOppositeSide = true;
    prevPos = camera.position.clone();
    frames += 1;
  }

  assert.equal(ctx.entranceCamera, null, 'entrance camera finishes cleanly');
  assert.equal(walkingEnabled, true, 'walking controls enable on completion');
  assert.equal(crossedOppositeSide, true, 'camera orbits all the way around to the opposite side of Venus');
  assert.ok(minRadius < 32, `camera swoops into close orbit (minRadius=${minRadius.toFixed(2)})`);
  assert.ok(maxFrameStep < 2.2, `no sudden camera snap or jerk between frames (maxFrameStep=${maxFrameStep.toFixed(3)})`);
  assert.ok(camera.position.distanceTo(endPose.position) < 1e-6, 'ends at exact gameplay camera position');
  assert.ok(controls.target.distanceTo(endPose.target) < 1e-6, 'ends at exact gameplay target');
  assert.ok(Math.abs(camera.fov - endPose.fov) < 1e-6, 'ends at exact gameplay FOV');
});

test('following collector vehicles start ahead of Venus inside Igùn Street clear of the arch and wait inside while she approaches', () => {
  const source = fs.readFileSync('public/episode-one/igun-street.js', 'utf8');
  const start = new Function('roll', `
    const Math = Object.create(globalThis.Math);
    Math.random = () => roll;
    const PI = Math.PI, rand = () => 1, laneOffset = 1.38;
    ${source.slice(source.indexOf('function makeV('), source.indexOf('const plateFace ='))}
    return { collectionVehicle, cashVehicle, bays };
  `);

  for (const roll of [0.2, 0.8]) {
    const { collectionVehicle, cashVehicle, bays } = start(roll);
    assert.ok(collectionVehicle.start >= 8, `collectionVehicle waits inside street past the arch (z=${collectionVehicle.start})`);
    assert.ok(cashVehicle.start >= 12, `cashVehicle waits further inside street past the arch (z=${cashVehicle.start})`);
    assert.ok(cashVehicle.start > collectionVehicle.start, 'cashVehicle staggers ahead of collectionVehicle');

    // Verify neither collector overlaps any initial parked bay vehicle.
    for (const collector of [collectionVehicle, cashVehicle]) {
      const halfL = collector.length / 2;
      const halfW = collector.width / 2;
      for (const bay of bays) {
        const bayW = bay.type === 'bus' ? 1.86 : 1.38;
        const bayL = bay.type === 'bus' ? 4.15 : 2.45;
        const dx = Math.abs(collector.lane - bay.x);
        const dz = Math.abs(collector.start - bay.z);
        const separated = dx > halfW + bayW / 2 + 0.15 || dz > halfL + bayL / 2 + 0.4;
        assert.ok(separated, `collector at (${collector.lane}, ${collector.start}) clears bay at (${bay.x}, ${bay.z})`);
      }
    }
  }

  // Verify followWithCollectionVehicle keeps both vehicles waiting inside Igùn Street while Venus is outside/at the arch.
  const collectionVehicle = { x: 3.45, z: 9.5, lane: 3.45, a: Math.PI, rate: 2.2 };
  const cashVehicle = { x: -3.45, z: 14.5, lane: -3.45, a: Math.PI, rate: 2.2 };
  const player = { x: 3.7, z: -4.7 };
  const clamp = (n, min, max) => Math.max(min, Math.min(max, n));
  const angle = n => Math.atan2(Math.sin(n), Math.cos(n));
  const follow = new Function('collectionVehicle', 'player', 'C', 'PI', 'angle', `
    const departureSignals = new Map(), ${source.match(/collectionCurbOffset = [\d.]+;/)[0]}
    ${source.slice(source.indexOf('function makePath'), source.indexOf('function startRoute'))}
    ${source.slice(source.indexOf('function collectionVehiclePath'), source.indexOf('function collectionVehicleRoof'))}
    function freePath() { return true; }
    function stepPath(v, route, dt, speed) {
      route.s = Math.min(route.total, route.s + speed * dt);
      Object.assign(v, sample(route, route.s), { v: speed });
      return route.s >= route.total;
    }
    return followWithCollectionVehicle;
  `)(collectionVehicle, player, clamp, Math.PI, angle);

  // Venus approaches and walks through the arch (-4.7 -> 0 -> +1.5): vehicles wait inside street without backing into the arch.
  for (const z of [-4.7, -2.0, 0.0, 1.5]) {
    player.z = z;
    follow(0.35, collectionVehicle);
    follow(0.35, cashVehicle);
    assert.equal(collectionVehicle.path ?? null, null, `collectionVehicle stays waiting inside street while Venus is at z=${z}`);
    assert.equal(cashVehicle.path ?? null, null, `cashVehicle stays waiting inside street while Venus is at z=${z}`);
    assert.ok(collectionVehicle.z >= 9.5, 'collectionVehicle never enters arch');
    assert.ok(cashVehicle.z >= 14.5, 'cashVehicle never enters arch');
  }

  // Once Venus walks inside Igùn Street past the arch (z = 6), both vehicles resume leading ahead of her.
  player.z = 6;
  follow(0.35, collectionVehicle);
  follow(0.35, cashVehicle);
  assert.ok(collectionVehicle.path, 'collectionVehicle resumes leading ahead once Venus enters the street');
  assert.ok(collectionVehicle.path.p.at(-1)[1] > collectionVehicle.z, 'collectionVehicle moves further down Igùn Street');
  assert.ok(cashVehicle.path, 'cashVehicle resumes leading ahead once Venus enters the street');
  assert.ok(cashVehicle.path.p.at(-1)[1] > cashVehicle.z, 'cashVehicle moves further down Igùn Street');
});
