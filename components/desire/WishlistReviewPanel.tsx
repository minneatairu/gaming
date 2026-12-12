'use client';

import { useCallback, useEffect, useState } from 'react';

type Item = {
  id: string; title: string; category: string; addedBy: string;
  savedAt: string; imageUrl: string | null; itemWebUrl: string | null;
  priceValue: string | null; priceCurrency: string | null;
};

export default function WishlistReviewPanel() {
  const [items, setItems] = useState<Item[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const load = useCallback(async () => {
    setLoading(true);
    try {
      const response = await fetch('/api/venus-cart?day=eastern', { cache: 'no-store' });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Could not load the wishlist.');
      setItems(data.items);
      setError(null);
    } catch (error) {
      setError(error instanceof Error ? error.message : 'Could not load the wishlist.');
    } finally {
      setLoading(false);
    }
  }, []);
  useEffect(() => {
    void load();
    const timer = window.setInterval(() => { if (!document.hidden) void load(); }, 60000);
    return () => window.clearInterval(timer);
  }, [load]);

  return (
    <section className="mt-6 border border-gray-400 bg-white/20 p-4 md:p-5" aria-label="Wishlist">
      <div className="flex items-baseline justify-between gap-3 border-b border-gray-300 pb-3">
        <div>
          <h2 className="font-google-sans-code text-lg">Today’s wishlist</h2>
          <p className="mt-1 normal-case text-xs leading-5 text-gray-600">Items added today, Eastern time.</p>
        </div>
        <button type="button" disabled={loading} onClick={() => void load()} className="border border-gray-400 px-2 py-1 text-[9px] tracking-widest hover:bg-white/60 disabled:opacity-50">Refresh</button>
      </div>
      {error ? <p role="status" className="mt-3 normal-case text-xs text-rose-700">{error}</p> : null}
      {!items.length && !error ? <p role="status" className="mt-3 normal-case text-xs text-gray-600">{loading ? 'Loading the wishlist…' : 'No items have been added to today’s wishlist yet.'}</p> : null}
      {items.length ? <div className="mt-3 overflow-x-auto">
        <table className="w-full min-w-[620px] border-collapse text-left">
          <thead><tr className="border-y border-gray-400 text-[9px] tracking-widest text-gray-600">
            {['Item', 'Cupid', 'Price'].map(label => <th key={label} className="px-2 py-2 font-normal">{label}</th>)}
          </tr></thead>
          <tbody>{items.map(item => {
            return <tr key={item.category + ':' + item.id} className="border-b border-gray-300 align-top">
              <td className="max-w-[340px] px-2 py-3 normal-case text-xs leading-5">
                <div className="flex items-start gap-3">
                  {item.imageUrl ? <img src={item.imageUrl} alt="" loading="lazy" className="h-14 w-14 shrink-0 border border-gray-300 object-contain" /> : null}
                  {item.itemWebUrl ? <a href={item.itemWebUrl} target="_blank" rel="noreferrer" className="underline decoration-gray-400 underline-offset-2">{item.title}</a> : <span>{item.title}</span>}
                </div>
              </td>
              <td className="px-2 py-3 text-[10px]">{item.addedBy}</td>
              <td className="whitespace-nowrap px-2 py-3 text-[10px]">{item.priceValue ? `${item.priceCurrency || ''} ${item.priceValue}` : 'Price unknown'}</td>
            </tr>;
          })}</tbody>
        </table>
      </div> : null}
    </section>
  );
}
