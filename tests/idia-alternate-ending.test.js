const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const source = fs.readFileSync('public/episode-one/idia-sequence.js', 'utf8');
const start = source.indexOf('        if (character.idle && Math.random() < 0.4)');
const end = source.indexOf('        walkAgain(1.2);', source.indexOf('          return;', start));
for (const [random, hasIdle, ending] of [[0.2, true, true], [0.8, true, false], [0.2, false, false]]) {
  test(`workout ending random=${random}, idle=${hasIdle}`, () => {
    let continued = false;
    const idle = { reset() { return this; }, setLoop() { return this; }, fadeIn() { return this; }, play() { return this; } };
    const ctx = vm.createContext({ Math: { random: () => random }, THREE: { LoopRepeat: 1 },
      character: { root: { position: { clone() { return { addScaledVector() { return { close: true }; } }; } } }, target: { copy() {} }, idle: hasIdle ? idle : null, press: { fadeOut() {} } }, phase: 'pressing', route: [1], lastFootfallPhase: 1,
      forward: {}, walkAgain() {}, recoveryElapsed: 0, recoveryDestination: '',
      continueExit() { continued = true; } });
    vm.runInContext('function finish(){' + source.slice(start, end) + 'continueExit();} finish();', ctx);
    assert.equal(continued, !ending);
    if (ending) { assert.equal(ctx.phase, 'recovering'); assert.equal(ctx.recoveryDestination, 'ending-approach'); assert.equal(ctx.route.length, 0); }
  });
}

test('Idia always exits when the selected rest duration elapses', () => {
  let walking = 0;
  const ctx = vm.createContext({ character: { mixer: { update() {} }, idle: { fadeOut() {} }, target: { copy() {} } },
    phase: 'ending-idle', endingIdleElapsed: 0, endingIdleDuration: 37, delta: 36.9,
    walkSpeed: 3, exitPaceElapsed: 0, exitStartSpeed: 0, route: [],
    idiaExitDestination: () => ({ x: 0, z: -60 }), point: (x,z) => ({x,z}),
    displayName: () => 'Idia(Q-1)', narrate() {}, walkAgain() { walking++; } });
  const start = source.indexOf("    if (phase === 'ending-idle') {");
  const end = source.indexOf('    const movementDelta', start);
  vm.runInContext('function tick(){' + source.slice(start, end) + '}', ctx);
  ctx.tick(); assert.equal(ctx.phase, 'ending-idle'); assert.equal(walking, 0);
  ctx.delta = 0.2; ctx.tick(); assert.equal(ctx.phase, 'exiting'); assert.equal(walking, 1);
});

test('Idia waits for the first player movement before counting down to her exit', () => {
  const ctx = vm.createContext({
    Math: { random: () => 0 },
    phase: 'roaming-after',
    keepMuseumOpen: true,
    playerHasWalked: false,
    playerExitDelay: null,
    delta: 60,
    nextStage() { ctx.phase = 'exiting'; },
  });
  const start = source.indexOf("    if (keepMuseumOpen && phase === 'roaming-after' && playerHasWalked)");
  const end = source.indexOf("    if (phase === 'ending-idle')", start);
  vm.runInContext('function tick() {' + source.slice(start, end) + '}', ctx);

  ctx.tick();
  assert.equal(ctx.phase, 'roaming-after');
  assert.equal(ctx.playerExitDelay, null);

  ctx.playerHasWalked = true;
  ctx.delta = 1;
  ctx.tick();
  ctx.tick();
  assert.equal(ctx.phase, 'roaming-after');
  ctx.tick();
  assert.equal(ctx.phase, 'exiting');
});
