const test = require('node:test');
const assert = require('node:assert/strict');
const source = require('node:fs').readFileSync('public/episode-one/cupid-traffic.js', 'utf8');
const create = new Function(source.replace('export function', 'return function'))();

function fixture(canWalk = () => true, options) {
  return create({local: p => p, canWalk}, 1, (path,d) => path.at(d),
    () => ({s:0, total:10, at:d => ({x:4-d*.3,z:d})}), () => 0,
    (v,x,z,a,px,pz) => Math.max(Math.abs(px-x)-1.5, Math.abs(pz-z)-2.6), options);
}
const car = {x:1.28, z:0, dir:1, v:6, state:'cruise'};

test('CUPID waits outside an approaching lane then resumes crossing', () => {
  const traffic = fixture();
  const old = {x:3.5,z:11}, next = {x:3.3,z:11};
  traffic.predict([car]);
  assert.ok(traffic.steer(old,next,.1));
  assert.deepEqual(next,old);
  traffic.predict([{...car,z:17}]);
  assert.equal(traffic.steer(old,{x:3.3,z:11},.1),false);
});

test('CUPID clears a stopped driver quickly and avoids a blocked shoulder', () => {
  const traffic = fixture(p => p.x <= 1.28);
  traffic.predict([{...car,v:0}]);
  const p = {x:1.28,z:5};
  for (let i=0;i<6;i++) traffic.steer({...p},p,.1);
  assert.ok(p.x < -0.9);
});

test('CUPID makes room before a parked vehicle pulls out', () => {
  const traffic = fixture();
  const p = {x:3,z:4};
  for (const dwell of [10,1]) {
    traffic.predict([{...car,x:4,state:'parked',dwell}]);
    assert.equal(Boolean(traffic.steer({...p},p,.1)),dwell === 1);
  }
  assert.ok(p.x > 3);
});

test('a CUPID steps aside for a horn even when another stopped car projects into the escape lane', () => {
  const traffic = fixture(point => point.x >= car.x);
  const stopped = { ...car, v: 0 };
  const adjacent = { ...stopped, x: 3.35 };
  function sidestep(time) {
    traffic.predict([{ ...stopped, hornUntil: 13 }, adjacent], time);
    const position = { x: car.x, z: 5 };
    for (let i = 0; i < 5; i++) traffic.steer({ ...position }, position, .1);
    return position;
  }
  const expired = sidestep(14);
  const responding = sidestep(10);
  assert.ok(responding.x > expired.x + .4, "the horn clears the lane sooner despite the adjacent queue");
});

test('a CUPID kept waiting crosses once drivers can stop, and does not turn back halfway', () => {
  const traffic = fixture(() => true, { lane: 2.75 });
  const walker = {}, far = { ...car, v: 3, z: 0 };
  const cross = z => {
    const p = { x: 3.5, z };
    let waited = 0;
    for (let t = 0; t < 12 && p.x > -2.75; t += .1) {
      traffic.predict([far]);
      const next = { x: p.x - .1, z };
      if (traffic.steer({ ...p }, next, .1, walker)) waited += .1;
      Object.assign(p, next);
    }
    return { x: p.x, waited };
  };
  const clear = cross(9);
  assert.ok(clear.waited > 2 && clear.waited < 4, `waits its turn first (${clear.waited.toFixed(1)}s)`);
  assert.ok(clear.x <= -2.7, 'then reaches the other side');
  assert.ok(cross(4).x > 2, 'never steps out in front of a driver who cannot stop');
  assert.equal(traffic.pace({ x: 0, z: 9 }) > traffic.pace({ x: 5, z: 9 }), true);
});
