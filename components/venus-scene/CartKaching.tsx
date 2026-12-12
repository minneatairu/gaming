'use client';

import { useEffect, useRef, useState } from 'react';
export default function CartKaching() {
  const [visible, setVisible] = useState(false);
  const [burstId, setBurstId] = useState(0);
  const textRef = useRef<HTMLDivElement>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const sceneGenerationRef = useRef(0);
  const audioGenerationRef = useRef(-1);

  useEffect(() => {
    const audio = new Audio('/kaching.mp3');
    audio.preload = 'auto';
    audio.volume = 0.85;
    audioRef.current = audio;
    const syncPerformanceNotice = () => {
      audio.muted = document.querySelector('#cupid-performance-notice:not([hidden])') !== null;
    };
    const notifyKachingFinished = () => {
      if (!audio.ended || audioGenerationRef.current !== sceneGenerationRef.current) return;
      window.dispatchEvent(new CustomEvent('venus-kaching-finished', { detail: { generation: sceneGenerationRef.current } }));
    };
    audio.addEventListener('ended', notifyKachingFinished);
    window.addEventListener('venus-performance-notice-change', syncPerformanceNotice);
    syncPerformanceNotice();
    return () => {
      audio.removeEventListener('ended', notifyKachingFinished);
      window.removeEventListener('venus-performance-notice-change', syncPerformanceNotice);
      audio.pause();
      audioRef.current = null;
    };
  }, []);

  useEffect(() => {
    let hideTimer: ReturnType<typeof setTimeout> | undefined;
    let waitTimer: ReturnType<typeof setTimeout> | undefined;
    let disposed = false;
    let itemWaitingToShow = false;
    const showKaching = () => {
      if (disposed || !itemWaitingToShow) return;
      if (document.getElementById('info-modal')?.classList.contains('visible')) return;
      const omgPending = Boolean((window as Window & { __venusOmgPending?: boolean }).__venusOmgPending);
      const omgVisible = document.querySelector('.price-star-callout[data-starburst-label="OMG"]');
      if (omgPending || omgVisible) {
        waitTimer = setTimeout(showKaching, 80);
        return;
      }

      itemWaitingToShow = false;
      const muteButton = document.getElementById('mute-btn');
      const audio = audioRef.current;
      if (muteButton?.getAttribute('aria-pressed') !== 'true' && audio) {
        if (!audio.getAttribute('src')) audio.src = '/kaching.mp3';
        audio.currentTime = 0;
        const generation = sceneGenerationRef.current;
        audioGenerationRef.current = generation;
        void audio.play().catch(() => {
          if (generation !== sceneGenerationRef.current) return;
          window.dispatchEvent(new CustomEvent('venus-kaching-finished', { detail: { generation: sceneGenerationRef.current } }));
        });
      } else {
        window.dispatchEvent(new CustomEvent('venus-kaching-finished', { detail: { generation: sceneGenerationRef.current } }));
      }
      setBurstId((current) => current + 1);
      setVisible(true);
      if (hideTimer) clearTimeout(hideTimer);
      hideTimer = setTimeout(() => setVisible(false), 2100);
    };

    const onItemAdded = () => {
      itemWaitingToShow = true;
      showKaching();
    };
    const onInfoModalOpen = () => {
      audioRef.current?.pause();
      if (audioRef.current) audioRef.current.currentTime = 0;
      if (hideTimer) clearTimeout(hideTimer);
      setVisible(false);
    };
    const onInfoModalClose = () => showKaching();

    const onSceneChange = (event: Event) => {
      const generation = (event as CustomEvent<{ generation?: number }>).detail?.generation;
      sceneGenerationRef.current = generation ?? sceneGenerationRef.current + 1;
      audioGenerationRef.current = -1;
      itemWaitingToShow = false;
      if (waitTimer) clearTimeout(waitTimer);
      onInfoModalOpen();
      audioRef.current?.removeAttribute('src');
      audioRef.current?.load();
    };
    window.addEventListener('venus-scene-change', onSceneChange);
    window.addEventListener('venus-cart-item-added', onItemAdded);
    window.addEventListener('venus-info-modal-open', onInfoModalOpen);
    window.addEventListener('venus-info-modal-close', onInfoModalClose);
    return () => {
      disposed = true;
      window.removeEventListener('venus-scene-change', onSceneChange);
      window.removeEventListener('venus-cart-item-added', onItemAdded);
      window.removeEventListener('venus-info-modal-open', onInfoModalOpen);
      window.removeEventListener('venus-info-modal-close', onInfoModalClose);
      if (hideTimer) clearTimeout(hideTimer);
      if (waitTimer) clearTimeout(waitTimer);
    };
  }, []);

  useEffect(() => {
    const element = textRef.current;
    if (!visible || !element) return;

    const shadowColor = '#ff2a8d';
    element.style.color = '#11b981';
    element.style.position = 'absolute';
    const margin = 16;
    const maxLeft = Math.max(margin, window.innerWidth - element.offsetWidth - margin);
    const maxTop = Math.max(margin, window.innerHeight - element.offsetHeight - margin);
    element.style.left = `${margin + Math.random() * (maxLeft - margin)}px`;
    element.style.top = `${margin + Math.random() * (maxTop - margin)}px`;
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let pointerX = 0;
    let pointerY = 0;
    let frame = 0;
    let lastPaint = -Infinity;

    const move = (event: PointerEvent) => {
      pointerX = event.clientX / window.innerWidth * 2 - 1;
      pointerY = event.clientY / window.innerHeight * 2 - 1;
    };

    const paint = (time: number) => {
      if (!element.isConnected) return;
      if (time - lastPaint >= 33) {
        lastPaint = time;
        const scale = Math.min(1, window.innerWidth / 900);
        const x = (0.75 + (reducedMotion ? 0 : Math.sin(time / 1800) * 0.45 - pointerX * 0.8)) * scale;
        const y = (0.8 + (reducedMotion ? 0 : Math.cos(time / 2200) * 0.4 - pointerY * 0.7)) * scale;
        const layers = Array.from({ length: 40 }, (_, index) =>
          `${((index + 1) * x).toFixed(1)}px ${((index + 1) * y).toFixed(1)}px 0 ${shadowColor}`
        );
        layers.push(`${50 * x}px ${50 * y}px 60px rgba(0,0,0,0.8)`);
        element.style.textShadow = layers.join(', ');
      }
      if (!reducedMotion) frame = requestAnimationFrame(paint);
    };

    if (!reducedMotion) window.addEventListener('pointermove', move, { passive: true });
    paint(0);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('pointermove', move);
    };
  }, [visible, burstId]);

  if (!visible) return null;

  return (
    <div className="cart-kaching-overlay" role="status" aria-live="polite">
      <div key={burstId} ref={textRef} className="cart-kaching-text">KA-CHING!</div>
    </div>
  );
}
