import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createPowerReaction, flinchAt, flinchDepth, gazeAt } from '../public/episode-one/power-reactions.js';

test('a CUPID ducks at once and comes up slowly', () => {
  assert.equal(flinchAt(0), 0);
  assert.equal(flinchAt(.2), 1);
  assert.ok(flinchAt(.8) > .1 && flinchAt(.8) < .7);
  assert.equal(flinchAt(1.3), 0);
  assert.ok(flinchDepth(5) > flinchDepth(35) && flinchDepth(90) > 0);
});

test('it looks the right way, and never further than a neck can turn', () => {
  const at = { x: 0, z: 0 };
  // Facing +z, +x is to the left, which is a positive turn.
  assert.ok(gazeAt(at, 0, 10, { x: 10, y: 10, z: 10 }).yaw > .7);
  assert.ok(gazeAt(at, 0, 10, { x: -10, y: 10, z: 10 }).yaw < -.7);
  assert.ok(gazeAt(at, 0, 10, { x: 0, y: 30, z: 10 }).pitch < -.4);
  assert.ok(Math.abs(gazeAt(at, 0, 10, { x: 1, y: 10, z: -20 }).yaw) <= 1.05);
});

// Enough of three.js for the timing; the pose itself needs a real skeleton.
class Blank { constructor() { this.x = this.y = this.z = 0; } }
const THREE = { Vector3: Blank, Quaternion: Blank, Euler: Blank };
const still = { traverse() {}, updateWorldMatrix() {}, getWorldQuaternion() {}, position: { x: 0, y: 0, z: 0 }, rotation: { y: 0 } };

test('patrolling CUPIDs stop to look, chasing ones only flinch', () => {
  const calm = createPowerReaction(THREE, still, 16, () => .5), chasing = createPowerReaction(THREE, still, 16, () => .5);
  calm.bang({ x: 10, y: 80, z: 0 }, 10);
  chasing.bang({ x: 10, y: 80, z: 0 }, 10, true);
  assert.ok(calm.hold > 1 && calm.hold < 3);
  assert.equal(chasing.hold, 0);
  for (let i = 0; i < 400; i++) calm.apply(1 / 60);
  assert.equal(calm.hold, 0);
  assert.equal(calm.busy, false);
});

test('the pose is taken off before the walk is read again', () => {
  const episode = readFileSync(new URL('../public/episode-one.js', import.meta.url), 'utf8');
  const update = episode.slice(episode.indexOf('update(delta, allGuards = [], viewerIdle = false)'));
  assert.ok(update.indexOf('this.reaction?.restore()') < update.indexOf('mixer?.update('));
  assert.ok(update.indexOf('this.reaction?.apply(') > update.indexOf('this.updateSoloHead(delta)'));
  assert.match(episode, /const place = settings\.reduced \? null : street\.powerBlast\(\)/);
});

test('the street knows where the transformer blew as soon as the power goes', () => {
  const street = readFileSync(new URL('../public/episode-one/igun-street.js', import.meta.url), 'utf8');
  assert.match(street, /const powerBlast = \(\) => nepa && blown \?/);
  const episode = readFileSync(new URL('../public/episode-one.js', import.meta.url), 'utf8');
  const power = episode.slice(episode.indexOf('function applyStreetPower('));
  assert.ok(power.indexOf('street.setBlackout(') < power.indexOf('reactToBlast()'));
});
