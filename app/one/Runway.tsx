import { useEffect, useRef } from 'react';
import { createHeelClick } from '../../public/episode-one/heel-click';
import { readPreferences, volume } from '../../public/episode-one/preferences';

type RunwayScene = {
  show(canvas: HTMLCanvasElement, reduced: boolean, step: () => void): void;
  hide(): void;
  exit(done: () => void): void;
  dispose(): void;
};

export default function Runway({ visible, exiting = false, onExit }: {
  visible: boolean;
  exiting?: boolean;
  onExit?: () => void;
}) {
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
  const loading = useRef<Promise<RunwayScene | null> | undefined>(undefined);
  useEffect(() => {
    const url = '/episode-one/runway.js?v=seated-hands-v1';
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
      scene.show(canvas.current, reduced, step.current);
    }).catch(error => console.warn('Walker preview unavailable', error));
    return () => { active = false; };
  }, [visible]);
  useEffect(() => {
    if (!exiting || !onExit) return;
    let active = true;
    const done = () => { if (active) onExit(); };
    // A missing runway asset must never hold up the opening shot.
    const assetTimeout = window.setTimeout(done, 1000);
    void loading.current?.then(scene => {
      window.clearTimeout(assetTimeout);
      if (!active) return;
      if (scene) scene.exit(done);
      else done();
    }).catch(done);
    return () => {
      active = false;
      window.clearTimeout(assetTimeout);
    };
  }, [exiting, onExit]);
  return <canvas hidden={!visible} ref={canvas} className="runway" aria-hidden="true" />;
}
