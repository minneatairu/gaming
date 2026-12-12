'use client';

import { useRef, useState } from 'react';
import collection from './collection.json';
import s from './gallery.module.css';

type RecordItem = typeof collection.records[number];
const { records } = collection;
const categories = Array.from(new Set(records.map(item => item.category))).sort();
const museums = Array.from(new Set(records.map(item => item.institution)));
const label = (value: string) => value.replaceAll('_', ' ').replace(/^./, c => c.toUpperCase());
const normalize = (value: string) => value.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
// Open with a selection from different categories, keeping each accession intact.
const featured = ['met:318622', 'met:316530', 'cma:1953.425', 'met:312290'];
const rank = (item: RecordItem) => featured.includes(item.id) ? featured.indexOf(item.id) : featured.length;
const ordered = [...records].sort((a, b) => rank(a) - rank(b));

function Photograph({ item, large = false }: { item: RecordItem; large?: boolean }) {
  const [failed, setFailed] = useState(false);
  return <div className={s.photo}>
    {failed ? <span>Photograph unavailable<br />{item.accession_number}</span> :
      <img src={item.image_url} alt={item.title} loading={large ? 'eager' : 'lazy'}
        referrerPolicy="no-referrer" onError={() => setFailed(true)} />}
  </div>;
}

export default function Gallery() {
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('');
  const [museum, setMuseum] = useState('');
  const [index, setIndex] = useState(0);
  const dialog = useRef<HTMLDialogElement>(null);
  const words = normalize(search).trim().split(/\s+/);
  const results = ordered.filter(item => {
    if (category && category !== item.category || museum && museum !== item.institution) return false;
    const text = normalize([item.title, item.date, item.medium, item.artist, item.culture, item.geography,
      item.accession_number, item.id, item.institution, label(item.category), ...item.tags].join(' '));
    return words.every(word => text.includes(word));
  });
  const selected = results[index];
  function reset() { setSearch(''); setCategory(''); setMuseum(''); }
  function move(direction: number) {
    setIndex((index + direction + results.length) % results.length);
    dialog.current?.scrollTo(0, 0);
  }

  return <main className={s.page}>
    <nav><a href="/">← BBL</a><span>Benin Bronze Lift</span><span>COG</span></nav>
    <header>
      <h1>Benin Kingdom</h1>
      <p>Objects from the Kingdom of Benin in the catalogs of The Metropolitan Museum of Art and the Cleveland Museum of Art.</p>
    </header>
    <div className={s.tools}>
      <label>
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true"><circle cx="10" cy="10" r="7"/><path d="m15 15 6 6"/></svg>
        <input type="search" aria-label="Search the collection" placeholder="Search objects, materials, accessions" value={search} onChange={e => setSearch(e.target.value)} />
      </label>
      <select aria-label="Category" value={category} onChange={e => setCategory(e.target.value)}>
        <option value="">All categories</option>
        {categories.map(c => <option key={c} value={c}>{label(c)}</option>)}
      </select>
      <select aria-label="Source museum" value={museum} onChange={e => setMuseum(e.target.value)}>
        <option value="">All museums</option>
        {museums.map(m => <option key={m} value={m}>{m === 'The Metropolitan Museum of Art' ? 'The Met' : m}</option>)}
      </select>
      <span role="status">{results.length} of {records.length} records</span>
    </div>
    {(search || category || museum) && <button className={s.reset} onClick={reset}>Clear filters ×</button>}
    {!results.length && <p>No records match this search.</p>}
    <section aria-label="Collection" className={s.grid}>
      {results.map((item, i) => <button key={item.id} className={s.card}
        onClick={() => { setIndex(i); dialog.current?.showModal(); }}>
        <Photograph item={item} />
        <small>{item.id.startsWith('met:') ? 'The Met' : 'Cleveland'} · {item.accession_number}</small>
        <h2>{item.title}</h2>
        <p>{item.date} · {item.medium}</p>
      </button>)}
    </section>
    <footer>The museums listed are catalog sources. Current ownership and custody have not been verified. This selection includes objects beyond those taken in 1897. Categories and tags are editorial.</footer>
    <dialog ref={dialog} aria-labelledby="object-title" onKeyDown={e => {
      if (e.key === 'ArrowLeft') move(-1);
      if (e.key === 'ArrowRight') move(1);
    }}>
      <div className={s.bar}>
        <button aria-label="Previous object" onClick={() => move(-1)}>←</button>
        <span>{index + 1} / {results.length}</span>
        <button aria-label="Next object" onClick={() => move(1)}>→</button>
        <button aria-label="Close" onClick={() => dialog.current?.close()}>×</button>
      </div>
      {selected && <article>
        <Photograph key={selected.id} item={selected} large />
        <div className={s.details} aria-live="polite">
          <small>{label(selected.category)} · {selected.accession_number}</small>
          <h2 id="object-title">{selected.title}</h2>
          <p>{selected.artist}</p>
          <dl>{Object.entries({ Date: selected.date, Medium: selected.medium, Culture: selected.culture,
            Geography: selected.geography, Tags: selected.tags.join(', '), Catalog: selected.institution }).map(([key, value]) =>
            value && <div key={key}><dt>{key}</dt><dd>{value}</dd></div>)}</dl>
          {selected.provenance_note && <p>{selected.provenance_note}</p>}
          {selected.looting_1897_status === 'not_verified' && <p>Whether this object was taken in 1897 is unverified.</p>}
          <a href={selected.object_url} target="_blank" rel="noreferrer">Museum record ↗</a>
          <a href={selected.rights_url} target="_blank" rel="noreferrer">{selected.image_rights} ↗</a>
        </div>
      </article>}
    </dialog>
  </main>;
}
