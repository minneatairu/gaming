const assert = require('node:assert/strict');
const test = require('node:test');
test('the pause notice resumes manual playback and respects a character card pause', () => {
  const vm = require('node:vm');
  const episode = require('node:fs').readFileSync('public/episode-one.js', 'utf8');
  const start = episode.indexOf('        function resumeFromPauseNotice');
  const end = episode.indexOf('        sceneStatusNotice?.addEventListener', start);
  let resumes = 0;
  const context = vm.createContext({
    sceneStatusNotice: { hasAttribute: name => name === 'data-resume' },
    manuallyPaused: true, activeCupidCardGuardId: null, idiaIdCamera: true,
    isInfoModalOpen: () => false, syncScenePause: () => resumes++, updateSceneStatusNotice() {},
  });
  vm.runInContext(episode.slice(start, end), context);
  const event = { preventDefault() {}, stopPropagation() {} };
  context.resumeFromPauseNotice(event);
  assert.equal(resumes, 0);
  context.idiaIdCamera = false;
  context.resumeFromPauseNotice(event);
  assert.equal(context.manuallyPaused, false);
  assert.equal(resumes, 1);
});
