const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

const runtime = fs.readFileSync('public/episode-one.js', 'utf8');
const start = runtime.indexOf('        function startSelectedIdia()');
const end = runtime.indexOf('        function updateIdiaLoadingNarration', start);

for (const choice of ['B', 'Q']) {
  test('Idia(' + choice + ') starts once after every Cupid lands', () => {
    const starts = [];
    const ctx = vm.createContext({
      selectedIdia: null, sceneEntry: { dataset: { idia: choice } },
      episodeStartedAt: null, guards: [{ hasLanded: true }], numGuards: 2,
      idiaName: () => 'Idia(' + choice + ')', idiaRosterItem: null,
      setIdiaLabel() {}, document: { getElementById() {} },
      idiaPlayer: { start: variant => starts.push(variant) },
    });
    vm.runInContext(runtime.slice(start, end), ctx);
    ctx.startSelectedIdia();
    ctx.episodeStartedAt = 0;
    ctx.startSelectedIdia();
    ctx.guards.push({ hasLanded: false });
    ctx.startSelectedIdia();
    assert.deepEqual(starts, []);
    ctx.guards[1].hasLanded = true;
    ctx.startSelectedIdia();
    ctx.startSelectedIdia();
    assert.deepEqual(starts, [choice]);
  });
}
