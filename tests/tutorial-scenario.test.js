import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';
import { createGameplayTutorial } from '../public/episode-one/gameplay-tutorial.js';
import { createPowerCycle } from '../public/episode-one/nepa.js';
import { createTutorialScenario } from '../public/episode-one/tutorial-scenario.js';

const lot = { id: 'bronze-1', name: 'Existing Bronze', amount: 500, price: '$500', x: 20, z: 10 };
function fixture(options = {}) {
  const calls = [], requests = [], powerEvents = [];
  const power = createPowerCycle(value => powerEvents.push(value), cue => powerEvents.push(cue), () => .5);
  power(0);
  let scenario;
  const tutorial = createGameplayTutorial({ getStorage: () => options.storage ?? null, onChange: state => scenario?.sync(state) });
  const port = name => (...args) => { calls.push([name, ...args]); };
  scenario = createTutorialScenario({ tutorial, chooseTarget: () => lot,
    announce: (id, token) => requests.push({ id, token }), stopAnnouncement: port('stop'),
    ensurePickups: port('pickups'), showMarker: port('marker'), clearMarker: port('clear-marker'),
    showPractice: port('practice'), clearPractice: port('clear-practice'), clearPickups: port('clear-pickups'),
    beginThreat: () => { calls.push(['threat']); tutorial.startThreat(20); },
    tickThreat: port('tick-threat'), endThreat: port('clear-threat'), powerOn: port('power'), restorePower: () => { calls.push(['restore-power']); power.cancelControlledOutage(); },
  });
  tutorial.enter({ funded: true });
  const tick = count => { for (let i = 0; i < count; i++) { tutorial.update(.1); scenario.update(.1); } };
  if (!options.movementOnly) {
  tutorial.observe({ distance: 8, delta: .1 }); tick(2);
  tutorial.observe({ cameraRadians: Math.PI / 3, delta: .1 }); tick(2);
  for (let i = 0; i < 7; i++) tutorial.observe({ distance: 1, running: true, delta: .1 }); tick(2);
  tutorial.observe({ jumped: true, delta: .1 }); tick(19);
  assert.equal(tutorial.snapshot.stage, 2);
  }
  return { tutorial, scenario, calls, requests, tick, powerEvents, power };
}

test('one existing announcement is designated and only its matching ended event unlocks Stage 3', () => {
  const f = fixture();
  assert.equal(f.requests.length, 1);
  assert.equal(f.tutorial.snapshot.targetId, lot.id);
  assert.deepEqual(f.tutorial.snapshot.revealedHud, ['radio']);
  f.tutorial.setInputMode('gamepad'); f.tutorial.setInputMode('keyboard'); f.tick(100);
  assert.equal(f.requests.length, 1, 'hint changes and time cannot restart or finish speech');
  assert.equal(f.scenario.announcementEnded('other', f.requests[0].token), false);
  assert.equal(f.scenario.announcementEnded(lot.id, -1), false);
  assert.equal(f.tutorial.snapshot.stage, 2);
  assert.equal(f.scenario.announcementEnded(lot.id, f.requests[0].token), true);
  assert.equal(f.tutorial.snapshot.stage, 3);
  assert.ok(f.tutorial.snapshot.revealedHud.includes('minimap'));
  assert.ok(f.tutorial.snapshot.revealedHud.includes('interaction'));
  assert.equal(f.calls.filter(c => c[0] === 'marker').length, 1);
});

test('failed or interrupted announcements never advance; retry replaces the token and stale completions are ignored', () => {
  const f = fixture(), old = f.requests[0];
  f.scenario.announcementFailed(old.id, old.token, 'Audio unavailable');
  assert.equal(f.tutorial.snapshot.announcementError, 'Audio unavailable');
  f.scenario.retry();
  assert.equal(f.requests.length, 2);
  assert.equal(f.scenario.announcementEnded(old.id, old.token), false);
  assert.equal(f.tutorial.snapshot.stage, 2);
  f.scenario.announcementEnded(lot.id, f.requests[1].token);
  assert.equal(f.tutorial.snapshot.stage, 3);
});

test('practice uses proximity and the designated Bronze, issues no penalty, and shows feedback once before Stage 4', () => {
  const f = fixture(); f.scenario.announcementEnded(lot.id, f.requests[0].token);
  assert.equal(f.scenario.collect(lot, false), false, 'remote collection is rejected');
  assert.equal(f.scenario.collect({ ...lot, id: 'wrong' }, true), false);
  assert.equal(f.tutorial.snapshot.exercise, 'correct-bronze');
  assert.equal(f.calls.filter(c => c[0] === 'practice').length, 0);
  f.tick(21); f.tutorial.nearBronze(true);
  assert.equal(f.tutorial.snapshot.exercise, 'liquidate');
  assert.equal(f.scenario.collect(lot, true), true);
  assert.equal(f.scenario.collect(lot, true), false);
  assert.ok(f.tutorial.snapshot.revealedHud.includes('funding'));
  assert.equal(f.calls.filter(c => c[0] === 'practice').length, 1);
  f.tick(29);
  assert.equal(f.tutorial.snapshot.stage, 4);
  assert.equal(f.calls.filter(c => c[0] === 'threat').length, 1);
  assert.ok(!f.tutorial.snapshot.revealedHud.includes('funding'));
});

test('evasion requires actual movement and sustained separation before completing the four-stage tutorial', () => {
  const f = fixture(); f.scenario.announcementEnded(lot.id, f.requests[0].token);
  f.scenario.collect(lot, true); f.tick(29);
  for (let i = 0; i < 30; i++) f.tutorial.observeThreat(100, .1);
  assert.equal(f.tutorial.snapshot.stage, 4, 'a stationary player cannot pass because the guard moved');
  f.tutorial.observe({ distance: 20, riding: true, delta: .1 });
  for (let i = 0; i < 6; i++) f.tutorial.observeThreat(40, .1);
  assert.equal(f.tutorial.snapshot.stage, 4, 'vehicle-carried distance does not pass evasion');
  f.tutorial.observe({ distance: 9, running: true, delta: .1 });
  for (let i = 0; i < 6; i++) f.tutorial.observeThreat(40, .1);
  assert.equal(f.tutorial.snapshot.stage, 4);
  assert.equal(f.tutorial.active, false);
  assert.equal(f.tutorial.missionDelta(10), 0);
  assert.ok(f.calls.some(c => c[0] === 'clear-threat'));
  f.tick(100); assert.equal(f.tutorial.snapshot.status, 'completed');
  assert.equal(f.tutorial.missionDelta(1), 1);
});

test('skip at every new stage clears all temporary resources before normal gameplay and invalidates late audio', () => {
  for (const stage of [2, 3, 'practice', 4]) {
    const f = fixture();
    if (stage !== 2) f.scenario.announcementEnded(lot.id, f.requests[0].token);
    if (stage === 'practice' || stage === 4) f.scenario.collect(lot, true);
    if (stage === 4) f.tick(29);
    f.tutorial.dismiss();
    for (const name of ['stop', 'clear-marker', 'clear-practice', 'clear-threat', 'clear-pickups', 'restore-power']) assert.ok(f.calls.some(c => c[0] === name), `${name} missing at ${stage}`);
    assert.equal(f.tutorial.active, false);
    assert.equal(f.tutorial.missionDelta(1), 0);
    assert.equal(f.scenario.announcementEnded(lot.id, f.requests[0].token), false);
    const before = f.calls.length; f.scenario.dispose(); assert.equal(f.calls.length, before, 'cleanup is idempotent');
  }
});

function hookFixture() {
  const effects = [], state = [], listeners = new Map();
  const rootValues = { 'data-tutorial-active': 'true', 'data-tutorial-stage': '2', 'data-tutorial-bronze': lot.id };
  const root = { getAttribute: key => rootValues[key], matches: () => false };
  const win = { addEventListener: (key, fn) => listeners.set(key, fn), removeEventListener() {} };
  const doc = { querySelector: () => root };
  const audioListeners = new Map();
  let plays = 0, fetches = 0, finished = 0;
  const broadcasts = [];
  const audio = { src: '', paused: true, currentTime: 0, duration: 60, pause() { this.paused = true; }, load() { this.currentTime = 0; }, removeAttribute() {}, addEventListener(name, fn, options) {
    audioListeners.set(name, () => { if (!options.signal.aborted) fn(); });
  }, async play() { plays++; this.paused = false; } };
  const react = { useRef: value => ({ current: value }), useState: value => [value, next => state.push(next)], useCallback: fn => fn, useEffect: fn => effects.push(fn) };
  const source = ts.transpileModule(fs.readFileSync('app/auctioneer/useAuctioneer.ts', 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 } }).outputText;
  const mod = { exports: {} };
  vm.runInNewContext(source, { module: mod, exports: mod.exports, AbortController, WeakMap, Map, window: win, document: doc,
    URL: { createObjectURL: () => 'blob:existing-clip', revokeObjectURL() {} },
    fetch: async () => { fetches++; return { ok: true, status: 200, blob: async () => ({}) }; },
    require: name => name === 'react' ? react : name.includes('preferences') ? { readPreferences: () => ({ captions: true }), volume: () => 1 } : { createRestitutionPaGraph() {}, getRestitutionPaBridge: () => ({ listeners: new Set() }) },
  });
  const hook = mod.exports.useAuctioneer(() => finished++, { enableOutdoorPa: true, onBroadcast: id => broadcasts.push(id) });
  hook.player.current = audio; effects.forEach(fn => fn());
  return { hook, audio, broadcasts, rootValues, audioListeners, listeners, state, get plays() { return plays; }, get fetches() { return fetches; }, get finished() { return finished; } };
}

test('the existing auctioneer hook locks one full recording against normal reads/stops and reports completion only on ended', async () => {
  const f = hookFixture();
  await f.hook.read(lot.id, { tutorial: true });
  assert.equal(f.plays, 1); assert.equal(f.fetches, 1); assert.equal(f.finished, 0);
  assert.deepEqual(f.broadcasts, [], 'starting playback must not publish unspoken content');
  f.hook.stop(); await f.hook.read('other');
  assert.equal(f.plays, 1); assert.equal(f.fetches, 1);
  f.listeners.get('venus-tutorial-change')({ detail: { active: true, stage: 2 } });
  f.audioListeners.get('ended')();
  assert.equal(f.finished, 1, 'locked audio survived unrelated tutorial updates and normal stop calls');
  assert.deepEqual(f.broadcasts, [lot.id], 'only the completed recording enters history');
});

test('skip aborts the existing auctioneer request and a late ended event cannot advance', async () => {
  const f = hookFixture();
  await f.hook.read(lot.id, { tutorial: true });
  f.listeners.get('venus-tutorial-announcement-stop')();
  f.audioListeners.get('ended')();
  assert.equal(f.finished, 0);
  assert.deepEqual(f.broadcasts, [], 'interrupted recordings never enter history');
});

function runtimeFunction(name) {
  const runtime = fs.readFileSync('public/episode-one.js', 'utf8');
  const start = runtime.indexOf(`function ${name}(`);
  return runtime.slice(start, runtime.indexOf('\n        }', start) + '\n        }'.length);
}

test('the runtime activates only one existing CUPID and restores its state and position', () => {
  class Vector3 { constructor(x=0,y=0,z=0) { Object.assign(this,{x,y,z}); } copy(p) { Object.assign(this,p); return this; } clone() { return new Vector3(this.x,this.y,this.z); } }
  const action = () => ({ play() {}, stop() {} });
  const guard = { model: { position: new Vector3(1,2,3), rotation: { y: .4 }, visible: true },
    groundY: 2, targetPosition: new Vector3(10,2,20), state: 'resting', hasLanded: true,
    entryDelay: 0, groupPatternTarget: false, walkSpeed: 9,
    navAgent: null, sitIdleAction: action(), walkAction: action() };
  const other = { ...guard, model: { position: new Vector3(30,2,40) } };
  const context = vm.createContext({ THREE: { Vector3 }, tutorialGuard: null, savedTutorialGuard: null,
    guards: [guard, other], idiaPlayer: { visibleModel: { position: new Vector3(100,2,100) }, walkSpeed: 20 },
    street: { canWalk: () => true }, registerGuardWithNavigation() {}, requestGuardNavigationTarget() {},
    navigationCrowd: null, tutorial: { startThreat() {} },
  });
  vm.runInContext(runtimeFunction('beginTutorialThreat') + '\n' + runtimeFunction('endTutorialThreat'), context);
  context.beginTutorialThreat(); context.beginTutorialThreat();
  assert.equal(context.guards.length, 2);
  assert.equal(guard.tutorialHostile, true);
  assert.equal(other.tutorialHostile, undefined);
  assert.equal(guard.groupPatternTarget, true);
  context.endTutorialThreat();
  assert.equal(guard.tutorialHostile, false);
  assert.equal(guard.state, 'resting');
  assert.deepEqual(guard.model.position, new Vector3(1,2,3));
  assert.equal(context.tutorialGuard, null);
});

test('practice invokes the existing transaction feedback without collection vehicle or balance mutations', () => {
  const runtime = fs.readFileSync('public/episode-one.js', 'utf8');
  const start = runtime.indexOf("        fundDialog.addEventListener('bronze-sold'");
  const code = runtime.slice(start, runtime.indexOf('\n        });', start) + '\n        });'.length);
  let listener, chimes = 0;
  const context = vm.createContext({
    fundDialog: { addEventListener: (type, fn) => listener = fn },
    pickupAmount: { textContent: '', toggleAttribute() {} }, settings: { reduced: false },
    clearTimeout() {}, pickupAmountTimer: null, window: { setTimeout() { return 1; } },
    playPickupChime() { chimes++; return []; }, practiceChimeNodes: [], devBalanceStats: { objectsLiquidated: 0 },
  });
  vm.runInContext(code, context);
  listener({ detail: { practice: true, amount: '$500', amountUSD: 500 } });
  assert.equal(chimes, 1);
  assert.equal(context.pickupAmount.textContent, '$500');
  assert.equal(context.devBalanceStats.objectsLiquidated, 0);
});

test('the controller skip button takes priority over opening the newly revealed minimap', () => {
  let skipped = 0;
  const pad = { connected: true, buttons: Array.from({length:16}, (_, i) => ({pressed:i===8})), axes: [] };
  const context = vm.createContext({ navigator: { getGamepads: () => [pad] },
    tutorial: { active: true, suspended: true, setInputMode() {} }, gameplayInputMode: 'keyboard',
    prevTacticalMapPadPressed: false, prevPausePadPressed: false, prevMarkPadPressed: false, previousMissionConfirm: null,
    sceneRoot: { querySelector: () => ({ click() { skipped++; } }) }, homeWorld: null,
  });
  vm.runInContext(runtimeFunction('pollTacticalMapGamepadTrigger'), context);
  context.pollTacticalMapGamepadTrigger();
  assert.equal(skipped, 1);
  context.pollTacticalMapGamepadTrigger();
  assert.equal(skipped, 1, 'a held button cannot repeatedly skip');
});

test('at home, the controller leaves for the street once for each press', () => {
  const pad = { connected: true, buttons: Array.from({ length: 16 }, (_, i) => ({ pressed: i === 2 })), axes: [] };
  const label = { textContent: 'H' }, danceLabel = { textContent: 'E' };
  const picked = [];
  let left = 0, danced = 0;
  const context = vm.createContext({ navigator: { getGamepads: () => [pad] },
    tutorial: { suspended: false, setInputMode() {} }, gameplayInputMode: 'keyboard',
    prevTacticalMapPadPressed: false, prevPausePadPressed: false, prevMarkPadPressed: false, prevDancePadPressed: false, prevStylePadPressed: 0,
    canOpenTacticalMap: () => false, tacticalMap: { isOpen: false }, pickDanceStyle: style => { picked.push(style); },
    homeWorld: { inside: true, style: 0, styles: { length: 6 } }, homeExit: { firstElementChild: label }, leaveHome: () => { left++; },
    homeDance: { firstElementChild: danceLabel }, danceAtHome: () => { danced++; },
  });
  vm.runInContext(runtimeFunction('pollTacticalMapGamepadTrigger'), context);
  context.pollTacticalMapGamepadTrigger();
  context.pollTacticalMapGamepadTrigger();
  assert.deepEqual([left, danced], [1, 0]);
  assert.deepEqual([label.textContent, danceLabel.textContent], ['X', 'A']);
  pad.buttons.forEach((button, i) => { button.pressed = i === 0; });
  context.pollTacticalMapGamepadTrigger();
  context.pollTacticalMapGamepadTrigger();
  assert.deepEqual([left, danced], [1, 1], 'and A joins the dance');
  for (const held of [5, 5, null, 4]) {
    pad.buttons.forEach((button, i) => { button.pressed = i === held; });
    context.pollTacticalMapGamepadTrigger();
  }
  assert.deepEqual(picked, [1, 5], 'and the shoulders go through the styles');
});

function completeEvasion(f) {
  f.scenario.announcementEnded(lot.id, f.requests[0].token);
  f.scenario.collect(lot, true); f.tick(29);
  f.tutorial.observe({ distance: 9, running: true, delta: .1 });
  for (let i = 0; i < 20; i++) f.tutorial.observeThreat(40, .1);
}

test('the full four-stage tutorial completes after CUPID evasion without a scripted outage', () => {
  const f = fixture(); completeEvasion(f);
  assert.equal(f.tutorial.snapshot.stage, 4);
  assert.equal(f.tutorial.snapshot.status, 'completed');
  assert.equal(f.tutorial.snapshot.startPhase, 'title');
  assert.equal(f.tutorial.snapshot.missionReady, false, 'the title shows before the mission starts');
  assert.equal(f.tutorial.suspended, true);
  assert.ok(!f.powerEvents.includes(true), 'tutorial must never cut power');
  assert.ok(!f.powerEvents.includes('off'));
  for (const name of ['stop', 'clear-marker', 'clear-practice', 'clear-threat', 'clear-pickups', 'restore-power']) {
    assert.equal(f.calls.filter(call => call[0] === name).length >= 1, true, `${name} missing after completion`);
  }
  f.tick(40);
  assert.equal(f.tutorial.snapshot.missionReady, true);
  assert.equal(f.tutorial.missionDelta(1), 1);
  assert.equal(f.tutorial.snapshot.handoff, false);
  const calls = f.calls.length;
  f.scenario.dispose();
  assert.equal(f.calls.length, calls, 'completion cleanup is idempotent');
});

test('completion survives refresh and replay never overwrites the saved outcome', () => {
  const local = new Map();
  const storage = { getItem: key => local.get(key) ?? null, setItem: (key, value) => local.set(key,value) };
  const tutorial = createGameplayTutorial({ getStorage: () => storage });
  tutorial.enter({ funded: true }); tutorial.complete();
  const before = Array.from(local.entries());
  const returning = createGameplayTutorial({ getStorage: () => storage });
  assert.equal(returning.enter({ funded: true }), false);
  returning.update(1); returning.update(1); returning.update(1); returning.update(1);
  assert.equal(returning.replay(), true);
  assert.equal(returning.snapshot.replaying, true);
  assert.equal(returning.snapshot.stage, 1);
  returning.observe({ distance: 8, delta: .1 }); returning.update(.1); returning.update(.1);
  returning.dismiss();
  assert.deepEqual(Array.from(local.entries()), before);
  assert.equal(createGameplayTutorial({getStorage:()=>storage}).enter({funded:true}),false);
});

test('replay pauses and restores the real pickup instance without changing inventory, funds, actor or camera', () => {
  let hidden = false, cleared = 0;
  const real = { setVisible: value => hidden = !value, clear: () => cleared++ };
  const player = { position: { x: 4, y: 2, z: 7 }, rotation: { y: .8 }, clearInput() {} };
  const camera = { position: { x: 2, y: 9, z: 12 } };
  const chances = { remainingCount: () => 3, funds: 175, inventory: ['sold'] };
  let context;
  context = vm.createContext({ tutorial: { active: false, replay() { this.active = true; } },
    auctionPanel: {}, episodeStartedAt: 25, gameOver: false, exploring: false, roundAdvancePending: false,
    auctionChances: chances, introCinematic: null, bblCinematic: null, activeCupidCardGuardId: null, idiaIdCamera: null,
    sceneEntry: { getAttribute: () => 'false' }, fundDialog: { open: false }, replayPickups: null,
    updateFundPickups: real, tutorialScenario: {}, ensureTutorialScenario() {},
    document: { getElementById: () => ({ close() {} }) }, settingsController: { resume() {} },
    manuallyPaused: false, syncScenePause() {}, interactionPrompts: { hide() {} }, idiaPlayer: player, camera,
    clock: { getDelta: () => .1 },
  });
  vm.runInContext(runtimeFunction('replayGameplayTutorial'), context);
  assert.equal(context.replayGameplayTutorial(), true);
  assert.equal(hidden, true); assert.equal(cleared, 0);
  assert.equal(context.replayPickups, real); assert.equal(context.updateFundPickups, null);
  const source = fs.readFileSync('public/episode-one.js','utf8');
  const start = source.indexOf('                if (!snapshot.active && replayPickups) {');
  const code = source.slice(start, source.indexOf('\n                }', start) + '\n                }'.length);
  context.snapshot = { active: false };
  vm.runInContext(code, context);
  assert.equal(context.updateFundPickups, real); assert.equal(hidden, false); assert.equal(cleared, 0);
  assert.deepEqual(chances.inventory, ['sold']); assert.equal(chances.funds, 175);
  assert.deepEqual(player.position, {x:4,y:2,z:7}); assert.deepEqual(camera.position, {x:2,y:9,z:12});
});

test('a normal announcement immediately resumes at its saved time after replay and is not stopped by the chapter title', async () => {
  const f = hookFixture(); f.rootValues['data-tutorial-active'] = 'false';
  await f.hook.read(lot.id); f.audio.currentTime = 7.25;
  f.rootValues['data-tutorial-active'] = 'true';
  f.listeners.get('venus-tutorial-change')({detail:{active:true,stage:1,replaying:true}});
  f.rootValues['data-tutorial-active'] = 'false';
  f.rootValues['data-mission-suspended'] = 'false';
  f.listeners.get('venus-tutorial-change')({detail:{active:false,suspended:false,stage:4,replaying:true}});
  await new Promise(resolve=>setImmediate(resolve));
  f.audioListeners.get('loadedmetadata')();
  assert.equal(f.audio.currentTime,7.25);
  assert.equal(f.audio.paused,false);
  const plays=f.plays;
  f.listeners.get('venus-tutorial-change')({detail:{active:false,stage:4,replaying:true}});
  assert.equal(f.plays,plays);assert.equal(f.audio.paused,false);
});

test('dismissal at each Stage 1–4 survives a browser refresh', () => {
  for (const stage of [1,2,3,4]) {
    const values=new Map();
    const storage={getItem:k=>values.get(k)??null,setItem:(k,v)=>values.set(k,v)};
    const f=fixture({storage,movementOnly:stage===1});
    if(stage>=3)f.scenario.announcementEnded(lot.id,f.requests[0].token);
    if(stage>=4){f.scenario.collect(lot,true);f.tick(29);}
    assert.equal(f.tutorial.snapshot.stage,stage);
    f.tutorial.dismiss(); f.tick(100);
    const refreshed=createGameplayTutorial({getStorage:()=>storage});
    assert.equal(refreshed.enter({funded:true}),false,`Stage ${stage} dismissal was lost`);
    assert.equal(refreshed.snapshot.status,'dismissed');
  }
});
