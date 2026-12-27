export function createAuctionChances(items, random = Math.random) {
  const pool = [...new Map(items.map(item => [item.id, item])).values()];
  // Partially shuffle the session pool without changing the ball assignments.
  for (let i = 0; i < 8 && i < pool.length; i++) {
    const j = i + Math.floor(random() * (pool.length - i));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  const valid = pool.slice(0, 8);
  const remaining = new Set(valid.map(item => item.id));
  const seen = new Set();
  const cupidCollected = new Set();
  let chances = 3;
  return {
    valid,
    isValid(id) {
      return remaining.has(id);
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
      if (remaining.delete(id)) return { kind: 'collected' };
      return { kind: 'wrong', chances: --chances };
    },
    collectByCupid(id) {
      if (!id || seen.has(id) || !remaining.has(id)) return { kind: 'ignored' };
      seen.add(id);
      remaining.delete(id);
      cupidCollected.add(id);
      return { kind: 'cupid-collected', remaining: remaining.size };
    },
  };
}
