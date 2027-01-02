import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { createGameplayTutorial, renderTutorialState, TUTORIAL_HUD, TUTORIAL_STORAGE_KEY } from '../public/episode-one/gameplay-tutorial.js';

function storage() {
  const values = new Map();
  return { getItem: key => values.get(key) ?? null, setItem: (key, value) => values.set(key, value) };
}
function rootFixture() {
  const overlay = { hidden: true };
  const hud = TUTORIAL_HUD.map(group => ({
    dataset: { tutorialHud: group }, revealed: false,
    toggleAttribute(name, value) { assert.equal(name, 'data-tutorial-revealed'); this.revealed = value; },
  }));
  return { dataset: {}, overlay, hud,
    querySelector: selector => selector === '#gameplay-tutorial' ? overlay : null,
    querySelectorAll: () => hud,
  };
}

test('only the funded onboarding handoff enters the first-time tutorial', () => {
  for (const entry of [{}, { funded: true, retry: true }, { funded: true, exploring: true }]) {
    const tutorial = createGameplayTutorial({ getStorage: storage });
    assert.equal(tutorial.enter(entry), false);
    assert.equal(tutorial.active, false);
  }
  const tutorial = createGameplayTutorial({ getStorage: storage });
  assert.equal(tutorial.enter({ funded: true }), true);
  assert.equal(tutorial.snapshot.status, 'active');
  assert.equal(tutorial.enter({ funded: true }), false, 'repeated startup cannot reset the tutorial');
});

test('skip and completion restore HUD and persist across scene instances', () => {
  for (const outcome of ['dismissed', 'completed']) {
    const local = storage(), root = rootFixture();
    const tutorial = createGameplayTutorial({ getStorage: () => local, onChange: state => renderTutorialState(root, state) });
    tutorial.enter({ funded: true });
    assert.equal(root.dataset.gameplayState, 'tutorial');
    assert.equal(root.overlay.hidden, false);
    assert.ok(root.hud.every(item => !item.revealed));
    tutorial.revealHud('minimap');
    assert.equal(root.hud.find(item => item.dataset.tutorialHud === 'minimap').revealed, true);
    assert.ok(root.hud.filter(item => item.dataset.tutorialHud !== 'minimap').every(item => !item.revealed));
    assert.equal(tutorial.active, true, 'revealing a HUD group never enables mission mechanics');
    tutorial.revealHud('minimap', false);
    assert.ok(root.hud.every(item => !item.revealed));
    assert.equal(tutorial.revealHud('unknown'), false);
    (outcome === 'dismissed' ? tutorial.dismiss : tutorial.complete)();
    assert.equal(local.getItem(TUTORIAL_STORAGE_KEY), outcome);
    assert.equal(root.dataset.tutorialActive, 'false');
    assert.equal(root.overlay.hidden, true);
    assert.equal(root.dataset.gameplayState, 'mission-start');
    tutorial.update(3.2);
    assert.equal(root.dataset.gameplayState, 'playing');
    const returning = createGameplayTutorial({ getStorage: () => local });
    assert.equal(returning.enter({ funded: true }), false);
    assert.equal(returning.snapshot.status, outcome);
  }
});

test('mission and scheduled auction time stay frozen while world time advances; skip presents the chapter title before starting the mission', () => {
  const tutorial = createGameplayTutorial({ getStorage: storage });
  tutorial.enter({ funded: true });
  let mission = 0, world = 0, announcements = 0;
  for (let i = 0; i < 120; i++) {
    world += 0.1;
    mission += tutorial.missionDelta(0.1);
    if (mission >= 5) announcements++;
  }
  assert.ok(world > 11.9);
  assert.equal(mission, 0);
  assert.equal(announcements, 0);
  tutorial.dismiss();
  assert.equal(tutorial.missionDelta(0.25), 0);
  tutorial.update(3.2);
  tutorial.update(.25);
  mission += tutorial.missionDelta(0.25);
  assert.equal(mission, 0.25);
});

test('blocked or corrupt local storage cannot trap a player in the tutorial', () => {
  for (const local of [null, { getItem() { return '{bad data'; }, setItem() { throw Error('quota'); } }]) {
    const tutorial = createGameplayTutorial({ getStorage() { if (!local) throw Error('disabled'); return local; } });
    assert.equal(tutorial.enter({ funded: true }), true);
    assert.equal(tutorial.dismiss(), true);
    assert.equal(tutorial.active, false);
    assert.equal(tutorial.missionDelta(1), 0);
    tutorial.update(3.2);
    tutorial.update(.01);
    assert.equal(tutorial.missionDelta(1), 1);
    assert.equal(tutorial.dismiss(), false);
  }
});

const runtime = fs.readFileSync('public/episode-one.js', 'utf8');
function runtimeFunction(name) {
  const start = runtime.indexOf(`function ${name}(`);
  const end = runtime.indexOf('\n        }', start) + '\n        }'.length;
  assert.ok(start >= 0 && end > start);
  return runtime.slice(start, end);
}

test('tutorial blocks both player and CUPID collection before penalties or funding can mutate', () => {
  const tutorial = createGameplayTutorial({ getStorage: storage });
  tutorial.enter({ funded: true });
  const context = vm.createContext({ tutorial, gameOver: false });
  vm.runInContext(runtimeFunction('attemptAuctionPickup') + '\n' + runtimeFunction('handleCupidCollectBronze'), context);
  // No auction, fund or penalty objects are supplied: touching one would fail.
  assert.equal(context.attemptAuctionPickup({ id: 'bronze' }), false);
  assert.equal(context.handleCupidCollectBronze({ ballId: 'bronze' }), false);
});

test('actual skip control restores regular play in place without navigation', () => {
  const root = rootFixture();
  const tutorial = createGameplayTutorial({ getStorage: storage, onChange: state => renderTutorialState(root, state) });
  let click, clockResets = 0, guidanceSyncs = 0;
  const context = vm.createContext({
    tutorial, sceneRoot: { querySelector: () => ({ addEventListener(type, fn) { assert.equal(type, 'click'); click = fn; } }) },
    clock: { getDelta() { clockResets++; } }, syncMissionGuidance() { guidanceSyncs++; },
  });
  const start = runtime.indexOf("        sceneRoot.querySelector('#skip-gameplay-tutorial')");
  vm.runInContext(runtime.slice(start, runtime.indexOf('\n        });', start) + '\n        });'.length), context);
  tutorial.enter({ funded: true });
  click({ detail: 0 });
  assert.equal(tutorial.active, false);
  assert.equal(root.overlay.hidden, true);
  assert.equal(clockResets, 1);
  assert.equal(guidanceSyncs, 1);
});

test('the actual scene loop keeps traffic and ambient animation running while tutorial mission systems stay suspended', () => {
  const tutorial = createGameplayTutorial({ getStorage: storage });
  tutorial.enter({ funded: true });
  const observed = { traffic: 0, ambient: 0, power: 0, timer: 0, pickups: 0, aggression: [], resting: [] };
  const noop = () => {};
  const guard = { model: { visible: true, position: { x: 0, z: 0 } }, state: 'resting', hasLanded: false,
    update(dt, guards, resting) { observed.resting.push(resting); } };
  const context = vm.createContext({
    tutorial, chapterTimer: { advance: () => false }, gameOver: false, restitutionPaActive: false, denialCinematic: null, storyEnded: false, homeWorld: null, playClockTick: noop, bronzesRanOut: () => false, updateExtractionMotorcycleTarget: noop, updateCupidEarringGlints: noop, updateExtractionRecognition: noop, syncExtractionMotorcyclePose: noop, movingHandover: null, departingExtractions: [], nearbyBronzeId: null, rb2Proximity: { update: noop }, announcedBronzeTarget: noop, latestAnnouncedBronzeId: null, highValueExtraction: { isCarrying: () => true, snapshot: () => ({}) }, pollWaitingGamepad: noop, requestAnimationFrame: noop, streetAudio: null,
    sceneEntry: { isConnected: true, getAttribute: () => 'false', dataset: {} },
    societyDevPreview: null, bblCinematic: null, introCinematic: null, introReplay: { open: false },
    fundDialog: { dataset: { phase: 'bbl' }, open: false },
    clock: { getDelta: () => 0.1 }, document: { hidden: false },
    isPaused: false, isInfoModalOpen: () => false, settings: { reduced: false, visuals: true },
    collectionPassengers: [{ model: { visible: true }, advance: dt => observed.ambient += dt }],
    advancePower: () => observed.power++, sceneTime: 0,
    powerHistory: { start: noop, advance: noop }, sceneRoot: { dataset: {} },
    sceneTimers: [{ at: 0.2, callback: () => observed.timer++ }],
    updateTutorialWorld: noop, updateSceneStatusNotice: noop, updateEpisodeTimecode: noop, controls: { enabled: true, update: noop },
    cupidEntranceComplete: true, cupidEntranceSettling: false,
    idiaPlayer: { hasWalked: true, active: true, visibleModel: { position: { x: 0, y: 0, z: 0 } }, update: noop },
    street: { advanceTraffic(dt) { observed.traffic += dt; }, canWalk: () => true },
    guards: [guard], numGuards: 1, updateHQPerformance: noop, recordTravel: { tick: noop },
    episodeStartedAt: 0, lastViewerInputAt: 0, exploring: false,
    encirclement: { update: options => observed.aggression.push(options.active), isTrapped: () => false, isActive: () => false, isHarassing: () => false, isSoloBlocking: () => false },
    createFundPickups: noop, auctionPanel: { dataset: { announcing: '' } }, auctionChances: {},
    updateFundPickups: () => observed.pickups++,
    cupidRingAudio: { update: noop, updateSolo: noop }, navigationCrowd: null, societyEnsemble: { hasActiveMembers: false },
    updateOrangeGroupFormation: noop, syncRestitutionPaAudio: noop, separateCupids: noop,
    contacts: { moveCupid: noop, recover: noop }, updateCupidRoster: noop, updatePopulation: noop,
    hudShown: false, updateCameraFocus: () => false, cameraFocusTransition: null,
    updateNotices: noop, pickupPointer: null, beginCupidEntrance: noop,
    identifiedHintShown: true, goalActive: false, updateIdiaProgress: noop,
    updateSceneMapPositions: noop, renderEpisodeFrame: noop, updateReadableSign: noop,
    updateInteractionPrompts: noop, syncMissionGuidance: noop, pollTacticalMapGamepadTrigger: noop,
  });
  vm.runInContext(runtimeFunction('animate'), context);
  for (let i = 0; i < 10; i++) context.animate();
  assert.ok(observed.traffic > 0.99);
  assert.ok(observed.ambient > 0.99);
  assert.equal(context.sceneTime, 0);
  assert.equal(observed.power, 0);
  assert.equal(observed.timer, 0);
  assert.equal(observed.pickups, 0);
  assert.ok(observed.aggression.every(active => !active));
  assert.ok(observed.resting.every(Boolean));
  tutorial.dismiss();
  tutorial.update(3.2);
  context.animate(); context.animate();
  assert.equal(context.sceneTime, 0.2);
  assert.equal(observed.power, 2);
  assert.equal(observed.timer, 1);
  assert.equal(observed.pickups, 2);
  assert.equal(observed.aggression.at(-1), true);
  assert.equal(observed.resting.at(-1), false);
});

test('nested HUD components can reveal the NEPA indicator independently of the radio wordmark', () => {
  const root = rootFixture();
  root.hud.push({ dataset: { tutorialHud: 'radio nepa' }, toggleAttribute(name, value) { this.revealed = value; } });
  const tutorial = createGameplayTutorial({ getStorage: storage, onChange: state => renderTutorialState(root, state) });
  tutorial.enter({ funded: true });
  tutorial.revealHud('nepa');
  assert.equal(root.hud.find(n => n.dataset.tutorialHud === 'nepa').revealed, true);
  assert.equal(root.hud.find(n => n.dataset.tutorialHud === 'radio nepa').revealed, true);
  assert.equal(root.hud.find(n => n.dataset.tutorialHud === 'radio').revealed, false);
});
