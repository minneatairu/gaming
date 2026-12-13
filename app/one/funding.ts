const costs = [
  ["Consultation", 250],
  ["Deposit", 1000],
  ["Surgery", 8764],
  ["Post-Op Recovery", 2150],
  ["Aftercare", 1470],
] as const;

export const tiers = costs.map(([name, cost], index) => ({
  name, cost,
  target: costs.slice(0, index + 1).reduce((sum, [, amount]) => sum + amount, 0),
}));
export const goal = tiers[tiers.length - 1].target;
export const dollars = new Intl.NumberFormat("en-US", {
  style: "currency", currency: "USD", maximumFractionDigits: 0,
});

export type BronzeSale = {
  id: string;
  name: string;
  image: string;
  amount: number; // USD proceeds
};

type Fund = {
  saved: number;
  lots: number;
  receipts: BronzeSale[][];
};

export const emptyFund: Fund = { saved: 0, lots: 0, receipts: tiers.map(() => []) };

// The current pickups report the cumulative tier number, not a sale price.
function placeholderSale(count: number, saved: number): BronzeSale | undefined {
  const tier = tiers[count - 1];
  if (!tier) return;
  const head = count % 2 === 1;
  return {
    id: 'pickup-' + count,
    name: (head ? 'Bronze head' : 'Bronze leopard') + ' ' + String(count).padStart(2, '0'),
    image: head ? '/bronze.png' : '/leopard.png',
    amount: tier.target - saved,
  };
}

export function creditFund(fund: Fund, payment: number | BronzeSale): Fund {
  const sale = typeof payment === 'number' ? placeholderSale(payment, fund.saved) : payment;
  if (!sale || !Number.isFinite(sale.amount) || sale.amount <= 0 || fund.saved >= goal) return fund;
  if (fund.receipts.some(rows => rows.some(row => row.id === sale.id))) return fund;

  // Intersect the sale with each tier's range in cents so surplus carries forward exactly.
  const before = Math.round(fund.saved * 100);
  const after = Math.min(goal * 100, before + Math.round(sale.amount * 100));
  if (after === before) return fund;
  const receipts = tiers.map(({ target, cost }, index) => {
    const start = Math.max(before, (target - cost) * 100);
    const end = Math.min(after, target * 100);
    const rows = fund.receipts[index];
    return end > start ? [...rows, { ...sale, amount: (end - start) / 100 }] : rows;
  });
  return { saved: after / 100, lots: fund.lots + 1, receipts };
}
