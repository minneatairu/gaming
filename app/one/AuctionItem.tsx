'use client';

import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { useAuctioneer } from '../auctioneer/useAuctioneer';
import s from '../auctioneer/catalogue.module.css';
import catalogue from '../auctioneer/items.json';

import { usd } from './funding';
import { proceedsUSD } from '../auctioneer/proceeds';

export const AuctionContext = createContext<typeof catalogue>([]);

export default function AuctionItem() {
  const [index, setIndex] = useState(0);
  const initial = useContext(AuctionContext);
  const [offset, setOffset] = useState(0);
  const items = useMemo(() => {
    if (!initial.length) return [];
    // Preserve the opening draw, then offer each remaining catalogue ID once.
    return [...new Map([...initial, ...catalogue].map(item => [item.price_id, item])).values()];
  }, [initial]);
  const { player, setPlaying, playing, active, captions, loading, error, read, stop } = useAuctioneer();
  useEffect(() => {
    function nextBatch(event: Event) {
      stop();
      const start = (event as CustomEvent<number>).detail;
      setOffset(start);
      setIndex(start);
    }
    window.addEventListener('auction-batch', nextBatch);
    return () => window.removeEventListener('auction-batch', nextBatch);
  }, [stop]);
  useEffect(() => {
    if (!active) return;
    window.addEventListener('venus-pause', stop);
    window.addEventListener('venus-info-modal-open', stop);
    return () => {
      window.removeEventListener('venus-pause', stop);
      window.removeEventListener('venus-info-modal-open', stop);
    };
  }, [active, stop]);
  if (!items.length) return null;
  const item = items[index];
  function move(step: number) {
    stop();
    const count = Math.min(initial.length, items.length - offset);
    setIndex(i => offset + (i - offset + step + count) % count);
  }

  return (
    <>
      <audio ref={player} onPlaying={() => setPlaying(true)}
        onWaiting={() => setPlaying(false)} onPause={() => setPlaying(false)} />
      {captions && playing && active === item.price_id && (
        <p className={s.subtitle} aria-live="polite">{item.object_name}</p>
      )}
      <aside className="auction-item"
        data-announcing={playing ? active : ''}
        data-pickups={JSON.stringify(items.map(item => ({
          id: item.price_id, name: item.object_name, price: item.price_display, amount: proceedsUSD(item),
        })))}
        aria-label="Auctioneer’s item">
        <div className="auction-nav">
          <span>Auctioneer’s item</span>
          <button type="button" aria-label={active ? 'Stop auctioneer' : 'Listen to this item'}
            title={active ? 'Stop' : 'Listen'} onClick={() => read(item.price_id)}>
            {loading ? '…' : <svg width="14" height="14" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
              <path d={active ? 'M2 2H14V14H2Z' : 'M3 1L15 8L3 15Z'} />
            </svg>}
          </button>
          <button type="button" aria-label="Previous item" onClick={() => move(-1)}>‹</button>
          <span>{index + 1} / {items.length}</span>
          <button type="button" aria-label="Next item" onClick={() => move(1)}>›</button>
        </div>
        <div aria-live="polite" aria-atomic="true">
          <strong>{item.object_name}</strong>
          <div className="auction-price"><span>{item.year}</span><span>{item.price_display}</span></div>
          {item.currency !== 'USD' && <div>USD proceeds · {usd(proceedsUSD(item))}</div>}
        </div>
        {error && <p role="alert">{error}</p>}
      </aside>
    </>
  );
}
