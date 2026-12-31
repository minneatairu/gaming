import test from 'node:test';
import assert from 'node:assert/strict';
import { createGameplayTutorial, TUTORIAL_MOVEMENT_HINTS, renderTutorialState } from '../public/episode-one/gameplay-tutorial.js';
import { createPlayerGamepadInput } from '../public/episode-one/player-gamepad.js';
import { DEFAULT_WALKING_STYLE, WALKING_STYLES } from '../public/episode-one/preferences.js';
import { sampleWalkingFoot, WALKING_GAITS } from '../public/episode-one/walking-styles.js';
import { createStreetPlayer } from '../public/episode-one/street-player.js';

const fresh = () => {
  const tutorial = createGameplayTutorial({ getStorage: () => null });
  tutorial.enter({ funded: true });
  return tutorial;
};
function fade(tutorial) { tutorial.update(0.1); tutorial.update(0.1); }
function move(tutorial) { tutorial.observe({ distance: 8, delta: 0.1 }); fade(tutorial); }
function choose(tutorial) { assert.equal(tutorial.confirmWalkingStyle(), true); }
function look(tutorial) { tutorial.observe({ cameraRadians: Math.PI / 3, delta: 0.1 }); fade(tutorial); }
function sprint(tutorial) { for (let i = 0; i < 7; i++) tutorial.observe({ distance: 1, running: true, delta: 0.1 }); fade(tutorial); }

test('movement exercises advance sequentially with fades and stop in active Stage 2', () => {
  const tutorial = fresh();
  assert.equal(tutorial.snapshot.exercise, 'move');
  tutorial.observe({ distance: 7.9, delta: 0.1 });
  assert.equal(tutorial.snapshot.promptVisible, true);
  tutorial.observe({ distance: 0.1, jumped: true, cameraRadians: 3, delta: 0.1 });
  assert.equal(tutorial.snapshot.promptVisible, false);
  assert.equal(tutorial.snapshot.exercise, 'move', 'outgoing instruction stays until the fade ends');
  fade(tutorial);
  assert.equal(tutorial.snapshot.exercise, 'walking-style');
  choose(tutorial);
  assert.equal(tutorial.snapshot.exercise, 'look');
  assert.equal(tutorial.snapshot.promptVisible, true);
  look(tutorial);
  assert.equal(tutorial.snapshot.exercise, 'sprint');
  sprint(tutorial);
  assert.equal(tutorial.snapshot.exercise, 'jump');
  tutorial.observe({ jumped: true, delta: 0.1 });
  fade(tutorial);
  assert.equal(tutorial.snapshot.exercise, 'stage-complete');
  assert.equal(tutorial.snapshot.stage, 1);
  for (let i = 0; i < 17; i++) tutorial.update(0.1);
  assert.equal(tutorial.snapshot.stage, 2);
  assert.equal(tutorial.snapshot.exercise, 'listen');
  assert.equal(tutorial.snapshot.promptVisible, true);
  assert.equal(tutorial.active, true);
  assert.equal(tutorial.missionDelta(10), 0);
  tutorial.observe({ distance: 100, cameraRadians: 10, jumped: true, running: true, delta: 0.1 });
  tutorial.update(10);
  assert.equal(tutorial.snapshot.stage, 2, 'later tutorial stages and regular play never start automatically');
});

test('input alone, blocked movement, riding, earlier jumps and paused frames cannot complete exercises', () => {
  const tutorial = fresh();
  for (let i = 0; i < 30; i++) tutorial.observe({ distance: 0, running: true, jumped: true, delta: 0.1 });
  tutorial.observe({ distance: 20, riding: true, delta: 0.1 });
  tutorial.observe({ distance: 20, delta: 0 });
  assert.equal(tutorial.snapshot.exercise, 'move');
  move(tutorial); choose(tutorial);
  tutorial.observe({ cameraRadians: 0, distance: 100, delta: 0.1 });
  assert.equal(tutorial.snapshot.exercise, 'look');
  look(tutorial);
  for (let i = 0; i < 30; i++) tutorial.observe({ distance: 0, running: true, delta: 0.1 });
  tutorial.observe({ distance: 100, running: false, delta: 0.1 });
  assert.equal(tutorial.snapshot.exercise, 'sprint');
  sprint(tutorial);
  tutorial.observe({ jumped: false, delta: 0.1 });
  assert.equal(tutorial.snapshot.exercise, 'jump');
  tutorial.observe({ jumped: true, delta: 0.1 });
  tutorial.update(0);
  assert.equal(tutorial.snapshot.exercise, 'jump', 'pausing freezes tutorial transitions too');
});

test('skip cancels progression during fades, completion and the Stage 2 holding state', () => {
  for (const where of ['fade', 'completion', 'stage2']) {
    const tutorial = fresh();
    if (where === 'fade') tutorial.observe({ distance: 8, delta: 0.1 });
    else {
      move(tutorial); choose(tutorial); look(tutorial); sprint(tutorial);
      tutorial.observe({ jumped: true, delta: 0.1 }); fade(tutorial);
      if (where === 'stage2') for (let i = 0; i < 17; i++) tutorial.update(0.1);
    }
    tutorial.dismiss();
    const before = tutorial.snapshot;
    for (let i = 0; i < 50; i++) tutorial.update(0.1);
    assert.equal(tutorial.snapshot.exercise, before.exercise);
    assert.equal(tutorial.snapshot.stage, before.stage);
    assert.equal(tutorial.snapshot.startPhase, 'playing');
    assert.equal(tutorial.missionDelta(1), 1);
  }
});

function padFixture() {
  const pad = { connected: true, mapping: 'standard', axes: [0, 0, 0, 0], buttons: Array.from({ length: 16 }, () => ({ pressed: false })) };
  const poll = createPlayerGamepadInput(() => [pad]);
  return { pad, poll };
}

test('gamepad sticks, sprint and jump use the same accepted movement as keyboard controls', () => {
  const { pad, poll } = padFixture();
  const motion = createStreetPlayer({ player: {}, vehicles: () => [], cargoIndex: () => -1,
    humpHeight: () => 0, humpVehicleHeight: () => 0, pedRadius: () => 0.6,
    pedClearance: () => Infinity, clear: () => true, roofBoxes: [], cameraObstacles: [] });
  motion.reset(0, 0);
  const tutorial = fresh();
  const frame = () => {
    const input = poll();
    const before = motion.lookAngles;
    motion.drag(input.lookX * 27.5, input.lookY * 18);
    const result = motion.step(0.1, new Set(input.held), input.jumped, 1.8);
    const after = motion.lookAngles;
    tutorial.observe({ delta: 0.1, distance: result.distance, running: motion.player.running,
      cameraRadians: Math.hypot(after.yaw - before.yaw, after.pitch - before.pitch), jumped: result.jumped });
    tutorial.update(0.1);
    return result;
  };
  pad.axes[1] = -1;
  for (let i = 0; i < 50; i++) frame();
  assert.equal(tutorial.snapshot.exercise, 'walking-style');
  choose(tutorial);
  assert.equal(tutorial.snapshot.exercise, 'look');
  pad.axes[1] = 0; pad.axes[2] = 1;
  for (let i = 0; i < 15; i++) frame();
  assert.equal(tutorial.snapshot.exercise, 'sprint');
  pad.axes[2] = 0; pad.axes[1] = -1; pad.buttons[10].pressed = true;
  for (let i = 0; i < 25; i++) frame();
  assert.equal(tutorial.snapshot.exercise, 'jump');
  pad.axes[1] = 0; pad.buttons[10].pressed = false; pad.buttons[0].pressed = true;
  const result = frame();
  assert.equal(result.jumped, true, 'physics accepted the jump');
  assert.ok(motion.player.vy > 0);
  for (let i = 0; i < 20; i++) frame();
  assert.equal(tutorial.snapshot.stage, 2);
  assert.equal(tutorial.active, true);
});

test('gamepad deadzones, held jump, pause, disconnect and skip edges are safe', () => {
  const { pad, poll } = padFixture();
  pad.axes = [0.1, -0.1, 0.15, 0];
  assert.equal(poll().active, false);
  pad.buttons[0].pressed = true;
  assert.equal(poll().jumped, true);
  assert.equal(poll().jumped, false);
  poll(false);
  assert.equal(poll().jumped, false, 'resume never repeats a held jump');
  pad.buttons[8].pressed = true;
  assert.equal(poll().skipTutorial, true);
  assert.equal(poll().skipTutorial, false);
  pad.connected = false;
  assert.deepEqual(poll().held, []);
  assert.equal(poll().active, false);
});

test('prompt rendering swaps device keycaps and keeps exactly one current instruction', () => {
  const nodes = new Map();
  const node = () => ({ dataset: {}, setAttribute() {}, hidden: true, children: [], get textContent() { return this.children.length ? this.children.map(n => n.textContent).join('') : this.text || ''; }, set textContent(value) { this.text = value; this.children = []; }, replaceChildren(...children) { this.text = ''; this.children = children; } });
  for (const selector of ['#gameplay-tutorial', '.gameplay-tutorial-label', '#gameplay-tutorial-prompt', '#gameplay-tutorial-instruction', '#gameplay-tutorial-keycaps', '#gameplay-tutorial-skip-hint']) nodes.set(selector, node());
  const root = { dataset: {}, querySelector: selector => nodes.get(selector), querySelectorAll: () => [], ownerDocument: { createElement: node } };
  const tutorial = createGameplayTutorial({ getStorage: () => null, onChange: state => renderTutorialState(root, state) });
  tutorial.enter({ funded: true });
  assert.equal(nodes.get('.gameplay-tutorial-label').textContent, 'TUTORIAL 1/4');
  assert.equal(nodes.get('#gameplay-tutorial-instruction').textContent, 'Use WASD to move Venus.');
  assert.deepEqual(nodes.get('#gameplay-tutorial-instruction').children.slice(1, 5).map(n => n.textContent), ['W','A','S','D']);
  assert.equal(nodes.get('#gameplay-tutorial-keycaps').children.length, 0);
  tutorial.setInputMode('gamepad');
  assert.deepEqual(nodes.get('#gameplay-tutorial-keycaps').children.map(n => n.textContent), ['LS']);
  assert.equal(nodes.get('#gameplay-tutorial-skip-hint').hidden, false);
  move(tutorial); choose(tutorial);
  assert.equal(nodes.get('#gameplay-tutorial-instruction').textContent, 'Look around.');
  assert.deepEqual(nodes.get('#gameplay-tutorial-keycaps').children.map(n => n.textContent), ['RS']);
  tutorial.setInputMode('keyboard');
  assert.equal(nodes.get('#gameplay-tutorial-keycaps').children.length, 0);
  assert.equal(nodes.get('#gameplay-tutorial-instruction').textContent, 'Click and drag to look around.');
  assert.equal(nodes.get('#gameplay-tutorial-instruction').children[0].className, 'gameplay-tutorial-mouse');
  assert.ok(Object.values(TUTORIAL_MOVEMENT_HINTS).every(hint => hint.text));
});

test('the walking selector previews immediately, saves on confirm, and discards a skipped preview', () => {
  let preference;
  const ports = { getStorage: () => null, getWalkingPreference: () => preference,
    saveWalkingPreference: style => { preference = style; } };
  const tutorial = createGameplayTutorial(ports);
  tutorial.enter({ funded: true });
  assert.equal(tutorial.confirmWalkingStyle(), false);
  move(tutorial);
  assert.equal(tutorial.walkingStylePreview, DEFAULT_WALKING_STYLE);
  tutorial.cycleWalkingStyle(-1);
  assert.equal(tutorial.walkingStylePreview, 'turbo');
  tutorial.observe({ distance: 100, running: true, cameraRadians: Math.PI, jumped: true, delta: .1 });
  fade(tutorial);
  assert.equal(tutorial.snapshot.exercise, 'walking-style');
  assert.equal(preference, undefined);
  choose(tutorial);
  assert.equal(tutorial.walkingStylePreview, null);
  assert.equal(tutorial.snapshot.exercise, 'look');
  assert.equal(preference, 'turbo');

  const replay = createGameplayTutorial(ports);
  replay.enter({ funded: true });
  move(replay);
  assert.equal(replay.walkingStylePreview, 'turbo');
  replay.cycleWalkingStyle(1);
  assert.equal(replay.walkingStylePreview, DEFAULT_WALKING_STYLE);
  replay.dismiss();
  assert.equal(replay.walkingStylePreview, null);
  assert.equal(preference, 'turbo');
});

test('walking speed returns after Shift and new gait stance tracks travel without a flight phase', () => {
  const motion = createStreetPlayer({ player: {}, vehicles: () => [], cargoIndex: () => -1,
    humpHeight: () => 0, humpVehicleHeight: () => 0, pedRadius: () => 0.6,
    pedClearance: () => Infinity, clear: () => true, roofBoxes: [], cameraObstacles: [] });
  for (const style of WALKING_STYLES) {
    motion.reset(0, 0);
    const step = (...keys) => motion.step(.025, new Set(keys), false, 1.8, null, false, false, false, style.speed).distance;
    assert.ok(Math.abs(step('forward') - .025 * style.speed) < 1e-8);
    assert.ok(Math.abs(step('forward', 'shift') - .025 * 4.5) < 1e-8);
    assert.ok(Math.abs(step('forward') - .025 * style.speed) < 1e-8);
    const gait = WALKING_GAITS[style.id];
    if (!gait) continue;
    assert.ok(gait.stance > .5);
    const first = sampleWalkingFoot(.1, gait);
    const next = sampleWalkingFoot(.1 + 1 / gait.stride, gait);
    assert.ok(Math.abs(next.travel - first.travel + 1) < 1e-8);
    assert.equal(next.lift, 0);
  }
});
