// Stylized 2D top-down cartography renderer for the Igùn Street minimap.
// Uses the exact street-navigation coordinate projection so moving entity markers
// (Venus, CUPIDs, vehicles, clinic pin) align 1:1 with the static 3D world geometry.

export const DEFAULT_MAP_BOUNDS = Object.freeze({
  west: -26,
  east: 26,
  south: -30,
  north: 151,
});

const PALETTE = Object.freeze({
  compoundGround: 'rgba(14, 16, 20, 0.72)',
  roadFill: '#242931',
  roadCenter: 'rgba(22, 183, 131, 0.45)',
  sidewalkFill: '#524b42',
  buildingFill: '#6d645b',
  clinicFill: '#b0507c',
  heritageFill: '#4e6c5b',
  stallFill: '#1f8a66',
  stallCollapsed: 'rgba(31, 138, 102, 0.4)',
  archPierFill: '#dfd0b4',
  archSpan: '#16b783',
  archThreshold: 'rgba(197, 142, 136, 0.55)',
  archLabel: '#f4e6d0',
  labelFill: 'rgba(244, 230, 208, 0.72)',
  labelHalo: 'rgba(12, 14, 18, 0.85)',
});

function buildingFillColor(house) {
  if (house.isClinic) return PALETTE.clinicFill;
  if (house.isHeritageCorner) return PALETTE.heritageFill;
  return PALETTE.buildingFill;
}

export function projectStreetPoint(x, z, bounds = DEFAULT_MAP_BOUNDS, width = 100, height = 100) {
  const spanX = bounds.east - bounds.west;
  const spanZ = bounds.north - bounds.south;
  const leftPct = 5 + (90 * (x - bounds.west)) / spanX;
  const topPct = 5 + (90 * (bounds.north - z)) / spanZ;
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

export function drawMinimapCartography(ctx, geometry, width, height) {
  if (!ctx || !geometry || width <= 0 || height <= 0) return;
  const bounds = geometry.bounds || DEFAULT_MAP_BOUNDS;
  const rect = (l, n, r, f) => projectStreetRect(l, n, r, f, bounds, width, height);
  const pt = (x, z) => projectStreetPoint(x, z, bounds, width, height);

  ctx.clearRect(0, 0, width, height);

  // 1. Clean ground silhouette for the playable street footprint (no outer border).
  const compound = rect(bounds.west, bounds.south, bounds.east, bounds.north);
  ctx.save();
  ctx.fillStyle = PALETTE.compoundGround;
  ctx.beginPath();
  if (typeof ctx.roundRect === 'function') {
    ctx.roundRect(compound.x, compound.y, compound.w, compound.h, 3);
  } else {
    ctx.rect(compound.x, compound.y, compound.w, compound.h);
  }
  ctx.fill();
  ctx.restore();

  // 2. Sidewalks & pedestrian areas (flat warm sandstone polygons, no outlines).
  if (Array.isArray(geometry.sidewalks)) {
    ctx.fillStyle = PALETTE.sidewalkFill;
    for (const sw of geometry.sidewalks) {
      const box = rect(sw.left, sw.near, sw.right, sw.far);
      ctx.fillRect(box.x, box.y, box.w, box.h);
    }
  }

  // 3. Roads & intersections (seamless filled asphalt network, no curb outlines).
  if (Array.isArray(geometry.roads)) {
    ctx.fillStyle = PALETTE.roadFill;
    for (const rd of geometry.roads) {
      const box = rect(rd.left, rd.near, rd.right, rd.far);
      ctx.fillRect(box.x, box.y, box.w, box.h);
    }
  }

  // Subtle dashed centerline along Igùn Street for quick orientation.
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

  // 4. Building footprints (clean flat roof polygons, clinic & heritage corner highlighted).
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

  // 5. Market stalls & canopies (flat emerald-teal shapes contrasting with sidewalks & buildings).
  if (Array.isArray(geometry.stalls)) {
    for (const stall of geometry.stalls) {
      const box = rect(stall.left, stall.near, stall.right, stall.far);
      ctx.fillStyle = stall.kind === 'collapsed' ? PALETTE.stallCollapsed : PALETTE.stallFill;
      ctx.fillRect(box.x, box.y, box.w, box.h);
    }
  }

  // 6. Entrance roadside parasols (clean flat circular canopies, no outlines or hub dots).
  if (Array.isArray(geometry.umbrellas)) {
    const pxPerMeterX = (width * 0.9) / (bounds.east - bounds.west);
    for (const u of geometry.umbrellas) {
      const p = pt(u.x, u.z);
      const r = Math.max(2.4, Math.min(5.2, u.r * pxPerMeterX * 0.4));
      ctx.beginPath();
      ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
      ctx.fillStyle = u.colors?.[0] || PALETTE.stallFill;
      ctx.fill();
    }
  }

  // 7. Igùn Street Entrance Arch (clean threshold band, flat piers, and single emerald arch symbol).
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
    ctx.lineWidth = 2;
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
      ctx.lineWidth = 2.4;
      ctx.strokeStyle = PALETTE.labelHalo;
      ctx.strokeText('GATE', eastPierRight, archCenter.y);
      ctx.fillStyle = PALETTE.archLabel;
      ctx.fillText('GATE', eastPierRight, archCenter.y);
      ctx.restore();
    }
  }

  // Subtle street name label on the upper left shoulder, clear of traffic.
  if (width >= 105) {
    const labelPos = pt(-24.4, 146.5);
    ctx.save();
    ctx.font = `700 ${width < 150 ? 7 : 8}px "bc-alphapipe", sans-serif`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.lineWidth = 2.4;
    ctx.strokeStyle = PALETTE.labelHalo;
    ctx.strokeText('IGÙN ST', labelPos.x, labelPos.y);
    ctx.fillStyle = PALETTE.labelFill;
    ctx.fillText('IGÙN ST', labelPos.x, labelPos.y);
    ctx.restore();
  }
}

// Cache the rendered static cartography per (width, height, dpr) so zero per-frame work happens.
export function createMinimapCartographyCache(geometry) {
  let cachedCanvas = null;
  let cachedKey = '';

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

  return {
    renderTo(targetCanvas, width, height, dpr = Math.min(window.devicePixelRatio || 1, 2)) {
      if (!targetCanvas || width <= 0 || height <= 0) return false;
      const bitmap = ensureBitmap(width, height, dpr);
      if (targetCanvas.width !== bitmap.width || targetCanvas.height !== bitmap.height) {
        targetCanvas.width = bitmap.width;
        targetCanvas.height = bitmap.height;
      }
      const ctx = targetCanvas.getContext('2d');
      if (!ctx) return false;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, targetCanvas.width, targetCanvas.height);
      ctx.drawImage(bitmap, 0, 0);
      return true;
    },
    get key() {
      return cachedKey;
    },
  };
}

export function attachMinimapCartography(sceneMap, geometry) {
  if (!sceneMap || !geometry) return { redraw() {}, dispose() {} };
  let canvas = sceneMap.querySelector('#episode-map-canvas');
  if (!canvas) {
    canvas = document.createElement('canvas');
    canvas.id = 'episode-map-canvas';
    canvas.className = 'episode-map-canvas';
    canvas.setAttribute('aria-hidden', 'true');
    sceneMap.prepend(canvas);
  }
  const cache = createMinimapCartographyCache(geometry);

  const redraw = () => {
    const rect = sceneMap.getBoundingClientRect();
    const width = Math.round(rect.width || sceneMap.clientWidth || 0);
    const height = Math.round(rect.height || sceneMap.clientHeight || 0);
    if (width <= 0 || height <= 0) return;
    cache.renderTo(canvas, width, height, Math.min(window.devicePixelRatio || 1, 2));
  };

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
    dispose() {
      observer?.disconnect();
      if (!observer) window.removeEventListener('resize', redraw);
    },
  };
}
