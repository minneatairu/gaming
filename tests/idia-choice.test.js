const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

const runtime = fs.readFileSync('public/episode-one.js', 'utf8');
const start = runtime.indexOf('        async function startSelectedIdia()');
const end = runtime.indexOf('        function updateIdiaLoadingNarration', start);
const castStart = runtime.indexOf('        function loadCupidModels(');
const castEnd = runtime.indexOf('        let moonRevealed', castStart);

for (const choice of ['B', 'Q']) {
  test('Idia(' + choice + ') appears once before the Cupid entrance', async () => {
    const starts = [], models = [], timers = [];
    let finish;
    const ctx = vm.createContext({
      selectedIdia: null, sceneEntry: { dataset: { idia: choice } },
      episodeStartedAt: null, idiaRosterItem: null, idiaName: () => 'Idia(' + choice + ')',
      setIdiaLabel() {}, document: { getElementById() {} }, loadingElement: { style: {} },
      idiaPlayer: { active: true, start(variant) {
        starts.push(variant);
        return new Promise(resolve => { finish = resolve; });
      } },
      sceneTimeout(callback) { timers.push(callback); },
      Math: { random: () => 0.8 }, motherUrl: 'mother', orangeCupidUrl: 'orange',
      loader: {
        loadAsync(url) { models.push(url); return new Promise(() => {}); },
      },
    });
    vm.runInContext(runtime.slice(start, end) + runtime.slice(castStart, castEnd), ctx);
    await ctx.startSelectedIdia();
    assert.deepEqual(starts, []);
    ctx.episodeStartedAt = 0;
    const pending = ctx.startSelectedIdia();
    await ctx.startSelectedIdia();
    assert.deepEqual(starts, [choice]);
    assert.equal(timers.length, 0);
    assert.deepEqual(models, []);
    finish();
    await pending;
    assert.equal(timers.length, 1);
    timers[0]();
    assert.deepEqual(models, choice === 'Q' ? ['orange'] : ['mother', 'orange']);
  });
}
