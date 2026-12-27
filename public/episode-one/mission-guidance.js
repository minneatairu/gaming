const FADE_SWAP_MS = 180;

export const MISSION_OBJECTIVES = {
  listen: {
    id: 'listen',
    segments: [
      { text: 'Listen to the ' },
      { text: 'auctioneer', highlight: true },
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
      { text: 'SB²\u2019s BBLs', highlight: true },
      { text: '.' },
    ],
  },
  clinic: {
    id: 'clinic',
    segments: [
      { text: 'Enter the ' },
      { text: 'BBL Clinic', highlight: true },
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
  return MISSION_OBJECTIVES.listen;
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

export function createMissionGuidance(container, { reduced = () => false } = {}) {
  let currentId = null;
  let pendingId = null;
  let swapTimer = null;

  function getTextNode() {
    if (!container) return null;
    return container.querySelector?.('.mission-guidance-text') ?? container;
  }

  function clearSwapTimer() {
    if (swapTimer !== null) {
      clearTimeout(swapTimer);
      swapTimer = null;
    }
    pendingId = null;
  }

  function applyObjective(objective) {
    if (!container) return;
    const textEl = getTextNode();
    renderObjectiveSegments(textEl, objective);
    currentId = objective.id;
    container.dataset && (container.dataset.objective = objective.id);
    container.dataset && (container.dataset.visible = 'true');
    container.removeAttribute?.('data-transitioning');
    container.hidden = false;
  }

  function hide() {
    clearSwapTimer();
    currentId = null;
    if (!container) return;
    container.dataset && (container.dataset.visible = 'false');
    container.removeAttribute?.('data-transitioning');
    container.hidden = true;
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
    if (!currentId || container.hidden || reduced()) {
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

  function dispose() {
    hide();
  }

  return {
    update,
    hide,
    dispose,
    get currentId() { return currentId; },
  };
}
