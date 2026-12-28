'use client';

import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { readPreferences, volume } from '../../public/episode-one/preferences';
import { INTRO_TIMING } from '../../public/episode-one/intro-cinematic';

export type IntroCinematicPhase =
  | 'opening'
  | 'repatriation'
  | 'venus'
  | 'sisterhood'
  | 'ambition'
  | 'bronze'
  | 'decision';

export type IntroCinematicState = {
  active: boolean;
  replay: boolean;
  shot: number;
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
  shot: 1,
  phase: 'opening',
  subshot: 'year',
  time: 0,
  actProgress: 0,
  zoomProgress: 0,
  statementOpacity: 0,
  decisionReady: false,
  replayComplete: false,
  ambience: 0.08,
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
  sceneReady: boolean;
  reduced: boolean;
};

const LEOPARD_TEXTURE_URL = '/leopard-fur-title.webp';
const ZERO_SCENE_FADE_MS = 900;

function computeYearLayout(w: number, h: number) {
  const fontSize = Math.min(w * 0.34, h * 0.50, 440);
  // Shift 2097 slightly below 50% by half the kicker+gap offset so the combined
  // "200 YEARS LATER" + "2097" lockup sits optically centered in the viewport.
  const textCenterY = h * 0.5 + fontSize * 0.045;
  const baselineY = textCenterY + fontSize * 0.355;
  const kickerTopPx = textCenterY - fontSize * 0.43;
  return { fontSize, textCenterY, baselineY, kickerTopPx };
}

function ZeroPortal({ zoomProgress, sceneReady, reduced }: ZeroPortalProps) {
  const baseId = useId().replace(/:/g, '');
  const maskId = `${baseId}-mask`;
  const vignetteId = `${baseId}-vignette`;
  const textRef = useRef<SVGTextElement>(null);
  const [viewport, setViewport] = useState({ w: 1280, h: 720 });
  const [sceneReveal, setSceneReveal] = useState(0);
  const initialLayout = computeYearLayout(1280, 720);
  const [zeroBox, setZeroBox] = useState({
    cx: 640 - initialLayout.fontSize * 0.21,
    cy: initialLayout.textCenterY,
    rx: initialLayout.fontSize * 0.195,
    ry: initialLayout.fontSize * 0.305,
  });

  const { fontSize, baselineY, kickerTopPx } = computeYearLayout(viewport.w, viewport.h);

  const measureZero = useCallback(() => {
    if (typeof window === 'undefined') return;
    const w = window.innerWidth || 1280;
    const h = window.innerHeight || 720;
    setViewport(prev => (prev.w === w && prev.h === h ? prev : { w, h }));

    const { fontSize: nextFontSize, textCenterY: nextCenterY, baselineY: nextBaselineY } = computeYearLayout(w, h);
    const textEl = textRef.current;

    let cx = w * 0.5 - nextFontSize * 0.21;
    let cy = nextCenterY;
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

  useEffect(() => {
    if (!sceneReady) {
      setSceneReveal(0);
      return;
    }
    if (reduced || typeof window === 'undefined') {
      setSceneReveal(1);
      return;
    }
    let rafId = 0;
    let startTime: number | null = null;
    const step = (now: number) => {
      if (startTime === null) startTime = now;
      const t = clamp01((now - startTime) / ZERO_SCENE_FADE_MS);
      setSceneReveal(smoothstep(0, 1, t));
      if (t < 1) {
        rafId = window.requestAnimationFrame(step);
      }
    };
    rafId = window.requestAnimationFrame(step);
    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [sceneReady, reduced]);

  const z = clamp01(zoomProgress);
  // Start with the 0 rendered as a regular solid character; once the 3D scene is ready,
  // smoothly dissolve the solid 0 and open the portal mask so Igùn Street fades in inside it.
  const effectiveReveal = !sceneReady
    ? 0
    : reduced
      ? 1
      : Math.max(sceneReveal, smoothstep(0.0, 0.12, z));
  const solidZeroOpacity = 1 - effectiveReveal;
  // Exponential zoom carries the whole zero silhouette into the live street.
  const zoomScale = reduced ? (z > 0.5 ? 40 : 1) : Math.pow(38, z);
  const portalTransform = `translate(${zeroBox.cx} ${zeroBox.cy}) scale(${zoomScale}) translate(${-zeroBox.cx} ${-zeroBox.cy})`;
  const svgOpacity = z > 0.92 ? clamp01((1 - z) / 0.08) : 1;
  // Leopard texture is fully visible when 200 YEARS LATER / 2097 appear, then dissolves as the camera travels through the zero.
  const leopardOpacity = reduced ? (z > 0.4 ? 0 : 1) : 1 - smoothstep(0.0, 0.62, z);
  const kickerOpacity = 1 - smoothstep(0.0, 0.24, z);

  return (
    <div
      className="intro-year-stage"
      data-zooming={z > 0.005 ? 'true' : undefined}
      data-scene-ready={sceneReady ? 'true' : 'false'}
    >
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
            <g transform={portalTransform} className="intro-year-portal-cutout" style={{ opacity: effectiveReveal }}>
              {/* Match the displayed font and letter spacing exactly. The black 0
                  opens its glyph body; the ellipse joins its enclosed counter. */}
              <text
                className="intro-year-mask-text"
                x={viewport.w * 0.5}
                y={baselineY}
                textAnchor="middle"
                fontSize={fontSize}
              >
                <tspan fill="#ffffff">2</tspan><tspan fill="#000000">0</tspan><tspan fill="#ffffff">97</tspan>
              </text>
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

        {/* Matte cut to the zero's full silhouette; monochrome leopard dissolves during zoom. */}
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

        {/* The 0 is unpainted in the base lockup so its silhouette becomes a live scene window;
            the matching solid 0 glyph covers it until the 3D street scene is ready and fades in. */}
        <g transform={portalTransform}>
          <text
            ref={textRef}
            className="intro-year-svg-text"
            x={viewport.w * 0.5}
            y={baselineY}
            textAnchor="middle"
            fontSize={fontSize}
          >
            2<tspan className="intro-year-transparent-zero">0</tspan>97
          </text>
          <text
            className="intro-year-svg-text intro-year-solid-zero"
            x={viewport.w * 0.5}
            y={baselineY}
            textAnchor="middle"
            fontSize={fontSize}
            style={{ opacity: solidZeroOpacity }}
          >
            <tspan className="intro-year-transparent-zero">2</tspan>0<tspan className="intro-year-transparent-zero">97</tspan>
          </text>
        </g>
      </svg>

      <p
        className="prologue-kicker intro-year-kicker"
        style={{
          opacity: kickerOpacity,
          top: `${Math.max(12, (kickerTopPx / viewport.h) * 100)}%`,
        }}
      >
        200 YEARS LATER
      </p>

      <h1 className="sr-only">2097</h1>
    </div>
  );
}

export default function IntroCinematicOverlay({
  state,
  sceneReady = true,
  reduced,
  pending,
  failed,
  replaying,
  onSkip,
  onDecide,
  onExitReplay,
}: {
  state: IntroCinematicState;
  sceneReady?: boolean;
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

  // Kinetic typography visibility windows synced cleanly to each shot's camera choreography.
  const repatriationLocal = Math.max(0, state.time - INTRO_TIMING.repatriationStart);
  const showRepatriation =
    state.phase === 'repatriation' &&
    repatriationLocal >= 0.25 &&
    repatriationLocal <= INTRO_TIMING.repatriationDuration - 0.35;

  const venusLocal = Math.max(0, state.time - INTRO_TIMING.venusStart);
  const showMeet =
    state.phase === 'venus' &&
    venusLocal >= 0.95 &&
    venusLocal <= INTRO_TIMING.venusDuration - 0.45;
  const showVenusName =
    state.phase === 'venus' &&
    venusLocal >= 1.6 &&
    venusLocal <= INTRO_TIMING.venusDuration - 0.4;

  const sisterhoodLocal = Math.max(0, state.time - INTRO_TIMING.sisterhoodStart);
  const showLeaderOf =
    state.phase === 'sisterhood' &&
    sisterhoodLocal >= 0.4 &&
    sisterhoodLocal <= INTRO_TIMING.sisterhoodDuration - 0.45;
  const showSb2Mark =
    state.phase === 'sisterhood' &&
    sisterhoodLocal >= 1.45 &&
    sisterhoodLocal <= INTRO_TIMING.sisterhoodDuration - 0.35;
  const showSocietyName =
    state.phase === 'sisterhood' &&
    sisterhoodLocal >= 0.95 &&
    sisterhoodLocal <= INTRO_TIMING.sisterhoodDuration - 0.4;
  const ambitionLocal = Math.max(0, state.time - INTRO_TIMING.ambitionStart);
  const showAmbitionLead =
    state.phase === 'ambition' &&
    ambitionLocal >= 0.4 &&
    ambitionLocal <= INTRO_TIMING.ambitionDuration - 0.45;
  const showAmbitionBbls =
    state.phase === 'ambition' &&
    ambitionLocal >= 1.25 &&
    ambitionLocal <= INTRO_TIMING.ambitionDuration - 0.35;

  const bronzeLocal = Math.max(0, state.time - INTRO_TIMING.bronzeStart);
  const showAfterAll =
    state.phase === 'bronze' &&
    bronzeLocal >= 0.4 &&
    bronzeLocal <= INTRO_TIMING.bronzeDuration - 0.45;
  const showRepatriationIs =
    state.phase === 'bronze' &&
    bronzeLocal >= 1.2 &&
    bronzeLocal <= INTRO_TIMING.bronzeDuration - 0.4;
  const showUnconditional =
    state.phase === 'bronze' &&
    bronzeLocal >= 1.9 &&
    bronzeLocal <= INTRO_TIMING.bronzeDuration - 0.35;

  const textCue = state.phase === 'opening' ? 'opening'
    : showRepatriation ? 'repatriation' : showVenusName ? 'venus'
    : showSb2Mark ? 'sisterhood' : showAmbitionBbls ? 'ambition'
    : showUnconditional ? 'bronze' : isDecision ? 'decision' : '';
  const playedTextCues = useRef(new Set<string>());
  const cueTime = useRef(-1);
  useLayoutEffect(() => {
    if (state.time < cueTime.current) playedTextCues.current.clear();
    cueTime.current = state.time;
  }, [state.time]);
  useLayoutEffect(() => {
    if (!state.active || !textCue || playedTextCues.current.has(textCue)) return;
    // The next paint reveals the text; request audio on that same animation frame.
    const frame = window.requestAnimationFrame(() => {
      playedTextCues.current.add(textCue);
      window.dispatchEvent(new CustomEvent('venus-cinematic-text-cue', { detail: { cue: textCue, owner: 'intro' } }));
    });
    return () => window.cancelAnimationFrame(frame);
  }, [state.active, textCue]);
  useLayoutEffect(() => () => {
    window.dispatchEvent(new CustomEvent('venus-cinematic-text-stop', { detail: { owner: 'intro' } }));
  }, []);

  return (
    <div
      className="intro-cinematic-overlay"
      data-shot={state.shot}
      data-phase={state.phase}
      data-subshot={state.subshot}
      data-reduced={reduced || undefined}
    >
      {/* Shot 1 — 2097 */}
      {state.phase === 'opening' && (
        <ZeroPortal
          zoomProgress={state.zoomProgress}
          sceneReady={sceneReady}
          reduced={reduced}
        />
      )}

      {/* Shot 2 — Repatriation */}
      {state.phase === 'repatriation' && (
        <div className="intro-shot-copy intro-shot-copy--repatriation">
          <p
            className="prologue-copy intro-kinetic-line intro-kinetic-line--repatriation"
            data-visible={showRepatriation ? 'true' : 'false'}
          >
            All looted Benin Bronzes have been repatriated from Western museums to Igùn Street, Benin City.
          </p>
        </div>
      )}

      {/* Shot 3 — Introduce Venus */}
      {state.phase === 'venus' && (
        <div className="intro-shot-copy intro-shot-copy--venus">
          <p
            className="prologue-copy intro-kinetic-lead intro-kinetic-lead--venus"
            data-visible={showMeet ? 'true' : 'false'}
          >
            Meet
          </p>
          <h1
            className="prologue-type intro-kinetic-word intro-kinetic-word--venus"
            data-visible={showVenusName ? 'true' : 'false'}
          >
            Venus
          </h1>
        </div>
      )}

      {/* Shot 4 — Introduce the Institute of Quadrupedalism */}
      {state.phase === 'sisterhood' && (
        <div
          className="intro-shot-copy intro-shot-copy--sisterhood"
        >
          <p
            className="prologue-copy intro-kinetic-line intro-kinetic-lead--sisterhood"
            data-visible={showLeaderOf ? 'true' : 'false'}
          >
            Founder of the
          </p>
          <p
            className="prologue-copy intro-kinetic-line intro-kinetic-society"
            data-visible={showSocietyName ? 'true' : 'false'}
          >
            Institute of Quadrupedalism
          </p>
          <h1
            className="prologue-type intro-kinetic-word intro-kinetic-acronym"
            data-visible={showSb2Mark ? 'true' : 'false'}
          >
            IQ
          </h1>
        </div>
      )}

      {/* Shot 5 — Collective Ambition */}
      {state.phase === 'ambition' && (
        <div className="intro-shot-copy intro-shot-copy--ambition">
          <p
            className="prologue-copy intro-kinetic-line intro-kinetic-line--ambition"
            data-visible={showAmbitionLead ? 'true' : 'false'}
          >
            To acquire quadrupedal superpowers, they plan to resell the Benin Bronzes to fund their
          </p>
          <h1
            className="prologue-type intro-kinetic-word intro-kinetic-word--bbls"
            data-visible={showAmbitionBbls ? 'true' : 'false'}
          >
            BBLs
          </h1>
        </div>
      )}

      {/* Shot 6 — Unconditional Repatriation */}
      {state.phase === 'bronze' && (
        <div className="intro-shot-copy intro-shot-copy--bronze">
          <p
            className="prologue-copy intro-kinetic-lead intro-kinetic-lead--bronze"
            data-visible={showAfterAll ? 'true' : 'false'}
          >
            After all,
          </p>
          <p
            className="prologue-copy intro-kinetic-line intro-kinetic-line--bronze"
            data-visible={showRepatriationIs ? 'true' : 'false'}
          >
            Repatriation is
          </p>
          <h1
            className="prologue-type intro-kinetic-word intro-kinetic-word--bronze"
            data-visible={showUnconditional ? 'true' : 'false'}
          >
            unconditional
          </h1>
        </div>
      )}

      {/* Shot 7 — FUND / HOLD Decision */}
      {isDecision && (
        <div className="intro-decision-stage" data-screen="question">
          <h1 className="prologue-copy intro-decision-question" data-selected={pending || undefined}>
            Will U fund their <strong>BBLs</strong>
            <br />
            or hold the Benin Bronzes
            <br />
            in the <strong>West?</strong>
          </h1>
          <nav
            className="intro-decision-options"
            aria-label="Choose whether to fund the Sisterhood of Benin Babes’ BBLs or hold the Benin Bronzes"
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
                  className="game-menu-option intro-decision-option"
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
                  <span className="game-menu-chevron" aria-hidden="true">
                    <svg viewBox="0 0 10 12">
                      <path d="M2 1.5L8.5 6L2 10.5V1.5Z" fill="currentColor" />
                    </svg>
                  </span>
                  <span className="game-menu-label intro-decision-option-label">{option.label}</span>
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
