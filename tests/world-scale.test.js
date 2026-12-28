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

test('Igùn Street uses full-scale 16.0 world scale with towering buildings, full-size vehicles, and generous stall levitation clearance', () => {
  const streetSource = fs.readFileSync('public/episode-one/igun-street.js', 'utf8');
  const episodeSource = fs.readFileSync('public/episode-one.js', 'utf8');
  const idiaSource = fs.readFileSync('public/episode-one/idia-player.js', 'utf8');

  const scaleMatch = streetSource.match(/export function createIgunStreet\(renderer, groundLevel, scale = ([0-9.]+)/);
  assert.ok(scaleMatch, 'createIgunStreet default scale must be defined');
  const scale = Number(scaleMatch[1]);
  assert.equal(scale, 16.0, 'Igùn Street default world scale should be 16.0');
  assert.match(
    episodeSource,
    /createIgunStreet\(renderer, GROUND_LEVEL, 16\.0,/,
    'episode-one.js must initialize Igùn Street at scale 16.0',
  );

  const venusB = 11.0;
  const quadScaleMatch = idiaSource.match(/export const QUADRUPED_HEIGHT_SCALE = ([0-9.]+);/);
  assert.ok(quadScaleMatch && Number(quadScaleMatch[1]) >= 1.8, 'Quadruped scale multiplier must be enlarged (>= 1.8)');
  const venusQ = venusB * Number(quadScaleMatch[1]);
  const sb2Source = fs.readFileSync('public/episode-one/sb2-characters.js', 'utf8');
  assert.match(sb2Source, new RegExp(`const QUADRUPED_HEIGHT_SCALE = ${quadScaleMatch[1].replace('.', '\\.')};`), 'SB² Quadruped scale must match Venus Quadruped');
  const levBaseMatch = idiaSource.match(/const LEVITATION_BASE_HEIGHT = ([0-9.]+);/);
  const levBobMatch = idiaSource.match(/const LEVITATION_BOB_AMP = ([0-9.]+);/);
  const levSecMatch = idiaSource.match(/const LEVITATION_BOB_SECONDARY = ([0-9.]+);/);
  assert.ok(levBaseMatch && levBobMatch && levSecMatch, 'levitation constants must be defined');
  const maxLevitationLift = Number(levBaseMatch[1]) + Number(levBobMatch[1]) + Number(levSecMatch[1]);
  const venusBLevitatingTop = venusB + maxLevitationLift; // ~14.27 wu
  const venusQLevitatingTop = venusQ + maxLevitationLift; // ~23.62 wu

  // 1. Checkerboard tiles are bold and well-proportioned across the 16.0-scale street.
  const tileMatch = streetSource.match(/tile:\s*([0-9.]+),/);
  assert.ok(tileMatch, 'settings.tile must be defined');
  const tileWorldSize = Number(tileMatch[1]) * scale;
  assert.ok(
    tileWorldSize >= 14.0 && tileWorldSize <= 20.0,
    `checkerboard tile (${tileWorldSize.toFixed(2)} wu) should form a bold, readable floor pattern`,
  );

  // 2. Plastic chairs stay ergonomic while slightly enlarged for clear presence next to Venus.
  const chairMatch = streetSource.match(/const chairScale = ([0-9.]+);/);
  assert.ok(chairMatch, 'chairScale must be defined');
  const chairScale = Number(chairMatch[1]);
  const chairBackWorld = 0.78 * chairScale * scale;
  const chairSeatWorld = 0.40 * chairScale * scale;
  assert.ok(
    chairBackWorld >= 6.4 && chairBackWorld <= 7.8,
    `plastic chair back (${chairBackWorld.toFixed(2)} wu) should remain human-scale (~0.6-0.7x Venus)`,
  );
  assert.ok(
    chairSeatWorld >= 3.2 && chairSeatWorld <= 4.1,
    `plastic chair seat (${chairSeatWorld.toFixed(2)} wu) should remain ergonomic relative to Venus`,
  );

  // 3. Vehicles (Danfo buses & keke napep) read as full-size passenger vehicles towering over Venus.
  const busHeightWorld = 2.2 * scale;
  const busLengthWorld = 4.15 * scale;
  const kekeHeightWorld = 1.98 * scale;
  assert.ok(busHeightWorld >= venusB * 3.0, `bus height (${busHeightWorld.toFixed(2)} wu) must be >= 3.0x Venus(B)`);
  assert.ok(busHeightWorld >= venusQ * 1.65, `bus height (${busHeightWorld.toFixed(2)} wu) must be >= 1.65x Venus(Q)`);
  assert.ok(busLengthWorld >= venusB * 5.8, `bus length (${busLengthWorld.toFixed(2)} wu) must be >= 5.8x Venus(B)`);
  assert.ok(kekeHeightWorld >= venusB * 2.8, `keke height (${kekeHeightWorld.toFixed(2)} wu) must be >= 2.8x Venus(B)`);
  assert.ok(kekeHeightWorld >= venusQ * 1.5, `keke height (${kekeHeightWorld.toFixed(2)} wu) must be >= 1.5x Venus(Q)`);

  // 4. Market stalls allow Venus to enter comfortably AND have abundant headroom when CUPIDs lift her up.
  const stallMatch = streetSource.match(/s\.front = range\(([0-9.]+),\s*([0-9.]+)\);/);
  const sagMatch = streetSource.match(/s\.sag = sagging \? range\(([0-9.]+),\s*([0-9.]+)\)/);
  assert.ok(stallMatch && sagMatch, 'market stall canopy height and sag must be defined');
  const minStallFrontWorld = Number(stallMatch[1]) * scale;
  const maxSagWorld = Number(sagMatch[2]) * scale;
  const minSaggingCanopyWorld = minStallFrontWorld - maxSagWorld;
  const worstFrontHemWorld = minStallFrontWorld - 0.35 * scale;
  assert.ok(
    minStallFrontWorld >= venusB * 4.2,
    `intact stall canopy (${minStallFrontWorld.toFixed(2)} wu) must be >= 4.2x Venus(B)`,
  );
  assert.ok(
    minSaggingCanopyWorld >= venusBLevitatingTop * 2.5,
    `even sagging stall ceiling (${minSaggingCanopyWorld.toFixed(2)} wu) must clear levitating Venus(B) (${venusBLevitatingTop.toFixed(2)} wu) by >= 2.5x`,
  );
  assert.ok(
    minSaggingCanopyWorld >= venusQLevitatingTop * 1.7,
    `even sagging stall ceiling (${minSaggingCanopyWorld.toFixed(2)} wu) must clear levitating Venus(Q) (${venusQLevitatingTop.toFixed(2)} wu) by >= 1.7x`,
  );
  assert.ok(
    worstFrontHemWorld >= venusQLevitatingTop * 1.7,
    `even front hanging hem (${worstFrontHemWorld.toFixed(2)} wu) must sit well above levitating Venus`,
  );

  // 5. Buildings and doors establish substantial, believable architectural scale.
  const houseHMatch = streetSource.match(/h = ([0-9.]+) \+ random\(\) \* ([0-9.]+),/);
  assert.ok(houseHMatch, 'streetfront house height range must be defined');
  const minHouseWorld = Number(houseHMatch[1]) * scale;
  const maxHouseWorld = (Number(houseHMatch[1]) + Number(houseHMatch[2])) * scale;
  assert.ok(minHouseWorld >= venusB * 5.5, `1-story buildings (${minHouseWorld.toFixed(1)} wu) must be >= 5.5x Venus`);
  assert.ok(maxHouseWorld >= venusB * 10.0, `2-story buildings (${maxHouseWorld.toFixed(1)} wu) must be >= 10.0x Venus`);
  assert.ok(maxHouseWorld / scale + 0.85 < 8.0, 'tallest building ridge must stay within reflection atlas height limit');

  const doorMatch = streetSource.match(/door \? ([0-9.]+) : ([0-9.]+)\),\s*\n\s*wy =/);
  assert.ok(doorMatch, 'house door height must be defined');
  const doorHeightWorld = Number(doorMatch[1]) * scale;
  assert.ok(doorHeightWorld >= venusQ * 1.5, `house doors (${doorHeightWorld.toFixed(2)} wu) must comfortably clear Venus(Q)`);

  // 6. Streetlights & utility poles rise above taller 2-story roofs with connected wires.
  const poleRiseMatch = streetSource.match(/const POLE_RISE = ([0-9.]+);/);
  assert.ok(poleRiseMatch, 'POLE_RISE constant must be defined for taller streetlights');
  const poleHeightWorld = (6.4 + Number(poleRiseMatch[1])) * scale;
  assert.ok(
    poleHeightWorld > maxHouseWorld,
    `utility poles (${poleHeightWorld.toFixed(1)} wu) must clear tallest 2-story facades (${maxHouseWorld.toFixed(1)} wu)`,
  );
  assert.match(streetSource, /6\.5 \+ POLE_RISE/, 'overhead street wire anchors must stay matched to raised insulators');

  // 7. Camera far plane covers the expanded full-scale street + backdrop length (~3840 wu).
  const farMatch = episodeSource.match(/new THREE\.PerspectiveCamera\(45, 1, 0\.1, (\d+)\)/);
  assert.ok(farMatch && Number(farMatch[1]) >= 4800, 'camera far plane must cover the expanded Igùn Street length');
});

test('Venus can walk freely inside a market stall without roof collision even at levitation peak', () => {
  const scale = 16.0;
  // Simulate a sagging stall roofBox at local x=[6.3, 8.14], y=[2.50, 3.45], z=[10, 14]
  const stallRoofBox = [6.3, 2.5, 10, 8.14, 3.45, 14];
  const player = {};
  const motion = createStreetPlayer({
    player,
    vehicles: () => [],
    cargoIndex: () => -1,
    humpHeight: () => 0,
    humpVehicleHeight: () => 0,
    pedClearance: () => 5,
    pedRadius: () => 0.24,
    clear: () => true,
    roofBoxes: [stallRoofBox],
    cameraObstacles: [stallRoofBox],
    worldScale: scale,
  });

  // Start outside stall at x=6.0, walk into stall interior toward +x (x > 6.5) while tall (levitating height)
  motion.reset(6.0, 12.0, 0);
  const levitatingHeightLocal = (20.35 + 3.27) / scale; // Enlarged Venus(Q) + full levitation lift
  for (let i = 0; i < 40; i++) {
    motion.step(0.025, new Set(['right']), false, levitatingHeightLocal);
  }
  assert.ok(
    player.x > 6.8,
    `Venus should walk cleanly inside the market stall interior (reached x=${player.x.toFixed(2)} su)`,
  );
});

test('gameplay camera preserves world-space distance to Venus instead of pulling farther away', () => {
  const makeMotion = (worldScale) => createStreetPlayer({
    player: {},
    vehicles: () => [],
    cargoIndex: () => -1,
    humpHeight: () => 0,
    humpVehicleHeight: () => 0,
    pedClearance: () => 5,
    pedRadius: () => 0.24,
    clear: () => true,
    roofBoxes: [],
    cameraObstacles: [],
    worldScale,
  });

  const legacy = makeMotion(6.5);
  legacy.reset(0, 0);
  const fullScale = makeMotion(16.0);
  fullScale.reset(0, 0);

  const legacyThirdWorld = legacy.camera(0.025).distance * 6.5;
  const fullThirdWorld = fullScale.camera(0.025).distance * 16.0;
  assert.ok(
    Math.abs(fullThirdWorld - legacyThirdWorld) < 0.05,
    `third-person world camera distance must stay ~${legacyThirdWorld.toFixed(2)} wu, got ${fullThirdWorld.toFixed(2)} wu`,
  );

  legacy.setPerspective('shoulder');
  fullScale.setPerspective('shoulder');
  const legacyShoulderWorld = legacy.camera(0.025).distance * 6.5;
  const fullShoulderWorld = fullScale.camera(0.025).distance * 16.0;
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
  const rFullWorld = makePedRadius(16.0) * 16.0;
  assert.ok(
    Math.abs(rFullWorld - rLegacyWorld) < 0.15,
    `pedestrian collision radius in world units should stay ~${rLegacyWorld.toFixed(2)} wu, got ${rFullWorld.toFixed(2)} wu`,
  );
});

test('CUPID encirclement scales street-wide engagement ranges cleanly at world scale 16.0', () => {
  const street = { scale: 16.0, entranceZ: -11, canWalk: () => true, elevation: () => 0 };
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
      currentWalkSpeed: 10.2,
      targetPosition: { x: Math.cos(a) * 42, z: Math.sin(a) * 42 },
      previousPosition: { x: Math.cos(a) * 42, z: Math.sin(a) * 42 },
      model: { visible: true, position: { x: Math.cos(a) * 42, y: 0, z: Math.sin(a) * 42 }, rotation: { y: 0 } },
      walkAction: { timeScale: 1 },
      pickNewTarget() {},
    };
  });
  const encirclement = createCupidEncirclement({
    groundLevel: 0,
    street,
    random: () => 0.1,
  });

  // At 95 world units from an announced ball, 16.0 scale (range ~103.4) triggers reactive interception!
  const balls = [{ x: 0, z: -95, id: 'bronze-announced', announced: true, valid: true }];
  let converged = false;
  for (let i = 0; i < 140; i++) {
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
  assert.ok(converged, 'CUPIDs should intercept an announced Bronze at 95 wu in the expanded 16.0-scale street');
});
