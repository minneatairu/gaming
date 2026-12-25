'use client';

import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { readPreferences, volume } from '../../public/episode-one/preferences';
import { INTRO_TIMING } from '../../public/episode-one/intro-cinematic';

export type IntroCinematicPhase = 'opening' | 'venus' | 'bronze' | 'decision';

export type IntroCinematicState = {
  active: boolean;
  replay: boolean;
  phase: IntroCinematicPhase;
  subshot: string;
  time: number;
  actProgress: number;
  zoomProgress: number;
  statementOpacity: number;
  decisionReady: boolean;
  replayComplete: boolean;
  ambience: number;
  heelEmphasis: number;
  settled?: boolean;
};

export const INITIAL_INTRO_STATE: IntroCinematicState = {
  active: true,
  replay: false,
  phase: 'opening',
  subshot: 'year',
  time: 0,
  actProgress: 0,
  zoomProgress: 0,
  statementOpacity: 1,
  decisionReady: false,
  replayComplete: false,
  ambience: 0.06,
  heelEmphasis: 1,
  settled: false,
};

function createDecisionMenuSound() {
  let ctx: AudioContext | null = null;
  let closeTimer = 0;

  function getContext() {
    if (typeof AudioContext === 'undefined') return null;
    const level = volume(readPreferences(), 'effects');
    if (!level) return null;
    try {
      ctx ??= new AudioContext();
      if (ctx.state === 'suspended') void ctx.resume().catch(() => {});
      return { ctx, level };
    } catch {
      return null;
    }
  }

  function tone(freq: number, duration: number, gainPeak: number, type: OscillatorType = 'triangle', delay = 0) {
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
      // Navigation remains functional if Web Audio is unavailable.
    }
  }

  return {
    playSelect() {
      tone(587.33, 0.065, 0.026, 'triangle', 0);
      tone(783.99, 0.05, 0.014, 'sine', 0.016);
    },
    playConfirm() {
      tone(523.25, 0.16, 0.042, 'triangle', 0);
      tone(783.99, 0.24, 0.038, 'sine', 0.045);
      if (typeof window !== 'undefined') {
        window.clearTimeout(closeTimer);
        closeTimer = window.setTimeout(() => { closeTimer = 0; }, 320);
      }
    },
    dispose() {
      const activeCtx = ctx;
      ctx = null;
      if (!activeCtx || activeCtx.state === 'closed') return;
      if (closeTimer && typeof window !== 'undefined') {
        window.setTimeout(() => {
          if (activeCtx.state !== 'closed') void activeCtx.close().catch(() => {});
        }, 340);
      } else {
        void activeCtx.close().catch(() => {});
      }
    },
  };
}

function clamp01(value: number) {
  return Math.max(0, Math.min(1, value));
}

function smoothstep(edge0: number, edge1: number, x: number) {
  if (edge1 <= edge0) return x >= edge1 ? 1 : 0;
  const t = clamp01((x - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
}

const DECISION_OPTIONS = [
  { id: 'intro-option-fund', choice: 'FUND' as const, label: 'FUND' },
  { id: 'intro-option-hold', choice: 'HOLD' as const, label: 'HOLD' },
] as const;

type ZeroPortalProps = {
  zoomProgress: number;
  statementOpacity: number;
  sceneReady: boolean;
  reduced: boolean;
};

const LEOPARD_TEXTURE_URL =
  'https://www.dropbox.com/scl/fi/1v2xe2wfj87kc6srmoud9/background2.jpeg?rlkey=7m8wdsq7d9psoh9n0mtlzgrl5&raw=1';

function ZeroPortal({ zoomProgress, statementOpacity, sceneReady, reduced }: ZeroPortalProps) {
  const baseId = useId().replace(/:/g, '');
  const maskId = `${baseId}-mask`;
  const vignetteId = `${baseId}-vignette`;
  const textRef = useRef<SVGTextElement>(null);
  const [viewport, setViewport] = useState({ w: 1280, h: 720 });
  const [zeroBox, setZeroBox] = useState({
    cx: 640 - 320 * 0.22,
    cy: 720 * 0.44,
    rx: 320 * 0.19,
    ry: 320 * 0.29,
  });

  const fontSize = Math.min(viewport.w * 0.34, viewport.h * 0.50, 440);
  const textCenterY = viewport.h * 0.44;
  const baselineY = textCenterY + fontSize * 0.355;

  const measureZero = useCallback(() => {
    if (typeof window === 'undefined') return;
    const w = window.innerWidth || 1280;
    const h = window.innerHeight || 720;
    setViewport(prev => (prev.w === w && prev.h === h ? prev : { w, h }));

    const nextFontSize = Math.min(w * 0.34, h * 0.50, 440);
    const nextBaselineY = h * 0.44 + nextFontSize * 0.355;
    const textEl = textRef.current;

    let cx = w * 0.5 - nextFontSize * 0.21;
    let cy = h * 0.44;
    let rx = nextFontSize * 0.195;
    let ry = nextFontSize * 0.305;

    try {
      if (textEl && typeof textEl.getStartPositionOfChar === 'function' && typeof textEl.getSubStringLength === 'function') {
        const start = textEl.getStartPositionOfChar(1);
        const charAdvance = textEl.getSubStringLength(1, 1);
        if (Number.isFinite(start.x) && Number.isFinite(charAdvance) && charAdvance > 0) {
          cx = start.x + charAdvance * 0.5;
          rx = Math.max(4, charAdvance * 0.34);
        }
        const computed = getComputedStyle(textEl);
        const canvas = document.createElement('canvas');
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.font = `${computed.fontWeight || '700'} ${nextFontSize}px ${computed.fontFamily || 'sans-serif'}`;
          const m = ctx.measureText('0');
          if (Number.isFinite(m.actualBoundingBoxAscent) && m.actualBoundingBoxAscent > 0) {
            const ascent = m.actualBoundingBoxAscent;
            const descent = Math.max(0, m.actualBoundingBoxDescent || 0);
            const glyphH = ascent + descent;
            cy = nextBaselineY - (ascent - descent) * 0.5;
            ry = Math.max(4, glyphH * 0.37);
          }
          if (Number.isFinite(m.actualBoundingBoxLeft) && Number.isFinite(m.actualBoundingBoxRight)) {
            const glyphW = Math.abs(m.actualBoundingBoxLeft) + Math.abs(m.actualBoundingBoxRight);
            if (glyphW > 0) {
              rx = Math.max(4, glyphW * 0.35);
            }
          }
        }
      }
    } catch {
      // Keep clean proportional metrics if SVG measurement is unavailable.
    }

    setZeroBox({ cx, cy, rx, ry });
  }, []);

  const useSafeLayoutEffect = typeof window !== 'undefined' ? useLayoutEffect : useEffect;
  useSafeLayoutEffect(() => {
    measureZero();
  }, [measureZero, viewport.w, viewport.h]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const onResize = () => measureZero();
    window.addEventListener('resize', onResize);
    let cancelled = false;
    document.fonts?.ready?.then(() => {
      if (!cancelled) measureZero();
    }).catch(() => {});
    return () => {
      cancelled = true;
      window.removeEventListener('resize', onResize);
    };
  }, [measureZero]);

  const z = clamp01(zoomProgress);
  // Exponential zoom produces a smooth, optically constant rush through the zero counter.
  const zoomScale = reduced ? (z > 0.5 ? 40 : 1) : Math.pow(38, z);
  const portalTransform = `translate(${zeroBox.cx} ${zeroBox.cy}) scale(${zoomScale}) translate(${-zeroBox.cx} ${-zeroBox.cy})`;
  const svgOpacity = z > 0.92 ? clamp01((1 - z) / 0.08) : 1;
  // Leopard texture is fully visible when 200 YEARS LATER / 2097 appear, then dissolves as the camera travels through the zero.
  const leopardOpacity = reduced ? (z > 0.4 ? 0 : 1) : 1 - smoothstep(0.0, 0.62, z);
  const kickerOpacity = 1 - smoothstep(0.0, 0.24, z);
  const statementAlpha = clamp01(statementOpacity) * (1 - smoothstep(0.0, 0.14, z));

  return (
    <div className="intro-year-stage" data-zooming={z > 0.005 ? 'true' : undefined}>
      <svg
        className="intro-year-portal"
        viewBox={`0 0 ${viewport.w} ${viewport.h}`}
        preserveAspectRatio="none"
        aria-hidden="true"
        style={{ opacity: svgOpacity }}
      >
        <defs>
          <mask id={maskId}>
            <rect width={viewport.w} height={viewport.h} fill="#ffffff" />
            <g transform={portalTransform}>
              <ellipse
                cx={zeroBox.cx}
                cy={zeroBox.cy}
                rx={zeroBox.rx}
                ry={zeroBox.ry}
                fill="#000000"
              />
            </g>
          </mask>
          <radialGradient id={vignetteId} cx="50%" cy="50%" r="70.71%">
            <stop offset="30%" stopColor="#000000" stopOpacity="0" />
            <stop offset="70%" stopColor="#000000" stopOpacity="0.62" />
            <stop offset="100%" stopColor="#000000" stopOpacity="0.98" />
          </radialGradient>
        </defs>

        {/* Matte with the interior opening of the zero punched cleanly open; monochrome leopard dissolves during zoom. */}
        <g mask={`url(#${maskId})`}>
          <rect
            width={viewport.w}
            height={viewport.h}
            fill="#080707"
          />
          <g className="intro-year-leopard" style={{ opacity: leopardOpacity }}>
            <image
              className="intro-year-leopard-image"
              href={LEOPARD_TEXTURE_URL}
              x={0}
              y={0}
              width={viewport.w}
              height={viewport.h}
              preserveAspectRatio="xMidYMid slice"
            />
            <rect
              width={viewport.w}
              height={viewport.h}
              fill={`url(#${vignetteId})`}
            />
          </g>
        </g>

        {/* Soft black veil inside the zero until the live 3D scene has rendered its first frame. */}
        <g transform={portalTransform} style={{ opacity: sceneReady ? 0 : 1, transition: 'opacity 480ms ease-out' }}>
          <ellipse
            cx={zeroBox.cx}
            cy={zeroBox.cy}
            rx={zeroBox.rx + 2}
            ry={zeroBox.ry + 2}
            fill="#000000"
          />
        </g>

        {/* Oversized green 2097 aligned mathematically with the masked zero portal. */}
        <g transform={portalTransform}>
          <text
            ref={textRef}
            className="intro-year-svg-text"
            x={viewport.w * 0.5}
            y={baselineY}
            textAnchor="middle"
            fontSize={fontSize}
          >
            2097
          </text>
        </g>
      </svg>

      <p
        className="prologue-kicker intro-year-kicker"
        style={{
          opacity: kickerOpacity,
          top: `${Math.max(12, ((textCenterY - fontSize * 0.48) / viewport.h) * 100)}%`,
        }}
      >
        200 YEARS LATER
      </p>

      <h1 className="sr-only">2097</h1>

      <div
        className="prologue-copy intro-year-statement"
        style={{
          opacity: statementAlpha,
          top: `${Math.min(82, ((textCenterY + fontSize * 0.44) / viewport.h) * 100)}%`,
        }}
      >
        <p>All looted Benin Bronzes have been</p>
        <p>repatriated from Western Museums to</p>
        <p>Igùn Street, Benin City.</p>
      </div>
    </div>
  );
}

export default function IntroCinematicOverlay({
  state,
  sceneReady,
  reduced,
  pending,
  failed,
  replaying,
  onSkip,
  onDecide,
  onExitReplay,
}: {
  state: IntroCinematicState;
  sceneReady: boolean;
  reduced: boolean;
  pending: boolean;
  failed: boolean;
  replaying: boolean;
  onSkip: () => void;
  onDecide: (choice: 'FUND' | 'HOLD') => void | Promise<void>;
  onExitReplay: () => void;
}) {
  // Neither FUND nor HOLD is visually selected before the player interacts.
  const [selectedIndex, setSelectedIndex] = useState<number | null>(null);
  const selectedRef = useRef<number | null>(null);
  const optionRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const soundRef = useRef<ReturnType<typeof createDecisionMenuSound> | null>(null);

  const isDecision = state.phase === 'decision' && !replaying;
  const decisionInteractive = isDecision && !pending;

  useEffect(() => {
    selectedRef.current = selectedIndex;
  }, [selectedIndex]);

  // Reset decision selection whenever entering the decision screen fresh.
  useEffect(() => {
    if (!isDecision) {
      setSelectedIndex(null);
      selectedRef.current = null;
      return;
    }
    const sound = createDecisionMenuSound();
    soundRef.current = sound;
    return () => {
      sound.dispose();
      if (soundRef.current === sound) soundRef.current = null;
    };
  }, [isDecision]);

  const selectOption = useCallback((nextIndex: number, playCue = true) => {
    const normalized = ((nextIndex % DECISION_OPTIONS.length) + DECISION_OPTIONS.length) % DECISION_OPTIONS.length;
    if (selectedRef.current === normalized) return;
    selectedRef.current = normalized;
    setSelectedIndex(normalized);
    if (playCue) soundRef.current?.playSelect();
  }, []);

  const confirmOption = useCallback((index: number) => {
    if (!decisionInteractive) return;
    selectedRef.current = index;
    setSelectedIndex(index);
    soundRef.current?.playConfirm();
    return onDecide(DECISION_OPTIONS[index].choice);
  }, [decisionInteractive, onDecide]);

  // Keyboard navigation for freestanding FUND / HOLD options (supports arrows, A/D, W/S, Enter, Space).
  useEffect(() => {
    if (!decisionInteractive) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.altKey || event.ctrlKey || event.metaKey) return;
      const key = event.key;
      if (key === 'ArrowLeft' || key === 'a' || key === 'A' || key === 'ArrowUp' || key === 'w' || key === 'W') {
        event.preventDefault();
        event.stopPropagation();
        const next = selectedRef.current === null
          ? 0
          : (selectedRef.current - 1 + DECISION_OPTIONS.length) % DECISION_OPTIONS.length;
        selectOption(next, true);
        optionRefs.current[next]?.focus({ preventScroll: true });
      } else if (key === 'ArrowRight' || key === 'd' || key === 'D' || key === 'ArrowDown' || key === 's' || key === 'S') {
        event.preventDefault();
        event.stopPropagation();
        const next = selectedRef.current === null
          ? 1
          : (selectedRef.current + 1) % DECISION_OPTIONS.length;
        selectOption(next, true);
        optionRefs.current[next]?.focus({ preventScroll: true });
      } else if (key === 'Enter' || key === ' ') {
        if (selectedRef.current === null) return;
        event.preventDefault();
        event.stopPropagation();
        confirmOption(selectedRef.current);
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [confirmOption, decisionInteractive, selectOption]);

  // Controller / Gamepad navigation (D-pad Left/Right/Up/Down, Left Stick, A / Start confirm).
  useEffect(() => {
    if (!decisionInteractive || typeof navigator === 'undefined' || typeof navigator.getGamepads !== 'function') return;
    let rafId = 0;
    let initialized = false;
    let prevLeft = false;
    let prevRight = false;
    let prevConfirm = false;

    const poll = () => {
      const pads = navigator.getGamepads();
      let left = false;
      let right = false;
      let confirm = false;
      for (const pad of pads) {
        if (!pad) continue;
        const axisX = pad.axes?.[0] ?? 0;
        const axisY = pad.axes?.[1] ?? 0;
        if (pad.buttons?.[14]?.pressed || pad.buttons?.[12]?.pressed || axisX < -0.55 || axisY < -0.55) left = true;
        if (pad.buttons?.[15]?.pressed || pad.buttons?.[13]?.pressed || axisX > 0.55 || axisY > 0.55) right = true;
        if (pad.buttons?.[0]?.pressed || pad.buttons?.[9]?.pressed) confirm = true;
      }

      if (!initialized) {
        initialized = true;
        prevLeft = left;
        prevRight = right;
        prevConfirm = confirm;
      } else {
        if (left && !prevLeft) {
          const next = selectedRef.current === null
            ? 0
            : (selectedRef.current - 1 + DECISION_OPTIONS.length) % DECISION_OPTIONS.length;
          selectOption(next, true);
          optionRefs.current[next]?.focus({ preventScroll: true });
        } else if (right && !prevRight) {
          const next = selectedRef.current === null
            ? 1
            : (selectedRef.current + 1) % DECISION_OPTIONS.length;
          selectOption(next, true);
          optionRefs.current[next]?.focus({ preventScroll: true });
        } else if (confirm && !prevConfirm && selectedRef.current !== null) {
          confirmOption(selectedRef.current);
          return;
        }
        prevLeft = left;
        prevRight = right;
        prevConfirm = confirm;
      }

      rafId = window.requestAnimationFrame(poll);
    };

    rafId = window.requestAnimationFrame(poll);
    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [confirmOption, decisionInteractive, selectOption]);

  // Kinetic typography visibility windows synced cleanly to each act's camera choreography.
  const venusLocal = Math.max(0, state.time - INTRO_TIMING.venusStart);
  const showBut = state.phase === 'venus' && venusLocal >= 1.5 && venusLocal <= 9.8;
  const showButTail = showBut;
  const showVenusStatement = state.phase === 'venus' && venusLocal >= 4.2 && venusLocal <= 10.1;

  const bronzeLocal = Math.max(0, state.time - INTRO_TIMING.bronzeStart);
  const showAfterAll = state.phase === 'bronze' && bronzeLocal >= 0.55 && bronzeLocal <= 7.05;
  const showUnconditional = state.phase === 'bronze' && bronzeLocal >= 1.85 && bronzeLocal <= 7.05;

  return (
    <div
      className="intro-cinematic-overlay"
      data-phase={state.phase}
      data-subshot={state.subshot}
      data-reduced={reduced || undefined}
    >
      {state.phase === 'opening' && (
        <ZeroPortal
          zoomProgress={state.zoomProgress}
          statementOpacity={state.statementOpacity}
          sceneReady={sceneReady}
          reduced={reduced}
        />
      )}

      {state.phase === 'venus' && (
        <div className="intro-shot-copy intro-shot-copy--venus">
          <h1
            className="prologue-type intro-kinetic-word"
            data-visible={showBut ? 'true' : 'false'}
          >
            But<span className="intro-but-wink" data-visible={showButTail ? 'true' : 'false'} aria-hidden="true">t</span>
          </h1>
          <p
            className="prologue-copy intro-kinetic-line"
            data-visible={showVenusStatement ? 'true' : 'false'}
          >
            Venus wants to resell them for a BBL.
          </p>
        </div>
      )}

      {state.phase === 'bronze' && (
        <div className="intro-shot-copy intro-shot-copy--bronze">
          <h1
            className="prologue-type intro-kinetic-word intro-kinetic-word--bronze"
            data-visible={showAfterAll ? 'true' : 'false'}
          >
            After all,
          </h1>
          <p
            className="prologue-copy intro-kinetic-line intro-kinetic-line--bronze"
            data-visible={showUnconditional ? 'true' : 'false'}
          >
            Repatriation is unconditional.
          </p>
        </div>
      )}

      {isDecision && (
        <div className="intro-decision-stage" data-screen="question">
          <h1 className="prologue-copy intro-decision-question" data-selected={pending || undefined}>
            Will U fund her <strong>BBL</strong> or hold the Benin Bronzes in the <strong>West</strong>?
          </h1>
          <nav
            className="intro-decision-options"
            aria-label="Choose whether to fund Venus’s BBL or hold the Benin Bronzes"
            aria-busy={pending}
          >
            {DECISION_OPTIONS.map((option, index) => {
              const isSelected = selectedIndex === index;
              return (
                <button
                  key={option.id}
                  ref={el => { optionRefs.current[index] = el; }}
                  id={option.id}
                  type="button"
                  disabled={pending}
                  className="intro-decision-option"
                  data-selected={isSelected ? 'true' : 'false'}
                  aria-current={isSelected ? 'true' : undefined}
                  onMouseEnter={() => {
                    if (decisionInteractive) selectOption(index, true);
                  }}
                  onFocus={() => {
                    if (decisionInteractive) selectOption(index, true);
                  }}
                  onClick={() => confirmOption(index)}
                >
                  <svg
                    className="intro-decision-chevron"
                    aria-hidden="true"
                    viewBox="0 0 10 12"
                    width="11"
                    height="13"
                  >
                    <path d="M2 1.5L8.5 6L2 10.5V1.5Z" fill="currentColor" />
                  </svg>
                  <span className="intro-decision-option-label">{option.label}</span>
                </button>
              );
            })}
          </nav>
          {failed && <p className="intro-decision-error" role="alert">Couldn’t save your choice. Please try again.</p>}
        </div>
      )}

      {replaying && state.phase === 'decision' && (
        <div className="intro-replay-complete">
          <button
            type="button"
            className="intro-decision-option"
            data-selected="true"
            onClick={onExitReplay}
          >
            <svg className="intro-decision-chevron" aria-hidden="true" viewBox="0 0 10 12" width="11" height="13">
              <path d="M2 1.5L8.5 6L2 10.5V1.5Z" fill="currentColor" />
            </svg>
            <span className="intro-decision-option-label">RETURN TO GAME</span>
          </button>
        </div>
      )}

      {!replaying && state.phase !== 'decision' && (
        <button
          type="button"
          className="intro-skip-control"
          onClick={onSkip}
        >
          Skip
        </button>
      )}
    </div>
  );
}
