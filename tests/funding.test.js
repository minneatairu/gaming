const test = require('node:test');
const assert = require('node:assert/strict');
const ts = require('typescript');
const source = require('node:fs').readFileSync('app/one/funding.ts', 'utf8');
const api = {};
new Function('exports', ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
}).outputText)(api);
const { creditFund, emptyFund, goal } = api;
const sale = (id, amount) => ({ id, name: 'Bronze ' + id, image: '/bronze.png', amount });

const { finances, tiers } = api;
test('four incremental prices credit the consultation and deposit toward surgery', () => {
  assert.deepEqual(tiers.map(t => t.cost), [250, 1250, 11000, 4645]);
  assert.deepEqual(tiers.map(t => t.target), [250, 1500, 12500, 17145]);
  assert.equal(tiers.reduce((sum, t) => sum + t.cost, 0), goal);
  assert.equal(goal, 17145);
  let fund = emptyFund;
  for (const tier of tiers) {
    fund = creditFund(fund, sale(tier.name, tier.cost));
    assert.equal(finances(fund).saved, tier.target);
  }
  assert.equal(finances(fund).balance, 0);
});

test('partial receipts allocate cents across tiers without charging a tier twice', () => {
  const first = creditFund(emptyFund, sale('a', 100.25));
  const second = creditFund(first, sale('b', 1500));
  assert.deepEqual(second.receipts.map(rows => rows.map(row => row.amount)),
    [[100.25, 149.75], [1250], [100.25], []]);
  assert.equal(creditFund(second, sale('b', 1500)), second);
  const final = creditFund(second, sale('c', goal));
  assert.equal(finances(final).balance, 1600.25);
  assert.equal(final.receipts.flat().reduce((sum, row) => sum + row.amount, 0), goal);
});

for (const extra of [0, 25.81, 8_000_000]) {
  test('reaching the target completes the fund and closes the ledger, with surplus ' + extra, () => {
    const funded = creditFund(emptyFund, sale('head', goal + extra));
    const result = finances(funded);
    assert.equal(result.phase, 'complete');
    assert.equal(result.percent, 100);
    assert.equal(result.target, goal);
    assert.equal(result.balance, extra);
    assert.equal(result.proceeds, goal + extra);
    assert.deepEqual(funded.receipts.map(rows => rows[0].amount), tiers.map(t => t.cost));
    assert.equal(creditFund(funded, sale('late', 5)), funded);
  });
}

test('every catalogue lot credits its price until the target is met', () => {
  const catalogue = require('../app/auctioneer/items.json');
  const mod = {};
  new Function('exports', ts.transpileModule(require('node:fs').readFileSync('app/auctioneer/proceeds.ts', 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS },
  }).outputText)(mod);
  assert.throws(() => mod.proceedsUSD({ amount: 55, currency: 'USD' }), /Missing normalized/);
  let fund = emptyFund;
  for (const item of catalogue.filter(mod.hasPrice)) {
    const lot = mod.pickup(item);
    assert.equal(lot.amount, item.gameplayPriceUSD);
    assert.equal(lot.price, api.usd(lot.amount));
    const before = finances(fund);
    fund = creditFund(fund, sale(lot.id, lot.amount));
    assert.equal(finances(fund).proceeds, before.proceeds + (before.phase === 'personal' ? lot.amount : 0));
  }
  assert.equal(finances(fund).phase, 'complete');
});

test('BBL Fund HUD renders as an in-game currency counter without banknote image, with animated balance, OF target, and no progress bar or percentage', () => {
  const fs = require('node:fs');
  const component = fs.readFileSync('app/one/VenusFund.tsx', 'utf8');
  const css = fs.readFileSync('app/one/episode-one.css', 'utf8');

  // Top-right banknote image has been removed from the HUD counter.
  assert.doesNotMatch(component, /francs-hud\.webp|fund-currency-art|fund-currency-note/);

  // Large bold balance and dynamic OF target underneath; no progress bar or percentage in summary.
  assert.match(component, /className="fund-balance"[^>]*>\{usd\(practiceSale \? Math\.min\(practiceSale\.amount, target\) : displayedBalance\)\}/);
  assert.match(component, /className="fund-target"[^>]*>OF \{usd\(target\)\}/);
  assert.doesNotMatch(component, /fund-meter|fund-pct|<progress/);

  // Balance count-up animation via requestAnimationFrame and preserved milestone dropdown / notifications.
  assert.match(component, /requestAnimationFrame/);
  assert.match(component, /className="fund-stages fund-beneficiaries"/);
  assert.match(component, /new CustomEvent\("bronze-sold"/);
  assert.match(css, /\.fund-balance\s*\{[^}]*color:\s*#fffff0;/s);
  assert.match(css, /\.venus-fund\[data-complete\]\s+\.fund-balance\s*\{[^}]*color:\s*#fffff0;/s);
  assert.match(css, /\.fund-target\s*\{/);
});

