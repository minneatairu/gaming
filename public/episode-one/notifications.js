function formatAnnouncement(value) {
  if (!value || typeof value !== 'object') return 'Auctioneer has announced a new Bronze.';
  const { name, price, first, hadWrongPick } = value;
  if (!name) return 'Auctioneer has announced a new Bronze.';
  if (first) return `Auctioneer called "${name}" — find the gold sphere tagged in yellow.`;
  const priced = price ? `${name} (${price})` : name;
  if (hadWrongPick) return `New lot: ${priced}. Check the yellow tag before stepping in.`;
  return `New lot announced: ${priced}.`;
}

function formatNearby(value) {
  if (!value || typeof value !== 'object') return 'Target Bronze nearby.';
  const name = value.name || 'Target Bronze';
  if (value.riding) return `${name} is below — press Space to hop off and collect it.`;
  return `${name} is nearby — walk into the gold sphere to collect it.`;
}

function formatVehicle(value) {
  if (!value || typeof value !== 'object') return "You've boarded a moving bus.";
  const label = value.type === 'keke' ? 'keke' : value.type === 'bus' ? 'bus' : 'vehicle';
  if (value.firstRide && value.moving) return `Riding a moving ${label} — stay above CUPIDs, press Space to hop off.`;
  if (value.moving) return `Boarded a moving ${label} — jump off near a gold sphere with Space.`;
  return `On a parked ${label} roof — press Space to drop down or hop onto traffic.`;
}

function formatApproaching(value) {
  if (!value || typeof value !== 'object') return 'CUPIDs are approaching.';
  if (value.riding) return 'CUPID below — stay on the roof until they pass.';
  if (value.hasUnlock && !value.upgradeActive) return 'CUPID closing in — activate your unlocked power-up from the bottom bar (1–3).';
  if (value.idle) return 'CUPID approaching — move with WASD/arrows or hold Shift to sprint.';
  if (value.nearVehicle) return 'CUPID nearby — press Space to jump onto a vehicle roof.';
  if (value.variant === 'Q' && value.canDoubleHop) return 'CUPID ahead — double-tap Space mid-air to flip right over them.';
  if (value.canSprint) return 'CUPIDs approaching — hold Shift to sprint away.';
  return 'CUPIDs closing in — weave wide or jump onto a passing vehicle.';
}

const messages = {
  announcement: ['info', formatAnnouncement, 8000],
  nearby: ['info', formatNearby, 10000],
  salon: ['info', 'Just passed by Super weaving hair salon', 5000],
  milestone: ['success', name => name + ' unlocked.'],
  unlock: ['success', text => text, 6000],
  approaching: ['warning', formatApproaching, 18000],
  encircled: ['warning', value => value?.variant === 'Q'
    ? 'Ring around Venus! Press Space to leap out of the CUPID circle.'
    : 'Ring around Venus! Press Space + move to jump out of the CUPID circle.', 12000],
  escapedRing: ['success', 'Jumped free of the CUPID circle!', 16000],
  wrong: ['warning', text => text],
  activated: ['success', name => name + ' activated.'],
  expiring: ['warning', name => name + ' wearing off.'],
  bus: ['info', formatVehicle, 10000],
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
    const obstacles = root.querySelectorAll(decision ? '#fund-decision .prologue-page > *' : '#power-notice p, #roster-list.roster-expanded, #idia-directions, #powerups-hud, #episode-stats, [data-auction-caption], .auction-item, .venus-fund, .game-disclaimer, #game-traffic, #game-population');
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
    let tone, text, cooldown, cooldownKey = type, duration = 5000;
    if (type === 'tip') {
      if (!value?.text) return;
      tone = value.tone || 'tip';
      text = value.text;
      cooldown = value.cooldown ?? 25000;
      cooldownKey = value.key ? `tip:${value.key}` : `tip:${text}`;
      duration = value.duration ?? 6500;
    } else {
      const entry = messages[type];
      if (!entry) return;
      let message;
      [tone, message, cooldown] = entry;
      text = typeof message === 'function' ? message(value) : message;
    }
    const now = performance.now();
    if (now < cooldowns.get(cooldownKey) || active.some(item => item.text === text)) return;
    const rank = { tip: 0, info: 0, success: 1, warning: 2 }[tone] ?? 0;
    if (active.length === 3) {
      const lowest = active.reduce((a, b) => a.rank <= b.rank ? a : b);
      if (lowest.rank > rank) return;
      remove(lowest);
    }
    const row = document.createElement('div');
    row.dataset.tone = tone;
    row.append(text);
    if (cooldown) cooldowns.set(cooldownKey, now + cooldown);
    const item = { row, text, type: cooldownKey, rank };
    if (feed.hidden) layoutTimer = setInterval(layout, 250);
    active.push(item);
    feed.hidden = false;
    feed.toggleAttribute('data-reduced', reduced());
    feed.append(row);
    layout();
    item.timer = setTimeout(() => remove(item), duration);
  }
  return { notify, clear, showStatsHint };
}
