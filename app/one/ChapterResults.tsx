"use client";

import { useCallback, useEffect, useRef, useState } from "react";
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
  let closeDelayTimer = 0;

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
    playSelect() {
      tone(587.33, 0.065, 0.026, "triangle", 0);
      tone(783.99, 0.05, 0.014, "sine", 0.016);
    },
    playConfirm() {
      tone(523.25, 0.16, 0.042, "triangle", 0);
      tone(783.99, 0.24, 0.038, "sine", 0.045);
      if (typeof window !== "undefined") {
        window.clearTimeout(closeDelayTimer);
        closeDelayTimer = window.setTimeout(() => {
          closeDelayTimer = 0;
        }, 320);
      }
    },
    dispose() {
      const activeCtx = ctx;
      ctx = null;
      if (!activeCtx || activeCtx.state === "closed") return;
      if (closeDelayTimer && typeof window !== "undefined") {
        window.setTimeout(() => {
          if (activeCtx.state !== "closed") void activeCtx.close().catch(() => {});
        }, 340);
      } else {
        void activeCtx.close().catch(() => {});
      }
    },
  };
}

const MENU_OPTIONS = [
  { id: "continue-chapter-two", label: "CONTINUE TO CHAPTER II" },
  { id: "view-bbl-certificate", label: "END & VIEW BBL CERTIFICATE" },
] as const;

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
  const [selectedIndex, setSelectedIndex] = useState(0);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const optionRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const soundRef = useRef<ReturnType<typeof createResultsSound> | null>(null);
  const selectedRef = useRef(0);
  const confirmedRef = useRef(false);

  useEffect(() => {
    selectedRef.current = selectedIndex;
  }, [selectedIndex]);

  const actionsReady = stage >= 5;

  const selectOption = useCallback((nextIndex: number, playCue = true) => {
    const normalized = ((nextIndex % MENU_OPTIONS.length) + MENU_OPTIONS.length) % MENU_OPTIONS.length;
    if (normalized === selectedRef.current) return;
    selectedRef.current = normalized;
    setSelectedIndex(normalized);
    if (playCue) soundRef.current?.playSelect();
  }, []);

  const confirmOption = useCallback((index: number) => {
    if (!actionsReady || confirmedRef.current) return;
    confirmedRef.current = true;
    selectedRef.current = index;
    setSelectedIndex(index);
    soundRef.current?.playConfirm();
    if (index === 0) onContinueChapterTwo();
    else onViewCertificate();
  }, [actionsReady, onContinueChapterTwo, onViewCertificate]);

  useEffect(() => {
    const prefersReduced =
      readPreferences().reduced ||
      (typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches);

    const sound = createResultsSound();
    soundRef.current = sound;
    confirmedRef.current = false;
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
        if (soundRef.current === sound) soundRef.current = null;
      };
    }

    setStage(0);
    setDisplayedProceeds(0);
    setProceedsDone(false);
    setSelectedIndex(0);
    selectedRef.current = 0;
    sound.playHeader();

    // Step 1: Bronzes liquidated
    schedule(340, () => {
      setStage(1);
      sound.playReveal(0);
    });

    // Step 2: Total proceeds with animated count-up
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

    // Step 4: Failed attempts
    schedule(2380, () => {
      setStage(4);
      sound.playReveal(3);
    });

    // Step 5: Navigation options
    schedule(2760, () => {
      setStage(5);
      sound.playActionsReady();
    });

    return () => {
      cancelled = true;
      timers.forEach(id => window.clearTimeout(id));
      if (rafId) window.cancelAnimationFrame(rafId);
      sound.dispose();
      if (soundRef.current === sound) soundRef.current = null;
    };
  }, [stats.bronzesLiquidated, stats.totalProceedsUSD, stats.elapsedSeconds, stats.incorrectSelections]);

  // Focus the selected freestanding option once navigation becomes ready.
  useEffect(() => {
    if (!actionsReady) return;
    optionRefs.current[selectedRef.current]?.focus({ preventScroll: true });
  }, [actionsReady]);

  // Keyboard navigation (ArrowUp/ArrowDown/W/S/Enter/Space).
  useEffect(() => {
    if (!actionsReady) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.altKey || event.ctrlKey || event.metaKey) return;
      const key = event.key;
      if (key === "ArrowUp" || key === "w" || key === "W") {
        event.preventDefault();
        event.stopPropagation();
        const next = (selectedRef.current - 1 + MENU_OPTIONS.length) % MENU_OPTIONS.length;
        selectOption(next, true);
        optionRefs.current[next]?.focus({ preventScroll: true });
      } else if (key === "ArrowDown" || key === "s" || key === "S") {
        event.preventDefault();
        event.stopPropagation();
        const next = (selectedRef.current + 1) % MENU_OPTIONS.length;
        selectOption(next, true);
        optionRefs.current[next]?.focus({ preventScroll: true });
      } else if (key === "Enter" || key === " ") {
        event.preventDefault();
        event.stopPropagation();
        confirmOption(selectedRef.current);
      }
    };
    window.addEventListener("keydown", onKeyDown, true);
    return () => window.removeEventListener("keydown", onKeyDown, true);
  }, [actionsReady, confirmOption, selectOption]);

  // Controller / Gamepad navigation (D-pad, left stick, and A / Start confirm).
  useEffect(() => {
    if (!actionsReady || typeof navigator === "undefined" || typeof navigator.getGamepads !== "function") return;
    let rafId = 0;
    let initialized = false;
    let prevUp = false;
    let prevDown = false;
    let prevConfirm = false;

    const poll = () => {
      const pads = navigator.getGamepads();
      let up = false;
      let down = false;
      let confirm = false;
      for (const pad of pads) {
        if (!pad) continue;
        const axisY = pad.axes?.[1] ?? 0;
        if (pad.buttons?.[12]?.pressed || axisY < -0.55) up = true;
        if (pad.buttons?.[13]?.pressed || axisY > 0.55) down = true;
        if (pad.buttons?.[0]?.pressed || pad.buttons?.[9]?.pressed) confirm = true;
      }

      if (!initialized) {
        initialized = true;
        prevUp = up;
        prevDown = down;
        prevConfirm = confirm;
      } else {
        if (up && !prevUp) {
          const next = (selectedRef.current - 1 + MENU_OPTIONS.length) % MENU_OPTIONS.length;
          selectOption(next, true);
          optionRefs.current[next]?.focus({ preventScroll: true });
        } else if (down && !prevDown) {
          const next = (selectedRef.current + 1) % MENU_OPTIONS.length;
          selectOption(next, true);
          optionRefs.current[next]?.focus({ preventScroll: true });
        } else if (confirm && !prevConfirm) {
          confirmOption(selectedRef.current);
          return;
        }
        prevUp = up;
        prevDown = down;
        prevConfirm = confirm;
      }

      rafId = window.requestAnimationFrame(poll);
    };

    rafId = window.requestAnimationFrame(poll);
    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [actionsReady, confirmOption, selectOption]);

  return (
    <section className="chapter-results" aria-labelledby="fund-question">
      <header className="chapter-results-header">
        <p className="chapter-results-eyebrow">CHAPTER I</p>
        <h1 ref={headingRef} id="fund-question" tabIndex={-1} className="chapter-results-title">
          LIQUIDATION COMPLETE
        </h1>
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
          <dt>Total proceeds</dt>
          <dd data-stat="proceeds" aria-live="off">{usd(displayedProceeds)}</dd>
        </div>
        <div className="chapter-results-row" data-revealed={stage >= 3 ? "true" : "false"}>
          <dt>Time elapsed</dt>
          <dd data-stat="elapsed" className="chapter-results-time">{formatChapterElapsed(stats.elapsedSeconds)}</dd>
        </div>
        <div className="chapter-results-row" data-revealed={stage >= 4 ? "true" : "false"}>
          <dt>Failed attempts</dt>
          <dd data-stat="incorrect">{stats.incorrectSelections.toLocaleString("en-US")}</dd>
        </div>
      </dl>

      <nav
        className="chapter-results-actions"
        aria-label="Chapter I completion options"
        data-revealed={actionsReady ? "true" : "false"}
      >
        {MENU_OPTIONS.map((option, index) => {
          const isSelected = selectedIndex === index;
          return (
            <button
              key={option.id}
              ref={el => { optionRefs.current[index] = el; }}
              id={option.id}
              type="button"
              className="chapter-results-option"
              data-selected={isSelected ? "true" : "false"}
              aria-current={isSelected ? "true" : undefined}
              tabIndex={actionsReady ? 0 : -1}
              onMouseEnter={() => {
                if (actionsReady) selectOption(index, true);
              }}
              onFocus={() => {
                if (actionsReady) selectOption(index, true);
              }}
              onClick={() => confirmOption(index)}
            >
              <svg
                className="chapter-results-chevron"
                aria-hidden="true"
                viewBox="0 0 10 12"
                width="10"
                height="12"
              >
                <path d="M2 1.5L8.5 6L2 10.5V1.5Z" fill="currentColor" />
              </svg>
              <span className="chapter-results-option-label">{option.label}</span>
            </button>
          );
        })}
      </nav>
    </section>
  );
}
