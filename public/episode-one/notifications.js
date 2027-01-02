function formatNearby(value) {
  if (value?.riding) return 'A Bronze is below — press Space to hop off and inspect it.';
  return 'A Bronze is nearby — inspect it.';
}

function formatVehicle(value) {
  if (!value || typeof value !== 'object') return "You've boarded a moving bus.";
  const label = value.type === 'keke' ? 'keke' : value.type === 'bus' ? 'bus' : 'vehicle';
  if (value.firstRide && value.moving) return `Riding a moving ${label} — stay above CUPIDs, press Space to hop off.`;
  if (value.moving) return `Boarded a moving ${label} — jump off near a Bronze head with Space.`;
  return `On a parked ${label} roof — press Space to drop down or hop onto traffic.`;
}

function formatApproaching(value) {
  if (!value || typeof value !== 'object') return 'CUPIDs are approaching.';
  if (value.riding) return 'CUPID below — stay on the roof until they pass.';
  if (value.hasUnlock && !value.upgradeActive) return 'CUPID closing in — activate your unlocked power-up on the right (1–3).';
  if (value.idle) return 'CUPID approaching — move with WASD/arrows or hold Shift to sprint.';
  if (value.nearVehicle) return 'CUPID nearby — press G near a reachable roof edge to climb.';
  if (value.variant === 'Q' && value.canDoubleHop) return 'CUPID ahead — double-tap Space mid-air to flip right over them.';
  if (value.canSprint) return 'CUPIDs approaching — hold Shift to sprint away.';
  return 'CUPIDs closing in — weave wide or jump onto a passing vehicle.';
}

const messages = {
  announcement: ['info', 'Restitution FM has announced a new Bronze. Look for the yellow tag.', 8000],
  marked: ['info', name => name ? `${name} location marked.` : 'Bronze location marked.', 8000],
  bronzeStarMarked: ['success', name => name ? `Location marked — ${name}.` : 'Location marked.', 0],
  bronzeStarUnmarked: ['info', name => name ? `Location unmarked — ${name}.` : 'Location unmarked.', 0],
  nearby: ['info', formatNearby, 0],
  validSelection: ['success', 'Valid RB² collected.', 0, 2400],
  salon: ['info', 'Just passed by Super weaving hair salon', 5000],
  sale: ['success', text => text],
  highValueCollected: ['success', { title: 'HIGH-VALUE RB² ACQUIRED', body: 'Motorcycle extraction en route' }, 0, 3200],
  extractionEnRoute: ['info', 'EXTRACTION EN ROUTE', 0, 2400],
  extractionPending: ['warning', 'Complete current extraction first.', 2200, 2200],
  extractionSuccessful: ['success', 'EXTRACTION SUCCESSFUL', 0, 2400],
  highValueBusDenied: ['warning', 'Regular bus transfer denied — special extraction required.', 0, 2700],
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
  cupidCollected: ['warning', value => {
    const name = typeof value === 'string'
      ? value
      : (value && typeof value === 'object' ? value.name : '');
    return {
      title: 'COLLECTED BY CUPIDS',
      body: `${name || 'Bronze'} is now in CUPID possession.`,
    };
  }, 0],
  beneficiaryFunded: ['success', value => {
    const raw = typeof value === 'string'
      ? value
      : (value && typeof value === 'object' ? (value.displayName || value.name || '') : '');
    const trimmed = String(raw).trim();
    const label = !trimmed ? 'SB²' : trimmed.toUpperCase() === 'VENUS' ? 'Venus' : trimmed;
    return {
      title: 'BBL FUNDED',
      body: `${label}'s BBL is fully funded.`,
    };
  }, 0],
};

const SUPERSEDE_TYPES = new Set([
  'sale',
  'highValueCollected',
  'highValueBusDenied',
  'milestone',
  'wrong',
  'announcement',
  'marked',
  'bronzeStarMarked',
  'bronzeStarUnmarked',
  'nearby',
  'validSelection',
  'activated',
  'expiring',
  'unlock',
  'replenished',
  'cupidCollected',
]);

export function createNotifications(root, reduced, reminder = null, label = text => text) {
  const feed = document.createElement('div');
  feed.className = 'game-notices';
  feed.setAttribute('role', 'log');
  feed.setAttribute('aria-label', 'Gameplay updates');
  feed.hidden = true;
  root.append(feed);
  if (reminder) feed.append(reminder);

  const active = [];
  const cooldowns = new Map();
  const pendingQueue = [];
  let queueTimer = null;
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
        : '#episode-stats, #game-population, #roster-list.roster-expanded, #idia-directions, #powerups-hud, #controls-container, #restitution-radio-hud, [data-auction-caption], .auction-item, .venus-fund, .game-disclaimer'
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

  function refreshLayout() {
    const visible = active.length > 0 || Boolean(statsHint) || Boolean(reminder && !reminder.hidden);
    if (visible && feed.hidden) layoutTimer = setInterval(layout, 250);
    feed.hidden = !visible;
    if (visible) layout();
    else clearInterval(layoutTimer);
  }

  function remove(item) {
    clearTimeout(item.timer);
    item.row.remove();
    active.splice(active.indexOf(item), 1);
    refreshLayout();
  }

  function clear() {
    clearTimeout(queueTimer);
    queueTimer = null;
    pendingQueue.length = 0;
    showStatsHint('');
    for (const item of [...active]) remove(item);
    cooldowns.clear();
  }

  function showStatsHint(text) {
    text = label(text);
    if (statsHint?.textContent === text || (!statsHint && !text)) return;
    statsHint?.remove();
    statsHint = null;
    if (!text) {
      refreshLayout();
      return;
    }
    statsHint = document.createElement('div');
    statsHint.dataset.statsHint = '';
    statsHint.textContent = text;
    feed.append(statsHint);
    refreshLayout();
  }

  function notify(type, value) {
    let tone, payload, text, title = '', body = '', cooldown, cooldownKey = type, duration = 5000;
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
      duration = entry[3] ?? duration;
      payload = typeof message === 'function' ? message(value) : message;
      if (payload && typeof payload === 'object') {
        title = typeof payload.title === 'string' ? payload.title : '';
        body = typeof payload.body === 'string' ? payload.body : '';
        text = title && body ? `${title}\n${body}` : (title || body);
      } else {
        text = payload;
      }
    }
    if (!text) return;
    text = label(text);
    body = label(body);
    if (type === 'on' || type === 'off') {
      for (const existing of [...active]) {
        if (existing.type === 'on' || existing.type === 'off') remove(existing);
      }
    } else if (type === 'bronzeStarMarked' || type === 'bronzeStarUnmarked') {
      for (const existing of [...active]) {
        if (existing.type === 'bronzeStarMarked' || existing.type === 'bronzeStarUnmarked') remove(existing);
      }
    } else if (type === 'extractionSuccessful') {
      for (const existing of [...active]) {
        if (existing.type === 'highValueCollected' || existing.type === 'extractionEnRoute' ||
            existing.type === 'extractionSuccessful') remove(existing);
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
    if (title && body) {
      row.dataset.structured = 'true';
      const titleEl = document.createElement('div');
      titleEl.className = 'game-notice-title';
      titleEl.textContent = title;
      const bodyEl = document.createElement('div');
      bodyEl.className = 'game-notice-body';
      bodyEl.textContent = body;
      row.append(titleEl);
      row.append(bodyEl);
      row.text = text;
    } else {
      row.append(text);
    }
    if (cooldown) cooldowns.set(cooldownKey, now + cooldown);
    const item = { row, text, type: cooldownKey, rank };
    active.push(item);
    feed.toggleAttribute('data-reduced', reduced());
    feed.append(row);
    refreshLayout();
    item.timer = setTimeout(() => remove(item), duration);
  }

  function pumpQueue() {
    if (queueTimer !== null || !pendingQueue.length) return;
    const next = pendingQueue.shift();
    notify(next.type, next.value);
    next.onShow?.(next.value);
    if (pendingQueue.length) {
      const delay = reduced() ? Math.min(next.delayMs, 650) : next.delayMs;
      queueTimer = setTimeout(() => {
        queueTimer = null;
        pumpQueue();
      }, delay);
    }
  }

  function enqueue(type, values, { delayMs = 1850, onShow } = {}) {
    if (!Array.isArray(values) || !values.length) return;
    for (const value of values) {
      pendingQueue.push({ type, value, delayMs, onShow });
    }
    pumpQueue();
  }

  return { notify, enqueue, clear, showStatsHint, refreshLayout };
}
