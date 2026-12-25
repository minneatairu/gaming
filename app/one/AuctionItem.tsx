'use client';

import GameButton from '@/components/GameButton';
import { createContext, useContext, useEffect, useState } from 'react';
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
  const items = useContext(AuctionContext);
  const { player, setPlaying, playing, active, captions, loading, error, read, stop, analyser, muted } = useAuctioneer();

  useEffect(() => {
    const sceneRoot = document.querySelector('.episode-one');
    if (sceneRoot?.getAttribute('data-nepa-outage') === 'true') {
      setNepaOutage(true);
    }

    const handlePause = () => {
      setPaused(true);
      stop?.();
    };
    const handleResume = () => {
      if (!document.body.classList.contains('episode-info-modal-open')) {
        setPaused(false);
      }
    };
    const handleModalOpen = () => {
      setPaused(true);
      stop?.();
    };
    const handleModalClose = () => {
      setPaused(false);
    };
    const handleGameOver = () => {
      setGameOver(true);
      stop?.();
    };
    const handlePowerChange = (event: Event) => {
      const blackout = Boolean((event as CustomEvent<{ blackout?: boolean }>).detail?.blackout);
      setNepaOutage(blackout);
      if (blackout) stop?.();
    };

    window.addEventListener('venus-pause', handlePause);
    window.addEventListener('venus-resume', handleResume);
    window.addEventListener('venus-game-over', handleGameOver);
    window.addEventListener('venus-info-modal-open', handleModalOpen);
    window.addEventListener('venus-info-modal-close', handleModalClose);
    window.addEventListener('venus-power-change', handlePowerChange);
    return () => {
      window.removeEventListener('venus-pause', handlePause);
      window.removeEventListener('venus-resume', handleResume);
      window.removeEventListener('venus-game-over', handleGameOver);
      window.removeEventListener('venus-info-modal-open', handleModalOpen);
      window.removeEventListener('venus-info-modal-close', handleModalClose);
      window.removeEventListener('venus-power-change', handlePowerChange);
    };
  }, [stop]);

  if (!items.length) return null;
  const item = items[index];
  function move(step: number) {
    stop?.();
    setIndex(i => (i + step + items.length) % items.length);
  }
  function listen() {
    if (nepaOutage) return;
    read?.(item.price_id);
  }

  return (
    <>
      <audio ref={player} onPlaying={() => setPlaying?.(true)}
        onWaiting={() => setPlaying?.(false)} onPause={() => setPlaying?.(false)} />
      {captions && playing && !nepaOutage && active === item.price_id && (
        <p data-auction-caption="" className={s.subtitle} aria-live="polite">{item.object_name}.</p>
      )}
      <aside className="auction-item"
        data-announcing={playing && !nepaOutage ? active : ''}
        data-pickups={JSON.stringify(items.map(pickup))}
        aria-label="Auctioneer’s item">
        <div className="auction-nav">
          <span>Auctioneer’s item</span>
          <GameButton size="icon" type="button" aria-label={active ? 'Stop auctioneer' : 'Listen to this item'}
            title={nepaOutage ? 'Off air (NEPA outage)' : active ? 'Stop' : 'Listen'} onClick={listen}>
            {loading ? '…' : <svg width="14" height="14" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
              <path d={active ? 'M2 2H14V14H2Z' : 'M3 1L15 8L3 15Z'} />
            </svg>}
          </GameButton>
          <GameButton size="icon" type="button" aria-label="Previous item" onClick={() => move(-1)}>‹</GameButton>
          <span>{index + 1} / {items.length}</span>
          <GameButton size="icon" type="button" aria-label="Next item" onClick={() => move(1)}>›</GameButton>
        </div>
        <div aria-live="polite" aria-atomic="true">
          <strong>{item.object_name}</strong>
          <div className="auction-price"><span>{item.year}</span><span>{auctionPrice(item)}</span></div>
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

