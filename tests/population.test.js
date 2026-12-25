const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

test('population tracks the local cast and renews one visitor heartbeat every ten seconds', async () => {
  const online = {}, npcs = {};
  const panel = {
    dataset: {}, isConnected: true,
    querySelector: selector => selector === '[data-online]' ? online : npcs,
  };
  let now = 0;
  const requests = [];
  const source = fs.readFileSync('public/episode-one/population.js', 'utf8');
  const create = vm.runInNewContext(source.replace('export function', 'function') + '\ncreatePopulation', {
    Date: { now: () => now },
    AbortSignal,
    localStorage: { getItem: key => key === 'bbl-intro-visitor' ? 'visitor' : null },
    fetch: async (path, options) => {
      requests.push([path, JSON.parse(options.body)]);
      return { ok: requests.length === 1, json: async () => ({ online: 7 }) };
    },
  });
  const update = create(panel);
  const guards = [{ model: { visible: false, parent: {} } }];
  update(guards);
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(online.textContent, '7 online');
  assert.equal(panel.dataset.connected, 'true');
  assert.equal(npcs.textContent, '0 CUPIDs');
  guards[0].model.visible = true;
  guards.push({ model: { visible: true, parent: {} } });
  update(guards);
  assert.equal(npcs.textContent, '2 CUPIDs');
  guards.push({ model: { visible: true, parent: {} } }, { model: { visible: true, parent: {} } });
  update(guards);
  assert.equal(npcs.textContent, '4 CUPIDs');
  guards.splice(1);
  now = 9999;
  update(guards);
  assert.equal(npcs.textContent, '1 CUPID');
  assert.deepEqual(requests, [['/api/presence', { visitor: 'visitor' }]]);
  guards[0].model.parent = null;
  now = 10000;
  update(guards);
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(npcs.textContent, '0 CUPIDs');
  assert.equal(requests.length, 2);
  assert.equal(online.textContent, '—');
  assert.equal(panel.dataset.connected, 'false');
  panel.isConnected = false;
  now = 20000;
  update(guards);
  assert.equal(requests.length, 2);
});
