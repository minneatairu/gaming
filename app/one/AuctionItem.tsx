'use client';

import GameButton from '@/components/GameButton';
import { createContext, useContext, useEffect, useState } from 'react';
import { useAuctioneer } from '../auctioneer/useAuctioneer';
import s from '../auctioneer/catalogue.module.css';
import catalogue from '../auctioneer/items.json';

import { auctionPrice, pickup } from '../auctioneer/proceeds';

export const AuctionContext = createContext<typeof catalogue>([]);

export default function AuctionItem() {
  const [index, setIndex] = useState(0);
  const items = useContext(AuctionContext);
  const { player, setPlaying, playing, active, captions, loading, error, read, stop } = useAuctioneer();
  useEffect(() => {
    window.addEventListener('venus-pause', stop);
    window.addEventListener('venus-game-over', stop);
    window.addEventListener('venus-info-modal-open', stop);
    return () => {
      window.removeEventListener('venus-pause', stop);
      window.removeEventListener('venus-game-over', stop);
      window.removeEventListener('venus-info-modal-open', stop);
    };
  }, [stop]);
  if (!items.length) return null;
  const item = items[index];
  function move(step: number) {
    stop();
    setIndex(i => (i + step + items.length) % items.length);
  }

  return (
    <>
      <audio ref={player} onPlaying={() => setPlaying(true)}
        onWaiting={() => setPlaying(false)} onPause={() => setPlaying(false)} />
      {captions && playing && active === item.price_id && (
        <p data-auction-caption="" className={s.subtitle} aria-live="polite">{item.object_name}.</p>
      )}
      <aside className="auction-item"
        data-announcing={playing ? active : ''}
        data-pickups={JSON.stringify(items.map(pickup))}
        aria-label="Auctioneer’s item">
        <div className="auction-nav">
          <span>Auctioneer’s item</span>
          <GameButton size="icon" type="button" aria-label={active ? 'Stop auctioneer' : 'Listen to this item'}
            title={active ? 'Stop' : 'Listen'} onClick={() => read(item.price_id)}>
            {loading ? '…' : <svg width="14" height="14" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
              <path d={active ? 'M2 2H14V14H2Z' : 'M3 1L15 8L3 15Z'} />
            </svg>}
          </GameButton>
          <GameButton size="icon" type="button" aria-label="Previous item" onClick={() => move(-1)}>‹</GameButton>
          <span>{index + 1} / {items.length}</span>
          <GameButton size="icon" type="button" aria-label="Next item" onClick={() => move(1)}>›</GameButton>
        </div>
        <div aria-live="polite" aria-atomic="true">
          <strong>{item.object_name}</strong>
          <div className="auction-price"><span>{item.year}</span><span>{auctionPrice(item)}</span></div>
        </div>
        {error && <p role="alert">{error}</p>}
      </aside>
    </>
  );
}
