const DEFAULT_SCREEN_MARGIN_X = 96;
const DEFAULT_SCREEN_MARGIN_TOP = 64;
const DEFAULT_SCREEN_MARGIN_BOTTOM = 92;

/**
 * Reusable 3D contextual interaction prompt controller.
 *
 * Projects interactive world objects (Bronzes, vehicles, posters, signage,
 * power-ups, characters) into screen space so the active prompt stays anchored
 * to its 3D object, oriented toward the camera, constant in on-screen size,
 * hidden when out of range or obstructed, and prioritized so prompts never overlap.
 */
export function createInteractionPromptController({
  THREE,
  element,
  camera,
  isViewClear = null,
  viewport = () => ({
    width: typeof window !== 'undefined' ? window.innerWidth : 1280,
    height: typeof window !== 'undefined' ? window.innerHeight : 720,
  }),
}) {
  const keyEl = element?.querySelector?.('[data-prompt-key]') ?? null;
  const labelEl = element?.querySelector?.('[data-prompt-label]') ?? null;

  // Pre-allocated math helpers (zero per-frame allocations).
  const proj = new THREE.Vector3();
  const anchor = new THREE.Vector3();

  let activeCandidate = null;
  let activeId = null;
  let displayedX = 0;
  let displayedY = 0;
  let hasScreenPos = false;

  function hide() {
    activeCandidate = null;
    activeId = null;
    hasScreenPos = false;
    if (!element) return;
    if (!element.hidden) element.hidden = true;
    element.removeAttribute?.('data-visible');
    element.removeAttribute?.('data-kind');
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

  function update({ active = false, actorPos = null, actorYaw = null, candidates = [] } = {}) {
    if (!element || !active || !candidates.length) {
      hide();
      return null;
    }

    const { width, height } = viewport();
    let best = null;
    let bestScore = Infinity;
    let bestScreenX = 0;
    let bestScreenY = 0;

    for (let i = 0; i < candidates.length; i++) {
      const candidate = candidates[i];
      if (!candidate || !candidate.position) continue;
      const range = Number(candidate.range);
      if (Number.isFinite(range) && candidate.distance > range) continue;

      const { x, y, z } = candidate.position;
      anchor.set(x, y, z);
      proj.copy(anchor).project(camera);

      // Behind camera or outside visible viewport frustum.
      if (proj.z < -1 || proj.z > 1 || Math.abs(proj.x) > 0.96 || Math.abs(proj.y) > 0.94) continue;

      // Line-of-sight obstruction check (buildings, stalls, other vehicles).
      if (!candidate.alreadyCleared && isViewClear) {
        if (!isViewClear(camera.position, anchor, candidate.subject ?? null)) continue;
      }

      const score = scoreCandidate(candidate, proj.x, proj.y, actorPos, actorYaw);
      if (score >= bestScore) continue;

      bestScore = score;
      best = candidate;
      bestScreenX = ((proj.x + 1) * 0.5) * width;
      bestScreenY = ((1 - proj.y) * 0.5) * height;
    }

    if (!best) {
      hide();
      return null;
    }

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

    activeCandidate = best;
    activeId = best.id;

    if (keyEl && keyEl.textContent !== best.key) keyEl.textContent = best.key;
    if (labelEl && labelEl.textContent !== best.label) labelEl.textContent = best.label;
    element.setAttribute?.('data-kind', best.kind || 'object');
    element.setAttribute?.('aria-label', `${best.label} (${best.key})`);
    element.setAttribute?.('data-visible', 'true');
    if (element.style) {
      element.style.transform = `translate3d(${displayedX.toFixed(1)}px, ${displayedY.toFixed(1)}px, 0) translate(-50%, -100%)`;
    }
    if (element.hidden) element.hidden = false;
    return best;
  }

  function triggerActive() {
    if (!activeCandidate || typeof activeCandidate.onTrigger !== 'function') return false;
    return activeCandidate.onTrigger(activeCandidate) !== false;
  }

  element?.addEventListener?.('click', event => {
    event?.stopPropagation?.();
    if (triggerActive()) {
      element.blur?.();
    }
  });

  return {
    update,
    hide,
    triggerActive,
    getActive: () => activeCandidate,
  };
}
