const milestones = { walker: 100, mother: 300 };
const names = { B: 'Biped', Q: 'Quad', walker: 'Oversized Legs', mother: 'Mother Cupid' };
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

  const tabs = [...dialog.querySelectorAll('[role=tab]')];
  const arrows = dialog.querySelectorAll('[data-direction]');
  const canvas = dialog.querySelector('#venus-render');
  let angle = 0;
  let frame;
  let drag;
  function preview() {
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(() => {
      if (dialog.open && canvas.clientWidth) drawPortrait(angle);
    });
  }
  new ResizeObserver(preview).observe(canvas);
  canvas.onpointerdown = event => {
    if (!event.isPrimary || event.button !== 0) return;
    canvas.setPointerCapture(event.pointerId);
    drag = { x: event.clientX, angle };
  };
  canvas.onlostpointercapture = () => { drag = null; };
  canvas.onpointermove = event => {
    if (!drag || !canvas.hasPointerCapture(event.pointerId)) return;
    angle = drag.angle - (event.clientX - drag.x) * 2 * Math.PI / canvas.clientWidth;
    preview();
  };
  canvas.onkeydown = event => {
    if (!['ArrowLeft', 'ArrowRight'].includes(event.key)) return;
    event.preventDefault();
    angle += (event.key === 'ArrowLeft' ? 1 : -1) * Math.PI / 12;
    preview();
  };

  function selectTab(selected) {
    for (const tab of tabs) {
      const active = tab === selected;
      tab.setAttribute('aria-selected', String(active));
      tab.tabIndex = active ? 0 : -1;
      document.getElementById(tab.getAttribute('aria-controls')).hidden = !active;
    }
    if (selected === tabs[0]) preview();
  }
  tabs.forEach((tab, i) => {
    tab.onclick = () => selectTab(tab);
    tab.onkeydown = event => {
      const next = { ArrowLeft: 1 - i, ArrowRight: 1 - i, Home: 0, End: 1 }[event.key];
      if (next === undefined) return;
      event.preventDefault();
      selectTab(tabs[next]);
      tabs[next].focus();
    };
  });

  function render() {
    const unlocked = Object.values(milestones).filter(limit => distance >= limit).length;
    for (const count of dialog.querySelectorAll('[data-unlocks]')) count.textContent = unlocked + ' / 3';
    dialog.querySelector('#venus-equipped').textContent = names[current];
    const busy = Boolean(pending) || !player.active || player.entranceCameraActive;
    for (const arrow of arrows) arrow.disabled = busy;
    for (const button of dialog.querySelectorAll('[data-player]')) {
      const key = button.dataset.player;
      const base = key === 'B' || key === 'Q';
      const limit = milestones[key];
      const locked = !base && (!limit || distance < limit);
      button.disabled = busy || locked || current === key;
      button.setAttribute('aria-pressed', String(base ? embodiment === key : current === key));
      if (!base) {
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
    angle = 0;
    selectTab(tabs[0]);
    dialog.showModal();
    tabs[0].focus();
    syncPause();
  });
  dialog.addEventListener('close', () => {
    pending?.abort();
    pending = null;
    syncPause();
    document.querySelector('.episode-entry-scene')?.focus({ preventScroll: true });
  });
  dialog.addEventListener('click', async event => {
    const button = event.target.closest('[data-player], [data-direction]');
    if (!button || button.disabled || pending) return;
    const key = button.dataset.player || (current !== embodiment
      ? (button.dataset.direction === '-1' ? 'Q' : 'B')
      : (embodiment === 'B' ? 'Q' : 'B'));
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
    angle = 0;
    preview();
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
