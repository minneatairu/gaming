const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const test = require('node:test');
const ts = require('typescript');
function load(fetch) {
  const module = { exports: {} };
  const code = ts.transpileModule(fs.readFileSync('lib/server/ebay-archive.ts', 'utf8') + '\nexport { searchMarketplace };', {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
  }).outputText;
  vm.runInNewContext(code, { module, exports: module.exports, fetch, URL, Buffer, console,
    process: { env: { EBAY_CLIENT_ID: 'test', EBAY_CLIENT_SECRET: 'test' } } });
  return module.exports;
}

test('bronze searches fetch deeper pages and stop when eBay has no next page', async () => {
  const calls = [];
  const api = load(async input => {
    const url = new URL(String(input)); calls.push(url);
    const offset = Number(url.searchParams.get('offset'));
    return { ok: true, json: async () => ({ itemSummaries: [{ itemId: `item-${offset}` }], ...(offset === 0 ? { next: 'next-page' } : {}) }) };
  });
  const bronze = await api.searchMarketplace('Benin bronze', 'AUCTION', { label: 'UK', marketplaceId: 'EBAY_GB' }, 'test', true);
  assert.equal(bronze.length, 2);
  assert.deepEqual(calls.map(url => url.searchParams.get('offset')), ['0', '200']);
  assert.ok(calls.every(url => url.searchParams.get('limit') === '200'));
  calls.length = 0;
  await api.searchMarketplace('Gucci', 'AUCTION', { label: 'UK', marketplaceId: 'EBAY_GB' }, 'test');
  assert.equal(calls.length, 1);
  assert.equal(calls[0].searchParams.get('limit'), '50');
});

test('collector saves bronzes beyond twenty while bounding extra calls and retaining designer caps', async () => {
  let searchCalls = 0, detailCalls = 0;
  const frenchQueries = [];
  const api = load(async (input, options) => {
    const url = new URL(String(input));
    if (url.pathname.includes('/identity/')) return { ok: true, json: async () => ({ access_token: 'test', expires_in: 7200 }) };
    if (url.pathname.includes('/item_summary/search')) {
      searchCalls++;
      const query = url.searchParams.get('q');
      if (options.headers['X-EBAY-C-MARKETPLACE-ID'] === 'EBAY_FR') {
        frenchQueries.push(query);
        assert.equal(url.searchParams.get('limit'), '50');
        return { ok: true, json: async () => ({
          itemSummaries: [
            { itemId: 'Benin bronze statue-0', title: 'Bronze du Bénin' },
            { itemId: 'french-only', title: 'Reine Idia', itemLocation: { country: 'BE' } },
          ],
        }) };
      }
      const bronze = query === 'Benin bronze' || query === 'Queen Idia';
      const offset = Number(url.searchParams.get('offset'));
      const count = bronze ? 200 : 50;
      const title = bronze ? 'Benin bronze statue' : query;
      return { ok: true, json: async () => ({
        itemSummaries: Array.from({ length: count }, (_, i) => ({ itemId: `${title}-${offset + i}`, title, price: { value: '2000', currency: 'USD' } })),
        ...(bronze && offset < 400 ? { next: 'next-page' } : {}),
      }) };
    }
    if (url.pathname.includes('/buy/browse/v1/item/')) {
      detailCalls++;
      return { ok: true, json: async () => ({ localizedAspects: [] }) };
    }
    if (url.hostname === 'api.frankfurter.dev') return { ok: true, json: async () => [{ quote: 'GBP', rate: 0.8, date: '2026-10-09' }] };
    throw new Error(`Unexpected URL: ${url}`);
  });
  const discoveries = [];
  const samples = await api.fetchArchiveSamples([], items => discoveries.push(...items), new Date(0));
  assert.equal(searchCalls, 100);
  assert.deepEqual(frenchQueries.sort(), ['Bronze du Bénin', 'Bronze du Bénin', 'Reine Idia', 'Reine Idia']);
  const global = samples.benin.filter(item => item.marketplace === 'WORLDWIDE');
  assert.equal(global.filter(item => item.id === 'WORLDWIDE:Benin bronze statue-0').length, 1);
  const french = global.find(item => item.id === 'WORLDWIDE:french-only');
  assert.equal(french.sourceMarketplaceId, 'EBAY_FR');
  assert.equal(french.itemLocation.country, 'BE');
  assert.equal(discoveries.filter(item => item.marketplace === 'WORLDWIDE' && item.item_id === 'french-only').length, 1);
  assert.equal(detailCalls, 100);
  assert.ok(samples.benin.filter(item => !/herm[eè]s/i.test(item.title)).length > 80);
  assert.ok(samples.gucci.length <= 80);
  assert.equal(discoveries.filter(item => item.category === 'gucci').length, 200);
  assert.ok(discoveries.every(item => item.item_id && item.marketplace));
  assert.ok(samples.benin.every(item => item.id));
});

test('older bronze discoveries remain available without extending the designer window', async () => {
  const now = Date.now();
  const makeItem = (id, title) => ({ id, title, priceValue: '2000', buyingOptions: ['FIXED_PRICE'] });
  const rows = [
    { category: 'benin', observed_at: new Date(now - 3600000).toISOString(), items: [] },
    { category: 'benin', observed_at: new Date(now - 12 * 3600000).toISOString(), items: [makeItem('bronze', 'Benin bronze plaque'), makeItem('silk', 'Hermes Royal Treasure of Benin')] },
    { category: 'gucci', observed_at: new Date(now - 12 * 3600000).toISOString(), items: [makeItem('gucci', 'Gucci handbag')] },
  ];
  const module = { exports: {} };
  const archive = load(() => { throw new Error('No eBay calls needed'); });
  const code = ts.transpileModule(fs.readFileSync('app/api/ebay/archive/route.ts', 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
  }).outputText;
  vm.runInNewContext(code, { module, exports: module.exports, Date, console,
    require: name => name === 'next/server' ? { NextResponse: { json: body => body } } : name.endsWith('ebay-archive') ? archive : name.endsWith('bronze-dialogue-pool') ? { readBronzePool: async () => [], isPersistentBronze: item => !/herm[eè]s/i.test(item.title) } : {
      isSupabaseConfigured: true,
      supabaseRequest: async path => ({ data: path.includes('category=eq.') ? [] : rows, error: null }),
    } });
  const response = await module.exports.GET();
  const bronze = response.categories.find(category => category.code === 'benin');
  assert.equal(bronze.items.length, 1);
  assert.equal(bronze.items[0].id, 'bronze');
  assert.equal(response.categories.find(category => category.code === 'gucci').items.length, 0);
});
