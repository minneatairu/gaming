import { useEffect, useRef } from 'react';
import { createHeelClick } from '../../public/episode-one/heel-click';
import { readPreferences, volume } from '../../public/episode-one/preferences';

type RunwayScene = {
  show(canvas: HTMLCanvasElement, reduced: boolean, step: () => void, land?: (index: number, progress: number) => void): void;
  hide(): void;
  dispose(): void;
};

export default function Runway({ visible }: { visible: boolean }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const step = useRef<() => void>(() => {});
  useEffect(() => {
    const settings = readPreferences();
    const level = volume(settings, 'effects');
    const Audio = window.AudioContext || (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Audio || !level || settings.reduced || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const play = createHeelClick();
    let context: AudioContext | undefined;
    let output: GainNode;
    function enable() {
      if (!Audio) return;
      try {
        if (!context) {
          context = new Audio();
          output = context.createGain();
          output.gain.value = level;
          output.connect(context.destination);
        }
        if (context.state === 'suspended') void context.resume().catch(() => {});
      } catch { /* Audio may be restricted until a user gesture. */ }
    }
    step.current = () => {
      if (context && !document.hidden && canvas.current && !canvas.current.hidden) play(context, output);
    };
    const events = ['pointerdown', 'keydown', 'click'];
    events.forEach(event => window.addEventListener(event, enable, true));
    enable();
    return () => {
      events.forEach(event => window.removeEventListener(event, enable, true));
      void context?.close();
    };
  }, []);
  const loading = useRef<Promise<RunwayScene | null>>();
  useEffect(() => {
    const url = '/episode-one/runway.js?v=walker-letter-steps';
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
      if (!visible) return scene.hide();
      const letters = canvas.current.parentElement?.querySelectorAll<HTMLElement>('[data-screen=title] h1 span');
      const animateTitle = !reduced && letters?.length && getComputedStyle(letters[0]).opacity === '0';
      scene.show(canvas.current, reduced, step.current, animateTitle ? (index, progress) => {
        const letter = letters[index];
        letter.dataset.stepping = '';
        letter.style.setProperty('--landing', String(progress * progress));
      } : undefined);
    }).catch(error => console.warn('Walker preview unavailable', error));
    return () => { active = false; };
  }, [visible]);
  return <canvas hidden={!visible} ref={canvas} className="runway" aria-hidden="true" />;
}
