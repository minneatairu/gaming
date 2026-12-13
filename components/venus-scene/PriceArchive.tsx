import { useState } from 'react';
import items from '@/app/auctioneer/items.json';
import s from './SceneInfoModal.module.css';

const columns = ['Object name', 'Category', 'Year', 'Recorded price', 'Source'];
const collator = new Intl.Collator('en', { numeric: true, sensitivity: 'base' });
const records = items.map(item => {
  const category = item.price_category.replaceAll('_', ' ').replace(/^./, c => c.toUpperCase());
  const source = 'source' in item && typeof item.source === 'string' ? item.source : '';
  const cells = [item.object_name, category, item.year, item.price_display, source];
  const search = [...cells, item.currency, item.amount, item.price_id, item.price_category].join(' ').toLowerCase();
  return { item, cells, search };
});
const choices = (column: number) => Array.from(new Set(records.map(row => row.cells[column]))).sort(collator.compare);
const categories = choices(1);
const years = choices(2);

export default function PriceArchive() {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('');
  const [year, setYear] = useState('');
  const [sort, setSort] = useState({ column: 2, direction: 1 });
  const words = query.toLowerCase().trim().split(/\s+/);
  const rows = records.filter(({ cells, search }) =>
    (!category || cells[1] === category) && (!year || cells[2] === year) &&
    words.every(word => search.includes(word))
  ).sort((a, b) => sort.direction * (sort.column === 3
    ? a.item.amount - b.item.amount
    : collator.compare(a.cells[sort.column], b.cells[sort.column])));

  return <>
    <div className={s.filters}>
      <input type="text" role="searchbox" aria-label="Search price archive" placeholder="Search the archive"
        value={query} onChange={event => setQuery(event.target.value)} />
      <select aria-label="Category" value={category} onChange={event => setCategory(event.target.value)}>
        <option value="">All categories</option>
        {categories.map(value => <option key={value}>{value}</option>)}
      </select>
      <select aria-label="Year" value={year} onChange={event => setYear(event.target.value)}>
        <option value="">All years</option>
        {years.map(value => <option key={value}>{value}</option>)}
      </select>
    </div>
    <div className={s.count}>
      <span role="status">{rows.length} of {records.length} records</span>
      {(query || category || year) && <button type="button" onClick={() => {
        setQuery(''); setCategory(''); setYear('');
      }}>Clear filters</button>}
    </div>
    <div className={s.table} tabIndex={0} role="region" aria-label="Recorded prices">
      <table aria-label="Price archive">
        <thead><tr>{columns.map((title, column) => {
          const selected = sort.column === column;
          return <th key={title} scope="col" aria-sort={selected ? sort.direction === 1 ? 'ascending' : 'descending' : undefined}>
            <button type="button" onClick={() => setSort({ column, direction: selected ? -sort.direction : 1 })}>
              {title} <span aria-hidden="true">{selected ? sort.direction === 1 ? '↑' : '↓' : '↕'}</span>
            </button>
          </th>;
        })}</tr></thead>
        <tbody>{rows.map(({ item, cells }) => <tr key={item.price_id}>
          {cells.map((value, i) => <td key={i}>{value || '—'}</td>)}
        </tr>)}</tbody>
      </table>
    </div>
    {!rows.length && <p>No records match these filters.</p>}
  </>;
}
