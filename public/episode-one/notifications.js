const messages = {
  announcement: ['info', 'Auctioneer has announced a new Bronze.', 8000],
  nearby: ['info', 'Target Bronze nearby.', 10000],
  collected: ['success', 'Bronze collected.'],
  sale: ['success', amount => 'Sold for ' + amount + '.'],
  milestone: ['success', name => name + ' unlocked.'],
  approaching: ['warning', 'CUPIDs are approaching.', 18000],
  activated: ['success', name => name + ' activated.'],
  expiring: ['warning', name => name + ' wearing off.'],
  off: ['warning', 'NEPA has taken light.'],
  on: ['info', 'UP NEPA!'],
  bus: ['info', "You've boarded a moving bus.", 10000],
  claimed: ['warning', 'Bronze claimed by another player.'],
};

export function createNotifications(root, reduced) {
  const feed = document.createElement('div');
  feed.className = 'game-notices';
  feed.setAttribute('role', 'log');
  feed.setAttribute('aria-label', 'Gameplay updates');
  feed.hidden = true;
  root.append(feed);
  const active = [];
  const cooldowns = new Map();
  let layoutTimer;

  // Recheck only while visible, including when captions, controls or the roster change.
  function layout() {
    // A funded sale can open the decision dialog in the same React commit.
    const decision = root.querySelector('#fund-decision[open]');
    const host = decision || root;
    if (feed.parentElement !== host) host.append(feed);
    const pad = 10;
    const { left, right, height } = feed.getBoundingClientRect();
    let bottom = innerHeight - parseFloat(getComputedStyle(feed).getPropertyValue('padding-bottom'));
    const obstacles = root.querySelectorAll(decision ? '#fund-decision .prologue-page > *' : '#roster-list.roster-expanded, #idia-directions, #episode-stats, [data-auction-caption], .auction-item, .venus-fund, .game-disclaimer, #game-traffic, #game-population');
    const boxes = Array.from(obstacles, el => el.getBoundingClientRect())
      .filter(b => b.width && b.left < right + pad && b.right > left - pad)
      .sort((a, b) => b.bottom - a.bottom);
    for (const box of boxes) {
      if (bottom > box.top - pad && bottom - height < box.bottom + pad) bottom = box.top - pad;
    }
    feed.style.visibility = bottom < height ? 'hidden' : '';
    feed.style.bottom = Math.max(0, innerHeight - bottom) + 'px';
  }

  function remove(item) {
    clearTimeout(item.timer);
    item.row.remove();
    active.splice(active.indexOf(item), 1);
    if (!active.length) {
      feed.hidden = true;
      clearInterval(layoutTimer);
    }
  }

  function clear() {
    for (const item of [...active]) remove(item);
    cooldowns.clear();
  }

  function notify(type, value) {
    const [tone, message, cooldown] = messages[type];
    const text = typeof message === 'function' ? message(value) : message;
    const now = performance.now();
    if (now < cooldowns.get(type) || active.some(item => item.text === text)) return;
    const opposite = type === 'off' ? 'on' : type === 'on' ? 'off' : null;
    const stale = active.find(item => item.type === opposite);
    if (stale) remove(stale);
    const rank = { info: 0, success: 1, warning: 2 }[tone];
    if (active.length === 3) {
      const lowest = active.reduce((a, b) => a.rank <= b.rank ? a : b);
      if (lowest.rank > rank) return;
      remove(lowest);
    }
    const row = document.createElement('div');
    row.dataset.tone = tone;
    row.append(text);
    if (cooldown) cooldowns.set(type, now + cooldown);
    const item = { row, text, type, rank };
    if (!active.length) layoutTimer = setInterval(layout, 250);
    active.push(item);
    feed.hidden = false;
    feed.toggleAttribute('data-reduced', reduced());
    feed.append(row);
    layout();
    item.timer = setTimeout(() => remove(item), 5000);
  }
  return { notify, clear };
}
