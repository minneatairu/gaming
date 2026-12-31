'use client';

import GameButton from '@/components/GameButton';
import { createPortal } from 'react-dom';
import { createContext, useContext, useEffect, useRef, useState } from 'react';
import { cacheFmClip, hasCachedFmClip, useAuctioneer } from '../auctioneer/useAuctioneer';
import s from '../auctioneer/catalogue.module.css';
import catalogue from '../auctioneer/items.json';

import { auctionPrice, pickup } from '../auctioneer/proceeds';
import RestitutionRadioHud from './RestitutionRadioHud';
import RestitutionFmPlayer, { type FmTrack } from './RestitutionFmPlayer';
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
  const [fmTracks, setFmTracks] = useState<FmTrack[]>([]);
  const [fmSelectedId, setFmSelectedId] = useState<string | null>(null);
  const [fmReplaying, setFmReplaying] = useState(false);
  const [fmNewLive, setFmNewLive] = useState(false);
  const [fmPosition, setFmPosition] = useState({ currentTime: 0, duration: 0 });
  const fmReplayingRef = useRef(false);
  const fmUserPausedRef = useRef(false);
  const fmSelectedIdRef = useRef<string | null>(null);
  const fmSessionRef = useRef(0);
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

  const resetFmPlayer = () => {
    fmSessionRef.current++;
    fmReplayingRef.current = false;
    fmUserPausedRef.current = false;
    setFmTracks([]);
    setFmSelectedId(null);
    setFmReplaying(false);
    setFmNewLive(false);
    setFmPosition({ currentTime: 0, duration: 0 });
  };

  useEffect(() => {
    const modeChanged = () => resetFmPlayer();
    window.addEventListener('venus-fm-mode-changed', modeChanged);
    return () => window.removeEventListener('venus-fm-mode-changed', modeChanged);
  }, []);

  const replayFm = (id: string) => {
    if (!fmTracks.some(track => track.id === id)) return;
    fmReplayingRef.current = true;
    fmUserPausedRef.current = false;
    setFmReplaying(true);
    setFmSelectedId(id);
    setFmPosition({ currentTime: 0, duration: 0 });
    stop?.(true);
    const pendingId = fmDirector?.snapshot.pendingId;
    if (pendingId) {
      const pending = items.find(item => item.price_id === pendingId);
      if (pending) {
        const text = bronzeAnnouncementScript(pending);
        if (fmDirector?.beginAnnouncement(pendingId, text)) fmDirector.finishAnnouncement();
        const session = fmSessionRef.current;
        void cacheFmClip(pendingId).then(cached => {
          if (cached && session === fmSessionRef.current)
            setFmTracks(history => history.map(track => track.id === pendingId ? { ...track, cached: true } : track));
        });
      }
    }
    fmDirector?.finishAnnouncement();
    if (!nepaOutageRef.current && !pausedRef.current && hasCachedFmClip(id))
      void readRef.current?.(id, { fm: true, replay: true });
  };

  const returnFmLive = () => {
    if (!fmReplayingRef.current) { setFmNewLive(false); return; }
    fmReplayingRef.current = false;
    fmUserPausedRef.current = false;
    setFmReplaying(false);
    setFmNewLive(false);
    const latest = fmTracks[0];
    setFmSelectedId(latest?.id ?? null);
    setFmPosition({ currentTime: 0, duration: 0 });
    stop?.(true);
    if (latest && !nepaOutageRef.current && !pausedRef.current && hasCachedFmClip(latest.id))
      void readRef.current?.(latest.id, { fm: true, replay: true });
  };

  activeRef.current = active;
  fmSelectedIdRef.current = fmSelectedId;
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
    resetFmPlayer();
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
        if ((tutorialAnnouncement.current || (fmEnabled && !fmUserPausedRef.current && activeRef.current && activeRef.current === fmSelectedIdRef.current)) && player.current?.src) void player.current.play().catch(() => {});
      }
    };
    const handleModalOpen = () => {
      setPaused(true);
      nepaResumeIdRef.current = null;
      if (tutorialAnnouncement.current || fmEnabled) player.current?.pause(); else stop?.();
    };
    const handleModalClose = () => {
      setPaused(false);
      if ((tutorialAnnouncement.current || (fmEnabled && !fmUserPausedRef.current && activeRef.current && activeRef.current === fmSelectedIdRef.current)) && player.current?.src) void player.current.play().catch(() => {});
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
      if (!blackout && fmEnabled && player.current?.src && !pausedRef.current && !fmUserPausedRef.current &&
          activeRef.current && activeRef.current === fmSelectedIdRef.current) void player.current.play().catch(() => {});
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
      resetFmPlayer();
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
      const fallback = () => {
        if (fmDirector.beginAnnouncement(id, text)) fmDirector.finishAnnouncement();
      };
      if (fmReplayingRef.current || fmUserPausedRef.current) {
        const session = fmSessionRef.current;
        void cacheFmClip(id).then(cached => {
          if (session !== fmSessionRef.current) return;
          if (!fmReplayingRef.current && !fmUserPausedRef.current && cached) {
            void readRef.current?.(id, { fm: true, replay: true,
              onStart: () => { fmDirector.beginAnnouncement(id, text); },
              onEnd: () => fmDirector.finishAnnouncement(),
              onError: fallback });
          } else if (fmDirector.beginAnnouncement(id, text)) fmDirector.finishAnnouncement();
        });
        return;
      }
      setFmPosition({ currentTime: 0, duration: 0 });
      void readRef.current?.(id, {
        fm: true,
        canPlay: () => !pausedRef.current && !nepaOutageRef.current,
        onStart: () => { fmDirector.beginAnnouncement(id, text); },
        onEnd: () => fmDirector.finishAnnouncement(),
        onError: fallback,
      });
    };
    const announced = (event: Event) => {
      const detail = (event as CustomEvent<{ id: string; title: string }>).detail;
      if (!detail?.id) return;
      setFmTracks(history => [{ id: detail.id, title: detail.title, collected: false, cached: hasCachedFmClip(detail.id) },
        ...history.filter(track => track.id !== detail.id)]);
      if (fmReplayingRef.current) setFmNewLive(true);
      else { setFmSelectedId(detail.id); setFmPosition({ currentTime: 0, duration: 0 }); }
    };
    const collected = (event: Event) => {
      const detail = (event as CustomEvent<{ id?: string; transferred?: boolean }>).detail;
      if (event.type === 'venus-rb2-extraction-departed' && !detail?.transferred) return;
      const id = detail?.id;
      if (id) setFmTracks(history => history.map(track => track.id === id ? { ...track, collected: true } : track));
    };
    const stopFm = () => { stop?.(true); fmDirector.finishAnnouncement(); };
    window.addEventListener('venus-fm-announcement-request', requestAnnouncement);
    window.addEventListener('venus-fm-announced', announced);
    window.addEventListener('bbl-fund-pickup', collected);
    window.addEventListener('venus-cupid-bronze-collected', collected);
    window.addEventListener('venus-rb2-extraction-departed', collected);
    window.addEventListener('venus-fm-complete', stopFm);
    window.addEventListener('venus-auction-round-advanced', stopFm);
    window.addEventListener('venus-game-over', stopFm);
    return () => {
      window.removeEventListener('venus-fm-announcement-request', requestAnnouncement);
      window.removeEventListener('venus-fm-announced', announced);
      window.removeEventListener('bbl-fund-pickup', collected);
      window.removeEventListener('venus-cupid-bronze-collected', collected);
      window.removeEventListener('venus-rb2-extraction-departed', collected);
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
        onWaiting={() => setPlaying?.(false)} onPause={() => setPlaying?.(false)}
        onEnded={() => setPlaying?.(false)}
        onTimeUpdate={event => { if (fmEnabled && activeRef.current === fmSelectedIdRef.current) setFmPosition({ currentTime: event.currentTarget.currentTime, duration: Number.isFinite(event.currentTarget.duration) ? event.currentTarget.duration : 0 }); }}
        onDurationChange={event => { if (fmEnabled && activeRef.current === fmSelectedIdRef.current) setFmPosition({ currentTime: event.currentTarget.currentTime, duration: Number.isFinite(event.currentTarget.duration) ? event.currentTarget.duration : 0 }); }} />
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
        announcements={broadcastHistory} analyser={powerReaction.analyser ?? analyser ?? null}
        speaking={Boolean(((playing && !muted) || powerReaction.playing) && !nepaOutage && !paused && !gameOver)}
        offAir={nepaOutage} paused={paused || gameOver}
        renderFmControls={fmEnabled ? expanded => (
          <RestitutionFmPlayer
            tracks={fmTracks} selectedId={fmSelectedId} replaying={fmReplaying} newLive={fmNewLive}
            playing={playing && !paused && !nepaOutage && !gameOver} offAir={nepaOutage} active={expanded}
            currentTime={fmPosition.currentTime} duration={fmPosition.duration}
            onSelect={replayFm} onLive={returnFmLive}
            onTogglePlayback={() => {
              const audio = player.current;
              if (!audio || !fmSelectedId) return;
              if (audio.paused) {
                fmUserPausedRef.current = false;
                if (audio.src && active === fmSelectedId) void audio.play().catch(() => {});
                else if (hasCachedFmClip(fmSelectedId)) void readRef.current?.(fmSelectedId, { fm: true, replay: true });
              } else { fmUserPausedRef.current = true; audio.pause(); if (!fmReplayingRef.current) fmDirector?.finishAnnouncement(); }
            }}
            onSeek={seconds => {
              const audio = player.current;
              if (audio && Number.isFinite(audio.duration)) audio.currentTime = Math.max(0, Math.min(seconds, audio.duration));
            }}
          />
        ) : undefined}
      />, radioHost)}
    </>
  );
}

