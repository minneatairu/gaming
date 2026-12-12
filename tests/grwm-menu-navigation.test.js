const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const source = fs.readFileSync('public/episode-one.js', 'utf8');

test('GRWM starts only through its map destination', () => {
  const start = source.indexOf('        function navigateEpisodeScene');
  const end = source.indexOf('        const sceneMap =', start);
  const navigation = source.slice(start, end);
  assert.equal(source.match(/museumGrwm\.begin\(/g)?.length, 1);
  assert.match(navigation, /museumGrwm\.begin\(/);

  const events = [];
  const context = vm.createContext({
    sceneNarrationReady: false,
    guards: [],
    sceneTime: 0,
    nextDialogueAt: 0,
    stopCurrentEpisodeScene: () => events.push('stop'),
    museumGrwm: { begin: () => events.push('grwm') },
    openIdiaMuseum: () => events.push('idia'),
    showSceneNarration: () => events.push('wander'),
  });
  vm.runInContext(navigation, context);
  context.navigateEpisodeScene('wander');
  context.navigateEpisodeScene('idia');
  context.navigateEpisodeScene('grwm');
  assert.deepEqual(events, ['stop', 'wander', 'stop', 'idia', 'stop', 'grwm']);
  assert.match(source, /const destination = button\.dataset\.episodeScene;[\s\S]*?navigateEpisodeScene\(destination\)/);
});
