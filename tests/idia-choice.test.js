const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

const runtime = fs.readFileSync('public/episode-one.js', 'utf8');
const start = runtime.indexOf('        async function startSelectedIdia()');
const end = runtime.indexOf('        function updateIdiaProgress', start);
const castStart = runtime.indexOf('        function loadCupidModels(');
const castEnd = runtime.indexOf('        let moonRevealed', castStart);

for (const choice of ['B', 'Q']) {
  for (const spin of [true, false]) {
    test(`Idia(${choice}) admits Cupids once ${spin ? 'after the camera finishes' : 'with reduced motion'}`, async () => {
      const starts = [], models = [];
      let finish;
      const ctx = vm.createContext({
        entranceState: 'idle', selectedIdia: null, sceneEntry: { dataset: { idia: choice } },
        episodeStartedAt: null, idiaRosterItem: null, idiaName: () => 'Idia(' + choice + ')',
        setIdiaLabel() {}, document: { getElementById() {} }, loadingElement: { style: {} },
        idiaPlayer: { entranceCameraActive: spin, start(variant) {
          starts.push(variant);
          return new Promise(resolve => { finish = resolve; });
        } },
        orangeCupidUrl: 'orange',
        loader: {
          loadAsync(url) { models.push(url); return new Promise(() => {}); },
        },
      });
      vm.runInContext(runtime.slice(start, end) + runtime.slice(castStart, castEnd), ctx);
      await ctx.startSelectedIdia();
      assert.deepEqual(starts, []);
      ctx.episodeStartedAt = 0;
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
        ctx.idiaPlayer.entranceCameraActive = false;
      }
      ctx.beginCupidEntrance();
      ctx.beginCupidEntrance();
      assert.equal(ctx.entranceState, 'started');
      assert.deepEqual(models, ['orange']);
    });
  }
}

test('Idia progress updates the percentage loader without accessing narration', () => {
  const loadingElement = {};
  const idiaPlayer = { loading: true, loadPercent: 42 };
  const finish = runtime.indexOf('        const idiaCupidTrail', end);
  vm.runInNewContext(runtime.slice(end, finish) + 'updateIdiaProgress();', { loadingElement, idiaPlayer });
  assert.equal(loadingElement.textContent, '42%');
});

test('Cupids walk at floor level and join navigation only on arrival', () => {
  const source = runtime.slice(runtime.indexOf('class AutonomousGuard'), runtime.indexOf('function isAffirmativeCartLine'));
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
      allowed: () => true, canMove: () => true, root: { visible: true }, entranceCamera: {},
      character: { variant, mixer: { update(step) { animationTime += step; } } },
      updateEntranceCamera(step) { cameraTime += step; }, aimFillLight() {},
    });
    assert.equal(cameraTime, 0.04);
    assert.equal(animationTime, variant === 'Q' ? 0 : 0.04);
  }
});

test('walking instructions wait two seconds after the last Cupid label fades', () => {
  let now = 0;
  const timers = [];
  const shown = [];
  const sequence = runtime.slice(runtime.indexOf('function beginCupidNameSequence()'), runtime.indexOf('const comicTextElement'));
  vm.runInNewContext(sequence + 'beginCupidNameSequence()', {
    CUPID_HEADSHOTS: [], cupidNameSequenceActive: false, applyDimensionalShadow() {},
    guards: [1, 2, 3].map(() => ({ nameTag: { classList: { add() {}, remove() {} } } })),
    sceneTimeout(callback, delay) { timers.push({ callback, at: now + delay }); },
    idiaPlayer: { active: true, showWalkingInstructions() { shown.push(now); } },
  });
  while (timers.length) {
    timers.sort((a, b) => a.at - b.at);
    const { at, callback } = timers.shift();
    if (at > 8000) break;
    now = at;
    callback();
  }
  assert.deepEqual(shown, [8000]);
});
