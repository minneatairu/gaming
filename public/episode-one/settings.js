import { defaults, readPreferences, savePreferences, volume } from './preferences.js?v=nepa';
import {
  createGamepadMenuPoller,
  createMenuAudio,
  getMenuKeyAction,
} from './menu-navigation.js?v=shared-menu-v1';

const PAUSE_FADE_OUT_MS = 160;

export function setupSettings(settings, apply, pause, callbacks = {}) {
  const dialog = document.getElementById('scene-settings');
  const actions = dialog.querySelector('#pause-actions');
  const options = dialog.querySelector('#settings-options');
  const tabs = [...dialog.querySelectorAll('[role=tab]')];
  const fields = [...dialog.querySelectorAll('input, select')];
  const status = dialog.querySelector('[role=status]');
  const fullscreen = dialog.querySelector('[name=fullscreen]');
  const infoModal = document.getElementById('info-modal');
  const introReplay = document.getElementById('intro-replay');

  const resumeBtn = dialog.querySelector('#resume-game');
  const restartBtn = dialog.querySelector('#restart-chapter');
  const aboutBtn = dialog.querySelector('#pause-about');
  const titleBtn = dialog.querySelector('#return-to-title');
  const pauseOptions = [resumeBtn, restartBtn, aboutBtn, titleBtn].filter(Boolean);

  let returnToPause = false;
  let currentMode = 'pause';
  let selectedIndex = 0;
  let closing = false;
  let closeTimer = null;
  let openRaf = null;

  const menuAudio = createMenuAudio(() => {
    try {
      return typeof volume === 'function' ? volume(settings, 'effects') : 1;
    } catch {
      return 1;
    }
  });

  function prefersReducedMotion() {
    if (settings?.reduced) return true;
    if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
      return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    }
    return false;
  }

  function playNavigateSound() {
    menuAudio.playNavigate();
  }

  function playConfirmSound() {
    menuAudio.playConfirm();
  }

  function isPauseMode() {
    return currentMode === 'pause' && !actions.hidden;
  }

  function setBodyPauseHudHidden(hidden) {
    if (!document?.body) return;
    if (hidden) document.body.setAttribute?.('data-pause-menu', 'open');
    else document.body.removeAttribute?.('data-pause-menu');
  }

  function clearPendingTimers() {
    if (closeTimer !== null) {
      clearTimeout(closeTimer);
      closeTimer = null;
    }
    if (openRaf !== null && typeof cancelAnimationFrame === 'function') {
      cancelAnimationFrame(openRaf);
      openRaf = null;
    }
    closing = false;
  }

  function setSelectedIndex(index, { sound = false, focus = true } = {}) {
    if (!pauseOptions.length) return;
    const next = ((index % pauseOptions.length) + pauseOptions.length) % pauseOptions.length;
    const changed = next !== selectedIndex;
    selectedIndex = next;
    pauseOptions.forEach((button, i) => {
      const active = i === selectedIndex;
      if (active) {
        button.setAttribute?.('data-selected', 'true');
        button.setAttribute?.('aria-current', 'true');
      } else {
        button.removeAttribute?.('data-selected');
        button.removeAttribute?.('aria-current');
      }
    });
    if (sound && changed) {
      playNavigateSound();
    }
    if (focus) {
      pauseOptions[selectedIndex]?.focus?.({ preventScroll: true });
    }
  }

  function moveSelection(delta) {
    if (!pauseOptions.length) return;
    setSelectedIndex(selectedIndex + delta, { sound: true, focus: true });
  }

  function selectTab(index) {
    tabs.forEach((tab, i) => {
      tab.tabIndex = i === index ? 0 : -1;
      tab.setAttribute('aria-selected', String(i === index));
      document.getElementById(tab.getAttribute('aria-controls')).hidden = i !== index;
    });
    tabs[index].focus();
  }
  tabs.forEach((tab, i) => {
    tab.onclick = () => selectTab(i);
    tab.onkeydown = event => {
      const index = { ArrowLeft: i - 1, ArrowRight: i + 1, Home: 0, End: tabs.length - 1 }[event.key];
      if (index === undefined) return;
      event.preventDefault();
      selectTab((index + tabs.length) % tabs.length);
    };
  });

  function refresh() {
    for (const field of fields) {
      const value = settings[field.name];
      if (field.type === 'checkbox') field.checked = value;
      else field.value = value;
      if (field.type === 'range') {
        field.nextElementSibling.value = value + '%';
        field.setAttribute('aria-valuetext', value + '%');
      }
    }
    fullscreen.checked = Boolean(document.fullscreenElement);
    fullscreen.disabled = !document.fullscreenEnabled;
    if (fullscreen.disabled) status.textContent = 'Full screen is unavailable in this browser.';
  }

  async function setFullscreen(enabled) {
    status.textContent = '';
    try {
      if (enabled) await document.documentElement.requestFullscreen();
      else if (document.fullscreenElement) await document.exitFullscreen();
    } catch {
      status.textContent = 'Full screen was blocked by the browser.';
    }
    syncFullscreen();
  }
  function syncFullscreen() {
    settings.fullscreen = fullscreen.checked = Boolean(document.fullscreenElement);
    savePreferences(settings);
  }
  document.addEventListener('fullscreenchange', syncFullscreen);

  globalThis.window?.addEventListener?.('venus-radio-volume-change', () => {
    settings.auctioneer = readPreferences().auctioneer;
    refresh();
  });

  dialog.oninput = ({ target }) => {
    if (target === fullscreen) return;
    settings[target.name] = target.type === 'checkbox' ? target.checked :
      target.type === 'range' ? target.valueAsNumber : target.value;
    if (target.type === 'range') {
      target.nextElementSibling.value = target.value + '%';
      target.setAttribute('aria-valuetext', target.value + '%');
    }
    savePreferences(settings);
    apply(target.name);
  };
  fullscreen.onchange = () => setFullscreen(fullscreen.checked);
  dialog.querySelector('#settings-reset').onclick = () => {
    Object.assign(settings, defaults);
    savePreferences(settings);
    setFullscreen(false);
    refresh();
    apply('reset');
  };

  function finishResume() {
    clearPendingTimers();
    stopGamepadPoll();
    returnToPause = false;
    setBodyPauseHudHidden(false);
    dialog.removeAttribute?.('data-open-state');
    if (dialog.open) dialog.close();
    pause(false);
    callbacks.onPauseClosed?.();
    document.querySelector('.episode-entry-scene')?.focus({ preventScroll: true });
  }

  function resume({ sound = false, immediate = false } = {}) {
    if (closing) return;
    if (sound) playConfirmSound();
    stopGamepadPoll();
    setBodyPauseHudHidden(false);
    const shouldAnimate =
      !immediate &&
      isPauseMode() &&
      dialog.open &&
      !prefersReducedMotion() &&
      typeof window !== 'undefined' &&
      typeof window.requestAnimationFrame === 'function' &&
      typeof setTimeout === 'function';

    if (shouldAnimate) {
      closing = true;
      dialog.setAttribute?.('data-open-state', 'closing');
      closeTimer = setTimeout(() => {
        closeTimer = null;
        finishResume();
      }, PAUSE_FADE_OUT_MS);
      return;
    }
    finishResume();
  }

  function triggerOption(index, { sound = true } = {}) {
    const target = pauseOptions[index];
    if (!target || closing) return;
    setSelectedIndex(index, { sound: false, focus: false });
    if (target === resumeBtn) {
      resume({ sound });
      return;
    }
    if (sound) playConfirmSound();
    clearPendingTimers();
    stopGamepadPoll();
    setBodyPauseHudHidden(false);
    dialog.removeAttribute?.('data-open-state');
    if (target === restartBtn) {
      returnToPause = false;
      dialog.close();
      callbacks.onRestartChapter?.();
    } else if (target === aboutBtn) {
      returnToPause = true;
      // Keep gameplay paused while transitioning from Pause Menu to About.
      dialog.close();
      callbacks.onOpenAbout?.();
    } else if (target === titleBtn) {
      returnToPause = false;
      dialog.close();
      callbacks.onReturnToTitle?.();
    }
  }

  const gamepadPoller = createGamepadMenuPoller({
    isActive: () => Boolean(dialog.open && isPauseMode() && !closing),
    onNavigate: delta => moveSelection(delta),
    onConfirm: () => triggerOption(selectedIndex, { sound: true }),
    onCancel: () => resume({ sound: true }),
  });

  function stopGamepadPoll() {
    gamepadPoller.stop();
  }

  function startGamepadPoll() {
    gamepadPoller.start();
  }

  function show(editing, focusSelector) {
    clearPendingTimers();
    currentMode = editing ? 'settings' : 'pause';
    pause(true);
    actions.hidden = editing;
    options.hidden = !editing;
    dialog.setAttribute?.('data-mode', currentMode);
    if (editing) {
      dialog.setAttribute?.('data-panel-surface', 'glass');
      dialog.removeAttribute?.('data-open-state');
      setBodyPauseHudHidden(false);
      stopGamepadPoll();
    } else {
      dialog.removeAttribute?.('data-panel-surface');
      setBodyPauseHudHidden(true);
    }
    dialog.querySelector('h2').textContent = editing ? 'Settings' : 'PAUSED';
    if (!dialog.open) dialog.showModal();
    refresh();

    if (editing) {
      if (focusSelector) dialog.querySelector(focusSelector)?.focus({ preventScroll: true });
      else dialog.querySelector('[aria-selected=true]')?.focus();
      return;
    }

    const focusTarget = focusSelector ? dialog.querySelector(focusSelector) : null;
    const initialIndex = focusTarget ? Math.max(0, pauseOptions.indexOf(focusTarget)) : 0;
    setSelectedIndex(initialIndex, { sound: false, focus: true });

    if (!prefersReducedMotion() && typeof window !== 'undefined' && typeof requestAnimationFrame === 'function') {
      dialog.setAttribute?.('data-open-state', 'opening');
      openRaf = requestAnimationFrame(() => {
        openRaf = null;
        if (dialog.open && isPauseMode() && !closing) {
          dialog.setAttribute?.('data-open-state', 'open');
        }
      });
    } else {
      dialog.setAttribute?.('data-open-state', 'open');
    }

    startGamepadPoll();
  }

  function reopenPauseMenu() {
    if (!returnToPause) return;
    if (infoModal?.open || introReplay?.open) return;
    returnToPause = false;
    show(false, '#pause-about');
  }
  infoModal?.addEventListener('close', reopenPauseMenu);
  introReplay?.addEventListener('close', reopenPauseMenu);

  dialog.oncancel = event => {
    event.preventDefault();
    resume({ sound: isPauseMode() });
  };

  dialog.addEventListener?.('keydown', event => {
    if (!dialog.open || !isPauseMode() || closing) return;
    const action = getMenuKeyAction(event);
    if (!action) return;
    event.preventDefault();
    event.stopPropagation();
    if (action === 'cancel') {
      if (!event.repeat) resume({ sound: true });
    } else if (action === 'prev') {
      moveSelection(-1);
    } else if (action === 'next') {
      moveSelection(1);
    } else if (action === 'first') {
      setSelectedIndex(0, { sound: true, focus: true });
    } else if (action === 'last') {
      setSelectedIndex(pauseOptions.length - 1, { sound: true, focus: true });
    } else if (action === 'confirm') {
      if (!event.repeat) triggerOption(selectedIndex, { sound: true });
    }
  });

  pauseOptions.forEach((button, index) => {
    button.addEventListener?.('pointerenter', event => {
      if (!dialog.open || !isPauseMode() || closing) return;
      if (event.pointerType === 'touch') return;
      setSelectedIndex(index, { sound: true, focus: true });
    });
    button.addEventListener?.('focus', () => {
      if (!dialog.open || !isPauseMode() || closing) return;
      if (index !== selectedIndex) {
        setSelectedIndex(index, { sound: false, focus: false });
      }
    });
    button.onclick = () => triggerOption(index, { sound: true });
  });

  dialog.querySelector('#settings-back').onclick = () => resume({ sound: false, immediate: true });
  document.getElementById('settings-btn').onclick = () => show(true);
  document.getElementById('pause-play-btn').onclick = () => show(false);
  apply('init');

  return {
    openPause: focusSelector => show(false, focusSelector),
    openSettings: () => show(true),
    resume,
    isPauseOpen: () => Boolean(dialog.open && isPauseMode()),
  };
}
