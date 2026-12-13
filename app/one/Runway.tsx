import { useEffect, useRef } from 'react';
import { readPreferences } from '../../public/episode-one/preferences';

type RunwayScene = {
  show(canvas: HTMLCanvasElement, reduced: boolean): void;
  hide(): void;
  dispose(): void;
};

export default function Runway({ visible }: { visible: boolean }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const loading = useRef<Promise<RunwayScene | null>>();
  useEffect(() => {
    const url = '/episode-one/runway.js?v=walker-title';
    let disposed = false;
    loading.current = import(/* webpackIgnore: true */ url)
      .then(module => disposed ? null : module.loadRunway())
      .catch(error => { console.warn('Walker preload failed', error); return null; });
    return () => {
      disposed = true;
      loading.current?.then(scene => scene?.dispose());
    };
  }, []);
  useEffect(() => {
    let active = true;
    const reduced = readPreferences().reduced || matchMedia('(prefers-reduced-motion: reduce)').matches;
    loading.current?.then(scene => {
      if (!active || !scene || !canvas.current) return;
      if (visible) scene.show(canvas.current, reduced);
      else scene.hide();
    }).catch(error => console.warn('Walker preview unavailable', error));
    return () => { active = false; };
  }, [visible]);
  return <canvas hidden={!visible} ref={canvas} className="runway" aria-hidden="true" />;
}
