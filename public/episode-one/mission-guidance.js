const FADE_SWAP_MS = 180;

export const MISSION_OBJECTIVES = {
  listen: {
    id: 'listen',
    segments: [
      { text: 'Listen to ' },
      { text: 'Restitution FM', highlight: true },
      { text: '.' },
    ],
  },
  locate: {
    id: 'locate',
    segments: [
      { text: 'Locate an ' },
      { text: 'eligible Bronze', highlight: true },
      { text: '.' },
    ],
  },
  evade: {
    id: 'evade',
    segments: [
      { text: 'Evade the ' },
      { text: 'CUPIDs', highlight: true },
      { text: '.' },
    ],
  },
  continueFunding: {
    id: 'continue-funding',
    segments: [
      { text: 'Continue funding ' },
      { text: 'the Society\u2019s BBLs', highlight: true },
      { text: '.' },
    ],
  },
  clinic: {
    id: 'clinic',
    segments: [
      { text: 'Enter the ' },
      { text: 'Restitution Biolab', highlight: true },
      { text: '.' },
    ],
  },
};

export function resolveContinueFundingObjective(beneficiaryCount, soleBeneficiaryName = '') {
  if (beneficiaryCount === 1) {
    const trimmed = String(soleBeneficiaryName || '').trim();
    const label = !trimmed || trimmed.toUpperCase() === 'VENUS' ? 'Venus' : trimmed;
    return {
      id: 'continue-funding',
      segments: [
        { text: 'Continue funding ' },
        { text: `${label}\u2019s BBL`, highlight: true },
        { text: '.' },
      ],
    };
  }
  return MISSION_OBJECTIVES.continueFunding;
}

export function resolveMissionObjective(state = {}) {
  if (!state || !state.active || state.hidden) return null;
  if (state.clinicReady) return MISSION_OBJECTIVES.clinic;
  if (state.encircled) return MISSION_OBJECTIVES.evade;
  if (state.announcing) return MISSION_OBJECTIVES.locate;
  if ((Number(state.collectedCount) || 0) > 0 && (Number(state.fundPercent) || 0) < 100) {
    return resolveContinueFundingObjective(state.beneficiaryCount, state.soleBeneficiaryName);
  }
  return state.radioPlaying && !state.blackout ? MISSION_OBJECTIVES.listen : null;
}

export function formatObjectiveText(objective) {
  if (!objective || !Array.isArray(objective.segments)) return '';
  return objective.segments.map(part => part.text).join('');
}

function renderObjectiveSegments(target, objective) {
  if (!target || !objective) return;
  const doc = target.ownerDocument || (typeof document !== 'undefined' ? document : null);
  if (typeof target.replaceChildren === 'function' && doc && typeof doc.createElement === 'function') {
    const nodes = objective.segments.map(part => {
      if (part.highlight) {
        const strong = doc.createElement('strong');
        strong.className = 'mission-guidance-key';
        strong.textContent = part.text;
        return strong;
      }
      return doc.createTextNode ? doc.createTextNode(part.text) : part.text;
    });
    target.replaceChildren(...nodes);
  } else {
    target.textContent = formatObjectiveText(objective);
  }
}

export function createMissionGuidance(container, { reduced = () => false, onVisibilityChange = () => {} } = {}) {
  let currentId = null;
  let pendingId = null;
  let swapTimer = null;

  function clearSwapTimer() {
    if (swapTimer !== null) clearTimeout(swapTimer);
    swapTimer = null;
    pendingId = null;
  }

  function setVisible(visible) {
    container.dataset.visible = String(visible);
    if (container.hidden !== !visible) {
      container.hidden = !visible;
      onVisibilityChange();
    }
  }

  function applyObjective(objective) {
    if (!container) return;
    const textEl = container.querySelector?.('.mission-guidance-text') ?? container;
    renderObjectiveSegments(textEl, objective);
    currentId = objective.id;
    container.dataset && (container.dataset.objective = objective.id);
    container.removeAttribute?.('data-transitioning');
    setVisible(true);
  }

  function hide() {
    clearSwapTimer();
    currentId = null;
    if (!container) return;
    container.removeAttribute?.('data-transitioning');
    setVisible(false);
  }

  function update(state) {
    const next = resolveMissionObjective(state);
    if (!next) {
      hide();
      return null;
    }

    if (!container) {
      currentId = next.id;
      return next;
    }

    if (currentId === next.id && pendingId === null && !container.hidden) {
      return next;
    }

    if (pendingId === next.id) {
      return next;
    }

    clearSwapTimer();

    // First reveal or reduced motion: swap immediately without fade delay.
    if (!currentId || container.hidden || (currentId === 'listen' && !state.radioPlaying) || reduced()) {
      applyObjective(next);
      return next;
    }

    // Brief fade-out then swap and fade-in when replacing an existing instruction.
    pendingId = next.id;
    container.setAttribute?.('data-transitioning', 'true');
    swapTimer = setTimeout(() => {
      swapTimer = null;
      pendingId = null;
      applyObjective(next);
    }, FADE_SWAP_MS);

    return next;
  }

  return {
    update,
    hide,
    dispose: hide,
    get currentId() { return currentId; },
  };
}
