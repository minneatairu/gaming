// Session-randomized environmental display selector for Benin Bronzes along Igùn Street.
// Distributes Bronzes naturally across stoops, veranda ledges, cheek walls, plastic chairs,
// benches, Restitution FM's curved staircase/portico, and visible front edges of intact stall
// roofs while occasionally arranging 2–4 Bronzes together (as tight clusters or open spreads)
// on spacious surfaces with strict non-overlap guarantees and multi-directional upright/side poses.

export const DISPLAY_SURFACES = Object.freeze([
  'stoop',
  'ledge',
  'chair',
  'radio_stair',
  'stall_roof',
]);

// Target proportions for each environmental surface category.
// Slight per-session jitter is applied during selection so layouts feel genuinely organic.
const SURFACE_WEIGHTS = Object.freeze({
  stoop: { minRatio: 0.18, maxRatio: 0.30, minCount: 2 },
  ledge: { minRatio: 0.18, maxRatio: 0.28, minCount: 2 },
  chair: { minRatio: 0.16, maxRatio: 0.26, minCount: 2 },
  radio_stair: { minRatio: 0.04, maxRatio: 0.12, minCount: 1, maxAbsolute: 3, maxGroupedAbsolute: 4 },
  stall_roof: { minRatio: 0.12, maxRatio: 0.22, minCount: 2, maxAbsolute: 6 },
});

// Maximum tilt from upright vertical (86°): allows upright, angled, and side/back/profile
// resting poses in every compass direction while strictly preventing upside-down (top-down) poses.
export const MAX_BRONZE_TILT = 1.50;

// Maximum Bronzes allowed to share a single spacious display surface (cluster or spread).
export const MAX_GROUP_SIZE = 4;

// Minimum center-to-center horizontal clearance (in street local metres) between any two Bronzes
// on the same elevation tier. Even two side-lying Bronzes (max diameter ~0.57m) pointing directly
// toward each other retain >0.11m of clean breathing space and never sink into one another.
export const MIN_BRONZE_CLEARANCE = 0.68;

/**
 * Generates a randomized 3D Bronze orientation in Euler 'YXZ' order.
 * Supports full 360° compass facing and multi-directional tilting/lying poses (left, right,
 * forward, back, diagonal), while strictly guaranteeing local +Y never points downward
 * (worldUp.y = cos(pitch) * cos(roll) === cos(tilt) > 0 — never top-down).
 */
export function randomizeBronzeOrientation(rng = Math.random) {
  const yaw = rng() * Math.PI * 2;
  const rollMode = rng();
  let tilt;
  if (rollMode < 0.42) {
    // Upright with subtle organic lean (0° - 12°)
    tilt = rng() * 0.21;
  } else if (rollMode < 0.68) {
    // Angled / tilted against surface (16° - 50°)
    tilt = 0.28 + rng() * 0.58;
  } else {
    // Flipped onto side, cheek, back, or profile (70° - 86°; never inverted/top-down)
    tilt = 1.22 + rng() * (MAX_BRONZE_TILT - 1.22);
  }
  const spin = rng() * Math.PI * 2;
  const sinTilt = Math.sin(tilt);
  const cosTilt = Math.cos(tilt);
  // Closed-form 'YXZ' Euler decomposition for tilting local +Y toward (sinT*cosS, cosT, sinT*sinS):
  // cos(roll) * cos(pitch) === cos(tilt) >= cos(MAX_BRONZE_TILT) > 0.
  const roll = -Math.asin(Math.max(-0.998, Math.min(0.998, sinTilt * Math.cos(spin))));
  const pitch = Math.atan2(sinTilt * Math.sin(spin), cosTilt);
  return { yaw, pitch, roll };
}

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

function shuffleInPlace(list, rng) {
  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [list[i], list[j]] = [list[j], list[i]];
  }
  return list;
}

function horizontalDistance(a, b) {
  return Math.hypot(a.lx - b.lx, a.lz - b.lz);
}

function hasBronzeClearance(lx, ly, lz, placedList, minClearance = MIN_BRONZE_CLEARANCE) {
  for (const existing of placedList) {
    const dy = Math.abs(ly - existing.ly);
    // Bronzes stacked on completely different architectural heights (e.g., stall roof vs ground)
    // cannot intersect; anything within 0.62m vertically (including adjacent stair treads) must
    // preserve full horizontal clearance.
    if (dy >= 0.62) continue;
    if (Math.hypot(lx - existing.lx, lz - existing.lz) < minClearance) return false;
  }
  return true;
}

function resolveWorldCoords(anchor, lx, ly, lz, options = {}) {
  if (Math.abs(lx - anchor.lx) < 1e-6 && Math.abs(ly - anchor.ly) < 1e-6 && Math.abs(lz - anchor.lz) < 1e-6) {
    return { x: anchor.x, y: anchor.y, z: anchor.z };
  }
  if (typeof options.toWorld === 'function') {
    return options.toWorld(lx, ly, lz);
  }
  const scale = Number.isFinite(options.scale)
    ? options.scale
    : (Math.abs(anchor.lx) > 1e-4 ? anchor.x / anchor.lx : 16);
  const entranceZ = Number.isFinite(options.entranceZ)
    ? options.entranceZ
    : (anchor.z / scale + anchor.lz);
  return {
    x: lx * scale,
    y: ly * scale,
    z: (entranceZ - lz) * scale,
  };
}

/**
 * Expands a single spacious display candidate into 1..desiredCount non-overlapping Bronze spots
 * strictly within `anchor.span`, arranged either as a tight organic `'cluster'` or an open
 * `'spread'` across the available surface.
 */
export function arrangeDisplayGroup(anchor, desiredCount, arrangement = 'cluster', existingSelected = [], options = {}) {
  const rng = typeof options.rng === 'function' ? options.rng : Math.random;
  const minClearance = Number.isFinite(options.minClearance)
    ? Math.max(MIN_BRONZE_CLEARANCE, options.minClearance)
    : MIN_BRONZE_CLEARANCE;
  const span = anchor?.span;
  const maxGroup = Math.min(MAX_GROUP_SIZE, Math.max(1, span?.maxGroup ?? 1));
  const target = Math.min(maxGroup, Math.max(1, Math.floor(desiredCount || 1)));

  if (!span || target <= 1) {
    return [{
      ...anchor,
      groupId: anchor.id,
      groupSize: 1,
      groupArrangement: 'single',
    }];
  }

  const minX = Math.min(span.minX, span.maxX);
  const maxX = Math.max(span.minX, span.maxX);
  const minZ = Math.min(span.minZ, span.maxZ);
  const maxZ = Math.max(span.minZ, span.maxZ);
  const spanX = maxX - minX;
  const spanZ = maxZ - minZ;
  const is2D = spanX >= 0.45 && spanZ >= 0.45;
  const longAlongZ = spanZ >= spanX;

  const evalHeight = (lx, lz) => {
    if (typeof span.heightAt === 'function') {
      const h = span.heightAt(lx, lz);
      if (Number.isFinite(h)) return h;
    }
    return anchor.ly;
  };

  const isInside = (lx, lz) => {
    if (lx < minX - 1e-6 || lx > maxX + 1e-6 || lz < minZ - 1e-6 || lz > maxZ + 1e-6) return false;
    if (typeof span.contains === 'function' && !span.contains(lx, lz)) return false;
    return true;
  };

  const combined = [...existingSelected];
  const points = [];

  const tryAccept = (lx, lz) => {
    const cx = clamp(lx, minX, maxX);
    const cz = clamp(lz, minZ, maxZ);
    if (!isInside(cx, cz)) return false;
    const cy = evalHeight(cx, cz);
    if (!hasBronzeClearance(cx, cy, cz, combined, minClearance)) return false;
    const pt = { lx: cx, ly: cy, lz: cz };
    points.push(pt);
    combined.push(pt);
    return true;
  };

  if (arrangement === 'spread') {
    // Open showcase spread across the full usable length/area of the surface.
    const primaryLo = longAlongZ ? minZ : minX;
    const primaryHi = longAlongZ ? maxZ : maxX;
    const crossLo = longAlongZ ? minX : minZ;
    const crossHi = longAlongZ ? maxX : maxZ;
    const primaryLen = primaryHi - primaryLo;
    const crossLen = crossHi - crossLo;
    const slotSize = target > 1 ? primaryLen / (target - 1) : 0;

    // Shuffle slot order slightly on 2D surfaces while keeping balanced coverage across the span.
    const slotIndices = Array.from({ length: target }, (_, i) => i);
    for (const idx of slotIndices) {
      let accepted = false;
      const basePrimary = target > 1 ? primaryLo + idx * slotSize : (primaryLo + primaryHi) * 0.5;
      for (let attempt = 0; attempt < 28 && !accepted; attempt++) {
        const jitterScale = attempt === 0 ? 0.16 : 0.34;
        const pJitter = target > 1 ? (rng() - 0.5) * Math.min(0.45, slotSize * jitterScale) : 0;
        const pCoord = clamp(basePrimary + pJitter, primaryLo, primaryHi);
        let cCoord;
        if (is2D) {
          // Stagger depth across 2D surfaces (stoops, stall roofs, portico bays) for a natural scatter.
          const band = (idx % 2 === 0 ? 0.32 : 0.68) + (rng() - 0.5) * 0.52;
          cCoord = crossLo + clamp(band, 0.05, 0.95) * crossLen;
        } else {
          cCoord = (crossLo + crossHi) * 0.5 + (rng() - 0.5) * Math.min(0.06, crossLen * 0.7);
        }
        const lx = longAlongZ ? cCoord : pCoord;
        const lz = longAlongZ ? pCoord : cCoord;
        accepted = tryAccept(lx, lz);
      }
    }
  } else {
    // Tight organic cluster: pick a hub inside the surface, then pack neighbors closely around it
    // while strictly honoring minClearance so Bronzes huddle naturally without ever clipping.
    const hubMarginX = Math.min(spanX * 0.25, minClearance * 0.45);
    const hubMarginZ = Math.min(spanZ * 0.25, minClearance * 0.45);
    let seeded = false;
    for (let attempt = 0; attempt < 18 && !seeded; attempt++) {
      const hx = attempt === 0
        ? clamp(anchor.lx, minX + hubMarginX, maxX - hubMarginX)
        : minX + hubMarginX + rng() * Math.max(0, spanX - 2 * hubMarginX);
      const hz = attempt === 0
        ? clamp(anchor.lz, minZ + hubMarginZ, maxZ - hubMarginZ)
        : minZ + hubMarginZ + rng() * Math.max(0, spanZ - 2 * hubMarginZ);
      seeded = tryAccept(hx, hz);
    }
    if (!seeded) tryAccept(anchor.lx, anchor.lz);

    while (points.length < target && points.length > 0) {
      let bestCandidate = null;
      let bestDistToCentroid = Infinity;
      const centX = points.reduce((s, p) => s + p.lx, 0) / points.length;
      const centZ = points.reduce((s, p) => s + p.lz, 0) / points.length;

      for (let attempt = 0; attempt < 56; attempt++) {
        const ref = points[Math.floor(rng() * points.length)];
        let candX, candZ;
        if (is2D) {
          const theta = rng() * Math.PI * 2;
          const dist = minClearance * (1.03 + rng() * 0.36);
          candX = ref.lx + Math.cos(theta) * dist;
          candZ = ref.lz + Math.sin(theta) * dist;
        } else {
          // On narrow 1D ledges, cluster tightly side-by-side along the long axis.
          const dir = rng() < 0.5 ? -1 : 1;
          const step = minClearance * (1.03 + rng() * 0.22);
          const crossJitter = (rng() - 0.5) * Math.min(0.06, (longAlongZ ? spanX : spanZ) * 0.7);
          if (longAlongZ) {
            candX = (minX + maxX) * 0.5 + crossJitter;
            candZ = ref.lz + dir * step;
          } else {
            candX = ref.lx + dir * step;
            candZ = (minZ + maxZ) * 0.5 + crossJitter;
          }
        }
        if (!isInside(candX, candZ)) continue;
        const candY = evalHeight(candX, candZ);
        if (!hasBronzeClearance(candX, candY, candZ, combined, minClearance)) continue;
        const dCent = Math.hypot(candX - centX, candZ - centZ);
        if (dCent < bestDistToCentroid) {
          bestDistToCentroid = dCent;
          bestCandidate = { lx: candX, ly: candY, lz: candZ };
        }
      }

      if (!bestCandidate) break;
      points.push(bestCandidate);
      combined.push(bestCandidate);
    }
  }

  if (!points.length) {
    return [{
      ...anchor,
      groupId: anchor.id,
      groupSize: 1,
      groupArrangement: 'single',
    }];
  }

  const finalArrangement = points.length > 1 ? arrangement : 'single';
  return points.map((pt, idx) => {
    const world = resolveWorldCoords(anchor, pt.lx, pt.ly, pt.lz, options);
    return {
      ...anchor,
      id: idx === 0 ? anchor.id : `${anchor.id}__g${idx}`,
      lx: pt.lx,
      ly: pt.ly,
      lz: pt.lz,
      x: world.x,
      y: world.y,
      z: world.z,
      groupId: anchor.id,
      groupSize: points.length,
      groupArrangement: finalArrangement,
    };
  });
}

function computeZoneIndex(lz, minZ, maxZ, zoneCount) {
  if (maxZ <= minZ) return 0;
  const t = Math.max(0, Math.min(0.9999, (lz - minZ) / (maxZ - minZ)));
  return Math.floor(t * zoneCount);
}

function isTooClose(candidate, selected, minSpacing) {
  for (const existing of selected) {
    // Allow slightly tighter vertical-offset separation on Restitution FM landmark (e.g. step vs cheek wall)
    // while still keeping every Bronze clearly separated in 3D space.
    const sameLandmark = candidate.landmark && existing.landmark && candidate.landmark === existing.landmark;
    const limit = sameLandmark ? Math.min(minSpacing, 2.35) : minSpacing;
    if (horizontalDistance(candidate, existing) < limit) return true;
  }
  return false;
}

function pickBestCandidate(pool, selected, state, minSpacing, rng) {
  const viable = pool.filter(c => !state.usedIds.has(c.id) && !isTooClose(c, selected, minSpacing));
  if (!viable.length) return null;

  // Score each viable candidate for spatial spread, left/right balance, and natural randomness.
  const scored = viable.map(candidate => {
    const zone = computeZoneIndex(candidate.lz, state.minZ, state.maxZ, state.zoneCount);
    const zoneLoad = state.zoneCounts[zone] || 0;
    const sideLoad = candidate.side < 0 ? state.leftCount : candidate.side > 0 ? state.rightCount : 0;
    const oppSideLoad = candidate.side < 0 ? state.rightCount : candidate.side > 0 ? state.leftCount : 0;
    const sideImbalance = Math.max(0, sideLoad - oppSideLoad);
    // Prefer spots that maximize clearance from already-selected Bronzes, while staying random.
    let nearest = Infinity;
    for (const existing of selected) {
      const d = horizontalDistance(candidate, existing);
      if (d < nearest) nearest = d;
    }
    const crowdingPenalty = Number.isFinite(nearest) && nearest < minSpacing * 1.65
      ? (minSpacing * 1.65 - nearest) * 0.45
      : 0;
    const score =
      zoneLoad * 1.45 +
      sideImbalance * 0.65 +
      crowdingPenalty +
      rng() * 2.1;
    return { candidate, zone, score };
  });

  scored.sort((a, b) => a.score - b.score);
  // Choose randomly among the top well-distributed candidates so sessions vary richly.
  const topK = Math.min(scored.length, Math.max(2, Math.ceil(scored.length * 0.35)));
  const pick = scored[Math.floor(rng() * topK)];
  return pick;
}

function chooseGroupSize(possibleMax, rng) {
  if (possibleMax <= 2) return 2;
  const r = rng();
  if (possibleMax === 3) return r < 0.52 ? 2 : 3;
  // possibleMax >= 4: balanced mix of pairs, trios, and occasional quartets (up to 4)
  if (r < 0.34) return 2;
  if (r < 0.68) return 3;
  return 4;
}

function recordSpot(spot, zone, selected, state) {
  selected.push(spot);
  state.usedIds.add(spot.id);
  state.zoneCounts[zone] = (state.zoneCounts[zone] || 0) + 1;
  if (spot.side < 0) state.leftCount++;
  else if (spot.side > 0) state.rightCount++;
  state.surfaceCounts[spot.surface] = (state.surfaceCounts[spot.surface] || 0) + 1;
}

/**
 * Selects a natural, session-randomized set of environmental display locations for Benin Bronzes.
 * Occasionally places 2–4 Bronzes together (as tight clusters or open spreads) on spacious
 * environmental surfaces while guaranteeing zero overlap/clipping and never top-down orientation.
 *
 * @param {Array<{
 *   id: string,
 *   lx: number, ly: number, lz: number,
 *   x: number, y: number, z: number,
 *   yaw: number,
 *   surface: string,
 *   side: number,
 *   reach?: number,
 *   landmark?: string,
 *   tutorialSafe?: boolean,
 *   span?: { minX: number, maxX: number, minZ: number, maxZ: number, maxGroup: number, contains?: Function, heightAt?: Function },
 * }>} candidates
 * @param {number} count Desired number of Bronze display positions.
 * @param {{
 *   rng?: () => number,
 *   minSpacing?: number,
 *   relaxedSpacing?: number,
 *   minClearance?: number,
 *   zoneCount?: number,
 *   earlyZoneMaxZ?: number,
 *   scale?: number,
 *   entranceZ?: number,
 *   toWorld?: (lx: number, ly: number, lz: number) => { x: number, y: number, z: number },
 *   groupChance?: number,
 * }} [options]
 */
export function selectRandomizedBronzeDisplays(candidates, count, options = {}) {
  const rng = typeof options.rng === 'function' ? options.rng : Math.random;
  const minSpacing = Number.isFinite(options.minSpacing) ? options.minSpacing : 4.2;
  const relaxedSpacing = Number.isFinite(options.relaxedSpacing) ? options.relaxedSpacing : 2.6;
  const minClearance = Number.isFinite(options.minClearance)
    ? Math.max(MIN_BRONZE_CLEARANCE, options.minClearance)
    : MIN_BRONZE_CLEARANCE;
  const zoneCount = Math.max(3, options.zoneCount || 6);
  const earlyZoneMaxZ = Number.isFinite(options.earlyZoneMaxZ) ? options.earlyZoneMaxZ : 28;
  const groupChance = Number.isFinite(options.groupChance) ? options.groupChance : 0.36;

  if (!Array.isArray(candidates) || !candidates.length || count <= 0) return [];

  const hasSpaciousCandidates = groupChance > 0 && candidates.some(c => (c.span?.maxGroup ?? 1) >= 2);
  // Total capacity can exceed candidates.length when spacious spots host 2–4 Bronzes.
  const totalCapacity = hasSpaciousCandidates
    ? candidates.reduce((sum, c) => sum + Math.min(MAX_GROUP_SIZE, Math.max(1, c.span?.maxGroup ?? 1)), 0)
    : candidates.length;
  const targetCount = Math.min(count, totalCapacity);

  const zs = candidates.map(c => c.lz).filter(Number.isFinite);
  const minZ = zs.length ? Math.min(...zs) : 0;
  const maxZ = zs.length ? Math.max(...zs) : 120;

  const bySurface = new Map();
  for (const candidate of candidates) {
    const key = candidate.surface || 'stoop';
    if (!bySurface.has(key)) bySurface.set(key, []);
    bySurface.get(key).push(candidate);
  }
  for (const list of bySurface.values()) shuffleInPlace(list, rng);

  // Occasional multi-Bronze group budget: 2–4 grouped places per normal 26-Bronze session,
  // keeping most locations as solo displays while giving spacious stoops, ledges, stairs, and
  // stall roofs occasional curated clusters or spreads of 2–4 Bronzes.
  const targetGroupSpots = !hasSpaciousCandidates || targetCount < 6
    ? 0
    : targetCount >= 18
      ? 2 + Math.floor(rng() * 3) // 2, 3, or 4 grouped places per session
      : 1 + Math.floor(rng() * 2);
  const maxGroupedBronzes = hasSpaciousCandidates
    ? Math.max(0, Math.min(targetCount - Math.min(5, DISPLAY_SURFACES.length), Math.floor(targetCount * 0.46)))
    : 0;

  const selected = [];
  const state = {
    usedIds: new Set(),
    zoneCounts: new Array(zoneCount).fill(0),
    leftCount: 0,
    rightCount: 0,
    surfaceCounts: {},
    groupSpotsUsed: 0,
    groupedBronzesUsed: 0,
    clustersUsed: 0,
    spreadsUsed: 0,
    minZ,
    maxZ,
    zoneCount,
  };

  const surfaceCaps = {
    radio_stair: hasSpaciousCandidates
      ? SURFACE_WEIGHTS.radio_stair.maxGroupedAbsolute
      : SURFACE_WEIGHTS.radio_stair.maxAbsolute,
    stall_roof: Math.max(SURFACE_WEIGHTS.stall_roof.maxAbsolute, Math.ceil(targetCount * 0.24)),
  };

  function recordPickWithOptionalGroup(pick, allowGrouping = true) {
    const { candidate, zone } = pick;
    const spanMax = Math.min(MAX_GROUP_SIZE, Math.max(1, candidate.span?.maxGroup ?? 1));
    const remainingSlots = targetCount - selected.length;
    const groupBudgetLeft = maxGroupedBronzes - state.groupedBronzesUsed;
    const surfaceCap = surfaceCaps[candidate.surface];
    const surfaceLeft = Number.isFinite(surfaceCap)
      ? Math.max(1, surfaceCap - (state.surfaceCounts[candidate.surface] || 0))
      : remainingSlots;
    // Reserve slots so every unrepresented surface category still gets at least 1 display.
    const missingCategories = DISPLAY_SURFACES.filter(
      s => (bySurface.get(s)?.length || 0) > 0 && (state.surfaceCounts[s] || 0) === 0 && s !== candidate.surface,
    ).length;
    const safeRemaining = Math.max(1, remainingSlots - missingCategories);
    const possibleMax = Math.min(spanMax, safeRemaining, groupBudgetLeft, surfaceLeft);

    const shouldGroup =
      allowGrouping &&
      hasSpaciousCandidates &&
      state.groupSpotsUsed < targetGroupSpots &&
      possibleMax >= 2 &&
      rng() < (state.groupSpotsUsed === 0 && selected.length >= Math.floor(targetCount * 0.35) ? 0.72 : groupChance);

    if (shouldGroup) {
      const desiredSize = chooseGroupSize(possibleMax, rng);
      // Naturally balance clusters and spreads across sessions.
      let arrangement;
      if (state.clustersUsed === 0 && state.spreadsUsed > 0) arrangement = rng() < 0.72 ? 'cluster' : 'spread';
      else if (state.spreadsUsed === 0 && state.clustersUsed > 0) arrangement = rng() < 0.72 ? 'spread' : 'cluster';
      else arrangement = rng() < 0.5 ? 'cluster' : 'spread';

      const group = arrangeDisplayGroup(candidate, desiredSize, arrangement, selected, {
        rng,
        minClearance,
        scale: options.scale,
        entranceZ: options.entranceZ,
        toWorld: options.toWorld,
      });
      state.usedIds.add(candidate.id);
      for (const member of group) {
        const memberZone = computeZoneIndex(member.lz, state.minZ, state.maxZ, state.zoneCount);
        recordSpot(member, memberZone, selected, state);
      }
      if (group.length >= 2) {
        state.groupSpotsUsed++;
        state.groupedBronzesUsed += group.length;
        if (arrangement === 'cluster') state.clustersUsed++;
        else state.spreadsUsed++;
      }
      return;
    }

    recordSpot(
      {
        ...candidate,
        groupId: candidate.id,
        groupSize: 1,
        groupArrangement: 'single',
      },
      zone,
      selected,
      state,
    );
  }

  // 1. Guarantee an immediately approachable, easily visible solo non-roof Bronze near the entrance
  //    for clean onboarding, tutorial targeting, and intro cinematic framing.
  const earlyPool = candidates.filter(
    c => c.tutorialSafe !== false && c.surface !== 'stall_roof' && c.lz >= 4 && c.lz <= earlyZoneMaxZ,
  );
  if (earlyPool.length && selected.length < targetCount) {
    const earlyPick = pickBestCandidate(earlyPool, selected, state, minSpacing, rng);
    if (earlyPick) recordPickWithOptionalGroup(earlyPick, false);
  }

  // 2. Compute randomized per-session quotas for each requested environmental surface category.
  const quotas = {};
  for (const surface of DISPLAY_SURFACES) {
    const pool = bySurface.get(surface) || [];
    if (!pool.length) {
      quotas[surface] = 0;
      continue;
    }
    const spec = SURFACE_WEIGHTS[surface] || { minRatio: 0.15, maxRatio: 0.25, minCount: 1 };
    const ratio = spec.minRatio + (spec.maxRatio - spec.minRatio) * rng();
    let desired = Math.max(spec.minCount || 0, Math.round(targetCount * ratio));
    if (Number.isFinite(spec.maxAbsolute)) desired = Math.min(desired, spec.maxAbsolute);
    desired = Math.min(pool.length, Math.max(targetCount >= DISPLAY_SURFACES.length ? 1 : 0, desired));
    quotas[surface] = desired;
  }

  // 3. Fill each category quota in randomized category order (radio_stair first so the landmark
  //    staircase always gets a prime unobstructed spot before nearby houses crowd it).
  const categoryOrder = [
    'radio_stair',
    ...shuffleInPlace(['stoop', 'ledge', 'chair', 'stall_roof'], rng),
  ];

  for (const surface of categoryOrder) {
    const pool = bySurface.get(surface) || [];
    const targetForSurface = quotas[surface] || 0;
    while (selected.length < targetCount && (state.surfaceCounts[surface] || 0) < targetForSurface) {
      const pick =
        pickBestCandidate(pool, selected, state, minSpacing, rng) ||
        pickBestCandidate(pool, selected, state, relaxedSpacing, rng);
      if (!pick) break;
      recordPickWithOptionalGroup(pick, true);
    }
  }

  // 4. Fill any remaining slots across all available environmental surfaces (respecting stall_roof
  //    and radio_stair caps so the street stays balanced and never overloaded on roofs/stairs).
  const allShuffled = shuffleInPlace([...candidates], rng);
  for (const spacing of [minSpacing, relaxedSpacing, 1.4, minClearance]) {
    if (selected.length >= targetCount) break;
    while (selected.length < targetCount) {
      const remainingPool = allShuffled.filter(c => {
        if (state.usedIds.has(c.id)) return false;
        const cap = surfaceCaps[c.surface];
        if (Number.isFinite(cap) && (state.surfaceCounts[c.surface] || 0) >= cap) return false;
        return true;
      });
      if (!remainingPool.length) break;
      const pick = pickBestCandidate(remainingPool, selected, state, spacing, rng);
      if (!pick) break;
      recordPickWithOptionalGroup(pick, true);
    }
  }

  // Sort along the street from entrance outward so batches populate progressively down Igùn Street,
  // while keeping randomized surfaces, elevations, sides, and multi-directional upright/side poses.
  selected.sort((a, b) => a.lz - b.lz);
  return selected.map(spot => {
    const orientation = randomizeBronzeOrientation(rng);
    return {
      ...spot,
      yaw: orientation.yaw,
      pitch: orientation.pitch,
      roll: orientation.roll,
    };
  });
}

/**
 * Converts selected display objects into pickup tuple entries
 * `[x, z, y, yaw, surface, reach, pitch, roll]` that remain 100% compatible with legacy
 * `[x, z]` destructuring while carrying elevation, randomized 3D orientation (never top-down),
 * surface category, and collection reach metadata.
 */
export function toPickupTuple(spot) {
  const pitch = Number.isFinite(spot.pitch) ? spot.pitch : 0;
  const roll = Number.isFinite(spot.roll) ? spot.roll : 0;
  const tuple = [
    spot.x,
    spot.z,
    spot.y,
    spot.yaw,
    spot.surface,
    spot.reach ?? 0,
    pitch,
    roll,
  ];
  tuple.surface = spot.surface;
  tuple.pitch = pitch;
  tuple.roll = roll;
  tuple.tutorialSafe = spot.tutorialSafe !== false;
  if (spot.groupId) tuple.groupId = spot.groupId;
  if (spot.groupSize) tuple.groupSize = spot.groupSize;
  if (spot.groupArrangement) tuple.groupArrangement = spot.groupArrangement;
  return tuple;
}
