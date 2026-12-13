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
