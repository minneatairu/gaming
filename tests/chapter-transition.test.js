import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { createEmptyFund, creditFund, finances, goal, factoryGoal } from '../app/one/funding.ts';

const fundSource = fs.readFileSync('app/one/VenusFund.tsx', 'utf8');
const runtime = fs.readFileSync('public/episode-one.js', 'utf8');
function readyHandler(modal, credit, chapterTwoStarted = { current: false }) {
  const start = fundSource.indexOf('const advanceChapter = () => {');
  const end = fundSource.indexOf('modal.addEventListener("bbl-completion-ready"', start);
  return new Function('modal', 'credit', 'chapterTwoStarted', fundSource.slice(start, end) + '\nreturn advanceChapter;')(modal, credit, chapterTwoStarted);
}
function fixture(paused = false) {
  const calls = [], timers = [];
  const ctx = {
    chapterTwoPending: true, chapterTwoStarted: false, gameOver: false,
    sceneRoot: { dataset: {} }, chapterTwoTitle: { hidden: true, style: {} }, isPaused: paused, isInfoModalOpen: () => false,
    cinematicTextAudio: { play: (...args) => calls.push(['sound', ...args]) },
    sceneTimeout: (fn, ms) => timers.push({ fn, ms }),
    resumeAudioContext: () => calls.push(['audio-resume']),
    window: { dispatchEvent: event => calls.push(['event', event.type]), clearTimeout() {} }, Event,
    auctionChances: { resetChances: () => 3 }, renderChances: count => calls.push(['chances', count]),
    wrongItemTimer: 42, selectionWarning: { hidden: false },
  };
  const start = runtime.indexOf('function revealChapterHud()');
  const end = runtime.indexOf('function startBblCinematic(event)', start);
  const context = vm.createContext(ctx);
  vm.runInContext(runtime.slice(start, end), context);
  return { ctx, context, calls, timers };
}

test('clinic completion advances the real ledger exactly once and retains sales, surplus, receipts and target', () => {
  const target = goal * 3;
  let fund = creditFund(createEmptyFund(target), { id: 'royal-plaque', name: 'Plaque', image: '', amount: target + 4000 });
  const before = fund, exits = [];
  const modal = new EventTarget(); modal.dataset = { phase: finances(fund).phase };
  modal.addEventListener('bbl-completion-exit', event => exits.push(event.detail.choice));
  const complete = readyHandler(modal, action => { fund = creditFund(fund, action); modal.dataset.phase = finances(fund).phase; });
  complete(); complete();
  assert.equal(fund.decision, 'INVEST');
  assert.equal(finances(fund).phase, 'factory');
  assert.equal(finances(fund).progress, 4000);
  assert.equal(finances(fund).target, factoryGoal);
  assert.equal(finances(fund).personalGoal, target);
  assert.equal(fund.sales, before.sales);
  assert.equal(fund.receipts, before.receipts);
  assert.equal(finances(fund).proceeds, target + 4000);
  assert.deepEqual(exits, ['INVEST']);
});

test('late or premature completion events cannot start Chapter II outside the funded decision state', () => {
  for (const phase of ['personal', 'factory', 'complete']) {
    let credits = 0;
    const modal = new EventTarget(); modal.dataset = { phase };
    const complete = readyHandler(modal, () => credits++);
    complete(); assert.equal(credits, 0);
  }
});

test('the actual cinematic exit waits for camera restoration, then presents one nonblocking Chapter II title', () => {
  const f = fixture(); f.ctx.chapterTwoPending = false;
  f.ctx.bblCinematic = { active: true, restoring: false, exit() { f.calls.push(['film-exit']); this.restoring = true; },
    restore() { this.restoring = false; this.active = false; } };
  f.ctx.fundDialog = { addEventListener: (_, fn) => { f.ctx.exit = fn; } };
  const start = runtime.indexOf("fundDialog.addEventListener('bbl-completion-exit'");
  const end = runtime.indexOf("window.addEventListener('keydown'", start);
  vm.runInContext(runtime.slice(start, end), f.context);
  f.ctx.exit({ detail: { choice: 'INVEST' } });
  f.ctx.exit({ detail: { choice: 'INVEST' } });
  assert.equal(f.ctx.chapterTwoTitle.hidden, true, 'title waits until camera restoration finishes');
  assert.equal(f.calls.filter(c => c[0] === 'film-exit').length, 1);
  assert.equal(f.calls.filter(c => c[0] === 'chances').length, 1);
  const restore = runtime.indexOf('if (bblCinematic.restoring) {', runtime.indexOf('function animate()'));
  vm.runInContext(runtime.slice(restore, runtime.indexOf('} else if (!fundDialog.open)', restore)) + '}', Object.assign(f.context, { delta: .1 }));
  assert.equal(f.ctx.chapterTwoTitle.hidden, false);
  assert.equal(f.ctx.chapterTwoStarted, true);
  assert.deepEqual(f.calls.filter(c => c[0] === 'sound'), [['sound', 'mission', 'chapter-two']]);
  assert.equal(f.ctx.sceneRoot.dataset.chapterTwoIntro, 'true');
  assert.deepEqual(f.calls.filter(c => c[0] === 'event'), [['event', 'venus-chapter-intro'], ['event', 'venus-resume']]);
  assert.equal(f.timers.length, 1); assert.equal(f.timers[0].ms, 3200);
  f.timers[0].fn(); assert.equal(f.ctx.chapterTwoTitle.hidden, true);
  assert.equal(f.ctx.sceneRoot.dataset.chapterTwoIntro, undefined);
  assert.equal(f.ctx.sceneRoot.dataset.chapterHudReveal, 'true');
  assert.equal(f.calls.at(-1)[1], 'venus-resume');
  assert.equal(f.timers[1].ms, 2000);
  f.timers[1].fn();
  assert.equal(f.ctx.sceneRoot.dataset.chapterHudReveal, undefined);
  assert.equal(f.calls.at(-1)[1], 'venus-mission-start');
  assert.equal(f.ctx.resumeChapterTwoGameplay(), false);
});

test('automatic chapter entry preserves a user pause and leaves actor and customization state untouched', () => {
  const f = fixture(true);
  const actor = { variant: 'Q', transformed: ['sb2-venus', 'sb2-3'], position: { x: 3, y: 0, z: 12 }, print: 'leopard', shoes: 'heels' };
  f.ctx.actor = actor; const before = JSON.stringify(actor);
  assert.equal(f.ctx.resumeChapterTwoGameplay(), true);
  assert.equal(f.ctx.chapterTwoTitle.style.animationPlayState, 'paused');
  assert.equal(f.ctx.isPaused, true);
  assert.equal(f.calls.filter(c => c[1] === 'venus-resume' || c[0] === 'audio-resume').length, 0);
  assert.equal(JSON.stringify(actor), before);
});
