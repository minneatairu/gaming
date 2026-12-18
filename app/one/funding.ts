const costs = [
  ["Consultation", 250],
  ["Deposit", 1250],
  ["Surgery balance", 11000],
  ["Post-op / Aftercare", 4645],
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

export const factoryGoal = 25_000_000;
const fractional = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });
export const usd = (value: number) => (Number.isInteger(value) ? dollars : fractional).format(value);

// A receipt is an allocation, never an additional debit. Only the sale ledger
// and the one-way decision determine the available balance.
type Fund = {
  sales: BronzeSale[];
  receipts: BronzeSale[][];
  decision: "KEEP" | "INVEST" | null;
};
export const emptyFund: Fund = { sales: [], receipts: tiers.map(() => []), decision: null };
const cents = (amount: number) => Math.round(amount * 100);

export function finances(fund: Fund) {
  const gross = fund.sales.reduce((sum, sale) => sum + cents(sale.amount), 0);
  const personal = gross >= cents(goal) ? goal : 0;
  const surplus = gross - cents(personal);
  const factory = fund.decision === "INVEST" && surplus >= cents(factoryGoal) ? factoryGoal : 0;
  const phase = !personal ? "personal" : !fund.decision ? "decision"
    : factory || fund.decision === "KEEP" ? "complete" : "factory";
  const investing = fund.decision === "INVEST";
  const target = investing ? factoryGoal : goal;
  const progress = Math.min(investing ? surplus : gross, cents(target));
  return {
    phase, target, saved: Math.min(gross, cents(goal)) / 100, progress: progress / 100,
    percent: Math.floor(progress / target), outstanding: (cents(target) - progress) / 100,
    personal, factory, balance: (surplus - cents(factory)) / 100,
    proceeds: gross / 100, lots: fund.sales.length,
  };
}

export function creditFund(fund: Fund, action: BronzeSale | "KEEP" | "INVEST"): Fund {
  const { phase, saved } = finances(fund);
  if (typeof action === "string") {
    return phase === "decision" ? { ...fund, decision: action } : fund;
  }
  if (phase !== "personal" && phase !== "factory") return fund;
  const amount = cents(action.amount);
  if (!action.id || !Number.isSafeInteger(amount) || amount <= 0 ||
      fund.sales.some(row => row.id === action.id)) return fund;

  const before = cents(saved);
  const receipts = phase === "factory" ? fund.receipts : tiers.map(({ target, cost }, index) => {
    const start = Math.max(before, cents(target - cost));
    const end = Math.min(before + amount, cents(target));
    const rows = fund.receipts[index];
    return end > start ? [...rows, { ...action, amount: (end - start) / 100 }] : rows;
  });
  return { ...fund, sales: [...fund.sales, action], receipts };
}
