const milestones = { walker: 100, mother: 300 };
const names = { B: 'Biped', Q: 'Quadruped', walker: 'The Giant', mother: 'The Chameleon', odeshi: 'The Invisible' };
const powerupOrder = ['walker', 'mother', 'odeshi'];
const hotkeys = { Digit1: 'walker', Digit2: 'mother', Digit3: 'odeshi' };
// Standard Gamepad buttons: LB (4) -> Slot 1, RB (5) -> Slot 2, Y/Triangle (3) -> Slot 3.
const gamepadBindings = [
  { button: 4, key: 'walker' },
  { button: 5, key: 'mother' },
  { button: 3, key: 'odeshi' },
];
const storageKey = 'bbl.walked.v1';
const DEFAULT_POWERUP_DURATION = 15;
const EXPIRING_WARNING_SECONDS = 3;

function formatTimer(seconds) {
  const whole = Math.max(0, Math.ceil(seconds));
  if (whole >= 60) {
    const mins = Math.floor(whole / 60);
    const secs = whole % 60;
    return `${mins}:${String(secs).padStart(2, '0')}`;
  }
  return `${whole}s`;
}

function clamp01(value) {
  return Math.max(0, Math.min(1, Number(value) || 0));
}

export function createPlayerMenu(player, onChange, syncPause, style, onUnlock, options = {}) {
  const trigger = document.getElementById('players-btn');
  const dialog = document.getElementById('players-dialog');
  const hud = document.getElementById('powerups-hud');
  const status = dialog?.querySelector('[role="status"]');
  const powerupDuration = Math.max(1, Number(options.duration) || DEFAULT_POWERUP_DURATION);
  let distance = 0;
  let embodiment = 'B';
  let current = embodiment;
  let pending = null;
  let pendingKey = null;
  let pendingFromDialog = false;
  let activePowerup = null;
  let expiringPowerup = false;
  const usedPowerups = new Set();
  const newlyUnlocked = new Set();
  const prevGamepadPressed = new Map();
  const prevSlotStates = new Map();
  let inputMode = 'keyboard';
  let previewTimeout = null;
  let lastRenderKey = '';

  try {
    distance = Math.max(0, Math.min(milestones.mother, Number(localStorage.getItem(storageKey)) || 0));
  } catch { /* Private browsing can restrict storage. */ }

  const slots = hud ? [...hud.querySelectorAll('[data-powerup]')] : [];

  function syncVariantFromPlayer() {
    if (player.variant) {
      current = player.variant;
      if (current === 'B' || current === 'Q') embodiment = current;
      if (activePowerup && current !== activePowerup.key) {
        activePowerup = null;
      }
    }
  }

  function getPowerupRuntime(key) {
    const external = options.getPowerupStatus?.(key) ?? player.getPowerupStatus?.(key) ?? null;
    if (external) return external;
    if (activePowerup && activePowerup.key === key) {
      return { remaining: activePowerup.remaining, duration: activePowerup.duration };
    }
    if (usedPowerups.has(key)) {
      return { exhausted: true };
    }
    return null;
  }

  function computeSlotState(key) {
    const limit = milestones[key];
    const locked = !limit || distance < limit;
    const runtime = getPowerupRuntime(key);
    const remaining = Number(runtime?.remaining) || 0;
    const duration = Number(runtime?.duration) || 0;
    const cooldown = Number(runtime?.cooldown) || 0;
    const cooldownDuration = Number(runtime?.cooldownDuration) || 0;
    const isActive = !locked && current === key;
    const isExhausted = !locked && !isActive && Boolean(runtime?.exhausted || cooldown > 0 || usedPowerups.has(key));
    const state = locked ? 'locked' : isActive ? 'active' : isExhausted ? 'exhausted' : 'available';
    return { state, limit, remaining, duration, cooldown, cooldownDuration };
  }

  function canActivateInGameplay() {
    if (!player.active || player.entranceCameraActive) return false;
    if (typeof options.canActivate === 'function') return Boolean(options.canActivate());
    if (dialog?.open) return false;
    return true;
  }

  function closeTooltipPreviews(exceptSlot = null) {
    if (previewTimeout) {
      clearTimeout(previewTimeout);
      previewTimeout = null;
    }
    for (const slot of slots) {
      if (slot !== exceptSlot) slot.removeAttribute?.('data-tooltip-open');
    }
  }

  function previewSlotTooltip(slot) {
    if (!slot) return;
    const alreadyOpen = slot.getAttribute?.('data-tooltip-open') === 'true';
    closeTooltipPreviews();
    if (alreadyOpen) return;
    slot.setAttribute?.('data-tooltip-open', 'true');
    if (typeof setTimeout === 'function') {
      previewTimeout = setTimeout(() => {
        slot.removeAttribute?.('data-tooltip-open');
        previewTimeout = null;
      }, 2400);
    }
  }

  function renderDialog() {
    if (!dialog) return;
    const busy = Boolean(pending) || !player.active || player.entranceCameraActive;
    for (const button of dialog.querySelectorAll('[data-player]')) {
      const key = button.dataset.player;
      if (key === 'B' || key === 'Q') {
        button.hidden = embodiment !== key;
        button.disabled = busy || button.hidden;
        button.setAttribute('aria-pressed', String(current === key));
      }
    }
  }

  function renderHud() {
    if (!hud) return;
    const busy = Boolean(pending) || !player.active || player.entranceCameraActive;
    let hasAvailable = false;
    let stateDigest = `${current}|${Math.floor(distance)}|${busy ? 1 : 0}|${pendingKey || ''}|${inputMode}`;
    const defaultGamepadLabels = ['LB', 'RB', 'Y'];

    slots.forEach((slot, index) => {
      const key = slot.dataset.powerup;
      const hotkey = slot.dataset.hotkey || String(index + 1);
      const gamepadKey = slot.dataset.gamepadKey || defaultGamepadLabels[index] || hotkey;
      const inputLabel = inputMode === 'gamepad' ? gamepadKey : hotkey;
      const { state, limit, remaining, duration, cooldown, cooldownDuration } = computeSlotState(key);
      const prevState = prevSlotStates.get(key);
      if (prevState === 'exhausted' && state === 'available') {
        options.onReplenished?.(names[key] || key, key);
      }
      prevSlotStates.set(key, state);
      if (state === 'available') hasAvailable = true;

      let statusText = 'Locked';
      let timerText = '';
      let progress = 0;

      if (state === 'locked') {
        if (limit) {
          const left = Math.max(1, Math.ceil(limit - distance));
          statusText = `Walk ${left} m more to unlock`;
        } else {
          statusText = 'Locked';
        }
      } else if (state === 'available') {
        statusText = `Ready · Press ${inputLabel}`;
      } else if (state === 'active') {
        if (remaining > 0) {
          timerText = formatTimer(remaining);
          progress = duration > 0 ? clamp01(remaining / duration) : 1;
          statusText = `Active · ${timerText} left`;
        } else {
          statusText = 'Active';
        }
      } else if (state === 'exhausted') {
        if (cooldown > 0) {
          timerText = formatTimer(cooldown);
          progress = cooldownDuration > 0 ? clamp01(1 - cooldown / cooldownDuration) : 0;
          statusText = `Recharging · ${timerText}`;
        } else {
          statusText = 'Used';
        }
      }

      const ariaState = state === 'available' ? `Available (Press ${inputLabel})` : statusText;
      slot.dataset.state = state;
      if (slot.parentElement?.dataset) {
        slot.parentElement.dataset.state = state;
      }
      slot.setAttribute('aria-pressed', String(state === 'active'));
      slot.setAttribute('aria-disabled', String(state !== 'available' || busy));
      slot.setAttribute('aria-label', `${names[key] || key} — ${ariaState}`);
      slot.toggleAttribute?.('data-loading', pendingKey === key);
      slot.toggleAttribute?.('data-newly-unlocked', newlyUnlocked.has(key) && state === 'available');
      slot.toggleAttribute?.('data-has-timer', Boolean(timerText));
      slot.style?.setProperty?.('--powerup-progress', String(progress));

      const timerEl = slot.querySelector?.('[data-powerup-timer]');
      if (timerEl) {
        timerEl.hidden = !timerText;
        if (timerEl.textContent !== timerText) timerEl.textContent = timerText;
      }

      const inputHintEl = slot.parentElement?.querySelector?.('[data-powerup-input]');
      if (inputHintEl && inputHintEl.textContent !== inputLabel) {
        inputHintEl.textContent = inputLabel;
      }

      const tooltipKeyEl = slot.parentElement?.querySelector?.('[data-powerup-tooltip-key]');
      if (tooltipKeyEl && tooltipKeyEl.textContent !== inputLabel) {
        tooltipKeyEl.textContent = inputLabel;
      }

      const statusEl = slot.parentElement?.querySelector?.('[data-powerup-status]');
      if (statusEl && statusEl.textContent !== statusText) {
        statusEl.textContent = statusText;
      }

      stateDigest += `|${key}:${state}:${timerText}:${newlyUnlocked.has(key) ? 1 : 0}`;
    });

    hud.toggleAttribute?.('data-has-unlock', hasAvailable);
    hud.dataset && (hud.dataset.inputMode = inputMode);
    lastRenderKey = stateDigest;
  }

  function render() {
    syncVariantFromPlayer();
    renderDialog();
    renderHud();
  }

  async function expireActivePowerup() {
    if (!activePowerup || expiringPowerup || pending) return;
    const expiredKey = activePowerup.key;
    activePowerup = null;
    usedPowerups.add(expiredKey);
    expiringPowerup = true;
    renderHud();
    try {
      if (player.active && !player.entranceCameraActive && current === expiredKey) {
        await player.switchPlayer(embodiment);
        current = embodiment;
        onChange(embodiment, null, { source: 'expire', key: expiredKey });
        options.onExpire?.(names[expiredKey], expiredKey);
      }
    } catch (error) {
      console.warn('Could not revert expired power-up', error);
    } finally {
      expiringPowerup = false;
      render();
    }
  }

  async function switchTo(key, { source = 'hud', fromDialog = false } = {}) {
    if (pending || expiringPowerup || current === key || !player.active || player.entranceCameraActive) return false;
    if (key !== 'B' && key !== 'Q') {
      if (source === 'hud' && !canActivateInGameplay()) return false;
      const { state } = computeSlotState(key);
      if (state !== 'available') return false;
    }

    const request = new AbortController();
    pending = request;
    pendingKey = key;
    pendingFromDialog = fromDialog;
    render();
    if (fromDialog && status) status.textContent = 'Loading ' + names[key] + '…';

    try {
      await player.switchPlayer(key, request.signal);
    } catch (error) {
      if (!request.signal.aborted) {
        console.warn('Player switch failed', error);
        if (fromDialog && status) status.textContent = 'Could not load this player. Try again.';
      }
      return false;
    } finally {
      if (pending === request) {
        pending = null;
        pendingKey = null;
        pendingFromDialog = false;
        render();
      }
    }

    if (request.signal.aborted) return false;
    current = key;
    if (key === 'B' || key === 'Q') {
      embodiment = key;
      activePowerup = null;
    } else {
      usedPowerups.add(key);
      activePowerup = {
        key,
        remaining: powerupDuration,
        duration: powerupDuration,
        warned: false,
      };
      newlyUnlocked.delete(key);
      closeTooltipPreviews();
    }
    onChange(embodiment, current === embodiment ? null : names[current], { source, key });
    if (fromDialog && status) status.textContent = '';
    render();
    return true;
  }

  function closeProfile() {
    style?.show(false);
    if (pendingFromDialog) {
      pending?.abort();
      pending = null;
      pendingKey = null;
      pendingFromDialog = false;
    }
  }

  // The profile stays mounted inside the unified menu so customization persists across tabs.
  trigger?.addEventListener('click', () => {
    if (status) status.textContent = '';
    render();
    window.dispatchEvent(new CustomEvent('venus-unified-open', { detail: { section: 'PROFILE' } }));
  });
  window.addEventListener('venus-unified-section', event => {
    if (event.detail?.section === 'PROFILE') {
      render();
      style?.show(true);
    } else if (event.detail?.previous === 'PROFILE') closeProfile();
  });
  window.addEventListener('venus-unified-close', closeProfile);

  dialog?.addEventListener('click', async event => {
    const button = event.target?.closest?.('[data-player]');
    if (!button || button.disabled) return;
    const key = button.dataset.player;
    if (key !== 'B' && key !== 'Q') return;
    await switchTo(key, { source: 'dialog', fromDialog: true });
  });

  // Center-right vertical Power-ups HUD interactions (Mouse, Touch, Keyboard Toolbar)
  if (hud) {
    slots.forEach((slot, index) => {
      slot.tabIndex = index === 0 ? 0 : -1;
    });

    hud.addEventListener('click', async event => {
      const slot = event.target?.closest?.('[data-powerup]');
      if (!slot) return;
      const key = slot.dataset.powerup;
      const { state } = computeSlotState(key);
      if (state === 'available') {
        await switchTo(key, { source: 'hud' });
      } else {
        // Allow touch / click inspection of locked, active, or exhausted slots without pausing.
        previewSlotTooltip(slot);
      }
      // Return focus to the game after any pointer click so arrows and Space never stick on HUD buttons.
      if (event.detail > 0) slot.blur?.();
    });

    hud.addEventListener('keydown', event => {
      const slot = event.target?.closest?.('[data-powerup]');
      if (!slot) return;
      const index = slots.indexOf(slot);
      if (index === -1) return;
      const next = {
        ArrowUp: (index + slots.length - 1) % slots.length,
        ArrowDown: (index + 1) % slots.length,
        ArrowLeft: (index + slots.length - 1) % slots.length,
        ArrowRight: (index + 1) % slots.length,
        Home: 0,
        End: slots.length - 1,
      }[event.key];
      if (next !== undefined) {
        event.preventDefault();
        slots.forEach((item, i) => { item.tabIndex = i === next ? 0 : -1; });
        slots[next]?.focus?.();
      }
    });
  }

  // Global keyboard shortcuts (1, 2, 3) during active gameplay
  if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
    window.addEventListener('keydown', event => {
      if (inputMode !== 'keyboard') {
        inputMode = 'keyboard';
        renderHud();
      }
      if (event.repeat || event.ctrlKey || event.metaKey || event.altKey) return;
      const key = hotkeys[event.code];
      if (!key) return;
      if (event.target?.closest?.('input, textarea, select, [contenteditable]')) return;
      if (!canActivateInGameplay()) return;
      const slot = slots.find(item => item.dataset.powerup === key);
      const { state } = computeSlotState(key);
      event.preventDefault();
      if (state === 'available') {
        void switchTo(key, { source: 'hud' });
      } else if (slot) {
        previewSlotTooltip(slot);
      }
    });

    window.addEventListener('gamepadconnected', () => {
      if (inputMode !== 'gamepad') {
        inputMode = 'gamepad';
        renderHud();
      }
    });

    window.addEventListener('pointerdown', event => {
      if (hud && !event.target?.closest?.('#powerups-hud')) {
        closeTooltipPreviews();
      }
    });
  }

  // Controller / Gamepad polling (called from animation frame when gameplay is active)
  function pollGamepad() {
    if (typeof navigator === 'undefined' || typeof navigator.getGamepads !== 'function') return;
    if (!canActivateInGameplay()) return;
    const pads = navigator.getGamepads();
    if (!pads) return;
    for (const pad of pads) {
      if (!pad || !pad.connected || !pad.buttons) continue;
      const hasAnyInput = pad.buttons.some(btn => btn?.pressed) ||
        Boolean(pad.axes?.some(axis => Math.abs(axis) > 0.35));
      if (hasAnyInput && inputMode !== 'gamepad') {
        inputMode = 'gamepad';
        renderHud();
      }
      let prev = prevGamepadPressed.get(pad.index);
      if (!prev) {
        prev = new Set();
        prevGamepadPressed.set(pad.index, prev);
      }
      for (const { button, key } of gamepadBindings) {
        const pressed = Boolean(pad.buttons[button]?.pressed);
        const wasPressed = prev.has(button);
        if (pressed && !wasPressed) {
          prev.add(button);
          const { state } = computeSlotState(key);
          if (state === 'available') {
            void switchTo(key, { source: 'hud' });
          } else {
            const slot = slots.find(item => item.dataset.powerup === key);
            if (slot) previewSlotTooltip(slot);
          }
        } else if (!pressed && wasPressed) {
          prev.delete(button);
        }
      }
    }
  }

  // Initial render so HUD reflects persisted distance immediately on boot.
  render();

  const recordTravel = traveled => {
    if (distance >= milestones.mother) return;
    const previous = distance;
    distance = Math.min(milestones.mother, distance + traveled);
    if (Math.floor(distance) === Math.floor(previous)) return;
    try { localStorage.setItem(storageKey, String(distance)); } catch { /* Session only. */ }
    for (const [key, limit] of Object.entries(milestones)) {
      if (previous < limit && distance >= limit) {
        newlyUnlocked.add(key);
        onUnlock?.(names[key], key);
      }
    }
    renderHud();
  };

  recordTravel.sync = render;
  recordTravel.tick = (dt = 0) => {
    syncVariantFromPlayer();
    if (activePowerup && dt > 0 && canActivateInGameplay() && !pending && !expiringPowerup) {
      activePowerup.remaining = Math.max(0, activePowerup.remaining - dt);
      if (!activePowerup.warned && activePowerup.remaining > 0 && activePowerup.remaining <= EXPIRING_WARNING_SECONDS) {
        activePowerup.warned = true;
        options.onExpiring?.(names[activePowerup.key], activePowerup.key);
      }
      if (activePowerup.remaining <= 0) {
        void expireActivePowerup();
      }
    }
    renderHud();
    pollGamepad();
  };
  recordTravel.activate = key => switchTo(key, { source: 'hud' });
  recordTravel.hasAvailable = () => powerupOrder.some(key => computeSlotState(key).state === 'available');
  recordTravel.getDigest = () => lastRenderKey;

  return recordTravel;
}
