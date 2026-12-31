import test from 'node:test';
import assert from 'node:assert/strict';
import { createStreetPlayer } from '../public/episode-one/street-player.js';
import { poleGrip, track } from '../public/episode-one/venus-climb.js';
import { createPlayerGamepadInput } from '../public/episode-one/player-gamepad.js';

const HEIGHT = .69;
function setup(options = {}) {
  const player = { x: 0, z: 0, y: 0, vy: 0, a: 0, ride: null, stallRoof: null, platform: null };
  const motion = createStreetPlayer({
    player, vehicles: () => options.vehicles ?? [], cargoIndex: () => [], humpHeight: () => 0, humpVehicleHeight: () => 0,
    pedClearance: () => 10, pedRadius: .2, clear: () => true, overlapDepth: () => 0, worldScale: 16, actorRadius: .2,
    solidBoxes: options.solids ?? [], climbablePoles: options.poles ?? [], cameraObstacles: [],
  });
  const step = (held = [], { jump = false, climb = false } = {}) =>
    motion.step(1 / 60, new Set(held), jump, HEIGHT, undefined, false, jump, climb);
  const run = (frames, held) => { let last; for (let i = 0; i < frames; i++) last = step(held); return last; };
  return { player, motion, step, run };
}
const roof = (top, x = 2) => ({ box: [x, 0, -3, x + 4, top, 3], walkableTop: true, material: 'tin_roof' });
const face = (s, x = 1) => { s.motion.reset(x, 0, Math.PI / 2, Math.PI / 2); s.step(); };
function jumpAndHold(s) {
  s.step(['forward'], { jump: true });
  for (let i = 0; i < 60 && !s.motion.climbing; i++) s.step(['forward', 'climb']);
  for (let i = 0; i < 40 && !s.motion.hanging; i++) s.step(['climb']);
}

test('holding climb in the air catches the first edge, and she hangs there until told', () => {
  const s = setup({ solids: [roof(3)] });
  face(s);
  jumpAndHold(s);
  assert.ok(s.motion.hanging);
  s.run(120, ['climb']);
  assert.ok(s.motion.hanging, 'holding the button does not pull her up');
  assert.ok(Math.abs(s.motion.footHeight() - (3 - 2.25)) < .02, 'arms straight, feet well below');
  s.run(120, ['forward']);
  assert.equal(s.motion.climbing, null);
  assert.ok(Math.abs(s.motion.footHeight() - 3) < .02 && s.player.x > 2);
});

test('without the climb button a jump never catches anything', () => {
  const s = setup({ solids: [roof(3)] });
  face(s);
  s.step(['forward'], { jump: true });
  for (let i = 0; i < 90; i++) { s.step(['forward']); assert.equal(s.motion.climbing, null); }
});

test('from a hang she can move along, drop, or leap away', () => {
  const s = setup({ solids: [roof(3)] });
  face(s); jumpAndHold(s);
  const z = s.player.z;
  s.run(60, ['right']);
  assert.ok(s.player.z < z - .4 && s.motion.hanging, 'right is her right as she faces the wall');
  s.run(600, ['right']);
  assert.ok(s.motion.hanging && s.player.z > -3.1, 'she stops at the end of the roof');

  s.run(60, ['backward']);
  assert.ok(!s.motion.climbing && s.motion.footHeight() < .05);

  face(s); jumpAndHold(s);
  const leap = s.step([], { jump: true });
  assert.equal(leap.jumped, true);
  const x = s.player.x;
  s.run(20, []);
  assert.ok(s.player.x < x - .4, 'away from the wall');
});

test('dropping with the button still held does not catch the same edge again', () => {
  const s = setup({ solids: [roof(3)] });
  face(s); jumpAndHold(s);
  s.step(['climb', 'backward']);
  for (let i = 0; i < 80; i++) { s.step(['climb']); assert.equal(s.motion.climbing, null); }
});

test('the move follows what she faces: an edge, a pole, or nothing', () => {
  const pole = { kind: 'utility', x: -1, z: 0, side: -1, radius: .14, minY: 0, maxY: 6, topY: 7.7 };
  const s = setup({ solids: [roof(2.6, 1)], poles: [pole] });
  const at = a => { s.motion.reset(-.2, 0, a, a); s.step(); return s.motion; };
  assert.ok(at(Math.PI / 2).canClimbLedge);
  assert.ok(at(-Math.PI / 2).canClimbPole);
  assert.equal(at(0).canMantle, false);
});

test('a roof far above her reach is not a target from the street', () => {
  const s = setup({ solids: [roof(4.8)] });
  face(s);
  assert.equal(s.motion.canMantle, false);
});

test('holding climb in a jump catches a pole', () => {
  const pole = { kind: 'utility', x: 2, z: 0, side: 1, radius: .14, minY: 0, maxY: 6, topY: 7.7 };
  const s = setup({ poles: [pole] });
  face(s, .2);
  s.step(['forward'], { jump: true });
  for (let i = 0; i < 60 && !s.motion.poleClimbing; i++) s.step(['forward', 'climb']);
  assert.ok(s.motion.poleClimbing);
});

test('hands and feet keep still on a pole while they hold it', () => {
  for (const [from, to] of [[.05, .3], [.2, .45]]) {
    const climbed = (to - from) * .72;
    assert.ok(Math.abs(poleGrip(from).lift - poleGrip(to).lift - climbed) < 1e-9);
  }
  for (const seam of [.5, 1]) assert.ok(Math.abs(poleGrip(seam - 1e-6).lift - poleGrip(seam + 1e-6).lift) < 1e-4);
});

test('pose tracks pass through their keys', () => {
  const rows = [[0, 1], [.4, 3], [1, 2]];
  for (const [t, v] of rows) assert.ok(Math.abs(track(rows, t)[0] - v) < 1e-9);
});

test('the controller reports the climb button while it is held', () => {
  let held = true;
  const buttons = Array.from({ length: 16 }, (_, i) => ({ get pressed() { return i === 1 && held; } }));
  let time = 0;
  const poll = createPlayerGamepadInput(() => [{ connected: true, mapping: 'standard', buttons, axes: [0, 0, 0, 0] }], () => time += 16);
  poll(); const second = poll();
  assert.ok(second.climbHeld && !second.climbed);
  held = false;
  assert.equal(poll().climbHeld, false);
});
