export const TUTORIAL_STORAGE_KEY = 'igun-street-tutorial-v1';
export const TUTORIAL_HUD = Object.freeze([
  'mission-clock', 'nepa', 'funding', 'penalties', 'radio', 'minimap',
  'powerups', 'auction', 'objectives', 'interaction',
]);

// The tutorial is a gameplay state, not a paused scene. Future stages can reveal
// HUD groups independently without enabling mission transactions or threats.
export function createGameplayTutorial({ getStorage = () => globalThis.localStorage, onChange = () => {} } = {}) {
  let status = 'idle';
  const revealed = new Set();
  let stage = 1, exerciseIndex = 0, inputMode = 'keyboard';
  let transition = null, remaining = 0;
  let distance = 0, rotation = 0, sprintDistance = 0, sprintSeconds = 0;
  let targetId = null, announcementError = '', nearBronze = false, feedbackTime = 0, evadeTravel = 0, evadeTime = 0, threatInitialDistance = null, threatTime = 0;
  let lesson = 'listen', replaying = false;
  let startPhase = 'idle', startNumber = null, startRemaining = 0, releasedThisTick = false;
  function suspended() { return status === 'active' || startPhase === 'complete' || startPhase === 'countdown'; }
  function startCountdown() {
    if (startPhase === 'countdown' || startPhase === 'go' || startPhase === 'playing') return false;
    startPhase = 'countdown'; startNumber = 3; startRemaining = 1; publish(); return true;
  }
  const exercises = ['move', 'look', 'sprint', 'jump', 'stage-complete', 'stage2'];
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
    if (stage === 5) { lesson = 'nepa-outage'; revealed.add('nepa'); }
    publish();
  }
  function snapshot() {
    return { status, active: status === 'active', revealedHud: [...revealed], stage, exercise: stage === 1 ? exercises[exerciseIndex] : lesson, inputMode, targetId, announcementError, replaying, startPhase, startNumber, suspended: suspended(), missionReady: startPhase === 'go' || startPhase === 'playing', handoff: startPhase === 'countdown' || startPhase === 'go', promptVisible: status === 'active' && transition !== 'out' && stage <= 5 };
  }
  function publish() { onChange(snapshot()); }
  function storedOutcome() {
    try { return getStorage()?.getItem(TUTORIAL_STORAGE_KEY); } catch { return null; }
  }
  function finish(outcome) {
    if (status !== 'active') return false;
    status = outcome;
    revealed.clear();
    startPhase = outcome === 'completed' ? 'complete' : 'idle';
    try { if (!replaying || !['completed', 'dismissed'].includes(storedOutcome())) getStorage()?.setItem(TUTORIAL_STORAGE_KEY, outcome); } catch { /* Session still resumes if storage is unavailable. */ }
    if (outcome === 'dismissed') startCountdown(); else publish();
    return true;
  }
  return {
    get active() { return status === 'active'; },
    get suspended() { return suspended(); },
    get launching() { return startPhase === 'complete' || startPhase === 'countdown'; },
    beginAuction() { return startPhase === 'complete' ? startCountdown() : false; },
    get snapshot() { return snapshot(); },
    replay() {
      if (suspended()) return false;
      status = 'active'; replaying = true; stage = 1; exerciseIndex = 0; lesson = 'listen';
      transition = null; remaining = feedbackTime = 0;
      startPhase = 'idle'; startNumber = null; startRemaining = 0; releasedThisTick = false;
      targetId = null; announcementError = ''; nearBronze = false;
      evadeTravel = evadeTime = threatTime = 0; threatInitialDistance = null;
      revealed.clear(); resetProgress(); publish(); return true;
    },
    powerRestored(reactionSeconds = 0) {
      if (status !== 'active' || stage !== 5 || lesson !== 'nepa-outage') return false;
      lesson = 'nepa-restored'; feedbackTime = Math.max(1.8, reactionSeconds || 0); publish(); return true;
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
      if (evadeTime >= .5) goStage(5);
    },
    setInputMode(mode) {
      if ((!suspended()) || !['keyboard', 'gamepad'].includes(mode) || inputMode === mode) return;
      inputMode = mode;
      publish();
    },
    observe({ distance: moved = 0, cameraRadians = 0, running = false, jumped = false, riding = false, delta = 0 } = {}) {
      if (status === 'active' && stage === 4 && !riding && moved > 0 && delta > 0) evadeTravel += moved;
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
      releasedThisTick = false;
      if ((startPhase === 'countdown' || startPhase === 'go') && delta > 0) {
        startRemaining -= delta;
        if (startRemaining <= 1e-8) {
          if (startPhase === 'go') { startPhase = 'playing'; startNumber = null; }
          else if (startNumber > 1) { startNumber--; startRemaining = 1; }
          else { startPhase = 'go'; startNumber = 'GO!'; startRemaining = .8; releasedThisTick = true; }
          publish();
        }
      }
      if (status !== 'active' || !(delta > 0)) return;
      if (stage === 5 && lesson === 'nepa-restored') {
        feedbackTime -= delta;
        if (feedbackTime <= 1e-8) { finish('completed'); return; }
      }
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
        if (exerciseIndex === 4) { transition = 'completion'; remaining = 1.4; }
        if (exerciseIndex === 5) goStage(2);
        else publish();
      } else if (transition === 'completion') {
        remaining -= delta;
        if (remaining <= 1e-8) advance();
      }
    },
    enter({ funded = false, retry = false, exploring = false } = {}) {
      if (status !== 'idle' || suspended() || exploring || (!funded && !retry)) return false;
      if (retry) { startCountdown(); return false; }
      const stored = storedOutcome();
      if (stored === 'completed' || stored === 'dismissed') {
        status = stored;
        startCountdown();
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
  const completion = root.querySelector('#tutorial-completion');
  const waiting = snapshot.startPhase === 'complete';
  const confirmHint = root.querySelector('#begin-auction-gamepad-hint');
  if (confirmHint) confirmHint.hidden = snapshot.inputMode !== 'gamepad';
  if (completion) {
    if (waiting && !completion.open) {
      completion.showModal();
      root.querySelector('#begin-auction')?.focus({ preventScroll: true });
    } else if (!waiting && completion.open) completion.close();
  }
  const startOverlay = root.querySelector('#mission-start');
  if (startOverlay) {
    startOverlay.hidden = !snapshot.handoff;
    startOverlay.dataset.phase = snapshot.startPhase;
  }
  const number = root.querySelector('#mission-start-number');
  if (number && number.textContent !== String(snapshot.startNumber ?? '')) {
    number.textContent = snapshot.startNumber ?? '';
    const reduced = root.ownerDocument?.defaultView?.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (!reduced) number.animate?.([{ opacity: 0, transform: 'scale(1.3)' }, { opacity: 1, transform: 'scale(1)' }], { duration: 400, easing: 'cubic-bezier(.2,.8,.2,1)' });
  }
  const label = root.querySelector('.gameplay-tutorial-label');
  if (label) label.textContent = `TUTORIAL · ${snapshot.stage}/5`;
  const overlay = root.querySelector('#gameplay-tutorial');
  if (overlay) overlay.hidden = !snapshot.active;
  const skipHint = root.querySelector('#gameplay-tutorial-skip-hint');
  if (skipHint) skipHint.hidden = snapshot.inputMode !== 'gamepad';
  const retry = root.querySelector('#gameplay-tutorial-audio-retry');
  if (retry) retry.hidden = !(snapshot.active && snapshot.stage === 2 && snapshot.announcementError);
  const audioStatus = root.querySelector('#gameplay-tutorial-audio-status');
  if (audioStatus) audioStatus.textContent = snapshot.announcementError || '';
  const prompt = root.querySelector('#gameplay-tutorial-prompt');
  if (prompt) {
    prompt.dataset.visible = String(snapshot.active && snapshot.promptVisible);
    prompt.setAttribute('aria-hidden', String(!snapshot.active || !snapshot.promptVisible));
    if (snapshot.promptVisible && prompt.dataset.exercise !== snapshot.exercise) {
      const reduced = root.ownerDocument?.defaultView?.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
      if (!reduced) prompt.animate?.([{ opacity: 0 }, { opacity: 1 }], { duration: 180, easing: 'ease-out' });
    }
    prompt.dataset.exercise = snapshot.exercise;
    const instruction = root.querySelector('#gameplay-tutorial-instruction');
    const explanation = root.querySelector('#gameplay-tutorial-explanation');
    if (explanation) explanation.textContent = snapshot.exercise === 'nepa-outage' ? 'Power outages temporarily interrupt lighting and radio broadcasts.' : '';
    const keycaps = root.querySelector('#gameplay-tutorial-keycaps');
    const hint = TUTORIAL_MOVEMENT_HINTS[snapshot.exercise];
    if (instruction) instruction.textContent = hint?.text || '';
    if (keycaps) {
      const doc = root.ownerDocument;
      const keys = snapshot.stage === 2 && snapshot.announcementError && snapshot.inputMode === 'gamepad' ? [['X', 'X / Square: retry announcement']] : hint?.[snapshot.inputMode] || [];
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
  'nepa-outage': { text: 'NEPA don take light!', keyboard: [], gamepad: [] },
  'nepa-restored': { text: 'Up NEPA!', keyboard: [], gamepad: [] },
  listen: { text: 'Listen to the auctioneer.', keyboard: [], gamepad: [] },
  locate: { text: 'Locate the announced Bronze.', keyboard: [], gamepad: [] },
  liquidate: { text: 'Liquidate the announced Bronze.', keyboard: [['E']], gamepad: [['X', 'X / Square: liquidate']] },
  'correct-bronze': { text: 'Find the highlighted Bronze announced by the auctioneer.', keyboard: [], gamepad: [] },
  practice: { text: '✓ Practice liquidation — proceeds fund the Sisterhood’s BBLs.', keyboard: [], gamepad: [] },
  'watch-cupid': { text: 'Watch out for the CUPIDs. They will try to block your path.', keyboard: [], gamepad: [] },
  evade: { text: 'Evade the CUPID. Move away and sprint.', keyboard: [['Shift'], ['W'], ['A'], ['S'], ['D']], gamepad: [['L3'], ['LS']] },
  'stage-complete': { text: '✓ Movement complete', keyboard: [], gamepad: [] },
});
