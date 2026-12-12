const milestones = { walker: 100, mother: 300 };
const names = { walker: 'Walker', mother: 'Mother Cupid' };
const storageKey = 'bbl.walked.v1';

export function createPlayerMenu(player, originalName, onChange) {
  const trigger = document.getElementById('players-btn');
  const dialog = document.getElementById('players-dialog');
  const status = dialog.querySelector('[role="status"]');
  let distance = 0;
  let current = 'original';
  let loading = false;
  try {
    distance = Math.max(0, Math.min(milestones.mother, Number(localStorage.getItem(storageKey)) || 0));
  } catch { /* Private browsing can restrict storage. */ }

  function render() {
    const ready = player.active && !player.entranceCameraActive;
    for (const button of dialog.querySelectorAll('[data-player]')) {
      const key = button.dataset.player;
      const locked = distance < milestones[key];
      button.disabled = loading || !ready || locked || current === key;
      if (key === 'original') {
        button.hidden = current === key;
        button.textContent = 'Return to ' + originalName();
        continue;
      }
      button.toggleAttribute('data-locked', locked);
      button.querySelector('small').textContent = locked
        ? 'Locked · ' + Math.floor(distance) + '/' + milestones[key]
        : current === key ? 'Playing' : 'Play';
    }
    if (!loading) status.textContent = !ready ? 'Finish the entrance to switch players.'
      : distance < milestones.mother ? 'Walk to unlock players · ' + Math.floor(distance) + ' units traveled' : '';
  }

  trigger.addEventListener('click', () => {
    trigger.classList.remove('has-unlock');
    render();
    dialog.showModal();
    function waitForEntrance() {
      if (!dialog.open) return;
      if (player.active && !player.entranceCameraActive) render();
      else requestAnimationFrame(waitForEntrance);
    }
    if (!player.active || player.entranceCameraActive) requestAnimationFrame(waitForEntrance);
  });
  dialog.addEventListener('click', async event => {
    const button = event.target.closest('[data-player]');
    if (!button || button.disabled || loading) return;
    const key = button.dataset.player;
    loading = true;
    render();
    status.textContent = 'Loading ' + (names[key] || originalName()) + '…';
    try {
      await player.switchPlayer(key);
      current = key;
      onChange(names[key]);
      dialog.close();
    } catch (error) {
      console.warn('Player switch failed', error);
      status.textContent = 'Could not load this player. Try again.';
    } finally {
      loading = false;
      const message = status.textContent;
      render();
      if (dialog.open && current !== key) status.textContent = message;
    }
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
