// SVG paths share a 24-unit viewBox. Event keys also identify recurring notices.
const icons = {
  announcement: 'M3 10v5h4l13 5V4L7 10H3 M7 15l2 6h4l-2-5',
  nearby: 'M12 22S4 14 4 10a8 8 0 1 1 16 0c0 4-8 12-8 12 M15 10a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
  collected: 'M3 5h3l3 11h10l2-8H7 M10 20h1m6 0h1',
  sale: 'M12 2v20m5-15c-2-3-10-3-10 1 0 5 10 3 10 8 0 4-8 4-10 1',
  milestone: 'M4 13l5 5L21 6',
  warning: 'M12 3 2 21h20L12 3Zm0 6v5m0 3v.3',
  power: 'M14 2 4 14h7l-1 8 10-12h-7Z',
  bus: 'M5 18V5q0-2 7-2t7 2v13H5Zm0-6h14M7 18v3m10-3v3M8 15h1m6 0h1',
};

const messages = {
  announcement: ['announcement', 'info', 'Auctioneer has announced a new Bronze.', 8000],
  nearby: ['nearby', 'info', 'Target Bronze nearby.', 10000],
  collected: ['collected', 'success', 'Bronze collected.'],
  sale: ['sale', 'success', amount => 'Sold for ' + amount + '.'],
  milestone: ['milestone', 'success', name => name + ' unlocked.'],
  approaching: ['warning', 'warning', 'CUPIDs are approaching.', 18000],
  activated: ['power', 'success', name => name + ' activated.'],
  expiring: ['warning', 'warning', name => name + ' wearing off.'],
  off: ['power', 'warning', 'NEPA has taken light.'],
  on: ['power', 'info', 'UP NEPA!'],
  bus: ['bus', 'info', "You've boarded a moving bus.", 10000],
  claimed: ['warning', 'warning', 'Bronze claimed by another player.'],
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
    const [icon, tone, message, cooldown] = messages[type];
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
    row.innerHTML = '<svg aria-hidden="true" viewBox="0 0 24 24"><path d="' + icons[icon] + '"/></svg>';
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
