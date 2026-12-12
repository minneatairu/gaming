const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const source = fs.readFileSync('public/episode-one.js', 'utf8');

function setup() {
  const ctx = vm.createContext({
    sceneGeneration: 4, idiaSequence: { active: false }, museumGrwm: { active: false },
    queuedCartLaughs: 1, completedKachingBursts: 0, cartLaughTakeoverActive: false,
    isPaused: false, isInfoModalOpen: () => false, performanceNoticeTimeout: null,
    beginCartLaughTakeover() { ctx.cartLaughTakeoverActive = true; },
    window: { addEventListener(name, handler) { ctx.finish = generation => handler({ detail: { generation } }); } },
  });
  const start = source.indexOf('        function playQueuedCartLaughter');
  const events = source.indexOf("        window.addEventListener('venus-kaching-finished'");
  vm.runInContext(source.slice(start, source.indexOf('        function clearSceneReactionsForLaughter', start)) +
    source.slice(events, source.indexOf('        function resumeCartLaughWave', events)), ctx);
  return ctx;
}

test('stale bursts and Idia scenes cannot start a laugh wave', () => {
  const ctx = setup();
  ctx.finish(3);
  ctx.idiaSequence.active = true;
  ctx.finish(4);
  assert.equal(ctx.completedKachingBursts, 0);
  assert.equal(ctx.cartLaughTakeoverActive, false);
});

test('a current burst starts one visual wave without waiting for audio', () => {
  const ctx = setup();
  ctx.finish(4);
  assert.equal(ctx.cartLaughTakeoverActive, true);
  assert.equal(ctx.queuedCartLaughs, 0);
  assert.equal(ctx.completedKachingBursts, 0);
});
