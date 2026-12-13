'use client';

import { useCallback, useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { characterShadow } from '../../public/episode-one/character-shadow';
import { createTitleTextShadow, getTitleTheme, TITLE_THEME_STORAGE_KEY } from '@/lib/title-theme';

import { AuctionContext } from './AuctionItem';
import { generateAuctionList } from '../auctioneer/generateAuctionList';
import items from '../auctioneer/items.json';

const slides = [
  { text: 'Since 1897, looted Benin objects have circulated through the global art market, selling for anything from a few pounds to millions.', ms: 8500 },
  { text: 'Now Venus wants a cut.', ms: 3000 },
  { text: 'Her goal?', ms: 2000 },
  { text: 'A new body.', ms: 2500 },
  { text: 'Listen to the auctioneer, identify the objects and grow her BBL Fund.', ms: 5500 },
];

function GameContext({ onDone }: { onDone: () => void }) {
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const last = index === slides.length - 1;
  const advance = useCallback(() => {
    if (last) onDone();
    else setIndex(index + 1);
  }, [index, last, onDone]);

  useEffect(() => {
    if (paused) return;
    const timer = window.setTimeout(advance, slides[index].ms);
    return () => window.clearTimeout(timer);
  }, [advance, index, paused]);

  return (
    <div className="game-context">
      <div aria-live="polite" aria-atomic="true">
        <p key={index}>{slides[index].text}</p>
      </div>
      <div className="context-controls">
        <button type="button" onClick={onDone}>Skip</button>
        <button type="button" onClick={() => setPaused(!paused)}>{paused ? 'Resume' : 'Pause'}</button>
        <button type="button" onClick={advance}>{last ? 'Choose player' : 'Next'} →</button>
      </div>
    </div>
  );
}

export default function EpisodeEntry({ children }: { children: ReactNode }) {
  const [showContext, setShowContext] = useState(true);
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
          {showContext ? (
            <GameContext onDone={() => setShowContext(false)} />
          ) : (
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
          )}
        </section>
      )}
    </>
  );
}
