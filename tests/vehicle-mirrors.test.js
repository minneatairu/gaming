const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const street = fs.readFileSync(path.join(__dirname, '../public/episode-one/igun-street.js'), 'utf8');
const number = pattern => Number(street.match(pattern)[1]);

test('small round side mirrors clear the oncoming lane', () => {
  const block = street.match(/const SIDE_MIRRORS = [\s\S]*?\n  };/)[0];
  const { bus, keke } = new Function(`${block}; return SIDE_MIRRORS;`)();
  const scale = number(/const VEHICLE_SCALE = ([\d.]+)/), gap = 2 * number(/const laneOffset = ([\d.]+)/);
  const tip = mirror => scale * (mirror.x + mirror.radius);
  for (const [a, b] of [[bus, bus], [bus, keke], [keke, keke]])
    assert.ok(tip(a) + tip(b) <= gap, `${tip(a)} + ${tip(b)} > ${gap}`);
  for (const mirror of [bus, keke]) assert.ok(mirror.radius < 0.15, 'an ordinary mirror, not a feature');
});

test('each mirror neck runs from the bodywork to the back of its mirror', () => {
  const block = street.match(/const SIDE_MIRRORS = [\s\S]*?\n  };/)[0];
  for (const mirror of Object.values(new Function(`${block}; return SIDE_MIRRORS;`)())) {
    const end = mirror.neck.at(-1);
    assert.ok(mirror.neck[0][0] < mirror.x - mirror.radius * 0.75, 'starts at the body');
    assert.ok(Math.hypot(end[0] - mirror.x, end[1] - mirror.y) < 0.01, 'meets the middle of the shell');
    for (const [x, , z] of mirror.neck) if (x > mirror.x - mirror.radius) assert.ok(z < mirror.z, 'stays behind the glass');
  }
});
