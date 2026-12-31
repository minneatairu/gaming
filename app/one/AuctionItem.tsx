'use client';

import GameButton from '@/components/GameButton';
import { createPortal } from 'react-dom';
import { createContext, useContext, useEffect, useRef, useState } from 'react';
import { useAuctioneer } from '../auctioneer/useAuctioneer';
import s from '../auctioneer/catalogue.module.css';
import catalogue from '../auctioneer/items.json';

import { auctionPrice, pickup } from '../auctioneer/proceeds';
import RestitutionRadioHud from './RestitutionRadioHud';
import { rememberBroadcast, type RadioAnnouncement } from './radioHistory';
import { bronzeAnnouncementScript } from './restitutionFmScript';
import type { RestitutionFmBroadcastDirector } from './restitutionFmBroadcastDirector';

export const AuctionContext = createContext<typeof catalogue>([]);
export const AuctionEligibilityContext = createContext<string[]>([]);
export const RestitutionFmContext = createContext<{ enabled: boolean; director: RestitutionFmBroadcastDirector<(typeof catalogue)[number]> | null }>({ enabled: false, director: null });

export default function AuctionItem() {
  // Share the existing minimap anchor without adding a wrapper or changing its layout.
  const [radioHost, setRadioHost] = useState<HTMLElement | null>(null);
  useEffect(() => {
    setRadioHost(document.getElementById('episode-stats'));
  }, []);
  const [index, setIndex] = useState(0);
  const [broadcastHistory, setBroadcastHistory] = useState<RadioAnnouncement[]>([]);
  const [powerReaction, setPowerReaction] = useState<{ playing: boolean; analyser: AnalyserNode | null }>({ playing: false, analyser: null });
  const [nepaOutage, setNepaOutage] = useState(false);
  const [paused, setPaused] = useState(false);
  const [gameOver, setGameOver] = useState(false);
  const [cupidOwnedIds, setCupidOwnedIds] = useState<string[]>([]);
  const items = useContext(AuctionContext);
  const eligibleIds = useContext(AuctionEligibilityContext);
  const { enabled: fmEnabled, director: fmDirector } = useContext(RestitutionFmContext);
  const [fmTitle, setFmTitle] = useState<string | null>(null);
  const [fmFallbackText, setFmFallbackText] = useState<string | null>(null);
  const tutorialAnnouncement = useRef<{ id: string; token: number } | null>(null);
  const announcementEnded = () => {
    const request = tutorialAnnouncement.current;
    tutorialAnnouncement.current = null;
    if (request) window.dispatchEvent(new CustomEvent('venus-tutorial-announcement-ended', { detail: request }));
  };
  const { player, setPlaying, playing, active, captions, loading, error, read, stop, analyser, muted } =
    useAuctioneer(announcementEnded, { enableOutdoorPa: true, onBroadcast: id => {
      const broadcast = catalogue.find(item => item.price_id === id);
      if (broadcast) setBroadcastHistory(history => rememberBroadcast(history, { id, text: `${broadcast.object_name}.` }));
    } });
  const nepaResumeIdRef = useRef<string | null>(null);
  const activeRef = useRef(active);
  const pausedRef = useRef(paused);
  const nepaOutageRef = useRef(nepaOutage);
  const gameOverRef = useRef(gameOver);
  const cupidOwnedRef = useRef(cupidOwnedIds);
  const readRef = useRef(read);

  activeRef.current = active;
  pausedRef.current = paused;
  nepaOutageRef.current = nepaOutage;
  gameOverRef.current = gameOver;
  cupidOwnedRef.current = cupidOwnedIds;
  readRef.current = read;

  useEffect(() => {
    const announce = (event: Event) => {
      const detail = (event as CustomEvent<{ id: string; token: number }>).detail;
      if (!detail?.id || !items.some(item => item.price_id === detail.id)) return;
      tutorialAnnouncement.current = detail;
      nepaResumeIdRef.current = null;
      void readRef.current?.(detail.id, { tutorial: true });
    };
    const clear = () => { tutorialAnnouncement.current = null; };
    const visibility = () => {
      if (!tutorialAnnouncement.current || !player.current?.src) return;
      if (document.hidden) player.current.pause();
      else if (!pausedRef.current) void player.current.play().catch(() => {});
    };
    document.addEventListener('visibilitychange', visibility);
    window.addEventListener('venus-tutorial-announcement', announce);
    window.addEventListener('venus-tutorial-announcement-stop', clear);
    return () => { document.removeEventListener('visibilitychange', visibility); window.removeEventListener('venus-tutorial-announcement', announce); window.removeEventListener('venus-tutorial-announcement-stop', clear); };
  }, [items]);
  useEffect(() => {
    if (error && tutorialAnnouncement.current) window.dispatchEvent(new CustomEvent('venus-tutorial-announcement-error', {
      detail: { ...tutorialAnnouncement.current, message: error },
    }));
  }, [error]);

  useEffect(() => {
    const reaction = (event: Event) => {
      const detail = (event as CustomEvent<{ state?: string; playing: boolean; analyser?: AnalyserNode }>).detail;
      setPowerReaction({ playing: detail?.state === 'on' && detail.playing, analyser: detail?.analyser ?? null });
    };
    window.addEventListener('venus-radio-power-reaction', reaction);
    return () => window.removeEventListener('venus-radio-power-reaction', reaction);
  }, []);
  useEffect(() => {
    const beginAuction = (event: Event) => {
      const detail = (event as CustomEvent<{ replaying: boolean }>).detail;
      if (fmEnabled || detail?.replaying || pausedRef.current || gameOverRef.current) return;
      const item = items[index < items.length ? index : 0];
      if (item) void readRef.current?.(item.price_id);
    };
    window.addEventListener('venus-mission-start', beginAuction);
    return () => window.removeEventListener('venus-mission-start', beginAuction);
  }, [items, index, fmEnabled]);

  useEffect(() => {
    setIndex(0);
    setCupidOwnedIds([]);
    nepaResumeIdRef.current = null;
  }, [items]);

  useEffect(() => {
    const sceneRoot = document.querySelector('.episode-one');
    if (sceneRoot?.getAttribute('data-nepa-outage') === 'true') {
      setNepaOutage(true);
    }

    const handlePause = () => {
      setPaused(true);
      nepaResumeIdRef.current = null;
      if (tutorialAnnouncement.current || fmEnabled) player.current?.pause(); else stop?.();
    };
    const handleResume = () => {
      if (!document.body.classList.contains('episode-info-modal-open')) {
        setPaused(false);
        if ((tutorialAnnouncement.current || fmEnabled) && player.current?.src) void player.current.play().catch(() => {});
      }
    };
    const handleModalOpen = () => {
      setPaused(true);
      nepaResumeIdRef.current = null;
      if (tutorialAnnouncement.current || fmEnabled) player.current?.pause(); else stop?.();
    };
    const handleModalClose = () => {
      setPaused(false);
      if ((tutorialAnnouncement.current || fmEnabled) && player.current?.src) void player.current.play().catch(() => {});
    };
    const handleGameOver = () => {
      setGameOver(true);
      nepaResumeIdRef.current = null;
      stop?.();
    };
    const handlePowerChange = (event: Event) => {
      const blackout = Boolean((event as CustomEvent<{ blackout?: boolean }>).detail?.blackout);
      setNepaOutage(blackout);
      if (blackout && activeRef.current && !cupidOwnedRef.current.includes(activeRef.current)) {
        nepaResumeIdRef.current = activeRef.current;
      }
      if (blackout) { if (fmEnabled) player.current?.pause(); else stop?.(); }
      if (!blackout && fmEnabled && player.current?.src && !pausedRef.current) void player.current.play().catch(() => {});
      if (!blackout && nepaResumeIdRef.current) {
        const resumeId = nepaResumeIdRef.current;
        nepaResumeIdRef.current = null;
        if (
          !pausedRef.current &&
          !gameOverRef.current &&
          !cupidOwnedRef.current.includes(resumeId) &&
          items.some(entry => entry.price_id === resumeId)
        ) {
          void readRef.current?.(resumeId);
        }
      }
    };
    const handleCupidCollected = (event: Event) => {
      const detail = (event as CustomEvent<{ id?: string }>).detail;
      const collectedId = detail?.id;
      if (!collectedId) return;
      setCupidOwnedIds(prev => (prev.includes(collectedId) ? prev : [...prev, collectedId]));
      if (nepaResumeIdRef.current === collectedId) {
        nepaResumeIdRef.current = null;
      }
      if (active === collectedId) {
        stop?.();
      }
      setIndex(current => {
        if (!items.length || items[current]?.price_id !== collectedId) return current;
        for (let step = 1; step < items.length; step++) {
          const nextIdx = (current + step) % items.length;
          if (items[nextIdx]?.price_id !== collectedId) return nextIdx;
        }
        return current;
      });
    };
    const handleRoundAdvanced = () => {
      nepaResumeIdRef.current = null;
      stop?.();
      setCupidOwnedIds([]);
      setIndex(0);
    };

    window.addEventListener('venus-pause', handlePause);
    window.addEventListener('venus-resume', handleResume);
    window.addEventListener('venus-game-over', handleGameOver);
    window.addEventListener('venus-info-modal-open', handleModalOpen);
    window.addEventListener('venus-info-modal-close', handleModalClose);
    window.addEventListener('venus-power-change', handlePowerChange);
    window.addEventListener('venus-cupid-bronze-collected', handleCupidCollected);
    const handleChapterIntro = () => {
      nepaResumeIdRef.current = null;
      stop?.();
    };
    window.addEventListener('venus-chapter-intro', handleChapterIntro);
    window.addEventListener('venus-auction-round-advanced', handleRoundAdvanced);
    return () => {
      window.removeEventListener('venus-pause', handlePause);
      window.removeEventListener('venus-resume', handleResume);
      window.removeEventListener('venus-game-over', handleGameOver);
      window.removeEventListener('venus-info-modal-open', handleModalOpen);
      window.removeEventListener('venus-info-modal-close', handleModalClose);
      window.removeEventListener('venus-power-change', handlePowerChange);
      window.removeEventListener('venus-cupid-bronze-collected', handleCupidCollected);
      window.removeEventListener('venus-chapter-intro', handleChapterIntro);
      window.removeEventListener('venus-auction-round-advanced', handleRoundAdvanced);
    };
  }, [active, items, stop, fmEnabled]);

  useEffect(() => {
    if (!fmEnabled || !fmDirector) return;
    const requestAnnouncement = (event: Event) => {
      const id = (event as CustomEvent<{ id?: string }>).detail?.id;
      const bronze = items.find(item => item.price_id === id);
      if (!id || !bronze) return;
      const text = bronzeAnnouncementScript(bronze);
      setFmFallbackText(null);
      const fallback = () => {
        setFmFallbackText(text);
        if (fmDirector.beginAnnouncement(id, text)) fmDirector.finishAnnouncement();
      };
      void readRef.current?.(id, {
        fm: true,
        canPlay: () => !pausedRef.current && !nepaOutageRef.current,
        onStart: () => { fmDirector.beginAnnouncement(id, text); },
        onEnd: () => fmDirector.finishAnnouncement(),
        onError: fallback,
      });
    };
    const announced = (event: Event) => {
      setFmTitle((event as CustomEvent<{ title: string }>).detail?.title ?? null);
    };
    const stopFm = () => { stop?.(true); fmDirector.finishAnnouncement(); };
    window.addEventListener('venus-fm-announcement-request', requestAnnouncement);
    window.addEventListener('venus-fm-announced', announced);
    window.addEventListener('venus-fm-complete', stopFm);
    window.addEventListener('venus-auction-round-advanced', stopFm);
    window.addEventListener('venus-game-over', stopFm);
    return () => {
      window.removeEventListener('venus-fm-announcement-request', requestAnnouncement);
      window.removeEventListener('venus-fm-announced', announced);
      window.removeEventListener('venus-fm-complete', stopFm);
      window.removeEventListener('venus-auction-round-advanced', stopFm);
      window.removeEventListener('venus-game-over', stopFm);
      stop?.(true);
    };
  }, [fmEnabled, fmDirector, items, stop]);

  if (!items.length) return null;
  const safeIndex = index < items.length ? index : 0;
  const item = items[safeIndex];
  const inCupidPossession = cupidOwnedIds.includes(item.price_id);

  function move(step: number) {
    nepaResumeIdRef.current = null;
    stop?.();
    setIndex(i => (i + step + items.length) % items.length);
  }
  function listen() {
    if (nepaOutage || inCupidPossession) return;
    nepaResumeIdRef.current = null;
    read?.(item.price_id);
  }

  const showCaption = captions && playing && !nepaOutage && active === item.price_id;

  return (
    <>
      <audio ref={player} onPlaying={() => setPlaying?.(true)}
        onWaiting={() => setPlaying?.(false)} onPause={() => setPlaying?.(false)} />
      {showCaption && (
        <p data-auction-caption="" className={s.subtitle} aria-live="polite">{item.object_name}.</p>
      )}
      <aside className="auction-item" data-tutorial-hud="auction"
        data-announcing={playing && !nepaOutage && !inCupidPossession ? active : ''}
        data-current-id={fmEnabled ? '' : item?.price_id ?? ''}
        data-pickups={JSON.stringify(items.map(pickup))}
        data-eligible-ids={JSON.stringify(eligibleIds)}
        aria-label="Restitution FM item">
        <div className="auction-nav">
          <span>Restitution FM item</span>
          <GameButton size="icon" type="button" disabled={inCupidPossession}
            aria-label={inCupidPossession ? 'In CUPID possession' : active ? 'Stop Restitution FM' : 'Listen to this item'}
            title={inCupidPossession ? 'In CUPID possession' : nepaOutage ? 'Off air (NEPA outage)' : active ? 'Stop' : 'Listen'} onClick={listen}>
            {loading ? '…' : <svg width="14" height="14" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
              <path d={active ? 'M2 2H14V14H2Z' : 'M3 1L15 8L3 15Z'} />
            </svg>}
          </GameButton>
          <GameButton size="icon" type="button" aria-label="Previous item" onClick={() => move(-1)}>
            <svg width="9" height="11" viewBox="0 0 10 12" aria-hidden="true"><path d="M8 1.5L1.5 6L8 10.5V1.5Z" fill="currentColor" /></svg>
          </GameButton>
          <span>{safeIndex + 1} / {items.length}</span>
          <GameButton size="icon" type="button" aria-label="Next item" onClick={() => move(1)}>
            <svg width="9" height="11" viewBox="0 0 10 12" aria-hidden="true"><path d="M2 1.5L8.5 6L2 10.5V1.5Z" fill="currentColor" /></svg>
          </GameButton>
        </div>
        <div aria-live="polite" aria-atomic="true">
          <strong style={showCaption ? { visibility: 'hidden' } : undefined}>{item.object_name}</strong>
          <div className="auction-price">
            <span>{inCupidPossession ? 'In CUPID possession' : item.year}</span>
            <span>{auctionPrice(item)}</span>
          </div>
        </div>
        {error && <p role="alert">{error}</p>}
      </aside>
      {radioHost && createPortal(<RestitutionRadioHud
        announcements={fmEnabled ? [] : broadcastHistory}
        simpleTitle={fmEnabled ? (fmFallbackText ?? fmTitle) : undefined}
        analyser={powerReaction.analyser ?? analyser ?? null}
        speaking={Boolean(((playing && !muted) || powerReaction.playing) && !nepaOutage && !paused && !gameOver)}
        offAir={nepaOutage}
        paused={paused || gameOver}
      />, radioHost)}
    </>
  );
}

