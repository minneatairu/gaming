'use client';

import { useEffect, useRef, useState } from 'react';
import { getTitleTheme, TITLE_THEME_STORAGE_KEY } from '@/lib/title-theme';
import FilmGrainOverlay from './FilmGrainOverlay';

export default function MuseumGrwmOverlay() {
  const [symbol, setSymbol] = useState('♡');
  const titleRef = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    setSymbol(Math.random() < 0.5 ? '♡' : '✧');
    let shadow = '#ffb6c1';
    try { shadow = getTitleTheme(sessionStorage.getItem(TITLE_THEME_STORAGE_KEY)).colors.shadow; } catch {}
    const directions = [{ x: 1.2, y: 0.2 }, { x: 0.2, y: 1.2 }, { x: -1.2, y: 0.2 }, { x: -0.2, y: -1.2 }];
    let direction = directions[0];
    try { direction = directions[Number(sessionStorage.getItem('venus-title-shadow-direction'))] || direction; } catch {}
    const layers = Array.from({ length: 40 }, (_, i) => `${((i + 1) * direction.x).toFixed(1)}px ${((i + 1) * direction.y).toFixed(1)}px 0 ${shadow}`);
    layers.push(`${50 * direction.x}px ${50 * direction.y}px 60px rgba(0,0,0,0.8)`);
    document.getElementById('museum-grwm-overlay')?.style.setProperty('--grwm-icon-color', getComputedStyle(titleRef.current!).color);
    document.getElementById('museum-grwm-overlay')?.style.setProperty('--grwm-title-shadow', layers.join(', '));
    document.documentElement.style.setProperty('--grwm-title-shadow', layers.join(', '));
  }, []);

  return (
    <div id="museum-grwm-overlay" aria-hidden="true">
      <h2 id="museum-grwm-title" ref={titleRef} aria-label={`GRWM: Museum Edition w/ Venus ${symbol}`}>
        <span>GRWM:</span><span>Museum Edition</span><span>w/ Venus {symbol}</span>
      </h2>
      <div id="museum-grwm-end" aria-label="The End"><span>The</span><span>End</span></div>
      <div id="museum-grwm-clips">
        <video id="museum-grwm-video" playsInline preload="auto" />
        <video id="museum-grwm-next-video" playsInline preload="auto" />
        <FilmGrainOverlay />
        <div id="museum-grwm-captions" aria-live="off" />
      </div>
    </div>
  );
}
