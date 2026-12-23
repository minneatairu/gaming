const milestones = { walker: 100, mother: 300 };
const names = { B: 'Biped', Q: 'Quadruped', walker: 'The Giant', mother: 'The Chameleon', odeshi: 'The Invisible' };
const storageKey = 'bbl.walked.v1';

export function createPlayerMenu(player, onChange, syncPause, style, onUnlock) {
  const trigger = document.getElementById('players-btn');
  const dialog = document.getElementById('players-dialog');
  const status = dialog.querySelector('[role="status"]');
  let distance = 0;
  let embodiment = 'B';
  let current = embodiment;
  let pending;
  try {
    distance = Math.max(0, Math.min(milestones.mother, Number(localStorage.getItem(storageKey)) || 0));
  } catch { /* Private browsing can restrict storage. */ }

  const tabs = [...dialog.querySelectorAll('[role=tab]')];
  let inspected = 'walker';

  function selectTab(selected) {
    for (const tab of tabs) {
      const active = tab === selected;
      tab.setAttribute('aria-selected', String(active));
      tab.tabIndex = active ? 0 : -1;
      document.getElementById(tab.getAttribute('aria-controls')).hidden = !active;
    }
    style?.show(selected === tabs[0]);
  }
  tabs.forEach((tab, i) => {
    tab.onclick = () => selectTab(tab);
    tab.onkeydown = event => {
      const next = { ArrowLeft: (i + tabs.length - 1) % tabs.length, ArrowRight: (i + 1) % tabs.length, Home: 0, End: tabs.length - 1 }[event.key];
      if (next === undefined) return;
      event.preventDefault();
      selectTab(tabs[next]);
      tabs[next].focus();
    };
  });

  function render() {
    const unlocked = Object.values(milestones).filter(limit => distance >= limit).length;
    for (const count of dialog.querySelectorAll('[data-unlocks]')) count.textContent = unlocked + ' / 3';
    const busy = Boolean(pending) || !player.active || player.entranceCameraActive;
    for (const button of dialog.querySelectorAll('[data-player]')) {
      const key = button.dataset.player;
      if (key === 'B' || key === 'Q') {
        button.hidden = embodiment !== key;
        button.disabled = busy || button.hidden;
        button.setAttribute('aria-pressed', String(embodiment === key));
        continue;
      }
      const limit = milestones[key];
      const locked = !limit || distance < limit;
      const state = locked ? 'Locked' : current === key ? 'Equipped' : 'Unlocked';
      button.toggleAttribute('data-locked', locked);
      button.setAttribute('aria-pressed', String(inspected === key));
      const equip = button.parentElement.querySelector('[data-equip]');
      const label = (locked || current === key) ? names[key] + ' · ' + state : 'Equip ' + names[key];
      equip.disabled = locked || busy || current === key;
      equip.title = label;
      equip.setAttribute('aria-label', label);
      button.parentElement.querySelector('[data-status]').textContent = state;
    }
  }

  trigger.addEventListener('click', () => {
    trigger.classList.remove('has-unlock');
    status.textContent = '';
    if (player.variant) {
      current = player.variant;
      if (current === 'B' || current === 'Q') embodiment = current;
    }
    render();
    selectTab(tabs[0]);
    dialog.showModal();
    tabs[0].focus();
    syncPause();
  });
  dialog.addEventListener('close', () => {
    style?.show(false);
    pending?.abort();
    pending = null;
    syncPause();
    document.querySelector('.episode-entry-scene')?.focus({ preventScroll: true });
  });
  dialog.addEventListener('click', async event => {
    const button = event.target.closest('[data-player], [data-equip]');
    if (!button || button.disabled) return;
    if (button.dataset.description) {
      inspected = button.dataset.player;
      render();
      return;
    }
    const key = button.dataset.equip || button.dataset.player;
    if (pending || current === key || !player.active || player.entranceCameraActive) return;
    if (button.dataset.equip && !(distance >= milestones[key])) return;
    const request = new AbortController();
    pending = request;
    render();
    status.textContent = 'Loading ' + names[key] + '…';
    try {
      await player.switchPlayer(key, request.signal);
    } catch (error) {
      if (!request.signal.aborted) {
        console.warn('Player switch failed', error);
        status.textContent = 'Could not load this player. Try again.';
      }
      return;
    } finally {
      if (pending === request) {
        pending = null;
        render();
      }
    }
    if (request.signal.aborted) return;
    current = key;
    if (key === 'B' || key === 'Q') embodiment = key;
    onChange(embodiment, current === embodiment ? null : names[current]);
    status.textContent = '';
    render();
  });

  return traveled => {
    if (distance >= milestones.mother) return;
    const previous = distance;
    distance = Math.min(milestones.mother, distance + traveled);
    if (Math.floor(distance) === Math.floor(previous)) return;
    try { localStorage.setItem(storageKey, String(distance)); } catch { /* Session only. */ }
    for (const [key, limit] of Object.entries(milestones)) {
      if (previous < limit && distance >= limit) {
        trigger.classList.add('has-unlock');
        onUnlock?.(names[key], key);
      }
    }
  };
}
