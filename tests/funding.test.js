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

test('five placeholder pickups preserve the existing fund milestones and history', () => {
  let fund = emptyFund;
  [250, 1250, 10014, 12164, 13634].forEach((target, i) => {
    fund = creditFund(fund, i + 1);
    assert.equal(fund.saved, target);
    assert.equal(creditFund(fund, i + 1), fund);
  });
  assert.deepEqual(fund.receipts.map(rows => rows[0].amount), [250, 1000, 8764, 2150, 1470]);
  assert.equal(fund.lots, 5);
});

test('partial sales roll through tiers without duplicating a sale or losing cents', () => {
  const first = creditFund(emptyFund, sale('a', 100.25));
  const second = creditFund(first, sale('b', 1200));
  assert.deepEqual(second.receipts.map(rows => rows.map(row => row.amount)),
    [[100.25, 149.75], [1000], [50.25], [], []]);
  assert.equal(second.receipts[2][0].id, 'b');
  assert.equal(creditFund(second, sale('b', 1200)), second);
  assert.equal(second.lots, 2);
  assert.equal(first.saved, 100.25);
  const final = creditFund(second, sale('c', goal));
  assert.equal(final.saved, goal);
  assert.equal(final.receipts.flat().reduce((sum, item) => sum + item.amount, 0), goal);
});
