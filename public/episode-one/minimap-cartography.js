// Stylized 2D top-down cartography renderer for the Igùn Street minimap.
// Uses the exact street-navigation coordinate projection so moving entity markers
// (Venus, CUPIDs, vehicles, clinic pin) align 1:1 with the static 3D world geometry.
// Supports both a zoomed, player-centered scrolling viewport (compact gameplay minimap)
// and a complete full-street overview (expanded map).

export const DEFAULT_MAP_BOUNDS = Object.freeze({
  west: -19.4,
  east: 22.0,
  south: -30,
  north: 151,
});

// Default visible slice (in street metres) for the compact portrait gameplay minimap.
// Matches the 2:3 portrait aspect ratio so buildings and roads stay true to scale
// while allowing smooth scrolling along both X and Z axes.
export const DEFAULT_VIEWPORT_SPAN = Object.freeze({
  x: 28,
  z: 42,
});

const PALETTE = Object.freeze({
  mapBackground: '#191410',
  roadFill: '#50443A',
  roadCenter: 'rgba(193, 184, 168, 0.25)',
  sidewalkFill: '#3D3027',
  buildingFill: '#30251E',
  clinicFill: '#D58EAC',
  stallFill: '#30251E',
  stallCollapsed: '#30251E',
  umbrellaFill: '#30251E',
  archPierFill: '#C1B8A8',
  archSpan: '#E5D9CA',
  archThreshold: 'rgba(193, 184, 168, 0.25)',
  archLabel: '#E5D9CA',
});

function buildingFillColor(house) {
  return house.isClinic ? PALETTE.clinicFill : PALETTE.buildingFill;
}

export function projectStreetPoint(x, z, bounds = DEFAULT_MAP_BOUNDS, width = 100, height = 100) {
  const spanX = bounds.east - bounds.west;
  const spanZ = bounds.north - bounds.south;
  const leftPct = (100 * (x - bounds.west)) / spanX;
  const topPct = (100 * (bounds.north - z)) / spanZ;
  return {
    x: (leftPct / 100) * width,
    y: (topPct / 100) * height,
  };
}

export function projectStreetRect(left, near, right, far, bounds = DEFAULT_MAP_BOUNDS, width = 100, height = 100) {
  const a = projectStreetPoint(Math.min(left, right), Math.max(near, far), bounds, width, height);
  const b = projectStreetPoint(Math.max(left, right), Math.min(near, far), bounds, width, height);
  return {
    x: a.x,
    y: a.y,
    w: Math.max(0.5, b.x - a.x),
    h: Math.max(0.5, b.y - a.y),
  };
}

// Compute a player-centered viewport rectangle clamped strictly inside the mapped bounds
// so empty areas outside Igùn Street never appear.
export function computeClampedViewport(
  centerX,
  centerZ,
  bounds = DEFAULT_MAP_BOUNDS,
  span = DEFAULT_VIEWPORT_SPAN,
) {
  const fullSpanX = Math.max(1e-6, bounds.east - bounds.west);
  const fullSpanZ = Math.max(1e-6, bounds.north - bounds.south);
  const viewSpanX = Math.min(fullSpanX, Math.max(1, span?.x ?? DEFAULT_VIEWPORT_SPAN.x));
  const viewSpanZ = Math.min(fullSpanZ, Math.max(1, span?.z ?? DEFAULT_VIEWPORT_SPAN.z));
  const halfX = viewSpanX * 0.5;
  const halfZ = viewSpanZ * 0.5;

  const minCx = bounds.west + halfX;
  const maxCx = bounds.east - halfX;
  const minCz = bounds.south + halfZ;
  const maxCz = bounds.north - halfZ;

  const fallbackX = (bounds.west + bounds.east) * 0.5;
  const fallbackZ = (bounds.south + bounds.north) * 0.5;
  const cx = Math.max(minCx, Math.min(maxCx, Number.isFinite(centerX) ? centerX : fallbackX));
  const cz = Math.max(minCz, Math.min(maxCz, Number.isFinite(centerZ) ? centerZ : fallbackZ));

  return {
    west: cx - halfX,
    east: cx + halfX,
    south: cz - halfZ,
    north: cz + halfZ,
    centerX: cx,
    centerZ: cz,
    spanX: viewSpanX,
    spanZ: viewSpanZ,
  };
}

// Project street-metre coordinates (x, z) into viewport percentage coordinates (0-100%)
// without clamping, plus an in-bounds visibility flag for clipping off-screen markers.
export function projectToViewport(x, z, viewport = DEFAULT_MAP_BOUNDS, marginPct = 0) {
  const spanX = Math.max(1e-6, viewport.east - viewport.west);
  const spanZ = Math.max(1e-6, viewport.north - viewport.south);
  const left = (100 * (x - viewport.west)) / spanX;
  const top = (100 * (viewport.north - z)) / spanZ;
  const visible =
    left >= -marginPct &&
    left <= 100 + marginPct &&
    top >= -marginPct &&
    top <= 100 + marginPct;
  return { left, top, visible };
}

export function createMinimapViewportController({
  bounds = DEFAULT_MAP_BOUNDS,
  spanX = DEFAULT_VIEWPORT_SPAN.x,
  smoothing = 10,
  snapDistance = 24,
} = {}) {
  let currentX = null;
  let currentZ = null;
  let targetX = (bounds.west + bounds.east) * 0.5;
  let targetZ = 0;
  let expanded = false;
  let aspectRatio = DEFAULT_VIEWPORT_SPAN.z / DEFAULT_VIEWPORT_SPAN.x;

  function currentSpan() {
    const fullSpanX = Math.max(1e-6, bounds.east - bounds.west);
    const fullSpanZ = Math.max(1e-6, bounds.north - bounds.south);
    const sx = Math.min(fullSpanX, Math.max(1, spanX));
    const sz = Math.min(fullSpanZ, Math.max(1, sx * aspectRatio));
    return { x: sx, z: sz };
  }

  function buildViewport(cx, cz) {
    if (expanded) {
      return {
        west: bounds.west,
        east: bounds.east,
        south: bounds.south,
        north: bounds.north,
        centerX: (bounds.west + bounds.east) * 0.5,
        centerZ: (bounds.south + bounds.north) * 0.5,
        spanX: bounds.east - bounds.west,
        spanZ: bounds.north - bounds.south,
      };
    }
    return computeClampedViewport(cx, cz, bounds, currentSpan());
  }

  let activeViewport = buildViewport(targetX, targetZ);

  function setSize(width, height) {
    if (width > 0 && height > 0) {
      aspectRatio = height / width;
      activeViewport = buildViewport(currentX ?? targetX, currentZ ?? targetZ);
    }
    return activeViewport;
  }

  function setExpanded(nextExpanded) {
    expanded = Boolean(nextExpanded);
    activeViewport = buildViewport(currentX ?? targetX, currentZ ?? targetZ);
    return activeViewport;
  }

  function update(x, z, dt = 0, { snap = false, reduced = false } = {}) {
    if (Number.isFinite(x)) targetX = x;
    if (Number.isFinite(z)) targetZ = z;
    const clampedTarget = computeClampedViewport(targetX, targetZ, bounds, currentSpan());
    if (
      currentX === null ||
      currentZ === null ||
      snap ||
      reduced ||
      dt <= 0 ||
      Math.hypot(clampedTarget.centerX - currentX, clampedTarget.centerZ - currentZ) >= snapDistance
    ) {
      currentX = clampedTarget.centerX;
      currentZ = clampedTarget.centerZ;
    } else {
      const alpha = 1 - Math.exp(-smoothing * Math.min(dt, 0.1));
      currentX += (clampedTarget.centerX - currentX) * alpha;
      currentZ += (clampedTarget.centerZ - currentZ) * alpha;
      if (Math.abs(clampedTarget.centerX - currentX) < 1e-4) currentX = clampedTarget.centerX;
      if (Math.abs(clampedTarget.centerZ - currentZ) < 1e-4) currentZ = clampedTarget.centerZ;
    }
    activeViewport = buildViewport(currentX, currentZ);
    return activeViewport;
  }

  function project(x, z, marginPct = 0) {
    return projectToViewport(x, z, activeViewport, marginPct);
  }

  return {
    update,
    setSize,
    setExpanded,
    project,
    get viewport() { return activeViewport; },
    get expanded() { return expanded; },
    get bounds() { return bounds; },
  };
}

export function drawMinimapCartography(ctx, geometry, width, height) {
  if (!ctx || !geometry || width <= 0 || height <= 0) return;
  const bounds = geometry.bounds || DEFAULT_MAP_BOUNDS;
  const rect = (l, n, r, f) => projectStreetRect(l, n, r, f, bounds, width, height);
  const pt = (x, z) => projectStreetPoint(x, z, bounds, width, height);

  ctx.clearRect(0, 0, width, height);

  // 1. Near-black espresso map background.
  ctx.fillStyle = PALETTE.mapBackground;
  ctx.fillRect(0, 0, width, height);

  // 2. Sidewalks & pedestrian areas (muted chocolate brown flanking the roadway).
  if (Array.isArray(geometry.sidewalks)) {
    ctx.fillStyle = PALETTE.sidewalkFill;
    for (const sw of geometry.sidewalks) {
      const box = rect(sw.left, sw.near, sw.right, sw.far);
      ctx.fillRect(box.x, box.y, box.w, box.h);
    }
  }

  // 3. Navigable roads & intersections (warm mocha so accessible routes read immediately).
  if (Array.isArray(geometry.roads)) {
    ctx.fillStyle = PALETTE.roadFill;
    for (const rd of geometry.roads) {
      const box = rect(rd.left, rd.near, rd.right, rd.far);
      ctx.fillRect(box.x, box.y, box.w, box.h);
    }
  }

  // Subtle neutral dashed centerline along Igùn Street.
  const roadTop = pt(0, geometry.mainRoadNorth ?? 138);
  const roadBottom = pt(0, geometry.mainRoadSouth ?? -10);
  ctx.save();
  ctx.strokeStyle = PALETTE.roadCenter;
  ctx.lineWidth = 1;
  ctx.setLineDash([3.5, 3]);
  ctx.beginPath();
  ctx.moveTo(roadTop.x, roadTop.y);
  ctx.lineTo(roadBottom.x, roadBottom.y);
  ctx.stroke();
  ctx.restore();

  // 4. Building footprints (dark espresso brown, with BBL Clinic as the sole dusty-pink footprint).
  if (Array.isArray(geometry.houses)) {
    for (const house of geometry.houses) {
      const box = rect(
        house.x - house.w / 2,
        house.z - house.d / 2,
        house.x + house.w / 2,
        house.z + house.d / 2,
      );
      ctx.fillStyle = buildingFillColor(house);
      ctx.fillRect(box.x, box.y, box.w, box.h);
    }
  }

  // 5. Market stalls & canopies (dark espresso brown).
  if (Array.isArray(geometry.stalls)) {
    for (const stall of geometry.stalls) {
      const box = rect(stall.left, stall.near, stall.right, stall.far);
      ctx.fillStyle = stall.kind === 'collapsed' ? PALETTE.stallCollapsed : PALETTE.stallFill;
      ctx.fillRect(box.x, box.y, box.w, box.h);
    }
  }

  // 6. Entrance roadside parasols (dark espresso brown canopies).
  if (Array.isArray(geometry.umbrellas)) {
    const pxPerMeterX = width / (bounds.east - bounds.west);
    ctx.fillStyle = PALETTE.umbrellaFill;
    for (const u of geometry.umbrellas) {
      const p = pt(u.x, u.z);
      const r = Math.max(2.4, Math.min(5.2, u.r * pxPerMeterX * 0.4));
      ctx.beginPath();
      ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // 7. Igùn Street Entrance Arch (warm taupe threshold/piers and warm ivory spanning arch).
  if (geometry.arch) {
    const { inner, outer, depth, humpWidth, humpHalf } = geometry.arch;
    const archCenter = pt(0, 0);
    const pierHeight = Math.max(4, rect(inner, -depth, outer, depth).h);
    const pierTop = archCenter.y - pierHeight / 2;

    const leftEdge = pt(-humpWidth, 0).x;
    const rightEdge = pt(humpWidth, 0).x;
    const humpBandH = Math.max(2, rect(-humpWidth, -humpHalf, humpWidth, humpHalf).h);
    ctx.fillStyle = PALETTE.archThreshold;
    ctx.fillRect(leftEdge, archCenter.y - humpBandH / 2, rightEdge - leftEdge, humpBandH);

    const archLift = Math.max(5.5, Math.min(8.5, height * 0.032));
    ctx.save();
    ctx.strokeStyle = PALETTE.archSpan;
    ctx.lineWidth = 1.9;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(leftEdge, archCenter.y);
    ctx.quadraticCurveTo(archCenter.x, archCenter.y - archLift, rightEdge, archCenter.y);
    ctx.stroke();
    ctx.restore();

    ctx.fillStyle = PALETTE.archPierFill;
    for (const side of [-1, 1]) {
      const raw = rect(side * inner, -depth, side * outer, depth);
      ctx.fillRect(raw.x, pierTop, Math.max(3.5, raw.w), pierHeight);
    }

    if (width >= 105) {
      const eastPierRight = pt(outer + 1.1, 0).x;
      ctx.save();
      ctx.font = `700 ${width < 150 ? 7 : 8}px "bc-alphapipe", sans-serif`;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = PALETTE.archLabel;
      ctx.fillText('GATE', eastPierRight, archCenter.y);
      ctx.restore();
    }
  }
}

// Cache the rendered static cartography per (fullWidth, fullHeight, dpr) so scrolling
// across the street only performs a single GPU drawImage crop blit with zero per-frame redraws.
export function createMinimapCartographyCache(geometry) {
  let cachedCanvas = null;
  let cachedKey = '';
  const bounds = geometry?.bounds || DEFAULT_MAP_BOUNDS;
  const fullSpanX = Math.max(1e-6, bounds.east - bounds.west);
  const fullSpanZ = Math.max(1e-6, bounds.north - bounds.south);

  function ensureBitmap(width, height, dpr) {
    const pixelW = Math.max(1, Math.round(width * dpr));
    const pixelH = Math.max(1, Math.round(height * dpr));
    const key = `${pixelW}x${pixelH}x${dpr}`;
    if (cachedCanvas && cachedKey === key) return cachedCanvas;

    if (!cachedCanvas) {
      cachedCanvas = document.createElement('canvas');
    }
    cachedCanvas.width = pixelW;
    cachedCanvas.height = pixelH;
    const ctx = cachedCanvas.getContext('2d');
    if (ctx) {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      drawMinimapCartography(ctx, geometry, width, height);
    }
    cachedKey = key;
    return cachedCanvas;
  }

  function isFullOverview(viewport) {
    if (!viewport) return true;
    return (
      Math.abs(viewport.west - bounds.west) < 1e-4 &&
      Math.abs(viewport.east - bounds.east) < 1e-4 &&
      Math.abs(viewport.south - bounds.south) < 1e-4 &&
      Math.abs(viewport.north - bounds.north) < 1e-4
    );
  }

  return {
    renderTo(targetCanvas, width, height, dpr = Math.min(window.devicePixelRatio || 1, 2), viewport = null) {
      if (!targetCanvas || width <= 0 || height <= 0) return false;
      const targetW = Math.max(1, Math.round(width * dpr));
      const targetH = Math.max(1, Math.round(height * dpr));
      if (targetCanvas.width !== targetW || targetCanvas.height !== targetH) {
        targetCanvas.width = targetW;
        targetCanvas.height = targetH;
      }
      const ctx = targetCanvas.getContext('2d');
      if (!ctx) return false;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, targetCanvas.width, targetCanvas.height);

      if (isFullOverview(viewport)) {
        const bitmap = ensureBitmap(width, height, dpr);
        ctx.drawImage(bitmap, 0, 0);
        return true;
      }

      const viewSpanX = Math.max(1e-6, viewport.east - viewport.west);
      const viewSpanZ = Math.max(1e-6, viewport.north - viewport.south);
      const fullCssW = Math.max(width, Math.round(width * (fullSpanX / viewSpanX)));
      const fullCssH = Math.max(height, Math.round(height * (fullSpanZ / viewSpanZ)));
      const bitmap = ensureBitmap(fullCssW, fullCssH, dpr);

      const u0 = (viewport.west - bounds.west) / fullSpanX;
      const u1 = (viewport.east - bounds.west) / fullSpanX;
      const v0 = (bounds.north - viewport.north) / fullSpanZ;
      const v1 = (bounds.north - viewport.south) / fullSpanZ;

      const sx = u0 * bitmap.width;
      const sy = v0 * bitmap.height;
      const sw = Math.max(1, (u1 - u0) * bitmap.width);
      const sh = Math.max(1, (v1 - v0) * bitmap.height);
      ctx.drawImage(bitmap, sx, sy, sw, sh, 0, 0, targetCanvas.width, targetCanvas.height);
      return true;
    },
    get key() {
      return cachedKey;
    },
  };
}

export function attachMinimapCartography(sceneMap, geometry, options = {}) {
  const fallbackBounds = geometry?.bounds || DEFAULT_MAP_BOUNDS;
  const fallbackController = createMinimapViewportController({ bounds: fallbackBounds, ...options });
  if (!sceneMap || !geometry) {
    return {
      redraw() {},
      update(x, z, dt, opts) { return fallbackController.update(x, z, dt, opts); },
      project(x, z, marginPct) { return fallbackController.project(x, z, marginPct); },
      setExpanded(next) { return fallbackController.setExpanded(next); },
      get viewport() { return fallbackController.viewport; },
      get expanded() { return fallbackController.expanded; },
      dispose() {},
    };
  }

  let canvas = sceneMap.querySelector('#episode-map-canvas');
  if (!canvas) {
    canvas = document.createElement('canvas');
    canvas.id = 'episode-map-canvas';
    canvas.className = 'episode-map-canvas';
    canvas.setAttribute('aria-hidden', 'true');
    sceneMap.prepend(canvas);
  }

  const cache = createMinimapCartographyCache(geometry);
  const controller = createMinimapViewportController({
    bounds: geometry.bounds || DEFAULT_MAP_BOUNDS,
    ...options,
  });

  let measuredW = 0;
  let measuredH = 0;
  let lastDrawSignature = '';

  const readExpandedAttribute = () => (
    sceneMap.hasAttribute('data-expanded') || sceneMap.classList.contains('expanded')
  );

  const syncModeAttributes = () => {
    const isExpanded = controller.expanded;
    sceneMap.toggleAttribute('data-scrolling', !isExpanded);
  };

  const drawCurrentViewport = (force = false) => {
    if (measuredW <= 0 || measuredH <= 0) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const vp = controller.viewport;
    const sig = `${measuredW}x${measuredH}x${dpr}|${vp.west.toFixed(4)},${vp.east.toFixed(4)},${vp.south.toFixed(4)},${vp.north.toFixed(4)}`;
    if (!force && sig === lastDrawSignature) return;
    lastDrawSignature = sig;
    cache.renderTo(canvas, measuredW, measuredH, dpr, controller.expanded ? null : vp);
  };

  const redraw = () => {
    const rect = sceneMap.getBoundingClientRect();
    const width = Math.round(rect.width || sceneMap.clientWidth || 0);
    const height = Math.round(rect.height || sceneMap.clientHeight || 0);
    if (width <= 0 || height <= 0) return;
    measuredW = width;
    measuredH = height;
    controller.setExpanded(readExpandedAttribute());
    controller.setSize(width, height);
    syncModeAttributes();
    drawCurrentViewport(true);
  };

  const update = (x, z, dt = 0, updateOptions = {}) => {
    const attrExpanded = readExpandedAttribute();
    if (attrExpanded !== controller.expanded) {
      controller.setExpanded(attrExpanded);
      syncModeAttributes();
    }
    const vp = controller.update(x, z, dt, updateOptions);
    if (measuredW <= 0 || measuredH <= 0) {
      const rect = sceneMap.getBoundingClientRect();
      measuredW = Math.round(rect.width || sceneMap.clientWidth || 0);
      measuredH = Math.round(rect.height || sceneMap.clientHeight || 0);
      if (measuredW > 0 && measuredH > 0) controller.setSize(measuredW, measuredH);
    }
    drawCurrentViewport(false);
    return vp;
  };

  const setExpanded = (nextExpanded) => {
    const expanded = Boolean(nextExpanded);
    sceneMap.toggleAttribute('data-expanded', expanded);
    controller.setExpanded(expanded);
    syncModeAttributes();
    drawCurrentViewport(true);
    return controller.viewport;
  };

  syncModeAttributes();
  redraw();

  let observer = null;
  if (typeof ResizeObserver === 'function') {
    observer = new ResizeObserver(redraw);
    observer.observe(sceneMap);
  } else {
    window.addEventListener('resize', redraw);
  }

  return {
    redraw,
    update,
    project: (x, z, marginPct = 0) => controller.project(x, z, marginPct),
    setExpanded,
    get viewport() { return controller.viewport; },
    get expanded() { return controller.expanded; },
    dispose() {
      observer?.disconnect();
      if (!observer) window.removeEventListener('resize', redraw);
    },
  };
}
