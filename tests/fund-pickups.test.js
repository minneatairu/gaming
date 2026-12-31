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
  assert.ok(!labels[2].classList.contains('announced'));
  assert.equal(labels.filter(label => label.classList.contains('near')).length, 0);
  assert.equal(nearby, 0, 'a distant announcement is not proximity');
  update({ x: 0, z: -7 }, 0, '', false);
  assert.equal(labels[2].textContent, 'Bronze 2');
  assert.ok(labels[2].classList.contains('near'));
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

test('explicit eligible identities close on the third distinct wrong item', () => {
  const source = fs.readFileSync('public/episode-one/auction-chances.js', 'utf8');
  const create = new Function(source.replace('export function', 'return function'))();
  const lots = Array.from({ length: 23 }, (_, i) => ({ id: 'lot-' + i }));
  const session = create(lots, lots.slice(0, 16).map(lot => lot.id));
  assert.equal(new Set(session.valid.map(item => item.id)).size, 16);
  assert.deepEqual(session.valid, lots.slice(0, 16));
  assert.deepEqual(session.select(lots[0].id), { kind: 'collected' });
  assert.deepEqual(session.select(lots[0].id), { kind: 'ignored' });
  for (const [index, chances] of [[16, 2], [17, 1], [18, 0]]) {
    assert.deepEqual(session.select(lots[index].id), { kind: 'wrong', chances });
    assert.deepEqual(session.select(lots[index].id), { kind: 'ignored' });
  }
  assert.deepEqual(session.select(lots[1].id), { kind: 'ignored' });
  assert.equal(session.resetChances(), 3);
  assert.deepEqual(session.select(lots[0].id), { kind: 'ignored' });
  assert.deepEqual(session.select(lots[16].id), { kind: 'ignored' });
  assert.deepEqual(session.select(lots[19].id), { kind: 'wrong', chances: 2 });
  const nextPool = create(lots, lots.slice(4, 20).map(lot => lot.id));
  assert.notDeepEqual(nextPool.valid, session.valid);
  assert.deepEqual(nextPool.select(lots[0].id), { kind: 'wrong', chances: 2 });
});

test('CUPID collection atomically claims a valid Bronze without deducting chances and prevents duplicate ownership', () => {
  const source = fs.readFileSync('public/episode-one/auction-chances.js', 'utf8');
  const create = new Function(source.replace('export function', 'return function'))();
  const lots = Array.from({ length: 23 }, (_, i) => ({ id: 'lot-' + i }));
  const session = create(lots, lots.slice(0, 16).map(lot => lot.id));

  // Valid Bronze collected by CUPIDs leaves player's 3 chances untouched and blocks subsequent Venus collection.
  assert.equal(session.getChances(), 3);
  assert.deepEqual(session.collectByCupid(lots[0].id), { kind: 'cupid-collected', remaining: 15 });
  assert.equal(session.getChances(), 3, 'CUPID collection must not deduct player chances');
  assert.equal(session.isValid(lots[0].id), false);
  assert.equal(session.isCupidCollected(lots[0].id), true);
  assert.deepEqual(session.select(lots[0].id), { kind: 'ignored' }, 'Venus cannot collect a Bronze already in CUPID possession');
  assert.deepEqual(session.collectByCupid(lots[0].id), { kind: 'ignored' }, 'CUPIDs cannot collect the same Bronze twice');

  // If Venus collects first, simultaneous/subsequent CUPID claim is rejected.
  assert.deepEqual(session.select(lots[1].id), { kind: 'collected' });
  assert.deepEqual(session.collectByCupid(lots[1].id), { kind: 'ignored' }, 'CUPIDs cannot claim a Bronze already collected by Venus');

  // Non-eligible decoy items cannot be collected by CUPIDs.
  assert.deepEqual(session.collectByCupid(lots[18].id), { kind: 'ignored' });

  // Collecting all remaining eligible Bronzes brings remainingCount to 0.
  for (let i = 2; i < 16; i++) {
    const res = session.collectByCupid(lots[i].id);
    assert.equal(res.kind, 'cupid-collected');
  }
  assert.equal(session.remainingCount(), 0);
  assert.equal(session.getChances(), 3);
});

test('removeByCupid immediately disables player interaction, runs a brief neutral removal animation, and removes the sphere', () => {
  const labels = [];
  const added = [];
  const removed = [];
  const collected = [];
  const document = { createElement() {
    const classes = new Set();
    return {
      style: {},
      remove() { this.removed = true; },
      classList: {
        contains: key => classes.has(key),
        toggle: (key, active) => active ? classes.add(key) : classes.delete(key),
      },
    };
  }};
  const source = fs.readFileSync('public/episode-one/fund-pickups.js', 'utf8');
  const create = vm.runInNewContext(source.replace('export ', '') + '\ncreateFundPickups', { document });
  class MockMaterial {
    constructor(opts = {}) { Object.assign(this, opts); this.opacity = 1; }
    clone() { return new MockMaterial({ ...this }); }
    dispose() { this.disposed = true; }
  }
  const THREE = {
    Raycaster: class { setFromCamera() {} intersectObjects() { return []; } },
    SphereGeometry: class { dispose() {} },
    MeshStandardMaterial: MockMaterial,
    Vector3: class { project() { this.x = this.y = this.z = 0; } },
    Mesh: class {
      constructor(g, m) {
        this.geometry = g;
        this.material = m;
        this.position = { x: 0, y: 0, z: 0, set(x, y, z) { Object.assign(this, { x, y, z }); } };
        this.scale = { value: 1, setScalar(v) { this.value = v; } };
      }
      getWorldPosition(target) { Object.assign(target, this.position); }
    },
  };
  const lots = [
    { id: 'lot-0', name: 'Bronze Head', amount: 5000 },
    { id: 'lot-1', name: 'Bronze Plaque', amount: 8000 },
  ];
  const update = create(
    THREE,
    { add: m => added.push(m), remove: m => removed.push(m) },
    0,
    { append: el => labels.push(el) },
    {},
    lots,
    [[0, 0], [25, 0]],
    lot => { collected.push(lot); return true; },
    null,
    null,
    ['lot-0', 'lot-1']
  );

  const info = update.removeByCupid('lot-0', { reduced: false });
  assert.equal(info?.lot.id, 'lot-0');
  assert.equal(labels[0].removed, true, 'label should be removed immediately');
  assert.equal(update.hasLot('lot-0'), false, 'Bronze should no longer be available for pickup');
  assert.equal(update.collectById('lot-0'), false, 'direct interaction with CUPID-collected Bronze must be disabled');
  assert.deepEqual(Array.from(update.getNearbyCandidates({ x: 0, z: 0 }).map(c => c.id)), [], 'CUPID-collected Bronze must not appear in nearby interaction candidates');
  assert.deepEqual(Array.from(update.getTargets().map(t => t.id)), ['lot-1'], 'CUPID-collected Bronze must be excluded from active targets');
  assert.equal(update.getRemovingCount(), 1, 'removal animation should be active');

  // Walking directly over the removed spot must not trigger player collection.
  update({ x: 0, z: 0 }, 0, '', false, null, 0.2);
  assert.deepEqual(collected, []);
  assert.ok(added[0].scale.value < 1 && added[0].material.opacity < 1, 'brief removal animation should shrink and fade the Bronze');

  // Finish the animation (0.55s total; dt clamped to 0.1s per tick) -> sphere removed and cloned material disposed.
  for (let i = 0; i < 5; i++) update({ x: 0, z: 0 }, 0, '', false, null, 0.1);
  assert.equal(update.getRemovingCount(), 0);
  assert.ok(removed.includes(added[0]), 'sphere must be removed from the 3D world after animation completes');
  assert.equal(added[0].material.disposed, true);
});


test('tutorial manual interaction reuses pickups without collecting on contact, and cleanup leaves the lot list intact', () => {
  const source = fs.readFileSync('public/episode-one/fund-pickups.js', 'utf8');
  const labels = [], objects = [], collected = [];
  const create = vm.runInNewContext(source.replace('export ', '') + '\ncreateFundPickups', {
    document: { createElement() { const label = { style: {}, classList: { contains: () => false, toggle() {} }, remove() {} }; labels.push(label); return label; } },
  });
  class Vec { constructor() { this.x=0;this.y=0;this.z=0; } set(x,y,z) { Object.assign(this,{x,y,z});return this; } project() { this.x=0;this.y=0;this.z=0;return this; } }
  const THREE = { Vector3: Vec, SphereGeometry: class { dispose() {} }, MeshStandardMaterial: class { dispose() {} },
    Mesh: class { constructor() { this.position=new Vec(); } getWorldPosition(out) { return out.set(this.position.x,this.position.y,this.position.z); } },
  };
  const lots = [{ id: 'practice', name: 'Bronze', amount: 500 }];
  const update = create(THREE, { add: obj => objects.push(obj), remove() {} }, 0, { append() {} }, {}, lots, [[0,0]], lot => { collected.push(lot.id); return true; }, null, null, ['practice'], { automaticCollection: false });
  update({x:0,y:0,z:0}, 0, 'practice', true, null, .1);
  assert.equal(collected.length, 0);
  assert.equal(update.collectById('practice'), true);
  assert.deepEqual(collected, ['practice']);
  update.clear();
  assert.deepEqual(lots.map(l => l.id), ['practice']);
});

test('suspending live pickups for replay preserves collected inventory and resumes only the remaining lot', () => {
  const source=fs.readFileSync('public/episode-one/fund-pickups.js','utf8');
  const meshes=[],labels=[],collected=[];
  const create=vm.runInNewContext(source.replace('export ','')+'\ncreateFundPickups',{document:{createElement(){const label={hidden:false,style:{},classList:{contains:()=>false,toggle(){}},remove(){this.removed=true;}};labels.push(label);return label;}}});
  class Vec{constructor(){this.x=this.y=this.z=0;}set(x,y,z){Object.assign(this,{x,y,z});return this;}project(){return this;}}
  const THREE={Vector3:Vec,SphereGeometry:class{dispose(){}},MeshStandardMaterial:class{dispose(){}},Mesh:class{constructor(){this.visible=true;this.position=new Vec();meshes.push(this);}getWorldPosition(out){return out.set(this.position.x,this.position.y,this.position.z);}}};
  const lots=[{id:'already-sold',name:'First',amount:50},{id:'remaining',name:'Second',amount:75}];
  const update=create(THREE,{add(){},remove(){}},0,{append(){}},{},lots,[[0,0],[30,0]],lot=>{collected.push(lot.id);return true;});
  update({x:0,y:0,z:0},0,'',true,null,.1);
  assert.deepEqual(collected,['already-sold']);
  update.setVisible(false);
  assert.equal(meshes[1].visible,false);assert.equal(labels[1].hidden,true);
  update({x:30,y:0,z:0},0,'',true,null,.1);
  assert.deepEqual(collected,['already-sold']);
  update.setVisible(true);
  assert.equal(meshes[1].visible,true);assert.equal(labels[1].hidden,false);
  assert.deepEqual(Array.from(update.getTargets(),t=>t.id),['remaining']);
  update({x:30,y:0,z:0},0,'',true,null,.1);
  assert.deepEqual(collected,['already-sold','remaining']);
});
