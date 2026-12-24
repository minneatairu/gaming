'use client';

import GameButton from '@/components/GameButton';
import HowToPlayModal from '@/components/venus-scene/HowToPlayModal';
import SceneInfoModal from '@/components/venus-scene/SceneInfoModal';
import { useCallback, useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { createTitleTextShadow, TITLE_TEXT_COLORS } from '@/lib/title-theme';

import { characterShadow } from '../../public/episode-one/character-shadow';
import MissionBriefing, { IntroNumber } from './MissionBriefing';
import Runway from './Runway';
import { readPreferences, volume } from '../../public/episode-one/preferences';
import { AuctionContext } from './AuctionItem';
import { PlayerUsernameContext } from './PlayerUsername';
import { ensureUsername } from './username';
import { generateAuctionList } from '../auctioneer/generateAuctionList';
import items from '../auctioneer/items.json';
import { hasPrice } from '../auctioneer/proceeds';

const narrative = ['history', 'venus', 'terms'] as const;
const introSlideTimeMs = 5000;
const fundingReadTimeMs = 4000;
// Shared by the gameplay HUD and the intro, which are sibling elements.
const labelStyle = { '--venus-shadow': characterShadow(Math.PI / 4) } as CSSProperties;

type Screen = 'title' | typeof narrative[number] | 'question' | 'mission' | 'hold' | 'retry';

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
  const advance = useCallback((next: Screen) => {
    if (nextScreen) return;
    if (!page.current || reduced || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setScreen(next);
    } else {
      setNextScreen(next);
    }
  }, [nextScreen, reduced, setScreen]);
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
  const retrying = initialScreen === 'retry';
  const [fading, setFading] = useState(false);
  const [countComplete, setCountComplete] = useState(false);
  const [sceneError, setSceneError] = useState<string | null>(null);

  useEffect(() => {
    if (!preparing || preparedScene.current) return;
    const url = '/episode-one.js?v=bottom-left-notices-v1';
    const scene = import(/* webpackIgnore: true */ url).then(async module => {
      await module.ready;
      return module.beginEpisode;
    });
    preparedScene.current = scene;
    // A failed preload must not interrupt the intro or prevent HOLD.
    scene.catch(error => {
      console.error('Scene initialization failed', error);
      const reason = error instanceof Error ? error.message : '';
      setSceneError(
        reason === 'WebGL initialization failed' ? 'WebGL couldn’t start. Enable browser hardware acceleration and reload.'
          : reason === 'Venus could not load' ? 'Venus’s character model couldn’t load. Reload to try again.'
          : reason === 'CUPID models could not load' ? 'The CUPID character models couldn’t load. Reload to try again.'
          : error instanceof TypeError && /fetch|import|module/i.test(reason) ? 'The scene’s 3D files couldn’t download. Reload to try again.'
          : 'The scene encountered a startup error. Reload to try again.',
      );
    });
  }, [preparing]);

  const [playCount, setPlayCount] = useState<number | 'loading' | 'unavailable'>('loading');
  const playSession = useRef<string | null>(null);

  useEffect(() => {
    if (!entering) return;
    const controller = new AbortController();
    async function loadPlayCount() {
      let count: number | 'unavailable' = 'unavailable';
      try {
        const response = await fetch('/api/game-plays', { cache: 'no-store', signal: controller.signal });
        if (response.ok) {
          const { plays } = await response.json();
          if (Number.isSafeInteger(plays) && plays >= 0) count = plays;
        }
      } catch {
        // Leave the briefing playable if the counter cannot be loaded.
      }
      if (!controller.signal.aborted) setPlayCount(count);
    }
    void loadPlayCount();
    return () => controller.abort();
  }, [entering]);

  useEffect(() => {
    if (!(retrying || (entering && countComplete)) || !preparedScene.current) return;
    let disposed = false;
    let timer: number | undefined;
    // Give players time to read the final funding goal while the scene prepares.
    const briefing = retrying ? Promise.resolve() : new Promise<void>(resolve => {
      timer = window.setTimeout(resolve, fundingReadTimeMs);
    });
    Promise.all([briefing, preparedScene.current]).then(([, beginEpisode]) => {
      if (disposed) return;
      beginEpisode();
      if (retrying) setStarted(true);
      else setFading(true);
      playSession.current ??= globalThis.crypto?.randomUUID?.() ?? null;
      if (!playSession.current) return;
      void fetch('/api/game-plays', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sessionId: playSession.current }),
        keepalive: true,
      }).catch(() => {});
    }).catch(error => {
      if (disposed) return;
      console.error('Could not enter the scene', error);
      setSceneError(previous => previous ?? 'The scene couldn’t start. Reload to try again.');
    });
    return () => { disposed = true; clearTimeout(timer); };
  }, [entering, countComplete, retrying]);
  const [auction, setAuction] = useState<typeof items>([]);
  const [username, setUsername] = useState<string | null>(null);
  useEffect(() => {
    const retryPrefix = '#retry=';
    if (!window.location?.hash.startsWith(retryPrefix)) return;
    const url = new URL(window.location.href);
    const ids = new URLSearchParams(url.hash.slice(1)).get('retry')?.split(',') ?? [];
    url.hash = '';
    window.history.replaceState(window.history.state, '', url);
    if (ids.length !== 15 || new Set(ids).size !== 15) return;
    const catalogue = new Map(items.filter(hasPrice).map(item => [item.price_id, item]));
    const retryItems = ids.map(id => catalogue.get(id));
    if (!retryItems.every(item => item !== undefined)) return;
    setUsername(ensureUsername());
    setAuction(retryItems);
    setPreparing(true);
    setInitialScreen('retry');
  }, []);
  const [supporters, setSupporters] = useState<number | null>(null);
  const [hold, setHold] = useState<number | null>(null);
  const [pending, setPending] = useState(false);
  const [failed, setFailed] = useState(false);
  const submitting = useRef(false);
  const showingHold = screen === 'hold';
  // A successful HOLD is already included in the cumulative total.
  const otherHolds = hold === null ? null : Math.max(0, hold - 1).toLocaleString('en-US');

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
        setUsername(ensureUsername());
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

  const introPages: Screen[] = replaying ? ['title', ...narrative] : ['title', ...narrative, 'question'];
  const pageNumber = introPages.indexOf(screen) + 1;
  const nextSlide = pageNumber > 0 ? introPages[pageNumber] : undefined;
  useEffect(function scheduleIntroSlide() {
    if (screen === 'title' || (started && !replaying) || nextScreen || !nextSlide) return;
    const timer = window.setTimeout(() => advance(nextSlide), introSlideTimeMs);
    return () => window.clearTimeout(timer);
  }, [advance, nextScreen, nextSlide, replaying, screen, started]);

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


  const beginReplay = useCallback(() => {
    const info = document.getElementById('info-modal') as HTMLDialogElement | null;
    if (!info?.open || !replay.current || replay.current.open) return;
    replay.current.showModal();
    info.close();
    setReduced(readPreferences().reduced);
    setReplayScreen(narrative[0]);
  }, []);

  const openTitleModal = useCallback((id: 'how-to-play-modal' | 'info-modal', trigger: HTMLButtonElement) => {
    const dialog = document.getElementById(id) as HTMLDialogElement | null;
    if (!dialog || dialog.open) return;
    dialog.addEventListener('close', () => {
      trigger.focus({ preventScroll: true });
    }, { once: true });
    dialog.showModal();
    dialog.querySelector<HTMLElement>('[aria-selected="true"], section, button')?.focus({ preventScroll: true });
  }, []);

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
      style={{ ...labelStyle, '--digits': otherHolds === null ? undefined : otherHolds.length + 5 } as CSSProperties}
      data-mission={screen === 'mission' || undefined}
      className={fading && !started ? 'episode-entry episode-entry-exiting' : 'episode-entry'}
      data-reduced={reduced || undefined}
      aria-label="Unconditionally Yours"
      onAnimationEnd={event => {
        if (event.target === page.current && event.animationName === 'prologue-out' && nextScreen) {
          setScreen(nextScreen);
          setNextScreen(null);
        }
        if (event.target === event.currentTarget && event.animationName === 'episode-entry-exit') setStarted(true);
      }}
    >
      {(screen !== 'question' && pageNumber > 0) && <Runway visible={screen === 'title' || screen === 'venus'} />}
      <div key={screen} className="prologue-page" data-screen={screen} ref={page} tabIndex={-1}>
        {screen === 'title' && <>
          <div className="title-screen-stack">
            <h1 className="intro-title" aria-label="Unconditionally Yours"><span>Unconditionally Yours</span></h1>
            <nav className="title-menu" aria-label="Main menu">
              <GameButton size="large" fullWidth className="title-menu-primary" onClick={() => { setPreparing(true); advance('history'); }}>Play</GameButton>
              <GameButton size="regular" fullWidth className="title-menu-secondary" onClick={event => openTitleModal('how-to-play-modal', event.currentTarget)}>How to Play</GameButton>
              <GameButton size="regular" fullWidth className="title-menu-secondary" onClick={event => openTitleModal('info-modal', event.currentTarget)}>About</GameButton>
            </nav>
          </div>
          <div className="title-screen-meta">
            <span className="title-screen-copyright">© 2027 Minne Atairu</span>
            <span className="title-screen-version">v0.5.0 · ALPHA</span>
          </div>
        </>}
      {screen === 'history' && <>
  <p className="prologue-kicker">THE YEAR IS</p>
  <h1 className="prologue-type">2097</h1>
  <div className="prologue-copy">
    <p>All looted Benin Bronzes have been</p>
    <p>repatriated from Western Museums to</p>
    <p>Igùn Street, Benin City.</p>
  </div>
</>}
        {screen === 'venus' && <div className="resale-stage">
          <div className="resale-line">
            <div className="resale-lead">
              <h1 className="prologue-type">But<span aria-hidden="true">t</span></h1>
              Venus wants to resell them for a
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
            <p>Repatriation is unconditional.</p>
          </div>
          {replaying && <GameButton size="large" type="button" onClick={exitReplay}>Return to Game</GameButton>}
        </>}
        {pageNumber > 1 && <footer>
          <span className="prologue-progress" role="progressbar" aria-label="Intro screen"
            aria-valuemin={1} aria-valuenow={pageNumber} aria-valuemax={introPages.length}>
            {pageNumber}/{introPages.length}
          </span>
          <GameButton size="icon" type="button" aria-label="Previous slide" disabled={pending} onClick={previousSlide}>
            <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="currentColor">
              <path d="M19 4v16L7 12zM6 4H4v16h2z" />
            </svg>
          </GameButton>
          {nextSlide && <GameButton size="icon" type="button" aria-label="Continue" onClick={() => advance(nextSlide)}>
            <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="currentColor">
              <path d="M5 4v16l12-8zM18 4h2v16h-2z" />
            </svg>
          </GameButton>}
        </footer>}
        {screen === 'question' && <>
          <h1 className="prologue-copy" data-selected={pending || undefined}>
            Will U fund her <strong>BBL</strong> or hold the Benin Bronzes in the <strong>West</strong>?
          </h1>
          <div className="intro-responses" aria-busy={pending}>
            <GameButton size="large" disabled={pending} onClick={() => decide('FUND')}>Fund</GameButton>
            <GameButton size="large" disabled={pending} onClick={() => decide('HOLD')}>Hold</GameButton>
          </div>
          {failed && <p role="alert">Couldn’t save your choice. Please try again.</p>}
        </>}
        {screen === 'retry' && (sceneError
          ? <p role="alert">{sceneError}</p>
          : <p role="status">Loading Igùn Street…</p>)}
        {screen === 'mission' && (sceneError
          ? <p role="alert">{sceneError}</p>
          : <MissionBriefing onComplete={setCountComplete} playerCount={supporters} playCount={playCount} reduced={reduced} username={username} />)}
        {screen === 'hold' && otherHolds !== null && <>
          <h1>You have decided that Western museums will retain the Benin Bronzes based on the proposed plans for their use after repatriation.</h1>
          <IntroNumber prefix="You + " label={otherHolds} live />
          <p>Visitors have chosen to HOLD.</p>
          <GameButton size="large" onClick={() => advance('question')}>Reconsider</GameButton>
        </>}
      </div>
      {replaying && <GameButton size="small" className="exit-replay" type="button" onClick={exitReplay}>Exit Replay</GameButton>}
    </section>
  );

  return (
    <PlayerUsernameContext.Provider value={username}>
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
        data-retry={retrying || undefined}
        data-briefing={entering && !started || undefined}
        data-preloading={preparing && !entering && !started || undefined}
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
      <HowToPlayModal />
      <SceneInfoModal>
        <p><strong>BBL: Igún Street</strong> is a browser-based game that takes up a recurring argument against the repatriation of looted West African art: that its rightful owners might resell it.</p>
        <p>Set in a fictional post-repatriation world, the game follows Venus, who intends to finance her Brazilian butt lift (BBL) by selling Benin Bronzes. Guided by an AI-voiced auctioneer, players navigate a 3D environment, identify announced lots, and accumulate funds toward Venus’s surgery and recovery. The lots are priced using documented historical transactions involving Benin objects, spanning early colonial sales to contemporary auctions.</p>
        <p>Obstructing Venus are her CUPIDs, manifestations of her inner voices. Players must dodge, outrun, and outmaneuver them without destroying them.</p>
        <p>Through satire and gameplay, BBL interrogates the politics of ownership and self-determination following repatriation, asking whether the return of looted cultural property also entails the return of the right to decide its fate.</p>
        {started && <GameButton type="button" id="replay-intro" onClick={beginReplay}>Replay Intro</GameButton>}
      </SceneInfoModal>
    </PlayerUsernameContext.Provider>
  );
}
