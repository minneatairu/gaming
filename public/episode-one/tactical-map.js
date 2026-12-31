// Full-screen interactive tactical map of Igùn Street (Phase 3).
// Reuses the existing 2D cartography, world coordinates, and entity tracking
// without creating a secondary 3D scene or revealing Bronze locations.

import {
  DEFAULT_MAP_BOUNDS,
  createMinimapCartographyCache,
} from './minimap-cartography.js?v=terracotta-gate-v1';
import {
  STAR_COLORS,
  starIconSvg,
  drawStarCanvas,
} from './starred-bronzes.js?v=starred-bronzes-v1';

export const TACTICAL_MAP_ZOOM = Object.freeze({
  min: 1,
  max: 10,
  step: 1.25,
  focusZoom: 2.35,
});

export const TACTICAL_MAP_COLORS = Object.freeze({
  background: '#191410',
  venus: '#409cff',
  clinic: '#D58EAC',
  radio: '#92C5EB',
  arch: '#D97B59',
  stall: '#D8C3A5',
  vehicle: '#ffdf00',
  collector: '#ef4444',
  bronze: '#ef4444',
  extraction: '#ff2a8d',
  cupid: '#ff8a26',
  waypoint: '#e056fd',
  selection: '#f4e6d0',
  starredGold: STAR_COLORS.gold,
  starredPink: STAR_COLORS.pinkOutline,
});

export const CONTROL_HINTS = Object.freeze({
  keyboard: Object.freeze([
    { action: 'zoom', keys: 'Scroll / ±', label: 'Zoom' },
    { action: 'pan', keys: 'Drag / Arrows', label: 'Pan' },
    { action: 'select', keys: 'Click', label: 'Select' },
    { action: 'waypoint', keys: 'Click Road / W', label: 'Set / Remove Waypoint' },
    { action: 'recenter', keys: 'C', label: 'Recenter' },
    { action: 'reset', keys: 'R', label: 'Overview' },
    { action: 'back', keys: 'Esc / M', label: 'Back' },
  ]),
  gamepad: Object.freeze([
    { action: 'zoom', keys: 'LT / RT', label: 'Zoom' },
    { action: 'pan', keys: 'LS', label: 'Pan' },
    { action: 'select', keys: 'A', label: 'Select' },
    { action: 'waypoint', keys: 'X', label: 'Set / Remove Waypoint' },
    { action: 'recenter', keys: 'RS', label: 'Recenter' },
    { action: 'reset', keys: 'Y', label: 'Overview' },
    { action: 'back', keys: 'B / View', label: 'Back' },
  ]),
});

// Pure spatial camera helpers (isotropic meters-per-pixel, fixed north-up orientation).
export function computeOverviewCamera(bounds = DEFAULT_MAP_BOUNDS, viewportW = 800, viewportH = 600, padding = 0.06) {
  const spanX = Math.max(1e-6, bounds.east - bounds.west);
  const spanZ = Math.max(1e-6, bounds.north - bounds.south);
  const usableW = Math.max(1, viewportW * (1 - padding * 2));
  const usableH = Math.max(1, viewportH * (1 - padding * 2));
  const basePxPerMeter = Math.min(usableW / spanX, usableH / spanZ);
  return {
    centerX: (bounds.west + bounds.east) * 0.5,
    centerZ: (bounds.south + bounds.north) * 0.5,
    basePxPerMeter,
    zoom: TACTICAL_MAP_ZOOM.min,
  };
}

// Compute the initial zoomed-in camera when opening the expanded map:
// fills the available viewport while preserving isotropic architectural proportions,
// centered on Venus's current world position (clamped cleanly within map bounds).
export function computeInitialVenusCamera(
  bounds = DEFAULT_MAP_BOUNDS,
  viewportW = 800,
  viewportH = 600,
  venus = null,
  padding = 0.06,
) {
  const overview = computeOverviewCamera(bounds, viewportW, viewportH, padding);
  const spanX = Math.max(1e-6, bounds.east - bounds.west);
  const spanZ = Math.max(1e-6, bounds.north - bounds.south);
  const safeW = Math.max(1, viewportW);
  const safeH = Math.max(1, viewportH);
  // Fit/fill the viewport cleanly across the narrower mapped axis without distorting aspect ratio.
  const fitPxPerMeter = Math.max(safeW / spanX, safeH / spanZ);
  const rawZoom = fitPxPerMeter / Math.max(1e-6, overview.basePxPerMeter);
  const targetZoom = Math.max(TACTICAL_MAP_ZOOM.focusZoom, Math.min(TACTICAL_MAP_ZOOM.max, rawZoom));
  const focusX = Number.isFinite(venus?.x) ? venus.x : overview.centerX;
  const focusZ = Number.isFinite(venus?.z) ? venus.z : overview.centerZ;
  const clamped = clampCameraCenter(focusX, focusZ, targetZoom, bounds, safeW, safeH, overview.basePxPerMeter);
  return {
    centerX: clamped.centerX,
    centerZ: clamped.centerZ,
    basePxPerMeter: overview.basePxPerMeter,
    zoom: clamped.zoom,
  };
}

export function clampCameraCenter(centerX, centerZ, zoom, bounds = DEFAULT_MAP_BOUNDS, viewportW = 800, viewportH = 600, basePxPerMeter = 3) {
  const safeZoom = Math.max(TACTICAL_MAP_ZOOM.min, Math.min(TACTICAL_MAP_ZOOM.max, zoom));
  const pxPerMeter = Math.max(1e-4, basePxPerMeter * safeZoom);
  const fullCenterX = (bounds.west + bounds.east) * 0.5;
  const fullCenterZ = (bounds.south + bounds.north) * 0.5;
  const halfSpanX = (bounds.east - bounds.west) * 0.5;
  const halfSpanZ = (bounds.north - bounds.south) * 0.5;
  const viewHalfX = (viewportW * 0.5) / pxPerMeter;
  const viewHalfZ = (viewportH * 0.5) / pxPerMeter;

  // Keep the street centered whenever the full width/length fits comfortably inside the viewport;
  // when zoomed in, restrict panning so the player cannot wander far beyond Igùn Street.
  const marginX = safeZoom > 1.02 ? Math.min(8, halfSpanX * 0.25) : 0;
  const marginZ = safeZoom > 1.02 ? Math.min(12, halfSpanZ * 0.12) : 0;

  let clampedX = fullCenterX;
  if (viewHalfX < halfSpanX + marginX) {
    const maxOffsetX = Math.max(0, halfSpanX + marginX - viewHalfX);
    const minX = Math.max(bounds.west, fullCenterX - maxOffsetX);
    const maxX = Math.min(bounds.east, fullCenterX + maxOffsetX);
    clampedX = Math.max(minX, Math.min(maxX, Number.isFinite(centerX) ? centerX : fullCenterX));
  }

  let clampedZ = fullCenterZ;
  if (viewHalfZ < halfSpanZ + marginZ) {
    const maxOffsetZ = Math.max(0, halfSpanZ + marginZ - viewHalfZ);
    const minZ = Math.max(bounds.south, fullCenterZ - maxOffsetZ);
    const maxZ = Math.min(bounds.north, fullCenterZ + maxOffsetZ);
    clampedZ = Math.max(minZ, Math.min(maxZ, Number.isFinite(centerZ) ? centerZ : fullCenterZ));
  }

  return { centerX: clampedX, centerZ: clampedZ, zoom: safeZoom };
}

export function worldToScreen(x, z, camera, viewportW, viewportH) {
  const pxPerMeter = camera.basePxPerMeter * camera.zoom;
  return {
    sx: viewportW * 0.5 + (x - camera.centerX) * pxPerMeter,
    sy: viewportH * 0.5 + (camera.centerZ - z) * pxPerMeter,
  };
}

export function screenToWorld(sx, sy, camera, viewportW, viewportH) {
  const pxPerMeter = Math.max(1e-4, camera.basePxPerMeter * camera.zoom);
  return {
    x: camera.centerX + (sx - viewportW * 0.5) / pxPerMeter,
    z: camera.centerZ - (sy - viewportH * 0.5) / pxPerMeter,
  };
}

export function computeDistanceMeters(a, b) {
  if (!a || !b || !Number.isFinite(a.x) || !Number.isFinite(a.z) || !Number.isFinite(b.x) || !Number.isFinite(b.z)) {
    return null;
  }
  return Math.hypot(b.x - a.x, b.z - a.z);
}

export function formatDistanceMeters(meters) {
  if (!Number.isFinite(meters) || meters < 0) return '';
  return `${Math.round(meters)} m`;
}

export function validateWaypointLocation(x, z, bounds = DEFAULT_MAP_BOUNDS, isAccessible = null) {
  if (!Number.isFinite(x) || !Number.isFinite(z)) return false;
  if (x < bounds.west || x > bounds.east || z < bounds.south || z > bounds.north) return false;
  if (typeof isAccessible === 'function') {
    return Boolean(isAccessible(x, z, 0.47));
  }
  return true;
}

// Build the GTA V-inspired directory from actual cartography and frozen gameplay snapshot.
// Only authored stall names are exposed; unnamed stalls are never assigned invented names.
// All placed Bronzes share one marker, so the map never reveals eligibility.
export function buildTacticalDirectory(geometry, snapshot = {}, waypoint = null) {
  const venus = snapshot?.venus && Number.isFinite(snapshot.venus.x) && Number.isFinite(snapshot.venus.z)
    ? {
        id: 'venus',
        kind: 'venus',
        name: 'Venus',
        x: snapshot.venus.x,
        z: snapshot.venus.z,
        heading: snapshot.venus.heading ?? 0,
      }
    : null;

  const clinic = geometry?.clinic
    ? {
        id: 'quadrupedal-clinic',
        kind: 'clinic',
        name: 'Quadrupedal Clinic',
        x: geometry.clinic.x,
        z: geometry.clinic.z,
        side: geometry.clinic.side,
      }
    : null;

  const radio = geometry?.restitutionFm
    ? {
        id: 'restitution-fm',
        kind: 'radio',
        name: geometry.restitutionFm.name || 'Restitution FM',
        x: geometry.restitutionFm.x,
        z: geometry.restitutionFm.z,
        side: geometry.restitutionFm.side ?? 1,
      }
    : null;

  const arch = geometry?.arch
    ? {
        id: 'entrance-arch',
        kind: 'arch',
        name: 'Igùn Street Entrance Arch',
        x: 0,
        z: 0,
      }
    : null;

  // Include only stalls that carry real authored signage in Igùn Street.
  const rawNamedStalls = Array.isArray(geometry?.stalls)
    ? geometry.stalls
        .filter(stall => typeof stall?.name === 'string' && stall.name.trim().length > 0)
        .sort((a, b) => (a.z ?? 0) - (b.z ?? 0))
    : [];

  const nameCounts = new Map();
  for (const stall of rawNamedStalls) {
    nameCounts.set(stall.name, (nameCounts.get(stall.name) || 0) + 1);
  }

  const marketStalls = rawNamedStalls.map((stall, index) => ({
    id: stall.id || `named-stall-${index}`,
    kind: 'stall',
    name: stall.name,
    detail: (nameCounts.get(stall.name) || 0) > 1
      ? (stall.side < 0 ? 'West side' : 'East side')
      : null,
    x: Number.isFinite(stall.x) ? stall.x : ((stall.left ?? 0) + (stall.right ?? 0)) * 0.5,
    z: Number.isFinite(stall.z) ? stall.z : ((stall.near ?? 0) + (stall.far ?? 0)) * 0.5,
    side: stall.side,
    signType: stall.signType || null,
  }));

  const vehicles = Array.isArray(snapshot?.vehicles)
    ? snapshot.vehicles
        .filter(v => Number.isFinite(v?.x) && Number.isFinite(v?.z))
        .map((v, index) => ({
          id: v.id || `vehicle-${index}`,
          kind: v.extractionBike ? 'extraction' : v.collector ? 'collector' : 'vehicle',
          name: v.extractionBike ? 'Extraction Team' : v.collector ? 'Collection Vehicle' : `Vehicle ${index + 1}`,
          x: v.x,
          z: v.z,
          heading: v.heading ?? 0,
          collector: Boolean(v.collector),
          extractionBike: Boolean(v.extractionBike),
        }))
    : [];

  const bronzes = Array.isArray(snapshot?.bronzes)
    ? snapshot.bronzes
        .filter(b => b && typeof b.id === 'string' && Number.isFinite(b.x) && Number.isFinite(b.z))
        .map(b => ({
          id: `bronze-${b.id}`,
          bronzeId: b.id,
          kind: 'bronze',
          name: b.name || 'Benin Bronze',
          x: b.x,
          z: b.z,
          distance: computeDistanceMeters(venus, b),
        }))
    : [];

  const cupids = Array.isArray(snapshot?.cupids)
    ? snapshot.cupids
        .filter(c => Number.isFinite(c?.x) && Number.isFinite(c?.z))
        .map((c, index) => ({
          id: `cupid-${c.id ?? index}`,
          kind: 'cupid',
          name: c.name || `CUPID-${index + 1}`,
          x: c.x,
          z: c.z,
        }))
    : [];

  const starredBronzes = Array.isArray(snapshot?.starredBronzes)
    ? snapshot.starredBronzes
        .filter(b => b && typeof b.id === 'string' && Number.isFinite(b.x) && Number.isFinite(b.z))
        .map(b => ({
          id: `starred-${b.id}`,
          bronzeId: b.id,
          kind: 'starred',
          name: b.name || 'Benin Bronze',
          x: b.x,
          z: b.z,
          thumbnail: b.thumbnail || null,
          distance: computeDistanceMeters(venus, b),
        }))
    : [];

  const waypointItem = waypoint && Number.isFinite(waypoint.x) && Number.isFinite(waypoint.z)
    ? {
        id: 'waypoint',
        kind: 'waypoint',
        name: waypoint.label ? `Waypoint · ${waypoint.label}` : 'My Waypoint',
        bronzeId: waypoint.bronzeId || null,
        x: waypoint.x,
        z: waypoint.z,
        distance: computeDistanceMeters(venus, waypoint),
      }
    : null;

  return {
    venus,
    clinic,
    radio,
    arch,
    marketStalls,
    vehicles,
    bronzes,
    cupids,
    starredBronzes,
    waypoint: waypointItem,
  };
}

// Inline SVG icons for the sidebar so every directory row matches its exact map marker.
function iconSvg(kind) {
  switch (kind) {
    case 'venus':
      return `<svg viewBox="0 0 16 16" aria-hidden="true"><polygon points="8,1.8 13.4,13.6 8,10.8 2.6,13.6" fill="${TACTICAL_MAP_COLORS.venus}" stroke="#191410" stroke-width="1.2" stroke-linejoin="round"/></svg>`;
    case 'clinic':
      return `<svg viewBox="0 0 16 16" aria-hidden="true"><rect x="2" y="2" width="12" height="12" rx="2" fill="${TACTICAL_MAP_COLORS.clinic}"/><path d="M8 4.4v7.2M4.4 8h7.2" stroke="#ffffff" stroke-width="2" stroke-linecap="round"/></svg>`;
    case 'radio':
      return `<svg viewBox="0 0 16 16" aria-hidden="true"><rect x="2" y="2" width="12" height="12" rx="2" fill="${TACTICAL_MAP_COLORS.radio}"/><circle cx="8" cy="6.8" r="1.2" fill="#ffffff"/><path d="M8 8.1v4M5.4 4.8a3.6 3.6 0 0 0 0 4M10.6 4.8a3.6 3.6 0 0 1 0 4" fill="none" stroke="#ffffff" stroke-width="1.4" stroke-linecap="round"/></svg>`;
    case 'arch':
      return `<svg viewBox="0 0 16 16" aria-hidden="true"><rect x="2.2" y="6.5" width="2.5" height="7" fill="#C46243"/><rect x="11.3" y="6.5" width="2.5" height="7" fill="#C46243"/><path d="M2.2 6.8Q8 1.5 13.8 6.8" fill="none" stroke="${TACTICAL_MAP_COLORS.arch}" stroke-width="2" stroke-linecap="round"/></svg>`;
    case 'stall':
      return `<svg viewBox="0 0 16 16" aria-hidden="true"><polygon points="8,2.2 13.8,8 8,13.8 2.2,8" fill="#30251E" stroke="${TACTICAL_MAP_COLORS.stall}" stroke-width="1.6"/><circle cx="8" cy="8" r="1.8" fill="${TACTICAL_MAP_COLORS.stall}"/></svg>`;
    case 'vehicle':
      return `<svg viewBox="0 0 16 16" aria-hidden="true"><polygon points="8,2 13,13.5 8,10.8 3,13.5" fill="${TACTICAL_MAP_COLORS.vehicle}" stroke="#191410" stroke-width="1.1"/></svg>`;
    case 'collector':
      return `<svg viewBox="0 0 16 16" aria-hidden="true"><polygon points="8,2 13,13.5 8,10.8 3,13.5" fill="${TACTICAL_MAP_COLORS.collector}" stroke="#191410" stroke-width="1.1"/></svg>`;
    case 'bronze':
      return `<svg viewBox="0 0 16 16" aria-hidden="true"><polygon points="8,1 14,15 8,11.5 2,15" fill="${TACTICAL_MAP_COLORS.bronze}" stroke="#191410" stroke-width="1.2" stroke-linejoin="round"/></svg>`;
    case 'extraction':
      return `<svg viewBox="0 0 16 16" aria-hidden="true"><polygon points="8,1 14,15 8,11.5 2,15" fill="${TACTICAL_MAP_COLORS.extraction}" stroke="#191410" stroke-width="1.2" stroke-linejoin="round"/></svg>`;
    case 'cupid':
      return `<svg viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="4.6" fill="${TACTICAL_MAP_COLORS.cupid}" stroke="#191410" stroke-width="1.4"/></svg>`;
    case 'waypoint':
      return `<svg viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="5.4" fill="none" stroke="${TACTICAL_MAP_COLORS.waypoint}" stroke-width="1.6"/><circle cx="8" cy="8" r="2.2" fill="${TACTICAL_MAP_COLORS.waypoint}"/></svg>`;
    case 'starred':
      return starIconSvg({ filled: true, size: 16 });
    default:
      return '';
  }
}

function eyeSvg(visible) {
  if (visible) {
    return `<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M1.6 8s2.4-4.2 6.4-4.2S14.4 8 14.4 8s-2.4 4.2-6.4 4.2S1.6 8 1.6 8Z" fill="none" stroke="currentColor" stroke-width="1.4"/><circle cx="8" cy="8" r="1.8" fill="currentColor"/></svg>`;
  }
  return `<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M2.2 2.2l11.6 11.6M4.2 5.4C2.7 6.5 1.8 8 1.8 8s2.3 4 6.2 4c1.3 0 2.5-.4 3.4-1M6.4 4.1c.5-.1 1-.2 1.6-.2 3.9 0 6.2 4.1 6.2 4.1s-.7 1.2-1.8 2.3" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/></svg>`;
}

export function createTacticalMap({
  dialog,
  embedded = false,
  onRequestOpen,
  onRequestClose,
  geometry,
  getSnapshot,
  isAccessible,
  onOpenChange,
  onWaypointChange,
  onUnmarkBronze,
  onLayerVisibilityChange,
  onRestoreFocus,
  isReducedMotion = () => false,
} = {}) {
  const bounds = geometry?.bounds || DEFAULT_MAP_BOUNDS;
  const cartographyCache = geometry
    ? createMinimapCartographyCache(geometry, { detailed: true, hideArchLabel: true })
    : null;

  const canvas = dialog?.querySelector('#tactical-map-canvas') || null;
  const stage = dialog?.querySelector('#tactical-map-stage') || null;
  const sidebarList = dialog?.querySelector('#tactical-map-directory') || null;
  const sidebar = dialog?.querySelector('#tactical-map-sidebar') || null;
  const directoryToggle = dialog?.querySelector('#tactical-map-directory-toggle') || null;
  const starredDetail = dialog?.querySelector('#tactical-starred-detail') || null;
  const selectionBanner = dialog?.querySelector('#tactical-map-selection') || null;
  const statusHint = dialog?.querySelector('#tactical-map-status') || null;
  const controlsStrip = dialog?.closest('#scene-settings')?.querySelector('#tactical-map-controls') || dialog?.querySelector('#tactical-map-controls') || null;
  const backButton = dialog?.querySelector('#tactical-map-back') || null;
  const recenterButton = dialog?.querySelector('#tactical-map-recenter') || null;
  const resetButton = dialog?.querySelector('#tactical-map-reset') || null;
  const clearWaypointButton = dialog?.querySelector('#tactical-map-clear-waypoint') || null;
  const crosshairEl = dialog?.querySelector('#tactical-map-crosshair') || null;
  const zoomReadout = dialog?.querySelector('#tactical-map-zoom-readout') || null;

  const visibility = {
    bronzes: true,
    stalls: true,
    vehicles: true,
    cupids: true,
    starred: true,
  };
  const expandedGroups = {
    bronzes: false,
    stalls: false,
    vehicles: false,
    cupids: false,
    starred: false,
  };

  let open = false;
  let snapshot = null;
  let directory = buildTacticalDirectory(geometry, {}, null);
  let waypoint = null;
  let selectedId = null;
  let inputMode = 'keyboard';
  let statusTimeout = null;
  let rafId = null;
  let lastFrameAt = 0;

  let viewportW = 800;
  let viewportH = 600;
  let camera = computeOverviewCamera(bounds, viewportW, viewportH);
  let targetCamera = { ...camera };

  // Pointer drag state.
  let pointerActive = false;
  let pointerId = null;
  let pointerDownX = 0;
  let pointerDownY = 0;
  let pointerLastX = 0;
  let pointerLastY = 0;
  let pointerDragged = false;

  // Held keys for smooth keyboard panning.
  const heldKeys = new Set();

  // Gamepad edge-detection state inside the map.
  const prevPadButtons = new Map();
  let lastPadStickActive = false;
  let padNavCooldown = 0;
  let openedAt = 0;

  // Cached screen-space hit targets from the latest render frame.
  let renderedHitTargets = [];

  function setInputMode(nextMode) {
    if (inputMode === nextMode) return;
    inputMode = nextMode;
    renderControlStrip();
    if (crosshairEl) {
      crosshairEl.hidden = inputMode !== 'gamepad';
    }
  }

  function showStatus(message, durationMs = 2400) {
    if (!statusHint) return;
    window.clearTimeout(statusTimeout);
    if (!message) {
      statusHint.textContent = '';
      statusHint.hidden = true;
      return;
    }
    statusHint.textContent = message;
    statusHint.hidden = false;
    if (durationMs > 0) {
      statusTimeout = window.setTimeout(() => {
        statusHint.textContent = '';
        statusHint.hidden = true;
      }, durationMs);
    }
  }

  function setWaypoint(nextWaypoint) {
    waypoint = nextWaypoint && Number.isFinite(nextWaypoint.x) && Number.isFinite(nextWaypoint.z)
      ? {
          x: nextWaypoint.x,
          z: nextWaypoint.z,
          ...(nextWaypoint.bronzeId ? { bronzeId: nextWaypoint.bronzeId } : {}),
          ...(nextWaypoint.label ? { label: nextWaypoint.label } : {}),
        }
      : null;
    rebuildDirectory();
    renderDirectory();
    updateSelectionBanner();
    updateActionButtons();
    onWaypointChange?.(waypoint ? { ...waypoint } : null);
  }

  function placeOrToggleWaypointAt(x, z, { allowRemoveNear = true } = {}) {
    if (allowRemoveNear && waypoint) {
      const distToExisting = Math.hypot(x - waypoint.x, z - waypoint.z);
      const removalRadius = Math.max(1.8, 12 / (camera.basePxPerMeter * camera.zoom));
      if (distToExisting <= removalRadius) {
        if (selectedId === 'waypoint') selectedId = null;
        setWaypoint(null);
        showStatus('Waypoint removed.');
        return { action: 'removed', waypoint: null };
      }
    }
    if (!validateWaypointLocation(x, z, bounds, isAccessible)) {
      showStatus('Select an accessible street or walkway.');
      return { action: 'invalid', waypoint };
    }
    setWaypoint({ x, z });
    selectedId = 'waypoint';
    renderDirectory();
    updateSelectionBanner();
    const dist = directory.waypoint?.distance;
    showStatus(dist !== null && dist !== undefined ? `Waypoint set · ${formatDistanceMeters(dist)}` : 'Waypoint set.');
    return { action: 'placed', waypoint };
  }

  function clearWaypoint() {
    if (!waypoint) return false;
    if (selectedId === 'waypoint') selectedId = null;
    setWaypoint(null);
    showStatus('Waypoint removed.');
    return true;
  }

  function allSelectableItems() {
    const items = [];
    if (directory.venus) items.push(directory.venus);
    if (directory.clinic) items.push(directory.clinic);
    if (directory.radio) items.push(directory.radio);
    if (directory.arch) items.push(directory.arch);
    if (visibility.bronzes) items.push(...directory.bronzes);
    if (visibility.starred) items.push(...directory.starredBronzes);
    if (visibility.stalls) items.push(...directory.marketStalls);
    items.push(...directory.vehicles.filter(item => visibility.vehicles || item.kind === 'extraction'));
    if (visibility.cupids) items.push(...directory.cupids);
    if (directory.waypoint) items.push(directory.waypoint);
    return items;
  }

  function findItemById(id) {
    if (!id) return null;
    if (directory.venus?.id === id) return directory.venus;
    if (directory.clinic?.id === id) return directory.clinic;
    if (directory.radio?.id === id) return directory.radio;
    if (directory.arch?.id === id) return directory.arch;
    if (directory.waypoint?.id === id) return directory.waypoint;
    return (
      directory.bronzes.find(i => i.id === id) ||
      directory.starredBronzes.find(i => i.id === id) ||
      directory.marketStalls.find(i => i.id === id) ||
      directory.vehicles.find(i => i.id === id) ||
      directory.cupids.find(i => i.id === id) ||
      null
    );
  }

  function rebuildDirectory() {
    directory = buildTacticalDirectory(geometry, snapshot, waypoint);
  }

  function measureStage() {
    if (!stage) return;
    const rect = stage.getBoundingClientRect();
    const nextW = Math.max(160, Math.round(rect.width || stage.clientWidth || 800));
    const nextH = Math.max(160, Math.round(rect.height || stage.clientHeight || 600));
    if (nextW === viewportW && nextH === viewportH && camera.basePxPerMeter > 0) return;
    const prevOverview = computeOverviewCamera(bounds, viewportW, viewportH);
    viewportW = nextW;
    viewportH = nextH;
    const nextOverview = computeOverviewCamera(bounds, viewportW, viewportH);
    camera.basePxPerMeter = nextOverview.basePxPerMeter;
    targetCamera.basePxPerMeter = nextOverview.basePxPerMeter;
    if (Math.abs(targetCamera.zoom - TACTICAL_MAP_ZOOM.min) < 0.01 &&
        Math.abs(targetCamera.centerX - prevOverview.centerX) < 0.1 &&
        Math.abs(targetCamera.centerZ - prevOverview.centerZ) < 0.1) {
      camera.centerX = targetCamera.centerX = nextOverview.centerX;
      camera.centerZ = targetCamera.centerZ = nextOverview.centerZ;
    } else {
      const clamped = clampCameraCenter(targetCamera.centerX, targetCamera.centerZ, targetCamera.zoom, bounds, viewportW, viewportH, targetCamera.basePxPerMeter);
      targetCamera.centerX = clamped.centerX;
      targetCamera.centerZ = clamped.centerZ;
      camera.centerX = clamped.centerX;
      camera.centerZ = clamped.centerZ;
    }
  }

  function resetOverview({ snap = false } = {}) {
    const overview = computeOverviewCamera(bounds, viewportW, viewportH);
    targetCamera = { ...overview };
    if (snap || isReducedMotion()) {
      camera = { ...overview };
    }
  }

  function centerOnWorld(x, z, nextZoom = null, { snap = false } = {}) {
    const zoom = nextZoom !== null
      ? Math.max(TACTICAL_MAP_ZOOM.min, Math.min(TACTICAL_MAP_ZOOM.max, nextZoom))
      : Math.max(targetCamera.zoom, TACTICAL_MAP_ZOOM.focusZoom);
    const clamped = clampCameraCenter(x, z, zoom, bounds, viewportW, viewportH, targetCamera.basePxPerMeter);
    targetCamera.centerX = clamped.centerX;
    targetCamera.centerZ = clamped.centerZ;
    targetCamera.zoom = clamped.zoom;
    if (snap || isReducedMotion()) {
      camera.centerX = clamped.centerX;
      camera.centerZ = clamped.centerZ;
      camera.zoom = clamped.zoom;
    }
  }

  function recenterOnVenus() {
    if (!directory.venus) return false;
    selectedId = 'venus';
    centerOnWorld(directory.venus.x, directory.venus.z, targetCamera.zoom);
    renderDirectory();
    updateSelectionBanner();
    return true;
  }

  function selectItem(item, { center = true } = {}) {
    if (!item) {
      selectedId = null;
      renderDirectory();
      updateSelectionBanner();
      return;
    }
    selectedId = item.id;
    // Automatically reveal hidden layer when user picks an entity from the directory.
    let visibilityChanged = false;
    if (item.kind === 'starred' && !visibility.starred) { visibility.starred = true; visibilityChanged = true; }
    if (item.kind === 'stall' && !visibility.stalls) { visibility.stalls = true; visibilityChanged = true; }
    if ((item.kind === 'vehicle' || item.kind === 'collector') && !visibility.vehicles) { visibility.vehicles = true; visibilityChanged = true; }
    if (item.kind === 'cupid' && !visibility.cupids) { visibility.cupids = true; visibilityChanged = true; }
    if (visibilityChanged) onLayerVisibilityChange?.({ ...visibility });

    if (center) {
      centerOnWorld(item.x, item.z, Math.max(targetCamera.zoom, TACTICAL_MAP_ZOOM.focusZoom));
    }
    renderDirectory();
    updateSelectionBanner();
  }

  function zoomByFactor(factor, anchorSx = viewportW * 0.5, anchorSy = viewportH * 0.5) {
    const beforeWorld = screenToWorld(anchorSx, anchorSy, targetCamera, viewportW, viewportH);
    const nextZoom = Math.max(TACTICAL_MAP_ZOOM.min, Math.min(TACTICAL_MAP_ZOOM.max, targetCamera.zoom * factor));
    if (Math.abs(nextZoom - targetCamera.zoom) < 1e-4) return;
    const nextPxPerMeter = targetCamera.basePxPerMeter * nextZoom;
    const nextCenterX = beforeWorld.x - (anchorSx - viewportW * 0.5) / nextPxPerMeter;
    const nextCenterZ = beforeWorld.z + (anchorSy - viewportH * 0.5) / nextPxPerMeter;
    const clamped = clampCameraCenter(nextCenterX, nextCenterZ, nextZoom, bounds, viewportW, viewportH, targetCamera.basePxPerMeter);
    targetCamera.centerX = clamped.centerX;
    targetCamera.centerZ = clamped.centerZ;
    targetCamera.zoom = clamped.zoom;
    if (isReducedMotion()) {
      camera.centerX = clamped.centerX;
      camera.centerZ = clamped.centerZ;
      camera.zoom = clamped.zoom;
    }
  }

  function panByScreenDelta(dx, dy, { immediate = false } = {}) {
    const pxPerMeter = Math.max(1e-4, targetCamera.basePxPerMeter * targetCamera.zoom);
    const nextCenterX = targetCamera.centerX - dx / pxPerMeter;
    const nextCenterZ = targetCamera.centerZ + dy / pxPerMeter;
    const clamped = clampCameraCenter(nextCenterX, nextCenterZ, targetCamera.zoom, bounds, viewportW, viewportH, targetCamera.basePxPerMeter);
    targetCamera.centerX = clamped.centerX;
    targetCamera.centerZ = clamped.centerZ;
    if (immediate || isReducedMotion()) {
      camera.centerX = clamped.centerX;
      camera.centerZ = clamped.centerZ;
    }
  }

  function updateActionButtons() {
    if (clearWaypointButton) {
      clearWaypointButton.hidden = !waypoint;
    }
  }

  function renderStarredDetail(item) {
    if (!starredDetail) return;
    if (!item || item.kind !== 'starred') {
      starredDetail.innerHTML = '';
      starredDetail.hidden = true;
      return;
    }

    const dist = computeDistanceMeters(directory.venus, item);
    const hasWaypointHere = Boolean(
      waypoint &&
      (waypoint.bronzeId === item.bronzeId || Math.hypot(waypoint.x - item.x, waypoint.z - item.z) <= 1.2),
    );

    const head = document.createElement('div');
    head.className = 'tactical-starred-detail-head';

    if (item.thumbnail) {
      const thumb = document.createElement('img');
      thumb.className = 'tactical-starred-thumb';
      thumb.src = item.thumbnail;
      thumb.alt = item.name;
      thumb.width = 48;
      thumb.height = 48;
      head.append(thumb);
    }

    const copy = document.createElement('div');
    copy.className = 'tactical-starred-copy';

    const titleRow = document.createElement('div');
    titleRow.className = 'tactical-starred-title-row';
    const iconSpan = document.createElement('span');
    iconSpan.className = 'tactical-starred-title-icon';
    iconSpan.innerHTML = starIconSvg({ filled: true, size: 14 });
    const nameEl = document.createElement('strong');
    nameEl.className = 'tactical-starred-name';
    nameEl.textContent = item.name;
    titleRow.append(iconSpan, nameEl);

    const distEl = document.createElement('span');
    distEl.className = 'tactical-starred-distance';
    distEl.textContent = dist !== null ? `${formatDistanceMeters(dist)} from Venus` : 'Recorded location';

    copy.append(titleRow, distEl);
    head.append(copy);

    const actions = document.createElement('div');
    actions.className = 'tactical-starred-actions';

    const wpBtn = document.createElement('button');
    wpBtn.type = 'button';
    wpBtn.className = 'tactical-map-action-btn tactical-starred-btn';
    wpBtn.dataset.starredAction = 'waypoint';
    wpBtn.textContent = hasWaypointHere ? 'Waypoint Active' : 'Set Waypoint';
    wpBtn.addEventListener('click', () => {
      setInputMode('keyboard');
      setWaypoint({ x: item.x, z: item.z, bronzeId: item.bronzeId, label: item.name });
      const distNow = computeDistanceMeters(directory.venus, item);
      showStatus(
        distNow !== null
          ? `Waypoint set to ${item.name} · ${formatDistanceMeters(distNow)}`
          : `Waypoint set to ${item.name}.`,
      );
    });

    const unmarkBtn = document.createElement('button');
    unmarkBtn.type = 'button';
    unmarkBtn.className = 'tactical-map-action-btn tactical-starred-btn tactical-starred-btn--unmark';
    unmarkBtn.dataset.starredAction = 'unmark';
    unmarkBtn.textContent = 'Unmark Location';
    unmarkBtn.addEventListener('click', () => {
      setInputMode('keyboard');
      const bronzeId = item.bronzeId;
      const bronzeName = item.name;
      const shouldClearWaypoint = Boolean(
        waypoint &&
        (waypoint.bronzeId === bronzeId || Math.hypot(waypoint.x - item.x, waypoint.z - item.z) <= 2.5),
      );
      selectedId = null;
      onUnmarkBronze?.(bronzeId);
      if (shouldClearWaypoint) {
        setWaypoint(null);
      } else {
        snapshot = typeof getSnapshot === 'function' ? getSnapshot() : snapshot;
        rebuildDirectory();
        renderDirectory();
        updateSelectionBanner();
        updateActionButtons();
      }
      showStatus(`Location unmarked — ${bronzeName}.`);
    });

    actions.append(wpBtn, unmarkBtn);
    starredDetail.replaceChildren(head, actions);
    starredDetail.hidden = false;
  }

  function updateSelectionBanner() {
    if (!selectionBanner) return;
    const item = findItemById(selectedId);
    renderStarredDetail(item);
    if (!item) {
      if (directory.waypoint && Number.isFinite(directory.waypoint.distance)) {
        selectionBanner.innerHTML = `<span class="tactical-selection-label"></span><span class="tactical-selection-meta">${formatDistanceMeters(directory.waypoint.distance)} from Venus</span>`;
        const wpLabel = selectionBanner.querySelector('.tactical-selection-label');
        if (wpLabel) wpLabel.textContent = directory.waypoint.name;
        selectionBanner.hidden = false;
      } else {
        selectionBanner.innerHTML = '';
        selectionBanner.hidden = true;
      }
      return;
    }
    const dist = item.id === 'venus' ? null : computeDistanceMeters(directory.venus, item);
    const metaParts = [];
    if (item.detail) metaParts.push(item.detail);
    if (dist !== null) metaParts.push(`${formatDistanceMeters(dist)} from Venus`);
    const metaHtml = metaParts.length
      ? `<span class="tactical-selection-meta">${metaParts.join(' · ')}</span>`
      : '';
    selectionBanner.innerHTML = `<span class="tactical-selection-icon">${iconSvg(item.kind)}</span><span class="tactical-selection-label"></span>${metaHtml}`;
    const labelNode = selectionBanner.querySelector('.tactical-selection-label');
    if (labelNode) labelNode.textContent = item.name;
    selectionBanner.hidden = false;
  }

  function renderControlStrip() {
    if (!controlsStrip) return;
    controlsStrip.dataset.inputMode = inputMode;
    // Recenter and Overview remain visible controls in the map header.
    const list = (inputMode === 'gamepad' ? CONTROL_HINTS.gamepad : CONTROL_HINTS.keyboard)
      .filter(hint => !['recenter', 'reset'].includes(hint.action));
    controlsStrip.replaceChildren(...list.map(hint => {
      const span = document.createElement('span');
      span.className = 'tactical-control-hint';
      span.dataset.action = hint.action;
      const keyEl = document.createElement('kbd');
      keyEl.className = 'tactical-control-key';
      keyEl.textContent = hint.keys;
      const labelEl = document.createElement('span');
      labelEl.className = 'tactical-control-label';
      labelEl.textContent = hint.label;
      span.append(keyEl, labelEl);
      return span;
    }));
  }

  function createSingleRow(item, { secondaryText = '', extraButton = null } = {}) {
    const li = document.createElement('li');
    li.className = 'tactical-dir-item';
    const rowBtn = document.createElement('button');
    rowBtn.type = 'button';
    rowBtn.className = 'tactical-dir-row';
    rowBtn.dataset.itemId = item.id;
    rowBtn.setAttribute('aria-current', selectedId === item.id ? 'true' : 'false');
    if (selectedId === item.id) rowBtn.classList.add('is-selected');
    rowBtn.innerHTML = `<span class="tactical-dir-icon">${iconSvg(item.kind)}</span><span class="tactical-dir-name"></span>`;
    rowBtn.querySelector('.tactical-dir-name').textContent = item.name;
    if (secondaryText) {
      const meta = document.createElement('span');
      meta.className = 'tactical-dir-meta';
      meta.textContent = secondaryText;
      rowBtn.append(meta);
    }
    rowBtn.addEventListener('click', () => {
      setInputMode('keyboard');
      selectItem(item, { center: true });
    });
    li.append(rowBtn);
    if (extraButton) li.append(extraButton);
    return li;
  }

  function createGroupSection({ key, label, iconKind, items, formatCount = n => String(n), emptyLabel = 'None active' }) {
    const li = document.createElement('li');
    li.className = 'tactical-dir-group';
    const isExpanded = Boolean(expandedGroups[key]);
    const isVisible = Boolean(visibility[key]);

    const header = document.createElement('div');
    header.className = 'tactical-dir-group-header';
    if (!isVisible) header.classList.add('is-hidden-layer');

    const expandBtn = document.createElement('button');
    expandBtn.type = 'button';
    expandBtn.className = 'tactical-dir-row tactical-dir-group-toggle';
    expandBtn.dataset.groupKey = key;
    expandBtn.setAttribute('aria-expanded', String(isExpanded));
    expandBtn.innerHTML = `
      <span class="tactical-dir-icon">${iconSvg(iconKind)}</span>
      <span class="tactical-dir-name"></span>
      <span class="tactical-dir-count">${formatCount(items.length)}</span>
      <span class="tactical-dir-chevron" aria-hidden="true"><svg viewBox="0 0 10 12" width="8" height="10"><path d="M2 1.5L8.5 6L2 10.5V1.5Z" fill="currentColor" /></svg></span>
    `;
    expandBtn.querySelector('.tactical-dir-name').textContent = label;
    expandBtn.addEventListener('click', () => {
      setInputMode('keyboard');
      expandedGroups[key] = !expandedGroups[key];
      renderDirectory();
    });

    const visBtn = document.createElement('button');
    visBtn.type = 'button';
    visBtn.className = 'tactical-dir-vis-btn';
    visBtn.dataset.visibilityGroup = key;
    visBtn.setAttribute('aria-pressed', String(isVisible));
    visBtn.setAttribute('aria-label', `${isVisible ? 'Hide' : 'Show'} ${label} on map`);
    visBtn.title = `${isVisible ? 'Hide' : 'Show'} ${label}`;
    visBtn.innerHTML = eyeSvg(isVisible);
    visBtn.addEventListener('click', () => {
      setInputMode('keyboard');
      visibility[key] = !visibility[key];
      if (!visibility[key]) {
        const selected = findItemById(selectedId);
        if (selected && (
          (key === 'bronzes' && selected.kind === 'bronze') ||
          (key === 'starred' && selected.kind === 'starred') ||
          (key === 'stalls' && selected.kind === 'stall') ||
          (key === 'vehicles' && (selected.kind === 'vehicle' || selected.kind === 'collector')) ||
          (key === 'cupids' && selected.kind === 'cupid')
        )) {
          selectedId = null;
        }
      }
      onLayerVisibilityChange?.({ ...visibility });
      renderDirectory();
      updateSelectionBanner();
    });

    header.append(expandBtn, visBtn);
    li.append(header);

    if (isExpanded) {
      const subList = document.createElement('ul');
      subList.className = 'tactical-dir-sublist';
      if (items.length === 0) {
        const empty = document.createElement('li');
        empty.className = 'tactical-dir-empty';
        empty.textContent = emptyLabel;
        subList.append(empty);
      } else {
        for (const item of items) {
          const dist = computeDistanceMeters(directory.venus, item);
          const subMeta = item.detail || (dist !== null ? formatDistanceMeters(dist) : '');
          subList.append(createSingleRow(item, { secondaryText: subMeta }));
        }
      }
      li.append(subList);
    }

    return li;
  }

  function renderDirectory() {
    if (!sidebarList) return;
    const nodes = [];

    if (directory.venus) {
      nodes.push(createSingleRow(directory.venus, { secondaryText: 'You' }));
    }
    if (directory.clinic) {
      const dist = computeDistanceMeters(directory.venus, directory.clinic);
      nodes.push(createSingleRow(directory.clinic, { secondaryText: dist !== null ? formatDistanceMeters(dist) : '' }));
    }
    if (directory.radio) {
      const dist = computeDistanceMeters(directory.venus, directory.radio);
      nodes.push(createSingleRow(directory.radio, { secondaryText: dist !== null ? formatDistanceMeters(dist) : '' }));
    }
    if (directory.arch) {
      const dist = computeDistanceMeters(directory.venus, directory.arch);
      nodes.push(createSingleRow(directory.arch, { secondaryText: dist !== null ? formatDistanceMeters(dist) : '' }));
    }

    nodes.push(createGroupSection({
      key: 'bronzes',
      label: 'Bronzes',
      iconKind: 'bronze',
      items: directory.bronzes,
      formatCount: n => `(${n})`,
      emptyLabel: 'None placed',
    }));

    nodes.push(createGroupSection({
      key: 'starred',
      label: 'Starred Bronzes',
      iconKind: 'starred',
      items: directory.starredBronzes,
      formatCount: n => `(${n})`,
      emptyLabel: 'None marked yet',
    }));

    nodes.push(createGroupSection({
      key: 'stalls',
      label: 'Market Stalls',
      iconKind: 'stall',
      items: directory.marketStalls,
    }));

    nodes.push(createGroupSection({
      key: 'vehicles',
      label: 'Vehicles',
      iconKind: 'vehicle',
      items: directory.vehicles,
    }));

    nodes.push(createGroupSection({
      key: 'cupids',
      label: 'CUPIDs',
      iconKind: 'cupid',
      items: directory.cupids,
    }));

    // My Waypoint row
    const wpLi = document.createElement('li');
    wpLi.className = 'tactical-dir-item tactical-dir-waypoint-item';
    if (directory.waypoint) {
      const wpBtn = document.createElement('button');
      wpBtn.type = 'button';
      wpBtn.className = 'tactical-dir-row';
      wpBtn.dataset.itemId = 'waypoint';
      wpBtn.setAttribute('aria-current', selectedId === 'waypoint' ? 'true' : 'false');
      if (selectedId === 'waypoint') wpBtn.classList.add('is-selected');
      const distText = Number.isFinite(directory.waypoint.distance)
        ? formatDistanceMeters(directory.waypoint.distance)
        : 'Set';
      wpBtn.innerHTML = `<span class="tactical-dir-icon">${iconSvg('waypoint')}</span><span class="tactical-dir-name">My Waypoint</span><span class="tactical-dir-meta">${distText}</span>`;
      wpBtn.addEventListener('click', () => {
        setInputMode('keyboard');
        selectItem(directory.waypoint, { center: true });
      });

      const removeBtn = document.createElement('button');
      removeBtn.type = 'button';
      removeBtn.className = 'tactical-dir-remove-btn';
      removeBtn.setAttribute('aria-label', 'Remove waypoint');
      removeBtn.title = 'Remove waypoint';
      removeBtn.textContent = '×';
      removeBtn.addEventListener('click', () => {
        setInputMode('keyboard');
        clearWaypoint();
      });

      wpLi.append(wpBtn, removeBtn);
    } else {
      const placeholder = document.createElement('div');
      placeholder.className = 'tactical-dir-row tactical-dir-row--inactive';
      placeholder.innerHTML = `<span class="tactical-dir-icon">${iconSvg('waypoint')}</span><span class="tactical-dir-name">My Waypoint</span><span class="tactical-dir-meta">Click street</span>`;
      wpLi.append(placeholder);
    }
    nodes.push(wpLi);

    sidebarList.replaceChildren(...nodes);
  }

  // Draw crisp tactical markers & cartography onto the expanded map canvas.
  function drawMarkerIcon(ctx, item, sx, sy, isSelected) {
    ctx.save();
    ctx.translate(sx, sy);

    if (isSelected) {
      ctx.beginPath();
      ctx.arc(0, 0, 14, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(244, 230, 208, 0.9)';
      ctx.lineWidth = 1.6;
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, 0, 18, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(244, 230, 208, 0.28)';
      ctx.lineWidth = 1;
      ctx.stroke();
    }

    switch (item.kind) {
      case 'venus': {
        ctx.rotate(item.heading || 0);
        // Subtle directional halo
        ctx.beginPath();
        ctx.arc(0, 0, 9.5, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(64, 156, 255, 0.2)';
        ctx.fill();
        ctx.beginPath();
        ctx.moveTo(0, -8);
        ctx.lineTo(6.2, 6.4);
        ctx.lineTo(0, 3.2);
        ctx.lineTo(-6.2, 6.4);
        ctx.closePath();
        ctx.fillStyle = TACTICAL_MAP_COLORS.venus;
        ctx.strokeStyle = '#191410';
        ctx.lineWidth = 1.6;
        ctx.fill();
        ctx.stroke();
        break;
      }
      case 'clinic': {
        ctx.fillStyle = TACTICAL_MAP_COLORS.clinic;
        ctx.strokeStyle = '#191410';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.roundRect?.(-7, -7, 14, 14, 2.5) ?? ctx.rect(-7, -7, 14, 14);
        ctx.fill();
        ctx.stroke();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2.2;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(0, -3.8);
        ctx.lineTo(0, 3.8);
        ctx.moveTo(-3.8, 0);
        ctx.lineTo(3.8, 0);
        ctx.stroke();
        break;
      }
      case 'radio': {
        ctx.fillStyle = TACTICAL_MAP_COLORS.radio;
        ctx.strokeStyle = '#191410';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.roundRect?.(-7, -7, 14, 14, 2.5) ?? ctx.rect(-7, -7, 14, 14);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(0, -1.2, 1.35, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.5;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(0, 0.2);
        ctx.lineTo(0, 4.4);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(0, -1.2, 3.6, Math.PI * 0.72, Math.PI * 1.28);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(0, -1.2, 3.6, -Math.PI * 0.28, Math.PI * 0.28);
        ctx.stroke();
        break;
      }
      case 'arch': {
        ctx.fillStyle = '#191410';
        ctx.beginPath();
        ctx.arc(0, 0, 9, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#C46243';
        ctx.fillRect(-5.4, -0.5, 2.2, 5.6);
        ctx.fillRect(3.2, -0.5, 2.2, 5.6);
        ctx.strokeStyle = TACTICAL_MAP_COLORS.arch;
        ctx.lineWidth = 2;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(-5.4, -0.3);
        ctx.quadraticCurveTo(0, -6.5, 5.4, -0.3);
        ctx.stroke();
        break;
      }
      case 'stall': {
        ctx.beginPath();
        ctx.moveTo(0, -6.2);
        ctx.lineTo(6.2, 0);
        ctx.lineTo(0, 6.2);
        ctx.lineTo(-6.2, 0);
        ctx.closePath();
        ctx.fillStyle = '#30251E';
        ctx.strokeStyle = TACTICAL_MAP_COLORS.stall;
        ctx.lineWidth = 1.6;
        ctx.fill();
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(0, 0, 1.9, 0, Math.PI * 2);
        ctx.fillStyle = TACTICAL_MAP_COLORS.stall;
        ctx.fill();
        break;
      }
      case 'vehicle':
      case 'collector': {
        ctx.rotate(item.heading || 0);
        ctx.beginPath();
        ctx.moveTo(0, -6.4);
        ctx.lineTo(4.8, 5.4);
        ctx.lineTo(0, 3.1);
        ctx.lineTo(-4.8, 5.4);
        ctx.closePath();
        ctx.fillStyle = item.collector ? TACTICAL_MAP_COLORS.collector : TACTICAL_MAP_COLORS.vehicle;
        ctx.strokeStyle = '#191410';
        ctx.lineWidth = 1.3;
        ctx.fill();
        ctx.stroke();
        break;
      }
      case 'extraction': {
        ctx.rotate(item.heading || 0);
        ctx.beginPath();
        ctx.moveTo(0, -7);
        ctx.lineTo(6, 6);
        ctx.lineTo(0, 3);
        ctx.lineTo(-6, 6);
        ctx.closePath();
        ctx.fillStyle = TACTICAL_MAP_COLORS.extraction;
        ctx.strokeStyle = '#191410';
        ctx.lineWidth = 1.3;
        ctx.fill();
        ctx.stroke();
        break;
      }
      case 'bronze': {
        ctx.beginPath();
        ctx.moveTo(0, -7);
        ctx.lineTo(6, 6);
        ctx.lineTo(0, 3);
        ctx.lineTo(-6, 6);
        ctx.closePath();
        ctx.fillStyle = TACTICAL_MAP_COLORS.bronze;
        ctx.strokeStyle = '#191410';
        ctx.lineWidth = 1.3;
        ctx.fill();
        ctx.stroke();
        break;
      }
      case 'cupid': {
        ctx.beginPath();
        ctx.arc(0, 0, 5.2, 0, Math.PI * 2);
        ctx.fillStyle = TACTICAL_MAP_COLORS.cupid;
        ctx.strokeStyle = '#191410';
        ctx.lineWidth = 1.5;
        ctx.fill();
        ctx.stroke();
        break;
      }
      case 'waypoint': {
        ctx.beginPath();
        ctx.arc(0, 0, 8.5, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(224, 86, 253, 0.2)';
        ctx.fill();
        ctx.beginPath();
        ctx.arc(0, 0, 6.2, 0, Math.PI * 2);
        ctx.strokeStyle = TACTICAL_MAP_COLORS.waypoint;
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(0, 0, 2.5, 0, Math.PI * 2);
        ctx.fillStyle = TACTICAL_MAP_COLORS.waypoint;
        ctx.fill();
        break;
      }
      case 'starred': {
        drawStarCanvas(ctx, 0, 0, isSelected ? 8.8 : 7.4, isSelected ? 3.85 : 3.25, {
          filled: true,
          fillColor: TACTICAL_MAP_COLORS.starredGold,
          strokeColor: TACTICAL_MAP_COLORS.starredPink,
          lineWidth: isSelected ? 1.9 : 1.6,
          highlight: isSelected,
        });
        break;
      }
      default:
        break;
    }

    ctx.restore();
  }

  function drawCallout(ctx, item, sx, sy) {
    const label = item.name;
    const dist = item.id === 'venus' ? null : computeDistanceMeters(directory.venus, item);
    const sub = dist !== null ? formatDistanceMeters(dist) : '';
    const fullText = sub ? `${label}  ·  ${sub}` : label;

    ctx.save();
    ctx.font = '700 11.5px "bc-alphapipe", system-ui, sans-serif';
    const textW = ctx.measureText(fullText).width;
    const padX = 9;
    const boxW = textW + padX * 2;
    const boxH = 24;

    let bx = sx - boxW * 0.5;
    let by = sy - 38;
    if (by < 14) by = sy + 18;
    bx = Math.max(12, Math.min(viewportW - boxW - 12, bx));

    ctx.fillStyle = 'rgba(25, 20, 16, 0.94)';
    ctx.strokeStyle = 'rgba(244, 230, 208, 0.45)';
    ctx.lineWidth = 1;
    ctx.fillRect(bx, by, boxW, boxH);
    ctx.strokeRect(bx + 0.5, by + 0.5, boxW - 1, boxH - 1);

    ctx.fillStyle = '#f4e6d0';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(fullText, bx + padX, by + boxH * 0.5 + 0.5);
    ctx.restore();
  }

  function renderFrame() {
    if (!canvas || !open) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const targetW = Math.max(1, Math.round(viewportW * dpr));
    const targetH = Math.max(1, Math.round(viewportH * dpr));
    if (canvas.width !== targetW || canvas.height !== targetH) {
      canvas.width = targetW;
      canvas.height = targetH;
    }
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = TACTICAL_MAP_COLORS.background;
    ctx.fillRect(0, 0, viewportW, viewportH);

    // 1. Blit cached detailed static cartography into the exact projected street rectangle.
    if (cartographyCache && cachedMapBlitCanvas) {
      const topLeft = worldToScreen(bounds.west, bounds.north, camera, viewportW, viewportH);
      const bottomRight = worldToScreen(bounds.east, bounds.south, camera, viewportW, viewportH);
      const drawW = Math.max(1, bottomRight.sx - topLeft.sx);
      const drawH = Math.max(1, bottomRight.sy - topLeft.sy);

      // Quantize offscreen cartography resolution so smooth zoom interpolation hits the cache 100% of frames
      // while staying sharp when zoomed in to fit desktop viewports (keeping height <= 4096px for mobile safety).
      const spanX = bounds.east - bounds.west;
      const spanZ = bounds.north - bounds.south;
      const aspect = spanZ / Math.max(1e-6, spanX);
      const cacheW = Math.min(920, Math.floor(4096 / Math.max(1, aspect)));
      const cacheH = Math.round(cacheW * aspect);
      cartographyCache.renderTo(cachedMapBlitCanvas, cacheW, cacheH, 1, null);
      ctx.drawImage(cachedMapBlitCanvas, topLeft.sx, topLeft.sy, drawW, drawH);
    }

    // Subtle crisp border framing the Igùn Street mapped bounds.
    {
      const tl = worldToScreen(bounds.west, bounds.north, camera, viewportW, viewportH);
      const br = worldToScreen(bounds.east, bounds.south, camera, viewportW, viewportH);
      ctx.save();
      ctx.strokeStyle = 'rgba(229, 217, 202, 0.14)';
      ctx.lineWidth = 1;
      ctx.strokeRect(tl.sx + 0.5, tl.sy + 0.5, Math.max(0, br.sx - tl.sx - 1), Math.max(0, br.sy - tl.sy - 1));
      ctx.restore();
    }

    // 2. Subtle straight spatial line from Venus to active Custom Waypoint (distance cue only, no GPS route).
    if (directory.venus && directory.waypoint) {
      const vPos = worldToScreen(directory.venus.x, directory.venus.z, camera, viewportW, viewportH);
      const wPos = worldToScreen(directory.waypoint.x, directory.waypoint.z, camera, viewportW, viewportH);
      ctx.save();
      ctx.strokeStyle = 'rgba(224, 86, 253, 0.45)';
      ctx.lineWidth = 1.4;
      ctx.setLineDash([5, 5]);
      ctx.beginPath();
      ctx.moveTo(vPos.sx, vPos.sy);
      ctx.lineTo(wPos.sx, wPos.sy);
      ctx.stroke();
      ctx.restore();
    }

    // 3. Collect layered markers above cartography (CUPIDs and Venus prioritized on top).
    const layered = [];
    if (visibility.stalls) {
      for (const stall of directory.marketStalls) layered.push(stall);
    }
    if (directory.arch) layered.push(directory.arch);
    if (directory.clinic) layered.push(directory.clinic);
    if (directory.radio) layered.push(directory.radio);
    if (visibility.bronzes) {
      for (const bronze of directory.bronzes) layered.push(bronze);
    }
    for (const vehicle of directory.vehicles) {
      if (visibility.vehicles || vehicle.kind === 'extraction') layered.push(vehicle);
    }
    if (visibility.starred) {
      for (const starred of directory.starredBronzes) layered.push(starred);
    }
    if (visibility.cupids) {
      for (const cupid of directory.cupids) layered.push(cupid);
    }
    if (directory.waypoint) layered.push(directory.waypoint);
    if (directory.venus) layered.push(directory.venus);

    renderedHitTargets = [];
    let selectedRender = null;

    for (const item of layered) {
      const { sx, sy } = worldToScreen(item.x, item.z, camera, viewportW, viewportH);
      if (sx < -32 || sx > viewportW + 32 || sy < -32 || sy > viewportH + 32) continue;
      const isSelected = item.id === selectedId;
      drawMarkerIcon(ctx, item, sx, sy, isSelected);
      renderedHitTargets.push({ item, sx, sy, radius: item.kind === 'venus' || item.kind === 'clinic' || item.kind === 'radio' ? 16 : 14 });

      // Crisp inline micro-labels for permanent landmarks & zoomed-in named stalls.
      if (!isSelected && (item.kind === 'clinic' || item.kind === 'radio' || item.kind === 'arch' || (item.kind === 'stall' && camera.zoom >= 1.9))) {
        ctx.save();
        ctx.font = '700 10px "bc-alphapipe", system-ui, sans-serif';
        ctx.textAlign = item.side < 0 ? 'right' : 'left';
        ctx.textBaseline = 'middle';
        const labelX = item.side < 0 ? sx - 11 : sx + 11;
        ctx.fillStyle = 'rgba(25, 20, 16, 0.85)';
        ctx.lineWidth = 3;
        ctx.strokeStyle = 'rgba(25, 20, 16, 0.88)';
        const text = item.kind === 'arch' ? 'ENTRANCE ARCH' : item.name;
        ctx.strokeText(text, labelX, sy);
        ctx.fillStyle = item.kind === 'clinic'
          ? '#F1B7CE'
          : item.kind === 'radio'
            ? '#B8DCFA'
            : item.kind === 'arch'
              ? '#E08A68'
              : '#E5D9CA';
        ctx.fillText(text, labelX, sy);
        ctx.restore();
      }

      if (isSelected) {
        selectedRender = { item, sx, sy };
      }
    }

    if (selectedRender) {
      drawCallout(ctx, selectedRender.item, selectedRender.sx, selectedRender.sy);
    }

    // 4. Crisp cartographic compass (N) and dynamic scale bar in top-left corner of map stage.
    drawMapOverlays(ctx);

    if (zoomReadout) {
      zoomReadout.textContent = `${camera.zoom.toFixed(1)}×`;
    }
  }

  const cachedMapBlitCanvas = typeof document !== 'undefined' ? document.createElement('canvas') : null;

  function drawMapOverlays(ctx) {
    // North compass mark
    ctx.save();
    ctx.translate(28, 30);
    ctx.strokeStyle = 'rgba(229, 217, 202, 0.55)';
    ctx.fillStyle = '#E5D9CA';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(0, -10);
    ctx.lineTo(4.5, 4);
    ctx.lineTo(0, 1);
    ctx.lineTo(-4.5, 4);
    ctx.closePath();
    ctx.fill();
    ctx.font = '700 9.5px "bc-alphapipe", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.fillText('N', 0, 7);
    ctx.restore();

    // Dynamic scale bar (10m / 20m / 50m depending on zoom)
    const pxPerMeter = camera.basePxPerMeter * camera.zoom;
    const candidates = [5, 10, 20, 50];
    let meters = 20;
    for (const c of candidates) {
      const px = c * pxPerMeter;
      if (px >= 46 && px <= 130) {
        meters = c;
        break;
      }
    }
    const barPx = Math.max(24, meters * pxPerMeter);
    const x0 = 18;
    const y0 = viewportH - 20;
    ctx.save();
    ctx.strokeStyle = 'rgba(229, 217, 202, 0.72)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(x0, y0 - 4);
    ctx.lineTo(x0, y0);
    ctx.lineTo(x0 + barPx, y0);
    ctx.lineTo(x0 + barPx, y0 - 4);
    ctx.stroke();
    ctx.font = '700 9.5px "bc-alphapipe", system-ui, sans-serif';
    ctx.fillStyle = 'rgba(229, 217, 202, 0.8)';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'bottom';
    ctx.fillText(`${meters} m`, x0, y0 - 5);
    ctx.restore();
  }

  function hitTestMarker(sx, sy) {
    // Search in reverse render order so top-most markers (Venus, Waypoint, CUPIDs) win.
    for (let i = renderedHitTargets.length - 1; i >= 0; i--) {
      const target = renderedHitTargets[i];
      if (Math.hypot(sx - target.sx, sy - target.sy) <= target.radius) {
        return target.item;
      }
    }
    return null;
  }

  function stepAnimation(now) {
    if (!open) return;
    rafId = requestAnimationFrame(stepAnimation);
    const dt = lastFrameAt ? Math.min(0.05, Math.max(0.001, (now - lastFrameAt) / 1000)) : 0.016;
    lastFrameAt = now;

    // Keyboard smooth pan (Arrow keys / WASD when map stage or dialog has focus)
    if (heldKeys.size > 0) {
      const panSpeed = 360 * dt;
      let dx = 0;
      let dy = 0;
      if (heldKeys.has('ArrowLeft') || heldKeys.has('KeyA')) dx += panSpeed;
      if (heldKeys.has('ArrowRight') || heldKeys.has('KeyD')) dx -= panSpeed;
      if (heldKeys.has('ArrowUp') || heldKeys.has('KeyW')) dy += panSpeed;
      if (heldKeys.has('ArrowDown') || heldKeys.has('KeyS')) dy -= panSpeed;
      if (dx !== 0 || dy !== 0) {
        panByScreenDelta(dx, dy);
      }
    }

    // Gamepad navigation & controls inside the expanded map
    pollGamepad(dt, now);

    // Smooth exponential interpolation for pan & zoom
    if (isReducedMotion()) {
      camera.centerX = targetCamera.centerX;
      camera.centerZ = targetCamera.centerZ;
      camera.zoom = targetCamera.zoom;
    } else {
      const alpha = 1 - Math.exp(-12 * dt);
      camera.centerX += (targetCamera.centerX - camera.centerX) * alpha;
      camera.centerZ += (targetCamera.centerZ - camera.centerZ) * alpha;
      camera.zoom += (targetCamera.zoom - camera.zoom) * alpha;
      if (Math.abs(targetCamera.centerX - camera.centerX) < 1e-4) camera.centerX = targetCamera.centerX;
      if (Math.abs(targetCamera.centerZ - camera.centerZ) < 1e-4) camera.centerZ = targetCamera.centerZ;
      if (Math.abs(targetCamera.zoom - camera.zoom) < 1e-4) camera.zoom = targetCamera.zoom;
    }

    renderFrame();
  }

  function pollGamepad(dt, now) {
    if (typeof navigator === 'undefined' || typeof navigator.getGamepads !== 'function') return;
    const pads = navigator.getGamepads();
    let pad = null;
    for (const candidate of pads) {
      if (candidate?.connected) {
        pad = candidate;
        break;
      }
    }
    if (!pad) return;

    const btn = (index) => Boolean(pad.buttons?.[index]?.pressed);
    const btnVal = (index) => pad.buttons?.[index]?.value ?? 0;
    const justPressed = (index) => {
      const pressed = btn(index);
      const was = prevPadButtons.get(index) || false;
      prevPadButtons.set(index, pressed);
      return pressed && !was;
    };

    // Guard against immediate close from the same View/Back button press that opened the map.
    const canCloseFromPad = now - openedAt > 260;

    // Left stick panning
    const lx = Math.abs(pad.axes?.[0] || 0) > 0.18 ? pad.axes[0] : 0;
    const ly = Math.abs(pad.axes?.[1] || 0) > 0.18 ? pad.axes[1] : 0;
    if (lx !== 0 || ly !== 0) {
      setInputMode('gamepad');
      lastPadStickActive = true;
      panByScreenDelta(-lx * 420 * dt, -ly * 420 * dt);
    } else {
      lastPadStickActive = false;
    }
    void lastPadStickActive;

    // Triggers (LT = 6 zoom out, RT = 7 zoom in) + LB/RB fallback
    const lt = btnVal(6) > 0.15 ? btnVal(6) : (btn(4) ? 0.8 : 0);
    const rt = btnVal(7) > 0.15 ? btnVal(7) : (btn(5) ? 0.8 : 0);
    if (lt > 0 || rt > 0) {
      setInputMode('gamepad');
      const zoomRate = 1 + (rt - lt) * 1.45 * dt;
      zoomByFactor(zoomRate);
    }

    // D-pad up/down navigates sidebar items
    padNavCooldown = Math.max(0, padNavCooldown - dt);
    const dUp = btn(12);
    const dDown = btn(13);
    if ((dUp || dDown) && padNavCooldown <= 0) {
      setInputMode('gamepad');
      padNavCooldown = 0.2;
      const items = allSelectableItems();
      if (items.length > 0) {
        const currentIdx = items.findIndex(i => i.id === selectedId);
        const nextIdx = dDown
          ? (currentIdx + 1) % items.length
          : (currentIdx <= 0 ? items.length - 1 : currentIdx - 1);
        selectItem(items[nextIdx], { center: true });
      }
    }

    // A (0): Select marker under center crosshair
    if (justPressed(0)) {
      setInputMode('gamepad');
      const hit = hitTestMarker(viewportW * 0.5, viewportH * 0.5);
      if (hit) {
        selectItem(hit, { center: false });
      }
    }

    // X (2): Place / remove waypoint at center crosshair
    if (justPressed(2)) {
      setInputMode('gamepad');
      placeOrToggleWaypointAt(camera.centerX, camera.centerZ, { allowRemoveNear: true });
    }

    // Y (3): Reset full-street overview
    if (justPressed(3)) {
      setInputMode('gamepad');
      resetOverview();
      showStatus('Overview restored.');
    }

    // RS (11): Recenter on Venus
    if (justPressed(11)) {
      setInputMode('gamepad');
      recenterOnVenus();
    }

    // B (1) or View/Back (8): Close map
    if ((justPressed(1) || justPressed(8)) && canCloseFromPad) {
      close();
    }
  }

  function handlePointerDown(event) {
    if (!open || event.button !== 0) return;
    setInputMode('keyboard');
    pointerActive = true;
    pointerId = event.pointerId;
    pointerDownX = pointerLastX = event.clientX;
    pointerDownY = pointerLastY = event.clientY;
    pointerDragged = false;
    stage?.setPointerCapture?.(event.pointerId);
    stage?.classList.add('is-panning');
  }

  function handlePointerMove(event) {
    if (!open || !pointerActive || event.pointerId !== pointerId) return;
    const dx = event.clientX - pointerLastX;
    const dy = event.clientY - pointerLastY;
    pointerLastX = event.clientX;
    pointerLastY = event.clientY;
    if (!pointerDragged && Math.hypot(event.clientX - pointerDownX, event.clientY - pointerDownY) > 5) {
      pointerDragged = true;
    }
    if (pointerDragged) {
      panByScreenDelta(dx, dy, { immediate: true });
    }
  }

  function handlePointerUp(event) {
    if (!open || !pointerActive || event.pointerId !== pointerId) return;
    const wasDrag = pointerDragged;
    pointerActive = false;
    pointerId = null;
    stage?.releasePointerCapture?.(event.pointerId);
    stage?.classList.remove('is-panning');

    if (wasDrag || !stage) return;
    const rect = stage.getBoundingClientRect();
    const sx = event.clientX - rect.left;
    const sy = event.clientY - rect.top;

    const hit = hitTestMarker(sx, sy);
    if (hit) {
      if (hit.id === 'waypoint' && selectedId === 'waypoint') {
        clearWaypoint();
      } else {
        selectItem(hit, { center: false });
      }
      return;
    }

    const world = screenToWorld(sx, sy, camera, viewportW, viewportH);
    placeOrToggleWaypointAt(world.x, world.z, { allowRemoveNear: true });
  }

  function handleContextMenu(event) {
    if (!open || !stage) return;
    event.preventDefault();
    setInputMode('keyboard');
    const rect = stage.getBoundingClientRect();
    const sx = event.clientX - rect.left;
    const sy = event.clientY - rect.top;
    const world = screenToWorld(sx, sy, camera, viewportW, viewportH);
    placeOrToggleWaypointAt(world.x, world.z, { allowRemoveNear: true });
  }

  function handleWheel(event) {
    if (!open || !stage) return;
    event.preventDefault();
    setInputMode('keyboard');
    const rect = stage.getBoundingClientRect();
    const sx = event.clientX - rect.left;
    const sy = event.clientY - rect.top;
    const factor = event.deltaY < 0 ? TACTICAL_MAP_ZOOM.step : 1 / TACTICAL_MAP_ZOOM.step;
    zoomByFactor(factor, sx, sy);
  }

  function handleKeyDown(event) {
    if (!open) return;
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    setInputMode('keyboard');

    if (event.code === 'Escape' || event.code === 'KeyM') {
      event.preventDefault();
      event.stopPropagation();
      close();
      return;
    }
    if (event.code === 'KeyC') {
      event.preventDefault();
      recenterOnVenus();
      return;
    }
    if (event.code === 'KeyR' || event.code === 'Digit0') {
      event.preventDefault();
      resetOverview();
      return;
    }
    if (event.code === 'Equal' || event.code === 'NumpadAdd') {
      event.preventDefault();
      zoomByFactor(TACTICAL_MAP_ZOOM.step);
      return;
    }
    if (event.code === 'Minus' || event.code === 'NumpadSubtract') {
      event.preventDefault();
      zoomByFactor(1 / TACTICAL_MAP_ZOOM.step);
      return;
    }
    if (event.code === 'Backspace' || event.code === 'Delete') {
      event.preventDefault();
      clearWaypoint();
      return;
    }
    if (event.code === 'KeyW' && !event.repeat) {
      // W toggles waypoint at the map center when not holding Shift; Shift+W removes waypoint.
      event.preventDefault();
      if (event.shiftKey && waypoint) {
        clearWaypoint();
      } else {
        placeOrToggleWaypointAt(camera.centerX, camera.centerZ, { allowRemoveNear: true });
      }
      return;
    }
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(event.code)) {
      if (event.target?.closest?.('#tactical-map-sidebar')) return;
      event.preventDefault();
      heldKeys.add(event.code);
    }
  }

  function handleKeyUp(event) {
    heldKeys.delete(event.code);
  }

  // Bind DOM listeners once if dialog is present.
  if (dialog && stage) {
    stage.addEventListener('pointerdown', handlePointerDown);
    stage.addEventListener('pointermove', handlePointerMove);
    stage.addEventListener('pointerup', handlePointerUp);
    stage.addEventListener('pointercancel', handlePointerUp);
    stage.addEventListener('contextmenu', handleContextMenu);
    stage.addEventListener('wheel', handleWheel, { passive: false });

    dialog.addEventListener('keydown', handleKeyDown);
    dialog.addEventListener('keyup', handleKeyUp);
    dialog.addEventListener('cancel', event => {
      event.preventDefault();
      close();
    });

    backButton?.addEventListener('click', () => close());
    directoryToggle?.addEventListener('click', () => {
      sidebar.hidden = !sidebar.hidden;
      directoryToggle.setAttribute('aria-expanded', String(!sidebar.hidden));
      measureStage();
      renderFrame();
    });
    recenterButton?.addEventListener('click', () => {
      setInputMode('keyboard');
      recenterOnVenus();
    });
    resetButton?.addEventListener('click', () => {
      setInputMode('keyboard');
      resetOverview();
    });
    clearWaypointButton?.addEventListener('click', () => {
      setInputMode('keyboard');
      clearWaypoint();
    });
  }

  let resizeObserver = null;
  if (stage && typeof ResizeObserver === 'function') {
    resizeObserver = new ResizeObserver(() => {
      if (!open) return;
      measureStage();
      renderFrame();
    });
    resizeObserver.observe(stage);
  }

  function openMap({ source = 'keyboard' } = {}) {
    if (open || !dialog) return false;
    snapshot = typeof getSnapshot === 'function' ? getSnapshot() : {};
    rebuildDirectory();
    open = true;
    if (embedded) onRequestOpen?.();
    openedAt = typeof performance !== 'undefined' ? performance.now() : Date.now();
    selectedId = null;
    heldKeys.clear();
    prevPadButtons.clear();
    inputMode = source === 'gamepad' ? 'gamepad' : 'keyboard';
    if (crosshairEl) crosshairEl.hidden = inputMode !== 'gamepad';

    if (embedded) {
      // The shared pause dialog owns focus and the modal backdrop.
    } else if (typeof dialog.showModal === 'function' && !dialog.open) {
      dialog.showModal();
    } else {
      dialog.setAttribute('open', '');
    }

    // Seed gamepad edge states so the button that opened the map doesn't immediately fire inside.
    if (typeof navigator !== 'undefined' && typeof navigator.getGamepads === 'function') {
      for (const pad of navigator.getGamepads()) {
        if (!pad?.connected) continue;
        pad.buttons.forEach((b, i) => prevPadButtons.set(i, Boolean(b?.pressed)));
        break;
      }
    }

    measureStage();
    const initial = computeInitialVenusCamera(bounds, viewportW, viewportH, directory.venus);
    camera = { ...initial };
    targetCamera = { ...initial };
    renderControlStrip();
    renderDirectory();
    updateSelectionBanner();
    updateActionButtons();
    showStatus('');
    onOpenChange?.(true);

    lastFrameAt = 0;
    renderFrame();
    if (typeof requestAnimationFrame === 'function') {
      rafId = requestAnimationFrame(stepAnimation);
    }
    stage?.focus?.({ preventScroll: true });
    return true;
  }

  function close({ switching = false } = {}) {
    if (!open || !dialog) return false;
    open = false;
    heldKeys.clear();
    pointerActive = false;
    pointerId = null;
    stage?.classList.remove('is-panning');
    if (rafId !== null && typeof cancelAnimationFrame === 'function') {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
    window.clearTimeout(statusTimeout);
    if (embedded) {
      // Keep the shared menu mounted while moving to another tab.
    } else if (dialog.open && typeof dialog.close === 'function') {
      dialog.close();
    } else {
      dialog.removeAttribute('open');
    }
    onOpenChange?.(false);
    if (!switching) {
      if (embedded) onRequestClose?.();
      else onRestoreFocus?.();
    }
    return true;
  }

  function toggle(options) {
    return open ? close() : openMap(options);
  }

  return {
    open: openMap,
    close,
    toggle,
    recenterOnVenus,
    resetOverview,
    setWaypoint,
    clearWaypoint,
    placeOrToggleWaypointAt,
    get isOpen() { return open; },
    get waypoint() { return waypoint ? { ...waypoint } : null; },
    get visibility() { return { ...visibility }; },
    refreshSnapshot() {
      snapshot = typeof getSnapshot === 'function' ? getSnapshot() : snapshot;
      rebuildDirectory();
      if (selectedId && !findItemById(selectedId)) {
        selectedId = null;
      }
      if (open) {
        renderDirectory();
        updateSelectionBanner();
        updateActionButtons();
        renderFrame();
      }
    },
    setLayerVisibility(key, value) {
      if (!(key in visibility)) return;
      visibility[key] = Boolean(value);
      onLayerVisibilityChange?.({ ...visibility });
      if (open) {
        renderDirectory();
        updateSelectionBanner();
        renderFrame();
      }
    },
    dispose() {
      if (open) close();
      resizeObserver?.disconnect();
    },
  };
}
