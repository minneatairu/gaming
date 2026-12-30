// Phase 2B handover gate. Values are in Igùn Street's local units so they scale
// with the existing motorcycle and street geometry.
export const EXTRACTION_HANDOVER_RANGE = Object.freeze({
  horizontal: 3.25,
  elevation: 1.3,
});

export function createExtractionReadiness(street, {
  horizontal = EXTRACTION_HANDOVER_RANGE.horizontal * street.scale,
  elevation = EXTRACTION_HANDOVER_RANGE.elevation * street.scale,
} = {}) {
  let state = { ready: false, passengerPosition: null, motorcyclePosition: null };
  const snapshot = () => ({
    ready: state.ready,
    passengerPosition: state.passengerPosition && { ...state.passengerPosition },
    motorcyclePosition: state.motorcyclePosition && { ...state.motorcyclePosition },
  });
  function publish(next) {
    const changed = next.ready !== state.ready;
    state = next;
    if (changed) window.dispatchEvent(new CustomEvent('venus-rb2-extraction-readiness-change', { detail: snapshot() }));
  }
  function clear() {
    publish({ ready: false, passengerPosition: null, motorcyclePosition: null });
  }
  function update({ venus, venusHeight = 11, passenger, motorcycle, vehicle, active = false } = {}) {
    if (!active || !venus || !passenger || !motorcycle || !vehicle) { clear(); return false; }
    const from = { x: venus.x, y: venus.y + venusHeight * .72, z: venus.z };
    const horizontalDistance = Math.hypot(from.x - passenger.x, from.z - passenger.z);
    const elevationDifference = Math.abs(from.y - passenger.y);
    const ready = horizontalDistance <= horizontal && elevationDifference <= elevation &&
      street.inspectionViewClear(from, passenger, vehicle);
    publish({ ready,
      passengerPosition: { x: passenger.x, y: passenger.y, z: passenger.z },
      motorcyclePosition: { x: motorcycle.x, y: motorcycle.y, z: motorcycle.z },
    });
    return ready;
  }
  return { update, clear, snapshot, config: { horizontal, elevation } };
}
