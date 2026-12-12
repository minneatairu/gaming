const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const test = require('node:test');
const ts = require('typescript');
const compiled = ts.transpileModule(fs.readFileSync('components/venus-scene/useSceneMarketQuotes.ts', 'utf8'), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
}).outputText;

function mount() {
  let cleanup, requestCount = 0, interval, failed = false;
  const events = [], handlers = new Map();
  const window = {
    setInterval(callback) { interval = callback; return 1; },
    clearInterval() { interval = null; },
    dispatchEvent(event) { events.push(event); },
  };
  const document = { hidden: false,
    addEventListener(name, callback) { handlers.set(name, callback); },
    removeEventListener(name) { handlers.delete(name); },
  };
  const react = {
    useState: () => [{}, () => {}], useRef: value => ({ current: value }),
    useEffect: effect => { cleanup = effect(); },
  };
  const context = { exports: {}, require: () => react, window, document,
    CustomEvent: class { constructor(type, options) { this.type = type; this.detail = options.detail; } },
    console: { warn() {} },
    fetch: async url => {
      assert.equal(url, '/api/market-quotes'); requestCount++;
      return { ok: !failed, status: failed ? 502 : 200,
        json: async () => ({ quotes: [{ symbol: 'LVMUY', changePercent: 2.5 }] }) };
    },
  };
  vm.runInNewContext(compiled, context);
  context.exports.useSceneMarketQuotes();
  return { window, document, events, handlers,
    get requests() { return requestCount; },
    get interval() { return interval; },
    fail() { failed = true; }, cleanup: () => cleanup() };
}
const settle = () => new Promise(resolve => setImmediate(resolve));

test('invisible quote feed publishes stock data used by dollar particles', async () => {
  const feed = mount(); await settle();
  assert.equal(feed.requests, 1);
  assert.equal(feed.window.__VENUS_MARKET_QUOTES__.LVMUY.changePercent, 2.5);
  assert.equal(feed.events[0].type, 'venus-market-quotes-updated');
  assert.equal(feed.events[0].detail.LVMUY.changePercent, 2.5);
  assert.ok(feed.interval);
  feed.cleanup(); assert.equal(feed.interval, null);
});

test('polling pauses in hidden tabs and preserves quotes when a refresh fails', async () => {
  const feed = mount(); await settle();
  feed.document.hidden = true; feed.handlers.get('visibilitychange')();
  assert.equal(feed.interval, null);
  assert.equal(feed.requests, 1);
  feed.fail(); feed.document.hidden = false; feed.handlers.get('visibilitychange')();
  await settle();
  assert.equal(feed.requests, 2);
  assert.equal(feed.window.__VENUS_MARKET_QUOTES__.LVMUY.changePercent, 2.5);
  assert.equal(feed.events.length, 1);
  feed.cleanup(); assert.equal(feed.handlers.size, 0);
});
