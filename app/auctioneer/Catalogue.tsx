'use client';

import GameButton from '@/components/GameButton';
import { useState } from 'react';
import items from './items.json';
import { createCatalogueRestitutionFmSelection } from '../one/restitutionFmBronzeSelection';
import { auctionPrice, auctionLine, hasPrice } from './proceeds';
import { useAuctioneer } from './useAuctioneer';
import s from './catalogue.module.css';

const categories = Array.from(new Set(items.map(item => item.price_category))).sort();
const label = (key: string) => key.replaceAll('_', ' ').replace(/^./, c => c.toUpperCase());

export default function Catalogue() {
  const [auction, setAuction] = useState<typeof items | null>(null);
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('');
  const [position, setPosition] = useState(0);
  const { player, setPlaying, playing, active, captions, loading, error, read, stop } =
    useAuctioneer(() => setPosition((position + 1) % playable.length));

  function showList(list: typeof items | null) {
    stop();
    setPosition(0);
    setCategory('');
    setQuery('');
    setAuction(list);
  }

  const source = auction ?? items;
  const words = query.trim().toLowerCase().split(/\s+/);
  const results = source.filter(item => {
    if (category && item.price_category !== category) return false;
    const text = [item.object_name, item.price_id, label(item.price_category), item.year,
      item.currency, item.price_display, item.amount, item.gameplayPriceUSD, hasPrice(item) ? auctionPrice(item) : ''].join(' ').toLowerCase();
    return words.every(word => text.includes(word));
  });

  const playable = results.filter(hasPrice);
  const target = playable[position];
  return <main className={s.page}>
    <h1>Restitution FM</h1>
    <audio ref={player} onPlaying={() => setPlaying(true)}
      onWaiting={() => setPlaying(false)} onPause={() => setPlaying(false)} />
    {captions && playing && active === target?.price_id && (
      <p className={s.subtitle} aria-live="polite">{auctionLine(target)}</p>
    )}
    <div className={s.tools}>
      <input type="search" aria-label="Search auction records" placeholder="Search objects, years, currencies…" value={query}
        onChange={event => { stop(); setPosition(0); setQuery(event.target.value); }} />
      <select aria-label="Category" value={category} onChange={event => { stop(); setPosition(0); setCategory(event.target.value); }}>
        <option value="">All categories</option>
        {categories.map(key => <option key={key} value={key}>{label(key)}</option>)}
      </select>
      <GameButton className={s.listen} disabled={!target} onClick={() => read(target.price_id)}
        title={target?.object_name}>
        <svg width="13" height="13" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
          <path d={active ? 'M2 2H14V14H2Z' : 'M3 1L15 8L3 15Z'} />
        </svg>
        {active ? loading ? 'Loading…' : 'Stop' : 'Listen'}
      </GameButton>
      <GameButton className={s.listen} onClick={() => {
        const selection = createCatalogueRestitutionFmSelection();
        showList([...selection.eligible, ...selection.ineligible]);
      }}>
        Generate Bronze Pool
      </GameButton>
      {auction && <GameButton onClick={() => showList(null)}>Full Catalogue</GameButton>}
      <span role="status">{results.length} of {source.length} {auction ? 'auction items' : 'records'}</span>
    </div>
    {error && <small role="alert">{error}</small>}
    {!results.length && <GameButton onClick={() => { setCategory(''); setQuery(''); }}>Clear Filters ×</GameButton>}
    <ol>
      {results.map(item => <li key={item.price_id} aria-current={active === item.price_id || undefined}>
        <span>{item.year}</span>
        <div><h2>{item.object_name}</h2><small>{label(item.price_category)} · {item.price_id}</small>
        </div>
        <div className={s.price}>
          {hasPrice(item) ? auctionPrice(item) : 'USD price unavailable'}
          {!auction && <small>Original auction price · {item.price_display} ({item.currency})</small>}
        </div>
      </li>)}
    </ol>
  </main>;
}
