const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

test('object names appear nearby, fade on departure and clear when collected', () => {
  const labels = [], collected = [];
  const document = { createElement() {
    const classes = new Set();
    return {
      style: {}, remove() { this.removed = true; },
      classList: {
        contains: key => classes.has(key),
        toggle: (key, active) => active ? classes.add(key) : classes.delete(key),
      },
    };
  }};
  const source = fs.readFileSync('public/episode-one/fund-pickups.js', 'utf8');
  const create = vm.runInNewContext(source.replace('export ', '') + '\ncreateFundPickups', { document });
  const THREE = {
    Raycaster: class {
      setFromCamera() {}
      intersectObjects(spheres) { return [{ object: spheres[0] }]; }
    },
    SphereGeometry: class { dispose() {} }, MeshStandardMaterial: class { dispose() {} },
    Vector3: class { project() { this.x = this.y = this.z = 0; } },
    Mesh: class {
      position = { set(x,y,z) { Object.assign(this, { x,y,z }); } };
      getWorldPosition(target) { Object.assign(target, this.position); }
    },
  };
  const lots = ['$250', '£400', '€3,500', '£55', '$1,000', '$3,000'].map((price, i) => ({ price, name: 'Bronze ' + i, id: 'lot-' + i }));
  const batches = [];
  let nearby = 0, rejected = 0;
  const update = create(THREE, { add() {}, remove() {} }, 0, { append: el => labels.push(el) }, {}, lots, [[-14, 0], [-10, -10], [0, -14], [10, -10], [14, 0]], lot => {
    if (lot === lots[5] && rejected++ === 0) return false;
    collected.push(lot);
  }, index => batches.push(index), () => nearby++, lots.slice(0, 5).map(lot => lot.id));
  const first = labels[0];
  update({ x: -7, z: 0 }, 0, '', false);
  assert.equal(first.textContent, 'Bronze 0');
  assert.ok(first.classList.contains('near'));
  update({ x: 0, z: 0 }, 0, '', false);
  assert.ok(!first.classList.contains('near'));
  update({ x: 0, z: 0 }, 0, '', false, { x: 0, y: 0 });
  assert.ok(first.classList.contains('near'));
  assert.equal(first.textContent, 'Bronze 0');
  update({ x: 0, z: 0 }, 0, '', false);
  assert.ok(!first.classList.contains('near'));
  assert.deepEqual(collected, []);
  update({ x: -14, z: 0 }, 0, '', false);
  assert.ok(first.removed);
  assert.deepEqual(collected, [lots[0]]);
  // Removing the first sphere must not shift the remaining auction assignments.
  update({ x: 0, z: 0 }, 0, 'lot-2', false);
  assert.equal(labels[2].textContent, 'Bronze 2');
  assert.ok(labels[2].classList.contains('announced'));
  assert.equal(labels.filter(label => label.classList.contains('near')).length, 1);
  assert.equal(nearby, 0, 'a distant announcement is not proximity');
  update({ x: 0, z: -7 }, 0, '', false);
  update({ x: 0, z: -8 }, 0, '', false);
  assert.equal(nearby, 1, 'the target persists after speech and fires once on approach');
  update({ x: 0, z: 0 }, 0, 'lot-7', false);
  assert.ok(!labels[2].classList.contains('near'));
  update({ x: 7, z: 0 }, 0, '', true);
  assert.equal(labels[4].textContent, 'Bronze 4');
  assert.ok(labels[4].classList.contains('reduced'));

  for (const [x,z] of [[-10,-10],[0,-14],[10,-10],[14,0]]) update({x,z}, 0, '', false);
  assert.deepEqual(collected, lots.slice(0, 5));
  assert.deepEqual(batches, [0]);
  // The next ball appears even when Venus is already at its stall.
  update({ x: -14, z: 0 }, 0, '', false);
  assert.deepEqual(batches, [0, 5]);
  assert.deepEqual(update.getTargets().map(target => target.id), [],
    'wrong items remain collectible but cannot attract Cupid encirclement');
  assert.equal(update.wrongItemAhead({ x: -8, z: 0 }, { x: -7, z: 0 }), true,
    'an active wrong item ahead of Venus should discourage circling');
  assert.equal(update.wrongItemAhead({ x: -8, z: 0 }, { x: -9, z: 0 }), false);
  assert.equal(update.wrongItemAhead({ x: -8, z: 0 }, { x: -8, z: 0 }), false);
  assert.equal(labels[5].textContent, 'Bronze 5');
  assert.deepEqual(collected, lots.slice(0, 5));
  update({ x: 0, z: 0 }, 0, '', false);
  update({ x: -14, z: 0 }, 0, '', false);
  update({ x: -14, z: 0 }, 0, '', false);
  update({ x: 0, z: 0 }, 0, '', false);
  assert.deepEqual(collected, lots.slice(0, 5));
  assert.equal(rejected, 1, 'remaining inside a rejected pickup only triggers one attempt');
  assert.equal(labels[5].removed, undefined);
  update({ x: -14, z: 0 }, 0, '', false);
  assert.deepEqual(collected, lots);
  assert.deepEqual(batches, [0, 5]);
});

test('a session draws eight unique valid lots and closes on the third distinct wrong item', () => {
  const source = fs.readFileSync('public/episode-one/auction-chances.js', 'utf8');
  const create = new Function(source.replace('export function', 'return function'))();
  const lots = Array.from({ length: 15 }, (_, i) => ({ id: 'lot-' + i }));
  const session = create(lots, () => 0);
  assert.equal(new Set(session.valid.map(item => item.id)).size, 8);
  assert.deepEqual(session.valid, lots.slice(0, 8));
  assert.deepEqual(session.select(lots[0].id), { kind: 'collected' });
  assert.deepEqual(session.select(lots[0].id), { kind: 'ignored' });
  for (const [index, chances] of [[8, 2], [9, 1], [10, 0]]) {
    assert.deepEqual(session.select(lots[index].id), { kind: 'wrong', chances });
    assert.deepEqual(session.select(lots[index].id), { kind: 'ignored' });
  }
  assert.deepEqual(session.select(lots[1].id), { kind: 'ignored' });
  assert.equal(session.resetChances(), 3);
  assert.deepEqual(session.select(lots[0].id), { kind: 'ignored' });
  assert.deepEqual(session.select(lots[8].id), { kind: 'ignored' });
  assert.deepEqual(session.select(lots[11].id), { kind: 'wrong', chances: 2 });
  const retry = create(lots, () => 0.999);
  assert.notDeepEqual(retry.valid, session.valid);
  assert.deepEqual(retry.select(lots[8].id), { kind: 'wrong', chances: 2 });
});
