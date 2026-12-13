'use client';

import { useCallback, useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { createTitleTextShadow, getTitleTheme, TITLE_THEME_STORAGE_KEY } from '@/lib/title-theme';

import { AuctionContext } from './AuctionItem';
import { generateAuctionList } from '../auctioneer/generateAuctionList';
import items from '../auctioneer/items.json';

const introColors = getTitleTheme('sky-emerald').colors;

const slides = [
  { title: 'BBL: Benin Bronze Loot', text: 'is a browser-based game that takes up a recurring argument against the repatriation of looted West African art: that its rightful owners might resell it.', ms: 12000 },
  { text: 'Well...enter Venus.', ms: 3200 },
  { text: 'Set in a fictional post-repatriation world, the game follows Venus, who intends to finance her Brazilian butt lift (BBL) by selling Benin Bronzes.', ms: 9500 },
  { text: 'Guided by an AI-voiced auctioneer, players navigate a 3D environment, identify announced lots, and accumulate funds toward Venus’s surgery and recovery.', ms: 9500 },
  { text: 'The lots are priced using documented historical transactions involving Benin objects, spanning early colonial sales to contemporary auctions.', ms: 8500 },
  { text: 'Obstructing Venus are her CUPIDs, manifestations of her inner voices.', ms: 5000 },
  { text: 'Players must dodge, outrun, and outmaneuver them without destroying them.', ms: 5000 },
  { text: 'Through satire and gameplay, BBL interrogates the politics of ownership and self-determination following repatriation, asking whether the return of looted cultural property also entails the return of the right to decide its fate.', ms: 14000 },
  { text: '1. Listen to the auctioneer.', ms: 3200 },
  { text: '2. Identify announced lots.', ms: 3200 },
  { text: '3. Grow her BBL Fund.', ms: 3200 },
];

function GameContext({ onDone }: { onDone: () => void }) {
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const last = index === slides.length - 1;
  const advance = useCallback(() => {
    if (last) onDone();
    else setIndex(index + 1);
  }, [index, last, onDone]);

  return (
    <div className="game-context">
      <div aria-live="polite" aria-atomic="true">
        <p key={index}
          className={slides[index].text.length > 100 ? 'long-slide' : undefined}
          style={{ animationDuration: slides[index].ms + 'ms', animationPlayState: paused ? 'paused' : 'running' }}
          onAnimationEnd={advance}>
          {slides[index].title && <><strong>{slides[index].title}</strong>{' '}</>}
          {slides[index].text}
        </p>
      </div>
      <div className="context-controls">
        <button type="button" onClick={onDone} aria-label="Skip intro" title="Skip intro">
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M1 5v14l9-7zM10 5v14l9-7zM20 5h3v14h-3z" />
          </svg>
        </button>
        <button type="button" onClick={() => setPaused(!paused)}
          aria-label={paused ? 'Resume' : 'Pause'} title={paused ? 'Resume' : 'Pause'}>
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d={paused ? 'M6 4v16l14-8z' : 'M5 4h5v16H5zM14 4h5v16h-5z'} />
          </svg>
        </button>
        <button type="button" onClick={advance}
          aria-label={last ? 'Choose player' : 'Next'} title={last ? 'Choose player' : 'Next'}>
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M4 5v14l11-7zM16 5h4v14h-4z" />
          </svg>
        </button>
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
          style={{ color: introColors.primary, '--episode-title-shadow': createTitleTextShadow(introColors.shadow, 40),
            '--short-shadow': createTitleTextShadow(introColors.shadow, 10) } as CSSProperties}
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
            <>
              <h1 id="venus-prompt">Choose Ur Venus</h1>
              <div className="idia-choices" role="group" aria-labelledby="venus-prompt">
                {(['B', 'Q'] as const).map(id => (
                  <button key={id} type="button" disabled={entering} aria-label={`Play as Venus (${id})`}
                    onClick={() => {
                      setAuction(generateAuctionList(items));
                      setChoice(id);
                    }}>
                    <span className="episode-entry-portrait">
                      <img src={id === 'B' ? '/idiab.png' : '/idia-q.png'} alt="" />
                    </span>
                    <span className="intro-character-name">
                      Venus<sup className="idia-suffix">({id})</sup>
                    </span>
                  </button>
                ))}
              </div>
            </>
          )}
        </section>
      )}
    </>
  );
}
