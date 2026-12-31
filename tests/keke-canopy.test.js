import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {
  ARCH_END, ARCH_START, CANOPY_BACK, CANOPY_FRONT, DOOR_TOP,
  canopyArc, canopyBelt, canopyHeight, canopyHem, canopySection, canopySide,
} from '../public/episode-one/keke-canopy.js';
import { getRoofBounds, sampleVehicleRoofSurface } from '../public/episode-one/vehicle-heel-imprints.js';

test('the fabric hood is continuous from roof to side walls and rolls down at the back', () => {
  for (let z = CANOPY_FRONT; z <= CANOPY_BACK; z += .02) {
    const { half, crown, gutter } = canopySection(z), arc = canopyArc(z);
    assert.ok(Math.abs(arc[0][0] + half) < 1e-6 && Math.abs(arc[0][1] - gutter) < 1e-6);
    assert.ok(Math.abs(canopySide(gutter, z) - half) < 1e-6, 'wall meets roof');
    assert.ok(Math.abs(canopyHeight(0, z) - crown) < 1e-6);
  }
  assert.ok(canopySection(.3).crown - canopySection(CANOPY_BACK).crown > .25);
});

test('the doorway stays open under an arch, then the cloth reaches the bodywork', () => {
  assert.ok(Math.abs(canopyHem(ARCH_START) - DOOR_TOP) < 1e-6);
  assert.ok(Math.abs(canopyHem(ARCH_END) - canopyBelt(ARCH_END)) < 1e-6);
  assert.ok(canopyHem(.3) > 1.55, 'headroom through most of the door');
});

test('the roof stays flat enough to ride and heel marks sit on the cloth', () => {
  const bounds = getRoofBounds('keke');
  for (let z = -.3; z <= .6; z += .05) for (const x of [-.4, 0, .4]) {
    assert.ok(canopyHeight(x, z) > 1.9 && canopyHeight(x, z) <= 1.98);
  }
  for (let z = bounds.front; z <= bounds.back; z += .05)
    assert.ok(Math.abs(sampleVehicleRoofSurface('keke', 0, z) - canopyHeight(0, z)) < .006);
});

test('the hood uses its own cloth finish on roof, sides and back', () => {
  const source = fs.readFileSync('public/episode-one/igun-street.js', 'utf8');
  assert.match(source, /bool canvas=mode==0&&c\.a>21\.5&&c\.a<22\.5;/);
  assert.match(source, /const CANVAS = 22;/);
  assert.match(source, /kekeHood\(c, cloth\);/);
});
