const test = require('node:test');
const assert = require('node:assert/strict');
const source = require('node:fs').readFileSync('public/episode-one/igun-street.js', 'utf8');

const start = source.indexOf('  const bodyLooks = new WeakMap();');
const end = source.indexOf('  const hasDriver', start);
const bodyLook = new Function(`${source.slice(start, end)}; return bodyLook;`)();
const vehicle = (type, id) => ({ type, plateNumber: `U-${String(id).padStart(5, '0')}` });

test('a vehicle keeps its wear, and no two in the fleet look alike', () => {
  const first = vehicle('bus', 3);
  assert.equal(bodyLook(first), bodyLook(first), 'computed once per vehicle');
  assert.deepEqual(bodyLook(vehicle('bus', 3)), bodyLook(first), 'the plate decides, so a returning vehicle matches');
  const looks = Array.from({ length: 21 }, (_, i) => JSON.stringify(bodyLook(vehicle('bus', i + 1)).wear));
  assert.equal(new Set(looks).size, looks.length);
});

test('wear stays within believable limits', () => {
  for (const type of ['bus', 'keke']) for (let id = 1; id < 140; id++) {
    const look = bodyLook(vehicle(type, id));
    assert.ok(look.wear[0] > 0.4 && look.wear[0] < 1.8);
    assert.equal(look.wounds.length, 20);
    assert.ok([...look.wounds].every(Number.isFinite));
    assert.ok(look.tint.every(value => value > 0.8 && value < 1.2), 'fading keeps the fleet red and yellow');
  }
});

test('wear is switched off again after each body, so other painted things stay clean', () => {
  assert.match(source, /uniform4fv\(U\.bodyWear, look\.wear\);[\s\S]{0,260}draw\(m\.m\);\s*gl\.uniform4f\(U\.bodyWear, 0, 0, 0, 0\)/);
});
