const milestones = { walker: 100, mother: 300 };
const names = { B: 'Venus (B)', Q: 'Venus (Q)', walker: 'Oversized Legs', mother: 'Mother Cupid' };
const storageKey = 'bbl.walked.v1';

export function createPlayerMenu(player, onChange, syncPause, drawPortrait) {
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

  function render() {
    const unlocked = Object.values(milestones).filter(limit => distance >= limit).length;
    for (const count of dialog.querySelectorAll('[data-unlocks]')) count.textContent = unlocked + ' / 3';
    dialog.querySelector('#venus-equipped').textContent = names[current];
    for (const button of dialog.querySelectorAll('[data-player]')) {
      const key = button.dataset.player;
      const base = key === 'B' || key === 'Q';
      const limit = milestones[key];
      const locked = !base && (!limit || distance < limit);
      button.disabled = Boolean(pending) || locked || current === key || !player.active || player.entranceCameraActive;
      button.setAttribute('aria-pressed', String(base ? embodiment === key : current === key));
      if (base) {
        button.querySelector('small').textContent = current === key ? 'Selected' :
          embodiment === key ? 'Return to base' : 'Select';
      } else {
        button.toggleAttribute('data-locked', locked);
        button.querySelector('[data-requirement]').textContent = limit
          ? 'Walk ' + limit + ' units' + (locked ? ' · ' + Math.floor(distance) + ' traveled' : '')
          : 'Requirement to be confirmed';
        button.querySelector('[data-status]').textContent = locked ? 'Locked' : current === key ? 'Equipped' : 'Unlocked';
      }
    }
  }

  trigger.addEventListener('click', () => {
    trigger.classList.remove('has-unlock');
    status.textContent = '';
    render();
    dialog.showModal();
    syncPause();
    drawPortrait();
  });
  dialog.addEventListener('close', () => {
    pending?.abort();
    pending = null;
    syncPause();
    document.querySelector('.episode-entry-scene')?.focus({ preventScroll: true });
  });
  dialog.addEventListener('click', async event => {
    const button = event.target.closest('[data-player]');
    if (!button || button.disabled || pending) return;
    const key = button.dataset.player;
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
    drawPortrait();
  });

  return traveled => {
    if (distance >= milestones.mother) return;
    const previous = distance;
    distance = Math.min(milestones.mother, distance + traveled);
    if (Math.floor(distance) === Math.floor(previous)) return;
    try { localStorage.setItem(storageKey, String(distance)); } catch { /* Session only. */ }
    if (Object.values(milestones).some(limit => previous < limit && distance >= limit)) {
      trigger.classList.add('has-unlock');
    }
  };
}
