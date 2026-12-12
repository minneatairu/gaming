'use client';

import { useState } from 'react';
import items from '../auctioneer/items.json';

export default function AuctionItem() {
  const [index, setIndex] = useState(0);
  const item = items[index];
  function move(step: number) {
    setIndex(i => (i + step + items.length) % items.length);
  }

  return (
    <aside className="auction-item" aria-label="Auctioneer’s item">
      <div className="auction-nav">
        <span>Auctioneer’s item</span>
        <button type="button" aria-label="Previous item" onClick={() => move(-1)}>‹</button>
        <span>{index + 1} / {items.length}</span>
        <button type="button" aria-label="Next item" onClick={() => move(1)}>›</button>
      </div>
      <div aria-live="polite" aria-atomic="true">
        <strong>{item.object_name}</strong>
        <div className="auction-price"><span>{item.year}</span><span>{item.price_display}</span></div>
      </div>
    </aside>
  );
}
