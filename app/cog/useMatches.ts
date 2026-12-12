'use client';

import { useEffect, useMemo, useState } from 'react';
import collection from './collection.json';
import { describe, suggestions, similarity, size, type Features } from './matching';

type LocalPhoto = { id: string; title: string; imageUrl: string };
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

export function useMatches() {
  const [list, setList] = useState<LocalPhoto[]>([]);
  const [files, setFiles] = useState<File[]>([]);
  const [photos, setPhotos] = useState(new Map<string, Photo>());
  const [progress, setProgress] = useState('');

  const pool = collection.records;

  useEffect(() => {
    const items = files.slice(0, 48).map(file => {
      const url = URL.createObjectURL(file);
      return { id: url, imageUrl: url, title: file.name };
    });
    setList(items);
    return () => items.forEach(item => URL.revokeObjectURL(item.id));
  }, [files]);

  useEffect(() => {
    setPhotos(new Map());
    if (!list.length) { setProgress(''); return; }
    const controller = new AbortController();
    const urls = Array.from(new Set([...list.map(f => f.imageUrl), ...pool.map(r => r.image_url)]));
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
  }, [list, pool]);

  const matches = useMemo(() => {
    const finds = list.filter(f => photos.has(f.imageUrl));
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
  }, [list, photos, pool]);

  const compared = pool.filter(r => photos.has(r.image_url)).length;
  const analyzed = list.filter(f => photos.has(f.imageUrl)).length;
  const status = progress || (list.length
    ? 'Compared ' + analyzed + ' of ' + list.length + ' local photos with ' + compared + ' museum images.'
    : 'Choose up to 48 photos to compare in your browser.');
  return { matches, status, setFiles, hasFiles: files.length > 0 };
}
