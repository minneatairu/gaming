import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const street = fs.readFileSync('public/episode-one/igun-street.js', 'utf8');

function buildDoor() {
  const from = street.indexOf('  const SLID_DOOR = {'), to = street.indexOf('  function* bus(c, lit', from);
  const points = [], glass = [], keep = list => points.push(...list.map(p => Array.from(p)));
  const context = {
    data: [], RED: 'red', shade: c => c, darkSteel: '', wornSteel: '', treadRubber: '',
    face: keep, trimPath: keep, hardwarePath: keep, rod: (a, b) => keep([a, b]),
    box: (x, y, z, w, h, d) => keep([[x - w / 2, y, z - d / 2], [x + w / 2, y + h, z + d / 2]]),
    roundedBox: (x, y, z, w, h, d) => keep([[x - w / 2, y, z - d / 2], [x + w / 2, y + h, z + d / 2]]),
    fittedBusWindow: list => glass.push(list.map(p => Array.from(p))),
    curvedBody: function* () { return [0, 0, 0, 0, 0, 0, 5, 0, 0, 0, 0, 0]; },
  };
  const { door, run } = vm.runInNewContext(`${street.slice(from, to)}\n({ door: SLID_DOOR, run: () => slidDoor('yellow').next().value })`, context);
  return { door, body: run(), points, glass };
}

test('the slid door is as wide as the doorway, clears the wheel arch and stays on the bus', () => {
  const { door, points, glass } = buildDoor();
  const [, da, db] = street.match(/da = (-[\d.]+),\s+db = ([\d.]+),/).map(Number);
  assert.ok(Math.abs((door.back - door.front) - (db - da)) < .02);
  assert.ok(Math.abs(door.front - db) < .03, 'it leaves the doorway open');
  assert.ok(door.back < 1.91, 'it stops short of the tail');
  assert.ok(-door.inner > .956, 'it hangs outside the wheel arch lip');
  assert.ok(points.every(p => p.every(Number.isFinite) && p[1] < 2.03), 'nothing rises past the gutter');
  assert.equal(glass.length, 1);
});

test('its glass matches the other windows', () => {
  assert.equal(buildDoor().body[6], 19);
});

test('only open buses carry it, and it never becomes something to stand on', () => {
  const profile = street.indexOf('vehicleProfiles.bus ??='), hung = street.indexOf('if (!doorsClosed) append(curved, yield* slidDoor(c, doorForward));');
  assert.ok(profile > 0 && hung > profile);
});

test('most open buses ride with the door half shut, but never one with a CUPID in its doorway', () => {
  const { door } = buildDoor(), half = Number(street.match(/const HALF_SHUT = ([\d.]+);/)[1]);
  const [, da, db] = street.match(/da = (-[\d.]+),\s+db = ([\d.]+),/).map(Number);
  assert.ok(Math.abs((door.front - half) - (da + db) / 2) < .03);
  assert.match(street, /doorForward = HALF_SHUT\)/);
  assert.match(street, /const loadedBus = \[yield\* bus\(busColors\[0\], true, false, 0\), yield\* bus\(busColors\[0\], false, false, 0\)\]/);
  assert.match(street, /v\.collector \|\| v\.cashDelivery .*return loadedBus\[lightVariant\]/);
});
