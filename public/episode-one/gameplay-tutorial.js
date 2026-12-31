import { getWalkingStyle, WALKING_STYLES } from './preferences.js?v=walking-styles-v1';

export const TUTORIAL_STORAGE_KEY = 'igun-street-tutorial-v1';
export const TUTORIAL_HUD = Object.freeze([
  'mission-clock', 'nepa', 'funding', 'penalties', 'radio', 'minimap',
  'powerups', 'auction', 'objectives', 'interaction',
]);

// The tutorial is a gameplay state, not a paused scene. Future stages can reveal
// HUD groups independently without enabling mission transactions or threats.
export function createGameplayTutorial({ getStorage = () => globalThis.localStorage, onChange = () => {}, getWalkingPreference = () => undefined, saveWalkingPreference = () => {} } = {}) {
  let status = 'idle';
  const revealed = new Set();
  let stage = 1, exerciseIndex = 0, inputMode = 'keyboard';
  let transition = null, remaining = 0;
  let distance = 0, rotation = 0, sprintDistance = 0, sprintSeconds = 0;
  let targetId = null, announcementError = '', nearBronze = false, feedbackTime = 0, evadeTravel = 0, evadeTime = 0, threatInitialDistance = null, threatTime = 0;
  let lesson = 'listen', replaying = false;
  let startPhase = 'idle', startRemaining = 0, releasedThisTick = false;
  function suspended() { return status === 'active' || startPhase === 'title'; }
  function startMission() {
    if (startPhase === 'title' || startPhase === 'playing') return false;
    startPhase = 'title'; startRemaining = 3.2; releasedThisTick = true; publish(); return true;
  }
  const exercises = ['move', 'walking-style', 'look', 'sprint', 'jump', 'stage-complete', 'stage2'];
  let previewStyle = null;
  const choosingStyle = () => status === 'active' && stage === 1 && exercises[exerciseIndex] === 'walking-style';

  function resetProgress() { distance = rotation = sprintDistance = sprintSeconds = 0; }
  function advance() {
    transition = 'out';
    remaining = 0.18;
    publish();
  }
  function goStage(next) {
    stage = next;
    transition = null;
    if (stage === 2) { lesson = 'listen'; revealed.add('radio'); }
    if (stage === 3) { lesson = 'locate'; revealed.add('minimap'); revealed.add('interaction'); }
    if (stage === 4) { lesson = 'watch-cupid'; revealed.delete('funding'); revealed.delete('interaction'); }
    publish();
  }
  function snapshot() {
    return { status, walkingStyle: choosingStyle() ? previewStyle : null, active: status === 'active', revealedHud: [...revealed], stage, exercise: stage === 1 ? exercises[exerciseIndex] : lesson, inputMode, targetId, announcementError, replaying, startPhase, suspended: suspended(), missionReady: startPhase === 'playing', handoff: startPhase === 'title', promptVisible: status === 'active' && transition !== 'out' && stage <= 4 };
  }
  function publish() { onChange(snapshot()); }
  function storedOutcome() {
    try { return getStorage()?.getItem(TUTORIAL_STORAGE_KEY); } catch { return null; }
  }
  function finish(outcome) {
    if (status !== 'active') return false;
    status = outcome;
    previewStyle = null;
    revealed.clear();
    try { if (!replaying || !['completed', 'dismissed'].includes(storedOutcome())) getStorage()?.setItem(TUTORIAL_STORAGE_KEY, outcome); } catch { /* Session still resumes if storage is unavailable. */ }
    startMission();
    return true;
  }
  return {
    cycleWalkingStyle(direction) {
      if (!choosingStyle()) return false;
      const index = WALKING_STYLES.findIndex(style => style.id === previewStyle);
      previewStyle = WALKING_STYLES[(index + direction + WALKING_STYLES.length) % WALKING_STYLES.length].id;
      publish();
      return true;
    },
    confirmWalkingStyle() {
      if (!choosingStyle()) return false;
      saveWalkingPreference(previewStyle);
      previewStyle = null;
      exerciseIndex++;
      publish();
      return true;
    },
    syncWalkingPreference() {
      if (!choosingStyle()) return;
      previewStyle = getWalkingStyle(getWalkingPreference()).id;
      publish();
    },
    get walkingStylePreview() { return choosingStyle() ? previewStyle : null; },
    get active() { return status === 'active'; },
    get suspended() { return suspended(); },
    get snapshot() { return snapshot(); },
    replay() {
      if (suspended()) return false;
      status = 'active'; replaying = true; stage = 1; exerciseIndex = 0; lesson = 'listen';
      transition = null; remaining = feedbackTime = 0;
      startPhase = 'idle'; startRemaining = 0; releasedThisTick = false;
      targetId = null; announcementError = ''; nearBronze = false;
      evadeTravel = evadeTime = threatTime = 0; threatInitialDistance = null;
      revealed.clear(); resetProgress(); publish(); return true;
    },
    designateBronze(id) { if (status === 'active' && stage === 2 && !targetId) { targetId = id; publish(); } },
    announcementStarted() { if (status === 'active' && stage === 2 && announcementError) { announcementError = ''; publish(); } },
    announcementFailed(message) { if (status === 'active' && stage === 2) { announcementError = message; publish(); } },
    announcementFinished(id) {
      if (status !== 'active' || stage !== 2 || !targetId || id !== targetId) return false;
      announcementError = ''; goStage(3); return true;
    },
    nearBronze(near) {
      if (status !== 'active' || stage !== 3 || lesson === 'practice' || lesson === 'correct-bronze') return;
      if (nearBronze === near) return;
      nearBronze = near; lesson = near ? 'liquidate' : 'locate'; publish();
    },
    practicePickup(id) {
      if (status !== 'active' || stage !== 3 || lesson === 'practice') return false;
      if (id !== targetId) { lesson = 'correct-bronze'; feedbackTime = 2; publish(); return false; }
      lesson = 'practice'; feedbackTime = 2.8; revealed.add('funding'); publish(); return true;
    },
    startThreat(distance) { if (stage === 4 && threatInitialDistance === null) threatInitialDistance = distance; },
    observeThreat(distance, delta) {
      if (status !== 'active' || stage !== 4 || threatInitialDistance === null || !(delta > 0)) return;
      threatTime += Math.min(delta, .1);
      if (lesson === 'watch-cupid' && threatTime >= 1.4) { lesson = 'evade'; publish(); }
      if (lesson !== 'evade') return;
      evadeTime = distance >= Math.max(32, threatInitialDistance + 14) && evadeTravel >= 8 ? evadeTime + Math.min(delta, .1) : 0;
      if (evadeTime >= .5) finish('completed');
    },
    setInputMode(mode) {
      if ((!suspended()) || !['keyboard', 'gamepad'].includes(mode) || inputMode === mode) return;
      inputMode = mode;
      publish();
    },
    observe({ distance: moved = 0, cameraRadians = 0, running = false, jumped = false, riding = false, delta = 0 } = {}) {
      if (status === 'active' && stage === 4 && !riding && moved > 0 && delta > 0) evadeTravel += moved;
      if (status !== 'active' || stage !== 1 || transition || !(delta > 0)) return;
      const exercise = exercises[exerciseIndex];
      const travel = !riding && Number.isFinite(moved) ? Math.max(0, moved) : 0;
      if (exercise === 'move') {
        distance += travel;
        if (distance >= 8) advance();
      } else if (exercise === 'look') {
        rotation += Number.isFinite(cameraRadians) ? Math.max(0, cameraRadians) : 0;
        if (rotation >= Math.PI / 3) advance();
      } else if (exercise === 'sprint') {
        if (running && travel > 0) { sprintDistance += travel; sprintSeconds += Math.min(delta, 0.1); }
        if (sprintDistance >= 6 && sprintSeconds >= 0.6) advance();
      } else if (exercise === 'jump' && jumped) advance();
    },
    update(delta) {
      releasedThisTick = false;
      if (startPhase === 'title' && delta > 0) {
        startRemaining -= delta;
        if (startRemaining <= 1e-8) {
          startPhase = 'playing';
          releasedThisTick = true;
          publish();
        }
      }
      if (status !== 'active' || !(delta > 0)) return;
      if (stage === 3 && feedbackTime > 0) {
        feedbackTime -= delta;
        if (feedbackTime <= 1e-8) {
          if (lesson === 'practice') goStage(4);
          else { lesson = nearBronze ? 'liquidate' : 'locate'; publish(); }
        }
      }
      if (transition === 'out') {
        remaining -= delta;
        if (remaining > 1e-8) return;
        exerciseIndex++;
        resetProgress();
        transition = null;
        const exercise = exercises[exerciseIndex];
        if (exercise === 'walking-style') previewStyle = getWalkingStyle(getWalkingPreference()).id;
        if (exercise === 'stage-complete') { transition = 'completion'; remaining = 1.4; }
        if (exercise === 'stage2') goStage(2);
        else publish();
      } else if (transition === 'completion') {
        remaining -= delta;
        if (remaining <= 1e-8) advance();
      }
    },
    enter({ funded = false, retry = false, exploring = false } = {}) {
      if (status !== 'idle' || suspended() || exploring || (!funded && !retry)) return false;
      if (retry) { startMission(); return false; }
      const stored = storedOutcome();
      if (stored === 'completed' || stored === 'dismissed') {
        status = stored;
        startMission();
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
    missionDelta: delta => suspended() || releasedThisTick ? 0 : delta,
  };
}

export function renderTutorialState(root, snapshot) {
  root.dataset.gameplayState = snapshot.active ? 'tutorial' : snapshot.suspended ? 'mission-start' : 'playing';
  root.dataset.missionSuspended = String(snapshot.suspended);
  root.dataset.missionStart = snapshot.startPhase;
  root.dataset.tutorialActive = String(snapshot.active);
  root.dataset.tutorialStage = String(snapshot.stage);
  root.dataset.tutorialHandoff = String(snapshot.handoff);
  const title = root.querySelector('#mission-start');
  if (title) title.hidden = !snapshot.handoff;
  const label = root.querySelector('.gameplay-tutorial-label');
  if (label) label.textContent = `TUTORIAL ${snapshot.stage}/4`;
  const overlay = root.querySelector('#gameplay-tutorial');
  if (overlay) overlay.hidden = !snapshot.active;
  const skipHint = root.querySelector('#gameplay-tutorial-skip-hint');
  if (skipHint) skipHint.hidden = snapshot.inputMode !== 'gamepad';
  const retry = root.querySelector('#gameplay-tutorial-audio-retry');
  if (retry) retry.hidden = !(snapshot.active && snapshot.stage === 2 && snapshot.announcementError);
  const audioStatus = root.querySelector('#gameplay-tutorial-audio-status');
  if (audioStatus) audioStatus.textContent = snapshot.announcementError || '';
  const picker = root.querySelector('#tutorial-walking-style');
  if (picker) {
    picker.hidden = !snapshot.walkingStyle;
    if (!picker.hidden) {
      const style = getWalkingStyle(snapshot.walkingStyle);
      picker.querySelector('[data-walking-style-name]').textContent = style.name;
      picker.querySelector('[data-walking-style-pace]').textContent = style.pace;
      picker.querySelector('[data-walking-style-move]').textContent = snapshot.inputMode === 'gamepad'
        ? 'Use the left stick to try your walking style.'
        : 'Use WASD to try your walking style.';
      picker.querySelector('kbd').textContent = snapshot.inputMode === 'gamepad' ? 'A' : 'ENTER';
    }
  }
  const prompt = root.querySelector('#gameplay-tutorial-prompt');
  if (prompt) {
    prompt.hidden = Boolean(snapshot.walkingStyle);
    prompt.dataset.visible = String(snapshot.active && snapshot.promptVisible);
    prompt.setAttribute('aria-hidden', String(!snapshot.active || !snapshot.promptVisible));
    if (snapshot.promptVisible && prompt.dataset.exercise !== snapshot.exercise) {
      const reduced = root.ownerDocument?.defaultView?.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
      if (!reduced) prompt.animate?.([{ opacity: 0 }, { opacity: 1 }], { duration: 180, easing: 'ease-out' });
    }
    prompt.dataset.exercise = snapshot.exercise;
    const instruction = root.querySelector('#gameplay-tutorial-instruction');
    const keycaps = root.querySelector('#gameplay-tutorial-keycaps');
    const hint = TUTORIAL_MOVEMENT_HINTS[snapshot.exercise];
    const doc = root.ownerDocument;
    const makeKey = ([text, label]) => {
      const key = doc.createElement('kbd');
      key.className = 'gameplay-tutorial-keycap';
      key.textContent = text;
      key.setAttribute('aria-label', label || text);
      return key;
    };
    const inline = snapshot.inputMode === 'keyboard' && hint?.keyboardText;
    if (instruction) {
      if (inline) {
        const [before, after] = hint.keyboardText.split('{keys}');
        const text = value => { const span = doc.createElement('span'); span.textContent = value; return span; };
        const parts = [text(before)];
        if (after !== undefined) parts.push(...hint.keyboard.map(makeKey), text(after));
        if (hint.mouse) {
          const mouse = doc.createElement('span');
          mouse.className = 'gameplay-tutorial-mouse';
          mouse.setAttribute('role', 'img'); mouse.setAttribute('aria-label', 'Mouse');
          parts.unshift(mouse);
        }
        instruction.replaceChildren(...parts);
      } else instruction.textContent = hint?.text || '';
    }
    if (keycaps) {
      const keys = snapshot.stage === 2 && snapshot.announcementError && snapshot.inputMode === 'gamepad' ? [['X', 'X / Square: retry announcement']] : inline ? [] : hint?.[snapshot.inputMode] || [];
      keycaps.replaceChildren(...keys.map(makeKey));
    }
  }
  for (const element of root.querySelectorAll('[data-tutorial-hud]')) {
    element.toggleAttribute('data-tutorial-revealed', element.dataset.tutorialHud.split(/\s+/).some(group => snapshot.revealedHud.includes(group)));
  }
}


export const TUTORIAL_MOVEMENT_HINTS = Object.freeze({
  move: { text: 'Move Venus.', keyboardText: 'Use {keys} to move Venus.', keyboard: [['W'], ['A'], ['S'], ['D']], gamepad: [['LS', 'Left stick: move Venus']] },
  look: { text: 'Look around.', keyboardText: 'Click and drag to look around.', mouse: true, keyboard: [], gamepad: [['RS', 'Right stick: look around']] },
  sprint: { text: 'Move faster.', keyboardText: 'Hold {keys} while moving to run.', keyboard: [['Shift', 'Shift']], gamepad: [['L3', 'Hold left stick click to sprint'], ['LS', 'Left stick: move Venus']] },
  jump: { text: 'Jump.', keyboardText: 'Press {keys} to jump.', keyboard: [['Space', 'Space']], gamepad: [['A', 'A / Cross: jump']] },
  listen: { text: 'Listen to Restitution FM.', keyboard: [], gamepad: [] },
  locate: { text: 'Locate the announced Bronze.', keyboard: [], gamepad: [] },
  liquidate: { text: 'Liquidate the announced Bronze.', keyboard: [['E']], gamepad: [['X', 'X / Square: liquidate']] },
  'correct-bronze': { text: 'Find the highlighted Bronze announced on Restitution FM.', keyboard: [], gamepad: [] },
  practice: { text: '✓ Practice liquidation — proceeds fund the Sisterhood’s BBLs.', keyboard: [], gamepad: [] },
  'watch-cupid': { text: 'Watch out for the CUPIDs. They will try to block your path.', keyboard: [], gamepad: [] },
  evade: { text: 'Evade the CUPID. Move away and sprint.', keyboard: [['Shift'], ['W'], ['A'], ['S'], ['D']], gamepad: [['L3'], ['LS']] },
  'stage-complete': { text: '✓ Movement complete', keyboard: [], gamepad: [] },
});
