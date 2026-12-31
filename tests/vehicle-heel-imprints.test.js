import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {
  HEEL_IMPRINT_ATLAS_SIZE,
  IMPRINT_ATLAS_CELLS,
  MAX_VEHICLE_IMPRINTS,
  buildVehicleDamageGeometry,
  getRoofBounds,
  recordVehicleImprint,
  sampleVehicleRoofSurface,
  worldDirectionToVehicleLocal,
} from '../public/episode-one/vehicle-heel-imprints.js';

test('each high-heel imprint emits exactly 1 quad (2 triangles / 72 floats) flush with the curved roof', () => {
  const marks = [];
  recordVehicleImprint(marks, {
    type: 'bus',
    u: 0.12,
    w: 0.25,
    action: 'land',
    impactVelocity: 6.5,
    fwdU: 0,
    fwdW: -1,
    side: 'L',
    random: () => 0.5,
  });
  recordVehicleImprint(marks, {
    type: 'bus',
    u: -0.18,
    w: 0.25,
    action: 'land',
    impactVelocity: 6.5,
    fwdU: 0,
    fwdW: -1,
    side: 'R',
    random: () => 0.5,
  });

  assert.equal(marks.length, 2);
  assert.equal(marks[0].kind, 'landA');
  assert.equal(marks[1].kind, 'landB');

  const geom = buildVehicleDamageGeometry('bus', marks);
  // 2 marks * 6 vertices * 12 floats = 144 floats (4 triangles total vs 192 triangles previously).
  assert.equal(geom.length, 2 * 6 * 12);

  // Every vertex must sit flush on the bus roof (2.2 + ~0.004 lift), never protruding like a volcano cone.
  for (let i = 0; i < geom.length; i += 12) {
    const px = geom[i];
    const py = geom[i + 1];
    const pz = geom[i + 2];
    const expectedY = sampleVehicleRoofSurface('bus', px, pz) + 0.004;
    assert.ok(Math.abs(py - expectedY) < 1e-6, `vertex y=${py} should match curved roof ${expectedY}`);
    assert.ok(py >= 2.03 && py <= 2.21, `vertex y=${py} must stay flush on bus roof`);
  }
});

test('high-heel landing and walk imprints keep realistic stiletto scale and never grow into giant circles', () => {
  const marks = [];
  // Repeated hard landings on the same spot should deepen subtly, not balloon to 0.44m radius.
  for (let i = 0; i < 10; i++) {
    recordVehicleImprint(marks, {
      type: 'bus',
      u: 0,
      w: 0.1,
      action: 'land',
      impactVelocity: 12,
      fwdU: 0,
      fwdW: -1,
      side: 'L',
      random: () => 0.5,
    });
  }
  assert.equal(marks.length, 1);
  assert.ok(marks[0].halfW <= 0.065, `landing halfW ${marks[0].halfW} should stay stiletto-proportioned`);
  assert.ok(marks[0].halfL <= 0.13, `landing halfL ${marks[0].halfL} should stay stiletto-proportioned`);
  assert.ok(marks[0].halfL > marks[0].halfW * 1.6, 'landing imprint should be shoe-elongated, not a circle');
  assert.ok(marks[0].intensity <= 0.98);

  const walkMarks = [];
  recordVehicleImprint(walkMarks, {
    type: 'keke',
    u: 0.05,
    w: 0.1,
    action: 'walk',
    impactVelocity: 1.5,
    fwdU: 0,
    fwdW: -1,
    random: () => 0.5,
  });
  assert.equal(walkMarks[0].kind, 'tap');
  assert.ok(walkMarks[0].halfW <= 0.036, `walk tap halfW ${walkMarks[0].halfW} should be compact`);
  assert.ok(walkMarks[0].halfL <= 0.042, `walk tap halfL ${walkMarks[0].halfL} should be compact`);
});

test('roof imprints clamp safely inside bus and keke roof bounds and respect the 64-mark cap', () => {
  for (const type of ['bus', 'keke']) {
    const bounds = getRoofBounds(type);
    const marks = [];
    recordVehicleImprint(marks, {
      type,
      u: bounds.halfWidth,
      w: bounds.back,
      action: 'land',
      impactVelocity: 5,
      fwdU: 0.707,
      fwdW: 0.707,
      random: () => 0.5,
    });
    assert.ok(Math.abs(marks[0].u) < bounds.halfWidth, `${type} imprint center u must stay inside roof deck`);
    assert.ok(marks[0].w < bounds.back, `${type} imprint center w must stay inside roof deck`);
  }

  const manyMarks = [];
  for (let i = 0; i < MAX_VEHICLE_IMPRINTS + 15; i++) {
    recordVehicleImprint(manyMarks, {
      type: 'bus',
      u: ((i % 8) - 3.5) * 0.14,
      w: -1.0 + Math.floor(i / 8) * 0.22,
      action: 'walk',
      random: () => 0.5,
    });
  }
  assert.equal(manyMarks.length, MAX_VEHICLE_IMPRINTS);
  const geom = buildVehicleDamageGeometry('bus', manyMarks);
  assert.equal(geom.length, MAX_VEHICLE_IMPRINTS * 6 * 12);
});

test('worldDirectionToVehicleLocal accurately rotates Venus facing into vehicle local space', () => {
  const straight = worldDirectionToVehicleLocal(0, 1, 0);
  assert.ok(Math.abs(straight.fwdU) < 1e-6 && Math.abs(straight.fwdW - 1) < 1e-6);

  const rotated = worldDirectionToVehicleLocal(1, 0, Math.PI / 2);
  assert.ok(Math.abs(rotated.fwdU) < 1e-6 && Math.abs(rotated.fwdW - 1) < 1e-6);

  assert.equal(worldDirectionToVehicleLocal(NaN, 1, 0), null);
});

test('atlas UV cells are well-separated and igun-street + idia-player wire the blend-pass heel decals', () => {
  assert.equal(HEEL_IMPRINT_ATLAS_SIZE, 256);
  for (const cell of Object.values(IMPRINT_ATLAS_CELLS)) {
    assert.ok(cell.u0 >= 0 && cell.u1 <= 1 && cell.u1 > cell.u0);
    assert.ok(cell.v0 >= 0 && cell.v1 <= 1 && cell.v1 > cell.v0);
  }

  const streetSrc = fs.readFileSync(new URL('../public/episode-one/igun-street.js', import.meta.url), 'utf8');
  assert.match(streetSrc, /if\(mode==20(?:\|\|mode==21)?\)\{/);
  assert.match(streetSrc, /draw\(v\.damageMesh,\s*20,\s*heelDamageTex\)/);
  assert.match(streetSrc, /gl\.enable\(gl\.POLYGON_OFFSET_FILL\)/);
  assert.doesNotMatch(streetSrc, /if\s*\(v\.damageMesh\)\s*draw\(v\.damageMesh\);/);
  assert.match(streetSrc, /vehicleDamage\.delete\(v\)/);

  const playerSrc = fs.readFileSync(new URL('../public/episode-one/idia-player.js', import.meta.url), 'utf8');
  assert.match(playerSrc, /dirX,/);
  assert.match(playerSrc, /dirZ,/);
  assert.match(playerSrc, /side,/);
  assert.match(playerSrc, /cachedFootBones/);
});
