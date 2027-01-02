const DEFAULT_SCREEN_MARGIN_X = 96;
const DEFAULT_SCREEN_MARGIN_TOP = 64;
const DEFAULT_SCREEN_MARGIN_BOTTOM = 92;
const DEFAULT_FOCUS_DWELL_MS = 750;
const DEFAULT_FOCUS_RADIUS = 0.36;

/**
 * Reusable 3D contextual interaction prompt controller.
 *
 * Projects interactive world objects (Bronzes, vehicles, posters, signage,
 * power-ups, characters) into screen space so the active prompt stays anchored
 * to its 3D object, oriented toward the camera, constant in on-screen size,
 * hidden when out of range or obstructed, and prioritized so prompts never overlap.
 *
 * Candidates with `focusDwellMs > 0` (such as vehicle inscriptions) use intentional
 * focus-based activation: they only activate when no higher-priority gameplay
 * interaction is available and the player's camera remains aimed within `focusRadius`
 * of the inscription for `focusDwellMs` milliseconds, dismissing immediately when
 * the player looks away, moves out of range, or loses visibility.
 */
export function createInteractionPromptController({
  THREE,
  element,
  camera,
  isViewClear = null,
  keyLabel = key => key,
  now = () => (typeof performance !== 'undefined' ? performance.now() : Date.now()),
  viewport = () => ({
    width: typeof window !== 'undefined' ? window.innerWidth : 1280,
    height: typeof window !== 'undefined' ? window.innerHeight : 720,
  }),
}) {
  const nameEl = element?.querySelector?.('[data-prompt-name]') ?? null;
  const keyEl = element?.querySelector?.('[data-prompt-key]') ?? null;
  const labelEl = element?.querySelector?.('[data-prompt-label]') ?? null;
  const secondaryEl = element?.querySelector?.('[data-prompt-secondary]') ?? null;
  const secondaryKeyEl = element?.querySelector?.('[data-prompt-secondary-key]') ?? null;
  const secondaryIconEl = element?.querySelector?.('[data-prompt-secondary-icon]') ?? null;
  const secondaryLabelEl = element?.querySelector?.('[data-prompt-secondary-label]') ?? null;

  // Pre-allocated math helpers (zero per-frame allocations).
  const proj = new THREE.Vector3();
  const focusProj = new THREE.Vector3();
  const anchor = new THREE.Vector3();
  const focusAnchor = new THREE.Vector3();

  let activeCandidate = null;
  let activeId = null;
  let displayedX = 0;
  let displayedY = 0;
  let hasScreenPos = false;
  let focusedId = null;
  let focusStartedAt = 0;
  let lastSecondaryIcon = null;
  let sparkleTimer = null;

  function clearDisplay() {
    activeCandidate?.nameLabel?.removeAttribute?.('data-interaction-active');
    activeCandidate = null;
    activeId = null;
    hasScreenPos = false;
    if (!element) return;
    if (!element.hidden) element.hidden = true;
    element.removeAttribute?.('data-visible');
    element.removeAttribute?.('data-kind');
    element.removeAttribute?.('data-has-secondary');
    if (secondaryEl && !secondaryEl.hidden) secondaryEl.hidden = true;
  }

  function resetFocus() {
    focusedId = null;
    focusStartedAt = 0;
  }

  function hide() {
    resetFocus();
    clearDisplay();
  }

  function scoreCandidate(candidate, ndcX, ndcY, actorPos, actorYaw) {
    const range = Math.max(0.001, candidate.range || 12);
    const distRatio = Math.min(1, Math.max(0, candidate.distance / range));
    const cameraAim = Math.hypot(ndcX, ndcY); // 0 at center of view

    // Alignment with Venus's facing direction (if actor heading is available).
    let facingPenalty = 0.5;
    if (actorPos && typeof actorYaw === 'number') {
      const dx = candidate.position.x - actorPos.x;
      const dz = candidate.position.z - actorPos.z;
      const horiz = Math.hypot(dx, dz);
      if (horiz > 0.05) {
        const fx = Math.sin(actorYaw);
        const fz = Math.cos(actorYaw);
        const dot = (dx * fx + dz * fz) / horiz; // +1 directly ahead, -1 behind
        facingPenalty = (1 - dot) * 0.5; // 0 directly ahead, 1 behind
      } else {
        facingPenalty = 0;
      }
    }

    const priorityBoost = Number(candidate.priority) || 0;
    return distRatio * 0.9 + cameraAim * 0.85 + facingPenalty * 0.75 - priorityBoost;
  }

  function showCandidate(best, bestScreenX, bestScreenY, width, height) {
    const clampedX = Math.max(DEFAULT_SCREEN_MARGIN_X, Math.min(width - DEFAULT_SCREEN_MARGIN_X, bestScreenX));
    const clampedY = Math.max(DEFAULT_SCREEN_MARGIN_TOP, Math.min(height - DEFAULT_SCREEN_MARGIN_BOTTOM, bestScreenY));

    const switchedTarget = best.id !== activeId;
    if (switchedTarget || !hasScreenPos) {
      // Snap immediately when switching targets so the prompt never drifts between unrelated objects.
      displayedX = clampedX;
      displayedY = clampedY;
      hasScreenPos = true;
    } else {
      // Smoothly follow moving anchors (vehicles, characters, camera orbits) without jitter.
      displayedX += (clampedX - displayedX) * 0.45;
      displayedY += (clampedY - displayedY) * 0.45;
    }

    if (activeCandidate?.nameLabel !== best.nameLabel) {
      activeCandidate?.nameLabel?.removeAttribute?.('data-interaction-active');
    }
    best.nameLabel?.setAttribute?.('data-interaction-active', 'true');
    if (nameEl) {
      nameEl.textContent = best.name ?? '';
      nameEl.hidden = !best.name;
    }
    activeCandidate = best;
    activeId = best.id;

    const key = keyLabel(best.key);
    if (keyEl) {
      if (keyEl.textContent !== key) keyEl.textContent = key;
      keyEl.hidden = !key;
    }
    if (labelEl && labelEl.textContent !== best.label) labelEl.textContent = best.label;

    const secondary = best.secondary && typeof best.secondary === 'object' ? best.secondary : null;
    if (secondaryEl) {
      if (secondary) {
        const secKey = secondary.key ?? 'F';
        const secLabel = secondary.label ?? '';
        if (secondaryKeyEl && secondaryKeyEl.textContent !== secKey) secondaryKeyEl.textContent = secKey;
        if (secondaryLabelEl && secondaryLabelEl.textContent !== secLabel) secondaryLabelEl.textContent = secLabel;
        if (secondaryIconEl) {
          const nextIcon = secondary.iconHtml ?? '';
          if (nextIcon !== lastSecondaryIcon) {
            secondaryIconEl.innerHTML = nextIcon;
            lastSecondaryIcon = nextIcon;
          }
          secondaryIconEl.hidden = !nextIcon;
        }
        secondaryEl.setAttribute?.('data-marked', secondary.marked ? 'true' : 'false');
        secondaryEl.setAttribute?.('aria-label', `${secLabel} (${secKey})`);
        if (secondaryEl.hidden) secondaryEl.hidden = false;
        element.setAttribute?.('data-has-secondary', 'true');
      } else {
        if (!secondaryEl.hidden) secondaryEl.hidden = true;
        element.removeAttribute?.('data-has-secondary');
      }
    }

    element.setAttribute?.('data-kind', best.kind || 'object');
    element.setAttribute?.('aria-label', key ? `${best.label} (${key})` : best.label);
    element.setAttribute?.('data-visible', 'true');
    if (element.style) {
      element.style.transform = `translate3d(${displayedX.toFixed(1)}px, ${displayedY.toFixed(1)}px, 0) translate(-50%, -100%)`;
    }
    if (element.hidden) element.hidden = false;
    // Wrapped names and actions share a single measured stack, kept inside the viewport.
    const bounds = element.getBoundingClientRect?.();
    if (bounds?.width && bounds?.height && element.style) {
      displayedX = Math.max(bounds.width / 2 + 12, Math.min(width - bounds.width / 2 - 12, displayedX));
      displayedY = Math.max(bounds.height + 12, Math.min(height - 12, displayedY));
      element.style.transform = `translate3d(${displayedX.toFixed(1)}px, ${displayedY.toFixed(1)}px, 0) translate(-50%, -100%)`;
    }
    return best;
  }

  function update({ active = false, actorPos = null, actorYaw = null, candidates = [] } = {}) {
    if (!element || !active || !candidates.length) {
      hide();
      return null;
    }

    const { width, height } = viewport();
    let bestStandard = null;
    let bestStandardScore = Infinity;
    let bestStandardScreenX = 0;
    let bestStandardScreenY = 0;

    let bestFocus = null;
    let bestFocusAim = Infinity;
    let bestFocusScreenX = 0;
    let bestFocusScreenY = 0;

    for (let i = 0; i < candidates.length; i++) {
      const candidate = candidates[i];
      if (!candidate || !candidate.position) continue;
      const range = Number(candidate.range);
      if (Number.isFinite(range) && candidate.distance > range) continue;

      const { x, y, z } = candidate.position;
      anchor.set(x, y, z);
      proj.copy(anchor).project(camera);

      // Behind camera or outside visible viewport frustum.
      const inView = proj.z >= -1 && proj.z <= 1 && Math.abs(proj.x) <= 0.96 && Math.abs(proj.y) <= 0.94;
      if (!inView && !candidate.allowOffscreen) continue;

      // Line-of-sight obstruction check (buildings, stalls, other vehicles).
      if (!candidate.alreadyCleared && isViewClear) {
        const sightPos = candidate.focusPosition ?? anchor;
        focusAnchor.set(sightPos.x, sightPos.y, sightPos.z);
        if (!isViewClear(camera.position, focusAnchor, candidate.subject ?? null)) continue;
      }

      const screenX = inView ? ((proj.x + 1) * 0.5) * width : width * 0.5;
      const screenY = inView ? ((1 - proj.y) * 0.5) * height : height - DEFAULT_SCREEN_MARGIN_BOTTOM;
      const dwellMs = Number(candidate.focusDwellMs) || 0;

      if (dwellMs > 0) {
        // Measure camera aim directly toward the inscription itself when focusPosition is provided.
        let aimNdcX = proj.x;
        let aimNdcY = proj.y;
        if (candidate.focusPosition) {
          const fp = candidate.focusPosition;
          focusAnchor.set(fp.x, fp.y, fp.z);
          focusProj.copy(focusAnchor).project(camera);
          if (focusProj.z < -1 || focusProj.z > 1) continue;
          aimNdcX = focusProj.x;
          aimNdcY = focusProj.y;
        }
        const focusRadius = Number(candidate.focusRadius) > 0 ? Number(candidate.focusRadius) : DEFAULT_FOCUS_RADIUS;
        const focusAim = Math.hypot(aimNdcX, aimNdcY);
        if (focusAim > focusRadius) continue;

        // Prioritize the focused inscription closest to the center of the player's view.
        if (focusAim < bestFocusAim) {
          bestFocusAim = focusAim;
          bestFocus = candidate;
          bestFocusScreenX = screenX;
          bestFocusScreenY = screenY;
        }
        continue;
      }

      const score = scoreCandidate(candidate, inView ? proj.x : 0, inView ? proj.y : 0, actorPos, actorYaw);
      if (score >= bestStandardScore) continue;

      bestStandardScore = score;
      bestStandard = candidate;
      bestStandardScreenX = screenX;
      bestStandardScreenY = screenY;
    }

    // Any higher-priority gameplay interaction suppresses focus-gated vehicle inscription prompts.
    if (bestStandard) {
      resetFocus();
      return showCandidate(bestStandard, bestStandardScreenX, bestStandardScreenY, width, height);
    }

    if (!bestFocus) {
      hide();
      return null;
    }

    const currentTime = now();
    if (focusedId !== bestFocus.id) {
      focusedId = bestFocus.id;
      focusStartedAt = currentTime;
    }

    const requiredDwell = Number(bestFocus.focusDwellMs) || DEFAULT_FOCUS_DWELL_MS;
    if (currentTime - focusStartedAt < requiredDwell) {
      clearDisplay();
      return null;
    }

    return showCandidate(bestFocus, bestFocusScreenX, bestFocusScreenY, width, height);
  }

  function triggerActive() {
    if (!activeCandidate || typeof activeCandidate.onTrigger !== 'function') return false;
    return activeCandidate.onTrigger(activeCandidate) !== false;
  }

  function triggerSecondary() {
    const secondary = activeCandidate?.secondary;
    if (!secondary || typeof secondary.onTrigger !== 'function') return false;
    return secondary.onTrigger(activeCandidate) !== false;
  }

  function flashSecondarySparkle() {
    if (!secondaryEl || typeof setTimeout !== 'function') return;
    clearTimeout(sparkleTimer);
    secondaryEl.removeAttribute?.('data-sparkle');
    void secondaryEl.offsetWidth;
    secondaryEl.setAttribute?.('data-sparkle', 'true');
    sparkleTimer = setTimeout(() => {
      secondaryEl.removeAttribute?.('data-sparkle');
    }, 520);
  }

  element?.addEventListener?.('click', event => {
    event?.stopPropagation?.();
    if (event?.target?.closest?.('[data-prompt-secondary]')) {
      if (triggerSecondary()) {
        event.target.closest('[data-prompt-secondary]')?.blur?.();
      }
      return;
    }
    if (triggerActive()) {
      element.blur?.();
    }
  });

  return {
    update,
    hide,
    triggerActive,
    triggerSecondary,
    flashSecondarySparkle,
    getActive: () => activeCandidate,
  };
}
