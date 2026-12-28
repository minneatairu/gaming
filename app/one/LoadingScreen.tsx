'use client';

import { useEffect, useRef, useState, type CSSProperties } from 'react';
import {
  getNextLoadingIndex,
  LOADING_SLIDE_CROSSFADE_MS,
  LOADING_SLIDE_INTERVAL_MS,
  LOADING_SLIDES,
  LOADING_TIPS,
  type LoadingSlide,
} from './loadingScreenAssets';

interface LoadingScreenProps {
  reduced?: boolean;
  error?: string | null;
  onRetry?: () => void;
  slides?: readonly LoadingSlide[];
  tips?: readonly string[];
}

export default function LoadingScreen({
  reduced = false,
  error = null,
  onRetry,
  slides = LOADING_SLIDES,
  tips = LOADING_TIPS,
}: LoadingScreenProps) {
  const [activeSlideIndex, setActiveSlideIndex] = useState(0);
  const [exitingSlideIndex, setExitingSlideIndex] = useState<number | null>(null);
  const [activeTipIndex, setActiveTipIndex] = useState(0);
  const [hasCycled, setHasCycled] = useState(false);
  const clearExitTimerRef = useRef<number | null>(null);

  const slideCount = slides.length;
  const tipCount = tips.length;

  useEffect(() => {
    if (typeof window === 'undefined' || slideCount <= 1) return;
    const interval = window.setInterval(() => {
      setHasCycled(true);
      setActiveSlideIndex(current => {
        const next = getNextLoadingIndex(current, slideCount);
        setExitingSlideIndex(current);
        if (clearExitTimerRef.current !== null) {
          window.clearTimeout(clearExitTimerRef.current);
        }
        clearExitTimerRef.current = window.setTimeout(() => {
          clearExitTimerRef.current = null;
          setExitingSlideIndex(null);
        }, LOADING_SLIDE_CROSSFADE_MS + 120);
        return next;
      });
    }, LOADING_SLIDE_INTERVAL_MS);

    return () => {
      window.clearInterval(interval);
      if (clearExitTimerRef.current !== null) {
        window.clearTimeout(clearExitTimerRef.current);
        clearExitTimerRef.current = null;
      }
    };
  }, [slideCount]);

  useEffect(() => {
    if (typeof window === 'undefined' || tipCount <= 1) return;
    const interval = window.setInterval(() => {
      setActiveTipIndex(current => getNextLoadingIndex(current, tipCount));
    }, LOADING_SLIDE_INTERVAL_MS);
    return () => window.clearInterval(interval);
  }, [tipCount]);

  // Preload only the upcoming slide so crossfades stay seamless without competing with 3D asset downloads.
  useEffect(() => {
    if (typeof window === 'undefined' || typeof Image === 'undefined' || slideCount <= 1) return;
    const nextSlide = slides[getNextLoadingIndex(activeSlideIndex, slideCount)];
    if (!nextSlide) return;
    const preloader = new Image();
    preloader.decoding = 'async';
    preloader.src = nextSlide.src;
  }, [activeSlideIndex, slideCount, slides]);

  const activeSlide = slides[activeSlideIndex] ?? slides[0];
  const exitingSlide =
    exitingSlideIndex !== null && exitingSlideIndex !== activeSlideIndex
      ? slides[exitingSlideIndex] ?? null
      : null;
  const currentTip = tips[activeTipIndex] ?? tips[0] ?? '';

  return (
    <div
      className="loading-screen"
      data-reduced={reduced || undefined}
      role={error ? 'alert' : 'status'}
      aria-live={error ? 'assertive' : 'polite'}
      aria-label="Loading Unconditionally Yours"
    >
      <div className="loading-slides" aria-hidden="true">
        {exitingSlide && (
          <div
            key={`exit-${exitingSlide.id}-${exitingSlideIndex}`}
            className="loading-slide loading-slide--exiting"
            data-fit={exitingSlide.fit ?? 'cover'}
            data-motion={exitingSlide.motion}
          >
            <img
              className="loading-slide-img"
              src={exitingSlide.src}
              alt=""
              draggable={false}
              style={{ objectPosition: exitingSlide.objectPosition ?? '50% 50%' } as CSSProperties}
            />
          </div>
        )}
        {activeSlide && (
          <div
            key={`active-${activeSlide.id}-${activeSlideIndex}`}
            className={
              hasCycled
                ? 'loading-slide loading-slide--active loading-slide--entering'
                : 'loading-slide loading-slide--active'
            }
            data-fit={activeSlide.fit ?? 'cover'}
            data-motion={activeSlide.motion}
          >
            <img
              className="loading-slide-img"
              src={activeSlide.src}
              alt={activeSlide.alt}
              draggable={false}
              decoding="async"
              style={{ objectPosition: activeSlide.objectPosition ?? '50% 50%' } as CSSProperties}
            />
          </div>
        )}
      </div>

      <div className="loading-scrim" aria-hidden="true" />

      <div className="loading-overlay">
        <div className="loading-bottom-left">
          {currentTip && (
            <p
              key={`tip-${activeTipIndex}`}
              className={hasCycled ? 'loading-tip loading-tip--entering' : 'loading-tip'}
            >
              {currentTip}
            </p>
          )}
          <div className="loading-brand-logo" aria-label="Unconditionally Yours">
            Unconditionally Yours
          </div>
        </div>

        <div className="loading-bottom-right">
          {error ? (
            <div className="loading-error">
              <p className="loading-error-message">{error}</p>
              {onRetry && (
                <button type="button" className="loading-retry-link" onClick={onRetry}>
                  Try Again
                </button>
              )}
            </div>
          ) : (
            <div className="loading-indicator">
              <svg
                className="loading-spinner"
                viewBox="0 0 24 24"
                width="20"
                height="20"
                aria-hidden="true"
              >
                <circle
                  className="loading-spinner-track"
                  cx="12"
                  cy="12"
                  r="9"
                  fill="none"
                  strokeWidth="2.2"
                />
                <circle
                  className="loading-spinner-arc"
                  cx="12"
                  cy="12"
                  r="9"
                  fill="none"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                  strokeDasharray="34 56"
                />
              </svg>
              <span className="loading-label">LOADING…</span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
