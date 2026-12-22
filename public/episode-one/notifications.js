const messages = {
  announcement: ['info', 'Auctioneer has announced a new Bronze.', 8000],
  nearby: ['info', 'Target Bronze nearby.', 10000],
  salon: ['info', 'Just passed by Super weaving hair salon', 5000],
  milestone: ['success', name => name + ' unlocked.'],
  approaching: ['warning', 'CUPIDs are approaching.', 18000],
  activated: ['success', name => name + ' activated.'],
  expiring: ['warning', name => name + ' wearing off.'],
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
  const power = document.createElement('div');
  power.id = 'power-notice';
  power.setAttribute('role', 'status');
  power.hidden = true;
  root.append(power);
  let powerTimer;
  function clearPower() {
    clearTimeout(powerTimer);
    power.hidden = true;
    power.replaceChildren();
  }

  const active = [];
  const cooldowns = new Map();
  let layoutTimer;
  let statsHint;

  // Recheck only while visible, including when captions, controls or the roster change.
  function layout() {
    // A funded sale can open the decision dialog in the same React commit.
    const decision = root.querySelector('#fund-decision[open]');
    const inspection = root.querySelector('#scene-inspection[open]');
    const reading = root.querySelector('#street-reading[open]');
    const host = reading || inspection || decision || root;
    if (feed.parentElement !== host) host.append(feed);
    const pad = 10;
    const { left, right, height } = feed.getBoundingClientRect();
    let bottom = innerHeight - parseFloat(getComputedStyle(feed).getPropertyValue('padding-bottom'));
    const obstacles = root.querySelectorAll(decision ? '#fund-decision .prologue-page > *' : '#power-notice p, #roster-list.roster-expanded, #idia-directions, #episode-stats, [data-auction-caption], .auction-item, .venus-fund, .game-disclaimer, #game-traffic, #game-population');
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
    if (!active.length && !statsHint) {
      feed.hidden = true;
      clearInterval(layoutTimer);
    }
  }

  function clear() {
    showStatsHint('');
    for (const item of [...active]) remove(item);
    cooldowns.clear();
    clearPower();
  }

  function showStatsHint(text) {
    if (statsHint?.textContent === text || (!statsHint && !text)) return;
    statsHint?.remove();
    statsHint = null;
    if (!text) {
      if (!active.length) {
        feed.hidden = true;
        clearInterval(layoutTimer);
      } else layout();
      return;
    }
    statsHint = document.createElement('div');
    statsHint.dataset.statsHint = '';
    statsHint.textContent = text;
    if (feed.hidden) layoutTimer = setInterval(layout, 250);
    feed.hidden = false;
    feed.append(statsHint);
    layout();
  }

  function notify(type, value) {
    if (type === 'on' || type === 'off' || type === 'sale') {
      clearPower();
      const line = document.createElement('p');
      line.append(type === 'sale' ? value : type === 'on' ? 'Power Back!' : 'Power out!');
      power.hidden = false;
      power.append(line);
      powerTimer = setTimeout(clearPower, 3200);
      return;
    }
    const [tone, message, cooldown] = messages[type];
    const text = typeof message === 'function' ? message(value) : message;
    const now = performance.now();
    if (now < cooldowns.get(type) || active.some(item => item.text === text)) return;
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
    if (feed.hidden) layoutTimer = setInterval(layout, 250);
    active.push(item);
    feed.hidden = false;
    feed.toggleAttribute('data-reduced', reduced());
    feed.append(row);
    layout();
    item.timer = setTimeout(() => remove(item), 5000);
  }
  return { notify, clear, showStatsHint };
}
