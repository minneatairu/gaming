'use client';

import GameButton from '@/components/GameButton';
import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';

export default function ScreenshotMode() {
  const [active, setActive] = useState(false);
  const [showNotice, setShowNotice] = useState(false);
  useEffect(() => {
    if (!active) return;
    document.body.dataset.episodeScreenshot = 'true';
    setShowNotice(true);
    const noticeTimer = window.setTimeout(() => setShowNotice(false), 3000);
    const restore = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      event.preventDefault();
      event.stopImmediatePropagation();
      setActive(false);
    };
    window.addEventListener('keydown', restore, true);
    return () => {
      window.clearTimeout(noticeTimer);
      delete document.body.dataset.episodeScreenshot;
      window.removeEventListener('keydown', restore, true);
      requestAnimationFrame(() => {
        (document.activeElement as HTMLElement | null)?.blur?.();
        const canvas = document.querySelector<HTMLElement>('#canvas-container canvas');
        if (canvas) {
          canvas.tabIndex = -1;
          canvas.focus({ preventScroll: true });
        }
      });
    };
  }, [active]);

  return <>
    <GameButton id="screenshot-mode-btn" type="button" aria-label="Fullscreen view. Press Escape or tap the top-right corner to restore the interface."
      title="Fullscreen View — Escape or tap top-right to restore UI" aria-pressed={active} onClick={event => {
        setActive(true);
        if (event.detail > 0) event.currentTarget.blur();
      }}>
      <svg className="lucide lucide-maximize" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M8 3H5a2 2 0 0 0-2 2v3m13-5h3a2 2 0 0 1 2 2v3m0 8v3a2 2 0 0 1-2 2h-3M8 21H5a2 2 0 0 1-2-2v-3" />
      </svg>
    </GameButton>
    {active && createPortal(<>
      {showNotice && <div className="screenshot-view-notice" role="status">Fullscreen View</div>}
      <button type="button" className="screenshot-restore" autoFocus
      aria-label="Restore interface" onClick={() => setActive(false)} onPointerDown={event => event.stopPropagation()} />
    </>, document.body)}
  </>;
}
