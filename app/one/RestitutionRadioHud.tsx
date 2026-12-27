'use client';

import { useEffect, useRef } from 'react';
import {
  barScaleForLevel,
  RADIO_BAR_COUNT,
  RESTING_BAR_SCALE,
  sampleVocalBars,
  stepBarLevels,
} from './radioWaveform';

export type RadioBroadcastState = 'speaking' | 'silent' | 'off-air';

export interface RestitutionRadioHudProps {
  analyser?: AnalyserNode | null;
  speaking: boolean;
  offAir: boolean;
  paused?: boolean;
}

const ZERO_LEVELS = new Array<number>(RADIO_BAR_COUNT).fill(0);

function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined') return false;
  if (document.documentElement.hasAttribute('data-reduced-motion')) return true;
  return Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);
}

export default function RestitutionRadioHud({
  analyser = null,
  speaking,
  offAir,
  paused = false,
}: RestitutionRadioHudProps) {
  const barRefs = useRef<(HTMLSpanElement | null)[]>([]);
  const levelsRef = useRef<number[]>(new Array<number>(RADIO_BAR_COUNT).fill(0));
  const freqBufRef = useRef<Uint8Array<ArrayBuffer> | null>(null);
  const timeBufRef = useRef<Uint8Array<ArrayBuffer> | null>(null);

  const broadcastState: RadioBroadcastState = offAir
    ? 'off-air'
    : speaking && !paused
      ? 'speaking'
      : 'silent';

  useEffect(() => {
    function paintLevels(levels: number[]) {
      for (let i = 0; i < RADIO_BAR_COUNT; i++) {
        const bar = barRefs.current[i];
        if (!bar) continue;
        bar.style.transform = `scaleY(${barScaleForLevel(levels[i] ?? 0).toFixed(3)})`;
      }
    }

    function resetFlat() {
      levelsRef.current.fill(0);
      for (let i = 0; i < RADIO_BAR_COUNT; i++) {
        const bar = barRefs.current[i];
        if (bar) bar.style.transform = `scaleY(${RESTING_BAR_SCALE})`;
      }
    }

    // Immediately freeze flat when NEPA cuts power, gameplay pauses, or tab is hidden.
    if (offAir || paused) {
      resetFlat();
      return;
    }

    const canSample = broadcastState === 'speaking' && Boolean(analyser);
    const hasResidualMotion = levelsRef.current.some(level => level > 0.004);

    // Suspend animation frames completely when silent and already at flat resting state.
    if (!canSample && !hasResidualMotion) {
      resetFlat();
      return;
    }

    let rafId = 0;
    let lastTime = performance.now();
    let cancelled = false;

    const tick = (now: number) => {
      if (cancelled) return;
      if (document.hidden) {
        resetFlat();
        rafId = 0;
        return;
      }

      const dtSec = Math.max(0.001, Math.min(0.1, (now - lastTime) / 1000));
      lastTime = now;

      let target = ZERO_LEVELS;
      if (canSample && analyser) {
        if (!freqBufRef.current || freqBufRef.current.length !== analyser.frequencyBinCount) {
          freqBufRef.current = new Uint8Array(new ArrayBuffer(analyser.frequencyBinCount));
        }
        if (!timeBufRef.current || timeBufRef.current.length !== analyser.fftSize) {
          timeBufRef.current = new Uint8Array(new ArrayBuffer(analyser.fftSize));
        }
        analyser.getByteFrequencyData(freqBufRef.current);
        analyser.getByteTimeDomainData(timeBufRef.current);
        target = sampleVocalBars(
          freqBufRef.current,
          timeBufRef.current,
          RADIO_BAR_COUNT,
          analyser.context?.sampleRate || 48000,
          analyser.fftSize || 256,
        );
      }

      const { levels, settled } = stepBarLevels(
        levelsRef.current,
        target,
        canSample,
        dtSec,
        prefersReducedMotion(),
      );
      levelsRef.current = levels;
      paintLevels(levels);

      if (canSample || !settled) {
        rafId = window.requestAnimationFrame(tick);
      } else {
        resetFlat();
        rafId = 0;
      }
    };

    const handleVisibility = () => {
      if (document.hidden) {
        if (rafId) {
          window.cancelAnimationFrame(rafId);
          rafId = 0;
        }
        resetFlat();
      } else if (canSample && !rafId && !cancelled) {
        lastTime = performance.now();
        rafId = window.requestAnimationFrame(tick);
      }
    };

    document.addEventListener('visibilitychange', handleVisibility);
    if (!document.hidden) {
      rafId = window.requestAnimationFrame(tick);
    }

    return () => {
      cancelled = true;
      document.removeEventListener('visibilitychange', handleVisibility);
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [analyser, broadcastState, offAir, paused]);

  const statusText = offAir ? 'OFF AIR' : 'ON AIR';

  return (
    <aside
      id="restitution-radio-hud" data-tutorial-hud="radio nepa"
      className="restitution-radio-hud"
      data-broadcast={broadcastState}
      aria-label={`Restitution FM, ${offAir ? 'off air due to power outage' : broadcastState === 'speaking' ? 'on air, presenter speaking' : 'on air'}`}
    >
      <div className="radio-status-row" data-tutorial-hud="nepa">
        <svg className="nepa-lightbulb" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7"
          role="img" aria-label={offAir ? 'NEPA power off' : 'NEPA power on'} data-powered={!offAir}>
          <path d="M9 18h6M9 21h6M8.5 14.5a6 6 0 1 1 7 0c-1 .8-1.5 1.5-1.5 3.5h-4c0-2-.5-2.7-1.5-3.5Z" />
        </svg>
        <span className="radio-status-label">{statusText}</span>
      </div>
      <div className="radio-wordmark" data-tutorial-hud="radio">RESTITUTION FM</div>
      <div className="radio-waveform" data-tutorial-hud="radio" aria-hidden="true">
        {Array.from({ length: RADIO_BAR_COUNT }, (_, index) => (
          <span
            key={index}
            ref={el => {
              barRefs.current[index] = el;
            }}
            className="radio-wave-bar"
          />
        ))}
      </div>
    </aside>
  );
}
