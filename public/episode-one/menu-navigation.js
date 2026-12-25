export const PAD_NAV_INITIAL_DELAY_MS = 340;
export const PAD_NAV_REPEAT_MS = 150;
export const PAD_CONFIRM_GUARD_MS = 180;
export const PAD_CLOSE_GUARD_MS = 240;

export function getMenuNow() {
  if (typeof performance !== 'undefined' && typeof performance.now === 'function') {
    return performance.now();
  }
  return Date.now();
}

export function getMenuKeyAction(event, options = {}) {
  if (!event || event.altKey || event.ctrlKey || event.metaKey) return null;
  const horizontal = Boolean(options?.horizontal);
  if (event.key === 'Escape') return 'cancel';
  if (
    event.key === 'ArrowUp' ||
    event.code === 'KeyW' ||
    event.key === 'w' ||
    event.key === 'W' ||
    (horizontal && (event.key === 'ArrowLeft' || event.code === 'KeyA' || event.key === 'a' || event.key === 'A'))
  ) {
    return 'prev';
  }
  if (
    event.key === 'ArrowDown' ||
    event.code === 'KeyS' ||
    event.key === 's' ||
    event.key === 'S' ||
    (horizontal && (event.key === 'ArrowRight' || event.code === 'KeyD' || event.key === 'd' || event.key === 'D'))
  ) {
    return 'next';
  }
  if (event.key === 'Home') return 'first';
  if (event.key === 'End') return 'last';
  if (event.key === 'Enter' || event.key === ' ') return 'confirm';
  return null;
}

export function createMenuAudio(getEffectsLevel) {
  let uiAudioCtx = null;

  function resolveLevel() {
    try {
      const value = typeof getEffectsLevel === 'function' ? getEffectsLevel() : 1;
      return typeof value === 'number' && Number.isFinite(value) ? value : 1;
    } catch {
      return 1;
    }
  }

  function ensureUiAudio() {
    const AudioCtx = typeof AudioContext !== 'undefined'
      ? AudioContext
      : (typeof window !== 'undefined' ? window.webkitAudioContext : undefined);
    if (!AudioCtx) return null;
    try {
      uiAudioCtx ??= new AudioCtx();
      if (uiAudioCtx.state !== 'running') {
        void uiAudioCtx.resume?.().catch(() => {});
      }
      return uiAudioCtx;
    } catch {
      return null;
    }
  }

  function playNavigate() {
    const level = resolveLevel();
    if (!level) return;
    const ctx = ensureUiAudio();
    if (!ctx) return;
    try {
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(420, now);
      osc.frequency.exponentialRampToValueAtTime(510, now + 0.038);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(0.042 * level, now + 0.006);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.046);
      osc.connect(gain).connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.05);
    } catch { /* Keep navigation usable when audio is unavailable. */ }
  }

  function playConfirm() {
    const level = resolveLevel();
    if (!level) return;
    const ctx = ensureUiAudio();
    if (!ctx) return;
    try {
      const now = ctx.currentTime;
      const notes = [
        { freq: 587.33, start: 0, dur: 0.068, amp: 0.052 },
        { freq: 880, start: 0.042, dur: 0.095, amp: 0.044 },
      ];
      for (const note of notes) {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(note.freq, now + note.start);
        gain.gain.setValueAtTime(0.0001, now + note.start);
        gain.gain.linearRampToValueAtTime(note.amp * level, now + note.start + 0.006);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + note.start + note.dur);
        osc.connect(gain).connect(ctx.destination);
        osc.start(now + note.start);
        osc.stop(now + note.start + note.dur + 0.008);
      }
    } catch { /* Keep actions usable when audio is unavailable. */ }
  }

  function close() {
    if (!uiAudioCtx) return;
    const ctx = uiAudioCtx;
    uiAudioCtx = null;
    try {
      void ctx.close?.().catch?.(() => {});
    } catch { /* ignore */ }
  }

  return { playNavigate, playConfirm, close };
}

export function readConnectedGamepad() {
  if (typeof navigator === 'undefined' || typeof navigator.getGamepads !== 'function') return null;
  try {
    const pads = navigator.getGamepads() || [];
    for (let i = 0; i < pads.length; i++) {
      const p = pads[i];
      if (p && p.connected) return p;
    }
  } catch { /* ignore */ }
  return null;
}

export function createGamepadMenuPoller(options = {}) {
  const {
    isActive = () => true,
    isBlocked = () => false,
    onNavigate,
    onConfirm,
    onCancel,
    horizontal = false,
    confirmGuardMs = PAD_CONFIRM_GUARD_MS,
    closeGuardMs = PAD_CLOSE_GUARD_MS,
  } = options;

  let padRaf = null;
  let running = false;
  let activeSince = 0;
  let wasBlocked = false;
  let prevPadButtons = new Map();
  let padNavDir = 0;
  let padNavNextAt = 0;

  function seed() {
    prevPadButtons = new Map();
    const pad = readConnectedGamepad();
    if (pad?.buttons) {
      for (const idx of [0, 1, 9, 12, 13, 14, 15]) {
        prevPadButtons.set(idx, Boolean(pad.buttons[idx]?.pressed));
      }
    }
    padNavDir = 0;
    padNavNextAt = 0;
  }

  function stop() {
    running = false;
    if (padRaf != null && typeof cancelAnimationFrame === 'function') {
      cancelAnimationFrame(padRaf);
      padRaf = null;
    }
    padNavDir = 0;
    padNavNextAt = 0;
  }

  function poll() {
    padRaf = null;
    if (!running || !isActive()) {
      running = false;
      return;
    }

    if (isBlocked()) {
      wasBlocked = true;
      seed();
      if (running && typeof requestAnimationFrame === 'function') {
        padRaf = requestAnimationFrame(poll);
      }
      return;
    }

    if (wasBlocked) {
      wasBlocked = false;
      activeSince = getMenuNow();
      seed();
    }

    const now = getMenuNow();
    const pad = readConnectedGamepad();
    if (pad) {
      const btn = index => Boolean(pad.buttons?.[index]?.pressed);
      const justPressed = index => {
        const pressed = btn(index);
        const was = prevPadButtons.get(index) || false;
        prevPadButtons.set(index, pressed);
        return pressed && !was;
      };

      const lx = typeof pad.axes?.[0] === 'number' ? pad.axes[0] : 0;
      const ly = typeof pad.axes?.[1] === 'number' ? pad.axes[1] : 0;
      const prevHeld = btn(12) || ly < -0.55 || (horizontal && (btn(14) || lx < -0.55));
      const nextHeld = btn(13) || ly > 0.55 || (horizontal && (btn(15) || lx > 0.55));
      const dir = prevHeld && !nextHeld ? -1 : (nextHeld && !prevHeld ? 1 : 0);

      if (dir !== 0) {
        if (dir !== padNavDir) {
          padNavDir = dir;
          padNavNextAt = now + PAD_NAV_INITIAL_DELAY_MS;
          onNavigate?.(dir);
        } else if (now >= padNavNextAt) {
          padNavNextAt = now + PAD_NAV_REPEAT_MS;
          onNavigate?.(dir);
        }
      } else {
        padNavDir = 0;
        padNavNextAt = 0;
      }

      const confirmPressed = justPressed(0);
      const cancelPressed = justPressed(1) || justPressed(9);

      if (onCancel && cancelPressed && now - activeSince >= closeGuardMs) {
        onCancel();
        if (!running || !isActive()) return;
      } else if (onConfirm && confirmPressed && now - activeSince >= confirmGuardMs) {
        onConfirm();
        if (!running || !isActive()) return;
      }
    }

    if (running && isActive() && typeof requestAnimationFrame === 'function') {
      padRaf = requestAnimationFrame(poll);
    }
  }

  function start() {
    stop();
    running = true;
    activeSince = getMenuNow();
    wasBlocked = false;
    seed();
    if (typeof window !== 'undefined' && typeof requestAnimationFrame === 'function') {
      padRaf = requestAnimationFrame(poll);
    }
  }

  return { start, stop, seed };
}
