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

const { finances, tiers, factoryGoal } = api;
test('four incremental prices credit the consultation and deposit toward surgery', () => {
  assert.deepEqual(tiers.map(t => t.cost), [250, 1250, 11000, 4645]);
  assert.deepEqual(tiers.map(t => t.target), [250, 1500, 12500, 17145]);
  assert.equal(tiers.reduce((sum, t) => sum + t.cost, 0), goal);
  assert.equal(goal, 17145);
  assert.equal(factoryGoal, 25000000);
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
  assert.equal(creditFund(second, 'INVEST'), second);
  const final = creditFund(second, sale('c', goal));
  assert.equal(finances(final).balance, 1600.25);
  assert.equal(final.receipts.flat().reduce((sum, row) => sum + row.amount, 0), goal);
});

for (const extra of [0, 25.81, factoryGoal, factoryGoal + 12.34]) {
  test('KEEP and INVEST with surplus ' + extra, () => {
    const funded = creditFund(emptyFund, sale('head', goal + extra));
    assert.equal(finances(funded).phase, 'decision');
    assert.equal(creditFund(funded, sale('blocked', 5)), funded);
    const keep = creditFund(funded, 'KEEP');
    assert.equal(finances(keep).phase, 'complete');
    assert.equal(finances(keep).balance, extra);
    assert.equal(finances(keep).factory, 0);
    assert.equal(creditFund(keep, 'INVEST'), keep);
    const invest = creditFund(funded, 'INVEST');
    const result = finances(invest);
    assert.equal(result.phase, extra >= factoryGoal ? 'complete' : 'factory');
    assert.equal(result.factory, extra >= factoryGoal ? factoryGoal : 0);
    assert.equal(result.balance, Math.round((extra - result.factory) * 100) / 100);
    assert.equal(creditFund(invest, 'INVEST'), invest);
    assert.equal(creditFund(invest, sale('head', 10)), invest);
  });
}

test('one large sale crosses all tiers, then only the outstanding factory amount is spent', () => {
  const funded = creditFund(emptyFund, sale('a', 8000000));
  assert.deepEqual(funded.receipts.map(rows => rows[0].amount), tiers.map(t => t.cost));
  const investing = creditFund(funded, 'INVEST');
  assert.equal(finances(investing).balance, 7982855);
  assert.equal(finances(investing).outstanding, 17017145);
  for (const extra of [0, 50.25]) {
    const done = creditFund(investing, sale('b', 17017145 + extra));
    const result = finances(done);
    assert.equal(result.lots, 2);
    assert.equal(result.balance, extra);
    assert.equal(result.personal + result.factory + result.balance, result.proceeds);
    assert.equal(creditFund(done, sale('c', 5)), done);
    assert.equal(creditFund(done, 'KEEP'), done);
    assert.equal(done.receipts, funded.receipts);
  }
});

test('original catalogue supports factory completion without selling any lot twice', () => {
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
    if (before.phase !== 'complete') assert.equal(finances(fund).proceeds, before.proceeds + lot.amount);
    if (finances(fund).phase === 'decision') fund = creditFund(fund, 'INVEST');
  }
  assert.equal(finances(fund).factory, factoryGoal);
});

test('BBL Fund HUD renders as an in-game currency counter with banknote image, animated balance, OF target, and no progress bar or percentage', () => {
  const fs = require('node:fs');
  const component = fs.readFileSync('app/one/VenusFund.tsx', 'utf8');
  const css = fs.readFileSync('app/one/episode-one.css', 'utf8');

  // In-game banknote asset exists and is placed to the left of the balance readout.
  assert.ok(fs.existsSync('public/episode-one/francs-hud.webp'), 'in-game banknote image should exist');
  assert.match(component, /src="\/episode-one\/francs-hud\.webp"/);
  assert.ok(component.indexOf('fund-currency-art') < component.indexOf('fund-currency-readout'),
    'money image should appear to the left of the monetary balance');

  // Large bold balance and dynamic OF target underneath; no progress bar or percentage in summary.
  assert.match(component, /className="fund-balance"[^>]*>\{usd\(displayedBalance\)\}/);
  assert.match(component, /className="fund-target"[^>]*>OF \{usd\(target\)\}/);
  assert.doesNotMatch(component, /fund-meter|fund-pct|<progress/);

  // Balance count-up animation via requestAnimationFrame and preserved milestone dropdown / notifications.
  assert.match(component, /requestAnimationFrame/);
  assert.match(component, /className="fund-stages"/);
  assert.match(component, /new CustomEvent\("bronze-sold"/);
  assert.match(css, /\.fund-balance\s*\{/);
  assert.match(css, /\.fund-target\s*\{/);
});

