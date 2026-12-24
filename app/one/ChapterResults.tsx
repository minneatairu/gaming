"use client";

import GameButton from "@/components/GameButton";
import { useEffect, useRef, useState } from "react";
import { readPreferences, volume } from "../../public/episode-one/preferences";
import { usd } from "./funding";

export type ChapterOneStats = {
  bronzesLiquidated: number;
  totalProceedsUSD: number;
  elapsedSeconds: number;
  incorrectSelections: number;
};

export function formatChapterElapsed(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(Number.isFinite(totalSeconds) ? totalSeconds : 0));
  const minutes = Math.floor(safe / 60);
  const seconds = safe % 60;
  return String(minutes).padStart(2, "0") + ":" + String(seconds).padStart(2, "0");
}

function createResultsSound() {
  let ctx: AudioContext | null = null;
  let lastTickAt = 0;

  function getContext() {
    if (typeof AudioContext === "undefined") return null;
    const level = volume(readPreferences(), "effects");
    if (!level) return null;
    try {
      ctx ??= new AudioContext();
      if (ctx.state === "suspended") void ctx.resume().catch(() => {});
      return { ctx, level };
    } catch {
      return null;
    }
  }

  function tone(freq: number, duration: number, gainPeak: number, type: OscillatorType = "sine", delay = 0) {
    const audio = getContext();
    if (!audio) return;
    try {
      const { ctx: ac, level } = audio;
      const start = ac.currentTime + delay;
      const osc = ac.createOscillator();
      const gain = ac.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.linearRampToValueAtTime(gainPeak * level, start + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
      osc.connect(gain).connect(ac.destination);
      osc.onended = () => {
        osc.disconnect();
        gain.disconnect();
      };
      osc.start(start);
      osc.stop(start + duration + 0.02);
    } catch {
      // Audio cues are decorative and never block the results screen.
    }
  }

  const revealNotes = [392.0, 440.0, 523.25, 587.33]; // G4, A4, C5, D5

  return {
    playHeader() {
      tone(293.66, 0.36, 0.045, "sine", 0);
      tone(440.0, 0.42, 0.032, "triangle", 0.06);
    },
    playReveal(stepIndex: number) {
      const freq = revealNotes[stepIndex % revealNotes.length];
      tone(freq, 0.22, 0.045, "triangle", 0);
      tone(freq * 2, 0.14, 0.018, "sine", 0.015);
    },
    playProceedsTick(progress: number) {
      const now = typeof performance !== "undefined" ? performance.now() : Date.now();
      if (now - lastTickAt < 58) return;
      lastTickAt = now;
      const freq = 520 + progress * 340;
      tone(freq, 0.045, 0.022, "triangle", 0);
    },
    playProceedsResolve() {
      tone(523.25, 0.34, 0.05, "sine", 0);
      tone(659.25, 0.38, 0.04, "triangle", 0.055);
      tone(783.99, 0.46, 0.036, "sine", 0.11);
    },
    playActionsReady() {
      tone(659.25, 0.26, 0.03, "sine", 0);
    },
    dispose() {
      if (ctx && ctx.state !== "closed") void ctx.close().catch(() => {});
      ctx = null;
    },
  };
}

export default function ChapterResults({
  stats,
  onContinueChapterTwo,
  onViewCertificate,
}: {
  stats: ChapterOneStats;
  onContinueChapterTwo: () => void;
  onViewCertificate: () => void;
}) {
  const [stage, setStage] = useState(0);
  const [displayedProceeds, setDisplayedProceeds] = useState(0);
  const [proceedsDone, setProceedsDone] = useState(false);
  const headingRef = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    const prefersReduced =
      readPreferences().reduced ||
      (typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches);

    const sound = createResultsSound();
    let cancelled = false;
    let rafId = 0;
    const timers: number[] = [];

    const schedule = (ms: number, fn: () => void) => {
      const id = window.setTimeout(() => {
        if (!cancelled) fn();
      }, ms);
      timers.push(id);
    };

    if (prefersReduced) {
      setStage(5);
      setDisplayedProceeds(stats.totalProceedsUSD);
      setProceedsDone(true);
      sound.playProceedsResolve();
      return () => {
        cancelled = true;
        sound.dispose();
      };
    }

    setStage(0);
    setDisplayedProceeds(0);
    setProceedsDone(false);
    sound.playHeader();

    // Step 1: Bronzes liquidated
    schedule(340, () => {
      setStage(1);
      sound.playReveal(0);
    });

    // Step 2: Total proceeds (USD) with animated count-up
    schedule(720, () => {
      setStage(2);
      sound.playReveal(1);
      const target = Math.max(0, stats.totalProceedsUSD);
      const isWhole = Number.isInteger(target);
      const durationMs = 1150;
      const startTime = performance.now();

      const tick = (now: number) => {
        if (cancelled) return;
        const progress = Math.min(1, (now - startTime) / durationMs);
        const eased = 1 - Math.pow(1 - progress, 3);
        const raw = target * eased;
        const value = progress >= 1 ? target : isWhole ? Math.round(raw) : Math.round(raw * 100) / 100;
        setDisplayedProceeds(value);
        if (progress < 1) {
          sound.playProceedsTick(progress);
          rafId = window.requestAnimationFrame(tick);
        } else {
          setProceedsDone(true);
          sound.playProceedsResolve();
        }
      };
      rafId = window.requestAnimationFrame(tick);
    });

    // Step 3: Time elapsed
    schedule(2020, () => {
      setStage(3);
      sound.playReveal(2);
    });

    // Step 4: Incorrect selections
    schedule(2380, () => {
      setStage(4);
      sound.playReveal(3);
    });

    // Step 5: Action buttons
    schedule(2760, () => {
      setStage(5);
      sound.playActionsReady();
    });

    return () => {
      cancelled = true;
      timers.forEach(id => window.clearTimeout(id));
      if (rafId) window.cancelAnimationFrame(rafId);
      sound.dispose();
    };
  }, [stats.bronzesLiquidated, stats.totalProceedsUSD, stats.elapsedSeconds, stats.incorrectSelections]);

  return (
    <section className="chapter-results" data-panel-surface="glass" aria-labelledby="fund-question">
      <header className="chapter-results-header">
        <p className="chapter-results-eyebrow">CHAPTER I</p>
        <h1 ref={headingRef} id="fund-question" tabIndex={-1} className="chapter-results-title">
          LIQUIDATION COMPLETE
        </h1>
        <div className="chapter-results-rule" aria-hidden="true" />
      </header>

      <dl className="chapter-results-stats" aria-label="Chapter I statistics">
        <div className="chapter-results-row" data-revealed={stage >= 1 ? "true" : "false"}>
          <dt>Bronzes liquidated</dt>
          <dd data-stat="bronzes">{stats.bronzesLiquidated.toLocaleString("en-US")}</dd>
        </div>
        <div
          className="chapter-results-row chapter-results-row--proceeds"
          data-revealed={stage >= 2 ? "true" : "false"}
          data-settled={proceedsDone ? "true" : "false"}
        >
          <dt>Total proceeds (USD)</dt>
          <dd data-stat="proceeds" aria-live="off">{usd(displayedProceeds)}</dd>
        </div>
        <div className="chapter-results-row" data-revealed={stage >= 3 ? "true" : "false"}>
          <dt>Time elapsed</dt>
          <dd data-stat="elapsed" className="chapter-results-time">{formatChapterElapsed(stats.elapsedSeconds)}</dd>
        </div>
        <div className="chapter-results-row" data-revealed={stage >= 4 ? "true" : "false"}>
          <dt>Incorrect selections</dt>
          <dd data-stat="incorrect">{stats.incorrectSelections.toLocaleString("en-US")}</dd>
        </div>
      </dl>

      <div className="chapter-results-actions" data-revealed={stage >= 5 ? "true" : "false"}>
        <GameButton
          size="large"
          fullWidth
          type="button"
          id="continue-chapter-two"
          tabIndex={stage < 5 ? -1 : 0}
          onClick={onContinueChapterTwo}
        >
          CONTINUE TO CHAPTER II
        </GameButton>
        <GameButton
          size="regular"
          fullWidth
          type="button"
          id="view-bbl-certificate"
          className="title-menu-secondary"
          tabIndex={stage < 5 ? -1 : 0}
          onClick={onViewCertificate}
        >
          END &amp; VIEW BBL CERTIFICATE
        </GameButton>
      </div>
    </section>
  );
}
