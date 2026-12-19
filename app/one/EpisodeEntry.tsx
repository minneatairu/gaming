'use client';

import GameButton from '@/components/GameButton';
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { createTitleTextShadow, TITLE_TEXT_COLORS } from '@/lib/title-theme';

import { characterShadow } from '../../public/episode-one/character-shadow';
import MissionBriefing, { IntroNumber } from './MissionBriefing';
import Runway from './Runway';
import { readPreferences, volume } from '../../public/episode-one/preferences';
import { AuctionContext } from './AuctionItem';
import { generateAuctionList } from '../auctioneer/generateAuctionList';
import items from '../auctioneer/items.json';
import { hasPrice } from '../auctioneer/proceeds';

const narrative = ['history', 'future', 'venus', 'terms'] as const;
const fundingReadTimeMs = 4000;
const introChoiceKey = 'igun-street-intro-choice';
const introChoiceLifetimeMs = 24 * 60 * 60 * 1000;
// Shared by the gameplay HUD and the intro, which are sibling elements.
const labelStyle = { '--venus-shadow': characterShadow(Math.PI / 4) } as CSSProperties;

type Screen = 'title' | typeof narrative[number] | 'question' | 'mission' | 'hold';

export default function EpisodeEntry({ children }: { children: ReactNode }) {
  const [initialScreen, setInitialScreen] = useState<Screen>('title');
  const [replayScreen, setReplayScreen] = useState<Screen | null>(null);
  const replay = useRef<HTMLDialogElement>(null);
  const replaying = replayScreen !== null;
  const screen = replayScreen ?? initialScreen;
  const setScreen = replaying ? setReplayScreen : setInitialScreen;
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
    if (screen !== 'venus' || reduced || !page.current) return;
    const stage = page.current.querySelector<HTMLElement>('.resale-stage')!;
    const motion = window.matchMedia('(prefers-reduced-motion: no-preference)');
    const lead = stage.querySelector<HTMLElement>('.resale-lead')!;
    const letters = Array.from(stage.querySelectorAll<HTMLElement>('.resale-letter'));
    const glyphs = letters.map(letter => letter.querySelector('span')!);
    const fit = () => {
      if (!motion.matches) return;
      // Layout widths ignore the glyph transforms, including during a resize.
      const widths = glyphs.map(glyph => parseFloat(getComputedStyle(glyph).width));
      const total = widths.reduce((sum, width) => sum + width, 0);
      if (!total || !stage.clientWidth) return;
      const size = parseFloat(getComputedStyle(glyphs[0]).fontSize);
      const height = Math.min(stage.clientWidth * 0.42, stage.clientHeight * 0.76, stage.clientWidth * 0.94 * size / total);
      const lineWidth = lead.getBoundingClientRect().width + size * 0.28 + total;
      stage.style.setProperty('--start-edge', (stage.clientWidth - lineWidth) / 2 + 'px');
      stage.style.setProperty('--end-edge', (stage.clientWidth - total * height / size) / 2 + 'px');
      stage.style.setProperty('--rise', String(height / size));
      stage.style.setProperty('--label-offset', height * 0.41 + 'px');
      stage.style.setProperty('--inline-half', total / 2 + size * 0.14 + 'px');
      letters.forEach((letter, i) => letter.style.setProperty('--natural', widths[i] + 'px'));
    };
    const observer = new ResizeObserver(fit);
    observer.observe(stage);
    observer.observe(lead);
    glyphs.forEach(glyph => observer.observe(glyph));
    motion.addEventListener('change', fit);
    fit();
    return () => {
      observer.disconnect();
      motion.removeEventListener('change', fit);
    };
  }, [screen, reduced]);
  const [started, setStarted] = useState(false);
  // Keep the same inert scene mounted across Back, HOLD and reconsideration.
  const [preparing, setPreparing] = useState(false);
  const preparedScene = useRef<Promise<() => void> | null>(null);
  const entering = initialScreen === 'mission';
  const [fading, setFading] = useState(false);
  const [countComplete, setCountComplete] = useState(false);
  const [returningToGame, setReturningToGame] = useState(false);
  const [sceneFailed, setSceneFailed] = useState(false);

  useEffect(() => {
    if (!preparing || preparedScene.current) return;
    const url = '/episode-one.js?v=preload';
    const scene = import(/* webpackIgnore: true */ url).then(async module => {
      await module.ready;
      return module.beginEpisode;
    });
    preparedScene.current = scene;
    // A failed preload must not interrupt the intro or prevent HOLD.
    scene.catch(error => {
      console.error('Scene initialization failed', error);
      setSceneFailed(true);
    });
  }, [preparing]);

  useEffect(() => {
    if (!entering || !countComplete || !preparedScene.current) return;
    let disposed = false;
    let timer: number;
    // Give players time to read the final funding goal while the scene prepares.
    const briefing = new Promise<void>(resolve => {
      timer = window.setTimeout(resolve, returningToGame ? 0 : fundingReadTimeMs);
    });
    Promise.all([briefing, preparedScene.current]).then(([, beginEpisode]) => {
      if (disposed) return;
      beginEpisode();
      setFading(true);
    }).catch(() => { if (!disposed) setSceneFailed(true); });
    return () => { disposed = true; clearTimeout(timer); };
  }, [entering, countComplete, returningToGame]);
  const [auction, setAuction] = useState<typeof items>([]);
  const [supporters, setSupporters] = useState<number | null>(null);
  const [hold, setHold] = useState<number | null>(null);
  const [pending, setPending] = useState(false);
  const [failed, setFailed] = useState(false);
  const submitting = useRef(false);
  const showingHold = screen === 'hold';
  const checkedRememberedChoice = useRef(false);

  useEffect(() => {
    if (checkedRememberedChoice.current) return;
    checkedRememberedChoice.current = true;
    try {
      const raw = localStorage.getItem(introChoiceKey);
      if (!raw) return;
      const { choice, savedAt, hold } = JSON.parse(raw);
      const age = Date.now() - savedAt;
      if (!Number.isFinite(savedAt) || age < 0 || age >= introChoiceLifetimeMs) return;
      if (choice === 'HOLD' && Number.isSafeInteger(hold) && hold >= 0) {
        setHold(hold);
        setInitialScreen('hold');
      } else if (choice === 'FUND') {
        setReturningToGame(true);
        setPreparing(true);
        setAuction(generateAuctionList(items.filter(hasPrice)));
        setCountComplete(true);
        setInitialScreen('mission');
      }
    } catch {
      // If browser storage is unavailable or invalid, use the normal intro.
    }
  }, []);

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
      try {
        localStorage.setItem(introChoiceKey, JSON.stringify({ choice, savedAt: Date.now(), hold: data.hold }));
      } catch {
        // A confirmed choice still takes effect if it cannot be remembered.
      }
      if (choice === 'HOLD') {
        setHold(data.hold);
        advance('hold');
      } else {
        setSupporters(Number.isSafeInteger(data.fund) && data.fund >= 0 ? data.fund : null);
        setAuction(generateAuctionList(items.filter(hasPrice)));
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
  const introPages: Screen[] = ['title', ...narrative, 'question'];
  const pageNumber = introPages.indexOf(screen) + 1;
  function previousSlide() {
    if (pageNumber < 2 || nextScreen || submitting.current) return;
    setFailed(false);
    advance(introPages[pageNumber - 2]);
    if (typeof AudioContext === 'undefined') return;
    const level = volume(readPreferences(), 'effects');
    if (!level) return;
    // A brief descending cue follows the game's effects volume.
    try {
      const audio = new AudioContext();
      const tone = audio.createOscillator();
      const gain = audio.createGain();
      const now = audio.currentTime;
      tone.frequency.setValueAtTime(520, now);
      tone.frequency.exponentialRampToValueAtTime(320, now + .1);
      gain.gain.setValueAtTime(0, now);
      gain.gain.linearRampToValueAtTime(.08 * level, now + .008);
      gain.gain.linearRampToValueAtTime(0, now + .11);
      tone.connect(gain).connect(audio.destination);
      tone.onended = () => { void audio.close(); };
      tone.start();
      tone.stop(now + .12);
    } catch { /* Navigation remains available without audio. */ }
  }
  const sceneRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const scene = sceneRef.current;
    if (!scene) return;
    scene.inert = !started;
    if (started) scene.focus({ preventScroll: true });
  }, [started]);


  useEffect(() => {
    if (!started) return;
    const info = sceneRef.current?.querySelector<HTMLDialogElement>('#info-modal');
    const button = info?.querySelector('#replay-intro');
    if (!info || !button) return;
    function beginReplay() {
      if (!info?.open || !replay.current || replay.current.open) return;
      info.close();
      replay.current.showModal();
      setReduced(readPreferences().reduced);
      setReplayScreen(narrative[0]);
    }
    button.addEventListener('click', beginReplay);
    return () => button.removeEventListener('click', beginReplay);
  }, [started]);

  function exitReplay() {
    setNextScreen(null);
    setReplayScreen(null);
    replay.current?.close();
  }

  const colors = TITLE_TEXT_COLORS;
  const titleShadow = createTitleTextShadow(colors.shadow, 40);
  const titleColor = colors.primary;

  const intro = (!started || replaying) && (
    <section
      data-leaving={nextScreen || undefined}
      style={{ ...labelStyle, '--digits': hold?.toLocaleString('en-US').length } as CSSProperties}
      data-mission={screen === 'mission' || undefined}
      className={fading && !started ? 'episode-entry episode-entry-exiting' : 'episode-entry'}
      data-reduced={reduced || undefined}
      aria-label={screen === 'title' ? 'Igùn Street' : 'Igún Street'}
      onAnimationEnd={event => {
        if (event.target === page.current && event.animationName === 'prologue-out' && nextScreen) {
          setScreen(nextScreen);
          setNextScreen(null);
        }
        if (event.target === event.currentTarget && event.animationName === 'episode-entry-exit') setStarted(true);
      }}
    >
      {(screen === 'title' || step >= 0) && <Runway visible={screen === 'title' || screen === 'venus'} />}
      <div key={screen} className="prologue-page" data-screen={screen} ref={page} tabIndex={-1}>
        {screen === 'title' && <>
          <h1 className="intro-title" aria-label="Igùn Street"><span>Igùn</span><span>Street</span></h1>
          <GameButton size="large" onClick={() => { setPreparing(true); advance('history'); }}>Play</GameButton>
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
        {screen === 'venus' && <div className="resale-stage">
          <div className="resale-line">
            <div className="resale-lead">
              <h1 className="prologue-type">But<span aria-hidden="true">t</span></h1>
              Venus wants to resell them to fund a
            </div>
            <span className="resale-bbl" role="img" aria-label="BBL, Brazilian Butt Lift">
              {['Brazilian', 'Butt', 'Lift'].map(word =>
                <span className="resale-letter" key={word}>
                  <span>{word[0]}</span><small>{word}</small>
                </span>)}
            </span>
          </div>
        </div>}
        {screen === 'terms' && <>
          <h1 className="prologue-type">After all,</h1>
          <div className="prologue-copy">
            <p>Repatriation has no terms &amp; conditions.</p>
          </div>
        </>}
        {pageNumber > 1 && <footer>
          <span className="prologue-progress" role="progressbar" aria-label="Intro screen"
            aria-valuemin={1} aria-valuenow={pageNumber} aria-valuemax={introPages.length}>
            {pageNumber}/{introPages.length}
          </span>
          <GameButton size="icon" type="button" aria-label="Previous slide" disabled={pending} onClick={previousSlide}>
            <svg aria-hidden="true" width="24" height="24" viewBox="0 0 24 24" fill="currentColor">
              <path d="M19 4v16L7 12zM6 4H4v16h2z" />
            </svg>
          </GameButton>
          {step >= 0 && <GameButton size="icon" type="button" aria-label="Continue" onClick={() => advance(narrative[step + 1] ?? 'question')}>
            <svg aria-hidden="true" width="24" height="24" viewBox="0 0 24 24" fill="currentColor">
              <path d="M5 4v16l12-8zM18 4h2v16h-2z" />
            </svg>
          </GameButton>}
        </footer>}
        {screen === 'question' && <>
          <h1 className="prologue-copy" data-selected={pending || undefined}>
            Will U fund her <strong>BBL</strong> or hold the Benin Bronzes in the <strong>West</strong>?
          </h1>
          {replaying ? <GameButton size="large" type="button" onClick={exitReplay}>Return to Game</GameButton> :
          <div className="intro-responses" aria-busy={pending}>
            <GameButton size="large" disabled={pending} onClick={() => decide('FUND')}>FUND</GameButton>
            <GameButton size="large" disabled={pending} onClick={() => decide('HOLD')}>HOLD</GameButton>
          </div>}
          {!replaying && failed && <p role="alert">Couldn’t save your choice. Please try again.</p>}
        </>}
        {screen === 'mission' && (sceneFailed
          ? <p role="alert">The scene couldn’t load. Check your connection and WebGL support, then reload.</p>
          : returningToGame ? <p role="status">Loading Igùn Street…</p>
          : <MissionBriefing onComplete={setCountComplete} playerCount={supporters} reduced={reduced} />)}
        {screen === 'hold' && hold !== null && <>
          <h1>The Bronzes remain in the West.</h1>
          <IntroNumber label={hold.toLocaleString('en-US')} live />
          <p>Visitors have chosen to HOLD.</p>
          <GameButton size="large" onClick={() => advance('question')}>RECONSIDER</GameButton>
        </>}
      </div>
      {replaying && <GameButton size="small" className="exit-replay" type="button" onClick={exitReplay}>Exit Replay</GameButton>}
    </section>
  );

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
        data-idia={preparing ? 'B' : undefined}
        data-preloading={preparing && !entering || undefined}
        data-revealing={fading && !started || undefined}
        aria-hidden={started ? undefined : true}
      >
        <AuctionContext.Provider value={auction}>{preparing && children}</AuctionContext.Provider>
      </div>
      {!replaying && intro}
      <dialog id="intro-replay" ref={replay} aria-label="Replay Intro"
        onCancel={event => { event.preventDefault(); exitReplay(); }}
        onKeyDown={event => {
          event.stopPropagation();
          if (!replaying || event.altKey || event.ctrlKey || event.metaKey) return;
          const offset = event.key === 'ArrowLeft' ? -1 : event.key === 'ArrowRight' ? 1 : 0;
          const next = introPages[pageNumber - 1 + offset];
          if (offset && next) {
            event.preventDefault();
            if (offset < 0) previousSlide();
            else advance(next);
          }
        }}>
        {replaying && intro}
      </dialog>
    </>
  );
}
