const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const test = require('node:test');
const source = fs.readFileSync('public/episode-one/idia-sequence.js', 'utf8');
const start = source.indexOf('    const movementDelta = Math.min(delta, 0.1);');
const end = source.indexOf("    if (phase === 'preparing')", start);
const departureLoop = source.slice(start, end);
const turnStart = source.indexOf('export function smoothIdiaYaw');
const turnEnd = source.indexOf('export function createIdiaSequence');
const turning = source.slice(turnStart, turnEnd).replace('export function', 'function');
class Vector {
  constructor(x = 0, y = 0, z = 0) { Object.assign(this, { x, y, z }); }
  clone() { return new Vector(this.x, this.y, this.z); }
  sub(other) { this.x -= other.x; this.y -= other.y; this.z -= other.z; return this; }
  length() { return Math.hypot(this.x, this.y, this.z); }
}
function harness(delay) {
  let removed = 0;
  const action = { time: 0.42, cadence: 0.8, resets: 0,
    isRunning() { return true; },
    getEffectiveTimeScale() { return this.cadence; },
    setEffectiveTimeScale(value) { this.cadence = value; return this; },
    fadeIn() { return this; }, play() { return this; }, stop() {},
    reset() { this.resets++; this.time = 0; return this; },
  };
  const guard = { model: { position: new Vector(), rotation: { y: 0 }, visible: true },
    walkAction: action, state: 'walking', currentWalkSpeed: 2.4, handoffMotion: false };
  const departure = { guard, target: new Vector(120, 0, 0), delay, speed: 16, started: false };
  const context = { departures: [departure], phase: 'preparing', elapsed: 0,
    syncHalo() {}, onGuardDeparture() { removed++; } };
  vm.runInNewContext(turning + '\nfunction frame(delta) {\n' + departureLoop + '\n}', context);
  return { guard, action, departure, context, removed: () => removed };
}

test('delayed CUPIDs keep their normal patrol and animation until their departure cue', () => {
  const { guard, action, context, removed } = harness(4.8);
  for (let i = 0; i < 30; i++) {
    // Normal scene patrol remains free to advance while waiting.
    guard.model.position.z += 0.24;
    action.time += 0.1;
    context.frame(0.1);
    assert.equal(guard.handoffMotion, false);
  }
  assert.equal(removed(), 0);
  assert.ok(guard.model.position.z > 7);
  assert.equal(action.resets, 0);
});

test('departure preserves stride phase and blends speed and heading into the run', () => {
  const { guard, action, departure, context, removed } = harness(0);
  context.frame(1 / 60);
  assert.equal(removed(), 1);
  assert.equal(guard.handoffMotion, true);
  assert.equal(action.time, 0.42);
  assert.equal(action.resets, 0);
  assert.ok(departure.currentSpeed > 2.4 && departure.currentSpeed < 3.1);
  assert.ok(guard.model.rotation.y > 0 && guard.model.rotation.y < 0.11);
  for (let i = 0; i < 120; i++) context.frame(1 / 60);
  assert.equal(removed(), 1);
  assert.ok(departure.currentSpeed > 15);
  assert.ok(action.cadence > 1.9);
});

for (const initialCount of [3, 4]) {
test(`HQ retires a non-escort with ${initialCount} CUPIDs and preserves the escort`, () => {
  const episode = fs.readFileSync('public/episode-one.js', 'utf8');
  const start = episode.indexOf('        const cupidPerformanceNotice');
  const end = episode.indexOf('        function stopCurrentEpisodeScene', start);
  class Projection extends Vector {
    setFromMatrixColumn() { this.x = 1; return this; }
    normalize() { return this; }
    project() { return this; }
  }
  const makeGuard = (id, isMother = false) => ({
    id, isMother, hasLanded: true, guardName: ['CUPID-I', 'CUPID-II', 'CUPID-III'][id],
    model: {
      visible: true, rotation: {}, position: { addScaledVector() {} },
      getWorldPosition(target) { target.x = this.offscreen ? 2 : 0; return target; },
      removeFromParent() { this.detached = true; },
    },
  });
  const escort = makeGuard(1);
  const mother = makeGuard(0, true);
  const other = makeGuard(2);
  const notice = { hidden: true };
  let hideNotice;
  let sceneChange;
  const effectsMuted = [];
  const context = vm.createContext({
    THREE: { Vector3: Projection },
    document: { getElementById: () => notice },
    window: {
      addEventListener(name, handler) { if (name === 'venus-scene-change') sceneChange = handler; },
      setTimeout(callback, delay) {
        assert.equal(delay, 4000);
        hideNotice = callback;
        return 1;
      },
      clearTimeout() { hideNotice = null; },
      dispatchEvent() {},
    },
    Event,
    performanceNoticeTimeout: null,
    stopSceneAudioNodes() { effectsMuted.push(context.performanceNoticeTimeout !== null); },
    ambientLaughAudio: { pause() {} },
    controlClickAudio: { pause() {} },
    playQueuedCartLaughter() {},
    idiaPlayer: { atHQ: true, presenting: false },
    idiaEscortCupid: escort,
    guards: initialCount === 4 ? [escort, mother, other, makeGuard(3)] : [escort, mother, other],
    numGuards: initialCount,
    sceneTime: 0, dialogueActive: false, dialogueSelectionInFlight: false,
    camera: { matrixWorld: {} }, cupidMapMarkers: new Map(),
    isLaughterEffectsTakeoverActive: () => false,
  });
  vm.runInContext(episode.slice(start, end), context);
  function runFrames(count, delta) {
    for (let frame = 0; frame < count; frame++) {
      context.sceneTime += delta;
      context.updateHQPerformance(delta);
    }
  }

  if (initialCount === 4) {
    runFrames(1, 0.016);
  } else {
    runFrames(1, 1);
    runFrames(160, 0.016);
    assert.equal(mother.handoffMotion, undefined);
    runFrames(165, 0.05);
  }
  assert.match(notice.textContent, /CUPID-I is going to rest/);
  assert.equal(notice.hidden, false);
  assert.deepEqual(effectsMuted, [true]);
  hideNotice();
  assert.equal(notice.hidden, true);
  assert.deepEqual(effectsMuted, [true, false]);
  assert.equal(mother.state, 'leaving-for-rest');
  assert.equal(escort.model.visible, true);

  mother.model.offscreen = true;
  runFrames(1, 0.05);
  assert.equal(mother.performanceRetired, true);
  assert.equal(mother.model.detached, true);
  assert.deepEqual(context.guards.slice(0, 2), [escort, other]);
  assert.equal(context.numGuards, initialCount - 1);
  runFrames(600, 0.016);
  assert.equal(other.handoffMotion, undefined);
  runFrames(50, 0.05);
  assert.equal(other.handoffMotion, undefined);
  runFrames(165, 0.05);
  assert.equal(notice.textContent, 'To improve performance, CUPID-III is going to rest.');
  assert.equal(escort.model.visible, true);
  sceneChange();
  assert.equal(notice.hidden, true);
  assert.equal(hideNotice, null);
  assert.deepEqual(effectsMuted, [true, false, true, false]);
});
}
