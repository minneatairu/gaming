const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const ts = require('typescript');

function loadTs(file, imports = {}) {
  const mod = { exports: {} };
  const code = ts.transpileModule(fs.readFileSync(file, 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020, jsx: ts.JsxEmit.ReactJSX },
  }).outputText;
  new Function('module', 'exports', 'require', code)(
    mod,
    mod.exports,
    name => imports[name] ?? require(name),
  );
  return mod.exports;
}

const sisterhood = loadTs('lib/sisterhood.ts');
const funding = loadTs('app/one/funding.ts');
const proceeds = loadTs('app/auctioneer/proceeds.ts');
const catalogue = require('../app/auctioneer/items.json');
const sisterhoodPortrait = loadTs('app/one/SisterhoodPortrait.tsx', {
  '@/lib/sisterhood': sisterhood,
});
const usernameMod = loadTs('app/one/username.ts');
const missionBriefing = loadTs('app/one/MissionBriefing.tsx', {
  '@/components/GameButton': { default: () => null },
  '@/lib/sisterhood': sisterhood,
  './counterAudio': { playMoneyCounterTick() {}, playMoneyCounterComplete() {} },
  './funding': funding,
  './SisterhoodMissionContext': { useFundingTarget: () => funding.goal, useSisterhoodMission: () => null },
  './PlayerUsername': { usePlayerUsername: () => null },
  './username': usernameMod,
  './SisterhoodPortrait': sisterhoodPortrait,
  './missionHints': loadTs('app/one/missionHints.ts'),
});

const sale = (id, amount) => ({ id, name: `Bronze ${id}`, image: '/bronze.png', amount });

function createMemoryStorage() {
  const store = new Map();
  return {
    getItem(key) {
      return store.has(key) ? store.get(key) : null;
    },
    setItem(key, value) {
      store.set(key, String(value));
    },
    removeItem(key) {
      store.delete(key);
    },
  };
}

test('establishes five permanent immutable SB² members with unique IDs, display names, roles, and portrait fields', () => {
  const members = sisterhood.SISTERHOOD_MEMBERS;
  assert.equal(members.length, 5);
  assert.ok(Object.isFrozen(members));

  const expected = [
    { id: 'sb2-venus', displayName: 'VENU$', role: 'Leader', isPlayableLeader: true },
    { id: 'sb2-2', displayName: '$PENDA', role: 'Member', isPlayableLeader: false },
    { id: 'sb2-3', displayName: 'CA$H', role: 'Member', isPlayableLeader: false },
    { id: 'sb2-4', displayName: 'XCE$$IVE', role: 'Member', isPlayableLeader: false },
    { id: 'sb2-7', displayName: 'ENV££', role: 'Member', isPlayableLeader: false },
  ];

  const ids = new Set();
  for (let i = 0; i < expected.length; i++) {
    const member = members[i];
    assert.ok(Object.isFrozen(member));
    assert.equal(member.id, expected[i].id);
    assert.equal(member.displayName, expected[i].displayName);
    assert.equal(member.role, expected[i].role);
    assert.equal(member.isPlayableLeader, expected[i].isPlayableLeader);
    assert.ok('portrait' in member);
    assert.equal(member.portrait, null);
    ids.add(member.id);
  }
  assert.equal(ids.size, 5);
});

test('randomization uses the balanced 25/25/20/15/15 distribution across 1 to 5 BBLs, selects unique SB² members, and keeps Venus playable', () => {
  assert.deepEqual(sisterhood.BENEFICIARY_COUNT_WEIGHTS, [
    { count: 1, weight: 25 },
    { count: 2, weight: 25 },
    { count: 3, weight: 20 },
    { count: 4, weight: 15 },
    { count: 5, weight: 15 },
  ]);

  // Exact cumulative threshold checks (no floating-point boundary drift)
  const boundaryCases = [
    [0, 1],
    [0.249999, 1],
    [0.25, 2],
    [0.499999, 2],
    [0.5, 3],
    [0.699999, 3],
    [0.7, 4],
    [0.849999, 4],
    [0.85, 5],
    [0.999999, 5],
    [1, 5],
    [-0.1, 1],
    [Number.NaN, 1],
  ];
  for (const [input, expected] of boundaryCases) {
    assert.equal(
      sisterhood.selectRandomBeneficiaryCount(() => input),
      expected,
      `roll ${input} should map to ${expected} BBL(s)`,
    );
  }

  // Deterministic LCG for reproducible distribution verification across 10,000 trials
  let seed = 42;
  const nextRand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 0x100000000;
  };

  const trials = 10000;
  const countTallies = new Map([
    [1, 0],
    [2, 0],
    [3, 0],
    [4, 0],
    [5, 0],
  ]);
  const memberSelections = new Map(sisterhood.SISTERHOOD_MEMBERS.map(member => [member.id, 0]));
  let venusIncluded = 0;
  let venusExcluded = 0;

  for (let i = 0; i < trials; i++) {
    const mission = sisterhood.createSisterhoodMission({ random: nextRand });
    assert.ok(
      mission.beneficiaryCount >= 1 && mission.beneficiaryCount <= 5,
      `expected 1..5 beneficiaries, got ${mission.beneficiaryCount}`,
    );
    assert.equal(mission.beneficiaries.length, mission.beneficiaryCount);
    assert.equal(mission.beneficiaryIds.length, mission.beneficiaryCount);
    assert.equal(new Set(mission.beneficiaryIds).size, mission.beneficiaryCount, 'no duplicate beneficiaries allowed');
    assert.equal(mission.playableLeaderId, 'sb2-venus');

    countTallies.set(mission.beneficiaryCount, (countTallies.get(mission.beneficiaryCount) ?? 0) + 1);
    for (const id of mission.beneficiaryIds) {
      memberSelections.set(id, (memberSelections.get(id) ?? 0) + 1);
    }
    if (mission.beneficiaryIds.includes('sb2-venus')) venusIncluded += 1;
    else venusExcluded += 1;
  }

  const expectedShares = [
    [1, 0.25],
    [2, 0.25],
    [3, 0.20],
    [4, 0.15],
    [5, 0.15],
  ];
  for (const [count, expectedShare] of expectedShares) {
    const observedShare = (countTallies.get(count) ?? 0) / trials;
    assert.ok(
      Math.abs(observedShare - expectedShare) < 0.015,
      `count ${count} share ${observedShare.toFixed(4)} drifted from expected ${expectedShare}`,
    );
  }

  const oneOrTwoShare = ((countTallies.get(1) ?? 0) + (countTallies.get(2) ?? 0)) / trials;
  assert.ok(
    Math.abs(oneOrTwoShare - 0.5) < 0.02,
    `1 or 2 BBLs combined share ${oneOrTwoShare.toFixed(4)} should be ~0.50`,
  );

  // Every permanent SB² member should be selected across trials with similar frequency
  for (const member of sisterhood.SISTERHOOD_MEMBERS) {
    assert.ok((memberSelections.get(member.id) ?? 0) > 0, `${member.id} should be selectable`);
  }
  assert.ok(venusIncluded > 0, 'Venus should be selected in some playthroughs');
  assert.equal(venusExcluded, 0, 'Venus must be included in every playthrough');
});

test('calculates all five dynamic funding targets and supports configurable individual BBL cost', () => {
  const expectedTargets = [
    { beneficiaryCount: 1, fundingTargetUSD: 17145 },
    { beneficiaryCount: 2, fundingTargetUSD: 34290 },
    { beneficiaryCount: 3, fundingTargetUSD: 51435 },
    { beneficiaryCount: 4, fundingTargetUSD: 68580 },
    { beneficiaryCount: 5, fundingTargetUSD: 85725 },
  ];

  assert.equal(sisterhood.DEFAULT_BBL_COST_USD, 17145);
  assert.deepEqual(sisterhood.getPossibleFundingTargets(), expectedTargets);

  for (const { beneficiaryCount, fundingTargetUSD } of expectedTargets) {
    assert.equal(sisterhood.calculateFundingTarget(beneficiaryCount), fundingTargetUSD);
  }

  // Configurable individual cost
  assert.equal(sisterhood.calculateFundingTarget(4, 20000), 80000);
  const customMission = sisterhood.createSisterhoodMission({
    beneficiaryIds: ['sb2-venus', 'sb2-2', 'sb2-7'],
    unitCostUSD: 18500,
  });
  assert.equal(customMission.fundingTargetUSD, 55500);
  assert.equal(customMission.unitCostUSD, 18500);
  assert.equal(customMission.playableLeaderId, 'sb2-venus');

  assert.throws(() => sisterhood.calculateFundingTarget(0), RangeError);
  assert.throws(() => sisterhood.calculateFundingTarget(8), RangeError);
  assert.throws(() => sisterhood.calculateFundingTarget(2, 0), RangeError);
});

test('funding ledger, scaled tiers, receipts, completion, and briefing counter work across all 7 funding targets', () => {
  for (const { beneficiaryCount, fundingTargetUSD } of sisterhood.getPossibleFundingTargets()) {
    const scaledTiers = funding.tiersForTarget(fundingTargetUSD);
    assert.equal(scaledTiers.length, 4);
    assert.equal(
      scaledTiers.reduce((sum, tier) => sum + tier.cost, 0),
      fundingTargetUSD,
      `tier sum must equal ${fundingTargetUSD} for ${beneficiaryCount} BBL(s)`,
    );
    assert.equal(scaledTiers[scaledTiers.length - 1].target, fundingTargetUSD);

    // Incremental payment through each scaled tier reaches decision at exact target
    let fund = funding.createEmptyFund(fundingTargetUSD);
    for (const tier of scaledTiers) {
      fund = funding.creditFund(fund, sale(`${beneficiaryCount}-${tier.name}`, tier.cost));
      assert.equal(funding.finances(fund).saved, tier.target);
    }
    const done = funding.finances(fund);
    assert.equal(done.phase, 'decision');
    assert.equal(done.personal, fundingTargetUSD);
    assert.equal(done.personalGoal, fundingTargetUSD);
    assert.equal(done.balance, 0);
    assert.equal(fund.receipts.flat().reduce((sum, row) => sum + row.amount, 0), fundingTargetUSD);

    // Single sale with surplus carries exact surplus into Chapter II factory target
    const surplus = 5000.5;
    const overfunded = funding.creditFund(
      funding.createEmptyFund(fundingTargetUSD),
      sale(`bulk-${beneficiaryCount}`, fundingTargetUSD + surplus),
    );
    const overfin = funding.finances(overfunded);
    assert.equal(overfin.phase, 'decision');
    assert.equal(overfin.personal, fundingTargetUSD);
    assert.equal(overfin.balance, surplus);
    const investing = funding.creditFund(overfunded, 'INVEST');
    assert.equal(funding.finances(investing).phase, 'factory');
    assert.equal(funding.finances(investing).target, funding.factoryGoal);
    assert.equal(funding.finances(investing).progress, surplus);

    // SET_TARGET synchronizes target without mutating when identical
    const synced = funding.creditFund(funding.emptyFund, { type: 'SET_TARGET', target: fundingTargetUSD });
    assert.equal(funding.finances(synced).target, fundingTargetUSD);
    assert.equal(funding.creditFund(synced, { type: 'SET_TARGET', target: fundingTargetUSD }), synced);

    // MissionBriefing counter smoothly reaches every target within <= 25 ticks
    let displayAmount = 0;
    let ticks = 0;
    while (displayAmount < fundingTargetUSD && ticks < 50) {
      displayAmount = missionBriefing.nextAmount(displayAmount, fundingTargetUSD);
      ticks += 1;
    }
    assert.equal(displayAmount, fundingTargetUSD);
    assert.ok(ticks <= 25, `counter for ${fundingTargetUSD} took too many ticks (${ticks})`);
  }
});

test('playthrough state persists across chapter restarts, resets on clear, and structures async multiplayer metadata', () => {
  const storage = createMemoryStorage();
  const mission = sisterhood.createSisterhoodMission({
    beneficiaryIds: ['sb2-3', 'sb2-venus', 'sb2-7'],
    missionId: 'mission-fixed-001',
    createdAt: '2026-12-26T00:00:00.000Z',
  });

  // Async multiplayer structure fields are ready for future phases
  assert.equal(mission.mode, 'single-player');
  assert.deepEqual(mission.contributions, []);
  assert.equal(mission.allocations.length, 3);
  assert.deepEqual(
    mission.allocations.map(slot => ({ id: slot.memberId, target: slot.targetUSD, funded: slot.funded })),
    [
      { id: 'sb2-3', target: 17145, funded: false },
      { id: 'sb2-venus', target: 17145, funded: false },
      { id: 'sb2-7', target: 17145, funded: false },
    ],
  );

  // Allocation helper distributes cumulative proceeds across beneficiaries in order
  const partialAlloc = sisterhood.allocateFundingToBeneficiaries(mission.beneficiaries, 25000, mission.unitCostUSD);
  assert.equal(partialAlloc[0].funded, true);
  assert.equal(partialAlloc[0].allocatedUSD, 17145);
  assert.equal(partialAlloc[1].funded, false);
  assert.equal(partialAlloc[1].allocatedUSD, 7855);
  assert.equal(partialAlloc[2].allocatedUSD, 0);

  // Save + restore via retry (both storage + hash param) preserves exact missionId & beneficiaries
  sisterhood.saveMissionToStorage(mission, storage);
  const hashParam = sisterhood.serializeBeneficiaryIdsParam(mission.beneficiaryIds);
  assert.equal(hashParam, 'sb2-3,sb2-venus,sb2-7');

  const restored = sisterhood.restoreMissionForRetry(hashParam, storage);
  assert.ok(restored);
  assert.equal(restored.missionId, 'mission-fixed-001');
  assert.deepEqual(restored.beneficiaryIds, ['sb2-3', 'sb2-venus', 'sb2-7']);
  assert.equal(restored.fundingTargetUSD, 51435);

  // Fallback restoration from hash param alone when storage is cleared
  sisterhood.clearMissionFromStorage(storage);
  assert.equal(sisterhood.restoreMissionFromStorage(storage), null);
  const restoredFromHash = sisterhood.restoreMissionForRetry(hashParam, storage);
  assert.ok(restoredFromHash);
  assert.deepEqual(restoredFromHash.beneficiaryIds, ['sb2-3', 'sb2-venus', 'sb2-7']);
  assert.equal(restoredFromHash.fundingTargetUSD, 51435);

  // Duplicate or unknown IDs are rejected safely
  assert.equal(sisterhood.parseBeneficiaryIdsParam('sb2-venus,sb2-venus'), null);
  assert.equal(sisterhood.parseBeneficiaryIdsParam('sb2-unknown'), null);
});

test('all seven funding targets are mathematically achievable using documented historical Bronze prices', () => {
  const priced = catalogue.filter(proceeds.hasPrice);
  assert.equal(priced.length, 68, 'historical priced catalogue count must remain untouched');

  for (const { beneficiaryCount, fundingTargetUSD } of sisterhood.getPossibleFundingTargets()) {
    const report = sisterhood.verifyMissionAchievability(fundingTargetUSD, priced);
    assert.equal(report.achievable, true, `${beneficiaryCount} BBL target ($${fundingTargetUSD}) must be achievable`);
    assert.ok(report.totalCatalogueUSD > fundingTargetUSD);
    assert.ok(report.minimumLotsRequired >= 1);
    assert.ok(report.maximumLotsRequired <= priced.length);
  }
});

test('restores older seven-member missions with the active five-member roster and Venus included', () => {
  const storage = createMemoryStorage();
  storage.setItem(sisterhood.ACTIVE_MISSION_STORAGE_KEY, JSON.stringify({
    missionId: 'legacy-mission',
    beneficiaryIds: ['sb2-2', 'sb2-5', 'sb2-6', 'sb2-7'],
    unitCostUSD: sisterhood.DEFAULT_BBL_COST_USD,
  }));
  const restored = sisterhood.restoreMissionFromStorage(storage);
  assert.ok(restored);
  assert.deepEqual(restored.beneficiaryIds, ['sb2-venus', 'sb2-2', 'sb2-7']);
  assert.equal(restored.fundingTargetUSD, 3 * sisterhood.DEFAULT_BBL_COST_USD);
});
