'use client';

import { useCallback, useEffect, useState } from 'react';

type Item = {
  id: string; title: string; category: string; addedBy: string;
  savedAt: string; imageUrl: string | null; itemWebUrl: string | null;
  priceValue: string | null; priceCurrency: string | null;
};
type Review = {
  reviewCompletedAt: string | null;
  decisions: Array<{ item_id: string; category: string; reason: string }>;
};

export default function WishlistReviewPanel() {
  const [items, setItems] = useState<Item[]>([]);
  const [review, setReview] = useState<Review | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [reviewError, setReviewError] = useState(false);
  const [loading, setLoading] = useState(true);
  const load = useCallback(async () => {
    const read = async (url: string) => {
      const response = await fetch(url, { cache: 'no-store' });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Could not load the wishlist.');
      return data;
    };
    setLoading(true);
    const [wishlist, decisions] = await Promise.allSettled([
      read('/api/venus-cart?day=eastern'), read('/api/venus-decisions'),
    ]);
    if (wishlist.status === 'fulfilled') {
      setItems(wishlist.value.items); setError(null);
    } else setError(wishlist.reason instanceof Error ? wishlist.reason.message : 'Could not load the wishlist.');
    setReview(decisions.status === 'fulfilled' ? decisions.value : null);
    setReviewError(decisions.status === 'rejected');
    setLoading(false);
  }, []);
  useEffect(() => {
    void load();
    const timer = window.setInterval(() => { if (!document.hidden) void load(); }, 60000);
    return () => window.clearInterval(timer);
  }, [load]);

  return (
    <section className="mt-6 border border-gray-400 bg-white/20 p-4 md:p-5" aria-label="Wishlist and Venus review outcomes">
      <div className="flex items-baseline justify-between gap-3 border-b border-gray-300 pb-3">
        <div>
          <h2 className="font-google-sans-code text-lg">Today’s wishlist</h2>
          <p className="mt-1 normal-case text-xs leading-5 text-gray-600">Items added today, Eastern time. Venus reviews them at 6:45 PM Eastern.</p>
        </div>
        <button type="button" disabled={loading} onClick={() => void load()} className="border border-gray-400 px-2 py-1 text-[9px] tracking-widest hover:bg-white/60 disabled:opacity-50">Refresh</button>
      </div>
      {error ? <p role="status" className="mt-3 normal-case text-xs text-rose-700">{error}</p> : null}
      {reviewError ? <p role="status" className="mt-3 normal-case text-xs text-gray-600">Review results are unavailable. Wishlist items remain visible.</p> : null}
      {!items.length && !error ? <p role="status" className="mt-3 normal-case text-xs text-gray-600">{loading ? 'Loading the wishlist…' : 'No items have been added to today’s wishlist yet.'}</p> : null}
      {items.length ? <div className="mt-3 overflow-x-auto">
        <table className="w-full min-w-[620px] border-collapse text-left">
          <thead><tr className="border-y border-gray-400 text-[9px] tracking-widest text-gray-600">
            {['Item', 'Cupid', 'Price', 'Venus’s decision'].map(label => <th key={label} className="px-2 py-2 font-normal">{label}</th>)}
          </tr></thead>
          <tbody>{items.map(item => {
            const accepted = review?.decisions.find(row => row.item_id === item.id && row.category === item.category);
            const reviewed = review?.reviewCompletedAt && new Date(item.savedAt).getTime() <= new Date(review.reviewCompletedAt).getTime();
            const status = accepted ? 'Accepted' : reviewed ? 'Not selected' : reviewError ? 'Review unavailable' : 'Awaiting review';
            return <tr key={item.category + ':' + item.id} className="border-b border-gray-300 align-top">
              <td className="max-w-[340px] px-2 py-3 normal-case text-xs leading-5">
                <div className="flex items-start gap-3">
                  {item.imageUrl ? <img src={item.imageUrl} alt="" loading="lazy" className="h-14 w-14 shrink-0 border border-gray-300 object-contain" /> : null}
                  {item.itemWebUrl ? <a href={item.itemWebUrl} target="_blank" rel="noreferrer" className="underline decoration-gray-400 underline-offset-2">{item.title}</a> : <span>{item.title}</span>}
                </div>
              </td>
              <td className="px-2 py-3 text-[10px]">{item.addedBy}</td>
              <td className="whitespace-nowrap px-2 py-3 text-[10px]">{item.priceValue ? `${item.priceCurrency || ''} ${item.priceValue}` : 'Price unknown'}</td>
              <td className="max-w-[300px] px-2 py-3 text-[10px]">
                <span className={accepted ? 'font-bold text-green-800' : reviewed ? 'text-rose-800' : 'text-gray-600'}>{status}</span>
                <p className="mt-1 normal-case leading-5 text-gray-600">{accepted?.reason || (reviewed ? 'Not included in Venus’s saved approvals for this review.' : !reviewError ? 'No saved decision for this item yet.' : '')}</p>
              </td>
            </tr>;
          })}</tbody>
        </table>
      </div> : null}
    </section>
  );
}
