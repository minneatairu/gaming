const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const ts = require('typescript');
const catalogue = require('../app/auctioneer/items.json');

const source = fs.readFileSync('app/one/restitutionFmBronzeSelection.ts', 'utf8');
const compiled = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 } }).outputText;
const moduleRef = { exports: {} };
vm.runInNewContext(compiled, {
  module: moduleRef, exports: moduleRef.exports,
  require(id) {
    if (id === '../auctioneer/items.json') return catalogue;
    if (id === './funding') return { goal: 17145 };
    throw new Error(id);
  },
  Math, Set, Map, Number, Error,
});
const { createRestitutionFmBronzeSelection: create, validateBronzeSelection: validate } = moduleRef.exports;

function rng(seed) {
  let state = seed >>> 0;
  return () => ((state = (Math.imul(state, 1664525) + 1013904223) >>> 0) / 4294967296);
}

test('catalogue sessions vary and retain multiple achievable paths at both funding targets', () => {
  const signatures = new Set();
  for (const target of [17000, 17145]) {
    for (let seed = 1; seed <= 100; seed++) {
      const session = create(catalogue, { fundingGoalUSD: target, rng: rng(seed) });
      assert.equal(validate(session), true);
      assert.equal(session.eligible.length, 16);
      assert.ok(session.ineligible.length >= 6 && session.ineligible.length <= 8);
      assert.equal(session.announcedIds.size, 0);
      assert.equal(session.unannouncedIds.size, 16);
      assert.equal(session.collectedIds.size, 0);
      assert.equal(session.extractingIds.size, 0);
      const values = session.eligible.map(item => item.gameplayPriceUSD).sort((a, b) => b - a);
      const total = values.reduce((sum, value) => sum + value, 0);
      assert.ok(total - values[0] >= target);
      assert.ok(total - values[1] >= target);
      assert.ok(values.filter(value => value > 3000).length <= 2);
      signatures.add(session.eligible.map(item => item.price_id).sort().join(','));
    }
  }
  assert.ok(signatures.size > 100);
});

test('rejects overlap, missing assets, duplicate identities and impossible goals', () => {
  const session = create(catalogue, { rng: rng(42) });
  assert.equal(validate({ ...session, ineligible: [session.eligible[0], ...session.ineligible] }), false);
  assert.equal(validate({ ...session, eligible: [session.eligible[0], ...session.eligible.slice(0, -1)] }), false);
  assert.equal(validate(session, item => item.price_id !== session.eligible[0].price_id), false);
  assert.throws(() => create(catalogue, { fundingGoalUSD: 16999 }), /funding goal/);
  assert.throws(() => create(catalogue, { fundingGoalUSD: 999999 }), /Unable to build|Insufficient/);
});

test('larger beneficiary goals scale the pool without relying on a 15-object round', () => {
  for (const stages of [2, 3, 4, 5]) {
    const target = 17145 * stages;
    for (let seed = 1; seed <= 50; seed++) {
      const session = create(catalogue, { fundingGoalUSD: target, rng: rng(stages * 91 + seed) });
      assert.equal(session.eligible.length, stages * 16);
      assert.equal(validate(session), true);
      assert.ok(session.eligible.filter(item => item.gameplayPriceUSD > 3000).length <= stages * 2);
    }
  }
});

test('active pickup tracker uses selected IDs and credits each bronze at most once', () => {
  const source = fs.readFileSync('public/episode-one/auction-chances.js', 'utf8');
  const trackerFactory = new Function(source.replace('export function', 'return function'))();
  const selection = create(catalogue, { rng: rng(1001) });
  const lots = [...selection.eligible, ...selection.ineligible].map(item => ({ id: item.price_id, amount: item.gameplayPriceUSD }));
  const tracker = trackerFactory(lots, selection.eligible.map(item => item.price_id));
  assert.equal(tracker.valid.length, 16);
  assert.equal(tracker.remainingValidValue(), selection.eligible.reduce((sum, item) => sum + item.gameplayPriceUSD, 0));
  const first = selection.eligible[0];
  assert.equal(tracker.select(first.price_id).kind, 'collected');
  assert.equal(tracker.select(first.price_id).kind, 'ignored');
  assert.equal(tracker.remainingValidValue(), selection.eligible.reduce((sum, item) => sum + item.gameplayPriceUSD, 0) - first.gameplayPriceUSD);
  assert.equal(tracker.select(selection.ineligible[0].price_id).kind, 'wrong');
  assert.equal(tracker.select(selection.ineligible[0].price_id).kind, 'ignored');
});

test('each displayed FM stage offers at least two routes to its funding increment', () => {
  for (let stages = 1; stages <= 5; stages++) {
    for (let seed = 1; seed <= 50; seed++) {
    const session = create(catalogue, { fundingGoalUSD: stages * 17145, rng: rng(stages * 77 + seed) });
    for (let round = 0; round < stages; round++) {
      const values = session.eligible.slice(round * 16, round * 16 + 16)
        .map(item => item.gameplayPriceUSD).sort((a, b) => b - a);
      const total = values.reduce((sum, value) => sum + value, 0);
      assert.ok(total - values[0] >= 17145, `stage ${round + 1}/${stages} needs alternatives`);
      assert.equal(values.filter(value => value > 3000).length, 2);
    }
    }
  }
});
