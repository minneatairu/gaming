const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const test = require('node:test');
const ts = require('typescript');

function loadTs(path, imports, globals = {}) {
  const source = ts.transpileModule(fs.readFileSync(path, 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
  }).outputText;
  const module = { exports: {} };
  vm.runInNewContext(source, {
    module, exports: module.exports,
    require: (name) => { if (name === '@/lib/server/bronze-dialogue-pool') return { findPersistentBronze: async () => undefined }; assert.ok(name in imports, `Unexpected dependency: ${name}`); return imports[name]; },
    console, Intl, Date, Request, Response, URL, process: { env: { ARCHIVE_CRON_SECRET: 'test-secret' } },
    ...globals,
  }, { filename: path });
  return module.exports;
}
const archive = loadTs('lib/server/ebay-archive.ts', {});
const next = { NextResponse: { json: (body, options) => Response.json(body, options) } };
const fixedTime = '2026-10-06T22:45:00Z';
class FixedDate extends Date { constructor(...args) { super(...(args.length ? args : [fixedTime])); } }
function listing(id, currency, usd) {
  return { id, title: 'Benin Bronze Royal Plaque', priceValue: '1200', priceCurrency: currency,
    priceUsdEquivalent: usd, imageUrl: 'https://example.com/item.png', itemWebUrl: 'https://example.com/item',
    condition: 'Used', buyingOptions: ['FIXED_PRICE'], marketplace: 'UK', aspects: [],
    authentication: { qualifiedPrograms: [], authenticityVerification: null, addOnServices: [] } };
}
function cartRow(item, savedAt = '2026-10-06T20:00:00Z') {
  return { item_id: item.id, title: item.title, category: 'benin', listing: item,
    price_usd_equivalent: item.priceUsdEquivalent, price_value: item.priceValue,
    price_currency: item.priceCurrency, saved_at: savedAt };
}

test('wishlist saves retain listing details and the validated USD valuation', async () => {
  const item = listing('UK:one', 'GBP', 2100);
  let saved;
  const route = loadTs('app/api/venus-cart/route.ts', {
    'next/server': next, '@/lib/server/ebay-archive': archive,
    '@/lib/server/supabase': { isSupabaseConfigured: true, supabaseRequest: async (path, options) => {
      if (path.startsWith('/ebay_archive_batches?')) return { data: [{ category: 'benin', items: [item] }], error: null };
      if (options?.method === 'POST') { saved = JSON.parse(options.body); return { error: null }; }
      return { data: [], error: null };
    } },
  }, { Date: FixedDate });
  const response = await route.POST(new Request('https://example.com/api/venus-cart', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ itemId: item.id, addedBy: 'CUPID-I', cupidRating: 85 }),
  }));
  assert.equal(response.status, 200);
  assert.deepEqual(saved.listing, item);
  assert.equal(saved.price_usd_equivalent, 2100);
});

test('wishlist saves report a missing snapshot migration rather than dropping the snapshot', async () => {
  const item = listing('UK:one', 'GBP', 2100);
  const route = loadTs('app/api/venus-cart/route.ts', {
    'next/server': next, '@/lib/server/ebay-archive': archive,
    '@/lib/server/supabase': { isSupabaseConfigured: true, supabaseRequest: async (path, options) => {
      if (path.startsWith('/ebay_archive_batches?')) return { data: [{ category: 'benin', items: [item] }], error: null };
      if (options?.method === 'POST') return { error: "Could not find the 'listing' column in the schema cache" };
      return { data: [], error: null };
    } },
  }, { Date: FixedDate });
  const response = await route.POST(new Request('https://example.com/api/venus-cart', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ itemId: item.id, addedBy: 'CUPID-I', cupidRating: 85 }),
  }));
  assert.equal(response.status, 503);
  assert.match((await response.json()).error, /supabase\/venus_cart.sql/);
});

test('the shared weekly wishlist includes items for seven days while daily filtering stays on Eastern time', async () => {
  const rows = [
    cartRow(listing('UK:today', 'GBP', 2100)),
    cartRow(listing('UK:yesterday', 'GBP', 2100), '2026-10-05T23:00:00Z'),
    cartRow(listing('UK:old', 'GBP', 2100), '2026-09-29T22:45:00Z'),
  ];
  const route = loadTs('app/api/venus-cart/route.ts', {
    'next/server': next, '@/lib/server/ebay-archive': archive,
    '@/lib/server/supabase': { isSupabaseConfigured: true, supabaseRequest: async (path) => {
      const cutoff = new URL(path, 'https://example.com').searchParams.get('saved_at');
      if (cutoff?.startsWith('gt.')) {
        assert.ok(['gt.2026-09-29T22:45:00.000Z', 'gt.2026-10-05T22:45:00.000Z', 'gt.2026-10-04T22:45:00.000Z'].includes(cutoff));
        return { data: rows.filter(row => Date.parse(row.saved_at) > Date.parse(cutoff.slice(3))), error: null };
      }
      assert.match(cutoff, /^gte\./);
      return { data: rows.filter(row => Date.parse(row.saved_at) >= Date.parse(cutoff.slice(4))), error: null };
    } },
  }, { Date: FixedDate });
  const weekly = await route.GET(new Request('https://example.com/api/venus-cart?window=week'));
  assert.equal(weekly.headers.get('cache-control'), 'no-store');
  const week = await weekly.json();
  assert.deepEqual(week.items.map(item => item.id), ['UK:today', 'UK:yesterday']);
  assert.equal(week.resetAt, '2026-10-12T23:00:00.000Z');

  const last24 = await route.GET(new Request('https://example.com/api/venus-cart?hours=24'));
  assert.deepEqual((await last24.json()).items.map(item => item.id), ['UK:today', 'UK:yesterday']);
  const last48 = await route.GET(new Request('https://example.com/api/venus-cart?hours=48'));
  assert.equal((await last48.json()).resetAt, '2026-10-07T23:00:00.000Z');
  const invalid = await route.GET(new Request('https://example.com/api/venus-cart?hours=25'));
  assert.equal(invalid.status, 400);

  const daily = await route.GET(new Request('https://example.com/api/venus-cart?day=eastern'));
  assert.deepEqual((await daily.json()).items.map(item => item.id), ['UK:today']);
});
