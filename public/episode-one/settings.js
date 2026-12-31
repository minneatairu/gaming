import { defaults, readPreferences, savePreferences, volume } from './preferences.js?v=night-glare-v1';
import { createGamepadMenuPoller, createMenuAudio, getMenuKeyAction, readConnectedGamepad } from './menu-navigation.js?v=shared-menu-v1';

const SECTIONS = ['MAP', 'PROFILE', 'GUIDE', 'ABOUT', 'SETTINGS'];

export function setupSettings(settings, apply, pause, callbacks = {}) {
  const dialog = document.getElementById('scene-settings');
  const simplePause = document.getElementById('simple-pause-menu');
  const pauseOptions = [...(simplePause?.querySelectorAll('.pause-menu-option') ?? [])];
  const primary = SECTIONS.map(name => dialog.querySelector(`#unified-tab-${name}`));
  const panels = SECTIONS.map(name => dialog.querySelector(`#unified-panel-${name}`));
  const settingTabs = [...dialog.querySelectorAll('.unified-secondary [role="tab"]')];
  const fields = [...dialog.querySelectorAll('#settings-options input, #settings-options select')];
  const status = dialog.querySelector('#panel-Graphics [role="status"]');
  const fullscreen = dialog.querySelector('[name="fullscreen"]');
  const menuAudio = createMenuAudio(() => volume(settings, 'effects'));
  let activeSection = 'MAP';
  let shoulderRaf = null;
  let previousShoulders = [false, false];
  let returnToPause = false;
  let selectedPauseIndex = 0;

  function selectPauseOption(index, { focus = true, sound = false } = {}) {
    if (!pauseOptions.length) return;
    const next = (index + pauseOptions.length) % pauseOptions.length;
    if (sound && next !== selectedPauseIndex) menuAudio.playNavigate();
    selectedPauseIndex = next;
    pauseOptions.forEach((button, i) => {
      if (i === next) {
        button.setAttribute('data-selected', 'true');
        button.setAttribute('aria-current', 'true');
      } else {
        button.removeAttribute('data-selected');
        button.removeAttribute('aria-current');
      }
    });
    if (focus) pauseOptions[next].focus({ preventScroll: true });
  }

  function openPause({ selectAbout = false } = {}) {
    if (!simplePause || dialog.open || simplePause.open || callbacks.isInterventionActive?.()) return;
    returnToPause = false;
    simplePause.showModal();
    pause(true);
    document.body.setAttribute('data-pause-menu', 'open');
    selectPauseOption(selectAbout ? pauseOptions.length - 1 : 0);
    pauseGamepadPoller.start();
  }

  function refresh() {
    for (const field of fields) {
      const value = settings[field.name];
      if (field.type === 'checkbox') field.checked = Boolean(value);
      else if (value !== undefined) field.value = value;
      if (field.type === 'range') {
        field.nextElementSibling.value = `${field.value}%`;
        field.setAttribute('aria-valuetext', `${field.value}%`);
      }
    }
    fullscreen.checked = Boolean(document.fullscreenElement);
    fullscreen.disabled = !document.fullscreenEnabled;
    if (fullscreen.disabled) status.textContent = 'Full screen is unavailable in this browser.';
  }

  function selectSettingsCategory(index, focus = true) {
    const next = (index + settingTabs.length) % settingTabs.length;
    settingTabs.forEach((tab, i) => {
      tab.setAttribute('aria-selected', String(i === next));
      tab.tabIndex = i === next ? 0 : -1;
      dialog.querySelector(`#${tab.getAttribute('aria-controls')}`).hidden = i !== next;
    });
    if (focus) settingTabs[next]?.focus({ preventScroll: true });
  }

  function selectSection(section, { focus = true } = {}) {
    const next = SECTIONS.includes(section) ? section : 'MAP';
    const previous = activeSection;
    activeSection = next;
    dialog.dataset.section = next;
    primary.forEach((tab, index) => {
      const selected = SECTIONS[index] === next;
      tab.setAttribute('aria-selected', String(selected));
      tab.tabIndex = selected ? 0 : -1;
      panels[index].hidden = !selected;
    });
    if (focus) primary[SECTIONS.indexOf(next)]?.focus({ preventScroll: true });
    window.dispatchEvent(new CustomEvent('venus-unified-section', { detail: { section: next, previous } }));
  }

  function openSection(section = 'MAP', { focus = true, fromPause = false } = {}) {
    if (callbacks.isInterventionActive?.()) return;
    if (simplePause?.open) {
      pauseGamepadPoller.stop();
      simplePause.close();
    }
    if (!dialog.open) returnToPause = fromPause;
    if (!dialog.open) {
      dialog.showModal();
      pause(true);
      document.body.setAttribute('data-pause-menu', 'open');
      refresh();
      gamepadPoller.start();
      pollShoulders();
    }
    selectSection(section, { focus });
  }

  function resume({ sound = false } = {}) {
    if (!dialog.open && !simplePause?.open) return;
    if (sound) menuAudio.playConfirm();
    gamepadPoller.stop();
    pauseGamepadPoller.stop();
    if (shoulderRaf !== null) cancelAnimationFrame(shoulderRaf);
    shoulderRaf = null;
    previousShoulders = [false, false];
    document.body.removeAttribute('data-pause-menu');
    if (dialog.open) {
      window.dispatchEvent(new Event('venus-unified-close'));
      dialog.close();
    }
    if (simplePause?.open) simplePause.close();
    returnToPause = false;
    pause(false);
    callbacks.onPauseClosed?.();
    document.querySelector('.episode-entry-scene')?.focus({ preventScroll: true });
  }

  function back({ sound = false } = {}) {
    if (!dialog.open) return;
    if (!returnToPause) { resume({ sound }); return; }
    if (sound) menuAudio.playConfirm();
    gamepadPoller.stop();
    if (shoulderRaf !== null) cancelAnimationFrame(shoulderRaf);
    shoulderRaf = null;
    previousShoulders = [false, false];
    window.dispatchEvent(new Event('venus-unified-close'));
    dialog.close();
    openPause({ selectAbout: true });
  }

  function pollShoulders() {
    if (!dialog.open || typeof requestAnimationFrame !== 'function') return;
    const pad = readConnectedGamepad();
    const buttons = [Boolean(pad?.buttons?.[4]?.pressed), Boolean(pad?.buttons?.[5]?.pressed)];
    if (buttons[0] && !previousShoulders[0]) selectSection(SECTIONS[(SECTIONS.indexOf(activeSection) + SECTIONS.length - 1) % SECTIONS.length]);
    if (buttons[1] && !previousShoulders[1]) selectSection(SECTIONS[(SECTIONS.indexOf(activeSection) + 1) % SECTIONS.length]);
    previousShoulders = buttons;
    shoulderRaf = requestAnimationFrame(pollShoulders);
  }

  const gamepadPoller = createGamepadMenuPoller({
    isActive: () => Boolean(dialog.open),
    isBlocked: () => activeSection === 'MAP',
    onNavigate: delta => {
      const list = activeSection === 'SETTINGS'
        ? settingTabs
        : [...panels[SECTIONS.indexOf(activeSection)].querySelectorAll('nav[role="tablist"] [role="tab"]')];
      if (!list.length) {
        selectSection(SECTIONS[(SECTIONS.indexOf(activeSection) + delta + SECTIONS.length) % SECTIONS.length]);
        return;
      }
      const selected = list.findIndex(tab => tab.getAttribute('aria-selected') === 'true');
      const next = list[(selected + delta + list.length) % list.length];
      next.click();
      next.focus({ preventScroll: true });
    },
    onConfirm: () => (document.activeElement?.matches?.('button') ? document.activeElement.click() : primary[SECTIONS.indexOf(activeSection)]?.focus()),
    onCancel: () => back({ sound: true }),
  });

  const pauseGamepadPoller = createGamepadMenuPoller({
    isActive: () => Boolean(simplePause?.open),
    onNavigate: delta => selectPauseOption(selectedPauseIndex + delta, { sound: true }),
    onConfirm: () => pauseOptions[selectedPauseIndex]?.click(),
    onCancel: () => resume({ sound: true }),
  });

  primary.forEach((tab, index) => {
    tab.addEventListener('click', () => { menuAudio.playNavigate(); selectSection(SECTIONS[index]); });
    tab.addEventListener('keydown', event => {
      const delta = event.key === 'ArrowLeft' ? -1 : event.key === 'ArrowRight' ? 1 : 0;
      const next = event.key === 'Home' ? 0 : event.key === 'End' ? SECTIONS.length - 1 : delta ? (index + delta + SECTIONS.length) % SECTIONS.length : null;
      if (next === null) return;
      event.preventDefault();
      menuAudio.playNavigate();
      selectSection(SECTIONS[next]);
    });
  });
  settingTabs.forEach((tab, index) => {
    tab.addEventListener('click', () => selectSettingsCategory(index));
    tab.addEventListener('keydown', event => {
      const delta = event.key === 'ArrowUp' ? -1 : event.key === 'ArrowDown' ? 1 : 0;
      const next = event.key === 'Home' ? 0 : event.key === 'End' ? settingTabs.length - 1 : delta ? (index + delta + settingTabs.length) % settingTabs.length : null;
      if (next === null) return;
      event.preventDefault();
      selectSettingsCategory(next);
    });
  });

  async function setFullscreen(enabled) {
    status.textContent = '';
    try {
      if (enabled) await document.documentElement.requestFullscreen();
      else if (document.fullscreenElement) {
        switchingOff = true;
        await document.exitFullscreen();
      }
    } catch { status.textContent = 'Full screen was blocked by the browser.'; }
    syncFullscreen();
  }
  let wasFullscreen = Boolean(document.fullscreenElement), switchingOff = false;
  // In full screen the browser takes the Escape key for itself, so the first press never reached the
  // map. Where it can, ask for the key back (holding it still leaves full screen); elsewhere, take
  // leaving full screen as the wish to leave the map too.
  function followFullscreen() {
    const on = Boolean(document.fullscreenElement);
    if (on) navigator.keyboard?.lock?.(['Escape'])?.catch?.(() => {});
    else {
      navigator.keyboard?.unlock?.();
      if (wasFullscreen && !switchingOff && dialog.open && activeSection === 'MAP') back();
    }
    wasFullscreen = on;
    switchingOff = false;
  }
  function syncFullscreen() {
    settings.fullscreen = fullscreen.checked = Boolean(document.fullscreenElement);
    savePreferences(settings);
  }
  document.addEventListener('fullscreenchange', syncFullscreen);
  document.addEventListener('fullscreenchange', followFullscreen);
  window.addEventListener('venus-radio-volume-change', () => {
    settings.auctioneer = readPreferences().auctioneer;
    refresh();
  });
  // The toggle saves itself; keep this copy in step so later saves don't revert it.
  window.addEventListener('venus-fm-toggle', event => {
    settings.fmGameplay = Boolean(event.detail?.enabled);
  });
  dialog.addEventListener('input', ({ target }) => {
    if (!fields.includes(target) || target === fullscreen) return;
    settings[target.name] = target.type === 'checkbox' ? target.checked : target.type === 'range' ? target.valueAsNumber : target.value;
    if (target.type === 'range') {
      target.nextElementSibling.value = `${target.value}%`;
      target.setAttribute('aria-valuetext', `${target.value}%`);
    }
    savePreferences(settings);
    apply(target.name);
  });
  fullscreen.addEventListener('change', () => setFullscreen(fullscreen.checked));
  dialog.querySelector('#settings-reset').addEventListener('click', () => {
    Object.assign(settings, defaults);
    savePreferences(settings);
    setFullscreen(false);
    refresh();
    apply('reset');
    window.dispatchEvent(new CustomEvent('venus-fm-toggle', { detail: { enabled: settings.fmGameplay } }));
  });

  dialog.addEventListener('cancel', event => { event.preventDefault(); back(); });
  dialog.querySelector('#settings-back')?.addEventListener('click', () => back({ sound: true }));
  simplePause?.addEventListener('cancel', event => { event.preventDefault(); resume({ sound: true }); });
  simplePause?.addEventListener('keydown', event => {
    const action = getMenuKeyAction(event);
    if (!action) return;
    event.preventDefault();
    event.stopPropagation();
    if (action === 'cancel' && !event.repeat) resume({ sound: true });
    else if (action === 'prev') selectPauseOption(selectedPauseIndex - 1, { sound: true });
    else if (action === 'next') selectPauseOption(selectedPauseIndex + 1, { sound: true });
    else if (action === 'first') selectPauseOption(0, { sound: true });
    else if (action === 'last') selectPauseOption(pauseOptions.length - 1, { sound: true });
    else if (action === 'confirm' && !event.repeat) pauseOptions[selectedPauseIndex]?.click();
  });
  pauseOptions.forEach((button, index) => {
    button.addEventListener('focus', () => selectPauseOption(index, { focus: false }));
    button.addEventListener('pointerenter', event => {
      if (event.pointerType !== 'touch') selectPauseOption(index, { focus: false, sound: true });
    });
  });
  simplePause?.querySelector('#resume-game')?.addEventListener('click', () => resume({ sound: true }));
  simplePause?.querySelector('#restart-chapter')?.addEventListener('click', () => { resume({ sound: true }); callbacks.onRestartChapter?.(); });
  simplePause?.querySelector('#return-to-title')?.addEventListener('click', () => { resume({ sound: true }); callbacks.onReturnToTitle?.(); });
  simplePause?.querySelector('#pause-about')?.addEventListener('click', () => {
    menuAudio.playConfirm();
    openSection('ABOUT', { fromPause: true });
  });
  document.getElementById('settings-btn')?.addEventListener('click', () => openSection('SETTINGS'));
  document.getElementById('pause-play-btn')?.addEventListener('click', () => openPause());
  window.addEventListener('venus-unified-open', event => openSection(event.detail?.section || 'MAP'));
  window.addEventListener('venus-unified-resume', () => resume());
  apply('init');

  return {
    openPause,
    openSettings: () => openSection('SETTINGS'),
    openSection,
    back,
    resume,
    isPauseOpen: () => Boolean(dialog.open || simplePause?.open),
  };
}
