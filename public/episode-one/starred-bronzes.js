// Discovery-based Starred Bronzes state & Y2K gold-with-pink-outline five-pointed star helpers.
// Strictly session-scoped (cleared on chapter restart or new game, preserved across auction rounds).

export const STAR_COLORS = Object.freeze({
  gold: '#FFD54A',
  goldLight: '#FFF0A6',
  pinkOutline: '#FF5FA2',
  pinkGlow: 'rgba(255, 95, 162, 0.45)',
});

// Crisp 5-pointed star polygon coordinates in a 0..16 viewBox.
const STAR_POINTS_16 = '8,1.35 9.96,5.32 14.34,5.96 11.17,9.05 11.92,13.42 8,11.35 4.08,13.42 4.83,9.05 1.66,5.96 6.04,5.32';

/**
 * Renders an inline SVG five-pointed gold star with pink outline.
 * - `filled: true`: filled gold (#FFD54A) with pink outline (#FF5FA2) for marked Bronzes.
 * - `filled: false`: hollow outlined star with pink outer contour and gold inner line for unmarked Bronzes.
 */
export function starIconSvg({ filled = true, size = 16 } = {}) {
  const attrs = `viewBox="0 0 16 16" width="${size}" height="${size}" aria-hidden="true"`;
  if (filled) {
    return `<svg ${attrs}><polygon points="${STAR_POINTS_16}" fill="${STAR_COLORS.gold}" stroke="${STAR_COLORS.pinkOutline}" stroke-width="1.55" stroke-linejoin="round"/></svg>`;
  }
  return `<svg ${attrs}><polygon points="${STAR_POINTS_16}" fill="none" stroke="${STAR_COLORS.pinkOutline}" stroke-width="2.1" stroke-linejoin="round"/><polygon points="${STAR_POINTS_16}" fill="none" stroke="${STAR_COLORS.gold}" stroke-width="1.05" stroke-linejoin="round"/></svg>`;
}

/**
 * Draws a crisp five-pointed gold star with a pink outline on a 2D canvas context.
 */
export function drawStarCanvas(
  ctx,
  cx,
  cy,
  outerRadius = 7.4,
  innerRadius = 3.25,
  {
    filled = true,
    fillColor = STAR_COLORS.gold,
    strokeColor = STAR_COLORS.pinkOutline,
    lineWidth = 1.65,
    highlight = false,
  } = {},
) {
  ctx.save();
  ctx.translate(cx, cy);

  if (highlight) {
    ctx.beginPath();
    ctx.arc(0, 0, outerRadius + 4.5, 0, Math.PI * 2);
    ctx.fillStyle = STAR_COLORS.pinkGlow;
    ctx.fill();
  }

  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const angle = -Math.PI / 2 + (i * Math.PI) / 5;
    const r = i % 2 === 0 ? outerRadius : innerRadius;
    const x = Math.cos(angle) * r;
    const y = Math.sin(angle) * r;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();

  if (filled) {
    ctx.fillStyle = fillColor;
    ctx.fill();
  }
  ctx.strokeStyle = strokeColor;
  ctx.lineWidth = lineWidth;
  ctx.lineJoin = 'round';
  ctx.stroke();

  if (!filled) {
    ctx.strokeStyle = fillColor;
    ctx.lineWidth = Math.max(0.85, lineWidth * 0.55);
    ctx.stroke();
  }
  ctx.restore();
}

export function resolveBronzeThumbnail(lot) {
  if (!lot) return null;
  if (typeof lot.image === 'string' && lot.image.trim()) return lot.image.trim();
  if (typeof lot.thumbnail === 'string' && lot.thumbnail.trim()) return lot.thumbnail.trim();
  if (typeof lot.name === 'string' && lot.name.trim()) {
    return /leopard/i.test(lot.name) ? '/leopard.png' : '/bronze.png';
  }
  return '/bronze.png';
}

/**
 * Creates a lightweight, deduplicated, session-only store of player-starred Bronzes.
 * Stores stationary last-known map/world coordinates (never live-tracking).
 */
export function createStarredBronzesStore({ now = () => Date.now() } = {}) {
  const entries = new Map();
  const listeners = new Set();

  function emit(change) {
    for (const listener of listeners) {
      try {
        listener(change);
      } catch {
        // Ignore subscriber errors so store integrity stays intact.
      }
    }
  }

  function cloneEntry(entry) {
    return entry ? { ...entry } : null;
  }

  function mark(payload) {
    if (!payload || typeof payload.id !== 'string' || !payload.id.trim()) {
      return { changed: false, action: 'invalid', entry: null };
    }
    const id = payload.id.trim();
    if (entries.has(id)) {
      return { changed: false, action: 'duplicate', entry: cloneEntry(entries.get(id)) };
    }
    if (!Number.isFinite(payload.x) || !Number.isFinite(payload.z)) {
      return { changed: false, action: 'invalid', entry: null };
    }
    const entry = Object.freeze({
      id,
      name: typeof payload.name === 'string' && payload.name.trim() ? payload.name.trim() : 'Benin Bronze',
      // Stationary street-local coordinates for the minimap & expanded tactical map.
      x: payload.x,
      z: payload.z,
      // Recorded world-space coordinates at the time Venus marked the object.
      worldX: Number.isFinite(payload.worldX) ? payload.worldX : payload.x,
      worldY: Number.isFinite(payload.worldY) ? payload.worldY : 0,
      worldZ: Number.isFinite(payload.worldZ) ? payload.worldZ : payload.z,
      thumbnail: payload.thumbnail === null ? null : resolveBronzeThumbnail(payload),
      markedAt: now(),
    });
    entries.set(id, entry);
    emit({ action: 'marked', entry: cloneEntry(entry) });
    return { changed: true, action: 'marked', entry: cloneEntry(entry) };
  }

  function unmark(id) {
    if (typeof id !== 'string' || !entries.has(id)) {
      return { changed: false, action: 'missing', entry: null };
    }
    const removed = entries.get(id);
    entries.delete(id);
    emit({ action: 'unmarked', entry: cloneEntry(removed) });
    return { changed: true, action: 'unmarked', entry: cloneEntry(removed) };
  }

  function toggle(payload) {
    if (!payload || typeof payload.id !== 'string' || !payload.id.trim()) {
      return { changed: false, action: 'invalid', entry: null };
    }
    if (entries.has(payload.id.trim())) {
      return unmark(payload.id.trim());
    }
    return mark(payload);
  }

  function clear() {
    if (entries.size === 0) return false;
    const previous = Array.from(entries.values(), cloneEntry);
    entries.clear();
    emit({ action: 'cleared', removed: previous });
    return true;
  }

  return {
    mark,
    unmark,
    toggle,
    clear,
    isMarked: id => typeof id === 'string' && entries.has(id),
    get: id => (typeof id === 'string' && entries.has(id) ? cloneEntry(entries.get(id)) : null),
    list: () => Array.from(entries.values(), cloneEntry),
    count: () => entries.size,
    subscribe(listener) {
      if (typeof listener !== 'function') return () => {};
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}
