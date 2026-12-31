export function createAuctionChances(items, eligibleIds, { progressive = false } = {}) {
  const pool = [...new Map(items.map(item => [item.id, item])).values()];
  const eligible = new Set(eligibleIds);
  const valid = pool.filter(item => eligible.has(item.id));
  if (valid.length !== eligible.size) throw new Error('Eligible bronze missing from displayed pool');
  const unlocked = new Set(progressive ? [] : valid.map(item => item.id));
  const remaining = new Set(valid.map(item => item.id));
  const seen = new Set();
  const cupidCollected = new Set();
  let chances = 3;
  return {
    valid,
    unlock(id) {
      if (!remaining.has(id)) return false;
      unlocked.add(id);
      return true;
    },
    unlockAll() {
      for (const id of remaining) unlocked.add(id);
    },
    lockAll() {
      unlocked.clear();
    },
    unlockedIds() { return [...unlocked].filter(id => remaining.has(id)); },
    isValid(id) {
      return remaining.has(id) && unlocked.has(id);
    },
    isCupidCollected(id) {
      return cupidCollected.has(id);
    },
    remainingCount() {
      return remaining.size;
    },
    remainingValidIds() {
      return [...remaining];
    },
    remainingValidValue() {
      let total = 0;
      for (const item of valid) {
        if (remaining.has(item.id) && typeof item.amount === 'number' && Number.isFinite(item.amount)) {
          total += item.amount;
        }
      }
      return total;
    },
    getChances() {
      return chances;
    },
    setChances(next) {
      chances = Math.max(0, Math.min(3, Math.trunc(next)));
      return chances;
    },
    resetChances() {
      chances = 3;
      return chances;
    },
    select(id) {
      if (!chances || seen.has(id)) return { kind: 'ignored' };
      seen.add(id);
      if (unlocked.has(id) && remaining.delete(id)) return { kind: 'collected' };
      return { kind: 'wrong', chances: --chances };
    },
    collectByCupid(id) {
      if (!id || seen.has(id) || !unlocked.has(id) || !remaining.has(id)) return { kind: 'ignored' };
      seen.add(id);
      remaining.delete(id);
      cupidCollected.add(id);
      return { kind: 'cupid-collected', remaining: remaining.size };
    },
  };
}
