export const HIGH_VALUE_RB2_THRESHOLD_USD = 3000;

export function isHighValueRB2(lot) {
  return Number.isFinite(lot?.amount) && lot.amount > HIGH_VALUE_RB2_THRESHOLD_USD;
}

// A single carried Bronze survives changes to Venus's movement and power state.
// Future extraction systems can use this store's transfer and reclaim transitions.
export function createHighValueExtraction(onChange = () => {}) {
  let carried = null;
  let status = 'idle';

  const snapshot = () => ({
    id: carried?.id ?? null,
    amount: carried?.amount ?? null,
    status,
  });
  const publish = () => onChange(snapshot());

  return {
    snapshot,
    isCarrying: () => carried !== null,
    canThrow: () => carried !== null && status === 'awaiting-special-extraction',
    collect(lot) {
      if (carried || !isHighValueRB2(lot) || !lot?.id) return false;
      carried = { id: lot.id, name: lot.name, amount: lot.amount };
      status = 'awaiting-special-extraction';
      publish();
      return true;
    },
    startThrow(id) {
      if (!carried || carried.id !== id || status !== 'awaiting-special-extraction') return false;
      status = 'airborne';
      publish();
      return true;
    },
    abortThrow(id) {
      if (!carried || carried.id !== id || status !== 'airborne') return false;
      status = 'awaiting-special-extraction';
      publish();
      return true;
    },
    drop(id) {
      if (!carried || carried.id !== id || status !== 'airborne') return false;
      status = 'dropped';
      publish();
      return true;
    },
    recollect(id) {
      if (!carried || carried.id !== id || status !== 'dropped') return false;
      status = 'awaiting-special-extraction';
      publish();
      return true;
    },
    catch(id) {
      if (!carried || carried.id !== id || !['airborne', 'dropped'].includes(status)) return false;
      status = 'caught-awaiting-transfer';
      publish();
      return true;
    },
    attemptRegularBusTransfer() {
      return carried ? { kind: 'rejected', reason: 'special-extraction-required', item: snapshot() }
        : { kind: 'empty' };
    },
    completeSpecialTransfer() {
      if (!carried || status !== 'caught-awaiting-transfer') return null;
      const lot = carried;
      carried = null;
      status = 'transferred';
      publish();
      return lot;
    },
    reclaim(id) {
      if (!carried || carried.id !== id) return false;
      carried = null;
      status = 'reclaimed';
      publish();
      return true;
    },
    reset() {
      if (!carried && status === 'idle') return;
      carried = null;
      status = 'idle';
      publish();
    },
  };
}
