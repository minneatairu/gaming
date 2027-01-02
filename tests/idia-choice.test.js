const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

const runtime = fs.readFileSync('public/episode-one.js', 'utf8');
const start = runtime.indexOf('        async function startSelectedIdia()');
const end = runtime.indexOf('        function updateIdiaProgress', start);



for (const choice of ['B', 'Q']) {
  for (const spin of [true, false]) {
    test(`Idia(${choice}) admits Cupids once ${spin ? 'after the camera finishes' : 'with reduced motion'}`, async () => {
      const starts = [], models = [];
      let finish;
      const ctx = vm.createContext({
        venusGoals: { hidden: true }, entranceState: 'idle', selectedIdia: null, sceneEntry: { dataset: { idia: choice } },
        episodeStartedAt: null, idiaRosterItem: null, idiaName: () => 'Idia(' + choice + ')',
        setIdiaLabel() {}, document: { getElementById() {} }, loadingElement: { style: {} },
        idiaPlayer: { active: true, entranceCameraActive: spin, start(variant) {
          starts.push(variant);
          return new Promise(resolve => { finish = resolve; });
        } },
        cupidAsset: 'orange', createCupidCast(asset) { models.push(asset); },
      });
      vm.runInContext(runtime.slice(start, end), ctx);
      const pending = ctx.startSelectedIdia();
      await ctx.startSelectedIdia();
      assert.deepEqual(starts, [choice]);
      ctx.beginCupidEntrance();
      assert.deepEqual(models, []);
      finish();
      await pending;
      if (spin) {
        ctx.beginCupidEntrance();
        ctx.beginCupidEntrance();
        assert.equal(ctx.entranceState, 'waiting-for-idia');
        assert.deepEqual(models, []);
        assert.equal(ctx.venusGoals.hidden, true);
        ctx.idiaPlayer.entranceCameraActive = false;
      }
      ctx.beginCupidEntrance();
      ctx.beginCupidEntrance();
      assert.equal(ctx.venusGoals.hidden, true);
      assert.equal(ctx.entranceState, 'started');
      assert.deepEqual(models, ['orange']);
    });
  }
}

test('Idia progress updates the percentage loader', () => {
  const loadingElement = {};
  const idiaPlayer = { loading: true, loadPercent: 42 };
  const finish = runtime.indexOf('        const cupidPerformanceNotice', end);
  vm.runInNewContext(runtime.slice(end, finish) + 'updateIdiaProgress();', { loadingElement, idiaPlayer });
  assert.equal(loadingElement.textContent, '42%');
});

test('Cupids walk at floor level and join navigation only on arrival', () => {
  const source = runtime.slice(runtime.indexOf('class AutonomousGuard'), runtime.indexOf('function updateCupidIdCard'));
  let registered = false;
  const Guard = vm.runInNewContext(source + '\nAutonomousGuard', {
    WALK_SPEED: 2.4, registerGuardWithNavigation() { registered = true; },
  });
  const position = {
    x: 42, y: -2, z: 0,
    distanceTo(target) { return Math.hypot(this.x - target.x, this.y - target.y, this.z - target.z); },
    lerp(target, t) { for (const key of ['x', 'y', 'z']) this[key] += (target[key] - this[key]) * t; },
    copy(target) { Object.assign(this, target); },
  };
  const guard = Object.assign(Object.create(Guard.prototype), {
    model: { position, visible: false }, state: 'waiting', entryDelay: 0.45,
    entryTarget: { x: 16, y: -2, z: 0 }, pickNewTarget() {},
  });
  guard.update(0.1);
  assert.equal(guard.model.visible, false);
  for (let i = 0; i < 100 && !registered; i++) {
    const before = position.x;
    guard.update(0.1);
    assert.equal(position.y, -2);
    assert.ok(before - position.x >= 0 && before - position.x < 0.44);
    assert.equal(registered, position.x === 16);
  }
  assert.equal(guard.state, 'walking');
  assert.equal(guard.hasLanded, true);
});

test('the camera advances while Idia Q holds still and Idia B keeps her idle animation', () => {
  const player = fs.readFileSync('public/episode-one/idia-player.js', 'utf8');
  const update = player.slice(player.indexOf('  function update(delta)'), player.indexOf('    const held = new Set()'));
  for (const variant of ['Q', 'B']) {
    let cameraTime = 0, animationTime = 0;
    vm.runInNewContext(update + '} update(0.04);', {
      allowed: () => true, canMove: () => true, idleBubble: { restore() {} }, root: { visible: true }, entranceCamera: {},
      character: { variant, mixer: { update(step) { animationTime += step; } } },
      updateEntranceCamera(step) { cameraTime += step; }, updateGlints() {},
    });
    assert.equal(cameraTime, 0.04);
    assert.equal(animationTime, variant === 'Q' ? 0 : 0.04);
  }
});

test('scene shows auction goals without walking prompts or overhead CUPID names', () => {
  const scene = fs.readFileSync('app/one/EpisodeExperience.tsx', 'utf8');
  const mission = fs.readFileSync('app/one/missionHints.ts', 'utf8');
  assert.match(mission, /Listen to Restitution FM\.[\s\S]*Identify the announced Bronze\.[\s\S]*Evade the CUPIDs\./);
  assert.doesNotMatch(scene, /hints.evade/);
  assert.match(scene, /hints.listen[\s\S]*hints.identify/);
  assert.doesNotMatch(scene, /Walk with the arrows|Esc to stop|idia-player-entrance-name/);
  assert.doesNotMatch(runtime, /this\.nameTag|cupid-scene-label|idia-player-entrance-name/);
});

test('briefing skips the default camera until the entrance camera is positioned', () => {
  const loopStart = runtime.indexOf('function animate() {');
  const loop = runtime.slice(loopStart, runtime.indexOf('\n        }', loopStart) + 10);
  let frames = 0, audioFrames = 0, briefing = false;
  const ctx = {
    gameOver: false, restitutionPaActive: false, denialCinematic: null, storyEnded: false, bblCinematic: null, fundDialog: { open: false, dataset: { phase: "personal" } },
    requestAnimationFrame() {},
    introReplay: { open: false },
    streetAudio: {},
    briefingAudio: () => briefing,
    syncStreetAudio() { audioFrames++; },
    stopStreetAudio() { ctx.streetAudio = null; },
    sceneEntry: { isConnected: true, getAttribute: () => 'true' },
    document: { hidden: false },
    clock: { getDelta() {} },
    entranceState: 'idle',
    renderEpisodeFrame() { frames++; },
  };
  vm.runInNewContext(loop, ctx);
  ctx.animate();
  assert.equal(ctx.streetAudio, null);
  assert.equal(frames, 0);
  assert.equal(audioFrames, 0);
  briefing = true;
  ctx.animate();
  assert.equal(audioFrames, 1);
  assert.equal(frames, 0);
  ctx.entranceState = 'waiting-for-idia';
  ctx.animate();
  assert.equal(frames, 1);
});

test('replay drains frame time and renews presence without stepping the local simulation', () => {
  const start = runtime.indexOf('function animate() {');
  const loop = runtime.slice(start, runtime.indexOf('\n        }', start) + 10);
  let frames = 0, beats = 0;
  const ctx = {
    gameOver: false, restitutionPaActive: false, denialCinematic: null, storyEnded: false, bblCinematic: null, fundDialog: { open: false, dataset: { phase: "personal" } },
    requestAnimationFrame() {}, streetAudio: null, introReplay: { open: true },
    sceneTime: 55, episodeStartedAt: 3, guards: [], document: { hidden: false },
    clock: { getDelta() { frames++; return 1; } },
    updatePopulation(guards) { assert.equal(guards, ctx.guards); beats++; },
  };
  vm.runInNewContext(loop, ctx);
  ctx.animate();
  ctx.document.hidden = true;
  ctx.animate();
  assert.equal(frames, 2);
  assert.equal(beats, 1);
  assert.equal(ctx.sceneTime, 55);
});

test('retry passes the front-of-arch spawn and heading into Venus startup', async () => {
  const calls = [];
  const ctx = vm.createContext({
    selectedIdia: null, entranceState: 'idle', sceneEntry: { dataset: { idia: 'B', retry: 'true' } },
    idiaRosterItem: null, idiaName: () => 'Venus', setIdiaLabel() {},
    document: { getElementById() {} }, loadingElement: { style: {} },
    street: { spawn(location) { assert.equal(location, 'gate'); return { x: 3, z: -4 }; } },
    idiaPlayer: { active: true, start(variant, destination) { calls.push([variant, { ...destination }]); } },
  });
  vm.runInContext(runtime.slice(start, end), ctx);
  await ctx.startSelectedIdia();
  assert.deepEqual(calls, [['B', { x: 3, z: -4, heading: Math.atan2(-3, 4) }]]);
  assert.equal(ctx.entranceState, 'waiting-for-idia');
});
