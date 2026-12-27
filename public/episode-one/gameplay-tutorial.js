export const TUTORIAL_STORAGE_KEY = 'igun-street-tutorial-v1';
export const TUTORIAL_HUD = Object.freeze([
  'mission-clock', 'nepa', 'funding', 'penalties', 'radio', 'minimap',
  'powerups', 'auction', 'objectives',
]);

// The tutorial is a gameplay state, not a paused scene. Future stages can reveal
// HUD groups independently without enabling mission transactions or threats.
export function createGameplayTutorial({ getStorage = () => globalThis.localStorage, onChange = () => {} } = {}) {
  let status = 'idle';
  const revealed = new Set();
  let stage = 1, exerciseIndex = 0, inputMode = 'keyboard';
  let transition = null, remaining = 0;
  let distance = 0, rotation = 0, sprintDistance = 0, sprintSeconds = 0;
  const exercises = ['move', 'look', 'sprint', 'jump', 'stage-complete', 'stage2'];
  function resetProgress() { distance = rotation = sprintDistance = sprintSeconds = 0; }
  function advance() {
    transition = 'out';
    remaining = 0.18;
    publish();
  }
  function snapshot() {
    return { status, active: status === 'active', revealedHud: [...revealed], stage, exercise: exercises[exerciseIndex], inputMode, promptVisible: status === 'active' && transition !== 'out' && stage === 1 };
  }
  function publish() { onChange(snapshot()); }
  function storedOutcome() {
    try { return getStorage()?.getItem(TUTORIAL_STORAGE_KEY); } catch { return null; }
  }
  function finish(outcome) {
    if (status !== 'active') return false;
    status = outcome;
    revealed.clear();
    try { getStorage()?.setItem(TUTORIAL_STORAGE_KEY, outcome); } catch { /* Session still resumes if storage is unavailable. */ }
    publish();
    return true;
  }
  return {
    get active() { return status === 'active'; },
    get snapshot() { return snapshot(); },
    setInputMode(mode) {
      if (status !== 'active' || !['keyboard', 'gamepad'].includes(mode) || inputMode === mode) return;
      inputMode = mode;
      publish();
    },
    observe({ distance: moved = 0, cameraRadians = 0, running = false, jumped = false, riding = false, delta = 0 } = {}) {
      if (status !== 'active' || stage !== 1 || transition || exerciseIndex >= 4 || !(delta > 0)) return;
      const travel = !riding && Number.isFinite(moved) ? Math.max(0, moved) : 0;
      if (exerciseIndex === 0) {
        distance += travel;
        if (distance >= 8) advance();
      } else if (exerciseIndex === 1) {
        rotation += Number.isFinite(cameraRadians) ? Math.max(0, cameraRadians) : 0;
        if (rotation >= Math.PI / 3) advance();
      } else if (exerciseIndex === 2) {
        if (running && travel > 0) { sprintDistance += travel; sprintSeconds += Math.min(delta, 0.1); }
        if (sprintDistance >= 6 && sprintSeconds >= 0.6) advance();
      } else if (jumped) advance();
    },
    update(delta) {
      if (status !== 'active' || !(delta > 0)) return;
      if (transition === 'out') {
        remaining -= Math.min(delta, 0.1);
        if (remaining > 1e-8) return;
        exerciseIndex++;
        resetProgress();
        transition = null;
        if (exerciseIndex === 4) { transition = 'completion'; remaining = 1.4; }
        if (exerciseIndex === 5) stage = 2;
        publish();
      } else if (transition === 'completion') {
        remaining -= Math.min(delta, 0.1);
        if (remaining <= 1e-8) advance();
      }
    },
    enter({ funded = false, retry = false, exploring = false } = {}) {
      if (status !== 'idle' || !funded || retry || exploring) return false;
      const stored = storedOutcome();
      if (stored === 'completed' || stored === 'dismissed') {
        status = stored;
        publish();
        return false;
      }
      status = 'active';
      publish();
      return true;
    },
    revealHud(group, visible = true) {
      if (status !== 'active' || !TUTORIAL_HUD.includes(group)) return false;
      if (visible) revealed.add(group); else revealed.delete(group);
      publish();
      return true;
    },
    dismiss: () => finish('dismissed'),
    complete: () => finish('completed'),
    // Only mission time is frozen; world animation always receives real delta.
    missionDelta: delta => status === 'active' ? 0 : delta,
  };
}

export function renderTutorialState(root, snapshot) {
  root.dataset.gameplayState = snapshot.active ? 'tutorial' : 'playing';
  root.dataset.tutorialActive = String(snapshot.active);
  root.dataset.tutorialStage = String(snapshot.stage);
  const label = root.querySelector('.gameplay-tutorial-label');
  if (label) label.textContent = `TUTORIAL · ${snapshot.stage}/5`;
  const overlay = root.querySelector('#gameplay-tutorial');
  if (overlay) overlay.hidden = !snapshot.active;
  const skipHint = root.querySelector('#gameplay-tutorial-skip-hint');
  if (skipHint) skipHint.hidden = snapshot.inputMode !== 'gamepad';
  const prompt = root.querySelector('#gameplay-tutorial-prompt');
  if (prompt) {
    prompt.dataset.visible = String(snapshot.active && snapshot.promptVisible);
    prompt.setAttribute('aria-hidden', String(!snapshot.active || !snapshot.promptVisible));
    const instruction = root.querySelector('#gameplay-tutorial-instruction');
    const keycaps = root.querySelector('#gameplay-tutorial-keycaps');
    const hint = TUTORIAL_MOVEMENT_HINTS[snapshot.exercise];
    if (instruction) instruction.textContent = hint?.text || '';
    if (keycaps) {
      const doc = root.ownerDocument;
      const keys = hint?.[snapshot.inputMode] || [];
      keycaps.replaceChildren(...keys.map(([text, label]) => {
        const key = doc.createElement('kbd');
        key.className = 'gameplay-tutorial-keycap';
        key.textContent = text;
        key.setAttribute('aria-label', label || text);
        return key;
      }));
    }
  }
  for (const element of root.querySelectorAll('[data-tutorial-hud]')) {
    element.toggleAttribute('data-tutorial-revealed', element.dataset.tutorialHud.split(/\s+/).some(group => snapshot.revealedHud.includes(group)));
  }
}


export const TUTORIAL_MOVEMENT_HINTS = Object.freeze({
  move: { text: 'Move Venus.', keyboard: [['W'], ['A'], ['S'], ['D'], ['↑'], ['←'], ['↓'], ['→']], gamepad: [['LS', 'Left stick: move Venus']] },
  look: { text: 'Look around.', keyboard: [['Drag', 'Drag the mouse to look around'], ['Q'], ['E']], gamepad: [['RS', 'Right stick: look around']] },
  sprint: { text: 'Move faster.', keyboard: [['Shift', 'Hold Shift while moving'], ['W'], ['A'], ['S'], ['D']], gamepad: [['L3', 'Hold left stick click to sprint'], ['LS', 'Left stick: move Venus']] },
  jump: { text: 'Jump.', keyboard: [['Space', 'Space: jump']], gamepad: [['A', 'A / Cross: jump']] },
  'stage-complete': { text: '✓ Movement complete', keyboard: [], gamepad: [] },
});
