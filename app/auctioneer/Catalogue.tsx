'use client';

import { useState } from 'react';
import items from './items.json';
import s from './catalogue.module.css';

const categories = Array.from(new Set(items.map(item => item.price_category))).sort();
const label = (key: string) => key.replaceAll('_', ' ').replace(/^./, c => c.toUpperCase());

export default function Catalogue() {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('');
  const words = query.trim().toLowerCase().split(/\s+/);
  const results = items.filter(item => {
    if (category && item.price_category !== category) return false;
    const text = [item.object_name, item.price_id, label(item.price_category), item.year,
      item.currency, item.price_display, item.amount].join(' ').toLowerCase();
    return words.every(word => text.includes(word));
  });

  return <main className={s.page}>
    <h1>Auctioneer</h1>
    <div className={s.tools}>
      <input type="search" aria-label="Search auction records" placeholder="Search objects, years, currencies…" value={query}
        onChange={event => setQuery(event.target.value)} />
      <select aria-label="Category" value={category} onChange={event => setCategory(event.target.value)}>
        <option value="">All categories</option>
        {categories.map(key => <option key={key} value={key}>{label(key)}</option>)}
      </select>
      <span role="status">{results.length} of {items.length} records</span>
    </div>
    {!results.length && <button onClick={() => { setCategory(''); setQuery(''); }}>Clear filters ×</button>}
    <ol>
      {results.map(item => <li key={item.price_id}>
        <span>{item.year}</span>
        <div><h2>{item.object_name}</h2><small>{label(item.price_category)} · {item.price_id}</small></div>
        <div className={s.price}>{item.price_display}<small>{item.currency}</small></div>
      </li>)}
    </ol>
  </main>;
}
