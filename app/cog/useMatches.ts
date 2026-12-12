'use client';

import { useEffect, useMemo, useState } from 'react';
import collection from './collection.json';
import { describe, suggestions, similarity, size, type Features } from './matching';


type Find = { id: string; title: string; imageUrl: string; marketplace?: string; itemWebUrl?: string; identifiedAt?: string };
type Photo = { src: string; features: Features };

async function analyze(url: string, signal: AbortSignal): Promise<Photo> {
  const remote = !url.startsWith('blob:');
  if (remote && !url.startsWith('https://')) throw Error('Invalid image');
  const thumbnail = '/_next/image?url=' + encodeURIComponent(url) + '&w=256&q=75';
  const image = new Image();
  image.crossOrigin = 'anonymous';
  image.referrerPolicy = 'no-referrer';
  const cancel = () => image.removeAttribute('src');
  signal.addEventListener('abort', cancel);
  const timer = window.setTimeout(cancel, 12000);
  try {
    image.src = remote ? thumbnail : url;
    try { await image.decode(); } catch (error) {
      if (!remote || signal.aborted || !image.hasAttribute('src')) throw error;
      image.src = url;
      await image.decode();
    }
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = size;
    const ctx = canvas.getContext('2d')!;
    ctx.drawImage(image, 0, 0, size, size);
    const features = describe(ctx.getImageData(0, 0, size, size).data);
    if (!features.edges.some(Boolean)) throw Error('No visible edges');
    return { src: image.src, features };
  } finally {
    clearTimeout(timer);
    signal.removeEventListener('abort', cancel);
  }
}

function sessionFinds(): Find[] {
  try {
    return JSON.parse(sessionStorage.getItem('bbl.cupidFinds') || '[]')
      .filter((f: Find) => Date.parse(f.identifiedAt || '') > Date.now() - 48*3600000);
  } catch { return []; }
}

export function useMatches() {
  const [list, setList] = useState<Find[]>([]);
  const [files, setFiles] = useState<File[]>([]);
  const [refresh, setRefresh] = useState(0);
  const [message, setMessage] = useState('Checking CUPID discoveries…');
  const [photos, setPhotos] = useState(new Map<string, Photo>());
  const [progress, setProgress] = useState('');

  const pool = collection.records;
  const batch = useMemo(() => list.slice(0, 48), [list]);

  useEffect(() => {
    if (files.length) {
      const items = files.map(file => ({ id: URL.createObjectURL(file), title: file.name }));
      setList(items.map(f => ({ ...f, imageUrl: f.id })));
      setMessage('Local photos · These stay in your browser.');
      return () => items.forEach(f => URL.revokeObjectURL(f.id));
    }
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 15000);
    let disposed = false;
    const finds = sessionFinds();
    setMessage('Checking CUPID discoveries…');
    fetch('/api/ebay/archive', { cache: 'no-store', signal: controller.signal })
      .then(async response => {
        if (!response.ok) throw Error();
        const feed = await response.json();
        if (disposed) return;
        const benin = feed.categories.find((c: { code: string }) => c.code === 'benin');
        const items: Find[] = benin?.items || [];
        const urls = new Map(items.map(i => [i.id, i.itemWebUrl]));
        const archived: Find[] = benin?.galleryItems ?? items;
        const unique = new Map<string, Find>();
        for (const item of [...finds, ...archived]) {
          if (item.imageUrl?.startsWith('https://') && !unique.has(item.id)) {
            unique.set(item.id, { ...item, itemWebUrl: item.itemWebUrl || urls.get(item.id) });
          }
        }
        setList(Array.from(unique.values()));
        setMessage(unique.size ? unique.size + ' discoveries' + (benin?.observedAt ? ' · Archive updated ' +
          new Date(benin.observedAt).toLocaleString() : '') : 'No photographed Benin listings yet.');
      })
      .catch(() => {
        if (disposed) return;
        setList(finds);
        setMessage('eBay archive unavailable.' + (finds.length ? ' Showing session finds.' : ' Try a photo or browse the collection.'));
      });
    return () => { disposed = true; clearTimeout(timer); controller.abort(); };
  }, [files, refresh]);

  useEffect(() => {
    setPhotos(new Map());
    if (!batch.length) { setProgress(''); return; }
    const controller = new AbortController();
    const urls = Array.from(new Set([...batch.map(f => f.imageUrl), ...pool.map(r => r.image_url)]));
    const loaded = new Map<string, Photo>();
    let cursor = 0, done = 0;
    setProgress('Comparing photographs…');
    async function worker() {
      while (!controller.signal.aborted && cursor < urls.length) {
        const url = urls[cursor++];
        try { loaded.set(url, await analyze(url, controller.signal)); }
        catch { /* Skip unavailable photographs instead of guessing from their titles. */ }
        if (!controller.signal.aborted) setProgress('Comparing photographs · ' + (++done) + ' / ' + urls.length);
      }
    }
    Promise.all(Array.from({length: 6}, worker)).then(() => {
      if (controller.signal.aborted) return;
      setPhotos(loaded);
      setProgress('');
    });
    return () => controller.abort();
  }, [batch, pool, refresh]);


  const matches = useMemo(() => {
    const finds = batch.filter(f => photos.has(f.imageUrl));
    const scores = finds.map(f => pool.map(r => {
      const reference = photos.get(r.image_url);
      return reference ? similarity(photos.get(f.imageUrl)!.features, reference.features) : 0;
    }));
    const best = suggestions(scores);
    return new Map(pool.map((r, i) => {
      const ranked = finds.map((f, j) => ({
        ...f, src: photos.get(f.imageUrl)!.src, score: scores[j][i], suggested: best.get(i) === j
      })).filter(f => f.score > 0).sort((a,b) => b.score-a.score);
      return [r.id, ranked] as const;
    }));
  }, [batch, photos, pool]);

  const compared = pool.filter(r => photos.has(r.image_url)).length;
  const analyzed = batch.filter(f => photos.has(f.imageUrl)).length;
  const status = progress || (batch.length && photos.size
    ? message + ' Compared ' + analyzed + ' of ' + list.length + ' photos with ' + compared + ' museum images.'
    : batch.length && !progress ? 'No photographs available for comparison.' : message);
  return { matches, status, local: !!files.length, setFiles,
    reload() { setFiles([]); setList([]); setRefresh(n => n+1); }
  };
}
