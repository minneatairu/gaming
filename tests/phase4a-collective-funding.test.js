import { createChapterTimer, renderChapterTimer } from '../public/episode-one/chapter-timer.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';

import {
  DEFAULT_ALLOCATED_MISSION_SECONDS,
  DEFAULT_BBL_COST_USD,
  SOCIETY_MEMBERS,
  createSocietyMission,
  evaluatePlaythroughAchievability,
  isDevelopmentTestingEnabled,
  resolveDevMissionOverride,
} from '../lib/society.ts';
import {
  computeBeneficiaryProgress,
  createEmptyFund,
  creditFund,
  finances,
  formatBeneficiaryPossessive,
  getNewlyClearedBeneficiaryMilestones,
  getNewlyFundedBeneficiaries,
  individualBblMilestones,
} from '../app/one/funding.ts';
import { createNotifications } from '../public/episode-one/notifications.js';
import { resolveContinueFundingObjective, resolveMissionObjective } from '../public/episode-one/mission-guidance.js';
import { createBehaviorCoach } from '../public/episode-one/behavior-coach.js';
import { createAuctionChances } from '../public/episode-one/auction-chances.js';

const ROOT = process.cwd();
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

test('Phase 4A §2–3: sequential beneficiary allocation preserves selection order, exact milestones, multi-beneficiary sales, and zero allocation for unselected members', () => {
  const orderedIds = ['society-xcessive', 'society-venus', 'society-envy', 'society-spenda'];
  const mission = createSocietyMission({ beneficiaryIds: orderedIds });

  assert.equal(mission.beneficiaryCount, 4);
  assert.equal(mission.fundingTargetUSD, 4 * DEFAULT_BBL_COST_USD);
  assert.deepEqual(
    mission.beneficiaries.map((m) => m.id),
    orderedIds,
    'random selection order must be preserved as the allocation sequence',
  );

  // Verify exact individual BBL milestone categories and amounts
  assert.deepEqual(
    individualBblMilestones.map((m) => [m.name, m.cost]),
    [
      ['Consultation', 250],
      ['Deposit', 1_250],
      ["Surgeon's Fee", 11_000],
      ['Post-operative Care', 4_645],
    ],
  );
  assert.equal(
    individualBblMilestones.reduce((sum, m) => sum + m.cost, 0),
    DEFAULT_BBL_COST_USD,
  );

  // 0 proceeds -> all selected pending
  const empty = computeBeneficiaryProgress(mission.beneficiaries, []);
  assert.equal(empty.fundedCount, 0);
  assert.equal(empty.allFunded, false);
  assert.deepEqual(
    empty.beneficiaries.map((b) => [b.memberId, b.status, b.allocatedUSD]),
    [
      ['society-xcessive', 'pending', 0],
      ['society-venus', 'pending', 0],
      ['society-envy', 'pending', 0],
      ['society-spenda', 'pending', 0],
    ],
  );

  // Unselected members are never included in beneficiary progress
  const includedIds = new Set(empty.beneficiaries.map((b) => b.memberId));
  for (const unselected of SOCIETY_MEMBERS.filter((m) => !orderedIds.includes(m.id))) {
    assert.equal(includedIds.has(unselected.id), false);
  }

  // Sale 1: $1,500 -> society-xcessive partially funded (Consultation + Deposit cleared), others pending
  const sales1 = [{ id: 'lot-1', name: 'Plaque A', image: '/p.png', amount: 1_500 }];
  const step1 = computeBeneficiaryProgress(mission.beneficiaries, sales1);
  assert.equal(step1.fundedCount, 0);
  assert.equal(step1.beneficiaries[0].status, 'partially-funded');
  assert.equal(step1.beneficiaries[0].allocatedUSD, 1_500);
  assert.deepEqual(
    step1.beneficiaries[0].milestones.map((m) => [m.name, m.cleared]),
    [
      ['Consultation', true],
      ['Deposit', true],
      ["Surgeon's Fee", false],
      ['Post-operative Care', false],
    ],
  );
  assert.equal(step1.beneficiaries[1].status, 'pending');
  assert.equal(getNewlyFundedBeneficiaries(mission.beneficiaries, 0, 1_500).length, 0);
  assert.equal(getNewlyClearedBeneficiaryMilestones(mission.beneficiaries, 0, 1_500).length, 2);

  // Sale 2: $35,000 (total $36,500) -> funds society-xcessive ($17,145) AND society-venus ($34,290), partially funds society-envy ($2,210), leaves society-spenda pending
  const sales2 = [...sales1, { id: 'lot-2', name: 'Ivory Mask', image: '/m.png', amount: 35_000 }];
  const step2 = computeBeneficiaryProgress(mission.beneficiaries, sales2);
  assert.equal(step2.fundedCount, 2);
  assert.equal(step2.allFunded, false);
  assert.deepEqual(
    step2.beneficiaries.map((b) => [b.memberId, b.status, b.allocatedUSD]),
    [
      ['society-xcessive', 'fully-funded', 17_145],
      ['society-venus', 'fully-funded', 17_145],
      ['society-envy', 'partially-funded', 2_210],
      ['society-spenda', 'pending', 0],
    ],
  );
  const newlyFunded = getNewlyFundedBeneficiaries(mission.beneficiaries, 1_500, 36_500);
  assert.deepEqual(
    newlyFunded.map((m) => m.id),
    ['society-xcessive', 'society-venus'],
    'single liquidation spanning two beneficiaries must report both in exact allocation order',
  );

  // Sale 3: $40,000 (total $76,500 > $68,580) -> completes society-envy and society-spenda, preserves $7,920 excess carryover
  const sales3 = [...sales2, { id: 'lot-3', name: 'Royal Head', image: '/r.png', amount: 40_000 }];
  const step3 = computeBeneficiaryProgress(mission.beneficiaries, sales3);
  assert.equal(step3.fundedCount, 4);
  assert.equal(step3.allFunded, true);
  let ledger = createEmptyFund(mission.fundingTargetUSD);
  for (const s of sales3) ledger = creditFund(ledger, s);
  const summary = finances(ledger);
  assert.equal(summary.proceeds, 76_500);
  assert.equal(summary.balance, 76_500 - 68_580);
  assert.deepEqual(
    getNewlyFundedBeneficiaries(mission.beneficiaries, 36_500, 76_500).map((m) => m.id),
    ['society-envy', 'society-spenda'],
  );

  // Venus is mandatory in every active mission.
  assert.throws(() => createSocietyMission({ beneficiaryIds: ['society-desire'] }));
});

test('Phase 4A §4: BBL FUNDED notifications format Venus and Society members cleanly and queue sequentially without overlap', () => {
  assert.equal(formatBeneficiaryPossessive('VENUS'), "Venus's");
  assert.equal(formatBeneficiaryPossessive('XCE$$IVE'), "XCE$$IVE's");

  const timers = [];
  const origSetTimeout = globalThis.setTimeout;
  const origClearTimeout = globalThis.clearTimeout;
  let nextId = 1;
  globalThis.setTimeout = (fn, ms) => {
    const id = nextId++;
    timers.push({ id, fn, ms, cleared: false });
    return id;
  };
  globalThis.clearTimeout = (id) => {
    const t = timers.find((entry) => entry.id === id);
    if (t) t.cleared = true;
  };

  try {
    function makeEl(tag = 'div') {
      const el = {
        tagName: tag.toUpperCase(),
        className: '',
        textContent: '',
        hidden: false,
        dataset: {},
        style: { setProperty() {} },
        children: [],
        parentElement: null,
        setAttribute(k, v) { this[k] = v; },
        removeAttribute(k) { delete this[k]; },
        toggleAttribute(k, force) {
          if (force === false) delete this[k];
          else this[k] = '';
        },
        append(...kids) {
          for (const kid of kids) {
            if (kid && typeof kid === 'object') {
              kid.parentElement = this;
              this.children.push(kid);
            }
          }
        },
        prepend(...kids) {
          for (const kid of [...kids].reverse()) {
            if (kid && typeof kid === 'object') {
              kid.parentElement = this;
              this.children.unshift(kid);
            }
          }
        },
        remove() {
          if (this.parentElement) {
            this.parentElement.children = this.parentElement.children.filter((c) => c !== this);
            this.parentElement = null;
          }
        },
        querySelector() { return null; },
        querySelectorAll() { return []; },
        getBoundingClientRect() { return { left: 12, right: 260, top: 12, bottom: 80, width: 248, height: 68 }; },
      };
      return el;
    }
    const root = makeEl('div');
    const origDoc = globalThis.document;
    const origGetComputedStyle = globalThis.getComputedStyle;
    const origInnerHeight = globalThis.innerHeight;
    globalThis.document = { createElement: (tag) => makeEl(tag) };
    globalThis.getComputedStyle = () => ({ getPropertyValue: () => '12px' });
    globalThis.innerHeight = 900;
    let notices = null;
    try {
      notices = createNotifications(root, () => false);
      const feed = root.children[0];
      const shown = [];
      notices.enqueue(
        'beneficiaryFunded',
        [{ displayName: 'XCE$$IVE' }, { displayName: 'VENUS' }],
        {
          delayMs: 1850,
          onShow: (val) => shown.push(val.displayName),
        },
      );

      // First notice shows immediately
      assert.deepEqual(shown, ['XCE$$IVE']);
      assert.equal(feed.hidden, false);
      const firstNotice = feed.children[0];
      assert.equal(firstNotice.dataset.tone, 'success');
      assert.equal(firstNotice.children[0]?.textContent, 'BBL FUNDED');
      assert.equal(firstNotice.children[1]?.textContent, "XCE$$IVE's BBL is fully funded.");

      // Find the queued step timer (1850ms) and fire it
      const queueTimer = timers.find((t) => !t.cleared && t.ms === 1850);
      assert.ok(queueTimer, 'second beneficiary notification should be scheduled sequentially');
      queueTimer.fn();

      assert.deepEqual(shown, ['XCE$$IVE', 'VENUS']);
      const secondNotice = feed.children[1];
      assert.equal(secondNotice.children[0]?.textContent, 'BBL FUNDED');
      assert.equal(secondNotice.children[1]?.textContent, "Venus's BBL is fully funded.");

      // Clear cancels pending queued items and empties feed
      notices.enqueue('beneficiaryFunded', [{ displayName: '$PENDA' }, { displayName: 'CA$H' }], { delayMs: 1850 });
      notices.clear();
      assert.equal(feed.hidden, true);
    } finally {
      notices?.clear();
      globalThis.document = origDoc;
      globalThis.getComputedStyle = origGetComputedStyle;
      globalThis.innerHeight = origInnerHeight;
    }
  } finally {
    globalThis.setTimeout = origSetTimeout;
    globalThis.clearTimeout = origClearTimeout;
  }
});

test('Phase 4A §1, §3, §6–7: HUD, dropdown, completion gating, and gameplay copy match Society requirements', () => {
  const venusFund = read('app/one/VenusFund.tsx');
  const css = read('app/one/episode-one.css');
  const episodeEntry = read('app/one/EpisodeEntry.tsx');
  const episodeOne = read('public/episode-one.js');
  const howToPlay = read('components/venus-scene/HowToPlayModal.tsx');
  const episodeHud = read('app/one/EpisodeHud.tsx');

  // Compact beneficiary counter beneath financial amount, no progress bar in summary
  assert.match(venusFund, /className="fund-beneficiary-counter"/);
  assert.match(venusFund, /beneficiarySummaryLabel\s*=\s*`\$\{breakdown\.fundedCount\} OF \$\{breakdown\.totalCount\} \$\{breakdown\.totalCount === 1 \? "BBL" : "BBLs"\} FUNDED`/);
  assert.doesNotMatch(venusFund, /<progress|fund-progress-bar/);
  assert.match(css, /\.fund-beneficiary-counter\s*\{[^}]*color:\s*#E9B5CB/s);

  // Dropdown lists selected beneficiaries as compact financial rows, with nothing to open behind them.
  assert.match(venusFund, /\{entry\.displayName\}/);
  assert.match(venusFund, /fund-beneficiary-line/);
  assert.match(venusFund, /usd\(entry\.allocatedUSD\).*dollars\.format\(entry\.unitCostUSD\)/s);
  assert.doesNotMatch(venusFund, /<button|onClick|SocietyPortraitOval|fund-stage-bar-row|fund-beneficiary-detail|fund-receipt/);

  // Completion only triggers when ALL selected beneficiaries are funded (total proceeds >= dynamic target)
  assert.match(venusFund, /if \(phase === "complete" && breakdown\.allFunded && !completionStarted\.current\)/);
  assert.match(venusFund, /fundedBeneficiaries:\s*breakdown\.beneficiaries\.map/);

  // Prevent duplicate liquidation of the same Bronze within a playthrough (creditFund + EpisodeEntry)
  const soldOnce = creditFund(createEmptyFund(), { id: 'bronze-1', name: 'Bronze Head', image: '/h.png', amount: 25_000 });
  const soldTwice = creditFund(soldOnce, { id: 'bronze-1', name: 'Bronze Head', image: '/h.png', amount: 25_000 });
  assert.equal(soldTwice.sales.length, 1);
  assert.doesNotMatch(episodeEntry, /const pool = unsold\.length >= 15 \? unsold : priced/);
  assert.match(episodeEntry, /!soldLotIdsRef\.current\.has\(item\.price_id\) && !cupidCollectedLotIdsRef\.current\.has\(item\.price_id\)/);

  // Gameplay copy updated for Society
  assert.equal(resolveContinueFundingObjective(4).segments.map((s) => s.text).join(''), 'Continue funding the Society’s BBLs.');
  assert.equal(resolveContinueFundingObjective(1, 'VENUS').segments.map((s) => s.text).join(''), 'Continue funding Venus’s BBL.');
  assert.equal(resolveContinueFundingObjective(1, 'BLI$$').segments.map((s) => s.text).join(''), 'Continue funding BLI$$’s BBL.');
  assert.equal(
    resolveMissionObjective({ active: true, announcing: false, collectedCount: 1, fundPercent: 25, beneficiaryCount: 3 })
      ?.segments.map((s) => s.text).join(''),
    'Continue funding the Society’s BBLs.',
  );

  const tips = [];
  let clock = 10_000;
  const coach = createBehaviorCoach({
    notify: (_type, payload) => { if (payload?.text) tips.push(payload.text); },
    now: () => clock,
  });
  coach.onBronzeCollected({ percent: 40, beneficiaryCount: 3 });
  clock += 5_000;
  coach.update({ dt: 0.1, active: true });
  assert.match(tips[0], /selected Society beneficiary/);

  coach.onBronzeCollected({ percent: 60, beneficiaryCount: 3 });
  coach.onBronzeCollected({ percent: 85, nextTier: 'Post-operative Care', beneficiaryCount: 3 });
  clock += 15_000;
  coach.update({ dt: 0.1, active: true });
  assert.match(tips[1], /left to fund the Society’s BBLs/);

  assert.match(howToPlay, /fund the selected Society beneficiaries in sequence/);
  assert.match(episodeHud, /Leader of the Society of the Home Leopards \(Playable\)/);
  assert.match(episodeHud, /Fund the Society’s BBLs/);

  // Timer stops when Chapter I completes (bblCinematic active or fundDialog phase === 'complete')
  const start = episodeOne.indexOf('function updateEpisodeTimecode() {');
  const fnSource = episodeOne.slice(start, episodeOne.indexOf('\n        }', start) + 10);
  const el = { textContent: '10:00', dataset: {}, setAttribute() {} };
  const chapterTimer = createChapterTimer(); chapterTimer.start(); chapterTimer.advance(65);
  const ctx = {
    exploring: false, chapterTimer, renderChapterTimer,
    episodeTimecode: el,
    sceneEntry: { getAttribute: () => 'false' },
    episodeStartedAt: 0,
    sceneTime: 65,
    gameOver: false,
    bblCinematic: { active: false },
    fundDialog: { dataset: { phase: 'funding' } },
    refreshCupidStepCounts() {},
    syncCupidStepCounts() {},
    window: { setInterval() {} },
    document: { getElementById: () => null },
    showGoal() {},
  };
  vm.runInNewContext(fnSource, ctx);
  ctx.updateEpisodeTimecode();
  assert.equal(el.textContent, '08:55');

  // Completing the mission freezes the displayed timer even as sceneTime advances
  ctx.fundDialog.dataset.phase = 'complete';
  ctx.sceneTime = 180;
  ctx.updateEpisodeTimecode();
  assert.equal(el.textContent, '08:55', 'timer must stop once Chapter I mission completes');
});

test('Phase 4A §5 & §8: Bronze achievability evaluation across all 1–5 beneficiary counts and dev-only testing controls', () => {
  const items = JSON.parse(read('app/auctioneer/items.json'));
  const priced = items.filter((item) => typeof item.gameplayPriceUSD === 'number' && item.gameplayPriceUSD > 0);
  const catalogueTotal = priced.reduce((sum, item) => sum + item.gameplayPriceUSD, 0);

  // Verify 10-minute benchmark is retained
  assert.equal(DEFAULT_ALLOCATED_MISSION_SECONDS, 600);

  // Verify all 1–5 beneficiary counts are well within documented historical catalogue value
  for (let count = 1; count <= 5; count += 1) {
    const target = count * DEFAULT_BBL_COST_USD;
    const report = evaluatePlaythroughAchievability({
      catalogue: priced,
      soldIds: [],
      cupidCollectedIds: [],
      currentRoundValidIds: priced.slice(0, 8).map((item) => item.price_id),
      remainingTargetUSD: target,
    });
    assert.equal(report.achievableWithReplacements, true, `${count}-beneficiary mission must be achievable`);
    assert.equal(report.remainingTargetUSD, target);
    assert.equal(report.availableAuctioneerUSD, catalogueTotal);
  }

  // Verify achievability correctly deducts sold and CUPID-collected lots and detects shortfall
  const smallCatalogue = [
    { price_id: 'a', gameplayPriceUSD: 10_000 },
    { price_id: 'b', gameplayPriceUSD: 10_000 },
    { price_id: 'c', gameplayPriceUSD: 5_000 },
  ];
  const reportAfterCupid = evaluatePlaythroughAchievability({
    catalogue: smallCatalogue,
    soldIds: ['a'],
    cupidCollectedIds: ['b'],
    currentRoundValidIds: ['a', 'b'],
    remainingTargetUSD: 7_145,
  });
  assert.equal(reportAfterCupid.remainingTargetUSD, 7_145);
  assert.equal(reportAfterCupid.remainingEligibleUSD, 0);
  assert.equal(reportAfterCupid.replacementEligibleUSD, 5_000);
  assert.equal(reportAfterCupid.currentRoundCoversRemaining, false);

  // Verify auction chance tracker reports remaining valid value accurately
  const tracker = createAuctionChances(
    [
      { id: 'r1', amount: 5_000 },
      { id: 'r2', amount: 20_000 },
    ],
    ['r1', 'r2'],
  );
  assert.equal(tracker.remainingValidValue(), 25_000);
  tracker.collectByCupid('r2');
  assert.equal(tracker.remainingValidValue(), 5_000);

  // Verify dev-only testing override works in dev and is disabled in production
  const origNodeEnv = process.env.NODE_ENV;
  try {
    process.env.NODE_ENV = 'production';
    assert.equal(isDevelopmentTestingEnabled(), false);
    assert.equal(resolveDevMissionOverride('?societyCount=5'), null);

    process.env.NODE_ENV = 'development';
    assert.equal(isDevelopmentTestingEnabled(), true);

    const devFive = resolveDevMissionOverride('?societyCount=5');
    assert.ok(devFive);
    assert.equal(devFive.beneficiaryCount, 5);
    assert.equal(devFive.fundingTargetUSD, 5 * DEFAULT_BBL_COST_USD);

    const devNoVenus = resolveDevMissionOverride('?societyCount=3&societyIncludeVenus=false');
    assert.ok(devNoVenus);
    assert.equal(devNoVenus.beneficiaryCount, 3);
    assert.equal(devNoVenus.beneficiaryIds.includes('society-venus'), true);

    const devExplicit = resolveDevMissionOverride('?societyBeneficiaries=society-envy,society-venus,society-spenda');
    assert.ok(devExplicit);
    assert.deepEqual(devExplicit.beneficiaryIds, ['society-envy', 'society-venus', 'society-spenda']);
  } finally {
    process.env.NODE_ENV = origNodeEnv;
  }

  // Verify episode-one wires dev telemetry with all 8 required balance metrics
  const episodeOne = read('public/episode-one.js');
  for (const field of [
    'beneficiaryCount',
    'fundingTargetUSD',
    'totalProceedsUSD',
    'beneficiaryProgress',
    'objectsLiquidated',
    'objectsCollectedByCupids',
    'timeToTargetSeconds',
    'completedWithinAllocatedTime',
  ]) {
    assert.match(episodeOne, new RegExp(field), `dev balance telemetry must track ${field}`);
  }
});
