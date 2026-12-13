'use client';

import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { createTitleTextShadow, TITLE_TEXT_COLORS } from '@/lib/title-theme';

import { characterShadow } from '../../public/episode-one/character-shadow';
import MissionBriefing from './MissionBriefing';
import Runway from './Runway';
import { readPreferences } from '../../public/episode-one/preferences';
import { AuctionContext } from './AuctionItem';
import { generateAuctionList } from '../auctioneer/generateAuctionList';
import items from '../auctioneer/items.json';

const narrative = ['history', 'future', 'venus', 'terms'] as const;
// Shared by the gameplay HUD and the intro, which are sibling elements.
const labelStyle = { '--venus-shadow': characterShadow(Math.PI / 4) } as CSSProperties;

type Screen = 'title' | typeof narrative[number] | 'question' | 'mission' | 'hold';

export default function EpisodeEntry({ children }: { children: ReactNode }) {
  const [screen, setScreen] = useState<Screen>('title');
  const [nextScreen, setNextScreen] = useState<Screen | null>(null);
  const [reduced, setReduced] = useState(false);
  useEffect(() => setReduced(readPreferences().reduced), []);
  const page = useRef<HTMLDivElement>(null);
  function advance(next: Screen) {
    if (nextScreen) return;
    if (!page.current || reduced || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setScreen(next);
    } else {
      setNextScreen(next);
    }
  }
  useEffect(() => {
    page.current?.focus({ preventScroll: true });
    page.current?.parentElement?.scrollTo(0, 0);
  }, [screen]);
  useEffect(() => {
    if (screen !== 'title') return;
    const title = page.current?.querySelector<HTMLElement>('.prologue-type');
    const subtitle = page.current?.querySelector<HTMLElement>('.prologue-kicker');
    if (!title || !subtitle) return;
    // Refit when the viewport changes or the display font finishes loading.
    const fit = () => {
      const target = title.getBoundingClientRect().width;
      const width = subtitle.getBoundingClientRect().width;
      if (!width || Math.abs(target - width) < 0.5) return;
      const size = parseFloat(getComputedStyle(subtitle).fontSize);
      subtitle.style.fontSize = (size * target / width) + 'px';
    };
    let frame: number;
    const observer = new ResizeObserver(() => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(fit);
    });
    observer.observe(title);
    observer.observe(subtitle);
    fit();
    return () => { observer.disconnect(); cancelAnimationFrame(frame); };
  }, [screen]);
  const [started, setStarted] = useState(false);
  const entering = screen === 'mission';
  const [fading, setFading] = useState(false);
  const [sceneFailed, setSceneFailed] = useState(false);

  useEffect(() => {
    if (!entering) return;
    let disposed = false;
    let timer: number;
    const minimum = new Promise<void>(resolve => { timer = window.setTimeout(resolve, 4200); });
    const url = '/episode-one.js?v=mission-overlay';
    const scene = import(/* webpackIgnore: true */ url).then(module => module.ready);
    Promise.all([minimum, scene]).then(() => {
      if (!disposed) setFading(true);
    }).catch(error => {
      console.error('Scene initialization failed', error);
      if (!disposed) setSceneFailed(true);
    });
    return () => { disposed = true; clearTimeout(timer); };
  }, [entering]);
  const [auction, setAuction] = useState<typeof items>([]);
  const [supporters, setSupporters] = useState<number | null>(null);
  const [hold, setHold] = useState<number | null>(null);
  const [pending, setPending] = useState(false);
  const [failed, setFailed] = useState(false);
  const submitting = useRef(false);
  const showingHold = screen === 'hold';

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
    if (submitting.current || entering || nextScreen) return;
    if (choice === 'FUND' && readPreferences().fullscreen && document.fullscreenEnabled && !document.fullscreenElement) {
      document.documentElement.requestFullscreen().catch(() => {});
    }
    submitting.current = true;
    setPending(true);
    setFailed(false);
    try {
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
        advance('hold');
      } else {
        setSupporters(Number.isSafeInteger(data.fund) && data.fund >= 0 ? data.fund : null);
        setAuction(generateAuctionList(items));
        advance('mission');
      }
    } catch {
      setFailed(true);
    } finally {
      submitting.current = false;
      setPending(false);
    }
  }

  const step = narrative.findIndex(name => name === screen);
  const introPages = ['title', ...narrative, 'question'];
  const pageNumber = introPages.indexOf(screen) + 1;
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
          ...labelStyle,
          '--episode-title-shadow': titleShadow,
          '--episode-title-color': titleColor,
          '--cupid-id-title-shadow': createTitleTextShadow(colors.shadow, 14),
          '--cupid-id-text-color': titleColor,
          '--cupid-id-row-shadow': createTitleTextShadow(colors.shadow, 5),
        } as CSSProperties}
        ref={sceneRef}
        tabIndex={-1}
        data-idia={entering ? 'B' : undefined}
        data-revealing={fading && !started || undefined}
        aria-hidden={started ? undefined : true}
      >
        <AuctionContext.Provider value={auction}>{entering && children}</AuctionContext.Provider>
      </div>
      {!started && (
        <section
          data-leaving={nextScreen || undefined}
          style={labelStyle}
          data-mission={entering || undefined}
          className={fading ? 'episode-entry episode-entry-exiting' : 'episode-entry'}
          data-reduced={reduced || undefined}
          aria-label="BBL"
          onAnimationEnd={event => {
            if (event.target !== event.currentTarget) return;
            if (event.animationName === 'prologue-out' && nextScreen) {
              setScreen(nextScreen);
              setNextScreen(null);
            }
            if (event.animationName === 'episode-entry-exit') setStarted(true);
          }}
        >
          {(screen === 'title' || step >= 0) && <Runway visible={screen === 'title' || screen === 'venus'} />}
          <div key={screen} className="prologue-page" data-screen={screen} ref={page} tabIndex={-1}>
            {screen === 'title' && <>
              <h1 className="prologue-type" aria-label="BBL"><span>B</span><span>B</span><span>L</span></h1>
              <p className="prologue-kicker">Benin Bronze Loot</p>
              <button onClick={() => advance('history')}>Play</button>
            </>}
            {(screen === 'history' || screen === 'future') && <>
              <p className="prologue-kicker">{screen === 'history' ? 'THE YEAR IS' : '769 YEARS LATER'}</p>
              <h1 className="prologue-type">{screen === 'history' ? '1897' : '2666'}</h1>
              <div className="prologue-copy">
                {screen === 'history' ? <>
                  <p>British colonial troops invade Benin Kingdom &amp; loot thousands of cultural objects.</p>
                  <p>Many end up in Western museums.</p>
                </> : <p>The looted objects are home.</p>}
              </div>
            </>}
            {screen === 'venus' && <>
              <h1 className="prologue-type">But</h1>
              <div className="prologue-copy">
                <p>Venus wants to resell them to fund a BBL.</p>
              </div>
            </>}
            {screen === 'terms' && <>
              <h1 className="prologue-type">After all,</h1>
              <div className="prologue-copy">
                <p>repatriation has no terms &amp; conditions.</p>
              </div>
            </>}
            {pageNumber > 1 && <footer>
              <span className="prologue-progress" role="progressbar" aria-label="Intro screen"
                aria-valuemin={1} aria-valuenow={pageNumber} aria-valuemax={introPages.length}>
                {pageNumber}/{introPages.length}
              </span>
              {step >= 0 && <button type="button" aria-label="Continue" onClick={() => advance(narrative[step + 1] ?? 'question')}>
                <svg aria-hidden="true" width="24" height="24" viewBox="0 0 24 24" fill="currentColor">
                  <path d="M5 4v16l12-8zM18 4h2v16h-2z" />
                </svg>
              </button>}
            </footer>}
            {screen === 'question' && <>
              <h1 className="prologue-copy">Will U fund her BBL or hold the Bronzes in the West?</h1>
              <div className="intro-responses" aria-busy={pending}>
                <button disabled={pending} onClick={() => decide('FUND')}>FUND</button>
                <button disabled={pending} onClick={() => decide('HOLD')}>HOLD</button>
              </div>
              {failed && <p role="alert">Couldn’t save your choice. Please try again.</p>}
            </>}
            {screen === 'mission' && (sceneFailed
              ? <p role="alert">The scene couldn’t load. Check your connection and WebGL support, then reload.</p>
              : <MissionBriefing playerCount={supporters} reduced={reduced} />)}
            {screen === 'hold' && hold !== null && <>
              <h1>The Bronzes remain in the West.</h1>
              <strong aria-live="polite" className="prologue-type" style={{ '--digits': hold.toLocaleString('en-US').length } as CSSProperties}>{hold.toLocaleString('en-US')}</strong>
              <p>Visitors have chosen to HOLD.</p>
              <button onClick={() => advance('question')}>RECONSIDER</button>
            </>}
          </div>
        </section>
      )}
    </>
  );
}
