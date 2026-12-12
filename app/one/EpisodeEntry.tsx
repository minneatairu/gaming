'use client';

import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { characterShadow } from '../../public/episode-one/character-shadow';
import { createTitleTextShadow, getTitleTheme, TITLE_THEME_STORAGE_KEY } from '@/lib/title-theme';

import { AuctionContext } from './AuctionItem';
import { generateAuctionList } from '../auctioneer/generateAuctionList';
import items from '../auctioneer/items.json';

export default function EpisodeEntry({ children }: { children: ReactNode }) {
  const [started, setStarted] = useState(false);
  const [choice, setChoice] = useState<'B' | 'Q' | null>(null);
  const [auction, setAuction] = useState<typeof items>([]);
  const entering = choice !== null;
  const [themeId, setThemeId] = useState<string | null>(null);
  const sceneRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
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
          '--cupid-id-title-shadow': createTitleTextShadow(colors.shadow, 14),
          '--cupid-id-text-color': titleColor,
          '--cupid-id-row-shadow': createTitleTextShadow(colors.shadow, 5),
        } as CSSProperties}
        ref={sceneRef}
        tabIndex={-1}
        data-idia={choice ?? undefined}
        data-entering={entering || undefined}
        aria-hidden={started ? undefined : true}
      >
        <AuctionContext.Provider value={auction}>{children}</AuctionContext.Provider>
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
          <div className="idia-choices" role="group" aria-label="Choose who to play as">
            {(['B', 'Q'] as const).map(id => (
              <button key={id} type="button" disabled={entering} aria-label={`Play as Venus (${id})`}
                onClick={() => {
                  setAuction(generateAuctionList(items));
                  setChoice(id);
                }}>
                <span className="episode-entry-portrait">
                  <img src={id === 'B' ? '/idiab.png' : '/idia-q.png'} alt="" />
                </span>
                <span className="intro-character-name" style={{ textShadow: characterShadow(Math.PI / 4) }}>
                  Venus<sup className="idia-suffix">({id})</sup>
                </span>
              </button>
            ))}
          </div>
        </section>
      )}
    </>
  );
}
