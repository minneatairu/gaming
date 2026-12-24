import { defaults, savePreferences } from './preferences.js?v=nepa';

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
  let returnToPause = false;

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

  function show(editing, focusSelector) {
    pause(true);
    actions.hidden = editing;
    options.hidden = !editing;
    dialog.querySelector('h2').textContent = editing ? 'Settings' : 'Paused';
    if (!dialog.open) dialog.showModal();
    refresh();
    if (focusSelector) dialog.querySelector(focusSelector)?.focus({ preventScroll: true });
    else if (editing) dialog.querySelector('[aria-selected=true]')?.focus();
    else dialog.querySelector('#resume-game')?.focus();
  }
  function resume() {
    returnToPause = false;
    dialog.close();
    pause(false);
    document.querySelector('.episode-entry-scene')?.focus({ preventScroll: true });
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
    resume();
  };
  dialog.querySelector('#resume-game').onclick = resume;
  const restartBtn = dialog.querySelector('#restart-chapter');
  if (restartBtn) {
    restartBtn.onclick = () => {
      returnToPause = false;
      dialog.close();
      callbacks.onRestartChapter?.();
    };
  }
  const aboutBtn = dialog.querySelector('#pause-about');
  if (aboutBtn) {
    aboutBtn.onclick = () => {
      returnToPause = true;
      // Keep gameplay paused while transitioning from Pause Menu to About.
      dialog.close();
      callbacks.onOpenAbout?.();
    };
  }
  const titleBtn = dialog.querySelector('#return-to-title');
  if (titleBtn) {
    titleBtn.onclick = () => {
      returnToPause = false;
      dialog.close();
      callbacks.onReturnToTitle?.();
    };
  }
  dialog.querySelector('#settings-back').onclick = resume;
  document.getElementById('settings-btn').onclick = () => show(true);
  document.getElementById('pause-play-btn').onclick = () => show(false);
  apply('init');
}
