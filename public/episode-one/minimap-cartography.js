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
  radioFill: '#92C5EB',
  stallFill: '#30251E',
  stallCollapsed: '#30251E',
  umbrellaFill: '#30251E',
  archPierFill: '#C46243',
  archSpan: '#D97B59',
  archThreshold: 'rgba(217, 123, 89, 0.32)',
  archLabel: '#E08A68',
});

function buildingFillColor(house) {
  if (house.isClinic) return PALETTE.clinicFill;
  if (house.isRestitutionFm) return PALETTE.radioFill;
  return PALETTE.buildingFill;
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

// Compute a clamped edge indicator position and rotation angle (radians, 0 = up/north)
// when a custom waypoint falls outside the visible compact minimap viewport.
export function computeWaypointEdgeIndicator(leftPct, topPct, insetPct = 7) {
  const inBounds = leftPct >= 0 && leftPct <= 100 && topPct >= 0 && topPct <= 100;
  if (inBounds) {
    return {
      offscreen: false,
      left: leftPct,
      top: topPct,
      angleRad: 0,
    };
  }
  const dx = leftPct - 50;
  const dy = topPct - 50;
  const halfLimit = Math.max(1, 50 - insetPct);
  const scale = Math.max(Math.abs(dx) / halfLimit, Math.abs(dy) / halfLimit, 1);
  const clampedLeft = 50 + dx / scale;
  const clampedTop = 50 + dy / scale;
  // Angle in CSS rotate radians where 0rad points straight up (-Y in screen coords).
  const angleRad = Math.atan2(dx, -dy);
  return {
    offscreen: true,
    left: clampedLeft,
    top: clampedTop,
    angleRad,
  };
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

export function drawMinimapCartography(ctx, geometry, width, height, options = {}) {
  if (!ctx || !geometry || width <= 0 || height <= 0) return;
  const detailed = Boolean(options?.detailed);
  const hideArchLabel = Boolean(options?.hideArchLabel);
  const bounds = geometry.bounds || DEFAULT_MAP_BOUNDS;
  const rect = (l, n, r, f) => projectStreetRect(l, n, r, f, bounds, width, height);
  const pt = (x, z) => projectStreetPoint(x, z, bounds, width, height);

  ctx.clearRect(0, 0, width, height);

  // 1. Near-black espresso map background.
  ctx.fillStyle = PALETTE.mapBackground;
  ctx.fillRect(0, 0, width, height);

  // Expanded map: subtle cartographic grid lines spaced every 20 street metres.
  if (detailed) {
    ctx.save();
    ctx.strokeStyle = 'rgba(229, 217, 202, 0.05)';
    ctx.lineWidth = 1;
    const startX = Math.ceil(bounds.west / 10) * 10;
    for (let x = startX; x <= bounds.east; x += 10) {
      const pTop = pt(x, bounds.north);
      const pBot = pt(x, bounds.south);
      ctx.beginPath();
      ctx.moveTo(pTop.x, pTop.y);
      ctx.lineTo(pBot.x, pBot.y);
      ctx.stroke();
    }
    const startZ = Math.ceil(bounds.south / 20) * 20;
    for (let z = startZ; z <= bounds.north; z += 20) {
      const pLeft = pt(bounds.west, z);
      const pRight = pt(bounds.east, z);
      ctx.beginPath();
      ctx.moveTo(pLeft.x, pLeft.y);
      ctx.lineTo(pRight.x, pRight.y);
      ctx.stroke();
    }
    ctx.restore();
  }

  // 2. Sidewalks & pedestrian areas (muted chocolate brown flanking the roadway).
  if (Array.isArray(geometry.sidewalks)) {
    ctx.fillStyle = PALETTE.sidewalkFill;
    for (const sw of geometry.sidewalks) {
      const box = rect(sw.left, sw.near, sw.right, sw.far);
      ctx.fillRect(box.x, box.y, box.w, box.h);
      if (detailed) {
        ctx.save();
        ctx.strokeStyle = 'rgba(229, 217, 202, 0.1)';
        ctx.lineWidth = 1;
        ctx.strokeRect(box.x + 0.5, box.y + 0.5, Math.max(0, box.w - 1), Math.max(0, box.h - 1));
        ctx.restore();
      }
    }
  }

  // Expanded map: rear parking bays alongside service lanes.
  if (detailed && Array.isArray(geometry.parkingBays)) {
    ctx.save();
    ctx.fillStyle = '#362A22';
    ctx.strokeStyle = 'rgba(193, 184, 168, 0.16)';
    ctx.lineWidth = 1;
    for (const bay of geometry.parkingBays) {
      if (!bay || !Number.isFinite(bay.x) || !Number.isFinite(bay.z)) continue;
      const bw = bay.w || 2.8;
      const bd = bay.d || 5.2;
      const box = rect(bay.x - bw / 2, bay.z - bd / 2, bay.x + bw / 2, bay.z + bd / 2);
      ctx.fillRect(box.x, box.y, box.w, box.h);
      ctx.strokeRect(box.x + 0.5, box.y + 0.5, Math.max(0, box.w - 1), Math.max(0, box.h - 1));
    }
    ctx.restore();
  }

  // 3. Navigable roads & intersections (warm mocha so accessible routes read immediately).
  if (Array.isArray(geometry.roads)) {
    ctx.fillStyle = PALETTE.roadFill;
    for (const rd of geometry.roads) {
      const box = rect(rd.left, rd.near, rd.right, rd.far);
      ctx.fillRect(box.x, box.y, box.w, box.h);
      if (detailed && rd.kind === 'main') {
        // Curb edge lines along main Igùn Street roadway.
        ctx.save();
        ctx.strokeStyle = 'rgba(229, 217, 202, 0.2)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(box.x + 0.5, box.y);
        ctx.lineTo(box.x + 0.5, box.y + box.h);
        ctx.moveTo(box.x + box.w - 0.5, box.y);
        ctx.lineTo(box.x + box.w - 0.5, box.y + box.h);
        ctx.stroke();
        ctx.restore();
      }
    }
  }

  // Subtle neutral dashed centerline along Igùn Street.
  const roadTop = pt(0, geometry.mainRoadNorth ?? 138);
  const roadBottom = pt(0, geometry.mainRoadSouth ?? -10);
  ctx.save();
  ctx.strokeStyle = PALETTE.roadCenter;
  ctx.lineWidth = detailed ? 1.4 : 1;
  ctx.setLineDash(detailed ? [6, 5] : [3.5, 3]);
  ctx.beginPath();
  ctx.moveTo(roadTop.x, roadTop.y);
  ctx.lineTo(roadBottom.x, roadBottom.y);
  ctx.stroke();
  ctx.restore();

  // 4. Building footprints (dark espresso brown, with Quadrupedal Clinic in dusty pink and Restitution FM in pastel blue).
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
      if (house.isRestitutionFm && Number.isFinite(house.rotundaX) && Number.isFinite(house.rotundaZ)) {
        const rotCenter = pt(house.rotundaX, house.rotundaZ);
        const rx = (house.rotundaR || 2.74) * (width / (bounds.east - bounds.west));
        const ry = (house.rotundaR || 2.74) * (height / (bounds.north - bounds.south));
        ctx.save();
        ctx.beginPath();
        ctx.ellipse(rotCenter.x, rotCenter.y, Math.max(1.5, rx), Math.max(1.5, ry), 0, Math.PI * 0.5, Math.PI * 1.5);
        ctx.closePath();
        ctx.fillStyle = buildingFillColor(house);
        ctx.fill();
        if (detailed) {
          ctx.strokeStyle = 'rgba(196, 228, 250, 0.62)';
          ctx.lineWidth = 1.1;
          ctx.stroke();
        }
        ctx.restore();
      }
      if (detailed) {
        ctx.save();
        // Subtle roof ridge / veranda strip facing the street for architectural legibility.
        const verandaW = Math.min(box.w * 0.52, Math.max(2, (house.verandaDepth || 1.2) * (width / (bounds.east - bounds.west))));
        const streetEdgeX = house.side < 0 ? box.x + box.w - verandaW : box.x;
        ctx.fillStyle = house.isClinic ? 'rgba(255, 224, 238, 0.22)' : 'rgba(229, 217, 202, 0.06)';
        if (!house.isRestitutionFm) ctx.fillRect(streetEdgeX, box.y, verandaW, box.h);
        ctx.strokeStyle = house.isClinic
          ? 'rgba(255, 220, 236, 0.55)'
          : house.isRestitutionFm
            ? 'rgba(196, 228, 250, 0.58)'
            : 'rgba(229, 217, 202, 0.14)';
        ctx.lineWidth = 1;
        ctx.strokeRect(box.x + 0.5, box.y + 0.5, Math.max(0, box.w - 1), Math.max(0, box.h - 1));
        ctx.restore();
      }
    }
  }

  // 5. Market stalls & canopies (dark espresso brown; crisp awning outline in detailed mode).
  if (Array.isArray(geometry.stalls)) {
    for (const stall of geometry.stalls) {
      const box = rect(stall.left, stall.near, stall.right, stall.far);
      ctx.fillStyle = stall.kind === 'collapsed' ? PALETTE.stallCollapsed : PALETTE.stallFill;
      ctx.fillRect(box.x, box.y, box.w, box.h);
      if (detailed) {
        ctx.save();
        ctx.strokeStyle = stall.name ? 'rgba(244, 230, 208, 0.42)' : 'rgba(229, 217, 202, 0.18)';
        ctx.lineWidth = stall.name ? 1.25 : 0.85;
        ctx.strokeRect(box.x + 0.5, box.y + 0.5, Math.max(0, box.w - 1), Math.max(0, box.h - 1));
        ctx.restore();
      }
    }
  }

  // Expanded map: neighborhood trees rendered subtly in warm espresso tones.
  if (detailed && Array.isArray(geometry.trees)) {
    const pxPerMeterX = width / (bounds.east - bounds.west);
    ctx.save();
    for (const tree of geometry.trees) {
      const tx = Array.isArray(tree) ? tree[0] : tree?.x;
      const tz = Array.isArray(tree) ? tree[1] : tree?.z;
      const tr = (Array.isArray(tree) ? tree[2] : tree?.r) || 1.6;
      if (!Number.isFinite(tx) || !Number.isFinite(tz)) continue;
      const p = pt(tx, tz);
      const r = Math.max(2.5, Math.min(10, tr * pxPerMeterX * 0.55));
      ctx.fillStyle = '#25211A';
      ctx.strokeStyle = 'rgba(193, 184, 168, 0.14)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
  }

  // 6. Entrance roadside parasols (dark espresso brown canopies).
  if (Array.isArray(geometry.umbrellas)) {
    const pxPerMeterX = width / (bounds.east - bounds.west);
    ctx.fillStyle = PALETTE.umbrellaFill;
    for (const u of geometry.umbrellas) {
      const p = pt(u.x, u.z);
      const r = Math.max(2.4, Math.min(detailed ? 8.5 : 5.2, u.r * pxPerMeterX * 0.4));
      ctx.beginPath();
      ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
      ctx.fill();
      if (detailed) {
        ctx.save();
        ctx.strokeStyle = 'rgba(229, 217, 202, 0.24)';
        ctx.lineWidth = 1;
        ctx.stroke();
        ctx.restore();
      }
    }
  }

  // 7. Igùn Street Entrance Arch (terracotta threshold, piers, spanning arch, and label).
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

    const archLift = Math.max(5.5, Math.min(detailed ? 14 : 8.5, height * 0.032));
    ctx.save();
    ctx.strokeStyle = PALETTE.archSpan;
    ctx.lineWidth = detailed ? 2.4 : 1.9;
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

    if (!hideArchLabel && width >= 105) {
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
export function createMinimapCartographyCache(geometry, drawOptions = {}) {
  let cachedCanvas = null;
  let cachedKey = '';
  const bounds = geometry?.bounds || DEFAULT_MAP_BOUNDS;
  const fullSpanX = Math.max(1e-6, bounds.east - bounds.west);
  const fullSpanZ = Math.max(1e-6, bounds.north - bounds.south);
  const optionsTag = `${drawOptions?.detailed ? 'D1' : 'D0'}-${drawOptions?.hideArchLabel ? 'H1' : 'H0'}`;

  function ensureBitmap(width, height, dpr) {
    const pixelW = Math.max(1, Math.round(width * dpr));
    const pixelH = Math.max(1, Math.round(height * dpr));
    const key = `${pixelW}x${pixelH}x${dpr}x${optionsTag}`;
    if (cachedCanvas && cachedKey === key) return cachedCanvas;

    if (!cachedCanvas) {
      cachedCanvas = document.createElement('canvas');
    }
    cachedCanvas.width = pixelW;
    cachedCanvas.height = pixelH;
    const ctx = cachedCanvas.getContext('2d');
    if (ctx) {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      drawMinimapCartography(ctx, geometry, width, height, drawOptions);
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
