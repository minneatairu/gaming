import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const runtime = fs.readFileSync('public/episode-one.js', 'utf8');
const experience = fs.readFileSync('app/one/EpisodeExperience.tsx', 'utf8');

function fixture({ film = true, gameOver = false } = {}) {
  const calls = [];
  const storyEnding = Object.assign(new EventTarget(), { open: false, showModal() { this.open = true; calls.push('menu'); },
    querySelector: () => ({ focus: () => calls.push('focus') }) });
  const quiet = { clear() {}, hide() {}, reset() {} };
  const ctx = vm.createContext({
    storyEnded: false, gameOver, storyEnding, notices: quiet, behaviorCoach: quiet, missionGuidance: quiet, interactionPrompts: quiet,
    idiaPlayer: { clearInput: () => calls.push('input cleared') }, controls: { enabled: true }, sceneRoot: { dataset: {} },
    window: { dispatchEvent: event => calls.push(event.type) }, Event,
    replayGame: () => calls.push('replay'), returnToTitle: () => calls.push('title'),
    requestAnimationFrame() {}, clock: { getDelta: () => .016 }, document: { hidden: false }, settings: { reduced: false },
    fundDialog: { open: false, dataset: { phase: 'complete' } }, street: { advanceTraffic() {} },
    renderEpisodeFrame: () => calls.push('render'), starts: 0, bblCinematic: null,
    introCinematic: null, introReplay: { open: false }, sceneEntry: { isConnected: true, dataset: {}, getAttribute: () => 'false' }, societyDevPreview: null, restitutionPaActive: false, streetAudio: null, denialCinematic: null,
  });
  vm.runInContext(`function startBblCinematic() { starts++; bblCinematic = { active: ${film}, speed: 1, update() {} }; if (!${film}) endStory(); }`, ctx);
  const start = runtime.indexOf('function endStory()');
  vm.runInContext(runtime.slice(start, runtime.indexOf('function updateExtractionRecognition', start)), ctx);
  const loop = runtime.indexOf('function animate() {');
  vm.runInContext(runtime.slice(loop, runtime.indexOf('\n        }', loop) + 10), ctx);
  return { ctx, calls, storyEnding };
}

test('the clinic reveal ends the game once, with a closing menu', () => {
  const { ctx, calls, storyEnding } = fixture();
  ctx.endStory();
  ctx.endStory();
  assert.deepEqual(calls, ['input cleared', 'venus-game-over', 'menu', 'focus']);
  assert.equal(ctx.controls.enabled, false);
  storyEnding.dispatchEvent(new Event('ending-play-again'));
  storyEnding.dispatchEvent(new Event('ending-back-to-title'));
  assert.deepEqual(calls.slice(4), ['replay', 'title']);
  const escape = new Event('cancel', { cancelable: true });
  storyEnding.dispatchEvent(escape);
  assert.equal(escape.defaultPrevented, true, 'Escape cannot dismiss the ending into a finished game');
});

test('a game already lost has no ending', () => {
  const { ctx, calls } = fixture({ gameOver: true });
  ctx.endStory();
  assert.deepEqual(calls, []);
});

test('without a clinic the game still ends, and the film is not started again', () => {
  const { ctx, calls, storyEnding } = fixture({ film: false });
  ctx.animate(); ctx.animate(); ctx.animate();
  assert.equal(ctx.starts, 1);
  assert.equal(storyEnding.open, true);
  assert.ok(calls.filter(call => call === 'render').length >= 2, 'the street stays on screen behind the menu');
});

test('there is no second chapter', () => {
  assert.match(experience, /<StoryEnding \/>/);
  for (const file of ['app/one/EpisodeExperience.tsx', 'app/one/VenusFund.tsx', 'app/one/funding.ts', 'app/one/episode-one.css',
    'components/venus-scene/HowToPlayModal.tsx', 'public/episode-one.js', 'public/episode-one/behavior-coach.js']) {
    assert.doesNotMatch(fs.readFileSync(file, 'utf8'), /chapter[ -]?(ii\b|2|two)|industrialization|factoryGoal|"INVEST"/i, file);
  }
});
