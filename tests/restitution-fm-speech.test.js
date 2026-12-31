const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const ts = require('typescript');
const catalogue = require('../app/auctioneer/items.json');

function transpile(file) {
  return ts.transpileModule(fs.readFileSync(file, 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true },
  }).outputText;
}

function loadRoute(files, calls, cacheUnavailable = false) {
  const script = { exports: {} };
  vm.runInNewContext(transpile('app/one/restitutionFmScript.ts'), {
    module: script, exports: script.exports, require: () => ({}), Intl, Math, Number, Error,
  });
  const api = { exports: {} };
  const speech = { exports: {} };
  vm.runInNewContext(transpile('lib/elevenlabsSpeech.ts'), {
    module: speech, exports: speech.exports, AbortSignal,
    fetch: async (_url, options) => {
      calls.push(options);
      return new Response('speech', { headers: { 'content-type': 'audio/mpeg' } });
    },
  });
  const store = {
    async readFile(name) {
      if (cacheUnavailable) throw Object.assign(new Error('read only'), { code: 'EROFS' });
      if (!files.has(name)) throw Object.assign(new Error('missing'), { code: 'ENOENT' });
      return files.get(name);
    },
    async mkdir() { if (cacheUnavailable) throw Object.assign(new Error('read only'), { code: 'EROFS' }); },
    async writeFile(name, bytes) { files.set(name, bytes); },
    async rename(from, to) { files.set(to, files.get(from)); files.delete(from); },
  };
  vm.runInNewContext(transpile('app/api/restitution-fm-speech/route.ts'), {
    module: api, exports: api.exports, Buffer, Request, Response, AbortSignal, Uint8Array,
    process: { env: { ELEVENLABS_API_KEY: 'private-key', ELEVENLABS_VOICE_ID: 'voice-one', RESTITUTION_FM_CACHE_DIR: '/cache' }, pid: 42 },
    require(id) {
      if (id === 'node:crypto') return require('node:crypto');
      if (id === 'node:fs/promises') return store;
      if (id === 'node:os') return require('node:os');
      if (id === 'node:path') return require('node:path');
      if (id === '../../auctioneer/items.json') return catalogue;
      if (id === '../../one/restitutionFmScript') return script.exports;
      if (id === '../../../lib/elevenlabsSpeech') return speech.exports;
      throw new Error(id);
    },
  });
  return api.exports;
}

test('FM speech generates only requested bronze, deduplicates in-flight work and persists cache', async () => {
  const files = new Map(), calls = [];
  const first = loadRoute(files, calls);
  const id = catalogue.find(item => item.gameplayPriceUSD > 0).price_id;
  const request = () => new Request('http://localhost/api/restitution-fm-speech', {
    method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ id }),
  });
  const responses = await Promise.all([first.POST(request()), first.POST(request())]);
  assert.equal(responses[0].status, 200);
  assert.equal(responses[1].status, 200);
  assert.equal(calls.length, 1);
  const generated = JSON.parse(calls[0].body);
  assert.equal(generated.model_id, 'eleven_multilingual_v2');
  assert.ok(generated.text.includes(catalogue.find(item => item.price_id === id).object_name));
  assert.ok(generated.text.includes('$'));
  assert.equal(calls[0].headers['xi-api-key'], 'private-key');
  assert.equal(files.size, 1);
  const restarted = loadRoute(files, calls);
  assert.equal((await restarted.POST(request())).status, 200);
  assert.equal(calls.length, 1);
  const unknown = await restarted.POST(new Request('http://localhost/api/restitution-fm-speech', {
    method: 'POST', body: JSON.stringify({ id: 'not-a-bronze' }),
  }));
  assert.equal(unknown.status, 404);
});

test('FM speech remains playable when disk caching is unavailable', async () => {
  const calls = [];
  const route = loadRoute(new Map(), calls, true);
  const id = catalogue.find(item => item.gameplayPriceUSD > 0).price_id;
  const request = () => new Request('http://localhost/api/restitution-fm-speech', {
    method: 'POST', body: JSON.stringify({ id }),
  });
  const first = await route.POST(request());
  assert.equal(first.status, 200);
  assert.equal(await first.text(), 'speech');
  assert.equal((await route.POST(request())).status, 200);
  assert.equal(calls.length, 1);
});
