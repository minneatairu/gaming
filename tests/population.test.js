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
  assert.equal(online.textContent, '007');
  assert.equal(npcs.textContent, '000');
  guards[0].model.visible = true;
  guards.push({ model: { visible: true, parent: {} } });
  update(guards);
  assert.equal(npcs.textContent, '002');
  guards.pop();
  now = 9999;
  update(guards);
  assert.equal(npcs.textContent, '001');
  assert.deepEqual(requests, [['/api/presence', { visitor: 'visitor' }]]);
  guards[0].model.parent = null;
  now = 10000;
  update(guards);
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(npcs.textContent, '000');
  assert.equal(requests.length, 2);
  assert.equal(online.textContent, '—');
  assert.equal(panel.dataset.connected, 'false');
  panel.isConnected = false;
  now = 20000;
  update(guards);
  assert.equal(requests.length, 2);
});
