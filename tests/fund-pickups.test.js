const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

test('prices appear nearby, fade on departure and clear when collected', () => {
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
    SphereGeometry: class {}, MeshStandardMaterial: class {},
    Vector3: class { project() { this.x = this.y = this.z = 0; } },
    Mesh: class {
      position = { set(x,y,z) { Object.assign(this, { x,y,z }); } };
      getWorldPosition(target) { Object.assign(target, this.position); }
    },
  };
  const lots = ['$250', '£400', '€3,500', '£55', '$1,000'].map((price, i) => ({ price, id: 'lot-' + i }));
  const update = create(THREE, { add() {}, remove() {} }, 0, { append: el => labels.push(el) }, {}, lots, lot => collected.push(lot));
  const first = labels[0];
  update({ x: -7, z: 0 }, 0, '', false);
  assert.equal(first.textContent, '$250');
  assert.ok(first.classList.contains('near'));
  update({ x: 0, z: 0 }, 0, '', false);
  assert.ok(!first.classList.contains('near'));
  assert.deepEqual(collected, []);
  update({ x: -14, z: 0 }, 0, '', false);
  assert.ok(first.removed);
  assert.deepEqual(collected, [lots[0]]);
  // Removing the first sphere must not shift the remaining auction assignments.
  update({ x: 0, z: 0 }, 0, 'lot-2', false);
  assert.equal(labels[2].textContent, '€3,500');
  assert.ok(labels[2].classList.contains('announced'));
  assert.equal(labels.filter(label => label.classList.contains('near')).length, 1);
  update({ x: 0, z: 0 }, 0, 'lot-7', false);
  assert.ok(!labels[2].classList.contains('near'));
  update({ x: 7, z: 0 }, 0, '', true);
  assert.equal(labels[4].textContent, '$1,000');
  assert.ok(labels[4].classList.contains('reduced'));
});
