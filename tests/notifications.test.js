const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

function fixture() {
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
  const api = create(root, () => false);
  const feed = root.children[0];
  return { ...api, feed, power: root.children[1], texts: () => feed.children.map(row => row.text),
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

test('sale uses the bottom-center notice without repeating the amount', () => {
  const { notify, texts, advance, power } = fixture();
  notify('sale', "You've funded 25% of the BBL!");
  assert.equal(power.children[0].text, "You've funded 25% of the BBL!");
  assert.deepEqual(texts(), []);
  advance(3200);
  assert.ok(power.hidden);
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

test('power transitions supersede stale states and dynamic values stay in order', () => {
  const { notify, texts, advance, power } = fixture();
  notify('off');
  assert.equal(power.children[0].text, 'Power out!');
  advance(2000);
  notify('on');
  assert.equal(power.children[0].text, 'Power Back!');
  advance(2100);
  notify('off');
  notify('activated', 'The Giant');
  notify('milestone', 'Surgery balance');
  assert.deepEqual(texts(), ['The Giant activated.', 'Surgery balance unlocked.']);
  assert.equal(power.children.length, 1);
  advance(3200);
  assert.ok(power.hidden);
  advance(1800);
  assert.deepEqual(texts(), []);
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
