'use client';

import { useCallback, useEffect, useState } from 'react';

type Decision = {
  decision_date: string;
  category: 'lvmh' | 'gucci' | 'hermes' | 'prada' | 'benin';
  item_id: string;
  title: string;
  listing: {
    itemWebUrl: string | null;
    priceValue: string | null;
    priceCurrency: string | null;
    priceUsdEquivalent?: number | null;
  };
  decision: 'approve';
  reason: string;
};

type ResponseData = {
  decisionDate: string | null;
  decisions: Decision[];
  counts: { approved: number };
  error?: string;
};

const CATEGORY_LABEL: Record<Decision['category'], string> = {
  benin: 'Benin Bronze',
  lvmh: 'LV',
  gucci: 'Gucci',
  hermes: 'Hermès',
  prada: 'Prada',
};

function priceText(row: Decision) {
  const usd = Number(row.listing.priceUsdEquivalent);
  if (row.listing.priceUsdEquivalent != null && Number.isFinite(usd)) {
    return '$' + usd.toLocaleString('en-US', { maximumFractionDigits: 2 }) + ' USD';
  }
  const value = Number(row.listing.priceValue);
  if (!row.listing.priceValue || !Number.isFinite(value)) return 'PRICE UNKNOWN';
  const amount = value.toLocaleString('en-US', { maximumFractionDigits: 2 });
  return row.listing.priceCurrency === 'USD' ? '$' + amount : (row.listing.priceCurrency || '') + ' ' + amount;
}

function dateText(value: string) {
  return new Date(value + 'T00:00:00Z').toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    timeZone: 'UTC',
  });
}

export default function DailyDecisionsPanel() {
  const [data, setData] = useState<ResponseData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await fetch('/api/venus-decisions', { cache: 'no-store' });
      const payload = (await response.json()) as ResponseData;
      if (!response.ok) throw new Error(payload.error || 'Could not load saved Venus approvals.');
      setData(payload);
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : 'Could not load saved Venus approvals.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void load(); }, [load]);

  return (
    <section className="mt-6 border border-gray-400 bg-white/20 p-4 md:p-5" aria-label="Venus daily approvals">
      <div className="flex flex-wrap items-baseline justify-between gap-3 border-b border-gray-300 pb-3">
        <div>
          <h2 className="font-google-sans-code text-lg">Today’s approvals</h2>
          <p className="mt-1 normal-case text-xs text-gray-600">
            Daily wishlist review · price first · saved automatically at 6:45 PM Eastern
          </p>
        </div>
        <div className="flex items-center gap-3">
          <p className="text-[9px] tracking-widest text-gray-600">
            {data?.decisionDate ? 'RUN · ' + dateText(data.decisionDate) : 'NO SAVED RUN'}
          </p>
          <button type="button" onClick={() => void load()} className="border border-gray-400 px-2 py-1 text-[9px] tracking-widest hover:bg-white/60">
            Refresh
          </button>
        </div>
      </div>

      {data?.decisionDate ? (
        <>
          <p className="mt-3 font-google-sans-code text-xl">
            {String(data.counts.approved).padStart(2, '0')} <span className="text-xs tracking-widest">APPROVED</span>
          </p>
          <div className="mt-3 overflow-x-auto">
            <table className="w-full min-w-[620px] border-collapse text-left">
              <thead>
                <tr className="border-y border-gray-400 text-[9px] tracking-widest text-gray-600">
                  <th className="px-2 py-2 font-normal">ITEM</th>
                  <th className="px-2 py-2 font-normal">TYPE</th>
                  <th className="px-2 py-2 font-normal">PRICE</th>
                  <th className="px-2 py-2 font-normal">WHY</th>
                </tr>
              </thead>
              <tbody>
                {data.decisions.map((row) => (
                  <tr key={row.category + ':' + row.item_id} className="border-b border-gray-300 align-top">
                    <td className="max-w-[330px] px-2 py-3 normal-case text-xs leading-5">
                      {row.listing.itemWebUrl ? (
                        <a href={row.listing.itemWebUrl} target="_blank" rel="noreferrer" className="underline decoration-gray-400 underline-offset-2">
                          {row.title}
                        </a>
                      ) : row.title}
                    </td>
                    <td className="px-2 py-3 text-[10px]">{CATEGORY_LABEL[row.category]}</td>
                    <td className="px-2 py-3 text-[10px]">{priceText(row)}</td>
                    <td className="max-w-[320px] px-2 py-3 normal-case text-[10px] leading-5 text-gray-700">{row.reason}</td>
                  </tr>
                ))}
                {!data.decisions.length ? (
                  <tr><td colSpan={4} className="px-2 py-4 normal-case text-xs text-gray-600">No eligible wishlist items were approved today.</td></tr>
                ) : null}
              </tbody>
            </table>
          </div>
        </>
      ) : (
        <p className="mt-3 normal-case text-xs leading-5 text-gray-600" role="status">
          {loading ? 'Loading today’s approvals…' : error || data?.error || 'The first 6:45 PM Eastern run has not been saved yet.'}
        </p>
      )}
      {error && data?.decisionDate ? <p className="mt-2 normal-case text-xs text-rose-700" role="status">{error}</p> : null}
    </section>
  );
}
