'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';

type VenusCartItem = {
  id: string;
  title?: string | null;
  imageUrl?: string | null;
  condition?: string | null;
  addedBy: string;
  cupidRating: number | null;
  savedAt?: string | null;
};

type CartAddedEvent = CustomEvent<VenusCartItem>;

function httpsUrl(value?: string | null): string | null {
  if (!value) return null;
  try {
    const url = new URL(value);
    return url.protocol === 'https:' ? url.href : null;
  } catch {
    return null;
  }
}

export default function VenusCart() {
  const [items, setItems] = useState<VenusCartItem[]>([]);
  const [open, setOpen] = useState(false);
  const [status, setStatus] = useState('Loading Venus’s shared cart…');
  const [resetAt, setResetAt] = useState<string | null>(null);
  const cartRef = useRef<HTMLDivElement>(null);
  const refreshRevision = useRef(0);
  const reducedMotion = useReducedMotion();
  const transition = { duration: reducedMotion ? 0 : 0.45, ease: [0.22, 1, 0.36, 1] as const };

  const refresh = useCallback(async () => {
    const revision = ++refreshRevision.current;
    try {
      const response = await fetch('/api/venus-cart?window=week', { cache: 'no-store' });
      if (!response.ok) throw new Error(`Cart request failed (${response.status}).`);
      const result = (await response.json()) as { items: VenusCartItem[]; resetAt?: string | null };
      if (revision !== refreshRevision.current) return;
      setItems(result.items ?? []);
      setResetAt(result.resetAt ?? null);
      setStatus('');
    } catch {
      if (revision !== refreshRevision.current) return;
      setResetAt(null);
      setStatus('Shared cart is currently unavailable.');
    }
  }, []);

  useEffect(() => {
    const refreshIfVisible = () => {
      if (!document.hidden) void refresh();
    };
    refreshIfVisible();
    const timer = window.setInterval(refreshIfVisible, 60_000);
    document.addEventListener('visibilitychange', refreshIfVisible);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', refreshIfVisible);
    };
  }, [refresh]);

  useEffect(() => {
    if (!open) return;
    const closeOnOutsidePointer = (event: PointerEvent) => {
      if (!cartRef.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener('pointerdown', closeOnOutsidePointer);
    return () => document.removeEventListener('pointerdown', closeOnOutsidePointer);
  }, [open]);

  useEffect(() => {
    if (!resetAt) return;
    const delay = Math.max(0, Date.parse(resetAt) - Date.now() + 250);
    const timer = window.setTimeout(() => void refresh(), delay);
    return () => window.clearTimeout(timer);
  }, [refresh, resetAt]);

  useEffect(() => {
    const onAdded = (event: Event) => {
      const item = (event as CartAddedEvent).detail;
      if (!item?.id) return;
      refreshRevision.current += 1;
      setItems((current) => [item, ...current.filter((saved) => saved.id !== item.id)]);
      setStatus('');
    };
    const onError = () => setStatus('A listing could not be saved. Check the connection and try again.');
    window.addEventListener('venus-cart-item-added', onAdded);
    window.addEventListener('venus-cart-save-error', onError);
    return () => {
      window.removeEventListener('venus-cart-item-added', onAdded);
      window.removeEventListener('venus-cart-save-error', onError);
    };
  }, []);

  const addedTime = (value?: string | null) => {
    if (!value || !Number.isFinite(Date.parse(value))) return null;
    const date = new Date(value);
    return {
      date: date.toLocaleDateString('en-US', { timeZone: 'America/New_York', month: 'short', day: 'numeric' }),
      time: date.toLocaleTimeString('en-US', { timeZone: 'America/New_York', hour: 'numeric', minute: '2-digit' }) + ' ET',
    };
  };

  const latestSavedAt = items.reduce((latest, item) => {
    const savedAt = Date.parse(item.savedAt ?? '');
    return Number.isFinite(savedAt) ? Math.max(latest, savedAt) : latest;
  }, -Infinity);
  const latestSavedDate = Number.isFinite(latestSavedAt)
    ? new Date(latestSavedAt).toLocaleDateString('en-US', {
        timeZone: 'America/New_York', weekday: 'long', month: 'short', day: 'numeric',
      })
    : null;

  const renderItem = (item: VenusCartItem) => {
    const added = addedTime(item.savedAt);
    const rating = item.cupidRating;
    const stars = rating != null && Number.isFinite(rating)
      ? Math.max(0, Math.min(5, Math.round(rating / 20)))
      : null;
    const imageUrl = httpsUrl(item.imageUrl);
    const title = item.title?.trim();
    const words = title?.split(/\s+/) ?? [];
    const displayTitle = words.length > 10 ? `${words.slice(0, 10).join(' ')}...` : title;

    return (
      <details className="venus-cart-item" key={item.id}>
        <summary className="venus-cart-item-title">
          <span className="venus-cart-item-cupid">{item.addedBy}</span>
          <span className="venus-cart-item-rating" role="img" aria-label={stars == null ? 'No CUPID rating yet' : `${stars} out of 5 stars`}>
            {'★'.repeat(stars ?? 0) + '☆'.repeat(5 - (stars ?? 0))}
          </span>
          <span className="venus-cart-item-summary-end">
            {added ? (
              <time className="venus-cart-item-added" dateTime={item.savedAt!} aria-label={`Added ${added.date} at ${added.time}`}>
                <span>{added.date}</span>
                <span>{added.time}</span>
              </time>
            ) : <span className="venus-cart-item-added">—</span>}
            <span className="venus-cart-item-chevron" aria-hidden="true" />
          </span>
        </summary>
        <div className="venus-cart-item-details">
          {imageUrl && <img className="bronze-listing-thumbnail" src={imageUrl} alt="" loading="lazy" />}
          <div className="venus-cart-item-description">
            <h3>{displayTitle || 'eBay listing'}</h3>
            {item.condition && <p>Condition {item.condition}</p>}
            {!title && !item.condition && !imageUrl && <p>Listing details are unavailable.</p>}
          </div>
        </div>
      </details>
    );
  };

  const toggle = () => {
    if (!open) void refresh();
    setOpen((value) => !value);
  };

  return (
    <div id="venus-cart" ref={cartRef}>
      <button
        className="venus-cart-trigger"
        type="button"
        aria-label={`Venus’s cart, ${items.length} saved listings`}
        aria-expanded={open}
        aria-controls="venus-cart-panel"
        onClick={toggle}
      >
        <svg className="venus-cart-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M16 10a4 4 0 0 1-8 0" />
          <path d="M3.103 6.034h17.794" />
          <path d="M3.4 5.467a2 2 0 0 0-.4 1.2V20a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6.667a2 2 0 0 0-.4-1.2l-2-2.667A2 2 0 0 0 17 2H7a2 2 0 0 0-1.6.8z" />
        </svg>
        {items.length > 0 && (
          <span className="venus-cart-count" aria-label={`${items.length} saved listings`}>{items.length}</span>
        )}
      </button>
      <AnimatePresence>
      {open && (
        <motion.section className="venus-cart-panel" id="venus-cart-panel" aria-label="Venus’s shared cart"
          key="wishlist"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={transition}
          aria-hidden={!open}
        >
          <div className="venus-cart-content">
            <h2 className="venus-cart-heading">{latestSavedDate ? `Wishlist · ${latestSavedDate}` : 'Wishlist'}</h2>
            {status ? <p className="venus-cart-status" role="status">{status}</p> : null}
            {!status && items.length === 0 ? (
              <p className="venus-cart-empty">No Benin Bronzes in the cart</p>
            ) : null}
            <div>{items.map(renderItem)}</div>
          </div>
        </motion.section>
      )}
      </AnimatePresence>
    </div>
  );
}
