'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import Baddie from '@/components/Baddie';

type EyeProps = {
  mouseX: number;
  mouseY: number;
  isBlinking: boolean;
  flipLashes?: boolean;
  browLift?: number;
  saccadeOffset?: { x: number; y: number };
  showEyeshadow?: boolean;
  isSpeaking?: boolean;
  browType?: 'curved' | 'straight';
  useYellowIris?: boolean;
};

const Eye = ({
  mouseX,
  mouseY,
  isBlinking,
  flipLashes = false,
  browLift = 0,
  saccadeOffset = { x: 0, y: 0 },
  showEyeshadow = true,
  isSpeaking = false,
  browType = 'curved',
  useYellowIris = false,
}: EyeProps) => {
  const eyeRef = useRef<HTMLDivElement | null>(null);
  const [irisPos, setIrisPos] = useState({ x: 0, y: 0 });
  const [isHovered, setIsHovered] = useState(false);

  useEffect(() => {
    if (!eyeRef.current) return;

    const rect = eyeRef.current.getBoundingClientRect();
    const centerX = rect.left + rect.width / 2;
    const centerY = rect.top + rect.height / 2;

    const dx = mouseX - centerX;
    const dy = mouseY - centerY;
    const distance = Math.hypot(dx, dy);
    const angle = Math.atan2(dy, dx);

    const maxRadius = 35;
    const clampedDistance = Math.min(distance * 0.15, maxRadius);

    const moveX = Math.cos(angle) * clampedDistance;
    const moveY = Math.sin(angle) * clampedDistance;

    setIrisPos({ x: moveX, y: moveY });
  }, [mouseX, mouseY]);

  const leftNormal = `path('M 0 65 Q 160 0 240 75 Q 80 140 0 65')`;
  const leftSquint = `path('M 0 65 Q 160 35 240 75 Q 80 105 0 65')`;
  const rightNormal = `path('M 240 65 Q 80 0 0 75 Q 160 140 240 65')`;
  const rightSquint = `path('M 240 65 Q 80 35 0 75 Q 160 105 240 65')`;

  let currentClipPath;
  if (flipLashes) {
    currentClipPath = isHovered ? rightSquint : rightNormal;
  } else {
    currentClipPath = isHovered ? leftSquint : leftNormal;
  }

  return (
    <div
      className="relative flex items-center justify-center w-[240px] h-[140px] drop-shadow-[0_10px_30px_rgba(0,0,0,0.4)]"
      style={{ transform: `rotate(${flipLashes ? '-8deg' : '8deg'})` }}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
    >
      {/* EYEBROW */}
      <svg
        className="absolute pointer-events-none z-20 overflow-visible"
        style={{
          width: '380px',
          height: '150px',
          left: '-70px',
          top: '-150px',
          transform: `translate(${irisPos.x * 0.25}px, ${irisPos.y * 0.25 - browLift * 15 + (isHovered ? 5 : 0)}px) ${flipLashes ? 'scaleX(-1)' : 'scaleX(1)'}`,
          opacity: showEyeshadow ? 1 : 0,
          transition: 'transform 0.1s ease-out, opacity 2s ease-in-out',
        }}
        viewBox="0 0 380 150"
      >
        <defs>
          <linearGradient id={`brow-gradient-${flipLashes ? 'right' : 'left'}`} x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#66bfff" />
            <stop offset="50%" stopColor="#0096FF" />
            <stop offset="100%" stopColor="#003b66" />
          </linearGradient>
        </defs>
        <path
          d={browType === 'straight' ? 'M 320 110 L 20 30' : 'M 320 135 Q 160 10 20 130'}
          fill="none"
          stroke={`url(#brow-gradient-${flipLashes ? 'right' : 'left'})`}
          strokeWidth="2"
          strokeLinecap="round"
          opacity="0.9"
        />

        {/* FOUR YELLOW DOTS */}
        <g fill="#FFDB58" opacity="0.95" style={{ filter: 'drop-shadow(0 2px 3px rgba(0,0,0,0.5))' }}>
          <circle cx="135" cy={browType === 'straight' ? '72' : '61'} r="1.5" />
          <circle cx="155" cy={browType === 'straight' ? '77' : '55'} r="1.5" />
          <circle cx="175" cy={browType === 'straight' ? '82' : '55'} r="1.5" />
          <circle cx="195" cy={browType === 'straight' ? '88' : '61'} r="1.5" />
        </g>
      </svg>

      {/* LOWER LASHES */}
      <svg
        className="absolute pointer-events-none z-30"
        style={{
          width: '260px',
          height: '100px',
          left: '-10px',
          bottom: '-45px',
          transform: `${flipLashes ? 'scaleX(-1)' : 'scaleX(1)'} translateY(${isHovered ? '-18px' : '0px'})`,
          transition: 'transform 0.12s cubic-bezier(0.4, 0, 0.2, 1)',
        }}
        viewBox="0 0 260 100"
      >
        <g stroke="#22c55e" strokeWidth="1.2" fill="none" strokeLinecap="round" opacity="0.9">
          <path d="M 45 10 Q 30 20 28 32" />
          <path d="M 85 18 Q 70 30 68 42" />
          <path d="M 125 22 Q 110 35 105 45" />
          <path d="M 165 18 Q 150 30 145 40" />
          <path d="M 205 10 Q 190 20 185 30" />
        </g>
      </svg>

      {/* TOP LASH */}
      <svg
        className="absolute pointer-events-none z-30"
        style={{
          width: '240px',
          height: '140px',
          left: '0px',
          top: '0px',
          transform: `${flipLashes ? 'scaleX(-1)' : 'scaleX(1)'} translateY(${isBlinking ? '70px' : isHovered ? '18px' : '0px'})`,
          transition: 'transform 0.12s cubic-bezier(0.4, 0, 0.2, 1)',
        }}
        viewBox="0 0 240 140"
      >
        <g stroke="#22c55e" strokeWidth="1.5" fill="none" strokeLinecap="round" opacity="0.9">
          <path d={browType === 'straight' ? 'M 120 35 C 95 60, 60 45, 45 0' : 'M 120 35 Q 105 40 85 10'} />
        </g>
      </svg>

      {/* BLUE EYESHADOW */}
      <svg
        className="absolute pointer-events-none z-10"
        style={{
          width: '320px',
          height: '300px',
          left: '-40px',
          top: '-80px',
          transform: flipLashes ? 'scaleX(-1)' : 'scaleX(1)',
          opacity: showEyeshadow ? 1 : 0,
          transition: 'opacity 2s ease-in-out',
        }}
        viewBox="0 0 320 300"
      >
        <defs>
          <filter id={`eyeshadow-blur-${flipLashes ? 'right' : 'left'}`} x="-50%" y="-50%" width="200%" height="200%">
            <feGaussianBlur stdDeviation="15" />
          </filter>
        </defs>
        <path d="M 20 160 Q 160 -10 300 160 Q 160 80 20 160 Z" fill="#0096FF" filter={`url(#eyeshadow-blur-${flipLashes ? 'right' : 'left'})`} opacity="0.4" />
        <path d="M 50 150 Q 160 40 270 150 Q 160 100 50 150 Z" fill="#003b66" filter={`url(#eyeshadow-blur-${flipLashes ? 'right' : 'left'})`} opacity="0.6" />
      </svg>

      {browType === 'curved' && (
        <svg
          className="absolute pointer-events-none z-30 overflow-visible"
          style={{
            width: '240px',
            height: '140px',
            left: '0px',
            top: '0px',
            opacity: showEyeshadow ? 0.9 : 0,
            transition: 'opacity 2s ease-in-out',
          }}
          viewBox="0 0 240 140"
        >
          <path
            d={
              flipLashes
                ? isHovered
                  ? 'M 0 75 Q 160 105 240 65 Q 250 58 260 50'
                  : 'M 0 75 Q 160 140 240 65 Q 250 58 260 50'
                : isHovered
                  ? 'M 240 75 Q 80 105 0 65 Q -10 58 -20 50'
                  : 'M 240 75 Q 80 140 0 65 Q -10 58 -20 50'
            }
            fill="none"
            stroke="#22c55e"
            strokeWidth="1.2"
            strokeLinecap="round"
            style={{ filter: 'drop-shadow(0 2px 5px rgba(34,197,94,0.8))', transition: 'd 0.1s ease-out' }}
          />
        </svg>
      )}

      {/* SCLERA */}
      <div
        ref={eyeRef}
        className="w-[240px] h-[140px] bg-[#ffffff] overflow-hidden relative z-20 border border-black/10 shadow-lg"
        style={{
          clipPath: currentClipPath,
          WebkitClipPath: currentClipPath,
          transition: 'clip-path 0.1s ease-out, -webkit-clip-path 0.1s ease-out',
        }}
      >
        <div
          className="absolute inset-0 pointer-events-none z-20"
          style={{
            boxShadow: 'inset 0 0 25px 12px rgba(34, 197, 94, 0.5)',
            background: 'radial-gradient(ellipse at center, transparent 35%, rgba(34, 197, 94, 0.2) 75%, rgba(34, 197, 94, 0.6) 100%)',
            opacity: isSpeaking ? 0 : 1,
            transition: 'opacity 1.5s ease-in-out',
          }}
        />

        <div
          className="absolute inset-0 pointer-events-none z-20"
          style={{
            boxShadow: 'inset 0 0 25px 12px rgba(0, 240, 255, 0.5)',
            background: 'radial-gradient(ellipse at center, transparent 35%, rgba(0, 240, 255, 0.2) 75%, rgba(0, 240, 255, 0.6) 100%)',
            opacity: isSpeaking ? 1 : 0,
            transition: 'opacity 1.5s ease-in-out',
          }}
        />

        <div
          className={`absolute w-[110px] h-[110px] rounded-full z-10 overflow-hidden ${useYellowIris ? 'shadow-[0_0_18px_rgba(34,197,94,0.75)]' : 'shadow-[0_0_15px_rgba(0,0,0,0.6)]'}`}
          style={{
            top: 'calc(50% - 55px)',
            left: 'calc(50% - 55px)',
            transform: `translate(${irisPos.x + saccadeOffset.x}px, ${irisPos.y + saccadeOffset.y}px)`,
            transition: 'transform 0.1s ease-out',
          }}
        >
          <div
            className="absolute inset-0"
            style={{
              background: useYellowIris
                ? 'radial-gradient(circle at 50% 50%, #fff7b2 0%, #ffdc59 45%, #7a5c00 95%)'
                : 'radial-gradient(circle at 50% 50%, #b4ff00 0%, #10b981 45%, #022c22 95%)',
              opacity: isSpeaking ? 0 : 1,
              transition: 'opacity 1.5s ease-in-out',
            }}
          />
          <div
            className="absolute -inset-10"
            style={{
              background: 'repeating-conic-gradient(from 0deg, #00f0ff 0deg 15deg, #001155 15deg 30deg)',
              animation: 'hypnoSpin 1.5s linear infinite',
              opacity: isSpeaking ? 1 : 0,
              transition: 'opacity 1.5s ease-in-out',
            }}
          />
          <div className="absolute inset-0 rounded-full shadow-[inset_0_0_25px_rgba(0,0,0,0.9)] z-10 pointer-events-none" />
          <div className="absolute inset-0 flex items-center justify-center z-20">
            <svg viewBox="0 0 100 100" className="w-[60px] h-[60px] absolute">
              <path d="M 47 5 Q 50 35 95 47 Q 50 53 47 95 Q 44 53 5 47 Q 44 35 47 5 Z" fill="#080002" />
            </svg>
          </div>
          <div className="absolute top-[20px] right-[25px] w-[22px] h-[22px] rounded-full bg-white opacity-90 blur-[1px] shadow-[0_0_10px_white]" />
          <div className="absolute bottom-[30px] left-[25px] w-[10px] h-[10px] rounded-full bg-white opacity-80 blur-[0.5px]" />
        </div>

        {/* EYELID (BLINK) */}
        <div
          className="absolute top-0 left-0 w-full h-[150%] z-30 shadow-[0_15px_25px_rgba(0,0,0,0.2)]"
          style={{
            background: 'linear-gradient(to bottom, #003b66 0%, #0072c4 100%)',
            transform: isBlinking ? 'translateY(0)' : 'translateY(-105%)',
            transition: 'transform 0.12s cubic-bezier(0.4, 0, 0.2, 1)',
            borderRadius: '0 0 50% 50% / 0 0 20% 20%',
          }}
        />
      </div>

      {!flipLashes && (
        <>
          <div className="absolute bottom-[-18px] left-[65px] w-[8px] h-[8px] rounded-full bg-white opacity-90 z-30" style={{ filter: 'drop-shadow(0 0 6px rgba(255,255,255,1))' }} />
          <div className="absolute top-[150px] left-[232px] w-[6px] h-[6px] rounded-full bg-white opacity-90 z-30" style={{ filter: 'drop-shadow(0 0 5px rgba(255,255,255,1))' }} />
        </>
      )}
      {flipLashes && (
        <>
          <div className="absolute top-[175px] left-[5px] w-[7px] h-[7px] rounded-full bg-white opacity-90 z-30" style={{ filter: 'drop-shadow(0 0 5px rgba(255,255,255,1))' }} />
          <div className="absolute top-[105px] left-[15px] w-[6px] h-[6px] rounded-full bg-white z-30 opacity-90" style={{ filter: 'drop-shadow(0 0 5px rgba(255,255,255,1))' }} />
        </>
      )}
    </div>
  );
};

type EarringProps = { mouseX: number; mouseY: number; isLeft: boolean };

const Earring = ({ mouseX, mouseY, isLeft }: EarringProps) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [interact, setInteract] = useState({ rot: 0, scale: 1, glow: 0 });

  useEffect(() => {
    if (!containerRef.current) return;

    const rect = containerRef.current.getBoundingClientRect();
    const centerX = rect.left + rect.width / 2;
    const centerY = rect.top + rect.height / 2 + 50;

    const dx = mouseX - centerX;
    const dy = mouseY - centerY;
    const dist = Math.hypot(dx, dy);

    const maxDist = 200;

    if (dist < maxDist) {
      const force = (maxDist - dist) / maxDist;
      const dir = dx < 0 ? 1 : -1;

      setInteract({
        rot: dir * force * 15,
        scale: 1 + force * 0.05,
        glow: force * 15,
      });
    } else {
      setInteract({ rot: 0, scale: 1, glow: 0 });
    }
  }, [mouseX, mouseY]);

  return (
    <div
      ref={containerRef}
      className={`absolute ${isLeft ? 'left-[-70px]' : 'right-[-70px]'} top-[240px] z-20 ${isLeft ? 'swing-anim' : 'swing-anim-delayed'} drop-shadow-[0_20px_30px_rgba(0,0,0,1)] pointer-events-none`}
    >
      <svg
        width="240"
        height="300"
        viewBox="0 0 240 300"
        className="relative z-10 origin-top"
        style={{
          transform: `rotate(${interact.rot}deg) scale(${interact.scale})`,
          filter: `drop-shadow(0 0 ${interact.glow}px rgba(255,255,255,0.4))`,
          transition: 'transform 0.15s ease-out, filter 0.15s ease-out',
        }}
      >
        <defs>
          <linearGradient id={isLeft ? 'silver-grad' : 'silver-grad-2'} x1={isLeft ? '0%' : '100%'} y1="0%" x2={isLeft ? '100%' : '0%'} y2="100%">
            <stop offset="0%" stopColor="#ffffff" />
            <stop offset="25%" stopColor="#e2e8f0" />
            <stop offset="50%" stopColor="#94a3b8" />
            <stop offset="75%" stopColor="#64748b" />
            <stop offset="100%" stopColor="#cbd5e1" />
          </linearGradient>
        </defs>
        <path d="M 120 0 L 120 45" stroke="#cbd5e1" strokeWidth="5" />
        <circle cx="120" cy="10" r="6" fill="#ffffff" />
        <circle cx="120" cy="155" r="110" fill="none" stroke={`url(#${isLeft ? 'silver-grad' : 'silver-grad-2'})`} strokeWidth="4" />
      </svg>
    </div>
  );
};

const AI_ENERGY_SUMMARY = [
  { label: 'Model Name', value: 'Gemini 3.1' },
  { label: "Today's Runs", value: '432' },
  { label: 'Todays Watts', value: '158.2 W' },
  { label: 'Lifetime Runs', value: '11,204' },
  { label: 'Lifetime Watts', value: '4,643.9 W' },
];
export default function IntroPage({ autoStartPrologue = false }: { autoStartPrologue?: boolean }) {

  const checkerboardZoomDurationMs = 7200;
  const [mousePos, setMousePos] = useState({ x: 0, y: 0 });
  const [isEnglishSelected, setIsEnglishSelected] = useState(true);
  const [isBlinking, setIsBlinking] = useState(false);
  const [isPouting, setIsPouting] = useState(false);
  const [isSmiling] = useState(false);
  const [mouthShape, setMouthShape] = useState({ open: 0, widthOffset: 0, browLift: 0, pout: 0, smile: 0 });
  const isSpeaking = false;
  const [loadStage] = useState(2);
  const [saccadeOffset, setSaccadeOffset] = useState({ x: 0, y: 0 });
  const [browType, setBrowType] = useState<'curved' | 'straight'>('curved');
  const [palette, setPalette] = useState<'default' | 'alt'>('default');
  const [showWelcomeScreen] = useState(false);
  const [isFloorTrackMoving, setIsFloorTrackMoving] = useState(false);
  const [isAnimationPaused, setIsAnimationPaused] = useState(false);
  const [activeTooltipIndex, setActiveTooltipIndex] = useState<number | null>(null);
  const [isTitleVisible, setIsTitleVisible] = useState(false);
  const [pressedCornerIndex, setPressedCornerIndex] = useState<number | null>(null);
  const [isGoogleIconVisible, setIsGoogleIconVisible] = useState(false);
  const [showEnergyPanel, setShowEnergyPanel] = useState(false);
  const [isEnergyPanelMounted, setIsEnergyPanelMounted] = useState(false);
  const [areCornerSvgsVisible, setAreCornerSvgsVisible] = useState(false);
  const [isCheckerboardAnimationStopped, setIsCheckerboardAnimationStopped] = useState(false);
  const isMotionPaused = isAnimationPaused;

  const isPoutingRef = useRef(false);
  const isSmilingRef = useRef(false);
  const floorMotionTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const backgroundAudioRef = useRef<HTMLAudioElement | null>(null);
  const backgroundAudioHasStartedRef = useRef(false);
  const backgroundAudioFadeRef = useRef<number | null>(null);

  const cancelBackgroundAudioFade = useCallback(() => {
    if (backgroundAudioFadeRef.current) {
      cancelAnimationFrame(backgroundAudioFadeRef.current);
      backgroundAudioFadeRef.current = null;
    }
  }, []);

  const fadeBackgroundAudioTo = useCallback((
    audio: HTMLAudioElement,
    targetVolume: number,
    options?: { stopWhenSilent?: boolean; durationMs?: number }
  ) => {
    const stopWhenSilent = options?.stopWhenSilent ?? false;
    const durationMs = options?.durationMs ?? 700;
    const startVolume = audio.volume;
    const fadeStart = performance.now();

    cancelBackgroundAudioFade();

    const animateVolume = (now: number) => {
      const progress = Math.min((now - fadeStart) / durationMs, 1);
      const easedProgress = progress * (2 - progress);
      audio.volume = startVolume + (targetVolume - startVolume) * easedProgress;

      if (progress < 1) {
        backgroundAudioFadeRef.current = requestAnimationFrame(animateVolume);
        return;
      }

      backgroundAudioFadeRef.current = null;
      if (stopWhenSilent && targetVolume === 0) {
        audio.pause();
        audio.currentTime = 0;
        backgroundAudioHasStartedRef.current = false;
      }
    };

    backgroundAudioFadeRef.current = requestAnimationFrame(animateVolume);
  }, [cancelBackgroundAudioFade]);

  const triggerFloorTrackMotionPulse = useCallback(() => {
    setIsFloorTrackMoving(true);

    if (floorMotionTimeoutRef.current) {
      clearTimeout(floorMotionTimeoutRef.current);
    }

    floorMotionTimeoutRef.current = setTimeout(() => {
      setIsFloorTrackMoving(false);
      floorMotionTimeoutRef.current = null;
    }, 10000);
  }, []);

  const toggleEnergyPanel = useCallback(() => {
    triggerFloorTrackMotionPulse();

    if (showEnergyPanel) {
      setShowEnergyPanel(false);
      return;
    }

    setIsEnergyPanelMounted(true);
    requestAnimationFrame(() => setShowEnergyPanel(true));
  }, [showEnergyPanel, triggerFloorTrackMotionPulse]);

  useEffect(() => {
    if (showEnergyPanel) {
      return;
    }

    const hideEnergyPanelTimer = setTimeout(() => setIsEnergyPanelMounted(false), 650);
    return () => clearTimeout(hideEnergyPanelTimer);
  }, [showEnergyPanel]);

  useEffect(() => {
    // Background sound disabled per request.
    // const audio = new Audio('/play2.wav');
    // audio.loop = true;
    // audio.preload = 'auto';
    // audio.volume = 0;
    // backgroundAudioRef.current = audio;
    //
    // const startBackgroundAudio = () => {
    //   if (backgroundAudioHasStartedRef.current && !audio.paused) {
    //     return;
    //   }
    //
    //   const playPromise = audio.play();
    //   if (!playPromise) {
    //     backgroundAudioHasStartedRef.current = true;
    //     fadeBackgroundAudioTo(audio, 1);
    //     return;
    //   }
    //
    //   playPromise
    //     .then(() => {
    //       backgroundAudioHasStartedRef.current = true;
    //       fadeBackgroundAudioTo(audio, 1);
    //     })
    //     .catch((error) => {
    //       const message = error instanceof Error ? error.message : 'Unknown audio.play() failure';
    //       console.warn('[IntroPage] Failed to start background audio playback:', message);
    //     });
    // };
    //
    // window.addEventListener('pointerdown', startBackgroundAudio, { capture: true });
    //
    // return () => {
    //   window.removeEventListener('pointerdown', startBackgroundAudio, { capture: true });
    //   cancelBackgroundAudioFade();
    //   fadeBackgroundAudioTo(audio, 0, { stopWhenSilent: true });
    //   backgroundAudioRef.current = null;
    // };
  }, [cancelBackgroundAudioFade, fadeBackgroundAudioTo]);

  const targetMouth = useRef({ open: 0, widthOffset: 0, browLift: 0, pout: 0, smile: 0 });
  const currentMouth = useRef({ open: 0, widthOffset: 0, browLift: 0, pout: 0, smile: 0 });
  const lastRenderedMouth = useRef({ open: 0, widthOffset: 0, browLift: 0, pout: 0, smile: 0 });

  useEffect(() => {
    setBrowType(Math.random() > 0.5 ? 'straight' : 'curved');
    setPalette(Math.random() > 0.5 ? 'alt' : 'default');
  }, []);

  useEffect(() => {
    if (isMotionPaused) return;

    const handleMouseMove = (e: MouseEvent) => {
      setMousePos({ x: e.clientX, y: e.clientY });
    };
    window.addEventListener('mousemove', handleMouseMove);
    return () => window.removeEventListener('mousemove', handleMouseMove);
  }, [isMotionPaused]);

  useEffect(() => () => {
    if (floorMotionTimeoutRef.current) {
      clearTimeout(floorMotionTimeoutRef.current);
    }
  }, []);

  useEffect(() => {
    isPoutingRef.current = isPouting;
  }, [isPouting]);
  useEffect(() => {
    isSmilingRef.current = isSmiling;
  }, [isSmiling]);

  useEffect(() => {
    if (isMotionPaused) return;

    let rafId: number;
    const loop = () => {
      targetMouth.current.open = 0;
      targetMouth.current.widthOffset = 0;
      targetMouth.current.browLift = 0;

      targetMouth.current.pout = isPoutingRef.current ? 1 : 0;
      targetMouth.current.smile = isSmilingRef.current ? 1 : 0;

      const attack = 0.75;
      const decay = 0.45;
      const speed = targetMouth.current.open > currentMouth.current.open ? attack : decay;
      const browSpeed = targetMouth.current.browLift > currentMouth.current.browLift ? 0.15 : 0.05;

      currentMouth.current.open += (targetMouth.current.open - currentMouth.current.open) * speed;
      currentMouth.current.widthOffset += (targetMouth.current.widthOffset - currentMouth.current.widthOffset) * 0.5;
      currentMouth.current.browLift += (targetMouth.current.browLift - currentMouth.current.browLift) * browSpeed;
      currentMouth.current.pout += (targetMouth.current.pout - currentMouth.current.pout) * 0.08;
      currentMouth.current.smile += (targetMouth.current.smile - currentMouth.current.smile) * 0.08;

      const eps = 0.001;
      if (Math.abs(targetMouth.current.open - currentMouth.current.open) < eps) currentMouth.current.open = targetMouth.current.open;
      if (Math.abs(targetMouth.current.widthOffset - currentMouth.current.widthOffset) < eps) currentMouth.current.widthOffset = targetMouth.current.widthOffset;
      if (Math.abs(targetMouth.current.browLift - currentMouth.current.browLift) < eps) currentMouth.current.browLift = targetMouth.current.browLift;
      if (Math.abs(targetMouth.current.pout - currentMouth.current.pout) < eps) currentMouth.current.pout = targetMouth.current.pout;
      if (Math.abs(targetMouth.current.smile - currentMouth.current.smile) < eps) currentMouth.current.smile = targetMouth.current.smile;

      const curr = currentMouth.current;
      const last = lastRenderedMouth.current;

      if (
        last.open !== curr.open ||
        last.widthOffset !== curr.widthOffset ||
        last.browLift !== curr.browLift ||
        last.pout !== curr.pout ||
        last.smile !== curr.smile
      ) {
        setMouthShape({ ...curr });
        lastRenderedMouth.current = { ...curr };
      }

      rafId = requestAnimationFrame(loop);
    };

    rafId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(rafId);
  }, [isMotionPaused]);

  useEffect(() => {
    if (isMotionPaused) return;

    let blinkTimeoutId: NodeJS.Timeout | null = null;
    let endBlinkTimeoutId: NodeJS.Timeout | null = null;
    let isCancelled = false;

    const blink = () => {
      if (isCancelled) return;
      setIsBlinking(true);
      endBlinkTimeoutId = setTimeout(() => setIsBlinking(false), 150);
      const nextBlink = Math.random() * 3500 + 2500;
      blinkTimeoutId = setTimeout(blink, nextBlink);
    };
    blinkTimeoutId = setTimeout(blink, 2000);
    return () => {
      isCancelled = true;
      if (blinkTimeoutId) clearTimeout(blinkTimeoutId);
      if (endBlinkTimeoutId) clearTimeout(endBlinkTimeoutId);
    };
  }, [isMotionPaused]);

  useEffect(() => {
    if (isMotionPaused) return;

    let poutTimeoutId: NodeJS.Timeout | null = null;
    let endPoutTimeoutId: NodeJS.Timeout | null = null;
    let isCancelled = false;

    const pout = () => {
      if (isCancelled) return;
      if (!isSpeaking) {
        setIsPouting(true);
        endPoutTimeoutId = setTimeout(() => setIsPouting(false), 2000 + Math.random() * 2000);
      }
      const nextPout = Math.random() * 8000 + 5000;
      poutTimeoutId = setTimeout(pout, nextPout);
    };
    poutTimeoutId = setTimeout(pout, 6000);
    return () => {
      isCancelled = true;
      if (poutTimeoutId) clearTimeout(poutTimeoutId);
      if (endPoutTimeoutId) clearTimeout(endPoutTimeoutId);
    };
  }, [isSpeaking, isMotionPaused]);

  useEffect(() => {
    if (isMotionPaused) return;

    let timeoutId: NodeJS.Timeout;
    const triggerSaccade = () => {
      setSaccadeOffset({
        x: (Math.random() - 0.5) * 5,
        y: (Math.random() - 0.5) * 5,
      });
      const nextTime = Math.random() * 800 + 400;
      timeoutId = setTimeout(triggerSaccade, nextTime);
    };
    triggerSaccade();
    return () => clearTimeout(timeoutId);
  }, [isMotionPaused]);

  useEffect(() => {
    if (loadStage < 2) return;
    const stopFloorTimer = setTimeout(() => setIsFloorTrackMoving(false), 5000);
    return () => clearTimeout(stopFloorTimer);
  }, [loadStage]);

  useEffect(() => {
    const showCornerSvgsTimer = setTimeout(() => setAreCornerSvgsVisible(true), checkerboardZoomDurationMs);
    return () => clearTimeout(showCornerSvgsTimer);
  }, [checkerboardZoomDurationMs]);

  useEffect(() => {
    const checkerboardStopTimer = setTimeout(() => setIsCheckerboardAnimationStopped(true), 20000);
    return () => clearTimeout(checkerboardStopTimer);
  }, []);

  useEffect(() => {
    if (!areCornerSvgsVisible) return;

    const clockwiseOrder = [0, 1, 3, 2];
    const timeouts: NodeJS.Timeout[] = [];
    const titleRevealDelayMs = 520;
    const tooltipStartAfterTitleMs = 900;
    const tooltipVisibleMs = 560;
    const tooltipStepMs = 920;

    const titleTimer = setTimeout(() => setIsTitleVisible(true), titleRevealDelayMs);
    const tooltipSequenceStartMs = titleRevealDelayMs + tooltipStartAfterTitleMs;
    clockwiseOrder.forEach((tooltipIndex, step) => {
      const revealAt = tooltipSequenceStartMs + step * tooltipStepMs;
      timeouts.push(setTimeout(() => setActiveTooltipIndex(tooltipIndex), revealAt));
      timeouts.push(setTimeout(() => {
        setActiveTooltipIndex((current) => (current === tooltipIndex ? null : current));
      }, revealAt + tooltipVisibleMs));
    });

    return () => {
      timeouts.forEach((timer) => clearTimeout(timer));
      clearTimeout(titleTimer);
      setActiveTooltipIndex(null);
    };
  }, [areCornerSvgsVisible]);


  const poutAmount = mouthShape.pout || 0;
  const smileAmount = mouthShape.smile || 0;

  const effectiveWidthOffset = mouthShape.widthOffset - poutAmount * 40 + smileAmount * 25;
  const lx = 20 - effectiveWidthOffset;
  const rx = 260 + effectiveWidthOffset;

  const cx1 = lx + 60;
  const cx2 = rx - 60;
  const meetY = 80;
  const cornerY = meetY - smileAmount * 25;

  const poutLipAdjust = poutAmount * 12;
  const ulTopY1 = 15 - poutLipAdjust * 0.5 - smileAmount * 10;
  const ulTopY2 = 25 - poutLipAdjust - smileAmount * 8;
  const ulMidY = 45 - poutLipAdjust - smileAmount * 5;

  const upperMouthEdge = meetY - mouthShape.open * 6 - poutLipAdjust * 0.5 - smileAmount * 10;
  const jawDrop = mouthShape.open * 75;
  const llTopY = meetY + jawDrop + poutLipAdjust * 0.3 - smileAmount * 10;
  const llBotY = 155 + jawDrop + poutLipAdjust - smileAmount * 20;
  const isStraight = browType === 'straight';
  const isAlt = palette === 'alt';
  const isBlueLipVariant = isStraight && isAlt;

  let lipFillMain = '#D8B4E2';
  let lipStrokeMain = '#ef4444';

  if (isBlueLipVariant) {
    lipFillMain = '#93C5FD';
    lipStrokeMain = '#22c55e';
  } else if (!isStraight && isAlt) {
    lipFillMain = '#ffdc58';
    lipStrokeMain = '#ef4444';
  }


  return (
    <div
      className={`min-h-screen w-full bg-[#000000] overflow-hidden cursor-auto relative ${isMotionPaused ? 'animation-paused' : ''}`}
    >
      {/*
      <button
        type="button"
        onClick={() => setIsEnglishSelected((current) => !current)}
        className="absolute top-4 right-4 z-[110] rounded border border-[#ffdc59]/60 px-2.5 py-1 font-google-sans-code text-[10px] uppercase tracking-wide text-[#ffdc59] transition-colors hover:bg-[#ffdc59]/10"
        aria-label="Toggle language between English and Pidgin"
      >
        {isEnglishSelected ? 'English' : 'Pidgin'}
      </button>
      */}
      <div
        className="min-h-screen w-full flex flex-col items-center justify-center relative"
    >
      <div className="absolute top-[50%] left-0 w-full h-[50%] overflow-hidden pointer-events-none z-0" style={{ perspective: '1000px', opacity: showWelcomeScreen ? 0.55 : 1, transition: 'opacity 1.6s ease-in-out' }}>
        <div
          className="absolute top-0 left-[-100%] w-[300%] h-[300%] intro-floor-track"
          style={{
            backgroundColor: '#000000',
            backgroundImage: `
              linear-gradient(45deg, #d92526 25%, transparent 25%, transparent 75%, #d92526 75%, #d92526),
              linear-gradient(45deg, #d92526 25%, transparent 25%, transparent 75%, #d92526 75%, #d92526)
            `,
            backgroundSize: '56px 56px',
            backgroundPosition: '0 0, 28px 28px',
            transformOrigin: 'top center',
            transform: 'rotateX(75deg) scale(0.78, 0.82)',
            willChange: 'transform',
            animationPlayState: isAnimationPaused || isCheckerboardAnimationStopped
              ? 'paused, paused'
              : isFloorTrackMoving
                ? 'running, running'
                : 'running, paused',
          }}
        />
        <div className="absolute top-0 left-0 w-full h-20 bg-gradient-to-b from-[#000000] to-transparent" />
      </div>

      {/* Corner SVG controls temporarily hidden.
      <div className="absolute inset-0 pointer-events-none z-[96]" style={{ opacity: loadStage >= 2 && areCornerSvgsVisible ? 0.9 : 0, transition: 'opacity 900ms ease-in-out' }}>
        {[
          { className: 'top-4 left-4', transform: 'rotate(0deg)', tooltip: '2024 AD', tooltipPosition: 'below' },
          { className: 'top-4 right-4', transform: 'rotate(90deg)', tooltip: 'pause animation', tooltipPosition: 'below' },
          { className: 'bottom-4 left-4', transform: 'rotate(-90deg)', tooltip: 'Open Assets', tooltipPosition: 'above' },
          { className: 'bottom-4 right-4', transform: 'rotate(180deg)', tooltip: 'AI Energy', tooltipPosition: 'above' },
        ].map((corner, index) => (
          <button
            type="button"
            key={corner.className}
            onClick={() => {
              if (corner.className === 'top-4 right-4') {
                setIsAnimationPaused((current) => !current);
              }
              if (corner.className === 'bottom-4 left-4') {
                setIsGoogleIconVisible((current) => !current);
              }
              if (corner.className === 'bottom-4 right-4') {
                toggleEnergyPanel();
              }
            }}
            onPointerDown={() => setPressedCornerIndex(index)}
            onPointerUp={() => setPressedCornerIndex(null)}
            onPointerCancel={() => setPressedCornerIndex(null)}
            onPointerLeave={() => setPressedCornerIndex((current) => (current === index ? null : current))}
            className={`group absolute ${corner.className} w-36 h-36 md:w-44 md:h-44 ${corner.tooltip ? 'pointer-events-auto cursor-pointer' : ''}`}
            aria-label={corner.tooltip}
          >
            <div
              className="w-full h-full"
              style={{
                transform: corner.transform,
                transformOrigin: 'center',
                transition: 'transform 130ms ease, filter 130ms ease',
                filter: pressedCornerIndex === index
                  ? 'drop-shadow(0 0 4px rgba(0,150,255,0.45)) brightness(0.88)'
                  : 'drop-shadow(0 0 10px rgba(0,150,255,0.7))',
              }}
            >
              <div
                className="w-full h-full emblem-spin"
                style={{
                  backgroundColor: '#0096FF',
                  WebkitMaskImage: "url('/ebeame.svg')",
                  maskImage: "url('/ebeame.svg')",
                  WebkitMaskSize: 'contain',
                  maskSize: 'contain',
                  WebkitMaskRepeat: 'no-repeat',
                  maskRepeat: 'no-repeat',
                  WebkitMaskPosition: 'center',
                  maskPosition: 'center',
                  transform: pressedCornerIndex === index ? 'scale(0.94)' : 'scale(1)',
                  transition: 'transform 130ms ease',
                }}
              />
            </div>
            {corner.tooltip && (
              <span
                className={`pointer-events-none absolute left-1/2 -translate-x-1/2 whitespace-nowrap rounded px-2 py-1 font-google-sans-code text-[10px] uppercase tracking-wide text-[#0096ff] transition-opacity duration-700 ${
                  activeTooltipIndex === index ? 'opacity-100' : 'opacity-0'
                } group-hover:opacity-100 ${
                  corner.tooltipPosition === 'below' ? 'top-full mt-2' : 'top-0 -translate-y-full'
                }`}
              >
                {corner.className === 'top-4 right-4'
                  ? (isAnimationPaused ? 'resume animation' : 'pause animation')
                  : corner.tooltip}
              </span>
            )}
          </button>
        ))}
      </div>
      */}
      {isEnergyPanelMounted && (
        <div
          className="absolute bottom-44 right-5 z-[99] w-[280px] border border-[#ffdc59]/25 p-4 text-[10px] font-google-sans-code uppercase tracking-wide text-[#ffdc59] backdrop-blur-sm"
          style={{
            opacity: showEnergyPanel ? 1 : 0,
            transform: showEnergyPanel ? 'translateY(0) scale(1)' : 'translateY(10px) scale(0.98)',
            transition: 'opacity 650ms cubic-bezier(0.22, 1, 0.36, 1), transform 650ms cubic-bezier(0.22, 1, 0.36, 1)',
            willChange: 'opacity, transform',
            pointerEvents: showEnergyPanel ? 'auto' : 'none',
          }}
        >
          <div className="mb-3 text-[#ffe88f]">AI Energy</div>
          <div className="grid grid-cols-2 border border-[#ffdc59]/25">
            {AI_ENERGY_SUMMARY.map((item) => (
              <React.Fragment key={item.label}>
                <div className="border-r border-b border-[#ffdc59]/25 px-2 py-1.5">{item.label}</div>
                <div className="border-b border-[#ffdc59]/25 px-2 py-1.5 text-right text-[#ffe88f]">{item.value}</div>
              </React.Fragment>
            ))}
          </div>
        </div>
      )}

            <div
        className="relative z-[40] w-full overflow-visible flex items-center justify-center"
        style={{
          opacity: 1,
          transition: 'opacity 900ms ease',
        }}
      >
        <Baddie isMotionPaused={isMotionPaused} isApplicatorToggleVisible={isGoogleIconVisible} autoStartPrologue={autoStartPrologue} />
      </div>

      <style>{`
          @keyframes introFloorTrackIn {
            0% {
              transform: rotateX(75deg) translateY(0) scale(0.64, 0.66);
            }
            100% {
              transform: rotateX(75deg) translateY(0) scale(0.78, 0.82);
            }
          }
          @keyframes floorTrackDrift {
            0% {
              transform: rotateX(75deg) translateY(0) scale(0.78, 0.82);
            }
            100% {
              transform: rotateX(75deg) translateY(24px) scale(0.84, 0.88);
            }
          }
          @keyframes swing {
            0% { transform: rotate(-5deg); }
            50% { transform: rotate(5deg); }
            100% { transform: rotate(-5deg); }
          }
          @keyframes emblemSpin {
            from { transform: rotate(0deg); }
            to { transform: rotate(360deg); }
          }
          @keyframes hypnoSpin {
            0% { transform: rotate(0deg); }
            100% { transform: rotate(360deg); }
          }
          .swing-anim {
            animation: swing 3.5s ease-in-out infinite;
            transform-origin: 50% 10px;
          }
          .swing-anim-delayed {
            animation: swing 4.2s ease-in-out infinite reverse;
            transform-origin: 50% 10px;
          }
          .emblem-spin {
            animation: emblemSpin 30s linear infinite;
            transform-origin: center;
            will-change: transform;
            backface-visibility: hidden;
          }
          .intro-floor-track {
            animation:
              introFloorTrackIn 7.2s cubic-bezier(0.22, 0.61, 0.36, 1) both,
              floorTrackDrift 6s ease-in-out 7.2s infinite alternate;
          }
          .animation-paused * {
            animation-play-state: paused !important;
          }
        `}</style>

      <div
        className="absolute inset-0 pointer-events-none z-[95]"
        style={{
          boxShadow: 'inset 0 0 130px 36px rgba(0, 0, 0, 0.95), inset 0 220px 220px -140px rgba(0, 0, 0, 0.98)',
        }}
      />
      <div
        className="absolute inset-0 pointer-events-none z-[94]"
        style={{ boxShadow: 'inset 0 0 180px 42px rgba(0, 0, 0, 0.9)' }}
      />
      </div>
    </div>
  );
}
