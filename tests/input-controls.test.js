import test from 'node:test';
import assert from 'node:assert/strict';
import { createPlayerGamepadInput } from '../public/episode-one/player-gamepad.js';
import { actionText, hintText, keyLabel } from '../public/episode-one/input-labels.js';
import { readFileSync } from 'node:fs';

const player = readFileSync(new URL('../public/episode-one/idia-player.js', import.meta.url), 'utf8');
const scene = readFileSync(new URL('../public/episode-one.js', import.meta.url), 'utf8');

function padFixture() {
  let time = 0;
  const pad = { connected: true, mapping: 'standard', axes: [0, 0, 0, 0],
    buttons: Array.from({ length: 16 }, () => ({ pressed: false, value: 0 })) };
  const poll = createPlayerGamepadInput(() => [pad], () => time);
  return { pad, poll: enabled => { time += 16; return poll(enabled); }, wait: ms => { time += ms; } };
}

test('the D-pad and right stick click act once per press and never walk Venus', () => {
  for (const [button, name] of [[11, 'recentered'], [12, 'viewSwitched'], [13, 'sat']]) {
    const { pad, poll } = padFixture();
    poll();
    pad.buttons[button].pressed = true;
    const first = poll();
    assert.equal(first[name], true);
    assert.deepEqual(first.held, []);
    assert.equal(poll()[name], false, 'holding does not repeat');
    pad.buttons[button].pressed = false; poll();
    pad.buttons[button].pressed = true;
    assert.equal(poll()[name], true);
  }
});

test('a button held through a pause is not a new press', () => {
  const { pad, poll, wait } = padFixture();
  poll();
  wait(1000);
  pad.buttons[13].pressed = pad.buttons[1].pressed = true;
  const input = poll();
  assert.equal(input.sat, false);
  assert.equal(input.climbed, false);
});

test('triggers zoom by how far they are pulled', () => {
  const { pad, poll } = padFixture();
  pad.buttons[6] = { pressed: true, value: .5 };
  assert.equal(poll().zoom, .5);
  pad.buttons[6] = { pressed: false, value: 0 };
  pad.buttons[7] = { pressed: true, value: 1 };
  assert.equal(poll().zoom, -1);
});

test('hints name the controls of the device in use', () => {
  assert.equal(keyLabel('E', 'keyboard'), 'E');
  assert.equal(keyLabel('E', 'gamepad'), 'X');
  assert.equal(keyLabel('Space', 'gamepad'), 'A');
  assert.equal(keyLabel('E', 'touch'), '');
  const roof = 'X · Find a seat · G · Climb down';
  assert.equal(actionText(roof, 'keyboard'), roof);
  assert.equal(actionText(roof, 'gamepad'), 'D-pad ↓ · Find a seat · B · Climb down');
  assert.equal(actionText(roof, 'touch'), 'Find a seat · Climb down');
  assert.equal(actionText('W/S · Climb pole · Space · Jump off', 'gamepad'), 'Stick ↑↓ · Climb pole · A · Jump off');
  assert.equal(hintText('Move Venus with WASD or arrow keys — hold Shift to sprint.', 'gamepad'),
    'Move Venus with the left stick — hold L3 to sprint.');
  assert.equal(hintText('Ring around Venus! Press Space + move to jump out.', 'touch'), 'Ring around Venus! Tap Jump + move to jump out.');
  assert.equal(hintText('You have a power-up ready — activate it on the right (or press 1–3).', 'touch'),
    'You have a power-up ready — activate it on the right.');
});

test('the thumbstick covers eight directions around a resting middle', () => {
  const source = player.slice(player.indexOf('function stickDirections'), player.indexOf('// Chromium and Firefox send pinch'));
  const directions = new Function('return ' + source)();
  assert.deepEqual(directions(.1, .1), []);
  assert.deepEqual(directions(0, -1), ['forward']);
  assert.deepEqual(directions(.2, -1), ['forward'], 'a slightly crooked push still goes straight');
  assert.deepEqual(directions(.7, -.7), ['right', 'forward']);
  assert.deepEqual(directions(-.6, .6), ['left', 'backward']);
});

test('two fingers zoom on any touch screen, without Safari gestures counting twice', () => {
  const bind = new Function('return ' + player.slice(player.indexOf('function bindCameraZoom')))();
  const canvas = new EventTarget();
  let zoomed = 0;
  const fingers = bind(canvas, () => true, { zoom: amount => { zoomed += amount; } });
  const send = (type, data) => canvas.dispatchEvent(Object.assign(new Event(type, { cancelable: true }), { pointerType: 'touch' }, data));
  send('pointerdown', { pointerId: 1, clientX: 0, clientY: 0 });
  send('pointermove', { pointerId: 1, clientX: 10, clientY: 0 });
  assert.equal(zoomed, 0, 'one finger only looks around');
  send('pointerdown', { pointerId: 2, clientX: 110, clientY: 0 });
  assert.equal(fingers.fingers, 2);
  send('gesturestart', { scale: 1 });
  send('pointermove', { pointerId: 2, clientX: 210, clientY: 0 });
  send('gesturechange', { scale: 2 });
  assert.ok(Math.abs(zoomed + 1000 * Math.log(2)) < 1e-9);
  send('pointerup', { pointerId: 2 });
  send('pointermove', { pointerId: 1, clientX: 90, clientY: 0 });
  assert.ok(Math.abs(zoomed + 1000 * Math.log(2)) < 1e-9);
});

test('E and the controller X button share every interaction, and R is left to the camera', () => {
  assert.doesNotMatch(scene, /key: 'R'/);
  assert.match(scene, /kind: 'inscription',\s+key: 'E'/);
  assert.match(scene, /markJustPressed[\s\S]{0,200}activePrompt\?\.key === 'E'[\s\S]{0,60}triggerActive/);
  assert.match(scene, /awaitingEntrance\) bblCinematic\.confirmEntrance\(\)/);
});

test('a controller can enter the clinic and close an open sign, one action per press', () => {
  const source = scene.slice(scene.indexOf('function pollWaitingGamepad'), scene.indexOf('let prevDancePadPressed'));
  const buttons = Array.from({ length: 16 }, () => ({ pressed: false }));
  const readingDialog = { open: true, close() { this.open = false; } };
  let entered = 0, skipped = 0;
  const film = { active: true, awaitingEntrance: true, confirmEntrance() { entered++; } };
  const poll = new Function('navigator', 'readingDialog', 'bblCinematic', 'sceneRoot',
    `const globalThis = { navigator }; let prevMarkPadPressed = false, prevBackPadPressed = false, prevDancePadPressed = false; const setInputDevice = () => {};
    ${source}; return pollWaitingGamepad;`)(
    { getGamepads: () => [{ connected: true, buttons }] }, readingDialog, film, { querySelector: id => id === '#bbl-skip' ? { click() { skipped++; } } : null });
  buttons[2].pressed = true;
  poll();
  assert.equal(readingDialog.open, false);
  poll();
  assert.equal(entered, 0, 'the press that closed the sign does not also open the door');
  buttons[2].pressed = false; poll();
  buttons[2].pressed = true; poll(); poll();
  assert.equal(entered, 1);
  buttons[0].pressed = true; poll(); poll();
  assert.equal(skipped, 1, 'A presses Skip Epilogue or Retry Reveal once');
  film.active = false; buttons[0].pressed = false; poll(); buttons[0].pressed = true; poll();
  assert.equal(skipped, 1, 'A does nothing once the film is over');
});
