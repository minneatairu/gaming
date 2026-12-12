const test = require('node:test');
const assert = require('node:assert/strict');
const ts = require('typescript');
const items = require('../app/auctioneer/items.json');

test('auctioneer uses the configured voice and only reads known catalogue items', async () => {
  const source = require('node:fs').readFileSync('app/api/auctioneer/route.ts', 'utf8');
  const env = {};
  const api = {};
  const calls = [];
  require('node:vm').runInNewContext(ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true }
  }).outputText, {
    exports: api, process: { env }, URL, Response, AbortSignal,
    require: () => items,
    fetch: async (url, options) => {
      calls.push({ url, options });
      return new Response('clip', { headers: { 'Content-Type': 'audio/mpeg' } });
    }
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
  assert.equal(JSON.parse(calls[0].options.body).text, items[0].object_name);
  await read(items.find(i => i.currency === 'USD').price_id);
  assert.equal(JSON.parse(calls[1].options.body).text, items.find(i => i.currency === 'USD').object_name);
});
