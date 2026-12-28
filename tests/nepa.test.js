const test = require('node:test');
const assert = require('node:assert/strict');
const source = require('node:fs').readFileSync('public/episode-one/nepa.js', 'utf8');
const createPowerCycle = new Function(source.replaceAll('export ', '') + '\nreturn createPowerCycle;')();

test('starts powered silently, then alternates normal outages and restorations', () => {
  const events = [];
  const advance = createPowerCycle(v => events.push(v), cue => events.push(cue), () => 0.5);
  advance(0);
  advance(74);
  assert.deepEqual(events, [false]);
  advance(1);
  advance(29);
  assert.deepEqual(events, [false, true, 'off']);
  advance(1);
  advance(74);
  assert.deepEqual(events, [false, true, 'off', false, 'on']);
  advance(1);
  assert.deepEqual(events.slice(-2), [true, 'off']);
});

test('even the lowest random roll starts powered and waits for active play before the first outage', () => {
  const events = [];
  const advance = createPowerCycle(v => events.push(v), cue => events.push(cue), () => 0);
  advance(0);
  assert.deepEqual(events, [false]);
  advance(44);
  assert.deepEqual(events, [false]);
  advance(1);
  assert.deepEqual(events, [false, true, 'off']);
  advance(15);
  assert.deepEqual(events, [false, true, 'off', false, 'on']);
  advance(2);
  assert.deepEqual(events.slice(-2), [true, 'off'], 'brief restoration behavior is preserved');
});

test('episode-one initializes power state before rendering the first frame', () => {
  const episode = require('node:fs').readFileSync('public/episode-one.js', 'utf8');
  const createAt = episode.indexOf('const advancePower = createPowerCycle(');
  const initAt = episode.indexOf('advancePower(0);', createAt);
  const readyAt = episode.indexOf('export const ready =');
  assert.ok(createAt > 0 && initAt > createAt && initAt < readyAt,
    'Expected advancePower(0) to run during setup before ready renders the first frame');
});


test('controlled outage uses the existing power path for five seconds then restores once', () => {
  const events = []; let restored = 0;
  const advance = createPowerCycle(value => events.push(value), cue => events.push(cue), () => .5);
  advance(0);
  assert.equal(advance.controlledOutage(5, () => restored++), true);
  assert.equal(advance.controlledOutage(5, () => restored++), false, 'only one controlled outage can own the timer');
  for (let i = 0; i < 49; i++) advance(.1);
  assert.deepEqual(events, [false, true, 'off']);
  assert.equal(restored, 0);
  advance(.1);
  assert.deepEqual(events, [false, true, 'off', false, 'on']);
  assert.equal(restored, 1);
  advance(1);
  assert.equal(restored, 1);
});

test('skip cancels every controlled outage callback and restores one normal randomized cycle', () => {
  for (const elapsed of [.1, 2.5, 4.9]) {
    const events = []; let restored = 0;
    const advance = createPowerCycle(value => events.push(value), cue => events.push(cue), () => .5);
    advance(0); advance.controlledOutage(5, () => restored++); advance(elapsed);
    advance.cancelControlledOutage();
    advance(5);
    assert.equal(events.at(-1), false);
    assert.equal(restored, 0);
    advance(70);
    assert.deepEqual(events.slice(-2), [true, 'off'], 'normal NEPA scheduling resumes after cancellation');
    assert.equal(restored, 0);
  }
});

test('replaying the intro temporarily lights the street and restores the gameplay power state on exit', () => {
  const episode = require('node:fs').readFileSync('public/episode-one.js', 'utf8');
  const intro = episode.indexOf('function ensureIntroCinematic()');
  const start = episode.indexOf('onEnter: () => {', intro);
  const end = episode.indexOf('onState: state => {', start);
  const createHooks = new Function('ctx', `with (ctx) { return ({ ${episode.slice(start, end)} }); }`);
  for (const blackout of [false, true]) {
    const ctx = {
      streetBlackout: blackout, introPowerState: null, controls: { enabled: true },
      hiddenReplayGuards: [], guards: [], readPrompt: null,
      interactionPrompts: { hide() {} }, notices: { clear() {} },
      applyStreetPower(value) { ctx.streetBlackout = value; },
      resumeAudioContext() {}, frameGameplayCamera() {}, cinematicTextAudio: { stop() {} },
    };
    const hooks = createHooks(ctx);
    hooks.onEnter();
    assert.equal(ctx.streetBlackout, false, 'intro replay always has lighting');
    assert.equal(ctx.introPowerState, blackout);
    hooks.onExit({ restoreGameplay: true });
    assert.equal(ctx.streetBlackout, blackout, 'resume the original gameplay power state');
    assert.equal(ctx.introPowerState, null);
    assert.equal(ctx.controls.enabled, true);
  }
});
