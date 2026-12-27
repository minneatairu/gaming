'use client';

import GameButton from '@/components/GameButton';
import { createContext, useContext, useEffect, useRef, useState } from 'react';
import { useAuctioneer } from '../auctioneer/useAuctioneer';
import s from '../auctioneer/catalogue.module.css';
import catalogue from '../auctioneer/items.json';

import { auctionPrice, pickup } from '../auctioneer/proceeds';
import RestitutionRadioHud from './RestitutionRadioHud';

export const AuctionContext = createContext<typeof catalogue>([]);

export default function AuctionItem() {
  const [index, setIndex] = useState(0);
  const [nepaOutage, setNepaOutage] = useState(false);
  const [paused, setPaused] = useState(false);
  const [gameOver, setGameOver] = useState(false);
  const [cupidOwnedIds, setCupidOwnedIds] = useState<string[]>([]);
  const items = useContext(AuctionContext);
  const { player, setPlaying, playing, active, captions, loading, error, read, stop, analyser, muted } =
    useAuctioneer(undefined, { enableOutdoorPa: true });
  const nepaResumeIdRef = useRef<string | null>(null);
  const activeRef = useRef(active);
  const pausedRef = useRef(paused);
  const gameOverRef = useRef(gameOver);
  const cupidOwnedRef = useRef(cupidOwnedIds);
  const readRef = useRef(read);

  activeRef.current = active;
  pausedRef.current = paused;
  gameOverRef.current = gameOver;
  cupidOwnedRef.current = cupidOwnedIds;
  readRef.current = read;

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
      stop?.();
    };
    const handleResume = () => {
      if (!document.body.classList.contains('episode-info-modal-open')) {
        setPaused(false);
      }
    };
    const handleModalOpen = () => {
      setPaused(true);
      nepaResumeIdRef.current = null;
      stop?.();
    };
    const handleModalClose = () => {
      setPaused(false);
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
      if (blackout) stop?.();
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
    window.addEventListener('venus-auction-round-advanced', handleRoundAdvanced);
    return () => {
      window.removeEventListener('venus-pause', handlePause);
      window.removeEventListener('venus-resume', handleResume);
      window.removeEventListener('venus-game-over', handleGameOver);
      window.removeEventListener('venus-info-modal-open', handleModalOpen);
      window.removeEventListener('venus-info-modal-close', handleModalClose);
      window.removeEventListener('venus-power-change', handlePowerChange);
      window.removeEventListener('venus-cupid-bronze-collected', handleCupidCollected);
      window.removeEventListener('venus-auction-round-advanced', handleRoundAdvanced);
    };
  }, [active, items, stop]);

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

  return (
    <>
      <audio ref={player} onPlaying={() => setPlaying?.(true)}
        onWaiting={() => setPlaying?.(false)} onPause={() => setPlaying?.(false)} />
      {captions && playing && !nepaOutage && active === item.price_id && (
        <p data-auction-caption="" className={s.subtitle} aria-live="polite">{item.object_name}.</p>
      )}
      <aside className="auction-item" data-tutorial-hud="auction"
        data-announcing={playing && !nepaOutage && !inCupidPossession ? active : ''}
        data-pickups={JSON.stringify(items.map(pickup))}
        aria-label="Auctioneer’s item">
        <div className="auction-nav">
          <span>Auctioneer’s item</span>
          <GameButton size="icon" type="button" disabled={inCupidPossession}
            aria-label={inCupidPossession ? 'In CUPID possession' : active ? 'Stop auctioneer' : 'Listen to this item'}
            title={inCupidPossession ? 'In CUPID possession' : nepaOutage ? 'Off air (NEPA outage)' : active ? 'Stop' : 'Listen'} onClick={listen}>
            {loading ? '…' : <svg width="14" height="14" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
              <path d={active ? 'M2 2H14V14H2Z' : 'M3 1L15 8L3 15Z'} />
            </svg>}
          </GameButton>
          <GameButton size="icon" type="button" aria-label="Previous item" onClick={() => move(-1)}>‹</GameButton>
          <span>{safeIndex + 1} / {items.length}</span>
          <GameButton size="icon" type="button" aria-label="Next item" onClick={() => move(1)}>›</GameButton>
        </div>
        <div aria-live="polite" aria-atomic="true">
          <strong>{item.object_name}</strong>
          <div className="auction-price">
            <span>{inCupidPossession ? 'In CUPID possession' : item.year}</span>
            <span>{auctionPrice(item)}</span>
          </div>
        </div>
        {error && <p role="alert">{error}</p>}
      </aside>
      <RestitutionRadioHud
        analyser={analyser ?? null}
        speaking={Boolean(playing && !nepaOutage && !paused && !gameOver && !muted)}
        offAir={nepaOutage}
        paused={paused || gameOver}
      />
    </>
  );
}

