const TIP_GAP_MS = 12000;
const FOLLOW_UP_GAP_MS = 4200;

function formatPrice(lot) {
  if (!lot) return '';
  if (typeof lot.price === 'string' && lot.price) return lot.price;
  if (typeof lot.amount === 'number' && Number.isFinite(lot.amount)) {
    return '$' + Math.round(lot.amount).toLocaleString('en-US');
  }
  return '';
}

export function createBehaviorCoach({ notify, hintsEnabled = () => true, now = () => performance.now() }) {
  const skills = new Set();
  const shown = new Set();
  let idleTime = 0;
  let walkedTime = 0;
  let noAuctionTime = 0;
  let searchTime = 0;
  let quadTime = 0;
  let lastTipAt = -Infinity;
  let announcedLot = null;
  let announcedCount = 0;
  let collectedCount = 0;
  let wrongPicks = 0;
  let pendingFollowUp = null;

  function record(skill) {
    if (!skill) return;
    skills.add(skill);
    if (skill === 'move') idleTime = 0;
    if (skill === 'playAuction') noAuctionTime = 0;
  }

  function suggest(key, text, { once = true, cooldown = 35000, gap = TIP_GAP_MS, tone = 'tip' } = {}) {
    if (!hintsEnabled()) return false;
    if (once && shown.has(key)) return false;
    const t = now();
    if (t - lastTipAt < gap) return false;
    lastTipAt = t;
    if (once) shown.add(key);
    notify('tip', { key, text, tone, cooldown, duration: 6500 });
    return true;
  }

  function onAnnouncement(lot) {
    record('playAuction');
    announcedLot = lot || null;
    announcedCount += 1;
    searchTime = 0;
    const name = lot?.name;
    const price = formatPrice(lot);
    notify('announcement', name ? {
      name,
      price,
      first: announcedCount === 1,
      hadWrongPick: wrongPicks > 0,
    } : undefined);
  }

  function onNearby(lot, riding = false) {
    searchTime = 0;
    const target = lot || announcedLot;
    notify('nearby', target?.name || riding ? { name: target?.name, riding } : undefined);
  }

  function onBoardVehicle(ride) {
    if (!ride) return;
    const firstRide = !skills.has('boardVehicle');
    record('boardVehicle');
    notify('bus', {
      type: ride.type || 'vehicle',
      moving: (ride.v || 0) > 0.05,
      firstRide,
    });
  }

  function onCupidApproach({ riding = false, idle = false, hasUnlock = false, upgradeActive = false, nearVehicle = false, variant = 'B' } = {}) {
    notify('approaching', {
      riding,
      idle,
      hasUnlock,
      upgradeActive,
      nearVehicle: nearVehicle && !skills.has('boardVehicle'),
      variant,
      canSprint: !skills.has('sprint'),
      canDoubleHop: variant === 'Q' && !skills.has('doubleHop'),
    });
  }

  function onCupidEncircle({ variant = 'B' } = {}) {
    notify('encircled', { variant });
  }

  function onRingEscape({ method = 'jump' } = {}) {
    if (method === 'jump') {
      record('jump');
      notify('escapedRing');
    }
  }

  function onWrongPickup({ chances, announcedName } = {}) {
    wrongPicks += 1;
    const target = announcedName || announcedLot?.name;
    if (chances === 1) {
      notify('wrong', 'Final chance — replay the Auctioneer and match the yellow label before picking up.');
    } else if (chances > 1) {
      notify('wrong', target
        ? `Wrong Bronze — look for "${target}" tagged in yellow. ${chances} chances left.`
        : `Wrong Bronze — match the yellow name announced by the auctioneer. ${chances} chances left.`);
    }
  }

  function onBronzeCollected({ percent = 0, nextTier = '' } = {}) {
    record('collectBronze');
    collectedCount += 1;
    searchTime = 0;
    const at = now() + FOLLOW_UP_GAP_MS;
    if (collectedCount === 1 && !skills.has('openFund')) {
      pendingFollowUp = {
        at,
        key: 'fund-drawer',
        text: 'Open BBL Fund to see which surgery tier your Bronze sale just covered.',
      };
    } else if (collectedCount === 2 && !skills.has('visitCollection')) {
      pendingFollowUp = {
        at,
        key: 'collection-vehicle',
        text: 'Press B anytime to check out the golden-ball collection vehicle.',
      };
    } else if (percent >= 75 && percent < 100) {
      const remaining = Math.max(1, 100 - Math.round(percent));
      pendingFollowUp = {
        at,
        key: 'almost-funded',
        text: nextTier
          ? `${remaining}% left to fund the BBL — next milestone: ${nextTier}.`
          : `${remaining}% left to fund the BBL.`,
      };
    }
  }

  function onUpgradeUnlocked(name) {
    if (!name) return;
    notify('unlock', `${name} unlocked — activate it from the power-ups bar below (or press 1–3).`);
  }

  function onPowerOutage() {
    if (!hintsEnabled() || shown.has('nepa-glow')) return;
    pendingFollowUp = {
      at: now() + 3400,
      key: 'nepa-glow',
      text: 'Power outage on Igùn Street — gold Bronze spheres still glow in the dark.',
    };
  }

  function update({
    dt = 0,
    active = true,
    moved = false,
    riding = false,
    nearVehicle = false,
    nearReadableSign = false,
    announcing = false,
    announcedName = '',
    hasUnlock = false,
    upgradeActive = false,
    variant = 'B',
    distanceFromGate = 0,
  } = {}) {
    if (!active || dt <= 0) return;

    if (moved) {
      record('move');
      walkedTime += dt;
      idleTime = 0;
    } else {
      idleTime += dt;
    }

    if (announcing) {
      searchTime += dt;
      noAuctionTime = 0;
    } else if (!skills.has('playAuction')) {
      noAuctionTime += dt;
    }

    if (variant === 'Q' && !skills.has('doubleHop')) {
      quadTime += dt;
    }

    if (pendingFollowUp && now() >= pendingFollowUp.at) {
      const next = pendingFollowUp;
      pendingFollowUp = null;
      suggest(next.key, next.text, { once: true, gap: 0 });
      return;
    }

    if (!hintsEnabled()) return;

    // 1. Player is standing still right after entering the street.
    if (!skills.has('move') && idleTime >= 7) {
      suggest('first-move', 'Move Venus with WASD or arrow keys — hold Shift to sprint.');
      return;
    }

    // 2. Player has walked around without starting the auctioneer yet.
    if (skills.has('move') && !skills.has('playAuction') && !announcing && noAuctionTime >= 11) {
      suggest('start-auction', 'Press Play in the Auction panel to hear which Bronze to collect.');
      return;
    }

    // 3. Upgrade is unlocked and waiting to be equipped.
    if (hasUnlock && !upgradeActive && !skills.has('equipUpgrade') && walkedTime >= 6) {
      suggest('equip-upgrade', 'You have a power-up ready — activate it from the power-ups bar below (or press 1–3).');
      return;
    }

    // 4. Quadruped Venus mid-air double-hop tip in Chapter 2.
    if (variant === 'Q' && !skills.has('doubleHop') && (skills.has('jump') || quadTime >= 10)) {
      suggest('quad-double-hop', 'Quadruped tip: press Space again in mid-air for a double-hop flip.');
      return;
    }

    // 5. Player has been searching for an announced lot for a while — adapt to unmastered tools.
    if (announcing && searchTime >= 22) {
      const lotLabel = announcedName || announcedLot?.name || 'the announced Bronze';
      if (!skills.has('sprint')) {
        if (suggest('search-sprint', `Still hunting ${lotLabel}? Hold Shift to sprint down Igùn Street.`)) {
          searchTime = 0;
          return;
        }
      } else if (!skills.has('switchCamera')) {
        if (suggest('search-camera', 'Press V to switch camera angles or drag to scan down Igùn Street.')) {
          searchTime = 0;
          return;
        }
      } else if (distanceFromGate >= 120 && !skills.has('useHome')) {
        if (suggest('search-home', 'Lots spawn along the whole street — tap Home on the minimap to sweep from the gate.')) {
          searchTime = 0;
          return;
        }
      } else if (suggest('search-yellow', `Follow the gold sphere with the yellow label to collect ${lotLabel}.`, { once: false, cooldown: 40000 })) {
        searchTime = 0;
        return;
      }
    }

    // 6. Player is right beside a vehicle on foot and hasn't tried hopping onto one yet.
    if (!riding && nearVehicle && !skills.has('boardVehicle') && walkedTime >= 14) {
      suggest('board-vehicle', 'Tip: press Space near any bus or keke to hop onto its roof.');
      return;
    }

    // 7. Player has walked for a stretch without ever holding Shift to sprint.
    if (!skills.has('sprint') && walkedTime >= 16) {
      suggest('try-sprint', 'Tip: hold Shift while moving to run faster down Igùn Street.');
      return;
    }

    // 8. Player passes near a readable sign/poster without having read one yet.
    if (nearReadableSign && !skills.has('readSign')) {
      suggest('read-signs', 'Press R near shop posters or rear windows to read Igùn Street stories.');
      return;
    }

    // 9. Player has traveled far down Igùn Street without trying the minimap Home shortcut.
    if (distanceFromGate >= 180 && !skills.has('useHome')) {
      suggest('minimap-home', 'Far down Igùn Street — tap Home on the minimap anytime to return to the gate.');
    }
  }

  function clear() {
    idleTime = 0;
    noAuctionTime = 0;
    searchTime = 0;
    quadTime = 0;
    pendingFollowUp = null;
  }

  return {
    record,
    update,
    clear,
    onAnnouncement,
    onNearby,
    onBoardVehicle,
    onCupidApproach,
    onCupidEncircle,
    onRingEscape,
    onWrongPickup,
    onBronzeCollected,
    onUpgradeUnlocked,
    onPowerOutage,
    hasSkill: skill => skills.has(skill),
  };
}
