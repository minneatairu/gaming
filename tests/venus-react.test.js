const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const create = new Function(fs.readFileSync('public/episode-one/street-player.js', 'utf8').replace('export function', 'return function'))();
const load = import('../public/episode-one/venus-react.js');

function street(options = {}) {
  const motion = create({
    player: {}, vehicles: () => [], cargoIndex: () => -1, humpHeight: () => 0, humpVehicleHeight: () => 0, pedRadius: () => .3,
    pedClearance(v, x, z, a, px, pz) {
      const u = Math.abs(px - x) - v.width / 2, w = Math.abs(pz - z) - v.length / 2;
      return Math.hypot(Math.max(0, u), Math.max(0, w)) + Math.min(0, Math.max(u, w)) - .3;
    },
    clear: () => true, cameraObstacles: [], worldScale: 16, ...options,
  });
  motion.reset(0, 0);
  return motion;
}
const go = (m, seconds, keys, each = () => {}, constrain) => {
  const met = [];
  for (let i = 0; i < seconds * 60; i++) { each(i / 60); const { contact } = m.step(1 / 60, new Set(keys), false, .69, constrain); if (contact) met.push(contact); }
  return met;
};

test('walking into a wall is felt once, not for as long as she leans on it, and harder at a run', () => {
  const clear = (x, z) => z < 2, walk = go(street({ clear }), 4, ['forward']), run = go(street({ clear }), 4, ['forward', 'shift']);
  assert.equal(walk.length, 1);
  assert.equal(walk[0].what, 'wall');
  assert.ok(walk[0].z > .95, 'it is ahead of her');
  assert.ok(run[0].speed > walk[0].speed * 1.5, `${run[0].speed} ${walk[0].speed}`);
  assert.equal(go(street(), 4, ['forward', 'shift']).length, 0, 'nothing there, nothing felt');
});

test('she knows a car from a person, and a car that goes by too close', () => {
  const parked = { type: 'bus', x: 0, z: 4, a: 0, width: 3, length: 2, roofHeight: 2.4 };
  assert.equal(go(street({ vehicles: () => [parked] }), 4, ['forward'])[0].what, 'vehicle');
  const person = go(street(), 2, ['forward'], undefined, p => { if (p.z > 1) p.z = 1; });
  assert.equal(person[0].what, 'person');
  const passing = gap => {
    const car = { type: 'taxi', x: 1.3 + gap, z: -12, a: 0, width: 2, length: 4, roofHeight: 2.1 };
    return go(street({ vehicles: () => [car] }), 4, [], () => { car.z += 6 / 60; });
  };
  const close = passing(.15);
  assert.equal(close.length, 1);
  assert.equal(close[0].what, 'pass');
  assert.ok(close[0].x > .9, 'it is on that side of her');
  assert.equal(passing(1).length, 0);
});

test('where it hurts depends on what she met and how', async () => {
  const { soreSpot, ANSWERS } = await load;
  const spots = [
    [{ what: 'head', ahead: 1 }, 'crown'], [{ what: 'wall', ahead: 1, speed: 1 }, 'brow'], [{ what: 'wall', ahead: 1, speed: .4 }, 'arm'],
    [{ what: 'wall', ahead: 0 }, 'shoulder'], [{ what: 'wall', ahead: 1, low: true }, 'knee'], [{ what: 'vehicle', ahead: .2 }, 'hip'], [{ what: 'person', ahead: .2 }, 'shoulder'],
  ];
  for (const [hit, spot] of spots) { assert.equal(soreSpot(hit), spot); assert.ok(ANSWERS[spot] > 1); }
});

test('a knock sways her and dies away, the same at any frame rate', async () => {
  const { createSway } = await load;
  const peak = rate => {
    const sway = createSway();
    sway.push(0, 3);
    let most = 0;
    for (let t = 0; t < 2; t += 1 / rate) { sway.step(1 / rate); most = Math.max(most, sway.at[1]); }
    assert.ok(sway.still, `still swaying at ${rate}`);
    return most;
  };
  assert.ok(peak(60) > .1 && peak(60) < .35);
  assert.ok(Math.abs(peak(60) - peak(30)) < .03);
});

test('her mouth falls open at a shock, and closes again', async () => {
  const { createExpression } = await import('../public/episode-one/venus-face.js');
  const face = createExpression(() => .5), run = seconds => { let most = 0; for (let i = 0; i < seconds * 60; i++) most = Math.max(most, face.update(1 / 60, 0).open); return most; };
  face.gasp(1);
  assert.ok(run(.5) > .5);
  run(1);
  assert.ok(run(3) < .3);
});

test('holding the run key against a wall does not cut her off, but running on does', () => {
  const player = fs.readFileSync('public/episode-one/idia-player.js', 'utf8'), react = fs.readFileSync('public/episode-one/venus-react.js', 'utf8');
  const call = player.slice(player.indexOf('character.react?.update('), player.indexOf('character.fuss?.update('));
  assert.match(call, /pace: distance \//);
  assert.doesNotMatch(call, /player\.running/);
  assert.match(react, /clock > \.3 && pace >/);
});
