'use client';

import { useEffect, useRef, useState } from 'react';
import { generateAuctionList } from './generateAuctionList';
import items from './items.json';
import { readPreferences, volume } from '../../public/episode-one/preferences';
import s from './catalogue.module.css';

const categories = Array.from(new Set(items.map(item => item.price_category))).sort();
const label = (key: string) => key.replaceAll('_', ' ').replace(/^./, c => c.toUpperCase());

export default function Catalogue() {
  const [auction, setAuction] = useState<typeof items | null>(null);
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('');
  const player = useRef<HTMLAudioElement>(null);
  const current = useRef<AbortController | null>(null);
  const [position, setPosition] = useState(0);
  const [active, setActive] = useState('');
  const [captions, setCaptions] = useState(true);
  const [playing, setPlaying] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string>();

  useEffect(() => () => current.current?.abort(), []);

  function stop() {
    current.current?.abort();
    current.current = null;
    setPlaying(false);
    setActive('');
    setError(undefined);
  }

  async function read(id: string) {
    stop();
    const audio = player.current;
    if (!audio || id === active) return;
    const controller = new AbortController();
    current.current = controller;
    const { signal } = controller;
    setActive(id);
    setLoading(true);
    function fail(message: string) {
      if (signal.aborted) return;
      stop();
      setError(message);
    }
    try {
      const response = await fetch('/api/auctioneer?id=' + encodeURIComponent(id), { method: 'POST', signal });
      if (response.status === 503) return fail('The auctioneer voice has not been configured yet.');
      if (!response.ok) throw new Error();
      const clip = await response.blob();
      if (signal.aborted) return;
      const url = URL.createObjectURL(clip);
      signal.addEventListener('abort', () => {
        audio.pause();
        audio.removeAttribute('src');
        URL.revokeObjectURL(url);
      }, { once: true });
      audio.addEventListener('ended', () => {
        stop();
        setPosition((position + 1) % results.length);
      }, { signal });
      audio.addEventListener('error', () => fail('Unable to play this recording.'), { signal });
      const preferences = readPreferences();
      audio.volume = volume(preferences, 'auctioneer');
      setCaptions(preferences.captions);
      audio.src = url;
      await audio.play();
      if (!signal.aborted) setLoading(false);
    } catch {
      fail('Unable to read this item. Please try again.');
    }
  }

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
      item.currency, item.price_display, item.amount].join(' ').toLowerCase();
    return words.every(word => text.includes(word));
  });

  const target = results[position];
  return <main className={s.page}>
    <h1>Auctioneer</h1>
    <audio ref={player} onPlaying={() => setPlaying(true)}
      onWaiting={() => setPlaying(false)} onPause={() => setPlaying(false)} />
    {captions && playing && active === target?.price_id && (
      <p className={s.subtitle} aria-live="polite">{target.object_name}</p>
    )}
    <div className={s.tools}>
      <input type="search" aria-label="Search auction records" placeholder="Search objects, years, currencies…" value={query}
        onChange={event => { stop(); setPosition(0); setQuery(event.target.value); }} />
      <select aria-label="Category" value={category} onChange={event => { stop(); setPosition(0); setCategory(event.target.value); }}>
        <option value="">All categories</option>
        {categories.map(key => <option key={key} value={key}>{label(key)}</option>)}
      </select>
      <button className={s.listen} disabled={!target} onClick={() => read(target.price_id)}
        title={target?.object_name}>
        <svg width="13" height="13" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
          <path d={active ? 'M2 2H14V14H2Z' : 'M3 1L15 8L3 15Z'} />
        </svg>
        {active ? loading ? 'Loading…' : 'Stop' : 'Listen'}
      </button>
      <button className={s.listen} onClick={() => showList(generateAuctionList(items))}>
        Generate Auction List
      </button>
      {auction && <button onClick={() => showList(null)}>Full catalogue</button>}
      <span role="status">{results.length} of {source.length} {auction ? 'auction items' : 'records'}</span>
    </div>
    {error && <small role="alert">{error}</small>}
    {!results.length && <button onClick={() => { setCategory(''); setQuery(''); }}>Clear filters ×</button>}
    <ol>
      {results.map(item => <li key={item.price_id} aria-current={active === item.price_id || undefined}>
        <span>{item.year}</span>
        <div><h2>{item.object_name}</h2><small>{label(item.price_category)} · {item.price_id}</small>
        </div>
        <div className={s.price}>{item.price_display}<small>{auction && `${item.amount} `}{item.currency}</small></div>
      </li>)}
    </ol>
  </main>;
}
