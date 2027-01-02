import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { createChapterTimer, formatChapterTime, renderChapterTimer, CHAPTER_ONE_TIME_LIMIT_SECONDS } from '../public/episode-one/chapter-timer.js';
import { createGameplayTutorial, renderTutorialState } from '../public/episode-one/gameplay-tutorial.js';
import { createAuctionChances } from '../public/episode-one/auction-chances.js';

const source = fs.readFileSync('public/episode-one.js', 'utf8');
function runtimeFunction(name) {
  const start = source.indexOf(`function ${name}(`);
  return source.slice(start, source.indexOf('\n        }', start) + '\n        }'.length);
}

test('configurable countdown only consumes active time and expires exactly once', () => {
  const timer = createChapterTimer();
  assert.equal(CHAPTER_ONE_TIME_LIMIT_SECONDS, 600);
  assert.equal(formatChapterTime(timer.remaining), '10:00');
  timer.advance(1000);
  assert.equal(timer.remaining, 600, 'intro and HOLD cannot consume an idle clock');
  assert.equal(timer.start(), true);
  assert.equal(timer.start(), false);
  timer.advance(123.25);
  assert.equal(timer.remaining, 476.75);
  assert.equal(timer.elapsed, 123.25);
  assert.equal(formatChapterTime(timer.remaining), '07:57');
  timer.advance(0); timer.advance(NaN); timer.advance(-3);
  assert.equal(timer.remaining, 476.75, 'pauses retain fractional seconds');
  assert.equal(timer.advance(1000), true);
  assert.equal(timer.remaining, 0);
  assert.equal(timer.elapsed, 600);
  assert.equal(timer.advance(1), false);
  assert.equal(timer.complete(), false, 'late success cannot revive an expired run');
  timer.reset();
  assert.equal(timer.state, 'idle');
  assert.equal(timer.remaining, 600);
  const short = createChapterTimer({ durationSeconds: 2 }); short.start();
  assert.equal(short.advance(2), true);
});

test('funding success freezes countdown and actual elapsed time before clinic activity', () => {
  const timer = createChapterTimer(); timer.start(); timer.advance(102.7); timer.complete();
  timer.advance(600);
  assert.equal(timer.state, 'completed');
  assert.equal(timer.remaining, 497.3);
  assert.equal(timer.elapsed, 102.7);
  assert.equal(timer.start(), false);
});

test('countdown display uses exact warning boundaries and keeps elapsed separately', () => {
  const timer = createChapterTimer(); const element = { textContent: '', dataset: {}, setAttribute() {} };
  timer.start(); renderChapterTimer(element, timer);
  assert.equal(element.textContent, '10:00'); assert.equal(element.dataset.urgency, 'normal');
  timer.advance(540); renderChapterTimer(element, timer);
  assert.equal(element.textContent, '01:00'); assert.equal(element.dataset.urgency, 'warning');
  timer.advance(50); renderChapterTimer(element, timer);
  assert.equal(element.textContent, '00:10'); assert.equal(element.dataset.urgency, 'critical');
  assert.equal(timer.elapsed, 590);
  timer.advance(10); renderChapterTimer(element, timer);
  assert.equal(element.textContent, '00:00'); assert.equal(element.dataset.running, 'false');
});

test('actual tutorial handoff starts countdown after lessons or skip and replay never resets it', () => {
  const chapterTimer = createChapterTimer();
  const root = { dataset: {}, querySelector: () => null, querySelectorAll: () => [] };
  const ctx = vm.createContext({ chapterTimer, sceneRoot: root, renderTutorialState, tutorialScenario: null,
    powerHistory: { start() {} }, streetBlackout: false, revealChapterHud() {}, replayPickups: null, wasMissionReady: false, exploring: false, clock: { getDelta() {} },
    window: { dispatchEvent() {} }, CustomEvent: class { constructor(type, options) { Object.assign(this, { type, ...options }); } } });
  const start = source.indexOf('            onChange: snapshot => {');
  const body = source.slice(start + '            onChange: snapshot => {'.length, source.indexOf('\n            },', start));
  vm.runInContext(`globalThis.onChange = snapshot => {${body}}`, ctx);
  const tutorial = createGameplayTutorial({ getStorage: () => null, onChange: ctx.onChange });
  tutorial.enter({ funded: false }); assert.equal(chapterTimer.state, 'idle');
  tutorial.enter({ funded: true });
  chapterTimer.advance(tutorial.missionDelta(100)); assert.equal(chapterTimer.remaining, 600);
  tutorial.dismiss(); assert.equal(chapterTimer.state, 'idle');
  tutorial.update(3.2); assert.equal(chapterTimer.state, 'running');
  tutorial.update(.01); chapterTimer.advance(50); assert.equal(chapterTimer.remaining, 550);
  tutorial.replay(); chapterTimer.advance(tutorial.missionDelta(100));
  tutorial.dismiss(); assert.equal(chapterTimer.remaining, 550);
});

test('time expiration reuses real Game Over cleanup without consuming selection chances', () => {
  for (const reason of ['time', 'chances']) {
    const timer = createChapterTimer({ durationSeconds: 1 }); timer.start();
    if (reason === 'time') timer.advance(1);
    const chances = createAuctionChances([{ id: 'valid' }], ['valid']);
    const label = { textContent: '', hidden: true }, stopped = [];
    const ctx = vm.createContext({ gameOver: false, chapterTimer: timer, auctionChances: chances,
      selectionWarning: { hidden: false }, sceneTimers: [{ at: 5 }], controls: { enabled: true },
      window: { dispatchEvent: event => stopped.push(event.type) }, Event,
      stopSceneAudioNodes: () => stopped.push('audio'), playGameOverCue: () => stopped.push('cue'),
      highValueExtraction: { reset: () => stopped.push('extraction') }, notices: { clear() {} }, behaviorCoach: { clear() {} }, missionGuidance: { hide() {} },
      encirclement: { reset: () => stopped.push('cupids') }, guards: [], sceneRoot: { dataset: {} },
      gameOverDialog: { dataset: {}, querySelector: () => label, showModal: () => stopped.push('dialog') },
      idiaPlayer: { clearInput: () => stopped.push('input') }, interactionPrompts: { hide: () => stopped.push('interactions') },
      episodeTimecode: { dataset: {} } });
    vm.runInContext(runtimeFunction('endGameplay'), ctx);
    assert.equal(ctx.endGameplay(reason), true);
    assert.equal(ctx.endGameplay(reason), false);
    assert.equal(ctx.gameOver, true); assert.equal(ctx.controls.enabled, false);
    assert.equal(ctx.sceneTimers.length, 0); assert.equal(chances.getChances(), 3);
    assert.equal(label.textContent, reason === 'time' ? "TIME'S UP" : 'LIQUIDATION DENIED');
    assert.ok(['venus-game-over','audio','cue','cupids','input','interactions','dialog'].every(name => stopped.includes(name)));
    assert.equal(stopped.filter(name => name === 'venus-game-over').length, 1);
  }
});

test('countdown ticks once for each displayed second from ten through one', () => {
  const timer = createChapterTimer({ durationSeconds: 12 });
  const ticks = [];
  const onTick = second => ticks.push(second);
  timer.start();
  for (let i = 0; i < 48; i++) {
    timer.advance(.25, onTick);
    timer.advance(0, onTick);
  }
  assert.deepEqual(ticks, [10, 9, 8, 7, 6, 5, 4, 3, 2, 1]);
  assert.equal(timer.state, 'expired');
});

test('running out of Bronzes ends the game only after the last sale had time to meet the goal', () => {
  const ctx = vm.createContext({ auctionPoolExhausted: false, exhaustedFor: 0, fundDialog: { dataset: { phase: 'personal' } } });
  vm.runInContext(runtimeFunction('bronzesRanOut'), ctx);
  for (let i = 0; i < 50; i++) assert.equal(ctx.bronzesRanOut(.1), false, 'Bronzes remain');
  ctx.auctionPoolExhausted = true;
  assert.equal(ctx.bronzesRanOut(5), false, 'one slow frame cannot skip the wait');
  for (let i = 0; i < 12; i++) assert.equal(ctx.bronzesRanOut(.1), false);
  let ended = false;
  for (let i = 0; i < 5; i++) ended ||= ctx.bronzesRanOut(.1);
  assert.equal(ended, true);
  ctx.fundDialog.dataset.phase = 'complete';
  assert.equal(ctx.bronzesRanOut(1), false, 'a funded game is never lost');
});
