import { defaults, readPreferences, savePreferences, volume } from './preferences.js?v=nepa';
import { createGamepadMenuPoller, createMenuAudio, readConnectedGamepad } from './menu-navigation.js?v=shared-menu-v1';

const SECTIONS = ['MAP', 'PROFILE', 'GUIDE', 'ABOUT', 'SETTINGS'];

export function setupSettings(settings, apply, pause, callbacks = {}) {
  const dialog = document.getElementById('scene-settings');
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
    primary.forEach((tab, index) => {
      const selected = SECTIONS[index] === next;
      tab.setAttribute('aria-selected', String(selected));
      tab.tabIndex = selected ? 0 : -1;
      panels[index].hidden = !selected;
    });
    if (focus) primary[SECTIONS.indexOf(next)]?.focus({ preventScroll: true });
    window.dispatchEvent(new CustomEvent('venus-unified-section', { detail: { section: next, previous } }));
  }

  function openSection(section = 'MAP', { focus = true } = {}) {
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
    if (!dialog.open) return;
    if (sound) menuAudio.playConfirm();
    gamepadPoller.stop();
    if (shoulderRaf !== null) cancelAnimationFrame(shoulderRaf);
    shoulderRaf = null;
    previousShoulders = [false, false];
    document.body.removeAttribute('data-pause-menu');
    window.dispatchEvent(new Event('venus-unified-close'));
    dialog.close();
    pause(false);
    callbacks.onPauseClosed?.();
    document.querySelector('.episode-entry-scene')?.focus({ preventScroll: true });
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
      else if (document.fullscreenElement) await document.exitFullscreen();
    } catch { status.textContent = 'Full screen was blocked by the browser.'; }
    syncFullscreen();
  }
  function syncFullscreen() {
    settings.fullscreen = fullscreen.checked = Boolean(document.fullscreenElement);
    savePreferences(settings);
  }
  document.addEventListener('fullscreenchange', syncFullscreen);
  window.addEventListener('venus-radio-volume-change', () => {
    settings.auctioneer = readPreferences().auctioneer;
    refresh();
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
  });

  dialog.addEventListener('cancel', event => { event.preventDefault(); resume(); });
  dialog.querySelector('#settings-back').addEventListener('click', () => resume());
  dialog.querySelector('#resume-game').addEventListener('click', () => resume({ sound: true }));
  dialog.querySelector('#restart-chapter').addEventListener('click', () => { resume(); callbacks.onRestartChapter?.(); });
  dialog.querySelector('#return-to-title').addEventListener('click', () => { resume(); callbacks.onReturnToTitle?.(); });
  document.getElementById('settings-btn')?.addEventListener('click', () => openSection('SETTINGS'));
  document.getElementById('pause-play-btn')?.addEventListener('click', () => openSection('MAP'));
  window.addEventListener('venus-unified-open', event => openSection(event.detail?.section || 'MAP'));
  window.addEventListener('venus-unified-resume', () => resume());
  apply('init');

  return {
    openPause: () => openSection('MAP'),
    openSettings: () => openSection('SETTINGS'),
    openSection,
    resume,
    isPauseOpen: () => Boolean(dialog.open),
  };
}
