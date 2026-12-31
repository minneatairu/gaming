const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const ts = require('typescript');
const catalogue = require('../app/auctioneer/items.json');

function loadDirector() {
  const source = fs.readFileSync('app/one/restitutionFmBroadcastDirector.ts', 'utf8');
  const compiled = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 } }).outputText;
  const moduleRef = { exports: {} };
  vm.runInNewContext(compiled, {
    module: moduleRef, exports: moduleRef.exports,
    require(id) {
      if (id === './restitutionFmBronzeSelection') return { HIGH_VALUE_THRESHOLD_USD: 3000 };
      throw new Error(id);
    }, Math, Set, Date, Error,
  });
  return moduleRef.exports;
}

function clock() {
  let now = 0, nextId = 1;
  const timers = new Map();
  return {
    now: () => now,
    setTimeout(fn, ms) { const id = nextId++; timers.set(id, { at: now + ms, fn }); return id; },
    clearTimeout(id) { timers.delete(id); },
    advance(ms) {
      const until = now + ms;
      while (true) {
        const due = [...timers].sort((a, b) => a[1].at - b[1].at).find(([, timer]) => timer.at <= until);
        if (!due) break;
        now = due[1].at;
        timers.delete(due[0]);
        due[1].fn();
      }
      now = until;
    },
    pending: () => timers.size,
  };
}

function selection() {
  const eligible = [
    ...catalogue.filter(item => item.gameplayPriceUSD > 3000 && item.gameplayPriceUSD < 17000).slice(0, 2),
    ...catalogue.filter(item => item.gameplayPriceUSD > 0 && item.gameplayPriceUSD <= 3000).slice(0, 6),
  ];
  const ineligible = catalogue.filter(item => !eligible.includes(item)).slice(0, 7);
  return {
    eligible, ineligible, fundingGoalUSD: 17000,
    announcedIds: new Set(), unannouncedIds: new Set(eligible.map(item => item.price_id)),
    collectedIds: new Set(), extractingIds: new Set(),
  };
}

test('announces once per interval and retains earlier eligibility through pauses', () => {
  const { RestitutionFmBroadcastDirector } = loadDirector();
  const scheduler = clock(), events = [];
  const director = new RestitutionFmBroadcastDirector(selection(), {
    rng: () => 0.5, scheduler, intervalMs: [45000, 45000], onEvent: event => events.push(event),
  });
  director.start();
  scheduler.advance(20000);
  director.interrupt('gameplay-pause');
  scheduler.advance(100000);
  assert.equal(events.length, 0);
  director.resume('gameplay-pause');
  scheduler.advance(24999);
  assert.equal(events.length, 0);
  scheduler.advance(1);
  const first = events[0].bronze.price_id;
  assert.equal(director.canCollect(first), true);
  scheduler.advance(45000);
  assert.equal(director.canCollect(first), true);
  assert.equal(director.snapshot.history.length, 2);
  assert.equal(director.snapshot.latestAnnouncement.id, events[1].bronze.price_id);
  assert.ok(!director.snapshot.history.some(entry => director.snapshot.unannouncedIds.includes(entry.id)));
  assert.equal(director.canCollect(director.snapshot.unannouncedIds[0]), false);
  assert.equal(director.canCollect(director.snapshot.history[0].id), true);
});

test('the first announcement follows gameplay handoff promptly, then uses regular intervals', () => {
  const { RestitutionFmBroadcastDirector } = loadDirector();
  const scheduler = clock(), events = [];
  const director = new RestitutionFmBroadcastDirector(selection(), {
    rng: () => 0.5, scheduler, initialDelayMs: 1_000, intervalMs: [45_000, 45_000],
    onEvent: event => events.push(event),
  });
  director.start();
  director.interrupt('cinematic');
  scheduler.advance(60_000);
  assert.equal(events.length, 0);
  director.resume('cinematic');
  scheduler.advance(999);
  assert.equal(events.length, 0);
  scheduler.advance(1);
  assert.equal(events.filter(event => event.type === 'announcement').length, 1);
  scheduler.advance(44_999);
  assert.equal(events.filter(event => event.type === 'announcement').length, 1);
  scheduler.advance(1);
  assert.equal(events.filter(event => event.type === 'announcement').length, 2);
});

test('the first broadcast plays during tutorial, with later broadcasts held until tutorial ends', () => {
  const { RestitutionFmBroadcastDirector } = loadDirector();
  const scheduler = clock(), events = [];
  const director = new RestitutionFmBroadcastDirector(selection(), {
    rng: () => 0.5, scheduler, initialDelayMs: 1_000, intervalMs: [45_000, 45_000],
    onEvent: event => {
      events.push(event);
      if (event.type === 'announcement') director.interrupt('cinematic');
    },
  });
  director.start();
  scheduler.advance(1_000);
  assert.equal(events.filter(event => event.type === 'announcement').length, 1);
  scheduler.advance(120_000);
  assert.equal(events.filter(event => event.type === 'announcement').length, 1);
  director.resume('cinematic');
  scheduler.advance(45_000);
  assert.equal(events.filter(event => event.type === 'announcement').length, 2);
});

test('high-value extraction waits for departure; funding completion cancels later announcements', () => {
  const { RestitutionFmBroadcastDirector } = loadDirector();
  const scheduler = clock(), events = [];
  const director = new RestitutionFmBroadcastDirector(selection(), {
    rng: () => 0.5, scheduler, intervalMs: [100, 100], extractionTransitionMs: 500,
    onEvent: event => events.push(event),
  });
  director.start();
  scheduler.advance(600);
  const history = director.snapshot.history;
  const high = history.find(entry => catalogue.find(item => item.price_id === entry.id).gameplayPriceUSD > 3000);
  assert.ok(high);
  assert.equal(director.extractionPickedUp(high.id), true);
  assert.equal(director.canCollect(high.id), false);
  director.extractionTeamArrived(high.id);
  const announcedBefore = director.snapshot.history.length;
  scheduler.advance(1000);
  assert.equal(director.snapshot.history.length, announcedBefore);
  director.extractionDeparted(high.id, true);
  assert.equal(director.snapshot.history.find(entry => entry.id === high.id).status, 'collected');
  scheduler.advance(499);
  assert.equal(director.snapshot.history.length, announcedBefore);
  scheduler.advance(1);
  assert.equal(director.snapshot.history.length, announcedBefore + 1);
  director.updateFunding(17000);
  assert.equal(director.snapshot.completed, true);
  assert.equal(director.snapshot.remainingUSD, 0);
  assert.equal(scheduler.pending(), 0);
  scheduler.advance(100000);
  assert.equal(director.snapshot.history.length, announcedBefore + 1);
  assert.equal(events.filter(event => event.type === 'funding-complete').length, 1);
});

test('CUPID claims and stage restart cannot repeat or leak announcements', () => {
  const { RestitutionFmBroadcastDirector, sequenceBronzeAnnouncements } = loadDirector();
  const initial = selection(), scheduler = clock();
  const ordered = sequenceBronzeAnnouncements(initial.eligible, () => 0.5);
  for (let i = 1; i < ordered.length; i++) {
    assert.ok(!(ordered[i - 1].gameplayPriceUSD > 3000 && ordered[i].gameplayPriceUSD > 3000));
  }
  const director = new RestitutionFmBroadcastDirector(initial, { scheduler, rng: () => 0.5, intervalMs: [100, 100] });
  director.start();
  const first = ordered[0].price_id;
  assert.equal(director.cupidCollected(first), true);
  assert.equal(director.cupidCollected(first), false);
  scheduler.advance(100);
  assert.ok(!director.snapshot.history.some(entry => entry.id === first));
  const next = selection();
  director.beginStage(next);
  assert.equal(scheduler.pending(), 0);
  assert.equal(director.snapshot.history.length, 0);
  director.start();
  scheduler.advance(100);
  assert.equal(director.snapshot.history.length, 1);
});

test('optional gameplay bridge reads existing funding and extraction events and detaches cleanly', () => {
  const { RestitutionFmBroadcastDirector, connectBroadcastDirectorToGameplay } = loadDirector();
  const scheduler = clock(), gameplay = new EventTarget(), funding = new EventTarget();
  const director = new RestitutionFmBroadcastDirector(selection(), { scheduler, rng: () => 0.5, intervalMs: [100, 100] });
  const emit = (target, name, detail) => {
    const event = new Event(name);
    event.detail = detail;
    target.dispatchEvent(event);
  };
  const detach = connectBroadcastDirectorToGameplay(director, gameplay, funding);
  director.start();
  emit(gameplay, 'venus-pause');
  scheduler.advance(500);
  assert.equal(director.snapshot.history.length, 0);
  emit(gameplay, 'venus-resume');
  scheduler.advance(100);
  const first = director.snapshot.history[0].id;
  emit(gameplay, 'bbl-fund-pickup', { id: first });
  if (catalogue.find(item => item.price_id === first).gameplayPriceUSD <= 3000) {
    assert.ok(director.snapshot.collectedIds.includes(first));
  }
  emit(funding, 'bronze-sold', { totalProceedsUSD: 17000 });
  assert.equal(director.snapshot.completed, true);
  detach();
  assert.equal(scheduler.pending(), 0);
});
