'use client';

import Image from 'next/image';
import Link from 'next/link';
import RecommendationPanel from '@/components/desire/RecommendationPanel';
import { checkDialogueHistory } from '@/lib/dialogue-history-client';
import { FormEvent, useEffect, useMemo, useState } from 'react';

type SearchItem = {
  id: string;
  title: string;
  priceValue: string | null;
  priceCurrency: string | null;
  imageUrl: string | null;
  itemWebUrl: string | null;
  condition: string | null;
};

type SearchResponse = {
  items?: SearchItem[];
  error?: string;
  pagination?: {
    total: number;
    limit: number;
    offset: number;
    nextOffset: number | null;
    previousOffset: number | null;
  };
};

type ArchiveItem = SearchItem & {
  itemCreationDate: string | null;
  buyingOptions?: string[];
  seller?: {
    username: string | null;
    feedbackPercentage: string | null;
    feedbackScore: number | null;
    sellerAccountType: string | null;
  } | null;
  topRatedBuyingExperience?: boolean | null;
  authentication?: {
    qualifiedPrograms?: string[];
    authenticityVerification?: unknown | null;
    addOnServices?: unknown[];
  } | null;
};

type ArchiveCategory = {
  code: 'lvmh' | 'gucci' | 'hermes' | 'benin';
  observedAt: string | null;
  items: ArchiveItem[];
  changes: Array<{
    kind: 'newlyObserved' | 'askingPriceChanged';
    item: ArchiveItem;
    previousPriceValue?: string | null;
  }>;
};

type ArchiveResponse = {
  categories?: ArchiveCategory[];
  error?: string;
};

type CartTableItem = {
  id: string;
  title: string;
  category: ArchiveCategory['code'];
  addedBy: string;
  cupidRating: number | null;
  savedAt: string;
  itemWebUrl: string | null;
};

const ARCHIVE_NAMES: Record<ArchiveCategory['code'], string> = {
  lvmh: 'Legacy saved listings',
  gucci: 'Legacy saved listings',
  hermes: 'Legacy saved listings',
  benin: 'Benin Bronze',
};

const RESULTS_PER_PAGE = 24;

function displayProductTitle(title: string) {
  return title;
}

function formatPrice(priceValue: string | null, priceCurrency: string | null) {
  if (!priceValue || !priceCurrency) {
    return 'Price unavailable';
  }

  if (priceCurrency === 'USD') {
    return `${priceValue}`;
  }

  return `${priceCurrency} ${priceValue}`;
}

function PenIcon() {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width="14"
      height="14"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M12 20h9" />
      <path d="M16.5 3.5a2.12 2.12 0 1 1 3 3L7 19l-4 1 1-4Z" />
    </svg>
  );
}

function CheckIcon() {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width="14"
      height="14"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M20 6 9 17l-5-5" />
    </svg>
  );
}

export default function DesireIndexPage() {
  const [query, setQuery] = useState('');
  const [activeQuery, setActiveQuery] = useState('');
  const [searchResults, setSearchResults] = useState<SearchItem[]>([]);
  const [indexItems, setIndexItems] = useState<SearchItem[]>([]);
  const [totalResults, setTotalResults] = useState(0);
  const [offset, setOffset] = useState(0);
  const [loading, setLoading] = useState(false);
  const [indexLoading, setIndexLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [editingItemId, setEditingItemId] = useState<string | null>(null);
  const [draftTitle, setDraftTitle] = useState('');
  const [archiveCategories, setArchiveCategories] = useState<ArchiveCategory[]>([]);
  const [archiveLoading, setArchiveLoading] = useState(true);
  const [archiveError, setArchiveError] = useState<string | null>(null);
  const [seenDialogueItemIds, setSeenDialogueItemIds] = useState<Set<string>>(() => new Set());
  const [cartItems, setCartItems] = useState<CartTableItem[]>([]);
  const [cartLoading, setCartLoading] = useState(true);
  const [cartError, setCartError] = useState<string | null>(null);
  const [removingCartItemId, setRemovingCartItemId] = useState<string | null>(null);

  const refreshSeenDialogueItemIds = async (itemIds: string[]) => {
    try {
      const seen = await checkDialogueHistory(itemIds);
      setSeenDialogueItemIds((current) => new Set([...current, ...seen]));
    } catch (historyError) {
      console.error('Could not load shared dialogue history for the Desire page.', historyError);
    }
  };

  const loadArchive = async () => {
    try {
      const response = await fetch('/api/ebay/archive', { cache: 'no-store' });
      const data = (await response.json()) as ArchiveResponse;
      if (!response.ok) throw new Error(data.error || 'Could not load hourly observations.');
      const nextCategories = data.categories ?? [];
      setArchiveCategories(nextCategories);
      void refreshSeenDialogueItemIds(nextCategories.flatMap((category) => [
        ...category.items.map((item) => item.id),
        ...category.changes.map((change) => change.item.id),
      ]));
      setArchiveError(null);
    } catch (loadError) {
      setArchiveError(
        loadError instanceof Error ? loadError.message : 'Could not load hourly observations.'
      );
    } finally {
      setArchiveLoading(false);
    }
  };

  useEffect(() => {
    void loadArchive();
    const timer = window.setInterval(() => void loadArchive(), 5 * 60 * 1000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    let cancelled = false;
    const fetchCartItems = async () => {
      try {
        const response = await fetch('/api/venus-cart?history=all', { cache: 'no-store' });
        const data = (await response.json()) as { items?: CartTableItem[]; error?: string };
        if (!response.ok) throw new Error(data.error || 'Could not load Venus’s cart.');
        if (!cancelled) {
          setCartItems(data.items ?? []);
          setCartError(null);
        }
      } catch (loadError) {
        if (!cancelled) {
          setCartError(loadError instanceof Error ? loadError.message : 'Could not load Venus’s cart.');
        }
      } finally {
        if (!cancelled) setCartLoading(false);
      }
    };
    void fetchCartItems();
    return () => { cancelled = true; };
  }, []);


  useEffect(() => {
    const fetchIndexItems = async () => {
      try {
        const response = await fetch('/api/desire-index');
        const data = (await response.json()) as { items?: SearchItem[]; error?: string };

        if (!response.ok) {
          throw new Error(data.error || 'Failed to load desire index items.');
        }

        const items = data.items ?? [];
        setIndexItems(items);
        void refreshSeenDialogueItemIds(items.map((item) => item.id));
      } catch (loadError) {
        const message =
          loadError instanceof Error ? loadError.message : 'Could not load the saved desire index.';
        setError(message);
      } finally {
        setIndexLoading(false);
      }
    };

    void fetchIndexItems();
  }, []);

  const indexedIds = useMemo(() => new Set(indexItems.map((item) => item.id)), [indexItems]);
  const cartItemIds = useMemo(() => new Set(cartItems.map((item) => item.id)), [cartItems]);
  const currentPage = useMemo(() => Math.floor(offset / RESULTS_PER_PAGE) + 1, [offset]);
  const totalPages = useMemo(
    () => (totalResults > 0 ? Math.ceil(totalResults / RESULTS_PER_PAGE) : 0),
    [totalResults]
  );

  const runSearch = async (queryToSearch: string, nextOffset = 0) => {
    const trimmed = queryToSearch.trim();

    if (!trimmed) {
      setError('Type an item to search on eBay.');
      return;
    }

    setError(null);
    setLoading(true);

    try {
      const response = await fetch(
        `/api/ebay/search?q=${encodeURIComponent(trimmed)}&limit=${RESULTS_PER_PAGE}&offset=${nextOffset}`
      );
      const data = (await response.json()) as SearchResponse;

      if (!response.ok) {
        throw new Error(data.error || 'Search request failed.');
      }

      const items = data.items ?? [];
      setSearchResults(items);
      void refreshSeenDialogueItemIds(items.map((item) => item.id));
      setTotalResults(data.pagination?.total ?? 0);
      setOffset(data.pagination?.offset ?? nextOffset);
      setActiveQuery(trimmed);
    } catch (searchError) {
      const message =
        searchError instanceof Error
          ? searchError.message
          : 'Something went wrong while searching eBay.';
      setError(message);
      setSearchResults([]);
      setTotalResults(0);
    } finally {
      setLoading(false);
    }
  };

  const onSearch = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    await runSearch(query, 0);
  };

  const onPreviousPage = async () => {
    if (loading || offset === 0 || !activeQuery) {
      return;
    }

    const nextOffset = Math.max(0, offset - RESULTS_PER_PAGE);
    await runSearch(activeQuery, nextOffset);
  };

  const onNextPage = async () => {
    if (loading || !activeQuery || searchResults.length === 0) {
      return;
    }

    const nextOffset = offset + RESULTS_PER_PAGE;
    if (nextOffset >= totalResults) {
      return;
    }

    await runSearch(activeQuery, nextOffset);
  };

  const addToIndex = async (item: SearchItem) => {
    if (indexedIds.has(item.id)) {
      return;
    }

    const previousItems = indexItems;
    setError(null);
    setIndexItems((current) => [item, ...current]);

    try {
      const response = await fetch('/api/desire-index', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ item }),
      });
      const data = (await response.json()) as { error?: string };

      if (!response.ok) {
        throw new Error(data.error || 'Failed to save item.');
      }
    } catch (saveError) {
      const message = saveError instanceof Error ? saveError.message : 'Failed to save item.';
      setError(message);
      setIndexItems(previousItems);
    }
  };

  const removeFromIndex = async (itemId: string) => {
    const previousItems = indexItems;
    setError(null);
    setIndexItems((current) => current.filter((item) => item.id !== itemId));

    try {
      const response = await fetch(`/api/desire-index?id=${encodeURIComponent(itemId)}`, {
        method: 'DELETE',
      });
      const data = (await response.json()) as { error?: string };

      if (!response.ok) {
        throw new Error(data.error || 'Failed to remove item.');
      }
    } catch (deleteError) {
      const message = deleteError instanceof Error ? deleteError.message : 'Failed to remove item.';
      setError(message);
      setIndexItems(previousItems);
    }
  };

  const updateIndexTitle = async (itemId: string, nextTitle: string) => {
    const previousItems = indexItems;
    setIndexItems((current) =>
      current.map((item) => (item.id === itemId ? { ...item, title: nextTitle } : item))
    );

    try {
      const response = await fetch('/api/desire-index', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ itemId, title: nextTitle }),
      });
      const data = (await response.json()) as { error?: string };

      if (!response.ok) {
        throw new Error(data.error || 'Failed to update item title.');
      }
      return true;
    } catch (updateError) {
      const message =
        updateError instanceof Error ? updateError.message : 'Failed to update item title.';
      setError(message);
      setIndexItems(previousItems);
      return false;
    }
  };

  const removeCartItem = async (itemId: string) => {
    setRemovingCartItemId(itemId);
    setCartError(null);
    try {
      const response = await fetch(`/api/venus-cart?id=${encodeURIComponent(itemId)}`, {
        method: 'DELETE',
      });
      const data = (await response.json()) as { error?: string };
      if (!response.ok) throw new Error(data.error || 'Could not remove the cart item.');
      setCartItems((current) => current.filter((item) => item.id !== itemId));
    } catch (removeError) {
      setCartError(removeError instanceof Error ? removeError.message : 'Could not remove the cart item.');
    } finally {
      setRemovingCartItemId(null);
    }
  };

  return (
    <main className="min-h-screen bg-[#eaebde] px-6 py-10 font-google-sans-code text-sm uppercase text-[rgb(55_65_81)]">
      <div className="mx-auto w-full max-w-6xl">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <h1 className="tracking-wide">Venus of Benin: Desire Index</h1>
          <Link
            href="/wants"
            className="border border-gray-400 px-3 py-2 text-xs uppercase tracking-wide hover:bg-[rgb(55_65_81)] hover:text-[#eaebde]"
          >
            Venus approval / reject
          </Link>
        </div>

        <RecommendationPanel
          categories={archiveCategories}
          loading={archiveLoading}
          archiveError={archiveError}
          seenDialogueItemIds={seenDialogueItemIds}
          cartItemIds={cartItemIds}
        />

        <section className="mt-8 border border-gray-400 p-4 md:p-6" aria-label="Hourly eBay observations">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base tracking-wide">Hourly eBay observations</h2>
              <p className="mt-1 normal-case text-xs">
                A shared, recent sample for the CUPIDs. Times show when listings were observed.
              </p>
            </div>
            <button
              type="button"
              onClick={() => void loadArchive()}
              className="border border-gray-400 px-3 py-2 text-xs hover:bg-[rgb(55_65_81)] hover:text-[#eaebde]"
            >
              Refresh view
            </button>
          </div>
          {archiveLoading ? <p className="mt-5">Loading observations…</p> : null}
          {archiveError ? (
            <p className="mt-5 normal-case text-red-700" role="status">{archiveError}</p>
          ) : null}
          {!archiveLoading && !archiveError && archiveCategories.every((category) => !category.observedAt) ? (
            <p className="mt-5 normal-case">
              No observations yet. The first scheduled or manual archive run will populate this view.
            </p>
          ) : null}
          <div className="mt-5 grid gap-3 md:grid-cols-2">
            {archiveCategories.map((category) => (
              <article key={category.code} className="border border-gray-400 p-4">
                <h3 className="text-sm tracking-wide">{ARCHIVE_NAMES[category.code]}</h3>
                <p className="mt-1 normal-case text-xs">
                  {category.observedAt
                    ? `Observed ${new Date(category.observedAt).toLocaleString()}`
                    : 'Awaiting first observation'}
                </p>
                {category.observedAt ? (
                  <>
                    <p className="mt-3 normal-case text-xs">
                      {category.changes.length
                        ? `${category.changes.length} changes in the recent sample`
                        : 'No comparison changes available yet'}
                    </p>
                    <ul className="mt-2 space-y-2 normal-case">
                      {(category.changes.length
                        ? category.changes.slice(0, 3)
                        : category.items.slice(0, 3).map((item) => ({ kind: 'sample' as const, item }))
                      ).map((entry) => {
                        const alreadyUsed = seenDialogueItemIds.has(entry.item.id);
                        return (
                        <li
                          key={`${entry.kind}-${entry.item.id}`}
                          className={`text-xs ${alreadyUsed ? 'font-semibold text-[#11b981]' : ''}`}
                        >
                          <span className="font-semibold">
                            {entry.kind === 'askingPriceChanged'
                              ? 'Asking price changed · '
                              : entry.kind === 'newlyObserved'
                                ? 'Newly observed · '
                                : 'In sample · '}
                          </span>
                          {entry.item.itemWebUrl ? (
                            <a
                              href={entry.item.itemWebUrl}
                              target="_blank"
                              rel="noreferrer"
                              className="underline underline-offset-2"
                            >
                              {displayProductTitle(entry.item.title)}
                            </a>
                          ) : displayProductTitle(entry.item.title)}
                          {alreadyUsed ? <span className="ml-2 border border-[#11b981] px-1 py-0.5 text-[9px] font-bold uppercase">Already in dialogue</span> : null}
                          {' · '}{formatPrice(entry.item.priceValue, entry.item.priceCurrency)}
                        </li>
                        );
                      })}
                    </ul>
                  </>
                ) : null}
              </article>
            ))}
          </div>
        </section>

    

        <section className="mt-6 border border-gray-400 p-4 md:p-6" aria-label="Venus shared cart items">
          <div className="flex flex-wrap items-baseline justify-between gap-3">
            <h2 className="text-base tracking-wide">Venus’s saved cart</h2>
            <p className="normal-case text-xs">{cartItems.length} saved {cartItems.length === 1 ? 'listing' : 'listings'}</p>
          </div>
          {cartLoading ? <p className="mt-4 normal-case text-xs">Loading cart…</p> : null}
          {cartError ? <p className="mt-4 normal-case text-xs text-red-700" role="status">{cartError}</p> : null}
          {!cartLoading && !cartError && cartItems.length === 0 ? (
            <p className="mt-4 normal-case text-xs">The shared cart is empty.</p>
          ) : null}
          {!cartLoading && cartItems.length > 0 ? (
            <div className="mt-4 overflow-x-auto">
              <table className="w-full border-collapse text-left normal-case text-xs" aria-label="Saved Venus cart listings">
                <thead>
                  <tr className="border-b border-gray-400 text-left uppercase">
                    <th scope="col" className="px-3 py-2">CUPID</th>
                    <th scope="col" className="px-3 py-2">CUPID Rating</th>
                    <th scope="col" className="px-3 py-2">Saved</th>
                    <th scope="col" className="px-3 py-2">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {cartItems.map((item) => (
                    <tr key={item.id} className="border-b border-gray-400 align-top">
                      <td className="whitespace-nowrap px-3 py-3">{item.addedBy}</td>
                      <td className="whitespace-nowrap px-3 py-3">{item.cupidRating == null ? '—' : `${Math.round(item.cupidRating)} / 100`}</td>
                      <td className="whitespace-nowrap px-3 py-3">{new Date(item.savedAt).toLocaleString()}</td>
                      <td className="px-3 py-3">
                        <button
                          type="button"
                          onClick={() => void removeCartItem(item.id)}
                          disabled={removingCartItemId === item.id}
                          className="border border-gray-400 px-2 py-1 uppercase hover:border-red-600 hover:text-red-600 disabled:cursor-wait disabled:opacity-50"
                          aria-label={`Remove ${item.addedBy} cart recommendation`}
                        >
                          {removingCartItemId === item.id ? 'Removing…' : 'Remove'}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : null}
        </section>

        <form onSubmit={onSearch} className="mt-6 flex gap-3">
          <input
            type="text"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="SEARCH BENIN BRONZE ON EBAY"
            className="w-full border border-gray-400 bg-[#eaebde] px-4 py-3 text-sm text-[rgb(55_65_81)] outline-none ring-0 placeholder:text-[rgb(55_65_81)]/70 focus:border-gray-400"
          />
          <button
            type="submit"
            className="border border-gray-400 px-5 py-3 text-sm uppercase tracking-wide hover:bg-[rgb(55_65_81)] hover:text-[#eaebde]"
          >
            {loading ? 'Searching…' : 'Search'}
          </button>
        </form>

        {error ? <p className="mt-3 text-sm text-[#ff8b8b]">{error}</p> : null}

        <section >
          <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
            {activeQuery ? (
              <div className="text-sm text-[rgb(55_65_81)]">
                Showing {offset + 1}-{Math.min(offset + searchResults.length, totalResults)} of {totalResults}
              </div>
            ) : null}
          </div>
          {searchResults.length === 0 ? (
            <p className=" text-sm text-[rgb(55_65_81)]"></p>
          ) : (
            <>
              <div className="mt-4 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                {searchResults.map((item) => (
                  <article
                    key={item.id}
                    className={`border p-4 ${seenDialogueItemIds.has(item.id) ? 'border-[#11b981] bg-[#11b981]/10' : 'border-gray-400 bg-[#eaebde]'}`}
                  >
                    {item.imageUrl ? (
                      <Image
                        src={item.imageUrl}
                        alt={displayProductTitle(item.title)}
                        width={400}
                        height={176}
                        className="h-44 w-full object-cover"
                        unoptimized
                      />
                    ) : (
                      <div className="flex h-44 w-full items-center justify-center bg-[#eaebde] text-sm text-[rgb(55_65_81)]">
                        No image available
                      </div>
                    )}
                    <h3 className={`mt-3 line-clamp-2 min-h-10 text-sm ${seenDialogueItemIds.has(item.id) ? 'text-[#11b981]' : ''}`}>{displayProductTitle(item.title)}</h3>
                    {seenDialogueItemIds.has(item.id) ? <p className="mt-1 text-[10px] font-bold uppercase text-[#11b981]">Already in dialogue</p> : null}
                    <p className="mt-2 text-sm text-[rgb(55_65_81)]">
                      {formatPrice(item.priceValue, item.priceCurrency)}
                    </p>
                    <p className="mt-1 text-sm text-[rgb(55_65_81)]">{item.condition ?? 'Condition unknown'}</p>
                    <div className="mt-4 flex items-center gap-3">
                      <button
                        type="button"
                        onClick={() => void addToIndex(item)}
                        disabled={indexedIds.has(item.id)}
                        className="border border-gray-400 px-1 text-sm uppercase tracking-wide disabled:cursor-not-allowed disabled:opacity-40"
                      >
                        {indexedIds.has(item.id) ? 'Added' : 'Add to Index'}
                      </button>
                      {item.itemWebUrl ? (
                        <a
                          href={item.itemWebUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="border border-gray-400 px-1 text-sm text-[rgb(55_65_81)] transition-colors duration-200 hover:border-emerald-600 hover:text-emerald-600"
                        >
                          View listing
                        </a>
                      ) : null}
                    </div>
                  </article>
                ))}
              </div>
              <div className="mt-5 flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => void onPreviousPage()}
                  disabled={loading || offset === 0}
                  className="border border-gray-400 px-3 py-2 text-sm uppercase tracking-wide disabled:cursor-not-allowed disabled:opacity-40"
                >
                  Previous
                </button>
                <span className="text-sm text-[rgb(55_65_81)]">
                  Page {currentPage}
                  {totalPages ? ` of ${totalPages}` : ''}
                </span>
                <button
                  type="button"
                  onClick={() => void onNextPage()}
                  disabled={loading || offset + RESULTS_PER_PAGE >= totalResults}
                  className="border border-gray-400 px-3 py-2 text-sm uppercase tracking-wide disabled:cursor-not-allowed disabled:opacity-40"
                >
                  Next
                </button>
              </div>
            </>
          )}
        </section>

        <section >
          {indexLoading ? (
            <p className="mt-3 text-sm text-[rgb(55_65_81)]">Loading saved items…</p>
          ) : indexItems.length === 0 ? (
            <p className="mt-3 text-sm text-[rgb(55_65_81)]">No items saved yet.</p>
          ) : (
            <div className="mt-4 space-y-3">
              {indexItems.map((item) => (
                <div
                  key={item.id}
                  className={`flex flex-col justify-between gap-3 border p-4 md:flex-row md:items-center ${seenDialogueItemIds.has(item.id) ? 'border-[#11b981] bg-[#11b981]/10' : 'border-gray-400 bg-[#eaebde]'}`}
                >
                  <div>
                    {editingItemId === item.id ? (
                      <div className="mt-1 flex w-full gap-2 md:w-[28rem]">
                        <input
                          type="text"
                          value={draftTitle}
                          onChange={(event) => setDraftTitle(event.target.value)}
                          className="w-full border border-gray-400 bg-[#eaebde] px-3 py-2 text-sm text-[rgb(55_65_81)] outline-none focus:border-gray-400"
                        />
                        <button
                          type="button"
                          onClick={async () => {
                            const nextTitle = draftTitle.trim();
                            if (!nextTitle) {
                              return;
                            }
                            const saved = await updateIndexTitle(item.id, nextTitle);
                            if (saved) {
                              setEditingItemId(null);
                              setDraftTitle('');
                            }
                          }}
                          className="px-3 py-2 text-[rgb(55_65_81)]"
                          aria-label={`Save title for ${displayProductTitle(item.title)}`}
                        >
                          <CheckIcon />
                        </button>
                      </div>
                    ) : (
                      <div className="mt-1 flex items-center gap-2">
                        <p className="text-sm text-[rgb(55_65_81)]">{displayProductTitle(item.title)}</p>
                        <button
                          type="button"
                          onClick={() => {
                            setEditingItemId(item.id);
                            setDraftTitle(item.title);
                          }}
                          className="p-2 text-[rgb(55_65_81)] transition-colors duration-200 hover:text-emerald-600"
                          aria-label={`Edit title for ${displayProductTitle(item.title)}`}
                        >
                          <PenIcon />
                        </button>
                      </div>
                    )}
                    {seenDialogueItemIds.has(item.id) ? <p className="mt-1 text-[10px] font-bold uppercase text-[#11b981]">Already in dialogue</p> : null}
                    <p className="mt-1 text-sm text-[rgb(55_65_81)]">
                      {formatPrice(item.priceValue, item.priceCurrency)}
                    </p>
                  </div>
                  <div className="flex items-center gap-3">
                    {item.itemWebUrl ? (
                      <a
                        href={item.itemWebUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="border border-gray-400 px-1 text-sm text-[rgb(55_65_81)] transition-colors duration-200 hover:border-emerald-600 hover:text-emerald-600"
                      >
                        Open eBay
                      </a>
                    ) : null}
                    <button
                      type="button"
                      onClick={() => void removeFromIndex(item.id)}
                      className="border border-gray-400 px-1 text-sm uppercase tracking-wide text-[rgb(55_65_81)] transition-colors duration-200 hover:border-red-600 hover:text-red-600"
                    >
                      Remove
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </main>
  );
}
