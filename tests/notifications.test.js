const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

function fixture(withReminder = false) {
  let now = 0;
  const timers = new Map();
  class Element {
    children = [];
    dataset = {};
    style = {};
    append(child) {
      if (typeof child === 'string') { this.text = child; return; }
      child.parentElement = this;
      this.children.push(child);
    }
    replaceChildren() { this.children = []; }
    setAttribute() {}
    toggleAttribute() {}
    remove() {
      const siblings = this.parentElement.children;
      siblings.splice(siblings.indexOf(this), 1);
    }
    querySelector() { return null; }
    querySelectorAll() { return []; }
    getBoundingClientRect() { return { left: 14, right: 350, height: 100 }; }
  }
  const root = new Element();
  const source = fs.readFileSync('public/episode-one/notifications.js', 'utf8');
  const create = vm.runInNewContext(source.replace('export ', '') + '\ncreateNotifications', {
    document: { createElement: () => new Element() },
    innerHeight: 700, getComputedStyle: () => ({ getPropertyValue: () => '14px' }),
    performance: { now: () => now },
    setTimeout(fn, ms) { timers.set(fn, now + ms); return fn; },
    clearTimeout: fn => timers.delete(fn), setInterval() {}, clearInterval() {},
  });
  const reminder = withReminder ? new Element() : null;
  if (reminder) reminder.hidden = true;
  const api = create(root, () => false, reminder);
  const feed = root.children[0];
  return { ...api, root, feed, reminder, texts: () => feed.children.map(row => row.text),
    tones: () => feed.children.map(row => row.dataset.tone),
    advance(ms) {
      now += ms;
      for (const [fn, time] of timers) if (time <= now) fn();
    },
  };
}

test('stack keeps warnings, drops duplicate events and clears on session end', () => {
  const { feed, notify, clear, texts, advance } = fixture();
  assert.ok(feed.hidden);
  notify('approaching');
  notify('approaching');
  notify('bus');
  notify('activated', 'The Giant');
  notify('milestone', 'Surgery balance');
  notify('announcement');
  assert.deepEqual(texts(), ['CUPIDs are approaching.', 'The Giant activated.', 'Surgery balance unlocked.']);
  advance(4999);
  assert.equal(feed.hidden, false);
  advance(1);
  assert.ok(feed.hidden);
  notify('approaching');
  assert.ok(feed.hidden);
  clear();
  notify('approaching');
  assert.equal(texts().length, 1);
  clear();
  assert.ok(feed.hidden);
  assert.deepEqual(texts(), []);
});

test('sale and event notices render in the top-left feed', () => {
  const { root, feed, notify, texts, tones, advance } = fixture();
  assert.equal(root.children.length, 1, 'no separate bottom-center power notice overlay should be created');
  notify('sale', "You've funded 25% of the BBL!");
  notify('replenished', 'The Giant');
  notify('marked', 'Bronze Head');
  assert.deepEqual(texts(), [
    "You've funded 25% of the BBL!",
    'The Giant replenished.',
    'Bronze Head location marked.',
  ]);
  assert.deepEqual(tones(), ['success', 'success', 'info']);
  advance(5000);
  assert.ok(feed.hidden);
});

test('a mission reminder shares the feed and stays visible after timed notifications expire', () => {
  const { feed, reminder, refreshLayout, notify, advance } = fixture(true);
  assert.equal(feed.hidden, true);
  reminder.hidden = false;
  refreshLayout();
  assert.equal(feed.hidden, false);
  notify('salon');
  assert.equal(feed.children.length, 2);
  advance(5000);
  assert.deepEqual(feed.children, [reminder]);
  assert.equal(feed.hidden, false);
  reminder.hidden = true;
  refreshLayout();
  assert.equal(feed.hidden, true);
});

test('read stats stays in the gameplay feed while hovering and clears independently', () => {
  const { feed, notify, showStatsHint, advance } = fixture();
  showStatsHint('Click cupid to read stats');
  showStatsHint('Click cupid to read stats');
  assert.equal(feed.children.length, 1);
  assert.equal(feed.children[0].textContent, 'Click cupid to read stats');
  notify('salon');
  advance(5000);
  assert.equal(feed.children.length, 1);
  assert.equal(feed.hidden, false);
  showStatsHint('');
  assert.equal(feed.hidden, true);
});

test('power transitions supersede stale states in the bottom-left feed and stack cleanly with other updates', () => {
  const { feed, notify, texts, tones, advance } = fixture();
  notify('off');
  assert.deepEqual(texts(), ['Power out!']);
  assert.deepEqual(tones(), ['warning']);
  advance(2000);
  notify('on');
  assert.deepEqual(texts(), ['Power Back!']);
  assert.deepEqual(tones(), ['success']);
  advance(2100);
  notify('off');
  notify('activated', 'The Giant');
  notify('milestone', 'Surgery balance');
  assert.deepEqual(texts(), ['Power out!', 'The Giant activated.', 'Surgery balance unlocked.']);
  advance(5000);
  assert.ok(feed.hidden);
  assert.deepEqual(texts(), []);

  const css = fs.readFileSync('app/one/episode-one.css', 'utf8');
  assert.match(css, /#venus-goals:not\(\[hidden\]\),\s*#power-notice:not\(\[hidden\]\)\s*\{[^}]*left:\s*calc\(12px\s*\+\s*env\(safe-area-inset-left,\s*0px\)\)[^}]*top:\s*calc\(74px[^}]*text-align:\s*left/s);
  assert.match(css, /#auction-selection-warning\s*>\s*\.wrong-item-chances\s*\{\s*display:\s*none;\s*\}/);
});

test('notifications anchor cleanly at top-left when #auction-chances sits under the bottom-left minimap', () => {
  const { root, feed, notify } = fixture();
  root.querySelector = sel => sel === '#auction-chances'
    ? { getBoundingClientRect: () => ({ left: 12, right: 280, top: 681, bottom: 688, width: 268, height: 7 }) }
    : null;
  notify('announcement');
  assert.equal(feed.style.top, '0px');
  assert.equal(feed.style.bottom, 'auto');
  assert.equal(feed.style.visibility, '');
});

test('approach requires CUPID motion, and bus and auction updates fire only on entry', () => {
  const source = fs.readFileSync('public/episode-one.js', 'utf8');
  const guard = { state: 'walking', model: { visible: true, position: { x: 12, z: 0 } },
    previousPosition: { x: 12, z: 0 } };
  const events = [];
  const state = { notify: type => events.push(type), idiaPlayer: {}, guards: [guard],
    auctionPanel: { dataset: {} }, cupidEntranceComplete: true };
  const update = vm.runInNewContext(source.slice(source.indexOf('let announcing, boarded;'),
    source.indexOf('function animate()')) + '\nupdateNotices', state);
  const venus = { x: 0, z: 0 };
  update(venus);
  assert.deepEqual(events, []);
  state.idiaPlayer.ride = { type: 'bus', v: 4 };
  state.auctionPanel.dataset.announcing = 'bronze';
  guard.previousPosition.x = 13;
  update(venus);
  update(venus);
  update(venus);
  assert.deepEqual(events, ['announcement', 'bus', 'approaching']);
});

test('behavior coach adapts tips to player habits and suppresses mastered skills', () => {
  const { notify, texts, advance, clear } = fixture();
  let clock = 0;
  let hintsOn = true;
  const coachSource = fs.readFileSync('public/episode-one/behavior-coach.js', 'utf8');
  const createCoach = vm.runInNewContext(coachSource.replace('export ', '') + '\ncreateBehaviorCoach', {});
  const coach = createCoach({ notify, hintsEnabled: () => hintsOn, now: () => clock });

  // 1. Standing still for 7s nudges movement.
  coach.update({ dt: 7, active: true, moved: false });
  assert.match(texts().at(-1), /WASD or arrow keys/);

  // 2. Announcements leave the item name to captions; wrong pickups still explain the penalty.
  coach.onAnnouncement({ name: 'Plaque of a Chief', amount: 12000 });
  assert.match(texts().at(-1), /Restitution FM/);
  assert.doesNotMatch(texts().at(-1), /Plaque of a Chief/);
  coach.onWrongPickup({ chances: 2, announcedName: 'Plaque of a Chief' });
  assert.match(texts().at(-1), /2 chances left/);
  coach.onWrongPickup({ chances: 1, announcedName: 'Plaque of a Chief' });
  assert.match(texts().at(-1), /Final chance/);

  // 3. Long search recommends sprint first, then camera once sprint is mastered.
  clear();
  clock += 13000;
  coach.update({ dt: 22, active: true, moved: true, announcing: true, announcedName: 'Plaque of a Chief' });
  assert.match(texts().at(-1), /Hold Shift to sprint/);

  coach.record('sprint');
  clock += 13000;
  coach.update({ dt: 22, active: true, moved: true, announcing: true, announcedName: 'Plaque of a Chief' });
  assert.match(texts().at(-1), /Press V to switch camera/);

  // 4. Vehicle boarding records skill without duplicating object prompts in notifications; CUPID alerts adapt to context.
  clear();
  coach.onBoardVehicle({ type: 'keke', v: 3 });
  assert.equal(coach.hasSkill('boardVehicle'), true);
  assert.deepEqual(texts(), []);
  coach.onCupidApproach({ riding: true });
  assert.match(texts().at(-1), /stay on the roof/);

  clear();
  coach.onCupidApproach({ riding: false, hasUnlock: true, upgradeActive: false });
  assert.match(texts().at(-1), /on the right/);

  // 6. Disabling hints pauses unsolicited tips while allowing direct unlock alerts.
  clear();
  hintsOn = false;
  clock += 20000;
  coach.update({ dt: 15, active: true, moved: true, nearReadableSign: true, variant: 'Q', distanceFromGate: 220 });
  assert.deepEqual(texts(), []);
  coach.onUpgradeUnlocked('The Giant');
  assert.match(texts().at(-1), /The Giant unlocked/);
});

test('CUPID Bronze collection displays neutral structured top-left notification and auto-clears', () => {
  const { feed, notify, tones, advance } = fixture();
  notify('cupidCollected', { id: 'lot-1', name: 'Queen Mother Head' });

  assert.equal(feed.hidden, false);
  assert.equal(feed.children.length, 1);
  assert.deepEqual(tones(), ['warning']);
  const row = feed.children[0];
  assert.equal(row.dataset.structured, 'true');
  assert.equal(row.children.length, 2);
  assert.equal(row.children[0].textContent, 'COLLECTED BY CUPIDS');
  assert.equal(row.children[1].textContent, 'Queen Mother Head is now in CUPID possession.');
  assert.doesNotMatch(row.text, /rescued|saved|secured|protected/i);

  advance(5000);
  assert.equal(feed.hidden, true);
});

