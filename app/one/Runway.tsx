import { useEffect, useRef } from 'react';
import { readPreferences } from '../../public/episode-one/preferences';

type RunwayScene = {
  show(canvas: HTMLCanvasElement, reduced: boolean): void;
  dispose(): void;
};

export default function Runway({ visible }: { visible: boolean }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const loading = useRef<Promise<RunwayScene | null>>();
  useEffect(() => {
    const url = '/episode-one/runway.js';
    let disposed = false;
    loading.current = import(/* webpackIgnore: true */ url)
      .then(module => disposed ? null : module.loadRunway())
      .catch(error => { console.warn('Venus preload failed', error); return null; });
    return () => {
      disposed = true;
      loading.current?.then(scene => scene?.dispose());
    };
  }, []);
  useEffect(() => {
    if (!visible) return;
    const reduced = readPreferences().reduced || matchMedia('(prefers-reduced-motion: reduce)').matches;
    loading.current?.then(scene => {
      if (canvas.current) scene?.show(canvas.current, reduced);
    }).catch(error => console.warn('Venus preview unavailable', error));
  }, [visible]);
  return visible ? <canvas ref={canvas} className="runway" aria-hidden="true" /> : null;
}
