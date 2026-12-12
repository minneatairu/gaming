const test = require('node:test');
const assert = require('node:assert/strict');
const ts = require('typescript');
const code = require('node:fs').readFileSync('app/cog/matching.ts','utf8');
const engine = {};
require('node:vm').runInNewContext(ts.transpileModule(code, {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 }
}).outputText, { exports: engine });

test('photo features distinguish silhouettes', () => {
  const {size, describe, similarity} = engine;
  function bar(vertical) {
    const data = new Uint8ClampedArray(size*size*4).fill(255);
    for (let i = 0; i < size*size; i++) {
      if (Math.abs((vertical ? i%size : Math.floor(i/size))-24)<6) data.fill(0,4*i,4*i+3);
    }
    return describe(data);
  }
  assert.ok(similarity(bar(true),bar(true)) > .99);
  assert.ok(similarity(bar(true),bar(false)) < engine.threshold);
});

test('weak matches leave slots empty and only the strongest find fills a shared slot', () => {
  const best = engine.suggestions([[.7,.65,.1],[.9,.2,.1],[.1,.3,.2],[.3,.5,.8]]);
  assert.equal(best.size, 2);
  assert.equal(best.get(0), 1);
  assert.equal(best.get(2), 3);
  assert.equal(engine.suggestions([]).size, 0);
});
