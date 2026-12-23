// Agile NPC vehicle roof-hopping for CUPIDs.
// When a parked or moving vehicle blocks a CUPID's path, the CUPID springs up
// in a parabolic arc onto the roof, runs across it, and hops cleanly back down
// onto the street so NPCs navigate Igùn Street without getting trapped by traffic.

const MOUNT_MARGIN = 0.55; // metres beyond pedRadius to start vaulting before touching bumper
const ROOF_MARGIN = 0.12;  // metres to stay smoothly grounded on top of the vehicle roof
const MOUNT_DURATION = 0.36;
const DISMOUNT_DURATION = 0.34;
const MOUNT_ARC_LIFT = 3.2;
const DISMOUNT_ARC_LIFT = 2.6;

function arcHeight(startY, endY, lift, u) {
  if (u <= 0) return startY;
  if (u >= 1) return endY;
  const peak = Math.max(startY, endY) + lift;
  const apexU = endY >= startY ? 0.68 : 0.32;
  if (u <= apexU) {
    const t = u / apexU;
    return startY + (peak - startY) * (1 - (1 - t) * (1 - t));
  }
  const t = (u - apexU) / (1 - apexU);
  return peak + (endY - peak) * (t * t);
}

function ensureHopState(guard) {
  if (!guard.vehicleHop) {
    guard.vehicleHop = {
      phase: 'ground', // 'ground' | 'mounting' | 'roof' | 'dismounting'
      height: 0,
      startHeight: 0,
      targetHeight: 0,
      arcLift: 0,
      elapsed: 0,
      duration: 0,
      vehicle: null,
    };
  }
  return guard.vehicleHop;
}

export function createCupidVehicleHop({ street, reducedMotion = () => false } = {}) {
  function canWalkStatic(pos, from) {
    if (street?.canWalkIgnoringVehicles) return street.canWalkIgnoringVehicles(pos);
    return street?.canWalk ? street.canWalk(pos, from) : true;
  }

  function startMount(hop, roofY, vehicle, fromHeight = 0) {
    const reduced = reducedMotion();
    hop.phase = 'mounting';
    hop.startHeight = fromHeight;
    hop.targetHeight = roofY;
    hop.arcLift = reduced ? 0.6 : MOUNT_ARC_LIFT;
    hop.elapsed = 0;
    hop.duration = fromHeight > 1 ? 0.26 : MOUNT_DURATION;
    hop.vehicle = vehicle || null;
  }

  function startDismount(hop) {
    const reduced = reducedMotion();
    hop.phase = 'dismounting';
    hop.startHeight = hop.height;
    hop.targetHeight = 0;
    hop.arcLift = reduced ? 0.45 : DISMOUNT_ARC_LIFT;
    hop.elapsed = 0;
    hop.duration = DISMOUNT_DURATION;
    hop.vehicle = null;
  }

  function reset(guard) {
    if (!guard?.vehicleHop) return;
    guard.vehicleHop.phase = 'ground';
    guard.vehicleHop.height = 0;
    guard.vehicleHop.startHeight = 0;
    guard.vehicleHop.targetHeight = 0;
    guard.vehicleHop.elapsed = 0;
    guard.vehicleHop.vehicle = null;
    guard.vehicleHopHeight = 0;
  }

  function step(guard, oldPos, nextPos, delta) {
    const dt = Math.min(Math.max(delta || 0, 0), 0.1);
    const hop = ensureHopState(guard);
    const staticClearNext = canWalkStatic(nextPos, oldPos);
    const hitNext = street?.vehicleAt?.(nextPos, MOUNT_MARGIN) ?? null;
    const hitOld = street?.vehicleAt?.(oldPos, MOUNT_MARGIN * 0.85) ?? null;

    if (hop.phase === 'ground') {
      const hit = hitNext || hitOld;
      if (hit && staticClearNext) {
        startMount(hop, hit.roofY, hit.vehicle, 0);
        // Immediately advance one slice so the upward leap begins on the very first frame.
        const u = Math.min(1, dt / hop.duration);
        hop.elapsed = dt;
        hop.height = arcHeight(hop.startHeight, hop.targetHeight, hop.arcLift, u);
        guard.vehicleHopHeight = hop.height;
        return { active: true, allowMove: true, height: hop.height, phase: hop.phase };
      }
      hop.height = 0;
      guard.vehicleHopHeight = 0;
      return { active: false, allowMove: false, height: 0, phase: 'ground' };
    }

    if (hop.phase === 'mounting') {
      const roofHit = street?.vehicleAt?.(nextPos, ROOF_MARGIN) ?? hitNext;
      if (roofHit) {
        hop.targetHeight = roofHit.roofY;
        hop.vehicle = roofHit.vehicle;
      }
      hop.elapsed += dt;
      const u = Math.min(1, hop.elapsed / Math.max(0.05, hop.duration));
      hop.height = arcHeight(hop.startHeight, hop.targetHeight, hop.arcLift, u);
      if (u >= 1) {
        const stillOverVehicle = street?.vehicleAt?.(nextPos, ROOF_MARGIN) ?? null;
        if (stillOverVehicle) {
          hop.phase = 'roof';
          hop.height = stillOverVehicle.roofY;
          hop.vehicle = stillOverVehicle.vehicle;
        } else {
          // Cleared a narrow vehicle (like a keke) in one leap — hop smoothly down!
          startDismount(hop);
        }
      }
      guard.vehicleHopHeight = hop.height;
      return { active: true, allowMove: staticClearNext, height: hop.height, phase: hop.phase };
    }

    if (hop.phase === 'roof') {
      const under = street?.vehicleAt?.(nextPos, ROOF_MARGIN) ?? null;
      if (under) {
        hop.vehicle = under.vehicle;
        hop.targetHeight = under.roofY;
        hop.height += (under.roofY - hop.height) * (1 - Math.exp(-16 * dt));
      } else {
        startDismount(hop);
      }
      guard.vehicleHopHeight = hop.height;
      return { active: true, allowMove: staticClearNext, height: hop.height, phase: hop.phase };
    }

    // phase === 'dismounting'
    hop.elapsed += dt;
    // If another vehicle is right beneath while hopping down, spring straight onto its roof!
    const reboundHit = hop.elapsed > 0.08 ? (street?.vehicleAt?.(nextPos, ROOF_MARGIN) ?? null) : null;
    if (reboundHit && staticClearNext) {
      startMount(hop, reboundHit.roofY, reboundHit.vehicle, hop.height);
      guard.vehicleHopHeight = hop.height;
      return { active: true, allowMove: true, height: hop.height, phase: hop.phase };
    }

    const u = Math.min(1, hop.elapsed / Math.max(0.05, hop.duration));
    hop.height = Math.max(0, arcHeight(hop.startHeight, 0, hop.arcLift, u));
    if (u >= 1) {
      hop.phase = 'ground';
      hop.height = 0;
      hop.vehicle = null;
    }
    guard.vehicleHopHeight = hop.height;
    return {
      active: hop.phase !== 'ground',
      allowMove: staticClearNext,
      height: hop.height,
      phase: hop.phase,
    };
  }

  return { step, reset };
}
