const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const test = require('node:test');
const ts = require('typescript');
function load(path, imports) {
  const module = { exports: {} };
  const code = ts.transpileModule(fs.readFileSync(path, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 } }).outputText;
  vm.runInNewContext(code, { module, exports: module.exports, require: name => imports[name], console, process: { env: {} } });
  return module.exports;
}
const archive = load('lib/server/ebay-archive.ts', {});
test('persistent pool reads old unused discoveries without any age cutoff', async () => {
  const paths = [];
  const row = { item_id: 'old', observed_at: '2025-01-01T00:00:00Z', item: { id: 'old', title: 'Benin bronze plaque' } };
  const api = load('lib/server/bronze-dialogue-pool.ts', { './ebay-archive': archive, './supabase': { supabaseRequest: async path => { paths.push(path); return { data: [row], error: null }; } } });
  assert.equal((await api.readBronzePool())[0], row);
  assert.ok(paths[0].includes('unused_bronze_dialogue_pool'));
  assert.ok(!paths[0].includes('gte.'));
});

test('persistent storage excludes designers and saves by stable listing ID', async () => {
  const writes = [];
  const api = load('lib/server/bronze-dialogue-pool.ts', { './ebay-archive': archive, './supabase': { supabaseRequest: async (path, options) => { writes.push({ path, options }); return { error: null }; } } });
  await api.saveBronzePool([{ id: 'bronze', title: 'Benin bronze plaque' }, { id: 'silk', title: 'Hermes Royal Treasure of Benin' }], '2026-10-09T00:00:00Z');
  assert.equal(writes.length, 1);
  const rows = JSON.parse(writes[0].options.body);
  assert.equal(rows.length, 1);
  assert.equal(rows[0].item_id, 'bronze');
  assert.ok(writes[0].path.includes('on_conflict=item_id'));
});


test('rediscovered bronzes retain their original queue age while refreshing their data', async () => {
  let rows;
  const api = load('lib/server/bronze-dialogue-pool.ts', { './ebay-archive': archive, './supabase': { supabaseRequest: async (path, options) => { rows = JSON.parse(options.body); return { error: null }; } } });
  await api.saveBronzePool([{ id: 'old', title: 'Benin bronze plaque', priceValue: '2000' }], '2026-10-09T00:00:00Z', [{ item_id: 'old', observed_at: '2025-01-01T00:00:00Z' }]);
  assert.equal(rows[0].observed_at, '2025-01-01T00:00:00Z');
  assert.equal(rows[0].item.priceValue, '2000');
});
