// Provisional fixed game factors for legacy records without a normalized amount.
// These apply only to auction proceeds, never to the USD funding targets.
const usdPerUnit: Record<string, number> = {
  USD: 1, EUR: 1.0389, GBP: 1.0389 / 0.82918, DEM_HISTORICAL_MARK: 1.0389 / 1.95583,
};

export function proceedsUSD(item: { currency: string; amount: number; amount_usd?: number }) {
  const value = item.amount_usd ?? item.amount * usdPerUnit[item.currency];
  if (!Number.isFinite(value) || value <= 0) throw new Error('Missing USD proceeds for ' + item.currency);
  return Math.round(value * 100) / 100;
}
