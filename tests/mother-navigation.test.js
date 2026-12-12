const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const test = require('node:test');
const source = fs.readFileSync('public/episode-one.js', 'utf8');
const start = source.indexOf('                    const velocity = new THREE.Vector3(agentVelocity.x');
const end = source.indexOf('                } else if (distance > ARRIVAL_DISTANCE)', start);
class Vector {
  constructor(x = 0, y = 0, z = 0) { Object.assign(this, { x, y, z }); }
  copy(other) { Object.assign(this, other); return this; }
  subVectors(a, b) { this.x = a.x - b.x; this.y = a.y - b.y; this.z = a.z - b.z; return this; }
  lengthSq() { return this.x ** 2 + this.y ** 2 + this.z ** 2; }
  length() { return Math.sqrt(this.lengthSq()); }
  distanceTo(other) { return new Vector().subVectors(this, other).length(); }
}
function setup(distance, mother = true) {
  let targets = 0;
  const guard = {
    isMother: mother, model: { position: new Vector(), rotation: { y: 0 } },
    targetPosition: new Vector(distance, 0, 0), currentWalkSpeed: 2.4,
    walkAction: { timeScale: 1, time: 0.42 }, lastNavVelocity: new Vector(), navStuckElapsed: 0,
    pickNewTarget() { targets++; this.targetPosition = new Vector(20, 0, 10); },
  };
  const context = { THREE: { Vector3: Vector }, TURN_SPEED: 1.8, ARRIVAL_DISTANCE: 1.2 };
  vm.runInNewContext('function step(delta, agentVelocity) { let distance; const direction = new THREE.Vector3().subVectors(this.targetPosition, this.model.position); const walkingAnimationTimeScale = 1;\n' + source.slice(start, end) + '\n}', context);
  return { guard, step: (delta, velocity = { x: 0, z: 0 }) => context.step.call(guard, delta, velocity), targets: () => targets };
}

test('Mother keeps turning and eases her stride during a brief navigation stall', () => {
  const { guard, step } = setup(10);
  step(1 / 60);
  assert.ok(guard.model.rotation.y > 0 && guard.model.rotation.y < 0.1);
  assert.ok(guard.walkAction.timeScale > 0.9 && guard.walkAction.timeScale < 1);
  assert.equal(guard.walkAction.time, 0.42);
  for (let i = 0; i < 60; i++) step(1 / 60);
  assert.ok(guard.walkAction.timeScale >= 0.25);
});

test('Mother recovers from near-target stalls without the previous radius dead zone', () => {
  const { step, targets } = setup(5);
  for (let i = 0; i < 30; i++) step(1 / 60);
  assert.equal(targets(), 1);
});

test('Mother chooses another waypoint before crowd arrival braking stops her', () => {
  const mother = setup(2.5);
  mother.step(1 / 60, { x: 1, z: 0 });
  assert.equal(mother.targets(), 1);
  const cupid = setup(2.5, false);
  cupid.step(1 / 60, { x: 1, z: 0 });
  assert.equal(cupid.targets(), 0);
});
