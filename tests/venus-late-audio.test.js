const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const test = require('node:test');
const source = fs.readFileSync('public/episode-one.js', 'utf8');
const code = source.slice(source.indexOf('        const venusLateBuffers'), source.indexOf('        function playPriceStarburstSound'));

test('late narration randomly plays either clip through the scene audio controls', async () => {
  for (const [random, expected] of [[0.1, '/lateone.mp3'], [0.9, '/latetwo.mp3']]) {
    const requests = [], connections = [];
    let starts = 0;
    const gain = {};
    const sandbox = {
      Math: Object.assign(Object.create(Math), { random: () => random }),
      sceneGeneration: 0, trackSceneAudioNode: node => node, isMuted: false, isPaused: false, isInfoModalOpen: () => false,
      masterGainNode: gain, console,
      fetch: async url => { requests.push(url); return { ok: true, arrayBuffer: async () => 'bytes' }; },
      getAudioContext: () => ({ state: 'running', decodeAudioData: async () => 'buffer',
        createBufferSource: () => ({ connect: node => connections.push(node), start: () => starts++ }) }),
    };
    vm.createContext(sandbox);
    vm.runInContext(code, sandbox);
    await sandbox.playVenusLateSound();
    await sandbox.playVenusLateSound();
    assert.deepEqual(requests, [expected]);
    assert.equal(starts, 2);
    assert.ok(connections.every(node => node === gain));
    sandbox.isMuted = true;
    await sandbox.playVenusLateSound();
    assert.equal(starts, 2);
    sandbox.isMuted = false;
    sandbox.isPaused = true;
    await sandbox.playVenusLateSound();
    assert.equal(starts, 2);
  }
});
