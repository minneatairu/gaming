const { test } = require('node:test');
const assert = require('node:assert/strict');
const ts = require('typescript');
const { renderToStaticMarkup } = require('react-dom/server');

async function dashboard(fetch) {
  const page = {};
  const code = ts.transpileModule(require('node:fs').readFileSync('app/assets/page.tsx', 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  require('node:vm').runInNewContext(code, {
    exports: page, require, fetch, AbortSignal, URLSearchParams, process: { env: {} },
  });
  assert.equal(page.revalidate, 0);
  return renderToStaticMarkup(await page.default());
}

test('assets dashboard renders during a network outage', async () => {
  const html = await dashboard(async () => { throw new TypeError('fetch failed'); });
  assert.match(html, /Exchange rates are temporarily unavailable/);
  assert.match(html, /Weather data is currently unavailable/);
  assert.match(html, /Spotify data is unavailable/);
});

test('current rates remain visible without historical rates', async () => {
  const html = await dashboard(async url => {
    const match = url.match(/@latest\/v1\/currencies\/(\w+)\.json/);
    if (!match) throw new TypeError('fetch failed');
    return Response.json({ date: '2026-12-10', [match[1]]: { ngn: 1499 } });
  });
  assert.equal(html.match(/1499\.0000/g)?.length, 3);
  assert.equal(html.match(/—/g)?.length, 6);
  assert.doesNotMatch(html, /NaN/);
});
