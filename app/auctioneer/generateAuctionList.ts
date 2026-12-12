export function generateAuctionList<T extends { price_id: string; price_category: string }>(
  records: readonly T[],
): T[] {
  const pool = Array.from(new Map(records.map(item => [item.price_id, item])).values());
  const list: T[] = [];
  while (pool.length && list.length < 15) {
    const previous = list[list.length - 1]?.price_category;
    const candidates = pool.filter(item => item.price_category !== previous);
    // Spend a majority category first so it doesn't get stranded at the end.
    const counts = new Map<string, number>();
    for (const { price_category: key } of pool) counts.set(key, (counts.get(key) ?? 0) + 1);
    const majority = candidates.filter(item => counts.get(item.price_category)! > pool.length / 2);
    const choices = majority.length ? majority : candidates.length ? candidates : pool;
    const pick = choices[Math.floor(Math.random() * choices.length)];
    list.push(pick);
    pool.splice(pool.indexOf(pick), 1);
  }
  return list;
}
