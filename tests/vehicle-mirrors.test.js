const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const street = fs.readFileSync(path.join(__dirname, '../public/episode-one/igun-street.js'), 'utf8');
const number = pattern => Number(street.match(pattern)[1]);

test('oversized side mirrors clear the oncoming lane', () => {
  const block = street.match(/const KEKE_MIRROR = [\s\S]*?\n  };/)[0];
  const { SIDE_MIRRORS } = new Function(`${block}; return { SIDE_MIRRORS };`)();
  const scale = number(/const VEHICLE_SCALE = ([\d.]+)/), gap = 2 * number(/const laneOffset = ([\d.]+)/);
  const tip = mirror => scale * (mirror.x + mirror.halfWidth);
  const { bus, keke } = SIDE_MIRRORS;
  for (const [a, b] of [[bus, bus], [bus, keke], [keke, keke]])
    assert.ok(tip(a.traffic) + tip(b.traffic) <= gap, `${tip(a.traffic)} + ${tip(b.traffic)} > ${gap}`);
  for (const mirror of [bus.pavement, bus.traffic, keke.pavement])
    assert.ok(Math.abs(mirror.halfWidth / mirror.halfHeight - 9 / 16) < 0.01, 'tall like a lorry mirror');
  assert.ok(bus.pavement.halfHeight > 2 * 0.135, 'far bigger than an ordinary mirror');
});
