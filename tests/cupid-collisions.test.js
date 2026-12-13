const test = require('node:test');
const assert = require('node:assert/strict');
const source = require('node:fs').readFileSync('public/episode-one/cupid-collisions.js', 'utf8');
const separate = new Function(source.replace('export function', 'return function'))();
const cupid = x => ({ radius: 3.4, state: 'walking', model: { visible: true, position: { x, z: 0 } } });

test('head-on CUPIDs pass each other without overlapping', () => {
  const a = cupid(-12), b = cupid(12);
  const p = a.model.position, q = b.model.position;
  for (let i = 0; i < 600; i++) {
    p.x += 0.08;
    q.x -= 0.08;
    separate([a,b], null, 42, 1/60);
    assert.ok(Math.hypot(p.x - q.x, p.z - q.z) >= 9.8);
  }
  assert.ok(p.x > q.x);
});

test('a crowd agent yields to the escort and synchronizes its corrected position', () => {
  const a = cupid(0), b = cupid(9), hidden = cupid(-4);
  hidden.model.visible = false;
  let synced;
  b.navAgent = { teleport(p) { synced = { ...p }; } };
  separate([a,b,hidden], a, 42, 1/60);
  assert.deepEqual(a.model.position, { x: 0, z: 0 });
  assert.ok(b.model.position.x >= 9.8);
  assert.deepEqual(synced, b.model.position);
  assert.equal(b.navRequestedTarget, null);
  assert.equal(hidden.model.position.x, -4);
});

test('three coincident CUPIDs separate even in formation', () => {
  const group = [cupid(0), cupid(0), cupid(0)];
  group.forEach(g => g.groupPatternTarget = true);
  separate(group, null, 42, 1/60);
  for (const a of group) for (const b of group) {
    if (a === b) continue;
    const p = a.model.position, q = b.model.position;
    assert.ok(Math.hypot(p.x - q.x, p.z - q.z) >= 9.8);
  }
});
