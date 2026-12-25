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
  if (value.hasUnlock && !value.upgradeActive) return 'CUPID closing in — activate your unlocked power-up on the right (1–3).';
  if (value.idle) return 'CUPID approaching — move with WASD/arrows or hold Shift to sprint.';
  if (value.nearVehicle) return 'CUPID nearby — press Space to jump onto a vehicle roof.';
  if (value.variant === 'Q' && value.canDoubleHop) return 'CUPID ahead — double-tap Space mid-air to flip right over them.';
  if (value.canSprint) return 'CUPIDs approaching — hold Shift to sprint away.';
  return 'CUPIDs closing in — weave wide or jump onto a passing vehicle.';
}

const messages = {
  announcement: ['info', formatAnnouncement, 8000],
  marked: ['info', name => name ? `${name} location marked.` : 'Bronze location marked.', 8000],
  nearby: ['info', formatNearby, 10000],
  salon: ['info', 'Just passed by Super weaving hair salon', 5000],
  sale: ['success', text => text],
  on: ['success', 'Power Back!'],
  off: ['warning', 'Power out!'],
  milestone: ['success', name => name + ' unlocked.'],
  unlock: ['success', text => text, 6000],
  replenished: ['success', name => `${name} replenished.`, 6000],
  approaching: ['warning', formatApproaching, 18000],
  encircled: ['warning', value => value?.variant === 'Q'
    ? 'Ring around Venus! Press Space to leap out of the CUPID circle.'
    : 'Ring around Venus! Press Space + move to jump out of the CUPID circle.', 12000],
  guardingItem: ['warning', value => value?.variant === 'Q'
    ? 'CUPIDs are blocking a Bronze! Press Space to leap over them.'
    : 'CUPIDs are blocking a Bronze! Press Space + move to jump over them.', 14000],
  escapedRing: ['success', 'Jumped free of the CUPID circle!', 16000],
  breachedRing: ['success', 'Leapt right past the CUPID blockade!', 16000],
  wrong: ['warning', text => text],
  activated: ['success', name => name + ' activated.'],
  expiring: ['warning', name => name + ' wearing off.'],
  bus: ['info', formatVehicle, 10000],
  claimed: ['warning', 'Bronze claimed by another player.'],
};

const SUPERSEDE_TYPES = new Set([
  'sale',
  'milestone',
  'wrong',
  'announcement',
  'marked',
  'nearby',
  'activated',
  'expiring',
  'unlock',
  'replenished',
]);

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
  let statsHint;

  // Recheck only while visible, anchoring directly below the top-left health bar
  // and keeping clear of the bottom-left minimap and other HUD panels.
  function layout() {
    // A funded sale can open the decision dialog in the same React commit.
    const decision = root.querySelector('#fund-decision[open]');
    const inspection = root.querySelector('#scene-inspection[open]');
    const reading = root.querySelector('#street-reading[open]');
    const host = reading || inspection || decision || root;
    if (feed.parentElement !== host) host.append(feed);
    const pad = 10;
    const { left, right, height } = feed.getBoundingClientRect();
    const padTop = parseFloat(getComputedStyle(feed).getPropertyValue('padding-top')) || 12;
    let top = padTop;
    const healthBar = !decision ? root.querySelector('#auction-chances') : null;
    const healthBox = healthBar?.getBoundingClientRect?.();
    if (healthBox && healthBox.width > 0 && healthBox.height > 0 && healthBox.bottom < innerHeight * 0.45) {
      top = Math.max(top, healthBox.bottom + pad);
    }
    const obstacles = root.querySelectorAll(
      decision
        ? '#fund-decision .prologue-page > *'
        : '#episode-stats, #game-population, #roster-list.roster-expanded, #idia-directions, #powerups-hud, #mission-guidance, #controls-container, #restitution-radio-hud, [data-auction-caption], .auction-item, .venus-fund, .game-disclaimer'
    );
    const boxes = Array.from(obstacles, el => el.getBoundingClientRect())
      .filter(b => b.width && b.height && b.left < right + pad && b.right > left - pad);
    let maxBottom = innerHeight - 12;
    for (const box of boxes) {
      if (box.top >= top && box.top - pad < maxBottom) {
        maxBottom = box.top - pad;
      } else if (box.bottom > top && box.bottom < innerHeight * 0.45) {
        top = Math.max(top, box.bottom + pad);
      }
    }
    const contentHeight = Math.max(0, height - padTop);
    feed.style.top = Math.max(0, top - padTop) + 'px';
    feed.style.bottom = 'auto';
    feed.style.visibility = top + contentHeight > maxBottom && maxBottom < innerHeight - 12 ? 'hidden' : '';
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
    if (!text) return;
    if (type === 'on' || type === 'off') {
      for (const existing of [...active]) {
        if (existing.type === 'on' || existing.type === 'off') remove(existing);
      }
    } else if (SUPERSEDE_TYPES.has(type)) {
      for (const existing of [...active]) {
        if (existing.type === type) remove(existing);
      }
    }
    const now = performance.now();
    if (now < cooldowns.get(cooldownKey) || active.some(item => item.text === text)) return;
    const rank = { tip: 0, info: 0, success: 1, warning: 2 }[tone] ?? 0;
    if (active.length >= 3) {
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
