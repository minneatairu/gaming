export function createAuctionChances(items, random = Math.random) {
  const pool = [...new Map(items.map(item => [item.id, item])).values()];
  // Partially shuffle the session pool without changing the ball assignments.
  for (let i = 0; i < 8 && i < pool.length; i++) {
    const j = i + Math.floor(random() * (pool.length - i));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  const valid = pool.slice(0, 8);
  const remaining = new Set(valid.map(item => item.id));
  const validIDs = new Set(remaining);
  let chances = 3;
  return {
    valid,
    select(id) {
      if (!chances) return { kind: 'ignored' };
      if (remaining.delete(id)) return { kind: 'collected' };
      if (validIDs.has(id)) return { kind: 'ignored' };
      return { kind: 'wrong', chances: --chances };
    },
  };
}
