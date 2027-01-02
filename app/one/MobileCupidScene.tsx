'use client';

import { useEffect, useRef, useState } from 'react';
import ScreenSizeNotice from '@/components/ScreenSizeNotice';

const roamerModule = '/episode-one/mobile-roamer.js?v=restitution-biolab-v1';

export default function MobileCupidScene() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [status, setStatus] = useState('Loading CUPID…');

  useEffect(() => {
    const target = canvas.current;
    if (!target) return;

    let disposed = false;
    let stop: (() => void) | undefined;
    const onReady = () => { if (!disposed) setStatus(''); };
    const onError = () => { if (!disposed) setStatus('CUPID could not load.'); };

    void import(/* webpackIgnore: true */ roamerModule).then(({ mountMobileCupid }) => {
      if (!disposed) stop = mountMobileCupid(target, onReady, onError);
    }).catch(onError);

    return () => {
      disposed = true;
      stop?.();
    };
  }, []);

  return (
    <main className="mobile-cupid-scene" aria-label="A roaming orange CUPID">
      <canvas ref={canvas} aria-hidden="true" />
      {status && <p className="mobile-cupid-status" role="status">{status}</p>}
      <ScreenSizeNotice showEmailLink />
    </main>
  );
}
