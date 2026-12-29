const FADE_SWAP_MS = 180;
export const SUBTITLE_SELECTOR = '[data-auction-caption], [data-radio-caption], [data-subtitle]';
export const SUBTITLE_GAP_PX = 14;
export const SUBTITLE_RETURN_DELAY_MS = 320;
const SUBTITLE_JITTER_TOLERANCE_PX = 2;
const DEFAULT_RESTING_BOTTOM_PX = 18;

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
      { text: 'SB²\u2019s BBLs', highlight: true },
      { text: '.' },
    ],
  },
  clinic: {
    id: 'clinic',
    segments: [
      { text: 'Enter the ' },
      { text: 'Quadrupedal Clinic', highlight: true },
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

export function isSubtitleElementVisible(el, win = typeof window !== 'undefined' ? window : null) {
  if (!el || el.hidden) return false;
  if (typeof el.textContent === 'string' && !el.textContent.trim()) return false;
  if (win && typeof win.getComputedStyle === 'function') {
    const style = win.getComputedStyle(el);
    if (style) {
      if (style.display === 'none' || style.visibility === 'hidden') return false;
      const opacity = Number.parseFloat(style.opacity);
      if (Number.isFinite(opacity) && opacity <= 0.05) return false;
    }
  }
  if (typeof el.getBoundingClientRect === 'function') {
    const rect = el.getBoundingClientRect();
    if (!rect || rect.height <= 0 || rect.width <= 0) return false;
  }
  return true;
}

export function computeSubtitleLiftPx({
  guidanceBottom,
  currentLiftPx = 0,
  subtitleTop,
  gapPx = SUBTITLE_GAP_PX,
}) {
  if (!Number.isFinite(guidanceBottom) || !Number.isFinite(subtitleTop)) return 0;
  const restingBottom = guidanceBottom + Math.max(0, Number(currentLiftPx) || 0);
  const desiredBottom = subtitleTop - gapPx;
  const rawLift = Math.max(0, Math.round(restingBottom - desiredBottom));
  if (
    currentLiftPx > 0 &&
    rawLift > 0 &&
    Math.abs(rawLift - currentLiftPx) <= SUBTITLE_JITTER_TOLERANCE_PX
  ) {
    return currentLiftPx;
  }
  return rawLift;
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

export function createMissionGuidance(
  container,
  {
    reduced = () => false,
    observeRoot = null,
    subtitleSelector = SUBTITLE_SELECTOR,
    gapPx = SUBTITLE_GAP_PX,
    returnDelayMs = SUBTITLE_RETURN_DELAY_MS,
  } = {},
) {
  let currentId = null;
  let pendingId = null;
  let swapTimer = null;
  let currentLiftPx = 0;
  let returnTimer = null;
  let syncScheduled = false;
  let syncRafId = null;
  let mutationObserver = null;
  let resizeObserver = null;
  let observedSubtitle = null;
  let disposed = false;

  const doc = container?.ownerDocument || (typeof document !== 'undefined' ? document : null);
  const win = doc?.defaultView || (typeof window !== 'undefined' ? window : null);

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

  function clearReturnTimer() {
    if (returnTimer !== null) {
      clearTimeout(returnTimer);
      returnTimer = null;
    }
  }

  function applyLiftPx(liftPx) {
    const nextLift = Math.max(0, Math.round(Number(liftPx) || 0));
    currentLiftPx = nextLift;
    if (!container) return;
    if (container.style && typeof container.style.setProperty === 'function') {
      container.style.setProperty('--mission-guidance-lift', `${nextLift}px`);
    }
    if (container.dataset) {
      container.dataset.subtitleActive = nextLift > 0 ? 'true' : 'false';
    }
  }

  function resolveSearchRoot() {
    if (observeRoot) return observeRoot;
    if (container && typeof container.closest === 'function') {
      const scope = container.closest('.episode-one');
      if (scope) return scope;
    }
    return doc?.body ?? doc ?? null;
  }

  function findActiveSubtitle() {
    const root = resolveSearchRoot();
    if (!root || typeof root.querySelectorAll !== 'function') return null;
    const nodes = root.querySelectorAll(subtitleSelector);
    let topMostEl = null;
    let topMostY = Infinity;
    for (const el of nodes) {
      if (!isSubtitleElementVisible(el, win)) continue;
      const rect = typeof el.getBoundingClientRect === 'function' ? el.getBoundingClientRect() : null;
      const top = rect && Number.isFinite(rect.top) ? rect.top : Infinity;
      if (!topMostEl || top < topMostY) {
        topMostEl = el;
        topMostY = top;
      }
    }
    return topMostEl;
  }

  function trackSubtitleResize(el) {
    if (!resizeObserver || observedSubtitle === el) return;
    if (observedSubtitle) {
      try { resizeObserver.unobserve(observedSubtitle); } catch {}
    }
    observedSubtitle = el;
    if (el) {
      try { resizeObserver.observe(el); } catch {}
    }
  }

  function syncSubtitleOffset({ immediate = false } = {}) {
    if (disposed || !container) return currentLiftPx;
    const activeSubtitle = findActiveSubtitle();
    trackSubtitleResize(activeSubtitle);

    if (activeSubtitle) {
      clearReturnTimer();
      const subRect = typeof activeSubtitle.getBoundingClientRect === 'function'
        ? activeSubtitle.getBoundingClientRect()
        : null;
      if (subRect && Number.isFinite(subRect.top) && subRect.height > 0) {
        const textNode = getTextNode();
        const textRect = textNode && typeof textNode.getBoundingClientRect === 'function'
          ? textNode.getBoundingClientRect()
          : null;
        const containerRect = typeof container.getBoundingClientRect === 'function'
          ? container.getBoundingClientRect()
          : null;
        const guidanceRect = (textRect && textRect.height > 0 && textRect.bottom > 0)
          ? textRect
          : containerRect;
        const hasGuidanceBox = Boolean(guidanceRect && guidanceRect.height > 0 && guidanceRect.bottom > 0);
        const guidanceBottom = hasGuidanceBox
          ? guidanceRect.bottom
          : (typeof win?.innerHeight === 'number' ? win.innerHeight - DEFAULT_RESTING_BOTTOM_PX : NaN);
        const nextLift = computeSubtitleLiftPx({
          guidanceBottom,
          currentLiftPx: hasGuidanceBox ? currentLiftPx : 0,
          subtitleTop: subRect.top,
          gapPx,
        });
        if (nextLift !== currentLiftPx) {
          applyLiftPx(nextLift);
        } else if (container.dataset && nextLift > 0) {
          container.dataset.subtitleActive = 'true';
        }
      }
      return currentLiftPx;
    }

    if (currentLiftPx <= 0) {
      clearReturnTimer();
      if (container.dataset) container.dataset.subtitleActive = 'false';
      return 0;
    }

    if (immediate || reduced() || returnDelayMs <= 0) {
      clearReturnTimer();
      applyLiftPx(0);
      return 0;
    }

    // Hold elevation briefly between consecutive dialogue lines so continuous subtitles never bounce.
    if (returnTimer === null) {
      returnTimer = setTimeout(() => {
        returnTimer = null;
        if (disposed) return;
        const stillVisible = findActiveSubtitle();
        if (stillVisible) {
          syncSubtitleOffset();
        } else {
          applyLiftPx(0);
        }
      }, returnDelayMs);
    }
    return currentLiftPx;
  }

  function scheduleSubtitleSync() {
    if (disposed || syncScheduled) return;
    syncScheduled = true;
    if (win && typeof win.requestAnimationFrame === 'function') {
      syncRafId = win.requestAnimationFrame(() => {
        syncRafId = null;
        syncScheduled = false;
        syncSubtitleOffset();
      });
    } else {
      syncScheduled = false;
      syncSubtitleOffset();
    }
  }

  function startSubtitleObservers() {
    const root = resolveSearchRoot();
    const MutationObs = win?.MutationObserver || (typeof MutationObserver === 'function' ? MutationObserver : null);
    if (MutationObs && root && typeof root.nodeType === 'number') {
      mutationObserver = new MutationObs(() => {
        scheduleSubtitleSync();
      });
      try {
        mutationObserver.observe(root, {
          childList: true,
          subtree: true,
          characterData: true,
          attributes: true,
          attributeFilter: ['hidden', 'style', 'class', 'data-auction-caption', 'data-radio-caption', 'data-subtitle'],
        });
      } catch {
        mutationObserver = null;
      }
    }

    const ResizeObs = win?.ResizeObserver || (typeof ResizeObserver === 'function' ? ResizeObserver : null);
    if (ResizeObs) {
      try {
        resizeObserver = new ResizeObs(() => {
          scheduleSubtitleSync();
        });
      } catch {
        resizeObserver = null;
      }
    }

    if (win && typeof win.addEventListener === 'function') {
      win.addEventListener('resize', scheduleSubtitleSync, { passive: true });
    }
  }

  function stopSubtitleObservers() {
    if (syncRafId !== null && win && typeof win.cancelAnimationFrame === 'function') {
      win.cancelAnimationFrame(syncRafId);
    }
    syncRafId = null;
    syncScheduled = false;
    clearReturnTimer();
    if (mutationObserver) {
      mutationObserver.disconnect();
      mutationObserver = null;
    }
    if (resizeObserver) {
      resizeObserver.disconnect();
      resizeObserver = null;
    }
    observedSubtitle = null;
    if (win && typeof win.removeEventListener === 'function') {
      win.removeEventListener('resize', scheduleSubtitleSync);
    }
  }

  startSubtitleObservers();

  function applyObjective(objective) {
    if (!container) return;
    const textEl = getTextNode();
    renderObjectiveSegments(textEl, objective);
    currentId = objective.id;
    container.dataset && (container.dataset.objective = objective.id);
    container.dataset && (container.dataset.visible = 'true');
    container.removeAttribute?.('data-transitioning');
    container.hidden = false;
    syncSubtitleOffset({ immediate: false });
  }

  function hide() {
    clearSwapTimer();
    clearReturnTimer();
    currentId = null;
    if (!container) return;
    container.dataset && (container.dataset.visible = 'false');
    container.removeAttribute?.('data-transitioning');
    container.hidden = true;
    applyLiftPx(0);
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
      syncSubtitleOffset();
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
    disposed = true;
    stopSubtitleObservers();
    hide();
  }

  return {
    update,
    syncSubtitleOffset,
    hide,
    dispose,
    get currentId() { return currentId; },
    get liftPx() { return currentLiftPx; },
  };
}
