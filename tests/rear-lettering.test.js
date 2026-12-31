import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const street = fs.readFileSync(new URL('../public/episode-one/igun-street.js', import.meta.url), 'utf8');

test('the bus rear lettering is placed from the glass, so moving the pane cannot bury it', () => {
  const recess = Number(street.match(/const BUS_GLASS_RECESS = ([\d.]+);/)[1]);
  const rear = Number(street.match(/\brear = ([\d.]+),/)[1]);
  const z = new Function('BUS_GLASS_RECESS', `return ${street.match(/bus: \{ width: 1\.4,[^}]*? z: ([^,]+),/)[1]}`)(recess);
  assert.equal(street.match(/-BUS_GLASS_RECESS\)/g).length, 2, 'the pane itself uses the recess');
  assert.ok(z > rear - recess + .003 && z < rear, 'just outside the glass and still inside the frame');
});

test('number plates sit on a holder on the bodywork, not in mid-air', () => {
  const plates = new Function(`return ${street.match(/const REAR_PLATES = (\{[\s\S]*?\n  \});/)[1]}`)();
  for (const [type, rear] of [['bus', 1.91], ['keke', 1.01]]) {
    assert.ok(plates[type].body < rear, `${type}: the holder starts inside the body`);
    assert.ok(plates[type].z > rear && plates[type].z - rear < .03, `${type}: the plate lies close to it`);
    assert.match(street, new RegExp(`plateHolder\\('${type}'\\)`));
  }
  assert.doesNotMatch(street, /U-\$\{/);
});
