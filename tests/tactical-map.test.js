import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

import {
  DEFAULT_MAP_BOUNDS,
  computeWaypointEdgeIndicator,
  drawMinimapCartography,
} from '../public/episode-one/minimap-cartography.js';
import {
  TACTICAL_MAP_ZOOM,
  CONTROL_HINTS,
  computeOverviewCamera,
  computeInitialVenusCamera,
  clampCameraCenter,
  worldToScreen,
  screenToWorld,
  computeDistanceMeters,
  formatDistanceMeters,
  validateWaypointLocation,
  buildTacticalDirectory,
} from '../public/episode-one/tactical-map.js';

const ROOT = process.cwd();

test('Phase 3 tactical map markup, title, pause hooks, and opening triggers are wired', () => {
  const experience = fs.readFileSync(path.join(ROOT, 'app/one/EpisodeExperience.tsx'), 'utf8');
  const episodeScript = fs.readFileSync(path.join(ROOT, 'public/episode-one.js'), 'utf8');
  const css = fs.readFileSync(path.join(ROOT, 'app/one/episode-one.css'), 'utf8');

  assert.match(experience, /id="tactical-map-dialog"/);
  assert.match(experience, /IGÙN STREET, BENIN CITY/);
  assert.doesNotMatch(experience, /IGÙN STREET — 2666/);
  assert.match(experience, /id="tactical-map-directory"/);
  assert.match(experience, /id="tactical-map-controls"/);
  assert.match(experience, /id="tactical-map-back"/);
  assert.match(experience, /id="map-waypoint-marker"/);
  assert.match(experience, /id="map-waypoint-edge"/);

  // Pause integration & open/close triggers (minimap click, KeyM, controller View/Back button[8])
  assert.match(episodeScript, /tacticalMapDialog\?\.open/);
  assert.match(episodeScript, /sceneMap\.addEventListener\('click'/);
  assert.match(episodeScript, /event\.code !== 'KeyM'/);
  assert.match(episodeScript, /pad\.buttons\?\.\[8\]\?\.pressed/);
  assert.match(episodeScript, /computeWaypointEdgeIndicator/);

  // Full-screen Warm Espresso dialog styling without 3D tilt
  assert.match(css, /dialog#tactical-map-dialog\s*\{[^}]*width:\s*100vw;[^}]*height:\s*100dvh;/s);
  assert.doesNotMatch(css, /tactical-map[^{]*\{[^}]*rotateX\(/s);
});

test('Authored stall names are preserved from Igùn Street signage without inventing names', () => {
  const streetSource = fs.readFileSync(path.join(ROOT, 'public/episode-one/igun-street.js'), 'utf8');
  assert.match(streetSource, /const name = isSalon\s*\?\s*'Super Weaving Salon'\s*:\s*\(neonSign\?\.spec\?\.message \?\? null\);/);

  const sampleGeometry = {
    bounds: DEFAULT_MAP_BOUNDS,
    arch: { inner: 5.5, outer: 7.4, depth: 0.72, humpWidth: 5.2, humpHalf: 0.85 },
    clinic: { x: 10.6, z: 48, w: 6.2, d: 11, side: 1 },
    stalls: [
      { id: 'stall-0', x: 6.5, z: 12, side: 1, name: 'Super Weaving Salon', signType: 'salon' },
      { id: 'stall-1', x: -6.5, z: 14, side: -1, name: '100% Repatriated. 100% Authentic.', signType: 'neon' },
      { id: 'stall-2', x: 6.5, z: 26, side: 1, name: 'Restitution Sale', signType: 'neon' },
      { id: 'stall-3', x: -6.5, z: 28, side: -1, name: 'Super Weaving Salon', signType: 'salon' },
      { id: 'stall-4', x: -6.5, z: 46, side: -1, name: 'Buy Back Your Heritage', signType: 'neon' },
      { id: 'stall-5', x: 6.5, z: 60, side: 1, name: null, signType: null },
      { id: 'stall-6', x: -6.5, z: 72, side: -1, name: null, signType: null },
    ],
  };

  const snapshot = {
    venus: { x: 0, z: 20, heading: 0.5 },
    cupids: [
      { id: 0, name: 'CUPID-I', x: -3, z: 35 },
      { id: 1, name: 'CUPID-II', x: 4, z: 80 },
    ],
    vehicles: [
      { id: 'v-0', x: 2.2, z: 45, heading: 0, collector: false },
      { id: 'v-1', x: -2.2, z: 95, heading: Math.PI, collector: true },
    ],
    // Even if unrelated bronze metadata were ever passed, directory must never expose Bronzes
    bronzes: [{ id: 'bronze-1', name: 'Requested Head', x: 5, z: 50 }],
  };

  const dir = buildTacticalDirectory(sampleGeometry, snapshot, { x: 0, z: 60 });

  assert.equal(dir.venus.name, 'Venus');
  assert.equal(dir.clinic.name, 'Quadrupedal Clinic');
  assert.equal(dir.arch.name, 'Igùn Street Entrance Arch');
  assert.equal(dir.marketStalls.length, 5, 'only signed stalls are listed individually');
  assert.deepEqual(
    dir.marketStalls.map(s => s.name),
    [
      'Super Weaving Salon',
      '100% Repatriated. 100% Authentic.',
      'Restitution Sale',
      'Super Weaving Salon',
      'Buy Back Your Heritage',
    ],
  );
  // Duplicate authored salon signage disambiguated by real street side
  assert.equal(dir.marketStalls[0].detail, 'East side');
  assert.equal(dir.marketStalls[3].detail, 'West side');
  assert.equal(dir.marketStalls[1].detail, null);

  assert.equal(dir.cupids.length, 2);
  assert.equal(dir.vehicles.length, 2);
  assert.equal(dir.waypoint.name, 'My Waypoint');
  assert.equal(dir.waypoint.distance, 40);
  assert.equal(formatDistanceMeters(dir.waypoint.distance), '40 m');
  assert.equal('bronzes' in dir, false, 'requested Bronzes are never revealed');
});

test('Overview camera preserves true spatial proportions and round-trips world/screen coordinates', () => {
  const cam = computeOverviewCamera(DEFAULT_MAP_BOUNDS, 1000, 800);
  assert.equal(cam.zoom, TACTICAL_MAP_ZOOM.min);
  assert.ok(cam.basePxPerMeter > 0);

  // Check exact round-trip of worldToScreen <-> screenToWorld
  const sample = { x: 6.4, z: 74.2 };
  const screen = worldToScreen(sample.x, sample.z, cam, 1000, 800);
  const back = screenToWorld(screen.sx, screen.sy, cam, 1000, 800);
  assert.ok(Math.abs(back.x - sample.x) < 1e-6);
  assert.ok(Math.abs(back.z - sample.z) < 1e-6);

  // North-up fixed orientation: higher z maps to smaller screen y
  const southPt = worldToScreen(0, 10, cam, 1000, 800);
  const northPt = worldToScreen(0, 90, cam, 1000, 800);
  assert.ok(northPt.sy < southPt.sy);

  // Isotropic spatial proportions: 10m east equals 10m north in screen pixels
  const origin = worldToScreen(0, 0, cam, 1000, 800);
  const tenEast = worldToScreen(10, 0, cam, 1000, 800);
  const tenNorth = worldToScreen(0, 10, cam, 1000, 800);
  assert.ok(Math.abs((tenEast.sx - origin.sx) - (origin.sy - tenNorth.sy)) < 1e-6);
});

test('Opening the expanded map zooms in to fit the viewport centered on Venus and Recenter preserves zoom', () => {
  const tacticalSource = fs.readFileSync(path.join(ROOT, 'public/episode-one/tactical-map.js'), 'utf8');
  const venus = { x: 1.5, z: 42 };
  const initial = computeInitialVenusCamera(DEFAULT_MAP_BOUNDS, 1100, 760, venus);
  const overview = computeOverviewCamera(DEFAULT_MAP_BOUNDS, 1100, 760);

  // Zoomed in substantially past full-street overview to fit the street width to the viewport
  assert.ok(initial.zoom > overview.zoom);
  assert.ok(initial.zoom >= TACTICAL_MAP_ZOOM.focusZoom);
  assert.ok(initial.zoom <= TACTICAL_MAP_ZOOM.max);

  // Centered directly on Venus's current world position
  assert.ok(Math.abs(initial.centerX - venus.x) < 1e-6);
  assert.ok(Math.abs(initial.centerZ - venus.z) < 1e-6);

  // Preserves isotropic proportions & fixed north-up orientation
  const vScreen = worldToScreen(venus.x, venus.z, initial, 1100, 760);
  assert.ok(Math.abs(vScreen.sx - 550) < 1e-6);
  assert.ok(Math.abs(vScreen.sy - 380) < 1e-6);
  const north = worldToScreen(venus.x, venus.z + 10, initial, 1100, 760);
  const east = worldToScreen(venus.x + 10, venus.z, initial, 1100, 760);
  assert.ok(north.sy < vScreen.sy);
  assert.ok(Math.abs((east.sx - vScreen.sx) - (vScreen.sy - north.sy)) < 1e-6);

  // openMap initializes from computeInitialVenusCamera rather than full overview,
  // and recenterOnVenus preserves targetCamera.zoom without resetting zoom.
  assert.match(tacticalSource, /const initial = computeInitialVenusCamera\(bounds, viewportW, viewportH, directory\.venus\);/);
  assert.match(tacticalSource, /function recenterOnVenus\(\) \{[\s\S]*?centerOnWorld\(directory\.venus\.x, directory\.venus\.z, targetCamera\.zoom\);/);
});

test('Camera pan and zoom stay clamped within playable Igùn Street limits', () => {
  const cam = computeOverviewCamera(DEFAULT_MAP_BOUNDS, 1000, 800);

  // Overview stays centered even if extreme pan is requested
  const overviewClamped = clampCameraCenter(999, -999, 1, DEFAULT_MAP_BOUNDS, 1000, 800, cam.basePxPerMeter);
  assert.equal(overviewClamped.zoom, 1);
  assert.equal(overviewClamped.centerX, (DEFAULT_MAP_BOUNDS.west + DEFAULT_MAP_BOUNDS.east) * 0.5);
  assert.equal(overviewClamped.centerZ, (DEFAULT_MAP_BOUNDS.south + DEFAULT_MAP_BOUNDS.north) * 0.5);

  // Zoomed-in pan is bounded within street bounds and zoom is clamped to [min, max]
  const zoomed = clampCameraCenter(500, 500, 99, DEFAULT_MAP_BOUNDS, 1000, 800, cam.basePxPerMeter);
  assert.equal(zoomed.zoom, TACTICAL_MAP_ZOOM.max);
  assert.ok(zoomed.centerX <= DEFAULT_MAP_BOUNDS.east);
  assert.ok(zoomed.centerZ <= DEFAULT_MAP_BOUNDS.north);

  const zoomedMin = clampCameraCenter(-500, -500, 0.2, DEFAULT_MAP_BOUNDS, 1000, 800, cam.basePxPerMeter);
  assert.equal(zoomedMin.zoom, TACTICAL_MAP_ZOOM.min);
  assert.ok(zoomedMin.centerX >= DEFAULT_MAP_BOUNDS.west);
  assert.ok(zoomedMin.centerZ >= DEFAULT_MAP_BOUNDS.south);
});

test('Custom waypoint validation rejects out-of-bounds or inaccessible buildings and computes distance', () => {
  const isClear = (x, z) => Math.abs(x) <= 7.5 && z >= -25 && z <= 140;

  assert.equal(validateWaypointLocation(0, 40, DEFAULT_MAP_BOUNDS, isClear), true);
  assert.equal(validateWaypointLocation(14, 40, DEFAULT_MAP_BOUNDS, isClear), false, 'building interior blocked');
  assert.equal(validateWaypointLocation(-99, 40, DEFAULT_MAP_BOUNDS, isClear), false, 'out of bounds rejected');
  assert.equal(computeDistanceMeters({ x: 0, z: 0 }, { x: 3, z: 4 }), 5);
});

test('Minimap waypoint edge indicator shows in-bounds waypoint directly and clamps off-screen waypoints to border', () => {
  const inside = computeWaypointEdgeIndicator(42, 65, 7);
  assert.equal(inside.offscreen, false);
  assert.equal(inside.left, 42);
  assert.equal(inside.top, 65);

  // Waypoint directly north (topPct = -80) clamps to top edge pointing straight up (0 rad)
  const north = computeWaypointEdgeIndicator(50, -80, 7);
  assert.equal(north.offscreen, true);
  assert.equal(north.left, 50);
  assert.equal(north.top, 7);
  assert.ok(Math.abs(north.angleRad) < 1e-6);

  // Waypoint directly east (leftPct = 180) clamps to right edge pointing east (+PI/2 rad)
  const east = computeWaypointEdgeIndicator(180, 50, 7);
  assert.equal(east.offscreen, true);
  assert.equal(east.left, 93);
  assert.equal(east.top, 50);
  assert.ok(Math.abs(east.angleRad - Math.PI / 2) < 1e-6);
});

test('Detailed cartography mode renders richer expanded details without altering compact minimap output', () => {
  const makeFakeCtx = () => {
    const ops = [];
    return {
      ops,
      fillStyle: '',
      strokeStyle: '',
      lineWidth: 1,
      lineCap: 'butt',
      font: '',
      textAlign: 'left',
      textBaseline: 'alphabetic',
      clearRect: (...a) => ops.push(['clearRect', ...a]),
      fillRect: (...a) => ops.push(['fillRect', ...a]),
      strokeRect: (...a) => ops.push(['strokeRect', ...a]),
      beginPath: () => ops.push(['beginPath']),
      moveTo: (...a) => ops.push(['moveTo', ...a]),
      lineTo: (...a) => ops.push(['lineTo', ...a]),
      quadraticCurveTo: (...a) => ops.push(['quadraticCurveTo', ...a]),
      arc: (...a) => ops.push(['arc', ...a]),
      fill: () => ops.push(['fill']),
      stroke: () => ops.push(['stroke']),
      save: () => ops.push(['save']),
      restore: () => ops.push(['restore']),
      setLineDash: (...a) => ops.push(['setLineDash', ...a]),
      fillText: (...a) => ops.push(['fillText', ...a]),
    };
  };

  const geometry = {
    bounds: DEFAULT_MAP_BOUNDS,
    roads: [{ left: -5.25, near: -30, right: 5.25, far: 151, kind: 'main' }],
    sidewalks: [{ left: -8.1, near: -3.6, right: -5.25, far: 131.8 }],
    houses: [{ x: 10, z: 20, w: 6, d: 10, side: 1, isClinic: false, verandaDepth: 1.4 }],
    stalls: [{ left: 5.5, right: 7.5, near: 10, far: 15, side: 1, kind: 'intact', name: 'Restitution Sale' }],
    umbrellas: [{ x: -9, z: -2, r: 1.4 }],
    trees: [[16, 40, 2.0]],
    parkingBays: [{ x: -17, z: 20, w: 2.8, d: 5.2 }],
    arch: { inner: 5.5, outer: 7.4, depth: 0.72, humpWidth: 5.2, humpHalf: 0.85 },
  };

  const compactCtx = makeFakeCtx();
  drawMinimapCartography(compactCtx, geometry, 140, 210);
  const detailedCtx = makeFakeCtx();
  drawMinimapCartography(detailedCtx, geometry, 640, 1400, { detailed: true, hideArchLabel: true });

  assert.ok(detailedCtx.ops.length > compactCtx.ops.length, 'detailed mode adds cartographic detail');
  assert.ok(compactCtx.ops.some(op => op[0] === 'fillText' && op[1] === 'GATE'));
  assert.ok(!detailedCtx.ops.some(op => op[0] === 'fillText' && op[1] === 'GATE'), 'expanded map hides redundant tiny GATE label');
});

test('Bottom control strip provides distinct keyboard and controller prompts for all required actions', () => {
  const required = ['zoom', 'pan', 'select', 'waypoint', 'recenter', 'reset', 'back'];
  for (const mode of ['keyboard', 'gamepad']) {
    const actions = CONTROL_HINTS[mode].map(h => h.action);
    for (const action of required) {
      assert.ok(actions.includes(action), `${mode} control hints include ${action}`);
    }
  }
  assert.notDeepEqual(CONTROL_HINTS.keyboard, CONTROL_HINTS.gamepad);
});

test('Restitution FM is listed in the tactical map directory as a pastel-blue landmark like the clinic', () => {
  const tacticalSource = fs.readFileSync(new URL('../public/episode-one/tactical-map.js', import.meta.url), 'utf8');
  assert.match(tacticalSource, /radio:\s*'#92C5EB'/);
  assert.match(tacticalSource, /case 'radio':/);
  assert.match(tacticalSource, /if \(directory\.radio\)/);

  const dir = buildTacticalDirectory(
    {
      bounds: DEFAULT_MAP_BOUNDS,
      clinic: { x: -10.5, z: 110, side: -1 },
      restitutionFm: { name: 'Restitution FM', x: 11.63, z: 25.08, side: 1 },
      arch: { inner: 5.5, outer: 7.4 },
      stalls: [],
    },
    { venus: { x: 0, z: 10, heading: 0 }, vehicles: [], cupids: [] },
    null,
  );

  assert.ok(dir.radio, 'Restitution FM should appear in the directory');
  assert.equal(dir.radio.id, 'restitution-fm');
  assert.equal(dir.radio.kind, 'radio');
  assert.equal(dir.radio.name, 'Restitution FM');
  assert.equal(dir.radio.x, 11.63);
  assert.equal(dir.radio.z, 25.08);
});
