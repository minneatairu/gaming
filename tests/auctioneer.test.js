const test = require('node:test');
const assert = require('node:assert/strict');
const ts = require('typescript');
const items = require('../app/auctioneer/items.json');
const { normalize } = require('../scripts/normalize-auction.cjs');
const prices = {};
new Function('exports', ts.transpileModule(require('node:fs').readFileSync('app/auctioneer/proceeds.ts', 'utf8'), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 }
}).outputText)(prices);

test('auctioneer uses the configured voice and only reads known catalogue items', async () => {
  const source = require('node:fs').readFileSync('app/api/auctioneer/route.ts', 'utf8');
  const env = {};
  const api = {};
  const calls = [];
  const speech = {};
  require('node:vm').runInNewContext(ts.transpileModule(require('node:fs').readFileSync('lib/elevenlabsSpeech.ts', 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 }
  }).outputText, {
    exports: speech, AbortSignal,
    fetch: async (url, options) => {
      calls.push({ url, options });
      return new Response('clip', { headers: { 'Content-Type': 'audio/mpeg' } });
    }
  });
  require('node:vm').runInNewContext(ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true }
  }).outputText, {
    exports: api, process: { env }, URL, Response, AbortSignal,
    require: name => name.endsWith('/proceeds') ? prices : name.endsWith('/elevenlabsSpeech') ? speech : items,
  });
  const read = id => api.POST(new Request('https://example.org/api/auctioneer?id=' + id, {method:'POST'}));
  assert.equal((await read(items[0].price_id)).status, 503);
  env.ELEVENLABS_API_KEY = 'test-key';
  env.ELEVENLABS_VOICE_ID = 'test-voice';
  assert.equal((await read('unknown')).status, 404);
  assert.equal(calls.length, 0);
  const clips = await Promise.all([read(items[0].price_id), read(items[0].price_id)]);
  assert.equal(calls.length, 1);
  assert.equal(await clips[0].text(), 'clip');
  assert.equal(calls[0].url, 'https://api.elevenlabs.io/v1/text-to-speech/test-voice');
  assert.equal(calls[0].options.headers['xi-api-key'], 'test-key');
  const body = JSON.parse(calls[0].options.body);
  assert.equal(body.text, items[0].object_name + '.\n\nthree thousand seven hundred sixty-one dollars.');
  assert.equal(body.language_code, 'en');
  assert.equal(body.voice_settings.speed, 0.85);
  for (const currency of ['USD', 'GBP']) {
    const item = items.find(i => i.currency === currency);
    await read(item.price_id);
    const spoken = JSON.parse(calls.at(-1).options.body).text;
    assert.equal(spoken, prices.spokenAuctionLine(item));
    assert.ok(spoken.endsWith(' dollars.'));
  }
  const archived = items.find(i => i.currency === 'DEM_HISTORICAL_MARK');
  assert.equal((await read(archived.price_id)).status, 422);
  assert.equal(calls.length, 3);
});

test('spoken prices preserve millions, thousands and exact whole-dollar amounts', () => {
  for (const [amount, words] of [
    [2_000_000, 'two million dollars'],
    [2_000, 'two thousand dollars'],
    [2_001_025, 'two million one thousand twenty-five dollars'],
    [1, 'one dollar'],
  ]) {
    assert.equal(prices.spokenAuctionLine({ ...items[0], gameplayPriceUSD: amount }),
      items[0].object_name + '.\n\n' + words + '.');
  }
});

test('migration is stable, derives only from source fields and preserves archive metadata', () => {
  const rates = { USD: 1, GBP: 1.28785307, EUR: 1.07445 };
  for (const item of items) {
    assert.deepEqual(normalize(item), item);
    assert.deepEqual(normalize({ ...item, gameplayPriceUSD: 99999999 }), item);
    if (item.currency === 'DEM_HISTORICAL_MARK') {
      assert.equal(item.gameplayPriceUSD, null);
      assert.equal(prices.hasPrice(item), false);
      assert.throws(() => prices.pickup(item), /Missing normalized/);
      continue;
    }
    const value = Math.round(item.amount * rates[item.currency]);
    assert.equal(item.gameplayPriceUSD, value);
    assert.equal(prices.auctionPrice(item), '$' + value.toLocaleString('en-US'));
  }
  assert.equal(items.filter(prices.hasPrice).length, 68);
  assert.equal(items.find(item => item.currency === 'EUR' && item.amount === 20640).gameplayPriceUSD, 22177);
  assert.throws(() => normalize({ ...items[0], amount: null }), /invalid amount/);
  assert.throws(() => normalize({ ...items[0], currency: 'XYZ' }), /Unknown currency/);
});

test('the HUD caption omits the price while the catalogue and pickup payload retain it', () => {
  const React = require('react');
  const { renderToStaticMarkup } = require('react-dom/server');
  const css = { default: { subtitle: 'subtitle' } };
  let active;
  const moduleCache = new Map();
  function renderModule(file) {
    if (moduleCache.has(file)) return moduleCache.get(file);
    const api = {};
    moduleCache.set(file, api);
    const imports = {
      '@/components/GameButton': () => renderModule('components/GameButton.tsx'),
      './items.json': () => ({ default: items }),
      './proceeds': () => prices,
      './catalogue.module.css': () => css,
      '../one/restitutionFmBronzeSelection': () => ({ createCatalogueRestitutionFmSelection: () => ({ eligible: [], ineligible: [] }) }),
      './useAuctioneer': () => ({ useAuctioneer: () => ({ playing: true, captions: true, active }) }),
      './RestitutionFmPlayer': () => ({ default: () => null }),
      './radioHistory': () => renderModule('app/one/radioHistory.ts'),
      './restitutionFmScript': () => ({ bronzeAnnouncementScript: () => '' }),
      '../../public/episode-one/preferences': () => renderModule('public/episode-one/preferences.js'),
      './radioWaveform': () => renderModule('app/one/radioWaveform.ts'),
      './RestitutionRadioHud': () => renderModule('app/one/RestitutionRadioHud.tsx'),
    };
    new Function('exports', 'require', ts.transpileModule(require('node:fs').readFileSync(file, 'utf8'), {
      compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX },
    }).outputText)(api, name => {
      const key = name.replace('../auctioneer/', './');
      return imports[key] ? imports[key]() : require(name);
    });
    return api;
  }
  const hud = renderModule('app/one/AuctionItem.tsx');
  const catalogue = renderModule('app/auctioneer/Catalogue.tsx');
  for (const currency of ['EUR', 'GBP', 'USD']) {
    const item = items.find(row => row.currency === currency);
    active = item.price_id;
    const html = renderToStaticMarkup(React.createElement(hud.AuctionContext.Provider,
      { value: [item] }, React.createElement(hud.default)));
    assert.ok(html.includes('aria-live="polite">' + item.object_name + '.</p>'));
    assert.match(html, /<aside class="auction-item" hidden=""/);
    assert.doesNotMatch(html, /Restitution FM item|Next item/);
    const payload = html.match(/data-pickups="([^"]+)"/)[1].replaceAll('&quot;', '"').replaceAll('&amp;', '&').replaceAll('&#x27;', "'");
    assert.deepEqual(JSON.parse(payload), [prices.pickup(item)]);
  }
  active = items[0].price_id;
  const archive = renderToStaticMarkup(React.createElement(catalogue.default));
  assert.ok(archive.includes(prices.auctionLine(items[0])));
  assert.ok(archive.includes('Original auction price · €3,500 (EUR)'));
  assert.equal(archive.match(/USD price unavailable/g).length, 7);
});
