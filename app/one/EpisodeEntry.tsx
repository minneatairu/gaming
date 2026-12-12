'use client';

import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import MobileCupidScene from './MobileCupidScene';
import { createTitleTextShadow, getTitleTheme, TITLE_THEME_STORAGE_KEY } from '@/lib/title-theme';

export default function EpisodeEntry({ children }: { children: ReactNode }) {
  const [compact, setCompact] = useState<boolean | null>(null);
  const [started, setStarted] = useState(false);
  const [entering, setEntering] = useState(false);
  const [themeId, setThemeId] = useState<string | null>(null);
  const sceneRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    setCompact(window.matchMedia('(hover: none) and (pointer: coarse)').matches);
    try {
      setThemeId(window.sessionStorage.getItem(TITLE_THEME_STORAGE_KEY));
    } catch {
      // Use the default title theme when storage is unavailable.
    }
  }, []);

  useEffect(() => {
    const scene = sceneRef.current;
    if (!scene) return;
    scene.inert = !started;
    if (started) scene.focus({ preventScroll: true });
  }, [started]);

  if (compact) return <MobileCupidScene />;

  const { colors } = getTitleTheme(themeId);
  const titleShadow = createTitleTextShadow(colors.shadow, 40);
  const titleColor = `var(--venus-title-primary, ${colors.primary})`;

  return (
    <>
      <div
        className="episode-entry-scene"
        style={{
          '--episode-title-shadow': titleShadow,
          '--episode-title-color': titleColor,
          '--cupid-gallery-shadow-color': colors.shadow,
          '--cupid-gallery-title-shadow': createTitleTextShadow(colors.shadow, 14),
          '--cupid-id-text-color': titleColor,
          '--cupid-id-row-shadow': createTitleTextShadow(colors.shadow, 5),
        } as CSSProperties}
        ref={sceneRef}
        tabIndex={-1}
        data-entering={entering || undefined}
        aria-hidden={started ? undefined : true}
      >
        {compact === false && children}
      </div>
      {!started && (
        <section
          className={entering ? 'episode-entry episode-entry-exiting' : 'episode-entry'}
          style={{ color: titleColor }}
          role="dialog"
          aria-modal="true"
          aria-label="BBL"
          onAnimationEnd={(event) => {
            if (event.target === event.currentTarget && event.animationName === 'episode-entry-exit') {
              setStarted(true);
            }
          }}
        >
          <div className="episode-entry-portrait" aria-hidden="true" />
          <button type="button" disabled={entering} onClick={() => setEntering(true)}>Enter</button>
        </section>
      )}
    </>
  );
}
