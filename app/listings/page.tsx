'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { loadDialogueHistory } from '@/lib/dialogue-history-client';

type Listing = {
  id: string;
  title: string;
  categoryCode?: string;
  marketplace?: string | null;
  priceValue?: string | null;
  priceCurrency?: string | null;
  itemWebUrl?: string | null;
  condition?: string | null;
  itemCreationDate?: string | null;
  buyingOptions?: string[];
  seller?: {
    username?: string | null;
    feedbackPercentage?: string | null;
    feedbackScore?: number | null;
  } | null;
  itemLocation?: {
    city?: string | null;
    country?: string | null;
  } | null;
};

type Recommendation = {
  item: { id: string };
  score: number;
};

type DialogueCategory = {
  code: string;
  observedAt: string | null;
  isFallback?: boolean;
  dialogueItems?: Listing[];
  recommendations?: Recommendation[];
};

type Feed = {
  categories?: DialogueCategory[];
  error?: string;
};

const CATEGORY_OPTIONS = [
  { code: 'ALL', label: 'All categories' },
  { code: 'benin', label: 'Benin Bronze' },
  { code: 'lvmh', label: 'LVMH' },
  { code: 'gucci', label: 'Gucci' },
  { code: 'hermes', label: 'Hermes' },
  { code: 'prada', label: 'Prada' },
] as const;

const CATEGORY_CUPIDS: Record<string, string> = {
  lvmh: 'CUPID-I',
  gucci: 'CUPID-II',
  hermes: 'CUPID-III',
  prada: 'CUPID-IV',
};

const CATEGORY_LABELS: Record<string, string> = {
  benin: 'Benin Bronze',
  lvmh: 'LVMH',
  gucci: 'Gucci',
  hermes: 'Hermes',
  prada: 'Prada',
};

const REGIONS = [
  { marketplace: 'UK', cupid: 'CUPID-I', label: 'United Kingdom' },
  { marketplace: 'US', cupid: 'CUPID-II', label: 'United States' },
  { marketplace: 'DE', cupid: 'CUPID-III', label: 'Germany' },
  { marketplace: 'WORLDWIDE', cupid: 'CUPID-IV', label: 'Worldwide' },
] as const;

function formatPrice(item: Listing) {
  const amount = Number(item.priceValue);
  const currency = String(item.priceCurrency ?? '').toUpperCase();
  if (!item.priceValue || !Number.isFinite(amount)) return 'Price unavailable';
  if (!/^[A-Z]{3}$/.test(currency)) return currency + ' ' + amount.toLocaleString('en-US');
  try {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency,
      maximumFractionDigits: 2,
    }).format(amount);
  } catch {
    return currency + ' ' + amount.toLocaleString('en-US');
  }
}

function formatDate(value?: string | null) {
  if (!value) return 'Unknown';
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? 'Unknown'
    : date.toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' });
}

function saleType(options?: string[]) {
  if (!options?.length) return 'Unknown';
  return options
    .map((option) => option.replace(/_/g, ' ').toLowerCase())
    .map((option) => option.replace(/\b\w/g, (letter) => letter.toUpperCase()))
    .join(' + ');
}

export default function ListingsPage() {
  const [feed, setFeed] = useState<Feed | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [marketplace, setMarketplace] = useState('ALL');
  const [selectedCategory, setSelectedCategory] = useState('ALL');
  const [typeFilter, setTypeFilter] = useState('ALL');
  const hasLoaded = useRef(false);
  const [dialogueHistory, setDialogueHistory] = useState<Map<string, string | null>>(() => new Map());

  const loadPool = useCallback(async () => {
    if (hasLoaded.current) setRefreshing(true);
    else setLoading(true);
    try {
      const response = await fetch('/api/recommendations', { cache: 'no-store' });
      const data = (await response.json()) as Feed;
      if (!response.ok) throw new Error(data.error || 'Could not load the CUPID dialogue pool.');
      setFeed(data);
      const dialogueItemIds = (data.categories ?? []).flatMap((category) =>
        (category.dialogueItems ?? []).map((item) => item.id)
      );
      try {
        setDialogueHistory(await loadDialogueHistory(dialogueItemIds));
      } catch (historyError) {
        console.error('Could not load shared dialogue history for listings.', historyError);
      }
      setError(null);
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : 'Could not load the CUPID dialogue pool.');
    } finally {
      hasLoaded.current = true;
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    document.title = 'Listings · Venus of Benin';
    void loadPool();
    const timer = window.setInterval(() => void loadPool(), 5 * 60 * 1000);
    return () => window.clearInterval(timer);
  }, [loadPool]);

  const categories = feed?.categories ?? [];
  const category = selectedCategory === 'ALL'
    ? null
    : categories.find((entry) => entry.code === selectedCategory) ?? null;
  const allItems = useMemo(
    () => categories.flatMap((entry) => (entry.dialogueItems ?? []).map((item) => ({
      ...item,
      categoryCode: entry.code,
    }))),
    [categories]
  );
  const items = selectedCategory === 'ALL'
    ? allItems
    : allItems.filter((item) => item.categoryCode === selectedCategory);
  const recommendations = useMemo(
    () => new Map<string, number>(categories.flatMap((entry) => (entry.recommendations ?? []).map((recommendation) => [
      recommendation.item.id,
      recommendation.score,
    ] as const))),
    [categories]
  );
  const scopedRecommendationCount = categories
    .filter((entry) => selectedCategory === 'ALL' || entry.code === selectedCategory)
    .reduce((total, entry) => total + (entry.recommendations?.length ?? 0), 0);
  const observedTimes = categories
    .map((entry) => entry.observedAt)
    .filter((value): value is string => Boolean(value))
    .sort();
  const latestObservedAt = category?.observedAt ?? observedTimes[observedTimes.length - 1] ?? null;

  const filteredItems = useMemo(() => {
    const normalizedSearch = search.trim().toLocaleLowerCase();
    return items.filter((item) => {
      if (marketplace !== 'ALL' && item.marketplace !== marketplace) return false;
      if (typeFilter !== 'ALL' && !(item.buyingOptions ?? []).includes(typeFilter)) return false;
      if (!normalizedSearch) return true;
      const searchable = [
        item.title,
        item.marketplace,
        item.condition,
        item.seller?.username,
        item.itemLocation?.city,
        item.itemLocation?.country,
      ].filter(Boolean).join(' ').toLocaleLowerCase();
      return searchable.includes(normalizedSearch);
    });
  }, [items, marketplace, search, typeFilter]);

  return (
    <main className="min-h-screen bg-[#eaebde] px-4 py-7 font-google-sans-code text-sm uppercase text-[rgb(55_65_81)] md:px-8 md:py-10">
      <div className="w-full">
          <header className="mb-6 border-b border-gray-400 pb-5">
            <nav className="mb-6">
              <Link href="/desire" className="border border-gray-400 px-3 py-2 text-xs tracking-wide hover:bg-[rgb(55_65_81)] hover:text-[#eaebde]">
                ← Desire Index
              </Link>
            </nav>
            <p className="text-[10px] tracking-[0.18em] text-gray-600">VENUS OF BENIN · /LISTINGS</p>
            <div className="mt-2 flex flex-wrap items-end justify-between gap-5">
              <div>
                <h1 className="font-google-sans-code text-3xl tracking-tight md:text-5xl">CUPID Listings</h1>
                <p className="mt-2 max-w-3xl normal-case text-xs leading-6 text-gray-600 md:text-sm">
                  The dialogue pool: archived Benin Bronze and watched designer listings the CUPIDs can discuss.
                  Ranked Benin recommendations are highlighted separately.
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <Link href="/wants" className="border border-gray-400 px-3 py-2 text-xs tracking-wide hover:bg-[rgb(55_65_81)] hover:text-[#eaebde]">
                  Daily Venus decisions
                </Link>
                <button
                  type="button"
                  onClick={() => void loadPool()}
                  disabled={refreshing || loading}
                  className="border border-gray-400 px-3 py-2 text-xs tracking-wide hover:bg-[rgb(55_65_81)] hover:text-[#eaebde] disabled:opacity-50"
                >
                  {refreshing ? 'Refreshing…' : 'Refresh'}
                </button>
              </div>
            </div>
          </header>

          <section className="mt-5 border border-gray-400 bg-white/20 p-4 md:p-6" aria-label="Dialogue listing pool">
            <div className="grid gap-3 sm:grid-cols-3">
              <div className="border border-gray-400 bg-white/20 p-3">
                <p className="text-[10px] uppercase tracking-widest text-gray-600">Dialogue listings</p>
                <p className="mt-2 text-2xl font-bold">{items.length}</p>
              </div>
              <div className="border border-gray-400 bg-white/20 p-3">
                <p className="text-[10px] tracking-widest text-gray-600">Ranked recommendations</p>
                <p className="mt-1 text-2xl font-bold">{scopedRecommendationCount}</p>
              </div>
              <div className="border border-gray-400 bg-white/20 p-3">
                <p className="text-[10px] tracking-widest text-gray-600">Archive window</p>
                <p className="mt-2 text-sm font-bold">
                  {selectedCategory === 'ALL' ? 'Recent category snapshots' : category?.isFallback ? 'Older fallback sample' : 'Recent six-hour sample'}
                </p>
                {latestObservedAt ? (
                  <p className="mt-1 normal-case text-[10px] text-gray-600">
                    Data as of {new Date(latestObservedAt).toLocaleString()}
                  </p>
                ) : null}
              </div>
            </div>

            <p className="mt-4 max-w-5xl normal-case text-xs leading-5 text-gray-600">
              Benin entries are title-filtered search matches, not claims about an object’s date, provenance, or authenticity. Designer entries are filtered by brand title and the current price threshold.
            </p>

            <div className="mt-5 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
              <label className="flex-1">
                <span className="sr-only">Search the dialogue listings</span>
                <input
                  type="search"
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder="Search titles, sellers, condition, or location"
                  className="w-full border border-gray-400 bg-[#eaebde] px-3 py-2 text-sm normal-case text-[rgb(55_65_81)] placeholder:text-gray-500 focus:border-gray-600 focus:outline-none"
                />
              </label>
              <label className="text-xs uppercase">
                <span className="sr-only">Filter by category</span>
                <select
                  value={selectedCategory}
                  onChange={(event) => setSelectedCategory(event.target.value)}
                  className="h-full min-h-10 border border-gray-400 bg-[#eaebde] px-3 py-2 text-[10px] uppercase text-[rgb(55_65_81)]"
                >
                  {CATEGORY_OPTIONS.map((option) => (
                    <option key={option.code} value={option.code}>{option.label}</option>
                  ))}
                </select>
              </label>
              <div className="flex flex-wrap gap-2" aria-label="Filter by listing type">
                {[
                  { value: 'ALL', label: 'All types' },
                  { value: 'AUCTION', label: 'Auction' },
                  { value: 'FIXED_PRICE', label: 'Fixed price' },
                ].map((option) => (
                  <button
                    key={option.value}
                    type="button"
                    aria-pressed={typeFilter === option.value}
                    onClick={() => setTypeFilter(option.value)}
                    className="border border-gray-400 px-3 py-2 text-[10px] uppercase"
                    style={{
                      backgroundColor: typeFilter === option.value ? '#374151' : 'transparent',
                      color: typeFilter === option.value ? '#eaebde' : '#374151',
                    }}
                  >
                    {option.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="mt-4 flex flex-wrap gap-2" aria-label="Filter by marketplace">
              <button
                type="button"
                aria-pressed={marketplace === 'ALL'}
                onClick={() => setMarketplace('ALL')}
                className="border border-gray-400 px-3 py-2 text-[10px] uppercase"
                style={{
                  backgroundColor: marketplace === 'ALL' ? '#374151' : 'transparent',
                  color: marketplace === 'ALL' ? '#eaebde' : '#374151',
                }}
              >
                All marketplaces ({items.length})
              </button>
              {REGIONS.map((region) => {
                const count = items.filter((item) => item.marketplace === region.marketplace).length;
                return (
                  <button
                    key={region.marketplace}
                    type="button"
                    aria-pressed={marketplace === region.marketplace}
                    onClick={() => setMarketplace(region.marketplace)}
                    className="border border-gray-400 px-3 py-2 text-[10px] uppercase"
                    style={{
                      backgroundColor: marketplace === region.marketplace ? '#374151' : 'transparent',
                      color: marketplace === region.marketplace ? '#eaebde' : '#374151',
                    }}
                  >
                    {region.marketplace} · {region.label} ({count})
                  </button>
                );
              })}
            </div>

            <div className="mt-4 flex flex-wrap items-center justify-between gap-2 normal-case text-xs text-gray-600">
              <p>Showing {filteredItems.length} of {items.length} dialogue listings.</p>
              <p>{loading ? 'Loading dialogue pool…' : error ? 'Pool unavailable' : 'CUPID-I LVMH · CUPID-II Gucci · CUPID-III Hermes · CUPID-IV Prada'}</p>
            </div>

            {error ? (
              <p className="mt-4 border border-red-700 p-3 text-sm normal-case text-red-700" role="alert">
                {error}
              </p>
            ) : null}

            <div className="mt-3 overflow-x-auto">
              <table className="w-full min-w-[1050px] border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-gray-400 text-[10px] uppercase">
                    <th scope="col" className="px-3 py-3">CUPID / MARKET</th>
                    <th scope="col" className="px-3 py-3">EBAY LISTING</th>
                    <th scope="col" className="px-3 py-3" title="Recorded when a session first selects the listing for dialogue, before speech begins.">FIRST SEEN IN DIALOGUE</th>
                    <th scope="col" className="px-3 py-3">PRICE</th>
                    <th scope="col" className="px-3 py-3">LISTING TYPE</th>
                    <th scope="col" className="px-3 py-3">CONDITION</th>
                    <th scope="col" className="px-3 py-3">SELLER</th>
                    <th scope="col" className="px-3 py-3">LISTED</th>
                    <th scope="col" className="px-3 py-3">RANK</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredItems.map((item) => {
                    const region = REGIONS.find((entry) => entry.marketplace === item.marketplace);
                    const cupid = item.categoryCode === 'benin'
                      ? region?.cupid ?? 'CUPID-IV'
                      : CATEGORY_CUPIDS[item.categoryCode ?? ''] ?? 'CUPID-IV';
                    const sourceLabel = item.categoryCode === 'benin'
                      ? region?.label ?? item.marketplace ?? 'Unknown market'
                      : `${CATEGORY_LABELS[item.categoryCode ?? ''] ?? item.categoryCode} · ${item.marketplace ?? 'All markets'}`;
                    const score = recommendations.get(item.id);
                    const alreadyUsed = dialogueHistory.has(item.id);
                    const dialogueTimestamp = dialogueHistory.get(item.id);
                    const seller = item.seller?.username || 'Unknown';
                    const sellerFeedback = item.seller?.feedbackPercentage
                      ? ' · ' + item.seller.feedbackPercentage + '%'
                      : '';
                    const sellerReviews = item.seller?.feedbackScore != null
                      ? ' · ' + Number(item.seller.feedbackScore).toLocaleString() + ' reviews'
                      : '';
                    return (
                      <tr
                        key={item.id}
                        className={`border-b border-gray-300 align-top ${alreadyUsed ? 'border-[#11b981]/50' : 'hover:bg-white/40'}`}
                        style={alreadyUsed ? { color: '#11b981', backgroundColor: 'rgba(17, 185, 129, 0.08)' } : undefined}
                      >
                        <td className="whitespace-nowrap px-3 py-3">
                          <span className="block font-bold">{cupid}</span>
                          <span className="block normal-case text-gray-600">{sourceLabel}</span>
                        </td>
                        <td className="max-w-[32rem] px-3 py-3 normal-case">
                          {item.itemWebUrl ? (
                            <a
                              href={item.itemWebUrl}
                              target="_blank"
                              rel="noreferrer"
                              className="underline decoration-current/60 underline-offset-2"
                            >
                              {item.title}
                            </a>
                          ) : item.title}
                          {alreadyUsed ? (
                            <span className="ml-2 inline-block border border-[#11b981] px-1 py-0.5 align-middle text-[9px] font-bold tracking-wide text-[#11b981]">
                              ALREADY IN DIALOGUE
                            </span>
                          ) : null}
                          {item.itemLocation?.country ? (
                            <span className="mt-1 block text-[10px] text-gray-600">
                              {item.itemLocation.city ? item.itemLocation.city + ', ' : ''}{item.itemLocation.country}
                            </span>
                          ) : null}
                        </td>
                        <td className="px-3 py-3 normal-case">
                          {dialogueTimestamp ? (
                            <time dateTime={dialogueTimestamp} className="block min-w-44">
                              {new Date(dialogueTimestamp).toLocaleString(undefined, {
                                year: 'numeric', month: 'short', day: 'numeric', hour: 'numeric',
                                minute: '2-digit', second: '2-digit', timeZoneName: 'short',
                              })}
                            </time>
                          ) : alreadyUsed ? 'Timestamp unavailable' : 'Not yet used'}
                        </td>
                        <td className="whitespace-nowrap px-3 py-3">{formatPrice(item)}</td>
                        <td className="whitespace-nowrap px-3 py-3 normal-case">{saleType(item.buyingOptions)}</td>
                        <td className="max-w-48 px-3 py-3 normal-case">{item.condition || 'Unknown'}</td>
                        <td className="max-w-56 px-3 py-3 normal-case">
                          <span className="block">{seller}{sellerFeedback}{sellerReviews}</span>
                        </td>
                        <td className="whitespace-nowrap px-3 py-3 normal-case">{formatDate(item.itemCreationDate)}</td>
                        <td className="whitespace-nowrap px-3 py-3">
                          {score == null ? (
                            <span className="opacity-50">—</span>
                          ) : (
                            <span className="font-bold" style={{ color: '#11b981' }}>
                              {score}/100
                            </span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                  {!loading && !error && filteredItems.length === 0 ? (
                    <tr>
                      <td colSpan={9} className="px-3 py-8 text-center normal-case">
                        {items.length ? 'No listings match these filters.' : 'No eligible listings in the current dialogue pool.'}
                      </td>
                    </tr>
                  ) : null}
                </tbody>
              </table>
            </div>
          </section>
      </div>
    </main>
  );
}
