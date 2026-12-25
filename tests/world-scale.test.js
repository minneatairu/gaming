const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');

const load = (name, exports) => new Function(
  fs.readFileSync('public/episode-one/' + name + '.js', 'utf8').replaceAll('export ', '') +
    '\nreturn {' + exports + '}')();

const { createStreetPlayer } = load('street-player', 'createStreetPlayer');
const { createCupidEncirclement } = load('cupid-encirclement', 'createCupidEncirclement');

test('Venus and CUPID character heights remain preserved as the world-scale reference', () => {
  const idiaSource = fs.readFileSync('public/episode-one/idia-player.js', 'utf8');
  const episodeSource = fs.readFileSync('public/episode-one.js', 'utf8');

  assert.match(idiaSource, /export const PLAYER_HEIGHT = 11;/, 'Venus(B) standing height must stay 11 world units');
  assert.match(episodeSource, /const scale = 9\.5 \/ maxDimension;/, 'CUPID height must stay 9.5 world units');
});

test('Igùn Street uses full-scale 11.5 world scale with towering buildings and full-size passenger vehicles relative to Venus', () => {
  const streetSource = fs.readFileSync('public/episode-one/igun-street.js', 'utf8');
  const episodeSource = fs.readFileSync('public/episode-one.js', 'utf8');

  const scaleMatch = streetSource.match(/export function createIgunStreet\(renderer, groundLevel, scale = ([0-9.]+)/);
  assert.ok(scaleMatch, 'createIgunStreet default scale must be defined');
  const scale = Number(scaleMatch[1]);
  assert.equal(scale, 11.5, 'Igùn Street default world scale should be 11.5');
  assert.match(
    episodeSource,
    /createIgunStreet\(renderer, GROUND_LEVEL, 11\.5,/,
    'episode-one.js must initialize Igùn Street at scale 11.5',
  );

  const venusB = 11.0;
  const venusQ = 13.75;

  // 1. Checkerboard tiles remain significantly smaller than Venus (no giant chessboard look).
  const tileMatch = streetSource.match(/tile:\s*([0-9.]+),/);
  assert.ok(tileMatch, 'settings.tile must be defined');
  const tileWorldSize = Number(tileMatch[1]) * scale;
  assert.ok(
    tileWorldSize > 5.5 && tileWorldSize < venusB * 0.72,
    `checkerboard tile (${tileWorldSize.toFixed(2)} wu) should be significantly smaller than Venus (${venusB} wu)`,
  );

  // 2. Plastic chairs stay ergonomic (NOT uniformly inflated with buildings & vehicles).
  const chairMatch = streetSource.match(/const chairScale = ([0-9.]+);/);
  assert.ok(chairMatch, 'chairScale must be defined');
  const chairScale = Number(chairMatch[1]);
  const chairBackWorld = 0.78 * chairScale * scale;
  const chairSeatWorld = 0.40 * chairScale * scale;
  assert.ok(
    chairBackWorld >= 5.0 && chairBackWorld <= 6.8,
    `plastic chair back (${chairBackWorld.toFixed(2)} wu) should remain human-scale (~0.5-0.6x Venus)`,
  );
  assert.ok(
    chairSeatWorld >= 2.6 && chairSeatWorld <= 3.5,
    `plastic chair seat (${chairSeatWorld.toFixed(2)} wu) should remain ergonomic relative to Venus`,
  );

  // 3. Vehicles (Danfo buses & keke napep) read as full-size passenger vehicles towering over Venus.
  const busHeightWorld = 2.2 * scale;
  const busLengthWorld = 4.15 * scale;
  const kekeHeightWorld = 1.98 * scale;
  assert.ok(busHeightWorld >= venusB * 2.2, `bus height (${busHeightWorld.toFixed(2)} wu) must be >= 2.2x Venus(B)`);
  assert.ok(busHeightWorld >= venusQ * 1.8, `bus height (${busHeightWorld.toFixed(2)} wu) must be >= 1.8x Venus(Q)`);
  assert.ok(busLengthWorld >= venusB * 4.2, `bus length (${busLengthWorld.toFixed(2)} wu) must be >= 4.2x Venus(B)`);
  assert.ok(kekeHeightWorld >= venusB * 2.0, `keke height (${kekeHeightWorld.toFixed(2)} wu) must be >= 2.0x Venus(B)`);
  assert.ok(kekeHeightWorld >= venusQ * 1.6, `keke height (${kekeHeightWorld.toFixed(2)} wu) must be >= 1.6x Venus(Q)`);

  // 4. Market stalls clear Venus generously even when sagging.
  const stallMatch = streetSource.match(/s\.front = range\(([0-9.]+),\s*([0-9.]+)\);/);
  assert.ok(stallMatch, 'market stall canopy height must be defined');
  const minStallFrontWorld = Number(stallMatch[1]) * scale;
  const maxSagWorld = 0.6 * scale;
  assert.ok(
    minStallFrontWorld - maxSagWorld >= venusQ * 1.75,
    `sagging market stall clearance (${(minStallFrontWorld - maxSagWorld).toFixed(2)} wu) must comfortably clear Venus`,
  );

  // 5. Buildings and doors establish substantial, believable architectural scale.
  const houseHMatch = streetSource.match(/h = ([0-9.]+) \+ random\(\) \* ([0-9.]+),/);
  assert.ok(houseHMatch, 'streetfront house height range must be defined');
  const minHouseWorld = Number(houseHMatch[1]) * scale;
  const maxHouseWorld = (Number(houseHMatch[1]) + Number(houseHMatch[2])) * scale;
  assert.ok(minHouseWorld >= venusB * 3.5, `1-story buildings (${minHouseWorld.toFixed(1)} wu) must be >= 3.5x Venus`);
  assert.ok(maxHouseWorld >= venusB * 7.0, `2-story buildings (${maxHouseWorld.toFixed(1)} wu) must be >= 7.0x Venus`);
  assert.ok(maxHouseWorld / scale + 0.85 < 8.0, 'tallest building ridge must stay within reflection atlas height limit');

  const doorMatch = streetSource.match(/door \? ([0-9.]+) : ([0-9.]+)\),\s*\n\s*wy =/);
  assert.ok(doorMatch, 'house door height must be defined');
  const doorHeightWorld = Number(doorMatch[1]) * scale;
  assert.ok(doorHeightWorld >= venusQ * 1.55, `house doors (${doorHeightWorld.toFixed(2)} wu) must comfortably clear Venus(Q)`);

  // 6. Streetlights & utility poles rise above taller 2-story roofs with connected wires.
  const poleRiseMatch = streetSource.match(/const POLE_RISE = ([0-9.]+);/);
  assert.ok(poleRiseMatch, 'POLE_RISE constant must be defined for taller streetlights');
  const poleHeightWorld = (6.4 + Number(poleRiseMatch[1])) * scale;
  assert.ok(
    poleHeightWorld > maxHouseWorld,
    `utility poles (${poleHeightWorld.toFixed(1)} wu) must clear tallest 2-story facades (${maxHouseWorld.toFixed(1)} wu)`,
  );
  assert.match(streetSource, /6\.5 \+ POLE_RISE/, 'overhead street wire anchors must stay matched to raised insulators');

  // 7. Camera far plane covers the expanded full-scale street + backdrop length (~2875 wu).
  const farMatch = episodeSource.match(/new THREE\.PerspectiveCamera\(45, 1, 0\.1, (\d+)\)/);
  assert.ok(farMatch && Number(farMatch[1]) >= 3200, 'camera far plane must cover the expanded Igùn Street length');
});

test('gameplay camera preserves world-space distance to Venus instead of pulling farther away', () => {
  const makeMotion = (worldScale) => createStreetPlayer({
    player: {},
    vehicles: () => [],
    cargoIndex: () => -1,
    humpHeight: () => 0,
    humpVehicleHeight: () => 0,
    pedClearance: () => 5,
    pedRadius: () => 0.34,
    clear: () => true,
    roofBoxes: [],
    cameraObstacles: [],
    worldScale,
  });

  const legacy = makeMotion(6.5);
  legacy.reset(0, 0);
  const fullScale = makeMotion(11.5);
  fullScale.reset(0, 0);

  const legacyThirdWorld = legacy.camera(0.025).distance * 6.5;
  const fullThirdWorld = fullScale.camera(0.025).distance * 11.5;
  assert.ok(
    Math.abs(fullThirdWorld - legacyThirdWorld) < 0.05,
    `third-person world camera distance must stay ~${legacyThirdWorld.toFixed(2)} wu, got ${fullThirdWorld.toFixed(2)} wu`,
  );

  legacy.setPerspective('shoulder');
  fullScale.setPerspective('shoulder');
  const legacyShoulderWorld = legacy.camera(0.025).distance * 6.5;
  const fullShoulderWorld = fullScale.camera(0.025).distance * 11.5;
  assert.ok(
    Math.abs(fullShoulderWorld - legacyShoulderWorld) < 0.05,
    `shoulder world camera distance must stay ~${legacyShoulderWorld.toFixed(2)} wu, got ${fullShoulderWorld.toFixed(2)} wu`,
  );
});

test('pedRadius preserves Venus physical collision envelope in world units across street scales', () => {
  const streetSource = fs.readFileSync('public/episode-one/igun-street.js', 'utf8');
  const start = streetSource.indexOf('  function pedRadius() {');
  const end = streetSource.indexOf('  function pedClearance(', start);
  const makePedRadius = new Function('scale', streetSource.slice(start, end) + '\nreturn pedRadius();');

  const rLegacyWorld = makePedRadius(6.5) * 6.5;
  const rFullWorld = makePedRadius(11.5) * 11.5;
  assert.ok(
    Math.abs(rFullWorld - rLegacyWorld) < 0.15,
    `pedestrian collision radius in world units should stay ~${rLegacyWorld.toFixed(2)} wu, got ${rFullWorld.toFixed(2)} wu`,
  );
});

test('CUPID encirclement scales street-wide engagement ranges cleanly at world scale 11.5', () => {
  const street = { scale: 11.5, entranceZ: -11, canWalk: () => true, elevation: () => 0 };
  const guards = Array.from({ length: 4 }, (_, i) => {
    const a = (i / 4) * Math.PI * 2;
    return {
      id: i + 1,
      radius: 3.4,
      bodyRadius: 3.6,
      bodyHeight: 8.8,
      bodyTopOffset: 8.8,
      groundY: 0,
      state: 'walking',
      hasLanded: true,
      gaitCadence: 1,
      currentWalkSpeed: 7.8,
      targetPosition: { x: Math.cos(a) * 36, z: Math.sin(a) * 36 },
      previousPosition: { x: Math.cos(a) * 36, z: Math.sin(a) * 36 },
      model: { visible: true, position: { x: Math.cos(a) * 36, y: 0, z: Math.sin(a) * 36 }, rotation: { y: 0 } },
      walkAction: { timeScale: 1 },
      pickNewTarget() {},
    };
  });
  const encirclement = createCupidEncirclement({
    groundLevel: 0,
    street,
    random: () => 0.1,
  });

  // At 68 world units from an announced ball, 6.5 scale (range 42) would ignore it,
  // while 11.5 scale (range ~74.3) properly triggers reactive interception!
  const balls = [{ x: 0, z: -68, id: 'bronze-announced', announced: true, valid: true }];
  let converged = false;
  for (let i = 0; i < 120; i++) {
    const phase = encirclement.update({
      delta: 0.05,
      active: true,
      guards,
      venusPos: { x: 0, y: 0, z: 0 },
      venusFootHeight: 0,
      venusVariant: 'B',
      venusRiding: false,
      venusHasWalked: true,
      viewerIdle: false,
      balls,
      reducedMotion: false,
    });
    if (phase === 'converging' || phase === 'encircling') {
      converged = true;
      break;
    }
  }
  assert.ok(converged, 'CUPIDs should intercept an announced Bronze at 68 wu in the expanded 11.5-scale street');
});
