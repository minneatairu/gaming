import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';

function loadCache(fetch) {
  const source = readFileSync(new URL('../app/auctioneer/useAuctioneer.ts', import.meta.url), 'utf8');
  const code = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText;
  const exports = {};
  vm.runInNewContext(code, {
    exports, fetch, Blob,
    require: name => {
      if (name === 'react') return {};
      if (name.includes('preferences')) return {};
      if (name.includes('restitution-pa-audio') || name.includes('radio-tone')) return {};
      throw new Error(name);
    },
  });
  return { ...exports, source };
}

test('FM clip cache deduplicates generation and keeps recordings for replay', async () => {
  let requests = 0;
  const cache = loadCache(async () => {
    requests++;
    return { ok: true, blob: async () => new Blob(['speech']) };
  });
  assert.equal(cache.hasCachedFmClip('bronze-1'), false);
  const results = await Promise.all([cache.cacheFmClip('bronze-1'), cache.cacheFmClip('bronze-1')]);
  assert.deepEqual(results, [true, true]);
  assert.equal(requests, 1);
  assert.equal(cache.hasCachedFmClip('bronze-1'), true);
  assert.equal(await cache.cacheFmClip('bronze-1'), true);
  assert.equal(requests, 1);
  assert.match(cache.source, /if \(request\.replay && !clip\) return fail\('This announcement is not cached for replay\.'\)/);
});
