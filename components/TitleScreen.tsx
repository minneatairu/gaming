'use client';

import { useMemo, useState } from 'react';

export type TitleShadowDirection = { x: number; y: number };

type TitleScreenProps = {
  isVisible?: boolean;
  isTitleVisible?: boolean;
  isStartVisible?: boolean;
  onStart: () => void;
  primaryColor: string;
  shadowColor: string;
  shadowDirection: TitleShadowDirection;
  subtitle?: string;
};

export default function TitleScreen({
  isVisible = true,
  isTitleVisible = true,
  isStartVisible = true,
  onStart,
  primaryColor,
  shadowColor,
  shadowDirection,
  subtitle = 'A real-time comic by Minne Atairu',
}: TitleScreenProps) {
  const [buttonState, setButtonState] = useState<'idle' | 'hover' | 'active'>('idle');

  const titleShadow = useMemo(() => {
    const layers = Array.from({ length: 40 }, (_, index) => {
      const depth = index + 1;
      return `${(depth * shadowDirection.x).toFixed(1)}px ${(depth * shadowDirection.y).toFixed(1)}px 0 ${shadowColor}`;
    });
    layers.push(
      `${(50 * shadowDirection.x).toFixed(1)}px ${(50 * shadowDirection.y).toFixed(1)}px 60px rgba(0,0,0,0.8)`,
    );
    return layers.join(', ');
  }, [shadowColor, shadowDirection]);

  const buttonStyles = useMemo(() => {
    let depth = 15;
    let translateX = 0;
    let translateY = 0;

    if (buttonState === 'hover') {
      depth = 18;
      translateX = -3 * shadowDirection.x;
      translateY = -3 * shadowDirection.y;
    } else if (buttonState === 'active') {
      depth = 4;
      translateX = 11 * shadowDirection.x;
      translateY = 11 * shadowDirection.y;
    }

    const layers = Array.from({ length: depth }, (_, index) => {
      const layerDepth = index + 1;
      return `${(layerDepth * shadowDirection.x).toFixed(1)}px ${(layerDepth * shadowDirection.y).toFixed(1)}px 0 ${shadowColor}`;
    });
    layers.push(
      `${(depth + 10) * shadowDirection.x}px ${(depth + 10) * shadowDirection.y}px 40px rgba(0,0,0,0.8)`,
    );

    return {
      boxShadow: layers.join(', '),
      transform: `translate(${translateX}px, ${translateY}px) rotate(-4deg)`,
    };
  }, [buttonState, shadowColor, shadowDirection]);

  return (
    <div
      className={`fixed inset-0 z-[1000] flex items-center justify-center transition-opacity duration-1000 ${isVisible ? 'pointer-events-auto' : 'pointer-events-none'}`}
      style={{ opacity: isVisible ? 1 : 0 }}
    >
      <div
        className="flex flex-col items-center justify-center transition-all duration-1000"
        style={{
          opacity: isTitleVisible ? 1 : 0,
          transform: isTitleVisible ? 'scale(1)' : 'scale(0.85)',
        }}
      >
        <div className="flex flex-col items-end">
          <h1
            className="relative z-10 text-center text-[7rem] font-black uppercase italic leading-[0.85] transition-all duration-1000 ease-out md:text-[12rem] lg:text-[14rem]"
            style={{
              color: primaryColor,
              fontFamily: "'MuseoModerno', sans-serif",
              WebkitTextStroke: '2px #000000',
              transform: isTitleVisible ? 'rotate(-4deg) scale(1)' : 'rotate(0deg) scale(0.8)',
              textShadow: isTitleVisible ? titleShadow : '0 0 0 transparent',
            }}
          >
            VENUS<br />OF<br />BENIN
          </h1>

          <h2
            className="relative z-10 -mt-2 text-right text-xl font-black italic transition-all duration-1000 ease-out md:-mt-6 md:text-3xl"
            style={{
              color: primaryColor,
              fontFamily: "'MuseoModerno', sans-serif",
              WebkitTextStroke: '1px #000000',
              transform: isTitleVisible
                ? 'translateY(0) rotate(-4deg) scale(1)'
                : 'translateY(-20px) rotate(0deg) scale(0.8)',
              opacity: isTitleVisible ? 1 : 0,
              textShadow: `3px 3px 0px ${shadowColor}, 6px 6px 15px rgba(0,0,0,0.5)`,
              letterSpacing: '0.02em',
            }}
          >
            {subtitle}
          </h2>
        </div>

        <div
          className="relative z-20 mt-32 transition-all duration-1000 md:mt-40"
          style={{
            opacity: isStartVisible ? 1 : 0,
            transform: isStartVisible ? 'translateY(0)' : 'translateY(20px)',
            pointerEvents: isStartVisible ? 'auto' : 'none',
          }}
        >
          <button
            type="button"
            onClick={onStart}
            onMouseEnter={() => setButtonState('hover')}
            onMouseLeave={() => setButtonState('idle')}
            onMouseDown={() => setButtonState('active')}
            onMouseUp={() => setButtonState('hover')}
            className="flex h-32 w-32 items-center justify-center rounded-full border-4 bg-black text-2xl font-black italic tracking-wider text-transparent transition-all duration-200 md:h-36 md:w-36 md:text-3xl"
            style={{
              color: primaryColor,
              fontFamily: "'MuseoModerno', sans-serif",
              WebkitTextStroke: `1px ${primaryColor}`,
              borderColor: primaryColor,
              ...buttonStyles,
            }}
          >
            <span className="title-screen-start-text">start</span>
          </button>
        </div>
      </div>

      <style jsx>{`
        .title-screen-start-text {
          animation: title-screen-text-blink 3.5s infinite ease-in-out;
        }

        @keyframes title-screen-text-blink {
          0%, 100% {
            opacity: 0.3;
            filter: drop-shadow(0 0 2px rgba(254, 217, 89, 0.1));
          }
          50% {
            opacity: 1;
            filter: drop-shadow(0 0 12px rgba(254, 217, 89, 0.8)) drop-shadow(0 0 25px rgba(254, 217, 89, 0.5));
          }
        }
      `}</style>
    </div>
  );
}
