'use client';

import { useCallback, useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { createTitleTextShadow, TITLE_TEXT_COLORS } from '@/lib/title-theme';

import Starfield from '@/components/Starfield';
import SceneCrescentMoon from '@/components/venus-scene/SceneCrescentMoon';
import { readPreferences } from '../../public/episode-one/preferences';
import { AuctionContext } from './AuctionItem';
import { generateAuctionList } from '../auctioneer/generateAuctionList';
import items from '../auctioneer/items.json';

const slides = [
  { text: 'Opponents of repatriation argue that looted West African art', ms: 4400 },
  { text: 'might be resold once returned to the Motherland.', ms: 3600 },
  { text: 'But, who gets to decide what happens post-repatriation?', ms: 5000 },
  { text: 'Well...enter Venus.', ms: 3200 },
  { text: 'Her goal?', ms: 2400 },
  { text: 'Fund her BBL with looted Benin Bronzes.', ms: 4200 },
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
          className={slides[index].text.length > 45 ? 'long-slide' : undefined}
          style={{ animationDuration: slides[index].ms + 'ms', animationPlayState: paused ? 'paused' : 'running' }}
          onAnimationEnd={advance}>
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
          aria-label={last ? 'Go to question' : 'Next'} title={last ? 'Go to question' : 'Next'}>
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
  const [entering, setEntering] = useState(false);
  const [auction, setAuction] = useState<typeof items>([]);
  const [hold, setHold] = useState<number | null>(null);
  const [pending, setPending] = useState(false);
  const [failed, setFailed] = useState(false);
  const submitting = useRef(false);
  const showingHold = hold !== null;

  useEffect(() => {
    if (!showingHold) return;
    const controller = new AbortController();
    let timer: number;
    async function refresh() {
      try {
        const response = await fetch('/api/decision', { cache: 'no-store', signal: controller.signal });
        const data = await response.json();
        if (!controller.signal.aborted && response.ok && Number.isSafeInteger(data.hold)) {
          setHold(data.hold);
        }
      } catch {
        // Keep the most recent confirmed total during temporary outages.
      } finally {
        if (!controller.signal.aborted) timer = window.setTimeout(refresh, 2000);
      }
    }
    timer = window.setTimeout(refresh, 2000);
    return () => { controller.abort(); window.clearTimeout(timer); };
  }, [showingHold]);

  async function decide(choice: 'FUND' | 'HOLD') {
    if (submitting.current || entering) return;
    submitting.current = true;
    setPending(true);
    setFailed(false);
    try {
      if (choice === 'FUND' && readPreferences().fullscreen && document.fullscreenEnabled && !document.fullscreenElement) {
        document.documentElement.requestFullscreen().catch(() => {});
      }
      const key = 'bbl-intro-visitor';
      const visitor = localStorage.getItem(key) || crypto.randomUUID();
      localStorage.setItem(key, visitor);
      const response = await fetch('/api/decision', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ visitor, choice }),
        signal: AbortSignal.timeout(12000),
      });
      if (!response.ok) throw new Error('Decision unavailable');
      const data = await response.json();
      if (!Number.isSafeInteger(data.hold)) throw new Error('Invalid count');
      if (choice === 'HOLD') {
        setHold(data.hold);
      } else {
        setAuction(generateAuctionList(items));
        setEntering(true);
      }
    } catch {
      setFailed(true);
    } finally {
      submitting.current = false;
      setPending(false);
    }
  }

  const sceneRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const scene = sceneRef.current;
    if (!scene) return;
    scene.inert = !started;
    if (started) scene.focus({ preventScroll: true });
  }, [started]);


  const colors = TITLE_TEXT_COLORS;
  const titleShadow = createTitleTextShadow(colors.shadow, 40);
  const titleColor = colors.primary;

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
        data-idia={entering ? 'B' : undefined}
        data-entering={entering || undefined}
        aria-hidden={started ? undefined : true}
      >
        <AuctionContext.Provider value={auction}>{entering ? children : (
          <div className="episode-one venus-scene"><Starfield /><SceneCrescentMoon /></div>
        )}</AuctionContext.Provider>
      </div>
      {!started && (
        <section
          className={entering ? 'episode-entry episode-entry-exiting' : 'episode-entry'}
          style={{ color: titleColor, '--episode-title-shadow': titleShadow,
            '--short-shadow': createTitleTextShadow(colors.shadow, 10) } as CSSProperties}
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
          ) : showingHold ? (
            <div key="outcome" className="intro-decision">
              <h1 id="venus-prompt">The Bronzes remain in the West.</h1>
              <p className="hold-total" aria-live="polite">
                <strong>{hold.toLocaleString()}</strong>
                Visitors have chosen to HOLD.
              </p>
              <button type="button" className="venus-play" onClick={() => setHold(null)}>RECONSIDER</button>
            </div>
          ) : (
            <div key="question" className="intro-decision">
              <h1 id="venus-prompt">Q.<br />Will U fund her BBL or hold the Bronzes in the West?</h1>
              <div className="intro-responses" aria-busy={pending}>
                <button className="venus-play" type="button" disabled={pending || entering} onClick={() => decide('FUND')}>FUND</button>
                <button className="venus-play" type="button" disabled={pending || entering} onClick={() => decide('HOLD')}>HOLD</button>
              </div>
              {failed && <p role="alert">Couldn’t save your choice. Please try again.</p>}
            </div>
          )}
        </section>
      )}
    </>
  );
}
