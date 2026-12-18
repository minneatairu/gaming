const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const load = (name, exports) => new Function(
  fs.readFileSync('public/episode-one/' + name + '.js', 'utf8').replaceAll('export ', '') +
    '\nreturn {' + exports + '}')();
const { createCharacterContacts, playerFootprint } = load('character-contacts', 'createCharacterContacts, playerFootprint');
const { createStreetPlayer } = load('street-player', 'createStreetPlayer');
const scale = 6.5, entranceZ = -11;
function fixture(variant, x = 0, z = -20) {
  const street = { scale, entranceZ, canWalk: () => true };
  const guard = {
    model: { position: { x, y: 0, z }, visible: true }, bodyRadius: 4, bodyHeight: 8,
    currentWalkSpeed: 12, state: 'walking', targetPosition: { x: 0, z: 30 },
    navAgent: { teleport(p) { this.position = { ...p }; } },
  };
  const guards = [guard];
  const contacts = createCharacterContacts(street, guards, 0);
  const venus = { variant, footHeight: 0,
    footprint: variant === 'Q' ? playerFootprint('Q', 8, 18, 13.75) : playerFootprint(variant, 5, 4, 11),
    visibleModel: { position: { x: 0, z: 0 }, rotation: { y: Math.PI } },
  };
  const motion = createStreetPlayer({ player: {}, vehicles: () => [], humpHeight: () => 0,
    clear: () => true, cameraObstacles: [], roofBoxes: [] });
  motion.reset(0, entranceZ);
  function step(keys) {
    const result = motion.step(0.025, new Set(keys), false, 1.7, contacts.movePlayer.bind(null, venus));
    const p = motion.player, root = venus.visibleModel;
    root.position.x = p.x * scale;
    root.position.z = (entranceZ - p.z) * scale;
    root.rotation.y = Math.PI - p.a;
    return result;
  }
  function check() {
    const { position, rotation } = venus.visibleModel;
    const { radius, half } = venus.footprint;
    const x = guard.model.position.x - position.x, z = guard.model.position.z - position.z;
    const lateral = x * Math.cos(rotation.y) - z * Math.sin(rotation.y);
    const axial = Math.abs(x * Math.sin(rotation.y) + z * Math.cos(rotation.y));
    assert.ok(Math.hypot(lateral, Math.max(0, axial - half)) >= radius + guard.bodyRadius - 1e-6);
  }
  return { contacts, guard, venus, motion, street, step, check, guards };
}

for (const variant of ['B', 'Q']) {
  test(variant + ' stops at a CUPID, stays still without travel credit and can escape', () => {
    const { guard, step, check, venus } = fixture(variant);
    for (let i = 0; i < 100; i++) { step(['forward', 'shift']); check(); }
    const z = venus.visibleModel.position.z;
    assert.ok(Math.abs(z + 20 - (variant === 'Q' ? 13 : 6.5)) < .02);
    for (let i = 0; i < 120; i++) assert.ok(step(['forward']).distance < 1e-8);
    assert.equal(guard.model.position.z, -20);
    for (let i = 0; i < 80; i++) { step(['right']); check(); }
    assert.ok(venus.visibleModel.position.x > 20);
  });

  test(variant + ' stays fixed as a head-on CUPID passes and resumes its pursuit', () => {
    const { guard, contacts, venus, check } = fixture(variant);
    const p = guard.model.position, target = guard.targetPosition;
    for (let i = 0; i < 400; i++) {
      guard.previousPosition = { ...p };
      const d = Math.hypot(p.x, target.z - p.z);
      if (d < .21) break;
      p.x -= .2 * p.x / d;
      p.z += .2 * (target.z - p.z) / d;
      contacts.moveCupid(guard, venus, 1 / 60);
      check();
    }
    assert.ok(p.z > 29);
    assert.ok(guard.navAgent.position);
    assert.equal(guard.targetPosition, target);
    assert.deepEqual(venus.visibleModel.position, { x: 0, z: 0 });
  });
}

test('turning the quadruped cannot sweep its flank through a CUPID', () => {
  const { motion, step, check } = fixture('Q', 10, 0);
  motion.setPerspective('shoulder');
  for (let i = 0; i < 60; i++) { step(['right']); check(); }
  assert.ok(motion.player.a > 0 && motion.player.a < Math.PI / 2);
});

test('Giant can skip over CUPIDs, and hidden CUPIDs cannot block either body', () => {
  for (const variant of ['walker', 'Q']) {
    const { step, venus, guard } = fixture(variant);
    guard.model.visible = variant === 'walker';
    for (let i = 0; i < 100; i++) step(['forward']);
    assert.ok(venus.visibleModel.position.z < -30);
  }
});

test('an elevated player clears a CUPID and an overlapping landing resolves once', () => {
  const { guard, contacts, venus, check, street } = fixture('Q', 0, 0);
  venus.footHeight = 14;
  contacts.recover(venus);
  assert.equal(guard.model.position.x, 0);
  venus.footHeight = 0;
  street.canWalk = p => p.x > 0;
  contacts.recover(venus);
  check();
  const position = { ...guard.model.position };
  assert.ok(position.x > 0);
  contacts.recover(venus);
  assert.deepEqual(guard.model.position, position);
});

test('a blocked CUPID waits without jitter then uses the open side', () => {
  const { guard, contacts, venus, check, street } = fixture('B', 0, -6.515);
  const p = guard.model.position;
  function approach() {
    guard.previousPosition = { ...p };
    p.z += .2;
    contacts.moveCupid(guard, venus, 1 / 60);
    check();
  }
  street.canWalk = next => next.x === 0;
  for (let i = 0; i < 100; i++) approach();
  assert.equal(p.x, 0);
  assert.ok(Math.abs(p.z + 6.515) < 1e-7);
  street.canWalk = next => next.x <= 0;
  approach();
  assert.ok(p.x < 0);
});

test('switching to Quadruped resolves contact without displacing an adjacent CUPID', () => {
  const { guard, guards, venus, contacts, check } = fixture('B', 0, -8);
  const neighbour = { x: 0, y: 0, z: -17 };
  guards.push({ ...guard, model: { visible: true, position: neighbour } });
  venus.variant = 'Q';
  venus.footprint = playerFootprint('Q', 8, 18, 13.75);
  contacts.recover(venus);
  check();
  const p = guard.model.position;
  assert.ok(Math.hypot(p.x, p.z + 17) >= 8);
  assert.deepEqual(neighbour, { x: 0, y: 0, z: -17 });
});

test('a fast entrance cannot tunnel through Venus or wait forever on an occupied marker', () => {
  const { guard, contacts, venus, check } = fixture('B');
  guard.state = 'entering';
  guard.entryTarget = { x: 0, z: 0, copy(p) { Object.assign(this, p); } };
  guard.previousPosition = { ...guard.model.position };
  guard.model.position.z = 20;
  contacts.moveCupid(guard, venus, .1);
  check();
  assert.ok(guard.model.position.z < 0);
  assert.equal(guard.entryTarget.z, guard.model.position.z);
});
