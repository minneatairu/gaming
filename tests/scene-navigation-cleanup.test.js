const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const test = require('node:test');
const source = fs.readFileSync('public/episode-one.js', 'utf8');
function extract(name) {
  const start = source.indexOf(`        function ${name}(`);
  return source.slice(start, source.indexOf('\n        }', start) + '\n        }'.length);
}

test('a callback already collected for this frame cannot run after navigation', () => {
  const sandbox = { sceneGeneration: 0, sceneTime: 0, sceneTimers: [] };
  vm.createContext(sandbox);
  vm.runInContext(extract('sceneTimeout'), sandbox);
  let oldEffects = 0, newEffects = 0;
  sandbox.sceneTimeout(() => oldEffects++, 0);
  const alreadyDue = sandbox.sceneTimers[0];
  sandbox.sceneGeneration++;
  alreadyDue.callback();
  sandbox.sceneTimeout(() => newEffects++, 0);
  sandbox.sceneTimers[1].callback();
  assert.equal(oldEffects, 0);
  assert.equal(newEffects, 1);
});

test('navigation stops active sounds and disconnects their lingering audio output', () => {
  let stopped = 0, disconnected = 0, oldGainDisconnected = 0;
  const oldGain = { disconnect: () => oldGainDisconnected++ };
  const newGain = { gain: {}, connect() {} };
  const sandbox = { audioCtx: { createGain: () => newGain, destination: {} }, masterGainNode: oldGain, globalVolume: 0.5, performanceNoticeTimeout: null };
  vm.createContext(sandbox);
  const start = source.indexOf('        const activeSceneAudioNodes');
  vm.runInContext(source.slice(start, source.indexOf('        const SOUNDTRACK_FADE_SECONDS', start)), sandbox);
  const sound = { stop: () => stopped++, disconnect: () => disconnected++ };
  sandbox.trackSceneAudioNode(sound);
  sandbox.stopSceneAudioNodes();
  assert.equal(stopped, 1);
  assert.equal(disconnected, 1);
  assert.equal(oldGainDisconnected, 1);
  assert.equal(sandbox.masterGainNode, newGain);
  assert.equal(newGain.gain.value, 0.5);
});

test('an audio load that completes after navigation cannot start playing', async () => {
  let resolveFetch, started = 0;
  const sandbox = {
    sceneGeneration: 0, isMuted: false, isPaused: false, isInfoModalOpen: () => false,
    Math: Object.assign(Object.create(Math), { random: () => 0.1 }), console,
    fetch: () => new Promise(resolve => { resolveFetch = resolve; }),
    getAudioContext: () => ({ state: 'running', decodeAudioData: async () => 'buffer',
      createBufferSource: () => ({ connect() {}, start: () => started++ }) }),
    trackSceneAudioNode: node => node, masterGainNode: {},
  };
  vm.createContext(sandbox);
  const start = source.indexOf('        const venusLateBuffers');
  vm.runInContext(source.slice(start, source.indexOf('        function playPriceStarburstSound', start)), sandbox);
  const pending = sandbox.playVenusLateSound();
  sandbox.sceneGeneration++;
  resolveFetch({ ok: true, arrayBuffer: async () => 'bytes' });
  await pending;
  assert.equal(started, 0);
});

test('scene navigation hides intro name tags along with old speech bubbles', () => {
  const names = new Set(['visible']);
  const bubbles = new Set(['visible', 'dialogue-line']);
  const guard = {
    model: { visible: true, traverse() {} },
    nameTag: { classList: { remove: name => names.delete(name) } },
    speechBubble: { classList: { remove: (...values) => values.forEach(value => bubbles.delete(value)) } },
    pickNewTarget() {}, bubbleToken: 1,
  };
  const nav = source.indexOf('        function navigateEpisodeScene');
  const start = source.indexOf('            guards.forEach(guard => {', nav);
  const end = source.indexOf('            nextDialogueAt', start);
  vm.runInNewContext(source.slice(start, end), { guards: [guard], escortCupid: null, registerGuardWithNavigation() {} });
  assert.equal(names.has('visible'), false);
  assert.equal(bubbles.size, 0);
  assert.equal(guard.bubbleToken, 2);
});
