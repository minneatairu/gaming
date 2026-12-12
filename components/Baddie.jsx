'use client';

import React, { useState, useEffect, useRef, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import { selectTitleTheme, TITLE_THEME_STORAGE_KEY } from '@/lib/title-theme';
import Starfield from '@/components/Starfield';
import TitleScreen from '@/components/TitleScreen';

const GlitchParticleSystem = ({ active }) => {
  const [streaks, setStreaks] = useState([]);

  useEffect(() => {
    if (!active) return;
    // Generate a field of fast-moving horizontal light streaks
    const generated = Array.from({length: 45}).map((_, i) => ({
      id: i,
      top: `${Math.random() * 100}%`,
      left: `${Math.random() * 100}%`,
      width: `${Math.random() * 150 + 50}px`,
      height: `${Math.random() * 3 + 1}px`,
      duration: `${Math.random() * 0.4 + 0.15}s`,
      delay: `${Math.random() * 0.5}s`,
    }));
    setStreaks(generated);
  }, [active]);

  if (!active) return null;

  return (
    <div className="absolute inset-0 z-[600] pointer-events-none overflow-hidden mix-blend-screen scale-[1.2]">
      {streaks.map(s => (
        <div 
          key={s.id} 
          className="absolute bg-white"
          style={{
            top: s.top,
            left: s.left,
            width: s.width,
            height: s.height,
            boxShadow: '0 0 10px 3px rgba(255,255,255,0.9)',
            animation: `streakMove ${s.duration} linear infinite`,
            animationDelay: s.delay,
            opacity: 0
          }}
        />
      ))}
    </div>
  );
};

const MoneyParticleSystem = ({ active }) => {
  const containerRef = useRef(null);
  const ratioRef = useRef(0.5);

  useEffect(() => {
    if (!active || !containerRef.current) return;

    const container = containerRef.current;
    let spawnTimer;
    let isSpawning = true;
    const startTime = Date.now();

    // Randomly choose currency bias for this specific rain session
    const balanceRoll = Math.random();
    if (balanceRoll < 0.33) {
      ratioRef.current = 0.85; // 85% Naira, 15% Dollars
    } else if (balanceRoll < 0.66) {
      ratioRef.current = 0.15; // 15% Naira, 85% Dollars
    } else {
      ratioRef.current = 0.5;  // 50/50 Balanced mix
    }

    const spawnParticle = () => {
      if (!isSpawning) return;
      
      const elapsed = Date.now() - startTime;
      if (elapsed >= 30000) { // Stop spawning after 30 seconds
        isSpawning = false;
        return;
      }

      // Direct DOM manipulation for maximum performance and zero React state lag
      const isNaira = Math.random() < ratioRef.current;
      const p = document.createElement('div');
      
      const size = Math.random() * 40 + 25; // 25px to 65px
      const duration = Math.random() * 2 + 2.5; // 2.5s to 4.5s fall duration (faster fall)
      const left = Math.random() * 100;
      const rotationDir = Math.random() > 0.5 ? 1 : -1;
      const animName = rotationDir > 0 ? 'fallTextRight' : 'fallTextLeft';
      
      p.className = 'absolute text-[#4ade80] font-black';
      p.style.fontFamily = "'MuseoModerno', sans-serif";
      p.style.left = `${left}vw`;
      p.style.top = '-80px';
      p.style.fontSize = `${size}px`;
      p.style.WebkitTextStroke = '2px black';
      p.style.textShadow = '3px 3px 0px rgba(0,0,0,0.8)';
      p.style.animation = `${animName} ${duration}s linear forwards`;
      p.innerText = isNaira ? '₦' : '$';

      container.appendChild(p);

      // Clean up the DOM node after it falls to prevent memory leaks
      setTimeout(() => {
        if (container.contains(p)) {
          container.removeChild(p);
        }
      }, duration * 1000);

      // Taper off logic: moderate stream (80ms), slowing down in the last 2 seconds
      let nextDelay = 80;
      if (elapsed > 28000) {
        const fadeProgress = (elapsed - 28000) / 2000;
        // Progressively increases delay between spawns as it reaches the end
        nextDelay = 80 + (fadeProgress * 1000); 
      }

      spawnTimer = setTimeout(spawnParticle, nextDelay);
    };

    spawnParticle();

    return () => {
      isSpawning = false;
      clearTimeout(spawnTimer);
      // Instantly clear out all particles when the event finishes/unmounts
      container.innerHTML = ''; 
    };
  }, [active]);

  return <div ref={containerRef} className="fixed inset-0 pointer-events-none z-[100] overflow-hidden" />;
};

const SleepParticleSystem = ({ isAsleep }) => {
  const [zs, setZs] = useState([]);

  useEffect(() => {
    if (!isAsleep) return;

    // Decide which side the Zs will come from once per sleep session
    const isRightSide = Math.random() > 0.5;
    const baseLeft = isRightSide ? 240 : -40; // Base coordinates relative to mouth SVG
    
    // Decide the color for this ENTIRE sleep session (no mixing!)
    const sessionColor = Math.random() > 0.5 ? '#fed959' : '#10b981';

    const interval = setInterval(() => {
      const id = Date.now() + Math.random();

      const newZ = {
        id,
        left: baseLeft + (Math.random() - 0.5) * 60, // random start X position around the base
        fontSize: Math.random() * 24 + 16, // random size between 16px and 40px
        duration: Math.random() * 2 + 3, // animation duration between 3s and 5s
        color: sessionColor
      };

      setZs(prev => [...prev, newZ]);

      // Remove the Z after its animation finishes
      setTimeout(() => {
        setZs(prev => prev.filter(z => z.id !== id));
      }, newZ.duration * 1000);
    }, 800); // spawn a new Z every 800ms

    return () => clearInterval(interval);
  }, [isAsleep]);

  return (
    <div className="absolute top-[70px] left-0 pointer-events-none z-50">
      {zs.map(z => (
        <div
          key={z.id}
          className="absolute font-black opacity-0"
          style={{
            color: z.color,
            fontFamily: "'MuseoModerno', sans-serif",
            left: `${z.left}px`,
            fontSize: `${z.fontSize}px`,
            animation: `floatZ ${z.duration}s ease-in-out forwards`,
            WebkitTextStroke: '1px black',
            textShadow: '2px 2px 0px #000'
          }}
        >
          Z
        </div>
      ))}
    </div>
  );
};

const ThoughtBubble = ({ text, isVisible, side = 'right', videoPosition = 'right', isEmphasized = false, isVideo = false, videoSrc = "", videoOffset = { x: 0, y: 0 }, isCaption = false, isVideoMuted = true, isFullscreenVideo = false }) => {
  const iframeRef = useRef(null);

  useEffect(() => {
    // Seamlessly tell the YouTube player to mute/unmute via postMessage without reloading the iframe
    if (iframeRef.current && iframeRef.current.contentWindow) {
      iframeRef.current.contentWindow.postMessage(JSON.stringify({
        event: 'command',
        func: isVideoMuted ? 'mute' : 'unMute',
        args: []
      }), '*');
    }
  }, [isVideoMuted]);

  let dynamicStyles = {};

  if (isVideo) {
    if (videoPosition === 'left') { dynamicStyles = { top: '-250px', left: '-380px' }; }
    else if (videoPosition === 'right') { dynamicStyles = { top: '-250px', right: '-380px' }; }
    else if (videoPosition === 'top') { dynamicStyles = { top: '-420px', left: '170px' }; } 
    else if (videoPosition === 'bottom') { dynamicStyles = { top: '650px', left: '170px' }; }
  } else if (isCaption) {
    // Keep the caption anchored relative to her head, entirely ignoring the video's position
    dynamicStyles = { top: '120px' };
    if (side === 'left') dynamicStyles.left = '-350px';
    else dynamicStyles.right = '-350px';
  } else {
    // Standard text thought bubble
    dynamicStyles = { top: '-80px' };
    if (side === 'left') dynamicStyles.left = '-230px';
    else dynamicStyles.right = '-230px';
  }

  // Delay the appearance of the video bubble so the laser has time to shoot out first
  const transitionDelay = (isVisible && isVideo) ? '0.7s' : '0s';

  let containerClasses = `absolute z-[400] pointer-events-none drop-shadow-[0_15px_20px_rgba(0,0,0,0.8)]`;
  let transformStyle = isVisible 
    ? `translate(${isVideo ? videoOffset.x : 0}px, ${isVideo ? videoOffset.y : 0}px) scale(1)` 
    : `translate(${isVideo ? videoOffset.x : 0}px, ${(isVideo ? videoOffset.y : 0) + 20}px) scale(0.85)`;

  // Jumpcut the caption to the center-bottom of the screen if fullscreen is active
  if (isCaption && isFullscreenVideo) {
    containerClasses = `fixed bottom-[10%] left-1/2 z-[10000] pointer-events-none drop-shadow-[0_15px_20px_rgba(0,0,0,0.8)]`;
    transformStyle = isVisible ? 'translateX(-50%) scale(1.5)' : 'translateX(-50%) scale(0.85) translateY(20px)';
    dynamicStyles = {}; // Clear absolute positioning logic when fixed
  }

  const transitionStyle = isFullscreenVideo 
    ? 'opacity 0.8s ease-in-out, transform 0.8s ease-in-out' // Smooth cinematic fade
    : `opacity 0.4s ease-in-out ${transitionDelay}, transform 0.8s cubic-bezier(0.34, 1.5, 0.64, 1) ${transitionDelay}`;

  return (
    <div
      className={containerClasses}
      style={{
        ...dynamicStyles,
        opacity: isVisible ? 1 : 0,
        transition: transitionStyle,
        transform: transformStyle,
      }}
    >
      <div 
        className={`relative bg-[#f3e8be] text-[#fed959] font-black flex items-center justify-center text-center tracking-wide break-words rounded-[40px] transition duration-300 ${!isVideo ? 'border-[4px] border-black' : ''} ${isVideo ? 'w-[360px] h-[360px]' : (isCaption ? 'px-6 py-4 max-w-[320px] min-w-[160px] min-h-[60px]' : 'px-8 py-6 max-w-[480px] min-w-[160px] min-h-[100px]')} ${!isVideo && isEmphasized ? 'text-4xl scale-110 -rotate-2' : (isCaption ? 'text-xl' : 'text-2xl')}`} 
        style={{ 
          fontFamily: "'MuseoModerno', sans-serif",
          WebkitTextStroke: (isEmphasized && !isVideo) || isCaption ? '1px black' : '1px black',
          textShadow: (isEmphasized && !isVideo) || isCaption ? '2px 2px 0px #000' : '2px 2px 0px #000',
          boxShadow: isVideo ? '0 0 50px 10px #4ade80' : 'none'
        }}
      >
        {/* Background Video Wrapper - strictly clipped to border radius so it doesn't bleed out */}
        {isVideo && isVisible && (
          <div className="absolute inset-0 overflow-hidden rounded-[40px] z-0">
            <iframe
              ref={iframeRef}
              onLoad={() => {
                // Ensure correct initial state when iframe finishes loading
                if (iframeRef.current && iframeRef.current.contentWindow) {
                  iframeRef.current.contentWindow.postMessage(JSON.stringify({
                    event: 'command',
                    func: isVideoMuted ? 'mute' : 'unMute',
                    args: []
                  }), '*');
                }
              }}
              className="absolute inset-0 w-[200%] h-[120%] -left-[50%] -top-[10%] pointer-events-none grayscale" 
              src={`${videoSrc}&autoplay=1&mute=1&controls=0&modestbranding=1&enablejsapi=1`}
              title="YouTube background"
              frameBorder="0"
              allow="autoplay; encrypted-media; gyroscope; picture-in-picture"
            ></iframe>
          </div>
        )}

        {/* Text Container */}
        {!isVideo && (
          <div className="relative z-10">
            <span style={{ wordBreak: 'break-word' }}>{text}</span>
          </div>
        )}

        {/* Comic thought bubble trailing circles pointing back towards her head */}
        {!isVideo && !isFullscreenVideo && (
          <>
            {side === 'left' && (
              <>
                <div className="absolute w-8 h-8 bg-[#f3e8be] rounded-full border-[4px] border-black bottom-[-10px] right-[30px] z-20"></div>
                <div className="absolute w-5 h-5 bg-[#f3e8be] rounded-full border-[4px] border-black bottom-[-30px] right-[15px] z-20"></div>
                <div className="absolute w-3 h-3 bg-[#f3e8be] rounded-full border-[4px] border-black bottom-[-45px] right-[0px] z-20"></div>
              </>
            )}
            {side === 'right' && (
              <>
                <div className="absolute w-8 h-8 bg-[#f3e8be] rounded-full border-[4px] border-black bottom-[-10px] left-[30px] z-20"></div>
                <div className="absolute w-5 h-5 bg-[#f3e8be] rounded-full border-[4px] border-black bottom-[-30px] left-[15px] z-20"></div>
                <div className="absolute w-3 h-3 bg-[#f3e8be] rounded-full border-[4px] border-black bottom-[-45px] left-[0px] z-20"></div>
              </>
            )}
            {side === 'top' && (
              <>
                <div className="absolute w-8 h-8 bg-[#f3e8be] rounded-full border-[4px] border-black bottom-[-15px] left-[100px] z-20"></div>
                <div className="absolute w-5 h-5 bg-[#f3e8be] rounded-full border-[4px] border-black bottom-[-35px] left-[115px] z-20"></div>
                <div className="absolute w-3 h-3 bg-[#f3e8be] rounded-full border-[4px] border-black bottom-[-50px] left-[130px] z-20"></div>
              </>
            )}
            {side === 'bottom' && (
              <>
                <div className="absolute w-8 h-8 bg-[#f3e8be] rounded-full border-[4px] border-black top-[-15px] left-[100px] z-20"></div>
                <div className="absolute w-5 h-5 bg-[#f3e8be] rounded-full border-[4px] border-black top-[-35px] left-[115px] z-20"></div>
                <div className="absolute w-3 h-3 bg-[#f3e8be] rounded-full border-[4px] border-black top-[-50px] left-[130px] z-20"></div>
              </>
            )}
          </>
        )}
      </div>
    </div>
  );
};

const ComicSound = ({ text, isVisible, side = 'right', fill = '#fed959', stroke = '#000000' }) => {
  const lines = text.split('\n');
  
  let sfxPos = '';
  let sfxRot = '';
  if (side === 'left') { sfxPos = 'left-[-320px] top-[0px]'; sfxRot = '-12deg'; }
  else if (side === 'right') { sfxPos = 'right-[-320px] top-[0px]'; sfxRot = '12deg'; }
  else if (side === 'top') { sfxPos = 'top-[-250px] left-[150px]'; sfxRot = '-5deg'; }
  else if (side === 'bottom') { sfxPos = 'top-[500px] left-[150px]'; sfxRot = '5deg'; }
  
  return (
    <div
      className={`absolute ${sfxPos} z-[70] transition duration-200 pointer-events-none flex flex-col items-center`}
      style={{
        opacity: isVisible ? 1 : 0,
        transform: isVisible ? `scale(1) rotate(${sfxRot})` : 'scale(0.5) rotate(0deg)',
      }}
    >
      {lines.map((line, i) => (
        <span 
          key={i}
          className="font-black text-7xl italic whitespace-nowrap" 
          style={{ 
            color: fill,
            fontFamily: "'MuseoModerno', sans-serif", 
            WebkitTextStroke: `2px ${stroke}`, 
            textShadow: '4px 4px 0px #000, 0px 8px 15px rgba(0,0,0,0.5)',
            marginTop: i > 0 ? '-10px' : '0'
          }}
        >
          {line}
        </span>
      ))}
    </div>
  );
};

const VideoCaption = ({ text, isVisible, side = 'left', isFullscreenVideo = false, scale = 1 }) => {
  let dynamicStyles = { top: '150px' }; // Removed fixed width so it tightly adapts to the text size
  if (side === 'left') dynamicStyles.left = '-380px';
  else dynamicStyles.right = '-380px';

  let containerClasses = `absolute z-[300] pointer-events-none flex items-center justify-center`;
  
  // Changed hidden state from scale(0.85)/translateY to scale(0) for an explosive POP!
  let containerTransform = isVisible
    ? `scale(1) rotate(${side === 'left' ? '-15deg' : '15deg'})`
    : `scale(0) rotate(0deg)`;

  if (isFullscreenVideo) {
    containerClasses = `fixed bottom-[10%] left-1/2 z-[8500] pointer-events-none flex items-center justify-center w-full max-w-[80vw]`;
    containerTransform = isVisible ? `translateX(-50%) scale(1.5) rotate(-12deg)` : `translateX(-50%) scale(0) rotate(0deg)`;
    dynamicStyles = {};
  }

  // Hard, high-energy comic spring animation
  const transitionStyle = isVisible
    ? 'opacity 0.1s ease-out, transform 0.5s cubic-bezier(0.34, 1.8, 0.64, 1)' // Massive overshoot bounce
    : 'opacity 0.2s ease-in, transform 0.3s ease-in';

  return (
    <div
      className={containerClasses}
      style={{
        ...dynamicStyles,
        opacity: isVisible ? 1 : 0,
        transition: transitionStyle,
        transform: containerTransform,
      }}
    >
      {/* Inner scalable wrapper tightly hugging the text */}
      <div 
        className="relative inline-flex items-center justify-center px-4 py-4 min-w-[140px]"
        style={{
          transform: `scale(${scale})`,
          transition: 'transform 0.4s cubic-bezier(0.34, 1.5, 0.64, 1)'
        }}
      >
        {/* DYNAMIC COMIC STARBURST BACKGROUND */}
        <div className="absolute inset-0 z-0 pointer-events-none transform scale-[0.85]">
          {/* preserveAspectRatio="none" lets the burst stretch to match the exact dimensions of the text block! */}
          <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="w-full h-full drop-shadow-[0_8px_12px_rgba(0,0,0,0.6)] overflow-visible">
            <path 
              d="M 50 1 Q 57 28 73 5 Q 67 33 90 14 Q 72 40 98 30 Q 76 48 99 48 Q 75 57 93 68 Q 69 66 84 86 Q 63 73 70 96 Q 55 77 52 99 Q 44 76 33 95 Q 36 70 12 88 Q 27 64 2 74 Q 23 55 1 58 Q 25 45 4 38 Q 25 35 12 18 Q 32 30 26 6 Q 40 26 38 2 Q 46 25 50 1 Z"
              fill="#4ade80"
              stroke="#000000"
              strokeWidth="0.5"
              strokeLinejoin="round"
              vectorEffect="non-scaling-stroke" 
            />
          </svg>
        </div>

        <span
          className={`font-black italic text-center relative z-10 ${isFullscreenVideo ? 'text-5xl' : 'text-4xl'}`}
          style={{
            color: '#0096FF',
            fontFamily: "'MuseoModerno', sans-serif",
            WebkitTextStroke: '1px #000000',
            textShadow: '3px 3px 0px #000, 0px 4px 8px rgba(0,0,0,0.4)',
            lineHeight: '1.2',
            whiteSpace: 'pre-line',
            display: 'inline-block',
            letterSpacing: '-0.08em' // Tightly squeezes the letters together so they slightly overlap!
          }}
        >
          {text}
        </span>
      </div>
    </div>
  );
};

const CenterComicSound = ({ text, isVisible, stroke = '#fed959' }) => {
  return (
    <div
      className="fixed inset-0 z-[300] pointer-events-none flex items-center justify-center transition-all duration-150"
      style={{
        opacity: isVisible ? 1 : 0,
        transform: isVisible ? 'scale(1) rotate(-8deg)' : 'scale(0.3) rotate(0deg)',
      }}
    >
      <span 
        className="font-black italic whitespace-nowrap uppercase" 
        style={{ 
          color: 'transparent',
          fontSize: '18rem',
          fontFamily: "'MuseoModerno', sans-serif", 
          WebkitTextStroke: `3px ${stroke}`,
          textShadow: 'none'
        }}
      >
        {text}
      </span>
    </div>
  );
};

const Eye = ({ mouseX, mouseY, isBlinking, flipLashes = false, browLift = 0, saccadeOffset = { x: 0, y: 0 }, browType = 'straight', showPupils = false, forcedLook = null, isExpanded = false, lipVariant = 'default', isAsleep = false, faceTilt = 0, isPouting = false, forceDeepSquint = false, isWinking = false, wakePulse = false, onMarkHoverStart, onMarkHoverEnd, hasExtraLashes = false, scleraIntroAnim = false, isQuietMode = false, dollarEyes = false, lipStrokeColor = '#ef4444', makeupStyle, showFlares = false }) => {
  const eyeRef = useRef(null);
  const [irisPos, setIrisPos] = useState({ x: 0, y: 0 });
  const [eyeAngle, setEyeAngle] = useState(0);
  const [isHovered, setIsHovered] = useState(false);

  useEffect(() => {
    if (!eyeRef.current) return;

    const rect = eyeRef.current.getBoundingClientRect();
    const centerX = rect.left + rect.width / 2;
    const centerY = rect.top + rect.height / 2;

    const dx = mouseX - centerX;
    const dy = mouseY - centerY;
    const distance = Math.hypot(dx, dy);
    
    const angle = Math.atan2(dy, dx) - (faceTilt * Math.PI / 180);
    setEyeAngle(angle);

    const maxRadius = 35; 
    const clampedDistance = Math.min(distance * 0.15, maxRadius);

    const moveX = Math.cos(angle) * clampedDistance;
    const moveY = Math.sin(angle) * clampedDistance;

    setIrisPos({ x: moveX, y: moveY });
  }, [mouseX, mouseY]);

  const leftNormalPath = "M 4 61 Q 160 0 236 71 Q 244 75 236 79 Q 80 140 4 69 Q -4 65 4 61";
  const leftSquintPath = "M 4 62 Q 160 20 236 72 Q 244 75 236 78 Q 80 120 4 68 Q -4 65 4 62";
  const leftPoutSquintPath = "M 4 63 Q 160 38 236 72 Q 244 75 236 78 Q 80 100 4 68 Q -4 65 4 63";
  const leftWinkPath = "M 4 66 Q 160 50 236 72 Q 244 75 236 78 Q 80 90 4 70 Q -4 68 4 66";
  const leftExpandedPath = "M 4 59 Q 150 -10 236 69 Q 244 75 236 81 Q 90 150 4 71 Q -4 65 4 59";
  const leftSleepPath = "M 4 68 Q 160 55 236 72 Q 244 75 236 76 Q 80 85 4 70 Q -4 65 4 68";
  
  const rightNormalPath = "M 236 61 Q 80 0 4 71 Q -4 75 4 79 Q 160 140 236 69 Q 244 65 236 61";
  const rightSquintPath = "M 236 62 Q 80 20 4 72 Q -4 75 4 78 Q 160 120 236 68 Q 244 65 236 62";
  const rightPoutSquintPath = "M 236 63 Q 80 38 4 72 Q -4 75 4 78 Q 160 100 236 68 Q 244 65 236 63";
  const rightWinkPath = "M 236 66 Q 80 50 4 72 Q -4 75 4 78 Q 160 90 236 70 Q 244 68 236 66";
  const rightExpandedPath = "M 236 59 Q 90 -10 4 69 Q -4 75 4 81 Q 150 150 236 71 Q 244 65 236 59";
  const rightSleepPath = "M 236 68 Q 80 55 4 72 Q -4 75 4 76 Q 160 85 236 70 Q 244 65 236 68";

  const activeIrisX = forcedLook ? forcedLook.x : (irisPos.x + saccadeOffset.x);
  const isLookingSideways = Math.abs(activeIrisX) > 20;
  const shouldSquint = isHovered || isLookingSideways || isAsleep;

  const isEffectivelyPouting = isPouting || forceDeepSquint;

  let bottomEyelinerPath;
  if (flipLashes) {
    if (isAsleep) bottomEyelinerPath = "M 4 76 Q 160 85 236 70 Q 250 58 260 50";
    else if (isExpanded) bottomEyelinerPath = "M 4 81 Q 150 150 236 71 Q 250 58 260 50";
    else if (isWinking) bottomEyelinerPath = "M 4 78 Q 160 90 236 70 Q 250 58 260 50";
    else if (isEffectivelyPouting) bottomEyelinerPath = "M 4 78 Q 160 100 236 68 Q 250 58 260 50";
    else if (shouldSquint) bottomEyelinerPath = "M 4 78 Q 160 120 236 68 Q 250 58 260 50";
    else bottomEyelinerPath = "M 4 79 Q 160 140 236 69 Q 250 58 260 50";
  } else {
    if (isAsleep) bottomEyelinerPath = "M 236 76 Q 80 85 4 70 Q -10 58 -20 50";
    else if (isExpanded) bottomEyelinerPath = "M 236 81 Q 90 150 4 71 Q -10 58 -20 50";
    else if (isWinking) bottomEyelinerPath = "M 236 78 Q 80 90 4 70 Q -10 58 -20 50";
    else if (isEffectivelyPouting) bottomEyelinerPath = "M 236 78 Q 80 100 4 68 Q -10 58 -20 50";
    else if (shouldSquint) bottomEyelinerPath = "M 236 78 Q 80 120 4 68 Q -10 58 -20 50";
    else bottomEyelinerPath = "M 236 79 Q 80 140 4 69 Q -10 58 -20 50";
  }

  let currentRawPath;
  if (flipLashes) {
    currentRawPath = isAsleep ? rightSleepPath : (isWinking ? rightWinkPath : (isExpanded ? rightExpandedPath : (isEffectivelyPouting ? rightPoutSquintPath : (shouldSquint ? rightSquintPath : rightNormalPath))));
  } else {
    currentRawPath = isAsleep ? leftSleepPath : (isWinking ? leftWinkPath : (isExpanded ? leftExpandedPath : (isEffectivelyPouting ? leftPoutSquintPath : (shouldSquint ? leftSquintPath : leftNormalPath))));
  }

  const currentClipPath = `path('${currentRawPath}')`;

  // Colors Logic
  let irisGradient = 'radial-gradient(circle at 50% 50%, #b4ff00 0%, #10b981 45%, #022c22 95%)';
  let accentColor = '#22c55e';
  let glowColor = 'rgba(34, 197, 94, 0.5)';
  let pupilColor = '#080002'; // Default black pupil

  if (lipVariant === 'red-pink-red-lashes') {
    irisGradient = 'radial-gradient(circle at 50% 50%, #e0f2fe 0%, #93c5fd 45%, #1e3a8a 95%)'; // Blue eye (matches red-pink)
    accentColor = '#ef4444'; // Red eyelashes
    glowColor = 'rgba(147, 197, 253, 0.5)'; // Blue glow
    pupilColor = '#10b981'; // Green star
  } else if (lipVariant.startsWith('red-')) {
    irisGradient = 'radial-gradient(circle at 50% 50%, #e0f2fe 0%, #93c5fd 45%, #1e3a8a 95%)';
    accentColor = '#93c5fd';
    glowColor = 'rgba(147, 197, 253, 0.5)';
    pupilColor = '#10b981'; // Green star for blue eye
  } else if (lipVariant === 'lightpink-red' || lipVariant === 'brightpink-red') {
    irisGradient = 'radial-gradient(circle at 50% 50%, #e0f2fe 0%, #93c5fd 45%, #1e3a8a 95%)';
    accentColor = '#93c5fd';
    glowColor = 'rgba(147, 197, 253, 0.5)';
    pupilColor = '#10b981'; // Emerald green star for blue eye
  } else if (lipVariant === 'default-yellow') {
    irisGradient = 'radial-gradient(circle at 50% 50%, #ffffff 0%, #ffe600 45%, #b38f00 95%)';
    accentColor = '#ffe600';
    glowColor = 'rgba(255, 230, 0, 0.5)';
    pupilColor = '#ffb7d5'; // Pastel pink star for yellow eye
  } else if (lipVariant === 'blue-green') {
    pupilColor = '#68baea'; // Match the blue star to the blue lip
  } else if (lipVariant === 'yellow-red-blue-eye') {
    irisGradient = 'radial-gradient(circle at 50% 50%, #e0f2fe 0%, #93c5fd 45%, #1e3a8a 95%)';
    accentColor = '#93c5fd';
    glowColor = 'rgba(147, 197, 253, 0.5)';
    pupilColor = '#10b981'; // Emerald green star
  } else if (lipVariant === 'blush-red-pink') {
    irisGradient = 'radial-gradient(circle at 50% 50%, #e0f2fe 0%, #7dd3fc 45%, #0284c7 95%)'; // Light blue eye
    accentColor = '#ff1493'; // Bright pink lashes
    glowColor = 'rgba(255, 20, 147, 0.5)'; // Pink glow
    pupilColor = '#10b981'; // Emerald green star
  }

  const scleraBgGlow = `radial-gradient(ellipse at center, transparent 35%, ${glowColor.replace('0.5', '0.2')} 75%, ${glowColor} 100%)`;

  let extraLashesRotation = '0deg';
  let isLidDropping = false;
  if (isBlinking) { extraLashesRotation = '30deg'; isLidDropping = true; }
  else if (isAsleep) { extraLashesRotation = '13deg'; isLidDropping = true; }
  else if (isWinking) { extraLashesRotation = '11deg'; isLidDropping = true; }
  else if (isEffectivelyPouting) { extraLashesRotation = '8deg'; isLidDropping = true; }
  else if (shouldSquint) { extraLashesRotation = '4deg'; isLidDropping = true; }

  const activeIrisY = forcedLook ? forcedLook.y : (irisPos.y + saccadeOffset.y);

  return (
    <div 
      className="relative flex items-center justify-center w-[240px] h-[140px] drop-shadow-[0_10px_30px_rgba(0,0,0,0.4)]"
      style={{ 
        transform: `rotate(${flipLashes ? '-8deg' : '8deg'})`,
        transition: 'transform 0.8s cubic-bezier(0.34, 1.8, 0.64, 1)'
      }}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
    >
      {/* EYEBROW */}
      <svg 
        className="absolute pointer-events-none z-20 overflow-visible" 
        style={{ 
          width: '380px', height: '150px', left: '-70px', top: '-150px',
          transform: `translate(${(forcedLook ? forcedLook.x : irisPos.x) * 0.25}px, ${(forcedLook ? forcedLook.y : irisPos.y) * 0.25 - browLift * 15 + (isWinking ? 8 : isEffectivelyPouting ? 12 : shouldSquint ? 3 : 0)}px) ${flipLashes ? 'scaleX(-1)' : 'scaleX(1)'}`,
          opacity: 1,
          transition: 'transform 0.1s ease-out, opacity 2s ease-in-out'
        }}
        viewBox="0 0 380 150"
      >
        <defs>
          <linearGradient id={`brow-gradient-${flipLashes ? 'right' : 'left'}`} x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#66bfff" style={{ transition: 'stop-color 1s ease' }} />
            <stop offset="50%" stopColor="#0096FF" style={{ transition: 'stop-color 1s ease' }} />
            <stop offset="100%" stopColor="#003b66" style={{ transition: 'stop-color 1s ease' }} />
          </linearGradient>
        </defs>
        
        <g>
          <path 
            d={browType === 'straight' ? "M 320 110 L 20 30" : "M 320 135 Q 160 10 20 130"} 
            fill="none" 
            stroke={`url(#brow-gradient-${flipLashes ? 'right' : 'left'})`} 
            strokeWidth="2" 
            strokeLinecap="round" 
            opacity="0.9"
          />
        </g>
          
        {/* Benin Yellow Dots */}
        <g fill="#FFDB58" opacity="0.95" style={{ filter: 'drop-shadow(0 2px 3px rgba(0,0,0,0.5))', transition: 'opacity 1s ease' }}>
          <circle cx="135" cy={browType.includes('straight') ? "74" : "63"} r="1.5" />
          <circle cx="155" cy={browType.includes('straight') ? "79" : "57"} r="1.5" />
          <circle cx="175" cy={browType.includes('straight') ? "84" : "57"} r="1.5" />
          <circle cx="195" cy={browType.includes('straight') ? "90" : "63"} r="1.5" />
        </g>

        {/* INVISIBLE HIT AREA FOR BENIN MARKS */}
        <rect 
          x="120" 
          y="30" 
          width="90" 
          height="60" 
          fill="transparent" 
          style={{ pointerEvents: 'auto', cursor: 'pointer' }}
          onMouseEnter={() => onMarkHoverStart?.(flipLashes ? 'right' : 'left')}
          onMouseLeave={() => onMarkHoverEnd?.()}
        />
      </svg>

      {/* LOWER LASHES */}
      <svg 
        className="absolute pointer-events-none z-30 overflow-visible" 
        style={{ 
          width: '260px', height: '100px', left: '-10px', bottom: '-45px',
          transform: `${flipLashes ? 'scaleX(-1)' : 'scaleX(1)'} translateY(${isAsleep ? '-28px' : isWinking ? '-22px' : isEffectivelyPouting ? '-20px' : shouldSquint ? '-10px' : '0px'})`,
          opacity: showPupils ? 1 : 0,
          transition: 'transform 0.12s cubic-bezier(0.4, 0, 0.2, 1), opacity 0.3s ease-out'
        }}
        viewBox="0 0 260 100"
      >
        <g stroke={accentColor} strokeWidth="1.2" fill="none" strokeLinecap="round" opacity="0.9" style={{ transition: 'stroke 1s ease' }}>
          <path d="M 45 10 Q 30 20 28 32" />
          <path d="M 85 18 Q 70 30 68 42" />
          <path d="M 125 22 Q 110 35 105 45" />
          <path d="M 165 18 Q 150 30 145 40" />
          <path d="M 205 10 Q 190 20 185 30" />
        </g>
      </svg>

      {/* TOP LASH */}
      <svg 
        className="absolute pointer-events-none z-30 overflow-visible" 
        style={{ 
          width: '240px', height: '140px', left: '0px', top: '0px',
          transform: `${flipLashes ? 'scaleX(-1)' : 'scaleX(1)'} translateY(${isBlinking ? '70px' : isAsleep ? '30px' : isWinking ? '25px' : isEffectivelyPouting ? '20px' : shouldSquint ? '10px' : '0px'})`,
          opacity: showPupils ? 1 : 0,
          transition: 'transform 0.12s cubic-bezier(0.4, 0, 0.2, 1), opacity 0.3s ease-out'
        }}
        viewBox="0 0 240 140"
      >
        <g stroke={accentColor} strokeWidth="1.5" fill="none" strokeLinecap="round" style={{ opacity: hasExtraLashes ? 0 : 0.9, transition: 'opacity 0.6s ease-in-out, stroke 1s ease' }}>
          <path d={browType.includes('straight') ? "M 120 35 C 95 60, 60 45, 45 0" : "M 120 35 Q 105 40 85 10"} />
        </g>
        
        {/* EXTRA LONG OUTER LASHES (Toggled via Applicator) */}
        <g
          stroke={accentColor}
          strokeWidth="1.5"
          fill="none"
          strokeLinecap="round"
          style={{
            opacity: hasExtraLashes ? 1 : 0,
            transform: hasExtraLashes ? `scale(1) rotate(${extraLashesRotation})` : 'scale(0.8) rotate(0deg)',
            transformOrigin: '103.5px 34.5px', // Perfectly pivoted from the inner root
            transition: `opacity 0.6s ease-in-out, stroke 1s ease, transform ${isLidDropping ? '0.12s cubic-bezier(0.4, 0, 0.2, 1)' : '0.6s cubic-bezier(0.34, 1.8, 0.64, 1)'}`
          }}
        >
          {/* Outer-most lash (Longest, swoops highest) */}
          <path d="M 19.5 55.2 C -10 100 -80 80 -115 -25" />
          {/* Mid-Outer lash (Long) */}
          <path d="M 49 46 C 20 85 -35 65 -65 -10" />
          {/* Mid-Inner lash (Medium) */}
          <path d="M 77 38.7 C 50 65 -5 45 -20 5" />
        </g>
      </svg>

      {/* SCLERA */}
      <div 
        ref={eyeRef}
        className={`w-[240px] h-[140px] bg-[#f3e6bd] overflow-hidden relative z-20 ${scleraIntroAnim ? 'sclera-intro-anim' : ''}`}
        style={{
          clipPath: currentClipPath,
          WebkitClipPath: currentClipPath,
          transition: 'clip-path 0.3s ease-out, -webkit-clip-path 0.3s ease-out'
        }}
      >
        {/* Dynamic Sclera Glow */}
        <div 
          className="absolute inset-0 pointer-events-none z-20"
          style={{
            boxShadow: `inset 0 0 25px 12px ${glowColor}`,
            background: scleraBgGlow,
            opacity: showPupils ? 1 : 0,
            transition: 'opacity 0.5s ease-in'
          }}
        />

        {/* IRIS AND PUPIL CONTAINER */}
        <div 
          className="absolute w-[110px] h-[110px] rounded-full shadow-[0_0_15px_rgba(0,0,0,0.6)] z-10 overflow-hidden"
          style={{
            top: 'calc(50% - 55px)',
            left: 'calc(50% - 55px)',
            transform: `translate(${forcedLook ? forcedLook.x : irisPos.x + saccadeOffset.x}px, ${forcedLook ? forcedLook.y : irisPos.y + saccadeOffset.y}px)`,
            opacity: showPupils ? 1 : 0,
            transition: forcedLook ? 'transform 0.8s cubic-bezier(0.34, 1.5, 0.64, 1), opacity 0.5s ease-in-out' : 'transform 0.1s ease-out, opacity 0.5s ease-in-out'
          }}
        >
          <div 
            className="absolute inset-0"
            style={{
              background: irisGradient,
            }}
          />
          <div className="absolute inset-0 rounded-full shadow-[inset_0_0_25px_rgba(0,0,0,0.9)] z-10 pointer-events-none"></div>
          <div className="absolute inset-0 flex items-center justify-center z-20">
            <svg viewBox="0 0 100 100" className="w-[60px] h-[60px] absolute">
              {dollarEyes ? (
                <text 
                  x="50" 
                  y="75" 
                  fontFamily="'MuseoModerno', sans-serif" 
                  fontWeight="900" 
                  fontSize="75" 
                  fill={pupilColor} 
                  stroke={pupilColor} 
                  strokeWidth="3" 
                  textAnchor="middle"
                  className="animate-pulse"
                  style={{ filter: `drop-shadow(0 0 8px ${pupilColor})` }}
                >
                  $
                </text>
              ) : (
                <path 
                  d="M 47 5 Q 50 35 95 47 Q 50 53 47 95 Q 44 53 5 47 Q 44 35 47 5 Z" 
                  fill={pupilColor} 
                  style={{ 
                    transition: 'fill 0.5s ease-in-out' 
                  }}
                />
              )}
            </svg>
          </div>
          <div className="absolute top-[20px] right-[25px] w-[22px] h-[22px] rounded-full bg-white opacity-90 blur-[1px] shadow-[0_0_10px_white] z-30"></div>
          <div className="absolute bottom-[30px] left-[25px] w-[10px] h-[10px] rounded-full bg-white opacity-80 blur-[0.5px] z-30"></div>
        </div>

        {/* EYELID (BLINK) */}
        <div 
          className="absolute top-0 left-0 w-full h-[150%] z-30 shadow-[0_15px_25px_rgba(0,0,0,0.2)]"
          style={{
            background: 'linear-gradient(to bottom, #003b66 0%, #0072c4 100%)',
            transform: isBlinking ? 'translateY(0)' : 'translateY(-105%)',
            transition: isBlinking ? 'transform 0.1s ease-in' : 'transform 0.5s cubic-bezier(0.34, 1.8, 0.64, 1)',
            borderRadius: '0 0 50% 50% / 0 0 20% 20%'
          }}
        />
      </div>

      {/* ALMOND EYE BLACK OUTLINE */}
      <svg 
        className="absolute pointer-events-none z-[25] overflow-visible" 
        style={{ 
          width: '240px', height: '140px', left: '0px', top: '0px',
          opacity: showPupils && !isAsleep ? 0.55 : 0.85, 
          transition: 'opacity 0.3s ease-out' 
        }}
        viewBox="0 0 240 140"
      >
        <path 
          d={currentRawPath} 
          fill="none" 
          stroke="#000000" 
          strokeWidth="1.5" 
          style={{ transition: 'd 0.3s ease-out' }}
        />
      </svg>

      {/* LENS FLARE FOR ZOOMED MODE (Matches reference image) */}
      <div
        className="absolute pointer-events-none z-[60] flex items-center justify-center mix-blend-screen"
        style={{
          top: '50%',
          left: '50%',
          transform: `translate(calc(-50% + ${activeIrisX}px), calc(-50% + ${activeIrisY}px)) scaleY(${isBlinking || isAsleep || isWinking ? 0 : (isEffectivelyPouting || shouldSquint ? 0.4 : 1)})`,
          transition: 'transform 0.15s ease-out, opacity 1.5s ease-in-out',
          opacity: (showFlares && showPupils && !isAsleep && !dollarEyes) ? 1 : 0
        }}
      >
        {/* Inner container with the new slow, ethereal blooming animation.
            Key forces the animation to restart exactly when showFlares becomes true! */}
        <div 
          key={`flare-anim-${showFlares}`}
          className="absolute inset-0 flex items-center justify-center"
          style={{ animation: `etherealBloom ${flipLashes ? '11s' : '8s'} infinite ease-in-out`, animationDelay: flipLashes ? '0.5s' : '0s' }}
        >
          {/* Intense horizontal optical flare */}
          <div className="absolute w-[280px] h-[6px]" style={{ background: 'radial-gradient(ellipse at center, #ffffff 0%, rgba(216,180,254,0.9) 25%, transparent 75%)', clipPath: 'polygon(0 50%, 50% 0, 100% 50%, 50% 100%)', filter: 'blur(1px)', animation: 'flareStretchH 8s infinite ease-in-out', animationDelay: flipLashes ? '0.5s' : '0s' }} />
          <div className="absolute w-[140px] h-[3px]" style={{ background: 'radial-gradient(ellipse at center, #ffffff 0%, rgba(255,255,255,0.9) 35%, transparent 80%)', clipPath: 'polygon(0 50%, 50% 0, 100% 50%, 50% 100%)', filter: 'blur(0.5px)', animation: 'flareStretchH 5s infinite ease-in-out', animationDelay: flipLashes ? '0.8s' : '0.3s' }} />
          
          {/* Shorter vertical optical flare */}
          <div className="absolute w-[6px] h-[100px]" style={{ background: 'radial-gradient(ellipse at center, #ffffff 0%, rgba(216,180,254,0.9) 25%, transparent 75%)', clipPath: 'polygon(50% 0, 100% 50%, 50% 100%, 0 50%)', filter: 'blur(1px)', animation: 'flareStretchV 7s infinite ease-in-out', animationDelay: flipLashes ? '0.6s' : '0.2s' }} />
          <div className="absolute w-[3px] h-[50px]" style={{ background: 'radial-gradient(ellipse at center, #ffffff 0%, rgba(255,255,255,0.9) 35%, transparent 80%)', clipPath: 'polygon(50% 0, 100% 50%, 50% 100%, 0 50%)', filter: 'blur(0.5px)', animation: 'flareStretchV 6s infinite ease-in-out', animationDelay: flipLashes ? '0.4s' : '0.5s' }} />

          {/* Deep purple/pink core halo */}
          <div className="absolute w-[24px] h-[24px] rounded-full" style={{ background: 'radial-gradient(circle, #ffffff 0%, rgba(192,132,252,0.8) 30%, transparent 70%)', filter: 'blur(2px)' }} />
          <div className="absolute w-[8px] h-[8px] bg-white rounded-full shadow-[0_0_8px_4px_#ffffff]" />
        </div>
      </div>

      {!flipLashes && (
        <>
          <div 
            className="absolute bottom-[-18px] left-[65px] w-[8px] h-[8px] rounded-full bg-white opacity-90 z-30"
            style={{ filter: 'drop-shadow(0 0 6px rgba(255,255,255,1))' }}
          />
          <div 
            className="absolute top-[150px] left-[232px] w-[6px] h-[6px] rounded-full bg-white opacity-90 z-30"
            style={{ filter: 'drop-shadow(0 0 5px rgba(255,255,255,1))' }}
          />
        </>
      )}

      {flipLashes && (
        <>
          <div 
            className="absolute top-[175px] left-[5px] w-[7px] h-[7px] rounded-full bg-white opacity-90 z-30"
            style={{ filter: 'drop-shadow(0 0 5px rgba(255,255,255,1))' }}
          />
          <div 
            className="absolute top-[105px] left-[15px] w-[6px] h-[6px] rounded-full bg-white z-30 opacity-90"
            style={{ filter: 'drop-shadow(0 0 5px rgba(255,255,255,1))' }}
          />
        </>
      )}
    </div>
  );
};

const Earring = ({ mouseX, mouseY, isLeft, faceTilt = 0, variant = 'hoop', onHoverStart, onHoverEnd, isQuietMode = false, ignoreMouse = false }) => {
  const containerRef = useRef(null);
  const [interact, setInteract] = useState({ rot: 0, scale: 1, glow: 0 });

  useEffect(() => {
    if (!containerRef.current || ignoreMouse) {
      if (ignoreMouse) setInteract({ rot: 0, scale: 1, glow: 0 });
      return;
    }
    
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
        glow: force * 15
      });
    } else {
      setInteract({ rot: 0, scale: 1, glow: 0 });
    }
  }, [mouseX, mouseY]);

  const baseColor = 'gold';
  const colorGrad = isLeft ? `${baseColor}-grad` : `${baseColor}-grad-2`;
  const flareColor = '#fef08a';
  
  // Calculate exact focal point for the flare based on variant geometry
  let flareY = 155;
  if (variant === 'hoop') {
    flareY = 345; // Bottom edge of the expanded hollow hoop (195 + 150)
  } else if (variant === 'hoop-text' || variant === 'hoop-text-babe') {
    flareY = 265; // Bottom edge of the hollow hoop
  } else if (variant === 'stacked-hoops') {
    flareY = 520; // Bottom edge of the lowest stacked hoop (290 + 230)
  } else if (variant.includes('-rod')) {
    flareY = 493; // Center intersection of the long drop C's or G's
  }
  
  const maskId = `earring-mask-${isLeft ? 'l' : 'r'}-${variant}`;

  return (
    <div 
      ref={containerRef}
      className={`absolute ${isLeft ? 'left-[-70px]' : 'right-[-70px]'} top-[240px] z-[6] ${isLeft ? 'swing-anim' : 'swing-anim-delayed'} drop-shadow-[0_20px_30px_rgba(0,0,0,1)] pointer-events-none`}
    >
      <svg 
        width="240" 
        height="650" 
        viewBox="0 0 240 650" 
        className="relative z-10 origin-top overflow-visible cursor-pointer"
        style={{
          // Subtract faceTilt to ensure the earring always obeys absolute gravity straight down
          transform: `rotate(${interact.rot - faceTilt}deg) scale(${interact.scale})`,
          filter: `drop-shadow(0 0 ${interact.glow}px rgba(255,255,255,0.4))`,
          transition: 'transform 0.15s ease-out, filter 0.15s ease-out',
          pointerEvents: 'auto'
        }}
        onMouseEnter={() => onHoverStart?.(variant, isLeft ? 'left' : 'right')}
        onMouseLeave={() => onHoverEnd?.()}
      >
        <defs>
          <linearGradient id={isLeft ? "silver-grad" : "silver-grad-2"} x1={isLeft ? "0%" : "100%"} y1="0%" x2={isLeft ? "100%" : "0%"} y2="100%">
            <stop offset="0%" stopColor="#ffffff" />
            <stop offset="25%" stopColor="#e2e8f0" />
            <stop offset="50%" stopColor="#94a3b8" />
            <stop offset="75%" stopColor="#64748b" />
            <stop offset="100%" stopColor="#cbd5e1" />
          </linearGradient>
          <linearGradient id={isLeft ? "gold-grad" : "gold-grad-2"} x1={isLeft ? "0%" : "100%"} y1="0%" x2={isLeft ? "100%" : "0%"} y2="100%">
            <stop offset="0%" stopColor="#fef08a" />
            <stop offset="25%" stopColor="#eab308" />
            <stop offset="50%" stopColor="#a16207" />
            <stop offset="75%" stopColor="#ca8a04" />
            <stop offset="100%" stopColor="#fde047" />
          </linearGradient>

          <filter id={`thicken-svg-${isLeft ? 'l' : 'r'}`} x="-20%" y="-20%" width="140%" height="140%">
            <feMorphology in="SourceGraphic" operator="dilate" radius="1.5" />
          </filter>

          <mask id={`lv-logo-mask-${isLeft ? 'l' : 'r'}`}>
            <image href="https://upload.wikimedia.org/wikipedia/commons/4/43/LV_Monogram.svg" x="50" y="85" width="140" height="140" style={{ filter: 'invert(1)' }} crossOrigin="anonymous" />
          </mask>

          <mask id={maskId}>
            <path d={variant.includes('-rod') ? "M 119.9 0 L 120.1 450" : "M 119.9 0 L 120.1 45"} stroke="white" strokeWidth="4" strokeLinecap="round" />
            <circle cx="120" cy="10" r="6" fill="white" />
            
            {!variant.includes('-rod') && variant !== 'stacked-hoops' && variant !== 'hoop' && (
              <circle cx="120" cy="155" r="110" fill="none" stroke="white" strokeWidth="4" />
            )}
            
            {variant === 'hoop' && (
              <ellipse cx="120" cy="195" rx={isLeft ? "150" : "90"} ry="150" fill="none" stroke="white" strokeWidth="4" />
            )}

            {variant === 'stacked-hoops' && (
              <g>
                <ellipse cx={isLeft ? "85" : "155"} cy="290" rx="230" ry="230" fill="none" stroke="white" strokeWidth="3" />
                <ellipse cx="120" cy="220" rx="200" ry="200" fill="none" stroke="white" strokeWidth="3" />
                <ellipse cx={isLeft ? "155" : "85"} cy="150" rx="170" ry="170" fill="none" stroke="white" strokeWidth="3" />
                <ellipse cx={isLeft ? "190" : "50"} cy="80" rx="140" ry="140" fill="none" stroke="white" strokeWidth="3" />
                <ellipse cx={isLeft ? "220" : "20"} cy="10" rx="110" ry="110" fill="none" stroke="white" strokeWidth="3" />
              </g>
            )}
            {(variant === 'hoop-text' || variant === 'hoop-text-babe') && (
              <text 
                x="120" 
                y="175" 
                fontFamily="'Pinyon Script', cursive" 
                fontSize="75" 
                textLength="216" 
                lengthAdjust="spacingAndGlyphs" 
                fill="white" 
                textAnchor="middle"
              >
                {isLeft ? 'Venus' : 'Benin'}
              </text>
            )}
            {variant.includes('interlocking-c') && (
              <g style={{ transform: variant === 'interlocking-c-rod' ? 'translateY(338px)' : 'none' }}>
                <path d="M 43 122 A 55 55 0 1 1 43 188" fill="none" stroke="white" strokeWidth="5" strokeLinecap="round" />
                <path d="M 197 122 A 55 55 0 1 0 197 188" fill="none" stroke="white" strokeWidth="5" strokeLinecap="round" />
              </g>
            )}
            {variant.includes('interlocking-g') && (
              <g style={{ transform: variant === 'interlocking-g-rod' ? 'translateY(338px)' : 'none' }}>
                <path d="M 127 117 A 50 50 0 1 0 127 193 A 50 50 0 0 0 145 155 L 130 155" fill="none" stroke="white" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
                <path d="M 113 117 A 50 50 0 1 1 113 193 A 50 50 0 0 1 95 155 L 110 155" fill="none" stroke="white" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
              </g>
            )}
            {variant.includes('interlocking-lv') && (
              <g style={{ transform: variant === 'interlocking-lv-rod' ? 'translateY(338px)' : 'none' }}>
                <rect x="50" y="85" width="140" height="140" fill="white" mask={`url(#lv-logo-mask-${isLeft ? 'l' : 'r'})`} />
              </g>
            )}
          </mask>
        </defs>
        
        <g stroke="transparent" strokeWidth="40" fill="transparent" style={{ pointerEvents: 'stroke' }}>
          <path d={variant.includes('-rod') ? "M 120 0 L 120 450" : "M 120 0 L 120 45"} strokeLinecap="round" />
          
          {!variant.includes('-rod') && variant !== 'stacked-hoops' && variant !== 'hoop' && (
            <circle cx="120" cy="155" r="110" />
          )}

          {variant === 'hoop' && (
            <ellipse cx="120" cy="195" rx={isLeft ? "150" : "90"} ry="150" />
          )}

          {variant === 'stacked-hoops' && (
            <g>
              <ellipse cx={isLeft ? "85" : "155"} cy="290" rx="230" ry="230" />
              <ellipse cx="120" cy="220" rx="200" ry="200" />
              <ellipse cx={isLeft ? "155" : "85"} cy="150" rx="170" ry="170" />
              <ellipse cx={isLeft ? "190" : "50"} cy="80" rx="140" ry="140" />
              <ellipse cx={isLeft ? "220" : "20"} cy="10" rx="110" ry="110" />
            </g>
          )}
          {variant.includes('interlocking-c') && (
            <g style={{ transform: variant === 'interlocking-c-rod' ? 'translateY(338px)' : 'none' }}>
              <path d="M 43 122 A 55 55 0 1 1 43 188" strokeLinecap="round" />
              <path d="M 197 122 A 55 55 0 1 0 197 188" strokeLinecap="round" />
            </g>
          )}
          {variant.includes('interlocking-g') && (
            <g style={{ transform: variant === 'interlocking-g-rod' ? 'translateY(338px)' : 'none' }}>
              <path d="M 127 117 A 50 50 0 1 0 127 193 A 50 50 0 0 0 145 155 L 130 155" strokeLinecap="round" strokeLinejoin="round" />
              <path d="M 113 117 A 50 50 0 1 1 113 193 A 50 50 0 0 1 95 155 L 110 155" strokeLinecap="round" strokeLinejoin="round" />
            </g>
          )}
          {variant.includes('interlocking-lv') && (
            <g style={{ transform: variant === 'interlocking-lv-rod' ? 'translateY(338px)' : 'none' }}>
               <rect x="50" y="85" width="140" height="140" style={{ pointerEvents: 'fill' }} />
            </g>
          )}
        </g>

        <path d={variant.includes('-rod') ? "M 119.9 0 L 120.1 450" : "M 119.9 0 L 120.1 45"} stroke={`url(#${colorGrad})`} strokeWidth="4" strokeLinecap="round" />
        <circle cx="120" cy="10" r="6" fill={`url(#${colorGrad})`} />
        
        {!variant.includes('-rod') && variant !== 'stacked-hoops' && variant !== 'hoop' && (
          <circle cx="120" cy="155" r="110" fill="none" stroke={`url(#${colorGrad})`} strokeWidth="4" />
        )}

        {variant === 'hoop' && (
          <ellipse cx="120" cy="195" rx={isLeft ? "150" : "90"} ry="150" fill="none" stroke={`url(#${colorGrad})`} strokeWidth="4" />
        )}

        {variant === 'stacked-hoops' && (
          <g style={{ filter: 'drop-shadow(0 4px 6px rgba(0,0,0,0.5))' }}>
            <ellipse cx={isLeft ? "85" : "155"} cy="290" rx="230" ry="230" fill="none" stroke={`url(#${colorGrad})`} strokeWidth="3" />
            <ellipse cx="120" cy="220" rx="200" ry="200" fill="none" stroke={`url(#${colorGrad})`} strokeWidth="3" />
            <ellipse cx={isLeft ? "155" : "85"} cy="150" rx="170" ry="170" fill="none" stroke={`url(#${colorGrad})`} strokeWidth="3" />
            <ellipse cx={isLeft ? "190" : "50"} cy="80" rx="140" ry="140" fill="none" stroke={`url(#${colorGrad})`} strokeWidth="3" />
            <ellipse cx={isLeft ? "220" : "20"} cy="10" rx="110" ry="110" fill="none" stroke={`url(#${colorGrad})`} strokeWidth="3" />
          </g>
        )}

        {(variant === 'hoop-text' || variant === 'hoop-text-babe') && (
          <text 
            x="120" 
            y="175" 
            fontFamily="'Pinyon Script', cursive" 
            fontSize="75" 
            textLength="216" 
            lengthAdjust="spacingAndGlyphs" 
            fill={`url(#${colorGrad})`} 
            textAnchor="middle"
            style={{ filter: 'drop-shadow(0 4px 6px rgba(0,0,0,0.5))' }}
          >
            {isLeft ? 'Venus' : 'Benin'}
          </text>
        )}

        {variant.includes('interlocking-c') && (
          <g style={{ 
            filter: 'drop-shadow(0 4px 6px rgba(0,0,0,0.5))',
            transform: variant === 'interlocking-c-rod' ? 'translateY(338px)' : 'none'
          }}>
            <path d="M 43 122 A 55 55 0 1 1 43 188" fill="none" stroke={`url(#${colorGrad})`} strokeWidth="5" strokeLinecap="round" />
            <path d="M 197 122 A 55 55 0 1 0 197 188" fill="none" stroke={`url(#${colorGrad})`} strokeWidth="5" strokeLinecap="round" />
          </g>
        )}

        {variant.includes('interlocking-g') && (
          <g style={{ 
            filter: 'drop-shadow(0 4px 6px rgba(0,0,0,0.5))',
            transform: variant === 'interlocking-g-rod' ? 'translateY(338px)' : 'none'
          }}>
            <path d="M 127 117 A 50 50 0 1 0 127 193 A 50 50 0 0 0 145 155 L 130 155" fill="none" stroke={`url(#${colorGrad})`} strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
            <path d="M 113 117 A 50 50 0 1 1 113 193 A 50 50 0 0 1 95 155 L 110 155" fill="none" stroke={`url(#${colorGrad})`} strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
          </g>
        )}

        {variant.includes('interlocking-lv') && (
          <g style={{ 
            filter: 'drop-shadow(0 4px 6px rgba(0,0,0,0.5))',
            transform: variant === 'interlocking-lv-rod' ? 'translateY(338px)' : 'none'
          }}>
            <rect x="50" y="85" width="140" height="140" fill={`url(#${colorGrad})`} mask={`url(#lv-logo-mask-${isLeft ? 'l' : 'r'})`} />
          </g>
        )}

        <g mask={`url(#${maskId})`}>
          <g className={isLeft ? "shimmer-anim-left" : "shimmer-anim-right"} style={{ opacity: 0 }}>
            <rect x="-100" y="0" width="440" height="80" fill="white" transform="rotate(25 120 0)" style={{ filter: 'blur(8px)', opacity: 0.9 }} />
            <rect x="-100" y="30" width="440" height="20" fill="white" transform="rotate(25 120 0)" style={{ filter: 'blur(2px)' }} />
          </g>
        </g>
        
        <g className={isLeft ? "flare-anim-left" : "flare-anim-right"} style={{ mixBlendMode: 'screen', pointerEvents: 'none', transformOrigin: `120px ${flareY}px`, opacity: 0 }}>
          <path d={`M 120 ${flareY - 15} L 122 ${flareY - 2} L 135 ${flareY} L 122 ${flareY + 2} L 120 ${flareY + 15} L 118 ${flareY + 2} L 105 ${flareY} L 118 ${flareY - 2} Z`} fill="#ffffff" style={{ filter: 'blur(0.5px)' }} />
          <ellipse cx="120" cy={flareY} rx="120" ry="2" fill={flareColor} style={{ filter: 'blur(3px)' }} />
          <ellipse cx="120" cy={flareY} rx="60" ry="1" fill="#ffffff" style={{ filter: 'blur(1px)' }} />
          <circle cx="120" cy={flareY} r="4" fill="#ffffff" style={{ filter: 'blur(2px)' }} />
          <circle cx="120" cy={flareY} r="2" fill="#ffffff" />
          <line x1="10" y1={flareY} x2="230" y2={flareY} stroke="#ffffff" strokeWidth="0.5" opacity="0.8" />
        </g>
      </svg>
    </div>
  );
};

export default function App({ isMotionPaused: _isMotionPaused = false, isApplicatorToggleVisible: _isApplicatorToggleVisible = false, autoStartPrologue = false } = {}) {
  const router = useRouter();
  // Randomize makeup once on mount
  const makeupStyle = useMemo(() => {
    const shadowColors = ['#ff1493', '#0096FF', '#10b981', '#ffe600', '#93c5fd', '#8b5cf6', '#d946ef', '#f43f5e', '#ff4500', '#ff0000', '#ffffff'];
    return {
      shadowColor: shadowColors[Math.floor(Math.random() * shadowColors.length)],
      blur: Math.floor(Math.random() * 20) + 15,
      spread: Math.floor(Math.random() * 15) + 5,
      opacity: (Math.random() * 0.4 + 0.4).toFixed(2)
    };
  }, []);

  // Randomize Title Shadow Direction on mount
  const shadowDirection = useMemo(() => {
    const dirs = [
      { x: 1, y: 1 },      // Bottom Right
      { x: -1, y: 1 },     // Bottom Left
      { x: 1, y: -1 },     // Top Right
      { x: -1, y: -1 },    // Top Left
      { x: 1.2, y: 0.2 },  // Mostly Right
      { x: -1.2, y: 0.2 }, // Mostly Left
      { x: 0.2, y: 1.2 },  // Mostly Bottom
      { x: -0.2, y: -1.2 } // Mostly Top
    ];
    return dirs[Math.floor(Math.random() * dirs.length)];
  }, []);

  const [titleTheme] = useState(() => selectTitleTheme());
  const floorColors = {
    sky: titleTheme.floor.sky,
    bg: titleTheme.floor.background,
    check: titleTheme.floor.checker,
  };
  const titlePrimaryColor = titleTheme.colors.primary;
  const titleShadowColor = titleTheme.colors.shadow;

  // Generate the massive isometric shadow dynamically based on the direction
  const titleShadow = useMemo(() => {
    let layers = [];
    for (let i = 1; i <= 40; i++) {
      layers.push(`${(i * shadowDirection.x).toFixed(1)}px ${(i * shadowDirection.y).toFixed(1)}px 0 ${titleShadowColor}`);
    }
    // Add the final soft drop shadow behind the hard extruded block
    layers.push(`${(50 * shadowDirection.x).toFixed(1)}px ${(50 * shadowDirection.y).toFixed(1)}px 60px rgba(0,0,0,0.8)`);
    return layers.join(', ');
  }, [shadowDirection, titleShadowColor]);

  useEffect(() => {
    try {
      window.sessionStorage.setItem(TITLE_THEME_STORAGE_KEY, titleTheme.id);
    } catch {
      // The title color still passes to the scene even if storage is unavailable.
    }
    document.documentElement.style.setProperty('--venus-title-primary', titlePrimaryColor);
  }, [titleTheme.id, titlePrimaryColor]);

  const [mousePos, setMousePos] = useState({ x: 0, y: 0 });
  const [isBlinking, setIsBlinking] = useState(false);
  const [showPupils, setShowPupils] = useState(false);
  const [showApplicator, setShowApplicator] = useState(false);
  const [renderApplicator, setRenderApplicator] = useState(false);
  const [hasExtraLashes, setHasExtraLashes] = useState(() => Math.random() > 0.5); // Randomized on mount
  const [wearsVisor, setWearsVisor] = useState(() => Math.random() > 0.5); // Visor Randomization
  const [introLook, setIntroLook] = useState(null);
  const [introDone, setIntroDone] = useState(false);
  const [introBrowLift, setIntroBrowLift] = useState(0);
  const [introEyeExpand, setIntroEyeExpand] = useState(false);
  const [isPouting, setIsPouting] = useState(false);
  const [mouthShape, setMouthShape] = useState({ open: 0, widthOffset: 0, browLift: 0, pout: 0, shiftX: 0, poutOpen: 0 });
  
  // Fully randomized styling on refresh
  const [browType, setBrowType] = useState('straight'); // Forced to always be straight
  const [lipVariant, setLipVariant] = useState(() => {
    const variants = ['blush-red-pink', 'red-pink-red-lashes', 'blue-green', 'default-yellow', 'yellow-red-blue-eye', 'lightpink-red', 'brightpink-red'];
    return variants[Math.floor(Math.random() * variants.length)];
  });
  
  const [loadStage, setLoadStage] = useState(0); 
  const [saccadeOffset, setSaccadeOffset] = useState({ x: 0, y: 0 });
  const [isScleraAnimating, setIsScleraAnimating] = useState(false);
  const [isAsleep, setIsAsleep] = useState(false);
  const [faceTilt, setFaceTilt] = useState(0);
  const [wakePulse, setWakePulse] = useState(false);
  const [thought, setThought] = useState("...");
  const [showThought, setShowThought] = useState(false);
  const [thoughtSide, setThoughtSide] = useState('right');
  const [videoPosition, setVideoPosition] = useState('right');
  const [isThoughtEmphasized, setIsThoughtEmphasized] = useState(false);
  const [weatherInfo, setWeatherInfo] = useState(null);
  const [isRainingMoney, setIsRainingMoney] = useState(false);
  const [dollarEyes, setDollarEyes] = useState(false);
  const [winkState, setWinkState] = useState(null);
  const [isGlitching, setIsGlitching] = useState(false); 
  const [isSubmerged, setIsSubmerged] = useState(false); // NEW STATE FOR SLIDE DOWN
  
  const [earringVariant, setEarringVariant] = useState(() => {
    const variants = ['hoop', 'hoop-text', 'hoop-text-babe', 'stacked-hoops', 'interlocking-c', 'interlocking-c-rod', 'interlocking-g', 'interlocking-g-rod', 'interlocking-lv', 'interlocking-lv-rod'];
    return variants[Math.floor(Math.random() * variants.length)];
  });
  const [appIsoDir, setAppIsoDir] = useState('right');
  const [appTheme, setAppTheme] = useState(() => {
    const themes = ['pink', 'emerald', 'noir'];
    return themes[Math.floor(Math.random() * themes.length)];
  });
  
  const [sfxText, setSfxText] = useState("");
  const [showSfx, setShowSfx] = useState(false);
  const [sfxSide, setSfxSide] = useState('right');
  const [centerSfxText, setCenterSfxText] = useState("");
  const [showCenterSfx, setShowCenterSfx] = useState(false);
  const [headpieceTheme, setHeadpieceTheme] = useState('blue');
  const [spinTrigger, setSpinTrigger] = useState(0);
  const [showVideo, setShowVideo] = useState(false);
  const [videoElapsed, setVideoElapsed] = useState(0);
  const [videoOffset, setVideoOffset] = useState({ x: 0, y: 0 });
  const [currentCaption, setCurrentCaption] = useState("");
  const [currentCaptionScale, setCurrentCaptionScale] = useState(1);
  const [isVideoSquinting, setIsVideoSquinting] = useState(false);
  const [showTitleCard, setShowTitleCard] = useState(true); // Start visible for the intro
  const [showTitleText, setShowTitleText] = useState(false);
  const [showStartBtn, setShowStartBtn] = useState(false);
  const [isVideoMuted, setIsVideoMuted] = useState(true);
  const [isVideoPouting, setIsVideoPouting] = useState(false);
  const [showHeadpiece, setShowHeadpiece] = useState(false);
  const [isFullscreenVideo, setIsFullscreenVideo] = useState(false);
  const [statueProgress, setStatueProgress] = useState(-1);
  const [showVideoTitle, setShowVideoTitle] = useState(false); 
  const [showToBeContinued, setShowToBeContinued] = useState(false); // NEW STATE FOR FINALE TEXT
  const [showPhoto, setShowPhoto] = useState(false); // NEW STATE FOR PHOTO OVERLAY
  
  const [isQuietMode, setIsQuietMode] = useState(false);
  const isQuietModeRef = useRef(false);
  const isGlitchingRef = useRef(false);
  const isSubmergedRef = useRef(false);
  const videoPositionRef = useRef('right');

  const [fadeToBlack, setFadeToBlack] = useState(false);
  const [isZoomedIn, setIsZoomedIn] = useState(false);

  const isPoutingRef = useRef(false);
  const dollarEyesRef = useRef(false);
  const poutShiftRef = useRef(0);
  const poutOpenRef = useRef(0);
  const isVideoPoutingRef = useRef(false);
  const videoPoutShiftRef = useRef(0);
  const videoPoutOpenRef = useRef(0);
  const activePoutAmountRef = useRef(1); // Tracks if the current pout should be open (1) or closed (0)
  const activePoutDirRef = useRef(1); // Tracks pout side (1 for right, -1 for left)
  const targetMouth = useRef({ open: 0, widthOffset: 0, browLift: 0, pout: 0, shiftX: 0, poutOpen: 0 });
  const currentMouth = useRef({ open: 0, widthOffset: 0, browLift: 0, pout: 0, shiftX: 0, poutOpen: 0 });
  const lastRenderedMouth = useRef({ open: 0, widthOffset: 0, browLift: 0, pout: 0, shiftX: 0, poutOpen: 0 });
  const lastMouseMoveTime = useRef(Date.now());
  const prevAsleepRef = useRef(false);
  const dollarEyesTimeoutRef = useRef(null);
  const isHoveringFeatureRef = useRef(false);
  const showSfxRef = useRef(false);
  const sfxTextRef = useRef("");

  const targetFaceTilt = useRef(0);
  const currentFaceTilt = useRef(0);
  const lastRenderedFaceTilt = useRef(0);
  const faceTiltVel = useRef(0);

  const [isFrozen, setIsFrozen] = useState(false);
  const isFrozenRef = useRef(false);
  const thoughtsPausedRef = useRef(false);
  const showVideoRef = useRef(false);
  const thoughtSideRef = useRef('right');
  const videoOffsetRef = useRef({ x: 0, y: 0 });
  const isAsleepRef = useRef(false);
  const weatherInfoRef = useRef(null);
  const isFinaleRef = useRef(false); // NEW: Tracks the 30-second story finale

  useEffect(() => { isAsleepRef.current = isAsleep; }, [isAsleep]);
  useEffect(() => { weatherInfoRef.current = weatherInfo; }, [weatherInfo]);

  // MANUAL TRIGGER FOR TESTING
  const triggerGlitchMode = () => {
    if (isGlitching || isFrozenRef.current || showVideoRef.current) return;
    setIsGlitching(true);
    setShowThought(false);
    setShowSfx(false);
    thoughtsPausedRef.current = true;
    setTimeout(() => {
      setIsGlitching(false);
      thoughtsPausedRef.current = false;
    }, 10000);
  };

  const triggerMoneyMode = () => {
    if (isRainingMoney || isFrozenRef.current || showVideoRef.current) return;
    setIsRainingMoney(true);
    setDollarEyes(true);
    setTimeout(() => {
      setDollarEyes(false);
      setIsRainingMoney(false);
      setWinkState(null);
    }, 30000);
  };

  const triggerVideoEnd = () => {
    setFadeToBlack(prev => {
      if (prev) return prev; // Prevent double-triggering the animation
      
      // Let her thoughts pause IMMEDIATELY as the cinematic sequence starts
      thoughtsPausedRef.current = true;
      isFinaleRef.current = true; // START FINALE MODE: Block pouting and interruptions
      setIsPouting(false); // Force clear pout if she was already doing it
      lastMouseMoveTime.current = Date.now(); // Reset mouse timer so she doesn't instantly pout
      
      setTimeout(() => {
        setShowVideo(false);
        setIsZoomedIn(true);
        setShowHeadpiece(true); 
        
        // Wait a tiny bit for the new zoom scale to render, then drop the black screen!
        setTimeout(() => {
          setFadeToBlack(false);
          
          // --- Stay zoomed in for 6 seconds, then fade back out ---
          setTimeout(() => {
            setFadeToBlack(true); // Fade to black again
            
            setTimeout(() => {
              setIsZoomedIn(false);    // Zoom out
              // The headpiece now stays permanently visible after the cinematic zoom!
              
              // Drop the black screen to reveal normal zoomed-out state
              setTimeout(() => {
                setFadeToBlack(false);
                
                // Resume thoughts ONLY when she is fully visible and zoomed out again
                setTimeout(() => {
                  thoughtsPausedRef.current = false;

                  // FINALE: Play thoughts for 30 seconds, then permanently slide down
                  setTimeout(() => {
                    setIsSubmerged(true);
                    thoughtsPausedRef.current = true; // Stop all future thoughts
                    isFinaleRef.current = false; // End finale mode
                    setShowThought(false);
                    setShowSfx(false);

                    // Wait 5 seconds for the slow slide down, plus another 5 seconds of empty space
                    setTimeout(() => {
                      setShowToBeContinued(true);
                    }, 10000);

                  }, 30000);

                }, 500); // Extra half second breather before she starts talking
              }, 150);
            }, 500); // Wait for black fade to finish before snapping the scale back
          }, 6000); // 6 seconds zoomed in
          
        }, 150);

      }, 500); 
      
      return true;
    });
  };

  useEffect(() => { showVideoRef.current = showVideo; }, [showVideo]);
  useEffect(() => { thoughtSideRef.current = thoughtSide; }, [thoughtSide]);
  useEffect(() => { videoOffsetRef.current = videoOffset; }, [videoOffset]);
  useEffect(() => { videoPositionRef.current = videoPosition; }, [videoPosition]);
  useEffect(() => { isFrozenRef.current = isFrozen; }, [isFrozen]);
  useEffect(() => { isGlitchingRef.current = isGlitching; }, [isGlitching]);
  useEffect(() => { isSubmergedRef.current = isSubmerged; }, [isSubmerged]);

  useEffect(() => {
    isQuietModeRef.current = isQuietMode;
    if (isQuietMode) {
      setShowThought(false);
      setShowSfx(false);
      setShowCenterSfx(false);
      setIsRainingMoney(false);
      setIsGlitching(false);
      setIsSubmerged(false);
      setDollarEyes(false);
      setShowVideo(false);
    }
  }, [isQuietMode]);

  useEffect(() => {
    showSfxRef.current = showSfx;
    sfxTextRef.current = sfxText;
  }, [showSfx, sfxText]);

  // --- RESTORED ANIMATION & PHYSICS LOOP --- //
  const mousePosRef = useRef({ x: 0, y: 0 });

  useEffect(() => {
    mousePosRef.current = mousePos;
    lastMouseMoveTime.current = Date.now();
    // REMOVED the logic that instantly canceled her pout when the mouse moved! 
    // It is now completely untethered from the mouse.
  }, [mousePos]);

  useEffect(() => {
    isPoutingRef.current = isPouting;
    dollarEyesRef.current = dollarEyes;
    isVideoPoutingRef.current = isVideoPouting;
    
    const isActivelySuckingTeeth = showSfx && sfxText.includes('MSTCH');
    
    // Randomize whether the mouth is open or closed, AND which side it shifts to!
    if (isPouting || isVideoPouting || isActivelySuckingTeeth || dollarEyes) {
      activePoutAmountRef.current = Math.random() > 0.5 ? 1 : 0;
      activePoutDirRef.current = Math.random() > 0.5 ? 1 : -1;
    }
  }, [isPouting, dollarEyes, isVideoPouting, showSfx, sfxText]);

  useEffect(() => {
    let animationFrameId;

    const renderLoop = () => {
      // 1. Face Tilt Lerping (Head subtly follows the mouse horizontally)
      const { innerWidth } = window;
      const normX = innerWidth ? (mousePosRef.current.x / innerWidth) * 2 - 1 : 0;
      
      let tiltTarget = normX * 12; 
      if (isAsleep) {
        tiltTarget = 20; 
      } else if (showVideoRef.current) {
        // Lock face tilt to slightly face the video (ignoring the mouse entirely)
        if (videoPositionRef.current === 'left') tiltTarget = -6;
        else if (videoPositionRef.current === 'right') tiltTarget = 6;
        else tiltTarget = 0;
      }
      
      const tiltDiff = tiltTarget - currentFaceTilt.current;
      faceTiltVel.current += tiltDiff * 0.02;
      faceTiltVel.current *= 0.85; 
      currentFaceTilt.current += faceTiltVel.current;

      if (Math.abs(currentFaceTilt.current - lastRenderedFaceTilt.current) > 0.1) {
        setFaceTilt(currentFaceTilt.current);
        lastRenderedFaceTilt.current = currentFaceTilt.current;
      }

      // 3. Mouth & Expression Lerping (Smooth SVG path transitions)
      const isActivelySuckingTeeth = showSfxRef.current && sfxTextRef.current.includes('MSTCH');
      const targetPout = (isPoutingRef.current || isVideoPoutingRef.current || isActivelySuckingTeeth || dollarEyesRef.current) ? 1 : 0;
      const targetOpen = 0; // Removed the jaw drop/smile during the money rain to keep her neutral

      // Pout static positioning: Shifted dynamically to either the left or right cheek
      if (isPoutingRef.current || isActivelySuckingTeeth || dollarEyesRef.current) {
        poutShiftRef.current = 65 * activePoutDirRef.current; // Visibly moves the entire mouth much further to the side
        poutOpenRef.current = activePoutAmountRef.current;  
      } else {
        poutShiftRef.current = 0;
        poutOpenRef.current = 0;
      }

      if (isVideoPoutingRef.current) {
        videoPoutShiftRef.current = 65 * activePoutDirRef.current; // Visibly moves the entire mouth much further to the side
        videoPoutOpenRef.current = activePoutAmountRef.current;  
      } else {
        videoPoutShiftRef.current = 0;
        videoPoutOpenRef.current = 0;
      }

      targetMouth.current = {
        open: targetOpen,
        widthOffset: 0,
        browLift: 0,
        pout: targetPout,
        shiftX: isVideoPoutingRef.current ? videoPoutShiftRef.current : ((isPoutingRef.current || isActivelySuckingTeeth || dollarEyesRef.current) ? poutShiftRef.current : 0),
        poutOpen: isVideoPoutingRef.current ? videoPoutOpenRef.current : ((isPoutingRef.current || isActivelySuckingTeeth || dollarEyesRef.current) ? poutOpenRef.current : 0)
      };

      const lerpSpeed = 0.12;
      currentMouth.current = {
        open: currentMouth.current.open + (targetMouth.current.open - currentMouth.current.open) * lerpSpeed,
        widthOffset: currentMouth.current.widthOffset + (targetMouth.current.widthOffset - currentMouth.current.widthOffset) * lerpSpeed,
        browLift: currentMouth.current.browLift + (targetMouth.current.browLift - currentMouth.current.browLift) * lerpSpeed,
        pout: currentMouth.current.pout + (targetMouth.current.pout - currentMouth.current.pout) * lerpSpeed,
        shiftX: currentMouth.current.shiftX + (targetMouth.current.shiftX - currentMouth.current.shiftX) * lerpSpeed,
        poutOpen: currentMouth.current.poutOpen + (targetMouth.current.poutOpen - currentMouth.current.poutOpen) * lerpSpeed
      };

      const hasChanged = 
        Math.abs(currentMouth.current.open - lastRenderedMouth.current.open) > 0.01 ||
        Math.abs(currentMouth.current.pout - lastRenderedMouth.current.pout) > 0.01 ||
        Math.abs(currentMouth.current.shiftX - lastRenderedMouth.current.shiftX) > 0.5;

      if (hasChanged) {
        setMouthShape({ ...currentMouth.current });
        lastRenderedMouth.current = { ...currentMouth.current };
      }

      animationFrameId = requestAnimationFrame(renderLoop);
    };

    animationFrameId = requestAnimationFrame(renderLoop);
    return () => cancelAnimationFrame(animationFrameId);
  }, [isAsleep, introDone]);

  useEffect(() => {
    let timeouts = [];
    
    if (showVideo) {
      // 8 total jumpcuts evenly spread across the 163-second duration
      const jumpCutStarts = [6000, 25000, 44000, 63000, 82000, 101000, 120000, 139000];

      jumpCutStarts.forEach(startTime => {
        timeouts.push(setTimeout(() => {
          setIsFullscreenVideo(true);
          
          // Change perspective behind the fullscreen overlay once the fade is complete!
          timeouts.push(setTimeout(() => {
            setVideoPosition(prev => {
              const options = ['left', 'right', 'top', 'bottom'].filter(p => p !== prev);
              return options[Math.floor(Math.random() * options.length)];
            });
          }, 800));
          
          // Back to hologram after exactly 7 seconds
          timeouts.push(setTimeout(() => {
            setIsFullscreenVideo(false);
          }, 7000)); 
        }, startTime));
      });

      // Universally end the video and trigger the zoom sequence after 163 seconds
      timeouts.push(setTimeout(() => {
        triggerVideoEnd();
      }, 163000));

      // SHOW VIDEO TITLE FOR THE FULL DURATION
      setShowVideoTitle(true);

      // --- RESTORED VIDEO REACTION LOGIC (Wink, Pout, Squint) ---
      const poutLoop = () => {
        setIsVideoPouting(true);
        timeouts.push(setTimeout(() => setIsVideoPouting(false), Math.random() * 3000 + 2000));
        timeouts.push(setTimeout(poutLoop, Math.random() * 8000 + 6000));
      };
      timeouts.push(setTimeout(poutLoop, Math.random() * 4000 + 2000));

      const squintLoop = () => {
        setIsVideoSquinting(true);
        timeouts.push(setTimeout(() => setIsVideoSquinting(false), Math.random() * 2000 + 1000));
        timeouts.push(setTimeout(squintLoop, Math.random() * 7000 + 4000));
      };
      timeouts.push(setTimeout(squintLoop, Math.random() * 3000 + 1000));

      const winkLoop = () => {
        setWinkState(Math.random() > 0.5 ? 'left' : 'right');
        timeouts.push(setTimeout(() => setWinkState(null), 300)); 
        timeouts.push(setTimeout(winkLoop, Math.random() * 6000 + 4000));
      };
      timeouts.push(setTimeout(winkLoop, Math.random() * 5000 + 2000));

    } else {
      setIsFullscreenVideo(false);
      setIsVideoPouting(false);
      setIsVideoSquinting(false);
      setWinkState(null);
      setShowVideoTitle(false);
    }

    return () => {
      timeouts.forEach(t => clearTimeout(t));
    };
  }, [showVideo]);

  // RESTORED SUBTITLE SYNC LOGIC
  useEffect(() => {
    if (!showVideo) {
      setCurrentCaption("");
      setCurrentCaptionScale(1);
      setStatueProgress(-1);
      setVideoElapsed(0);
      return;
    }

    const startTime = Date.now();
    const iframeDelay = 1.2; // approx delay for iframe to load and start playing
    
    // Parsed VTT Timestamps mapped to escalating text scale factors (Only prices!)
    const rawVttData = [
      { s: 24.460, e: 27.820, t: "£170,000?\n£180,000?\n£190,000?\n£200,000?", scale: 1.65 },
      { s: 31.352, e: 37.032, t: "£240,000?\n£260,000?\n£280,000?\n£300,000?", scale: 1.7 },
      { s: 37.032, e: 42.732, t: "£300,000?\n£320,000?", scale: 1.75 },
      { s: 42.732, e: 48.512, t: "£350,000?\n£380,000?", scale: 1.8 },
      { s: 48.512, e: 53.992, t: "£400,000?\n£425,000?", scale: 1.85 },
      { s: 53.992, e: 56.152, t: "£450,000?", scale: 1.9 },
      { s: 60.825, e: 72.145, t: "£480,000?\n£500,000?\n£500,000?", scale: 1.95 },
      { s: 72.145, e: 80.185, t: "£500,000?\n£550,000?", scale: 2.0 },
      { s: 80.185, e: 84.165, t: "£550,000?", scale: 2.05 },
      { s: 84.337, e: 91.577, t: "£500,000?\n£600,000?\n£600,000?", scale: 2.1 },
      { s: 91.577, e: 98.377, t: "£650,000?\n£700,000?", scale: 2.15 },
      { s: 98.377, e: 103.497, t: "£750,000?\n£800,000?", scale: 2.2 },
      { s: 110.337, e: 111.717, t: "£800,000?", scale: 2.3 },
      { s: 114.330, e: 121.310, t: "£850,000?\n£900,000?\n£900,000?", scale: 2.35 },
      { s: 121.310, e: 128.510, t: "£950,000?", scale: 2.4 },
      { s: 128.510, e: 135.670, t: "£1,000,000?\n£1,000,000?", scale: 2.45 },
      { s: 136.950, e: 139.570, t: "£1,000,000?", scale: 2.55 },
      { s: 140.562, e: 141.742, t: "£1,100,000?", scale: 2.6 },
      { s: 144.522, e: 146.242, t: "£1,200,000?", scale: 2.65 },
      { s: 153.762, e: 156.222, t: "£1,200,000?", scale: 2.7 },
      { s: 158.602, e: 161.082, t: "£1,200,000?", scale: 2.75 },
      { s: 162.982, e: 165.782, t: "£1,200,000?", scale: 2.8 },
      { s: 167.822, e: 168.402, t: "£1,000,000?", scale: 2.9 },
      { s: 168.675, e: 171.435, t: "£1,200,000?", scale: 3.0 }
    ];

    // Automatically expand the grouped text blocks into individual, fast-paced subtitle moments
    const vttData = [];
    rawVttData.forEach(block => {
      const lines = block.t.split('\n');
      const timePerLine = (block.e - block.s) / lines.length;
      
      lines.forEach((line, idx) => {
        vttData.push({
          s: block.s + (idx * timePerLine),
          e: block.s + ((idx + 1) * timePerLine),
          t: line,
          scale: block.scale + (idx * 0.03) // Escalate the scale slightly with each sequential line!
        });
      });
    });

    const interval = setInterval(() => {
      const elapsedLocal = (Date.now() - startTime) / 1000;
      setVideoElapsed(Math.min(163, Math.floor(elapsedLocal)));
      const videoTime = 17 + Math.max(0, elapsedLocal - iframeDelay); // Video starts at 17s

      // Find the most recent caption that has already started, ignoring its 'end' time
      let activeCap = null;
      for (let i = vttData.length - 1; i >= 0; i--) {
        if (videoTime >= vttData[i].s) {
          activeCap = vttData[i];
          break;
        }
      }

      if (activeCap) {
        setCurrentCaption(activeCap.t);
        setCurrentCaptionScale(activeCap.scale || 1);
      } else {
        setCurrentCaption("");
      }

      // NEW: Dynamically track how many subtitle price blocks have been passed
      let currentProgress = -1;
      rawVttData.forEach((block, idx) => {
        if (videoTime >= block.s) {
          currentProgress = idx;
        }
      });
      setStatueProgress(currentProgress);

    }, 100);

    return () => clearInterval(interval);
  }, [showVideo]);

  useEffect(() => {
    let blinkTimeout;

    if (introDone) {
      const blinkLoop = () => {
        if (isAsleep || isFrozenRef.current) {
          blinkTimeout = setTimeout(blinkLoop, 2000);
          return;
        }
        setIsBlinking(true);
        setTimeout(() => setIsBlinking(false), 150);
        blinkTimeout = setTimeout(blinkLoop, Math.random() * 3500 + 2500);
      };
      blinkTimeout = setTimeout(blinkLoop, Math.random() * 3500 + 2500);
      return () => clearTimeout(blinkTimeout);
    }

    if (autoStartPrologue) return;

    // CINEMATIC TITLE & LOAD SEQUENCE
    const seq = setTimeout(() => {
      // 1. Fade in title text
      setShowTitleText(true);
      
      // 2. Fade in start button shortly after
      setTimeout(() => {
        setShowStartBtn(true);
      }, 1500);

    }, 500); // Initial delay before text fades in
    
    return () => { 
      clearTimeout(seq); 
      clearTimeout(blinkTimeout);
    };
  }, [isAsleep, introDone, autoStartPrologue]);

  const playPrologue = () => {
    setShowStartBtn(false);
    setShowTitleText(false);
    setShowTitleCard(false);
    setIsVideoMuted(false);
    setLoadStage(2);
    setShowPupils(true);

    setTimeout(() => {
      setIntroLook({ x: 0, y: -50 });
      setIntroBrowLift(1.5);
      setIntroEyeExpand(true);

      setTimeout(() => {
        setIntroLook({ x: -50, y: 0 });
        setIntroBrowLift(0);
        setIntroEyeExpand(false);
      }, 800);

      setTimeout(() => setIntroLook({ x: 0, y: 25 }), 1600);
      setTimeout(() => setIntroLook({ x: 50, y: 0 }), 2400);

      setTimeout(() => {
        setIntroLook(null);
        setIntroDone(true);
        setFadeToBlack(true);

        setTimeout(() => {
          if (!isQuietModeRef.current) {
            thoughtsPausedRef.current = true;
            const posOptions = ['left', 'right', 'top', 'bottom'];
            setVideoPosition(posOptions[Math.floor(Math.random() * posOptions.length)]);
            setVideoOffset({ x: 0, y: 0 });
            setShowVideo(true);
          } else {
            setShowHeadpiece(true);
            setIsZoomedIn(true);
          }

          setTimeout(() => setFadeToBlack(false), 150);
        }, 500);
      }, 3200);
    }, 500);
  };

  const hasAutoStartedRef = useRef(false);
  const isStartingRef = useRef(false);

  useEffect(() => {
    if (!autoStartPrologue || hasAutoStartedRef.current) return;
    hasAutoStartedRef.current = true;
    playPrologue();
    // This sequence must only start once when the dedicated prologue route mounts.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoStartPrologue]);

  const handleStartClick = () => {
    if (isStartingRef.current) return;
    isStartingRef.current = true;

    window.sessionStorage.setItem(TITLE_THEME_STORAGE_KEY, titleTheme.id);

    const startAudio = new Audio('/start.mp3');
    const removeStartAudio = () => {
      startAudio.remove();
    };

    startAudio.addEventListener('ended', removeStartAudio, { once: true });
    startAudio.addEventListener('error', removeStartAudio, { once: true });
    document.body.appendChild(startAudio);
    startAudio.play().catch(removeStartAudio);

    router.push('/episodes');
  };

  const handleStopVideo = () => {
    if (!showVideo) return;
    triggerVideoEnd();
  };

  useEffect(() => {
    let timeoutId;
    let loopId;

    if (!introDone) {
      setIsRainingMoney(false);
      setShowSfx(false);
      setShowThought(false);
      return;
    }

    if (isAsleep) {
      setIsRainingMoney(false);
      setDollarEyes(false);
      setShowVideo(false);
      if (dollarEyesTimeoutRef.current) clearTimeout(dollarEyesTimeoutRef.current);
      setShowSfx(false);
      setShowThought(false);
      
      return;
    }

    if (wakePulse) {
      setShowVideo(false);
      setThoughtSide(Math.random() > 0.5 ? 'left' : 'right');
      
      if (!isQuietModeRef.current) {
        if (Math.random() > 0.5) {
          setShowThought(false);
          
          const aCount = Math.floor(Math.random() * 8) + 3; 
          const hCount = Math.floor(Math.random() * 6) + 3; 
          const exclaimCount = Math.floor(Math.random() * 7) + 1; 
          
          const aString = 'A' + 'a'.repeat(aCount - 1);
          const hString = 'h'.repeat(hCount);
          const exclaimString = '!'.repeat(exclaimCount);
          
          setSfxSide(thoughtSide);
          setSfxText(`${aString}${hString}${exclaimString}`);
          setShowSfx(true);
          
          timeoutId = setTimeout(() => setShowSfx(false), 3500);
        } else {
          setShowSfx(false);
          
          const aCount = Math.floor(Math.random() * 10) + 1; 
          const exclaimCount = Math.floor(Math.random() * 6) + 3; 
          const nepaString = `Up NEP${'A'.repeat(aCount)}${'!'.repeat(exclaimCount)}`;
          
          const wakeThoughts = [
            "Omoh! I don wake!",
            nepaString
          ];
          
          setThought(wakeThoughts[Math.floor(Math.random() * wakeThoughts.length)]);
          setIsThoughtEmphasized(false);
          setShowThought(true);
          timeoutId = setTimeout(() => setShowThought(false), 3500);
        }
      }
      
      nextIdleTimeRef.current = Date.now() + 11500; // 3.5s + strictly 8s pause
      return () => {
        clearTimeout(timeoutId);
        setShowThought(false);
        setShowSfx(false);
      };
    }

    if (isPouting) {
      setShowThought(false); 
      setShowVideo(false);
          setThoughtSide(Math.random() > 0.5 ? 'left' : 'right');
          
          if (!isQuietModeRef.current) {
            const eCount = Math.floor(Math.random() * 8) + 3; 
            
            setSfxSide(thoughtSide);
            setSfxText(`MSTCH${'E'.repeat(eCount)}W!`);
            
            setShowSfx(true);
            timeoutId = setTimeout(() => setShowSfx(false), 2000 + (eCount * 100));
          }
          return () => {
            clearTimeout(timeoutId);
            setShowSfx(false);
            setShowThought(false);
          };
        }

        return () => clearTimeout(timeoutId);
      }, [introDone, isAsleep, wakePulse, isPouting]);

      // --- UNBREAKABLE IDLE BACKGROUND ENGINE ---
      useEffect(() => {
        if (!introDone) return;
        let timeoutId;
        let loopId;

        const thinkLoop = () => {
          // Strictly prevent ANY new thoughts from triggering while the video, money rain, glitch, submerge, sleep, or pout is playing
          if (showVideoRef.current || isHoveringFeatureRef.current || isFrozenRef.current || thoughtsPausedRef.current || isQuietModeRef.current || dollarEyesRef.current || isGlitchingRef.current || isSubmergedRef.current || isAsleepRef.current || isPoutingRef.current) {
            loopId = setTimeout(thinkLoop, 2000);
            return;
          }

          let nextLoopDelay = Math.random() * 6000 + 11000; // Minimum 11s total delay (3s display + 8s minimum pause)
          
          if (isFinaleRef.current) {
            nextLoopDelay = Math.random() * 2000 + 4000; // Speed up thoughts to ensure she speaks rapidly before leaving (4s to 6s delay)
          }

          // Force 100% chance to think during finale mode so she isn't accidentally silent!
          if (Math.random() > 0.5 || isFinaleRef.current) {
            
            // NEW: RANDOM POUT & MTCHEWW SFX (Completely untethered from the mouse)
            const poutChance = isFinaleRef.current ? 0.40 : 0.15; // 40% chance during the zoom-out finale
            if (Math.random() < poutChance) {
              setIsPouting(true);
              nextLoopDelay = 7000; // 4s pout + 3s breather
              timeoutId = setTimeout(() => setIsPouting(false), 4000); // Automatically clears so she can keep acting
              loopId = setTimeout(thinkLoop, nextLoopDelay);
              return; // Stop here, do not process any text bubbles!
            }

            let weatherThoughts = [];
            let hotThoughts = [];
            
            if (weatherInfoRef.current) {
              const currentCondition = weatherInfoRef.current.condition;
              if (currentCondition === 'hot') {
                hotThoughts = [
                  "Dis Benin sun too hot!",
                  "Heat wan kill person for here, abeg.",
                  "Who leave sun on? Na wa o."
                ];
                weatherThoughts = hotThoughts;
              } else if (currentCondition === 'rain') {
                weatherThoughts = [
                  "Rain don start, Benin traffic go mad now.",
                  "Dis rain no go let person rest.",
                  "Everywhere don cool down because of rain."
                ];
              } else if (currentCondition === 'cold') {
                weatherThoughts = [
                  "Benin weather dey cold today o.",
                  "Harmattan breeze or wetin be dis?"
                ];
              } else {
                weatherThoughts = [
                  "Benin weather make sense today.",
                  "Breeze dey blow, I dey enjoy."
                ];
              }
            }

            const moneyThoughts = [
              "Money dey my mind...",
              "Alert must enter today.",
              "I need beta funds right now.",
              "Where the money dey?"
            ];
            
            const glitchThoughts = [
              "__GLITCH__",
              "__GLITCH__"
            ];

            const puncCountWetin = Math.floor(Math.random() * 8) + 3;
            const puncCountAbeg = Math.floor(Math.random() * 8) + 3;
            const puncCountDeyPlay = Math.floor(Math.random() * 8) + 3;

            const videoMarker = "__VIDEO__";

            let thoughts = [];

            if (isFinaleRef.current) {
              // Safe, pure text thoughts so the 30-second finale isn't hijacked by a random glitch or rain sequence!
              thoughts = [
                "I dey see dat cursor...",
                "Wetin you dey do?",
                "Na look you go just dey look me?",
                "__HMM__",
                `Wetin${'?'.repeat(puncCountWetin)}`,
                `Abeg${'!'.repeat(puncCountAbeg)}`,
                `Dey play${'!'.repeat(puncCountDeyPlay)}`,
                "E don cast.",
                "We go see later...",
                ...weatherThoughts
              ];
            } else {
              thoughts = [
                "I dey see dat cursor...",
                "Wetin you dey do?",
                "Na look you go just dey look me?",
                "Your hand movement make sense.",
                "__HMM__",
                "good girl no dey pay ooo!",
                `Wetin${'?'.repeat(puncCountWetin)}`,
                `Abeg${'!'.repeat(puncCountAbeg)}`,
                `Dey play${'!'.repeat(puncCountDeyPlay)}`,
                ...weatherThoughts, 
                ...weatherThoughts,
                ...moneyThoughts,
                ...moneyThoughts,
                ...glitchThoughts
              ];
            }
            
            const chosenThought = thoughts[Math.floor(Math.random() * thoughts.length)];
            const newThoughtSide = Math.random() > 0.5 ? 'left' : 'right';
            setThoughtSide(newThoughtSide);
            
            if (chosenThought !== videoMarker && chosenThought !== "__GLITCH__" && chosenThought !== "__HMM__") {
              setThought(chosenThought);
              setIsThoughtEmphasized(false);
            }

            if (chosenThought === "__GLITCH__") {
              setIsGlitching(true);
              setShowThought(false);
              setShowSfx(false);
              thoughtsPausedRef.current = true;
              nextLoopDelay = 15000; // 10s glitch + 5s breather
              
              timeoutId = setTimeout(() => {
                setIsGlitching(false);
                thoughtsPausedRef.current = false;
              }, 10000);
              
            } else if (chosenThought === "__HMM__") {
              const mCount = Math.floor(Math.random() * 9) + 2; // Randomly 2 to 10 'm's
              setSfxSide(newThoughtSide);
              setSfxText(`H${'m'.repeat(mCount)}...`);
              setShowSfx(true);
              setShowThought(false);
            } else if (moneyThoughts.includes(chosenThought)) {
              setIsRainingMoney(true);
              setDollarEyes(true);
              nextLoopDelay = 35000; // Wait 35 seconds (30s for animation + 5s breather) before next thought
              
              if (Math.random() > 0.5) {
                setWinkState(Math.random() > 0.5 ? 'left' : 'right');
              } else {
                setWinkState(null);
              }
              
              if (Math.random() > 0.5) {
                setShowThought(true);
                setShowSfx(false);
              } else {
                setShowThought(false);
                let soundText = "";
                if (Math.random() > 0.5) {
                  const yCount = Math.floor(Math.random() * 3) + 3; 
                  const eCount = Math.floor(Math.random() * 3) + 3; 
                  const aCount = Math.floor(Math.random() * 3) + 3; 
                  const hCount = Math.floor(Math.random() * 3) + 3; 
                  const exclCount = Math.floor(Math.random() * 3) + 3; 
                  soundText = `${'Y'.repeat(yCount)}${'E'.repeat(eCount)}${'A'.repeat(aCount)}${'H'.repeat(hCount)}${'!'.repeat(exclCount)}`;
                } else {
                  const gCount = Math.floor(Math.random() * 3) + 3; 
                  const exclCount = Math.floor(Math.random() * 3) + 3; 
                  soundText = `KA-CHIN${'G'.repeat(gCount)}${'!'.repeat(exclCount)}`;
                }
                setSfxSide(newThoughtSide); 
                setSfxText(soundText);
                setShowSfx(true);
              }
              
              if (dollarEyesTimeoutRef.current) clearTimeout(dollarEyesTimeoutRef.current);
              
              dollarEyesTimeoutRef.current = setTimeout(() => {
                setDollarEyes(false);
                setIsRainingMoney(false);
                setWinkState(null);
              }, 30000); // Snaps back to normal after 30 seconds
            } else if (chosenThought === videoMarker) {
              // Spawn exactly at eye level with no random jitter
              const newOffset = { x: 0, y: 0 };
              setVideoOffset(newOffset);
              
              const posOptions = ['left', 'right', 'top', 'bottom'];
              setVideoPosition(posOptions[Math.floor(Math.random() * posOptions.length)]);

              setShowVideo(true);
              nextLoopDelay = 165000; // Let the video stay for longer
              setShowThought(false);
              setShowSfx(false);
              thoughtsPausedRef.current = true; // Block other thoughts/hovers while watching
            } else if (weatherThoughts.includes(chosenThought) && weatherInfoRef.current) {
              setShowThought(true);
              setSfxSide(newThoughtSide === 'left' ? 'right' : 'left'); 
              setSfxText(`${weatherInfoRef.current.temp}°C!`);
              setShowSfx(true);
            } else {
              setShowThought(true);
              setShowSfx(false);
            }

            timeoutId = setTimeout(() => {
              setShowThought(false);
              setShowSfx(false);
            }, 3000);
          } else {
            setShowThought(false);
            setShowSfx(false);
          }
          loopId = setTimeout(thinkLoop, nextLoopDelay);
        };

        // Starts the unbreakable loop once intro is done
        loopId = setTimeout(thinkLoop, 8000); 

        return () => {
          clearTimeout(timeoutId);
          clearTimeout(loopId);
          setShowThought(false);
          setShowSfx(false);
        };
      }, [introDone]);

  const getEarringThought = (variant) => {
    const generalThoughts = ["Na 24k gold be dat!", "u get am?", "Fine jewelry things."];
    let specificThought = "";

    switch(variant) {
      case 'hoop': specificThought = "These gold hoops cost money o!"; break;
      case 'hoop-text': specificThought = "Venus Benin hoops cost money o!"; break;
      case 'hoop-text-babe': specificThought = "Venus Benin hoops cost money o!"; break;
      case 'interlocking-c': specificThought = "CC vibes. u gerrit?"; break;
      case 'interlocking-c-rod': specificThought = "Long CC drops... elegant abi?"; break;
      case 'interlocking-g': specificThought = "GG on my ears, period."; break;
      case 'interlocking-g-rod': specificThought = "Vintage GG drops. Don't play."; break;
      case 'interlocking-lv': specificThought = "LV darling. Pure class."; break;
      case 'interlocking-lv-rod': specificThought = "LV long drops. Expensive taste."; break;
      case 'stacked-hoops': specificThought = "Five hoops. Progressive attitude."; break;
    }

    const options = specificThought ? [specificThought, specificThought, ...generalThoughts] : generalThoughts;
    return options[Math.floor(Math.random() * options.length)];
  };

  const handleEarringHoverStart = () => {};

  const handleEarringHoverEnd = () => {};

  const handleMarkHoverStart = () => {};

  const handleMarkHoverEnd = () => {};

  const poutAmount = mouthShape.pout || 0;
  // RESTORED: The original deep pout pucker contraction (40) so the lips keep their fierce shape!
  const effectiveWidthOffset = mouthShape.widthOffset - (poutAmount * 40);
  const lx = 10 - effectiveWidthOffset;
  const rx = 270 + effectiveWidthOffset;
  const cx1 = lx + 60;
  const cx2 = rx - 60;
  const meetY = 80;
  const cornerY = meetY; // Original zero-tilt corner
  const poutLipAdjust = poutAmount * 12;
  const ulTopY1 = 5 - (poutLipAdjust * 0.5);
  const ulTopY2 = 15 - poutLipAdjust;
  const ulMidY = 35 - poutLipAdjust;
  const jawDrop = mouthShape.open * 75;
  const llBotY = 175 + jawDrop + poutLipAdjust;

  const sealY = meetY - (poutAmount * 3); 
  const poutGap = poutAmount * 12 * (mouthShape.poutOpen !== undefined ? mouthShape.poutOpen : 1); 
  const upperMouthEdge = sealY - poutGap - (mouthShape.open * 6);
  const llTopY = sealY + poutGap + jawDrop;

  const hx1 = 100;
  const hx2 = 180;

  const uc_LtoR = `C ${hx1 + 15} ${upperMouthEdge} ${hx2 - 15} ${upperMouthEdge} ${hx2} ${sealY}`;
  const uc_RtoL = `C ${hx2 - 15} ${upperMouthEdge} ${hx1 + 15} ${upperMouthEdge} ${hx1} ${sealY}`;
  const lc_LtoR = `C ${hx1 + 15} ${llTopY} ${hx2 - 15} ${llTopY} ${hx2} ${sealY}`;
  const lc_RtoL = `C ${hx2 - 15} ${llTopY} ${hx1 + 15} ${llTopY} ${hx1} ${sealY}`;

  const upperInner_LtoR = `Q ${(lx + hx1)/2} ${sealY} ${hx1} ${sealY} ${uc_LtoR} Q ${(rx + hx2)/2} ${sealY} ${rx} ${cornerY}`;
  const lowerInner_RtoL = `Q ${(rx + hx2)/2} ${sealY} ${hx2} ${sealY} ${lc_RtoL} Q ${(lx + hx1)/2} ${sealY} ${lx} ${cornerY}`;
  const upperInner_RtoL = `Q ${(rx + hx2)/2} ${sealY} ${hx2} ${sealY} ${uc_RtoL} Q ${(lx + hx1)/2} ${sealY} ${lx} ${cornerY}`;
  const lowerInner_LtoR = `Q ${(lx + hx1)/2} ${sealY} ${hx1} ${sealY} ${lc_LtoR} Q ${(rx + hx2)/2} ${sealY} ${rx} ${cornerY}`;

  let videoLookX = 0;
  let videoLookY = 0;
  if (showVideo) {
    if (videoPosition === 'left') { videoLookX = -32; videoLookY = -15; }
    else if (videoPosition === 'right') { videoLookX = 32; videoLookY = -15; }
    else if (videoPosition === 'top') { videoLookX = 0; videoLookY = -35; }
    else if (videoPosition === 'bottom') { videoLookX = 0; videoLookY = 35; }

    videoLookX += videoOffset.x * 0.1;
    videoLookY += videoOffset.y * 0.1;

    videoLookX = Math.max(-35, Math.min(35, videoLookX));
    videoLookY = Math.max(-35, Math.min(35, videoLookY));
  }

  const activeForcedLook = showVideo 
    ? { x: videoLookX, y: videoLookY } 
    : (isFrozen ? { x: 0, y: -30 } : introLook);

  // Targets perfectly align with the new massive 1:1 square video position
  let laserTargetX = 0;
  let laserTargetY = 0;
  let ringTransform = '';
  let ringOffsetMult = 120;

  if (videoPosition === 'left') {
    laserTargetX = -200; laserTargetY = -70;
    ringTransform = `translate(${laserTargetX + videoOffset.x}, ${laserTargetY + videoOffset.y}) rotate(25)`;
    ringOffsetMult = 120;
  } else if (videoPosition === 'right') {
    laserTargetX = 900; laserTargetY = -70;
    ringTransform = `translate(${laserTargetX + videoOffset.x}, ${laserTargetY + videoOffset.y}) rotate(-25)`;
    ringOffsetMult = -120;
  } else if (videoPosition === 'top') {
    laserTargetX = 350; laserTargetY = -240;
    ringTransform = `translate(${laserTargetX + videoOffset.x}, ${laserTargetY + videoOffset.y}) rotate(90)`;
    ringOffsetMult = 120;
  } else if (videoPosition === 'bottom') {
    laserTargetX = 350; laserTargetY = 830;
    ringTransform = `translate(${laserTargetX + videoOffset.x}, ${laserTargetY + videoOffset.y}) rotate(90)`;
    ringOffsetMult = -120;
  }

  laserTargetX += videoOffset.x;
  laserTargetY += videoOffset.y;
  const projectionColor = '#4ade80';

  let panX = 0;
  let panY = 0;
  if (showVideo) {
    if (videoPosition === 'left') panX = 140;
    else if (videoPosition === 'right') panX = -140;
    else if (videoPosition === 'top') panY = 160;
    else if (videoPosition === 'bottom') panY = -180;
  }

  let captionSide = 'left';
  if (showVideo) {
    if (videoPosition === 'left') captionSide = 'right';
    else if (videoPosition === 'right') captionSide = 'left';
    else captionSide = 'left'; // Default to placing the caption on her left if the video is above or below her
  }

  const appColors = {
    pink: {
      frontGrad1: 'rgba(220, 38, 38, 0.6)', frontGrad2: 'rgba(153, 27, 27, 0.8)',
      frontStroke1: 'rgba(248, 113, 113, 0.8)', frontStroke2: 'rgba(185, 28, 28, 0.8)',
      topGrad1: 'rgba(220, 38, 38, 0.6)', topGrad2: 'rgba(239, 68, 68, 0.7)',
      sideGradRight1: 'rgba(153, 27, 27, 0.7)', sideGradRight2: 'rgba(127, 29, 29, 0.85)',
      sideGradLeft1: 'rgba(127, 29, 29, 0.85)', sideGradLeft2: 'rgba(153, 27, 27, 0.7)',
      shadowWide: '#ff1493', shadowTight: '#f472b6',
      strokeTop: 'rgba(248, 113, 113, 0.6)', strokeSide: 'rgba(190, 24, 93, 0.8)'
    },
    emerald: {
      frontGrad1: 'rgba(16, 185, 129, 0.6)', frontGrad2: 'rgba(4, 120, 87, 0.8)',
      frontStroke1: 'rgba(52, 211, 153, 0.8)', frontStroke2: 'rgba(5, 150, 105, 0.8)',
      topGrad1: 'rgba(16, 185, 129, 0.6)', topGrad2: 'rgba(52, 211, 153, 0.7)',
      sideGradRight1: 'rgba(4, 120, 87, 0.7)', sideGradRight2: 'rgba(2, 44, 34, 0.85)',
      sideGradLeft1: 'rgba(2, 44, 34, 0.85)', sideGradLeft2: 'rgba(4, 120, 87, 0.7)',
      shadowWide: '#38bdf8', shadowTight: '#7dd3fc', 
      strokeTop: 'rgba(52, 211, 153, 0.6)', strokeSide: 'rgba(4, 120, 87, 0.8)'
    },
    noir: {
      frontGrad1: 'rgba(40, 40, 40, 0.6)', frontGrad2: 'rgba(10, 10, 10, 0.9)',
      frontStroke1: 'rgba(255, 255, 255, 0.8)', frontStroke2: 'rgba(200, 200, 200, 0.8)',
      topGrad1: 'rgba(40, 40, 40, 0.6)', topGrad2: 'rgba(80, 80, 80, 0.7)',
      sideGradRight1: 'rgba(20, 20, 20, 0.7)', sideGradRight2: 'rgba(5, 5, 5, 0.9)',
      sideGradLeft1: 'rgba(5, 5, 5, 0.9)', sideGradLeft2: 'rgba(20, 20, 20, 0.7)',
      shadowWide: '#ffffff', shadowTight: '#e2e8f0', 
      strokeTop: 'rgba(255, 255, 255, 0.6)', strokeSide: 'rgba(200, 200, 200, 0.8)'
    }
  };
  const activeTheme = appColors[appTheme];
  const neonLight = appTheme === 'pink' ? '#f472b6' : (appTheme === 'emerald' ? '#38bdf8' : '#ffffff');
  const neonDark = appTheme === 'pink' ? '#ff1493' : (appTheme === 'emerald' ? '#0096FF' : '#94a3b8');

  let hairColor = "#10b981";
  let lipFillMain = "#D8B4E2";
  let lipStrokeMain = "#ef4444";

  if (lipVariant === 'yellow-red-blue-eye') {
    lipFillMain = "#ffdc59";
    lipStrokeMain = "#ef4444";
    hairColor = "#93c5fd"; 
  } else if (lipVariant === 'lightpink-red') {
    lipFillMain = "#ffb6c1"; 
    lipStrokeMain = "#ef4444"; 
    hairColor = "#93c5fd"; 
  } else if (lipVariant === 'brightpink-red') {
    lipFillMain = "#ff1493"; 
    lipStrokeMain = "#ef4444"; 
    hairColor = "#93c5fd"; 
  } else if (lipVariant === 'red-pink') {
    lipFillMain = "#ef4444";
    lipStrokeMain = "#ff69b4";
  } else if (lipVariant === 'red-pink-red-lashes') {
    lipFillMain = "#ef4444";
    lipStrokeMain = "#ff69b4";
    hairColor = "#ef4444";
  } else if (lipVariant === 'blue-green') {
    lipFillMain = "#68baea";
    lipStrokeMain = "#10b981";
  } else if (lipVariant === 'blush-red-pink') {
    lipFillMain = "#ef4444"; 
    lipStrokeMain = "#ff1493"; 
    hairColor = "#ff1493"; 
  } else if (lipVariant === 'default-yellow') {
    hairColor = "#ffe600";
  }

  const currentBg = floorColors.bg;
  const currentCheck = floorColors.check;
  
  // Switch the blue shading to emerald green during the money rain
  const faceShadowColor = isRainingMoney ? '#10b981' : '#0096FF';
  const headpieceColorHex = isRainingMoney ? '#10b981' : (headpieceTheme === 'blue' ? faceShadowColor : '#ef4444');
  const headpieceColorRgb = isRainingMoney ? '16, 185, 129' : (headpieceTheme === 'blue' ? '0, 150, 255' : '239, 68, 68');
  const faceBorderColor = isRainingMoney ? 'rgba(16, 185, 129, 0.4)' : 'rgba(0, 150, 255, 0.4)';
  const faceBorderOuterColor = isRainingMoney ? 'rgba(16, 185, 129, 0.3)' : 'rgba(0, 150, 255, 0.3)';
  const ambientGlow = isRainingMoney ? 'rgba(16, 185, 129, 0.1)' : 'rgba(0, 150, 255, 0.1)';

  const mouthHolePathString = `M ${lx} ${cornerY} ${upperInner_LtoR} ${lowerInner_RtoL} Z`;
  const upperLipPathString = `M ${lx} ${cornerY} C ${lx+30} ${ulTopY1} ${lx+80} ${ulTopY2} 140 ${ulMidY} C ${rx-80} ${ulTopY2} ${rx-30} ${ulTopY1} ${rx} ${cornerY} ${upperInner_RtoL} Z`;
  const lowerLipPathString = `M ${lx} ${cornerY} ${lowerInner_LtoR} C ${cx2} ${llBotY} ${cx1} ${llBotY} ${lx} ${cornerY} Z`;
  const upperLipStrokeString = `M ${lx} ${cornerY} C ${lx+30} ${ulTopY1} ${lx+80} ${ulTopY2} 140 ${ulMidY} C ${rx-80} ${ulTopY2} ${rx-30} ${ulTopY1} ${rx} ${cornerY}`;
  const lowerLipStrokeString = `M ${lx} ${cornerY} C ${cx1} ${llBotY} ${cx2} ${llBotY} ${rx} ${cornerY}`;

  return (
    <div 
      className="min-h-screen w-full flex flex-col items-center justify-center overflow-hidden cursor-crosshair relative bg-black"
      onMouseMove={(e) => setMousePos({ x: e.clientX, y: e.clientY })}
    >
      {/* DYNAMIC SKY BACKGROUND (Fades in to keep the intro title screen pitch black) */}
      <div 
        className="absolute inset-0 pointer-events-none z-0"
        style={{
          background: floorColors.sky,
          opacity: showTitleCard ? 0 : 1,
          transition: 'opacity 1.5s ease-in-out'
        }}
      />

      {/* HARDWARE-ACCELERATED SVG FILTER FOR MULTI-COLOR DUPLICATION */}
      <svg width="0" height="0" className="absolute pointer-events-none">
        <defs>
          {/* Widened the filter boundaries so the far-reaching ghosts don't clip at the edges */}
          <filter id="glitch-trail" colorInterpolationFilters="sRGB" x="-200%" y="-20%" width="500%" height="140%">
            {/* Make the MAIN character semi-transparent so she blends with the ghosts */}
            <feColorMatrix in="SourceGraphic" type="matrix" values="
              1 0 0 0 0
              0 1 0 0 0
              0 0 1 0 0
              0 0 0 0.5 0" result="main" />

            {/* Ghost 1: Left Near */}
            <feOffset dx="0" dy="0" in="SourceGraphic" result="o1">
              <animate attributeName="dx" values="0; -120; -80; -150; -100" dur="15s" repeatCount="indefinite" />
            </feOffset>
            <feGaussianBlur stdDeviation="3" in="o1" result="blur1" />
            <feColorMatrix in="blur1" type="matrix" values="
              1 0 0 0 0
              0 1 0 0 0
              0 0 1 0 0
              0 0 0 0.45 0" result="c1" />

            {/* Ghost 2: Left Mid */}
            <feOffset dx="0" dy="0" in="SourceGraphic" result="o2">
              <animate attributeName="dx" values="0; -250; -180; -290; -220" dur="20s" repeatCount="indefinite" />
            </feOffset>
            <feGaussianBlur stdDeviation="6" in="o2" result="blur2" />
            <feColorMatrix in="blur2" type="matrix" values="
              1 0 0 0 0
              0 1 0 0 0
              0 0 1 0 0
              0 0 0 0.3 0" result="c2" />

            {/* Ghost 3: Left Far */}
            <feOffset dx="0" dy="0" in="SourceGraphic" result="o3">
              <animate attributeName="dx" values="0; -400; -320; -450; -380" dur="25s" repeatCount="indefinite" />
            </feOffset>
            <feGaussianBlur stdDeviation="12" in="o3" result="blur3" />
            <feColorMatrix in="blur3" type="matrix" values="
              1 0 0 0 0
              0 1 0 0 0
              0 0 1 0 0
              0 0 0 0.15 0" result="c3" />

            {/* Ghost 4: Right Near */}
            <feOffset dx="0" dy="0" in="SourceGraphic" result="o4">
              <animate attributeName="dx" values="0; 130; 90; 160; 110" dur="14s" repeatCount="indefinite" />
            </feOffset>
            <feGaussianBlur stdDeviation="4" in="o4" result="blur4" />
            <feColorMatrix in="blur4" type="matrix" values="
              1 0 0 0 0
              0 1 0 0 0
              0 0 1 0 0
              0 0 0 0.4 0" result="c4" />

            {/* Ghost 5: Right Far */}
            <feOffset dx="0" dy="0" in="SourceGraphic" result="o5">
              <animate attributeName="dx" values="0; 280; 210; 320; 250" dur="18s" repeatCount="indefinite" />
            </feOffset>
            <feGaussianBlur stdDeviation="8" in="o5" result="blur5" />
            <feColorMatrix in="blur5" type="matrix" values="
              1 0 0 0 0
              0 1 0 0 0
              0 0 1 0 0
              0 0 0 0.25 0" result="c5" />

            <feMerge>
              <feMergeNode in="c3" />
              <feMergeNode in="c2" />
              <feMergeNode in="c5" />
              <feMergeNode in="c1" />
              <feMergeNode in="c4" />
              <feMergeNode in="main" />
            </feMerge>
          </filter>
        </defs>
      </svg>

      <link rel="preconnect" href="https://fonts.googleapis.com" />
      <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
      <link href="https://fonts.googleapis.com/css2?family=MuseoModerno:ital,wght@0,100..900;1,100..900&family=Kapakana:wght@300..400&display=swap" rel="stylesheet" />
      <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Material+Symbols+Outlined:opsz,wght,FILL,GRAD@20..48,100..700,0..1,-50..200&icon_names=head_mounted_device,volume_off,auto_awesome,volume_up,diamond,stop,close,bedtime" />
      <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Material+Symbols+Outlined:opsz,wght,FILL,GRAD@20..48,100..700,0..1,-50..200&icon_names=photo_prints" />
      <link href="https://fonts.googleapis.com/css2?family=Libre+Baskerville:ital,wght@0,400..700;1,400..700&display=swap" rel="stylesheet" />
      <link href="https://fonts.googleapis.com/css2?family=Pinyon+Script&display=swap" rel="stylesheet" />

      {/* BACKGROUND STARFIELD */}
      <Starfield />

      {/* HORIZON BRONZE ARMY (Scattered pseudo-randomly across the full width) */}
      {Array.from({ length: 24 }).map((_, i) => {
        // Deterministic pseudo-random spread across the entire width (-5% to 95%)
        const horizontal = -5 + ((i * 41) % 100); 
        
        // Deterministic depth (0 to 12) mixed randomly so they don't form straight lines
        const depth = (i * 7) % 13; 
        
        const size = 55 - (depth * 2.5); // Shrinks from 55vh down into the distance
        const bottom = 48 + (depth * 0.35); // Slowly pushes up onto the horizon line
        const isVisible = showVideo && statueProgress >= i;
        
        return (
          <div
            key={`bronze-army-${i}`}
            className="absolute flex justify-center items-end"
            style={{
              left: `${horizontal}%`,
              bottom: `${bottom}%`,
              height: `${size}vh`,
              zIndex: Math.floor(8 - (depth * 0.5)), // Closer statues dynamically overlap further ones
              opacity: isVisible ? (0.4 - (depth * 0.02)) : 0, 
              pointerEvents: isVisible ? 'auto' : 'none', // Only clickable when visible
              transition: 'opacity 2.5s ease-in-out',
              // Ghostly hover animation
              animation: `bronzeHover ${7 + (i % 5)}s infinite ease-in-out`,
              animationDelay: `${(i % 7) * 0.5}s`,
              // PERFORMANCE FIX: Forces the browser to hardware-accelerate the animation on the GPU
              willChange: 'transform, opacity' 
            }}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img 
              src="https://www.venusofbenin.world/bronze.png" 
              alt="Bronze Statue"
              onClick={() => setShowPhoto(true)}
              className="h-full w-auto object-contain object-bottom cursor-pointer grayscale brightness-95 hover:brightness-125 transition-all duration-300"
              style={{
                transform: (i % 2 === 0) ? 'scaleX(-1)' : 'none',
                // PERFORMANCE FIX: Removed the heavy drop-shadow filter to drastically improve frame rates
                WebkitMaskImage: 'linear-gradient(to bottom, black 85%, transparent 100%)',
                maskImage: 'linear-gradient(to bottom, black 85%, transparent 100%)'
              }}
            />
          </div>
        );
      })}

      {/* CINEMATIC BLACK FADE OVERLAY */}
      <div 
        className="fixed inset-0 bg-black z-[9999] pointer-events-none transition-opacity duration-500 ease-in-out"
        style={{ opacity: fadeToBlack ? 1 : 0 }}
      />

      <div className="absolute inset-0 pointer-events-none" style={{ background: `radial-gradient(circle at center, ${ambientGlow} 0%, transparent 60%)`, opacity: (loadStage >= 2 && !showTitleCard) ? 1 : 0, transition: 'opacity 1s ease-in-out, background 1s ease' }}></div>
      <div className="absolute top-[50%] left-0 w-full h-[50%] overflow-hidden pointer-events-none z-0" style={{ perspective: '1000px', opacity: (loadStage >= 1 && !showTitleCard) ? 1 : 0, transition: 'opacity 0.5s ease-in-out, transform 1.2s cubic-bezier(0.34, 1.5, 0.64, 1)', transform: `scale(${isZoomedIn ? 1.3 : 1})` }}>
        <div className="absolute top-0 left-[-100%] w-[300%] h-[300%]" style={{ backgroundColor: currentBg, backgroundImage: `repeating-conic-gradient(${currentCheck} 0 90deg, transparent 0 180deg)`, backgroundSize: '100px 100px', backgroundPosition: '0 0', transformOrigin: 'top center', transform: 'rotateX(75deg)', transition: 'background-color 1s ease', animation: (loadStage >= 2 && !showTitleCard) ? 'floorGridSlide 60s cubic-bezier(0.2, 0.9, 0.3, 1) forwards' : 'none' }}></div>
        <div className="absolute top-0 left-0 w-full h-[40vh] bg-gradient-to-b from-[#000000] via-[#000000]/80 to-transparent" />
      </div>

      {/* HORIZON BLEND GRADIENT */}
      <div 
        className="absolute top-[50%] left-0 w-full h-[40vh] -translate-y-1/2 pointer-events-none z-[5]"
        style={{
          background: 'linear-gradient(to bottom, transparent 0%, #000000 40%, #000000 60%, transparent 100%)',
          opacity: (loadStage >= 1 && !showTitleCard) ? 1 : 0,
          transition: 'opacity 0.5s ease-in-out'
        }}
      />

      <style>
        {`
          @keyframes swing { 0% { transform: rotate(-5deg); } 50% { transform: rotate(5deg); } 100% { transform: rotate(-5deg); } }
          @keyframes hairSwing { 0% { transform: translateX(-50%) rotate(-1deg); } 50% { transform: translateX(-50%) rotate(1deg); } 100% { transform: translateX(-50%) rotate(-1deg); } }
          @keyframes floatZ { 0% { transform: translate(0, 0) scale(0.3) rotate(-15deg); opacity: 0; } 20% { opacity: 0.9; } 50% { transform: translate(40px, -150px) scale(1) rotate(15deg); } 80% { opacity: 0.9; } 100% { transform: translate(-30px, -350px) scale(1.5) rotate(-10deg); opacity: 0; } }
          @keyframes wakeRadiate { 0% { transform: scale(0.5); opacity: 0; border-width: 12px; } 5% { transform: scale(0.5); opacity: 1; border-width: 12px; } 100% { transform: scale(3.5); opacity: 0; border-width: 1px; } }
          @keyframes fallTextRight { 0% { transform: translateY(0) rotate(0deg); opacity: 0; } 10% { opacity: 1; } 90% { opacity: 1; } 100% { transform: translateY(110vh) rotate(360deg); opacity: 0; } }
          @keyframes fallTextLeft { 0% { transform: translateY(0) rotate(0deg); opacity: 0; } 10% { opacity: 1; } 90% { opacity: 1; } 100% { transform: translateY(110vh) rotate(-360deg); opacity: 0; } }
          
          /* FACE TUMBLE ANIMATIONS */
          @keyframes fallTumbleRight { 
            0% { transform: translateY(-50px) rotate(-20deg); opacity: 0; } 
            10% { opacity: 1; } 
            90% { opacity: 1; } 
            100% { transform: translateY(110vh) rotate(120deg); opacity: 0; } 
          }
          @keyframes fallTumbleLeft { 
            0% { transform: translateY(-50px) rotate(20deg); opacity: 0; } 
            10% { opacity: 1; } 
            90% { opacity: 1; } 
            100% { transform: translateY(110vh) rotate(-120deg); opacity: 0; } 
          }

          /* SMOOTH FLOOR INTRO SLIDE */
          @keyframes floorGridSlide {
            0% { background-position: 0 1500px; }
            100% { background-position: 0 0; }
          }

          @keyframes shimmerSweep { 0%, 85% { transform: translateY(-200px); opacity: 0; } 87% { opacity: 1; } 92% { transform: translateY(650px); opacity: 1; } 94%, 100% { transform: translateY(650px); opacity: 0; } }
          @keyframes anamorphicFlare { 0%, 88% { opacity: 0; transform: scaleX(0.1) scaleY(0.1); } 92% { opacity: 0.8; transform: scaleX(1) scaleY(1); } 94% { opacity: 1; transform: scaleX(1.8) scaleY(1.2); } 97% { opacity: 0; transform: scaleX(0.5) scaleY(0.5); } 100% { opacity: 0; } }
          @keyframes scleraIntroFlash { 0%, 12% { background-color: #ff0000; box-shadow: inset 0 0 40px 10px rgba(255, 255, 255, 0.7), inset 0 0 80px 20px #ff4500; filter: drop-shadow(0 0 25px rgba(255, 0, 0, 1)) drop-shadow(0 0 60px rgba(255, 69, 0, 0.9)) drop-shadow(0 0 100px rgba(255, 140, 0, 0.7)) brightness(1.4); } 13%, 29% { background-color: #f3e6bd; box-shadow: inset 0 0 0 transparent, inset 0 0 0 transparent; filter: drop-shadow(0 0 0 transparent) brightness(1); } 30%, 42% { background-color: #ff0000; box-shadow: inset 0 0 40px 10px rgba(255, 255, 255, 0.7), inset 0 0 80px 20px #ff4500; filter: drop-shadow(0 0 25px rgba(255, 0, 0, 1)) drop-shadow(0 0 60px rgba(255, 69, 0, 0.9)) drop-shadow(0 0 100px rgba(255, 140, 0, 0.7)) brightness(1.4); } 43%, 100% { background-color: #f3e6bd; box-shadow: inset 0 0 0 transparent, inset 0 0 0 transparent; filter: drop-shadow(0 0 0 transparent) brightness(1); } }
          .sclera-intro-anim { animation: scleraIntroFlash 2s ease-in-out forwards; }
          @keyframes rhinestoneTwinkle { 0%, 100% { transform: scale(0.3) rotate(0deg); opacity: 0.3; filter: drop-shadow(0 0 0px transparent); } 50% { transform: scale(1.2) rotate(25deg); opacity: 1; filter: drop-shadow(0 0 5px #ffffff); } }
          .rhinestone-twinkle, .green-rhinestone-twinkle { animation: rhinestoneTwinkle 2.5s ease-in-out infinite; }
          .swing-anim { animation: swing 3.5s ease-in-out infinite; transform-origin: 50% 10px; }
          .swing-anim-delayed { animation: swing 4.2s ease-in-out infinite reverse; transform-origin: 50% 10px; }
          .hair-strand-anim { animation: hairSwing 6s ease-in-out infinite; transform-origin: top center; }
          .wake-radiate { animation: wakeRadiate 3.5s cubic-bezier(0.1, 0.8, 0.3, 1) both; }
          .flare-anim-left { animation: anamorphicFlare 7s infinite ease-in-out both; }
          .flare-anim-right { animation: anamorphicFlare 8.5s infinite ease-in-out 3.5s both; }
          .shimmer-anim-left { animation: shimmerSweep 7s infinite linear both; }
          .shimmer-anim-right { animation: shimmerSweep 8.5s infinite linear 3.5s both; }
          @keyframes pieFadeIn { 0% { opacity: 0; } 100% { opacity: 1; } }
          @keyframes headpieceSpin { 0% { transform: rotate(0deg); } 50% { transform: rotate(360deg); } 100% { transform: rotate(0deg); } }
          @keyframes counterHeadpieceSpin { 0% { transform: translate(-50%, -50%) rotate(0deg); } 50% { transform: translate(-50%, -50%) rotate(-360deg); } 100% { transform: translate(-50%, -50%) rotate(0deg); } }
          @keyframes headpieceSpinAlt { 0% { transform: rotate(0deg); } 50% { transform: rotate(360deg); } 100% { transform: rotate(0deg); } }
          @keyframes counterHeadpieceSpinAlt { 0% { transform: translate(-50%, -50%) rotate(0deg); } 50% { transform: translate(-50%, -50%) rotate(-360deg); } 100% { transform: translate(-50%, -50%) rotate(0deg); } }
          @keyframes ringPulse { 0% { opacity: 0; transform: scale(0.8); } 15% { opacity: 1; transform: scale(1); } 100% { opacity: 0; transform: scale(1.4); } }
          .loop-anim { animation: ringPulse 2.5s infinite cubic-bezier(0.1, 0.8, 0.3, 1); transform-box: fill-box; transform-origin: center; }
          
          /* GENTLE CORAL BEAD SWAY ANIMATION - Reduced from 3deg to 0.8deg for a much tighter, heavier sway */
          @keyframes beadSway { 0% { transform: rotate(-0.8deg); } 100% { transform: rotate(0.8deg); } }

          /* EYE FLARE ANIMATIONS - Updated for Guaranteed Sync on Appearance */
          @keyframes etherealBloom { 0% { opacity: 0; transform: scale(0.7); } 10%, 75% { opacity: 0.95; transform: scale(1.1); } 90%, 100% { opacity: 0; transform: scale(0.8); } }
          @keyframes flareStretchH { 0%, 100% { transform: scaleX(0.85); } 50% { transform: scaleX(1.25); } }
          @keyframes flareStretchV { 0%, 100% { transform: scaleY(0.85); } 50% { transform: scaleY(1.25); } }
          @keyframes mesmerizingSpin { 0% { transform: rotate(0deg); filter: hue-rotate(0deg); } 50% { transform: rotate(180deg); filter: hue-rotate(60deg); } 100% { transform: rotate(360deg); filter: hue-rotate(0deg); } }
          @keyframes corePulse { 0%, 100% { transform: scale(0.8); opacity: 0.7; } 50% { transform: scale(1.4); opacity: 1; } }

          /* ULTRA-THIN, SHORT LASER DASHES */
          @keyframes laserStream { from { stroke-dashoffset: 0; } to { stroke-dashoffset: -120; } }
          .laser-particle-base { stroke-dasharray: 2 45; animation: laserStream 0.6s linear infinite; }
          .laser-particle-fast { stroke-dasharray: 2 45; animation: laserStream 0.3s linear infinite; }
          .laser-particle-slow { stroke-dasharray: 2 45; animation: laserStream 0.9s linear infinite; }
          
          /* ETHEREAL TEXT BLINK */
          @keyframes etherealTextBlink { 
            0%, 100% { opacity: 0.3; filter: drop-shadow(0 0 2px rgba(254, 217, 89, 0.1)); } 
            50% { opacity: 1; filter: drop-shadow(0 0 12px rgba(254, 217, 89, 0.8)) drop-shadow(0 0 25px rgba(254, 217, 89, 0.5)); } 
          }

          /* GHOSTLY BRONZE HOVER */
          @keyframes bronzeHover { 
            0%, 100% { transform: translateY(0); } 
            50% { transform: translateY(-15px); } 
          }

          /* MONEY MODE DIFFUSED GLOW */
          @keyframes moneyOutlinePulse {
            0%, 100% { filter: drop-shadow(0 0 10px #4ade80) drop-shadow(0 0 20px rgba(74, 222, 128, 0.8)) drop-shadow(0 0 40px rgba(74, 222, 128, 0.5)); }
            50% { filter: drop-shadow(0 0 15px #22c55e) drop-shadow(0 0 30px rgba(34, 197, 94, 0.9)) drop-shadow(0 0 60px rgba(34, 197, 94, 0.6)); }
          }
          .money-mode-outline {
            animation: moneyOutlinePulse 0.8s infinite alternate;
          }
          .material-symbols-outlined {
            font-family: "Material Symbols Outlined";
            font-weight: normal;
            font-style: normal;
            font-size: 24px;
            line-height: 1;
            letter-spacing: normal;
            text-transform: none;
            display: inline-block;
            white-space: nowrap;
            word-wrap: normal;
            direction: ltr;
            -webkit-font-feature-settings: "liga";
            -webkit-font-smoothing: antialiased;
            font-variation-settings: "FILL" 0, "wght" 400, "GRAD" 0, "opsz" 24;
          }

        `}
      </style>

      {/* VIDEO CONTROLS BAR (BOTTOM CENTERED) */}
      <div className={`fixed bottom-4 left-1/2 -translate-x-1/2 z-[9500] flex flex-row items-center justify-center gap-6 md:gap-10 transition-all duration-500 ${(showVideo && !isFullscreenVideo) ? 'opacity-100 translate-y-0 pointer-events-auto' : 'opacity-0 pointer-events-none translate-y-4'}`}>
        
        {/* VIDEO TITLE OVERLAY */}
        <div 
          className="pointer-events-none transition-all duration-1000 ease-in-out flex items-center"
          style={{ opacity: showVideoTitle ? 1 : 0 }}
        >
          <span 
            className="uppercase tracking-wider whitespace-nowrap"
            style={{ 
              color: '#fed959',
              fontFamily: "'Google Sans Code', sans-serif",
              fontSize: '10px'
            }}
          >
            Benin bronze auction, christies, 1987
          </span>
        </div>

        {/* TIMER */}
        <div 
          className="uppercase tracking-wider whitespace-nowrap"
          style={{ 
            color: '#fed959',
            fontFamily: "'Google Sans Code', sans-serif",
            fontSize: '10px'
          }}
        >
          [ -{Math.floor(Math.max(0, 163 - videoElapsed) / 60)}:{String(Math.floor(Math.max(0, 163 - videoElapsed) % 60)).padStart(2, '0')} ]
        </div>
      </div>

      {/* BOTTOM RIGHT ACTION BUTTONS (Stop Video & Sleep Toggle) */}
      <div className={`fixed bottom-4 right-6 z-[9500] flex flex-row items-center gap-4 md:gap-5 transition-all duration-500 ${(introDone && !isFullscreenVideo) ? 'opacity-100 translate-y-0 pointer-events-auto' : 'opacity-0 pointer-events-none translate-y-4'}`}>
        
        {/* STOP VIDEO BUTTON (Only visible during video) */}
        {showVideo && (
          <button 
            onClick={handleStopVideo}
            className="flex items-center justify-center hover:scale-110 active:scale-95 transition-transform duration-200 drop-shadow-[0_2px_4px_rgba(0,0,0,0.8)]"
            aria-label="Stop Video"
          >
            <svg xmlns="http://www.w3.org/2000/svg" height="28px" viewBox="0 0 24 24" width="28px" fill="#fed959">
              <rect x="6" y="6" width="12" height="12" rx="2" ry="2"/>
            </svg>
          </button>
        )}

        {/* SLEEP TOGGLE BUTTON */}
        <button 
          onClick={() => setIsAsleep(prev => !prev)}
          className="flex items-center justify-center hover:scale-110 active:scale-95 transition-transform duration-200 drop-shadow-[0_2px_4px_rgba(0,0,0,0.8)]"
          aria-label="Toggle Sleep Mode"
        >
          <svg
            xmlns="http://www.w3.org/2000/svg"
            viewBox="0 0 24 24"
            width="28px"
            height="28px"
            fill={isAsleep ? '#10b981' : '#fed959'}
            aria-hidden="true"
          >
            <path d="M9.37 5.51A7 7 0 0 0 12 19a7 7 0 0 0 6.4-4.17.75.75 0 0 0-.86-1.03A5.5 5.5 0 0 1 10.2 6.46a.75.75 0 0 0-.83-.95Z" />
          </svg>
        </button>
        {/* VIEW ARCHIVE PHOTO BUTTON */}
        <button 
          onClick={() => setShowPhoto(true)}
          className="flex items-center justify-center hover:scale-110 active:scale-95 transition-transform duration-200 drop-shadow-[0_2px_4px_rgba(0,0,0,0.8)]"
          aria-label="View Archive Photo"
        >
          <span className="material-symbols-outlined notranslate" aria-hidden="true" style={{ fontSize: '28px', color: '#fed959', fontFamily: '"Material Symbols Outlined"', fontVariationSettings: '"FILL" 0, "wght" 400, "GRAD" 0, "opsz" 24' }}>photo_prints</span>
        </button>
      </div>

      {/* ARCHIVE PHOTO OVERLAY */}
      <div 
        className={`fixed inset-0 z-[9800] flex items-center justify-center p-4 transition-all duration-500 ${showPhoto ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'}`}
        onClick={() => setShowPhoto(false)}
      >
        <div 
          className="relative flex items-center justify-center max-w-5xl max-h-[90vh]"
          onClick={(e) => e.stopPropagation()}
          style={{
            transform: showPhoto ? 'scale(1) translateY(0)' : 'scale(0.9) translateY(40px)',
            transition: 'transform 0.5s cubic-bezier(0.34, 1.5, 0.64, 1)'
          }}
        >
          <div className="flex flex-col md:flex-row items-center gap-4">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/head.png"
              alt="Head image 1"
              className="max-w-full md:max-w-[42vw] max-h-[40vh] md:max-h-[85vh] object-contain"
            />
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/head2.png"
              alt="Head image 2"
              className="max-w-full md:max-w-[42vw] max-h-[40vh] md:max-h-[85vh] object-contain"
            />
          </div>
        </div>
      </div>

      {/* FULLSCREEN JUMPCUT OVERLAY */}
      <div 
        className="fixed inset-0 z-[9000] bg-black pointer-events-none flex items-center justify-center overflow-hidden"
        style={{ opacity: isFullscreenVideo ? 1 : 0, transition: 'opacity 0.8s ease-in-out' }}
      >
        {showVideo && (
          <iframe
            className="absolute w-[150vw] h-[150vh] top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 grayscale"
            src={`https://www.youtube.com/embed/n1_04eku2jQ?start=17&autoplay=1&mute=1&controls=0&modestbranding=1`}
            title="Fullscreen Video Overlay"
            frameBorder="0"
            allow="autoplay; encrypted-media; gyroscope; picture-in-picture"
          ></iframe>
        )}
      </div>

      {/* CENTER SFX FOR BUTTON CLICK */}
      <CenterComicSound text={centerSfxText} isVisible={showCenterSfx} />

      {/* CINEMATIC TITLE CARD */}
      <TitleScreen
        isVisible={showTitleCard}
        isTitleVisible={showTitleText}
        isStartVisible={showStartBtn}
        onStart={handleStartClick}
        primaryColor={titlePrimaryColor}
        shadowColor={titleShadowColor}
        shadowDirection={shadowDirection}
      />

      {/* MONEY RAIN */}
      <MoneyParticleSystem active={isRainingMoney} />

      {/* PERSPECTIVE PAN WRAPPER */}
      <div 
        style={{ 
          transition: 'transform 1.2s cubic-bezier(0.34, 1.5, 0.64, 1), opacity 1s ease-in-out', 
          transform: `translate(${panX}px, ${panY + (isZoomedIn ? 60 : 0)}px) scale(${isZoomedIn ? 1.6 : 1})`, 
          transformOrigin: 'center 45%',
          opacity: showTitleCard ? 0 : 1 
        }} 
        className="flex items-center justify-center z-10 w-full absolute inset-0"
      >
        
        {/* CHARACTER FACE CONTAINER - GLITCH AND SLIDE DOWN LOGIC HERE */}
        <div 
          className="relative w-[700px] h-[600px] flex items-center justify-center z-10" 
          style={{ 
            opacity: loadStage >= 1 ? 1 : 0, 
            transition: `opacity 0.5s ease-in-out, transform ${isSubmerged ? '5s ease-in-out' : '1.2s cubic-bezier(0.34, 1.5, 0.64, 1)'}`, 
            transform: `translateY(${isSubmerged ? 'calc(50vh + 50px)' : '-60px'}) rotate(${faceTilt}deg)`,
            filter: isGlitching ? 'url(#glitch-trail)' : 'none'
          }}
        >
          
          {/* CHARACTER INNER WRAPPER FOR MONEY CUTOUT OUTLINE */}
          <div className={`absolute inset-0 w-full h-full transition-all duration-500 ${isRainingMoney ? 'money-mode-outline' : ''}`}>
            
            {/* HAIR STRANDS */}
          <div className="absolute left-[120px] z-[500] pointer-events-none" style={{ top: '-480px', opacity: (loadStage >= 2 && !showTitleCard && !isSubmerged) ? 0.9 : 0, transition: 'opacity 1s ease-in-out', transform: 'translateX(-50%)', transformOrigin: 'top center' }}>
          </div>
          <div className="absolute right-[0px] z-[500] pointer-events-none" style={{ top: '-2000px', opacity: (loadStage >= 2 && !showTitleCard && !isSubmerged) ? 0.9 : 0, transition: 'opacity 1s ease-in-out', transform: 'translateX(50%)', transformOrigin: 'top center' }}>
            <svg width="250" height="2700" viewBox="0 -2000 250 2700" className="hair-strand-anim" style={{ animationDelay: '-3s' }}>
              <path d="M 125 -2000 C 125 -1000, 125 -500, 125 0 C 250 150, 250 250, 125 300 C 0 350, 0 450, 125 500 C 200 540, 200 600, 125 630 C 75 650, 75 680, 125 700" fill="none" stroke={hairColor} strokeWidth="1.2" opacity="0.6" style={{ transition: 'stroke 1s ease-in-out' }} />
            </svg>
          </div>

          {/* EXTENDED ROUNDED DOME FOR HEAD SILHOUETTE */}
          <div className="absolute bg-[#000000] pointer-events-none z-0" style={{ top: '-3000px', left: '0px', width: '100%', height: '3000px', borderRadius: '50% 50% 0 0 / 10% 10% 0 0' }} />

          {/* WRAPPER FOR RED PIE */}
          <div className="absolute top-[35%] left-1/2 transform -translate-x-1/2 -translate-y-1/2 w-[1200px] h-[1200px] pointer-events-none z-[-50]" style={{ opacity: (showVideo || isGlitching || isSubmerged) ? 0 : 0.8, visibility: isGlitching ? 'hidden' : 'visible', transition: isGlitching ? 'none' : 'opacity 0.8s ease-in-out' }}>
            {showHeadpiece && (
              <div className="absolute inset-0" style={{ animation: `${spinTrigger % 2 === 0 ? 'headpieceSpin' : 'headpieceSpinAlt'} 40s ease-in-out both` }}>
                <div className="absolute inset-0 overflow-hidden" style={{ WebkitMaskImage: 'radial-gradient(circle at center, transparent 320px, black 450px)', maskImage: 'radial-gradient(circle at center, transparent 320px, black 450px)' }}>
                  <div className="absolute inset-0 rounded-full border-2" style={{ borderColor: headpieceColorHex, opacity: 0, animation: 'pieFadeIn 2s ease-in-out forwards', animationDelay: '0.2s', boxShadow: `0 0 25px 2px rgba(${headpieceColorRgb}, 0.7), inset 0 0 25px 2px rgba(${headpieceColorRgb}, 0.7)` }} />
                  {[0, 18, 36, 54, 72, 90, 108, 126, 144, 162].map((angle, i) => (
                    <div key={angle} className="absolute top-0 left-1/2 w-[2px] h-full" style={{ backgroundColor: headpieceColorHex, transform: `translateX(-50%) rotate(${angle}deg)`, opacity: 0, animation: 'pieFadeIn 1s ease-in-out forwards', animationDelay: `${0.8 + i * 0.15}s`, boxShadow: `0 0 15px 2px rgba(${headpieceColorRgb}, 0.9)` }} />
                  ))}
                </div>

                {[0, 18, 36, 54, 72, 90, 108, 126, 144, 162, 180, 198, 216, 234, 252, 270, 288, 306, 324, 342].map((deg, i) => {
                  const rad = deg * (Math.PI / 180);
                  const r = 600;
                  const cx = 600;
                  const cy = 600;
                  const x = cx + r * Math.sin(rad);
                  const y = cy - r * Math.cos(rad);

                  const rLens = [300, 600, 300, 300, 600, 300, 600, 600, 300, 600, 300, 600, 300, 300, 600, 300, 600, 600, 300, 600];
                  const rDurs = [5, 8, 4, 11, 7, 9, 6, 12, 5, 10, 8, 7, 9, 5, 11, 6, 8, 12, 5, 7];
                  const rDels = [1.2, 0.4, 3.5, 0.8, 4.1, 2.0, 5.5, 1.8, 0.2, 6.3, 2.9, 0.5, 1.5, 4.4, 2.2, 3.1, 1.9, 0.7, 3.8, 2.5];
                  const rLens4 = [600, 300, 600, 300, 300, 600, 300, 300, 600, 300, 600, 300, 600, 600, 300, 600, 300, 300, 600, 300];
                  const rDurs4 = [6, 10, 5, 9, 12, 4, 8, 7, 11, 5, 9, 6, 10, 4, 8, 12, 5, 7, 11, 6];
                  const rDels4 = [0.5, 2.1, 4.8, 1.3, 5.2, 0.9, 3.4, 6.1, 2.7, 1.8, 4.5, 0.3, 5.8, 3.2, 1.1, 4.9, 2.6, 5.4, 0.6, 3.9];
                  const rLens5 = [300, 300, 600, 600, 300, 600, 600, 300, 300, 600, 300, 300, 600, 600, 300, 600, 600, 300, 300, 600];
                  const rDurs5 = [9, 5, 11, 6, 8, 12, 4, 10, 7, 5, 11, 4, 9, 7, 12, 5, 8, 6, 10, 11];
                  const rDels5 = [3.1, 5.7, 1.4, 4.2, 0.8, 6.5, 2.3, 5.1, 1.9, 3.6, 0.4, 4.7, 2.8, 6.2, 1.6, 5.3, 3.7, 0.2, 4.1, 2.5];
                  
                  const flareContent = (
                    <>
                      <path d="M 150 35 L 152 48 L 165 50 L 152 52 L 150 65 L 148 52 L 135 50 L 148 48 Z" fill="#ffffff" style={{ filter: 'blur(0.5px)' }} />
                      <ellipse cx="150" cy="50" rx="140" ry="2" fill={headpieceColorHex} style={{ filter: 'blur(3px)' }} />
                      <ellipse cx="150" cy="50" rx="70" ry="1" fill="#ffffff" style={{ filter: 'blur(1px)' }} />
                      <circle cx="150" cy="50" r="4" fill="#ffffff" style={{ filter: 'blur(2px)' }} />
                      <circle cx="150" cy="50" r="2" fill="#ffffff" />
                      <line x1="0" y1="50" x2="300" y2="50" stroke="#ffffff" strokeWidth="0.5" opacity="0.8" />
                    </>
                  );

                  const longFlareContent = (
                    <>
                      <path d="M 300 35 L 302 48 L 315 50 L 302 52 L 300 65 L 298 52 L 285 50 L 298 48 Z" fill="#ffffff" style={{ filter: 'blur(0.5px)' }} />
                      <ellipse cx="300" cy="50" rx="280" ry="2" fill={headpieceColorHex} style={{ filter: 'blur(3px)' }} />
                      <ellipse cx="300" cy="50" rx="140" ry="1" fill="#ffffff" style={{ filter: 'blur(1px)' }} />
                      <circle cx="300" cy="50" r="4" fill="#ffffff" style={{ filter: 'blur(2px)' }} />
                      <circle cx="300" cy="50" r="2" fill="#ffffff" />
                      <line x1="0" y1="50" x2="600" y2="50" stroke="#ffffff" strokeWidth="0.5" opacity="0.8" />
                    </>
                  );

                  return (
                    <div key={`flare-wrapper-${deg}`} className="absolute pointer-events-none flex items-center justify-center w-[600px] h-[100px]" style={{ left: `${x}px`, top: `${y}px`, mixBlendMode: 'screen', animation: `${spinTrigger % 2 === 0 ? 'counterHeadpieceSpin' : 'counterHeadpieceSpinAlt'} 40s ease-in-out both` }}>
                      <svg width="300" height="100" viewBox="0 0 300 100" className="absolute" style={{ animation: 'anamorphicFlare 6s infinite ease-in-out', animationDelay: `${i * 0.3}s`, opacity: 0 }}>{flareContent}</svg>
                      <svg width="600" height="100" viewBox="0 0 600 100" className="absolute" style={{ animation: 'anamorphicFlare 12s infinite ease-in-out', animationDelay: `${(19 - i) * 0.6}s`, opacity: 0 }}>{longFlareContent}</svg>
                      <svg width={rLens[i]} height="100" viewBox={`0 0 ${rLens[i]} 100`} className="absolute" style={{ animation: `anamorphicFlare ${rDurs[i]}s infinite ease-in-out`, animationDelay: `${rDels[i]}s`, opacity: 0 }}>{rLens[i] === 600 ? longFlareContent : flareContent}</svg>
                      <svg width={rLens4[i]} height="100" viewBox={`0 0 ${rLens4[i]} 100`} className="absolute" style={{ animation: `anamorphicFlare ${rDurs4[i]}s infinite ease-in-out`, animationDelay: `${rDels4[i]}s`, opacity: 0 }}>{rLens4[i] === 600 ? longFlareContent : flareContent}</svg>
                      <svg width={rLens5[i]} height="100" viewBox={`0 0 ${rLens5[i]} 100`} className="absolute" style={{ animation: `anamorphicFlare ${rDurs5[i]}s infinite ease-in-out`, animationDelay: `${rDels5[i]}s`, opacity: 0 }}>{rLens5[i] === 600 ? longFlareContent : flareContent}</svg>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* WAKE PULSE */}
          {wakePulse && (
            <div className="absolute inset-0 flex items-center justify-center pointer-events-none z-0">
              <div className="absolute w-[400px] h-[400px] rounded-full wake-radiate" style={{ borderColor: faceShadowColor, borderStyle: 'solid', animationDelay: '0.6s', boxShadow: `0 0 30px ${faceShadowColor}, inset 0 0 30px ${faceShadowColor}`, transition: 'box-shadow 1s ease, border-color 1s ease' }}></div>
              <div className="absolute w-[400px] h-[400px] rounded-full wake-radiate" style={{ borderColor: faceShadowColor, borderStyle: 'solid', animationDelay: '1.2s', boxShadow: `0 0 30px ${faceShadowColor}, inset 0 0 30px ${faceShadowColor}`, transition: 'box-shadow 1s ease, border-color 1s ease' }}></div>
              <div className="absolute w-[400px] h-[400px] rounded-full wake-radiate" style={{ borderColor: faceShadowColor, borderStyle: 'solid', animationDelay: '1.8s', boxShadow: `0 0 30px ${faceShadowColor}, inset 0 0 30px ${faceShadowColor}`, transition: 'box-shadow 1s ease, border-color 1s ease' }}></div>
            </div>
          )}

          {/* EARRINGS */}
          <Earring mouseX={mousePos.x} mouseY={mousePos.y} isLeft={true} faceTilt={faceTilt} variant={earringVariant} onHoverStart={handleEarringHoverStart} onHoverEnd={handleEarringHoverEnd} isQuietMode={isQuietMode} ignoreMouse={showVideo} />
          <Earring mouseX={mousePos.x} mouseY={mousePos.y} isLeft={false} faceTilt={faceTilt} variant={earringVariant} onHoverStart={handleEarringHoverStart} onHoverEnd={handleEarringHoverEnd} isQuietMode={isQuietMode} ignoreMouse={showVideo} />

          {/* NECK & COMIC PORTAL WRAPPER */}
          <div 
            className="absolute left-1/2 z-[5] pointer-events-none flex justify-center" 
            style={{ 
              top: '310px', 
              width: '800px', 
              height: '500px', 
              transform: `translateX(-50%) rotate(${-faceTilt * 0.75}deg)`, 
              transformOrigin: 'center top' 
            }}
          >
            {/* PORTAL BACK RIM & VOID */}
            <div className="absolute z-[1] flex items-center justify-center" style={{ bottom: '10px', width: '560px', height: '160px' }}>
              <div className="absolute w-full h-full bg-[#050505] rounded-[100%] overflow-hidden" style={{ boxShadow: `inset 0 20px 40px -10px ${faceShadowColor}`, transition: 'box-shadow 1s ease' }}>
                <div className="absolute top-[30%] left-1/2 w-[80%] h-[80%] border-t border-[rgba(255,255,255,0.15)] rounded-[100%] transform -translate-x-1/2"></div>
                <div className="absolute top-[55%] left-1/2 w-[50%] h-[50%] border-t border-[rgba(255,255,255,0.05)] rounded-[100%] transform -translate-x-1/2"></div>
              </div>
              <svg className="absolute w-full h-full overflow-visible" viewBox="0 0 560 160">
                <path d="M 0 80 A 280 80 0 0 1 560 80" fill="none" stroke={faceShadowColor} strokeWidth="12" style={{ filter: 'blur(8px)', transition: 'stroke 1s ease' }} />
              </svg>
            </div>

            {/* UNIFIED NECK */}
            <div className="absolute z-[2]" style={{ top: '0', width: '800px', height: '450px', WebkitMaskImage: 'linear-gradient(to bottom, black 85%, transparent 100%)', maskImage: 'linear-gradient(to bottom, black 85%, transparent 100%)' }}>
              <svg className="w-full h-full overflow-visible" viewBox="0 0 800 450">
                <defs>
                  <path id="body-path" d="M 335 0 L 335 130 C 335 160, 260 160, 220 160 C 190 160, 180 350, 160 450 L 640 450 C 620 350, 610 160, 580 160 C 540 160, 465 160, 465 130 L 465 0 Z" />
                  <path id="body-sides" d="M 335 0 L 335 130 C 335 160, 260 160, 220 160 C 190 160, 180 350, 160 450 M 640 450 C 620 350, 610 160, 580 160 C 540 160, 465 160, 465 130 L 465 0" />
                  <clipPath id="body-clip"><use href="#body-path" /></clipPath>
                  <linearGradient id="chin-shadow" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#000000" stopOpacity="1" />
                    <stop offset="60%" stopColor="#000000" stopOpacity="0.8" />
                    <stop offset="100%" stopColor="#000000" stopOpacity="0" />
                  </linearGradient>
                </defs>
                <use href="#body-path" fill="#000000" />
                <g clipPath="url(#body-clip)">
                  <use href="#body-sides" fill="none" stroke={faceShadowColor} strokeWidth="50" style={{ filter: 'blur(20px)', transition: 'stroke 1s ease' }} />
                  <use href="#body-sides" fill="none" stroke="#000000" strokeWidth="15" style={{ filter: 'blur(6px)' }} />
                </g>
                <rect x="335" y="0" width="130" height="150" fill="url(#chin-shadow)" />
              </svg>
            </div>

            {/* PORTAL FRONT RIM */}
            <div className="absolute z-[3] flex items-center justify-center" style={{ bottom: '10px', width: '560px', height: '160px' }}>
              <svg className="absolute w-full h-full overflow-visible" viewBox="0 0 560 160">
                <path d="M 0 80 A 280 80 0 0 0 560 80" fill="none" stroke={faceShadowColor} strokeWidth="12" style={{ filter: 'blur(8px)', transition: 'stroke 1s ease' }} />
              </svg>
            </div>
          </div>

          {/* FACE SHADOW GLOW */}
          <div className="absolute inset-0 z-10" style={{ top: '-250px', background: `radial-gradient(circle at 50% 90%, #000000 50%, ${faceShadowColor} 85%, #000000 100%)`, borderRadius: '0 0 50% 50% / 0 0 70% 70%', transition: 'background 1s ease' }}>
            <div className="absolute inset-0 z-20" style={{ background: 'linear-gradient(to bottom, #000000 0%, #000000 35%, transparent 65%)', borderRadius: '0 0 50% 50% / 0 0 70% 70%' }} />
            <div className="absolute inset-0 z-10" style={{ opacity: 0.85, borderRadius: '0 0 50% 50% / 0 0 70% 70%', boxShadow: `inset 0 -60px 100px -20px ${faceShadowColor}, inset 0 0 35px 15px #000000`, transition: 'box-shadow 1s ease, opacity 1s ease' }} />
          </div>

          <div className="flex flex-col items-center gap-12 z-[450] relative mt-12">
            <div className="relative flex gap-32">
              {/* BLUSH */}
              {lipVariant === 'blush-red-pink' && (
                <>
                  <div className="absolute pointer-events-none z-10" style={{ width: '240px', height: '140px', background: 'radial-gradient(ellipse at center, rgba(255,20,147,0.4) 0%, rgba(255,20,147,0.15) 50%, transparent 85%)', top: '105px', left: '10px', filter: 'blur(8px)', opacity: isQuietMode ? 0 : 1, transition: 'opacity 1s ease' }} />
                  <div className="absolute pointer-events-none z-10" style={{ width: '240px', height: '140px', background: 'radial-gradient(ellipse at center, rgba(255,20,147,0.4) 0%, rgba(255,20,147,0.15) 50%, transparent 85%)', top: '105px', right: '10px', filter: 'blur(8px)', opacity: isQuietMode ? 0 : 1, transition: 'opacity 1s ease' }} />
                </>
              )}

              {/* EYES */}
              <Eye mouseX={mousePos.x} mouseY={mousePos.y} isBlinking={isBlinking} flipLashes={false} browLift={mouthShape.browLift + introBrowLift + (isFrozen ? 0.2 : 0)} saccadeOffset={isFrozen ? { x: 0, y: 0 } : saccadeOffset} browType={browType} showPupils={showPupils} forcedLook={activeForcedLook} isExpanded={introEyeExpand} lipVariant={lipVariant} isAsleep={isAsleep} faceTilt={faceTilt} isPouting={isPouting || isVideoPouting || (showSfx && sfxText.includes('MSTCH')) || dollarEyes} forceDeepSquint={isVideoSquinting} isWinking={winkState === 'left'} wakePulse={wakePulse} onMarkHoverStart={handleMarkHoverStart} onMarkHoverEnd={handleMarkHoverEnd} hasExtraLashes={hasExtraLashes} scleraIntroAnim={isScleraAnimating} isQuietMode={isQuietMode} dollarEyes={dollarEyes} lipStrokeColor={lipStrokeMain} makeupStyle={makeupStyle} showFlares={isZoomedIn} />
              <Eye mouseX={mousePos.x} mouseY={mousePos.y} isBlinking={isBlinking} flipLashes={true} browLift={mouthShape.browLift + introBrowLift + (isFrozen ? 0.2 : 0)} saccadeOffset={isFrozen ? { x: 0, y: 0 } : saccadeOffset} browType={browType} showPupils={showPupils} forcedLook={activeForcedLook} isExpanded={introEyeExpand} lipVariant={lipVariant} isAsleep={isAsleep} faceTilt={faceTilt} isPouting={isPouting || isVideoPouting || (showSfx && sfxText.includes('MSTCH')) || dollarEyes} forceDeepSquint={isVideoSquinting} isWinking={winkState === 'right'} wakePulse={wakePulse} onMarkHoverStart={handleMarkHoverStart} onMarkHoverEnd={handleMarkHoverEnd} hasExtraLashes={hasExtraLashes} scleraIntroAnim={isScleraAnimating} isQuietMode={isQuietMode} dollarEyes={dollarEyes} lipStrokeColor={lipStrokeMain} makeupStyle={makeupStyle} showFlares={isZoomedIn} />
              
              {/* BEAUTY MARKS */}
              <div className="absolute rounded-full pointer-events-none z-40" style={{ width: '7px', height: '7px', backgroundColor: '#f3e6bd', top: '-140px', right: '15px', filter: 'blur(0.5px)', opacity: 0.9, boxShadow: '1px 1px 2px rgba(0,0,0,0.4)', transform: `translateY(${-(mouthShape.browLift + introBrowLift) * 15 + (winkState === 'right' ? 8 : (isPouting || isVideoSquinting) ? 12 : isAsleep ? 3 : 0)}px)`, transition: 'transform 0.1s ease-out, opacity 1s ease' }} />
              <div className="absolute rounded-full pointer-events-none z-40" style={{ width: '6.5px', height: '6.5px', backgroundColor: '#f3e6bd', top: '360px', left: '130px', filter: 'blur(0.5px)', opacity: 0.85, boxShadow: '1px 1px 2px rgba(0,0,0,0.4)', transform: `translateY(${mouthShape.open * 20}px)`, transition: 'transform 0.1s ease-out, opacity 1s ease' }} />

              {/* CYBERPUNK GLASS VISOR (Only visible when zoomed in & randomized on mount) */}
              {false && (
                <div
                  className="absolute z-[100] pointer-events-none flex items-center justify-center overflow-hidden"
                  style={{
                    width: '760px',
                    height: '190px',
                    top: '60px',
                    left: '50%',
                    transform: `translateX(-50%) ${isZoomedIn ? 'scale(1) translateY(0)' : 'scale(0.9) translateY(-40px)'}`,
                    opacity: isZoomedIn ? 1 : 0,
                    transition: 'opacity 0.8s ease-out 0.2s, transform 0.8s cubic-bezier(0.34, 1.5, 0.64, 1) 0.2s',
                    borderRadius: '20px 20px 250px 250px / 20px 20px 160px 160px',
                    background: 'linear-gradient(180deg, rgba(67, 20, 7, 0.8) 0%, rgba(249, 115, 22, 0.3) 100%)',
                    backdropFilter: 'blur(6px)',
                    WebkitBackdropFilter: 'blur(6px)',
                    boxShadow: 'inset 0 12px 20px rgba(255,255,255,0.2), inset 0 -15px 30px rgba(0,0,0,0.6), 0 30px 40px rgba(0,0,0,0.7), 0 0 50px rgba(249, 115, 22, 0.2)',
                    borderTop: '3px solid rgba(255,255,255,0.5)',
                    borderBottom: '2px solid rgba(249, 115, 22, 0.8)'
                  }}
                >
                  {/* Embossed 'VENUS' Text */}
                  <span
                    className="font-black tracking-[0.8em] pl-[0.8em] relative z-10"
                    style={{
                      fontFamily: "'MuseoModerno', sans-serif",
                      fontSize: '1.5rem',
                      color: 'rgba(194, 65, 12, 0.4)', // Dark orange-transparent fill
                      textShadow: '1px 1px 3px rgba(255,255,255,0.3), -2px -2px 5px rgba(0,0,0,0.9), 0 0 25px rgba(249, 115, 22, 0.4)', // Creates the 3D stamped/embossed illusion
                      transform: 'translateY(-5px)'
                    }}
                  >
                    VENUS
                  </span>
                </div>
              )}
            </div>
              
            {/* LASER BEAMS FOR VIDEO WATCHING */}
            <svg 
              className={`absolute inset-0 pointer-events-none z-[50] overflow-visible transition-opacity duration-500 ease-in-out ${showVideo ? 'opacity-100 delay-200' : 'opacity-0'}`} 
              style={{ width: '100%', height: '100%' }}
              >
                <defs>
                  <linearGradient id="laserGradLeft" x1={120 + (activeForcedLook?.x || 0)} y1={95 + (activeForcedLook?.y || 0)} x2={laserTargetX} y2={laserTargetY} gradientUnits="userSpaceOnUse">
                    <stop offset="0%" stopColor={projectionColor} stopOpacity="0.9" />
                    <stop offset="100%" stopColor={projectionColor} stopOpacity="0" />
                  </linearGradient>
                  <linearGradient id="laserGradRight" x1={488 + (activeForcedLook?.x || 0)} y1={95 + (activeForcedLook?.y || 0)} x2={laserTargetX} y2={laserTargetY} gradientUnits="userSpaceOnUse">
                    <stop offset="0%" stopColor={projectionColor} stopOpacity="0.9" />
                    <stop offset="100%" stopColor={projectionColor} stopOpacity="0" />
                  </linearGradient>
                  <filter id="laserGlow">
                    <feGaussianBlur stdDeviation="6" result="coloredBlur"/>
                    <feMerge>
                      <feMergeNode in="coloredBlur"/>
                      <feMergeNode in="SourceGraphic"/>
                    </feMerge>
                  </filter>
                </defs>
                
                {/* Hologram Projections (Cones & Streams) */}
                {(() => {
                  let laserPathLeft = "";
                  let laserPathRight = "";
                  const lx1 = 120 + (activeForcedLook?.x || 0);
                  const ly1 = 95 + (activeForcedLook?.y || 0);
                  const rx1 = 488 + (activeForcedLook?.x || 0);
                  const ry1 = 95 + (activeForcedLook?.y || 0);

                  let pLeft1, pLeft2, pLeft3, pRight1, pRight2, pRight3;

                  if (videoPosition === 'top' || videoPosition === 'bottom') {
                    laserPathLeft = `M ${lx1} ${ly1} L ${laserTargetX - 140} ${laserTargetY} L ${laserTargetX + 140} ${laserTargetY} Z`;
                    laserPathRight = `M ${rx1} ${ry1} L ${laserTargetX - 140} ${laserTargetY} L ${laserTargetX + 140} ${laserTargetY} Z`;
                    
                    // Particle target points spread horizontally
                    pLeft1 = `M ${lx1} ${ly1} L ${laserTargetX - 100} ${laserTargetY}`;
                    pLeft2 = `M ${lx1} ${ly1} L ${laserTargetX - 20} ${laserTargetY}`;
                    pLeft3 = `M ${lx1} ${ly1} L ${laserTargetX + 80} ${laserTargetY}`;

                    pRight1 = `M ${rx1} ${ry1} L ${laserTargetX - 80} ${laserTargetY}`;
                    pRight2 = `M ${rx1} ${ry1} L ${laserTargetX + 20} ${laserTargetY}`;
                    pRight3 = `M ${rx1} ${ry1} L ${laserTargetX + 100} ${laserTargetY}`;
                  } else {
                    laserPathLeft = `M ${lx1} ${ly1} L ${laserTargetX} ${laserTargetY - 140} L ${laserTargetX} ${laserTargetY + 140} Z`;
                    laserPathRight = `M ${rx1} ${ry1} L ${laserTargetX} ${laserTargetY - 140} L ${laserTargetX} ${laserTargetY + 140} Z`;
                    
                    // Particle target points spread vertically
                    pLeft1 = `M ${lx1} ${ly1} L ${laserTargetX} ${laserTargetY - 100}`;
                    pLeft2 = `M ${lx1} ${ly1} L ${laserTargetX} ${laserTargetY - 20}`;
                    pLeft3 = `M ${lx1} ${ly1} L ${laserTargetX} ${laserTargetY + 80}`;

                    pRight1 = `M ${rx1} ${ry1} L ${laserTargetX} ${laserTargetY - 80}`;
                    pRight2 = `M ${rx1} ${ry1} L ${laserTargetX} ${laserTargetY + 20}`;
                    pRight3 = `M ${rx1} ${ry1} L ${laserTargetX} ${laserTargetY + 100}`;
                  }
                  
                  return (
                    <>
                      {/* Base Glowing Cones */}
                      <path d={laserPathLeft} fill="url(#laserGradLeft)" opacity="0.85" style={{ mixBlendMode: 'screen', transition: 'd 0.5s ease-out', filter: 'blur(15px)' }} />
                      <path d={laserPathRight} fill="url(#laserGradRight)" opacity="0.85" style={{ mixBlendMode: 'screen', transition: 'd 0.5s ease-out', filter: 'blur(15px)' }} />
                      
                      {/* High-Speed Data/Energy Streams (Thin, short dashes) */}
                      <g style={{ mixBlendMode: 'screen', opacity: 0.4, filter: 'blur(0.5px)' }}>
                         {/* Left Eye Streams */}
                         <path d={pLeft1} fill="none" stroke="url(#laserGradLeft)" strokeWidth="0.5" className="laser-particle-fast" style={{ transition: 'd 0.5s ease-out' }} />
                         <path d={pLeft2} fill="none" stroke="url(#laserGradLeft)" strokeWidth="0.5" className="laser-particle-base" style={{ transition: 'd 0.5s ease-out' }} />
                         <path d={pLeft3} fill="none" stroke="url(#laserGradLeft)" strokeWidth="0.5" className="laser-particle-slow" style={{ transition: 'd 0.5s ease-out' }} />
                         
                         {/* Right Eye Streams */}
                         <path d={pRight1} fill="none" stroke="url(#laserGradRight)" strokeWidth="0.5" className="laser-particle-slow" style={{ transition: 'd 0.5s ease-out' }} />
                         <path d={pRight2} fill="none" stroke="url(#laserGradRight)" strokeWidth="0.5" className="laser-particle-base" style={{ transition: 'd 0.5s ease-out' }} />
                         <path d={pRight3} fill="none" stroke="url(#laserGradRight)" strokeWidth="0.5" className="laser-particle-fast" style={{ transition: 'd 0.5s ease-out' }} />
                      </g>
                    </>
                  );
                })()}

                {/* 3 Yellow Holographic Circles/Rings */}
                <g transform={ringTransform} style={{ transition: 'transform 0.5s ease-out' }}>
                  {[0, 1, 2].map((i) => {
                    // Spread the rings outwards along the beam path
                    const cxOffset = i * ringOffsetMult;
                    return (
                      <ellipse
                        key={`ring-${i}`}
                        cx={cxOffset}
                        cy="0"
                        rx="120"
                        ry="360"
                        fill="none"
                        stroke="#4ade80"
                        strokeWidth="0.5"
                        className="loop-anim"
                        style={{ 
                          animationDelay: `${i * 0.4}s`,
                          filter: 'drop-shadow(0 0 4px #4ade80)'
                        }}
                      />
                    );
                  })}
                </g>
              </svg>

            {/* MOUTH / CHIN */}
            <div 
              className="relative mt-2 drop-shadow-[0_20px_30px_rgba(0,0,0,0.9)] z-10" 
              style={{ 
                // Reduced shift rotation ratio for a gentler pout tilt
                transform: `translateX(${mouthShape.shiftX || 0}px) rotate(${(mouthShape.shiftX || 0) * -(8/65)}deg)`,
                transformOrigin: 'center'
              }}
            >
               <SleepParticleSystem isAsleep={isAsleep} />
               <svg width="280" height="300" viewBox="0 0 280 300" className="relative z-[10] overflow-visible">
                 <defs>
                   <clipPath id="mouth-hole-clip"><path d={mouthHolePathString} /></clipPath>
                   <linearGradient id="upper-lip-depth" x1="0" y1="0" x2="0" y2="1">
                     <stop offset="0%" stopColor={lipStrokeMain} stopOpacity="0" />
                     <stop offset="60%" stopColor={lipStrokeMain} stopOpacity="0.2" />
                     <stop offset="100%" stopColor={lipStrokeMain} stopOpacity="0.85" />
                   </linearGradient>
                   <linearGradient id="lower-lip-depth" x1="0" y1="0" x2="0" y2="1">
                     <stop offset="0%" stopColor={lipStrokeMain} stopOpacity="0.9" />
                     <stop offset="40%" stopColor={lipStrokeMain} stopOpacity="0.2" />
                     <stop offset="100%" stopColor={lipStrokeMain} stopOpacity="0" />
                   </linearGradient>
                 </defs>
                 <circle cx="245" cy="25" r="4.5" fill="white" style={{ filter: 'drop-shadow(0 0 4px white)', opacity: 1, transition: 'opacity 1s ease' }} />
                 <path d={mouthHolePathString} fill="#050505" />
                 <g clipPath="url(#mouth-hole-clip)">
                   <path d={`M 68 ${upperMouthEdge - 5} L 92 ${upperMouthEdge - 5} L 92 ${upperMouthEdge + 38} A 12 8 0 0 1 68 ${upperMouthEdge + 38} Z`} fill="#f3e6bd" transform={`rotate(14, 80, ${upperMouthEdge})`} />
                   <path d={`M 98 ${upperMouthEdge - 5} L 132 ${upperMouthEdge - 5} L 132 ${upperMouthEdge + 46} A 17 10 0 0 1 98 ${upperMouthEdge + 46} Z`} fill="#f3e6bd" transform={`rotate(4, 115, ${upperMouthEdge})`} />
                   <path d={`M 148 ${upperMouthEdge - 5} L 182 ${upperMouthEdge - 5} L 182 ${upperMouthEdge + 46} A 17 10 0 0 1 148 ${upperMouthEdge + 46} Z`} fill="#f3e6bd" transform={`rotate(-4, 165, ${upperMouthEdge})`} />
                   <path d={`M 188 ${upperMouthEdge - 5} L 212 ${upperMouthEdge - 5} L 212 ${upperMouthEdge + 38} A 12 8 0 0 1 188 ${upperMouthEdge + 38} Z`} fill="#f3e6bd" transform={`rotate(-14, 200, ${upperMouthEdge})`} />
                 </g>
                 <path d={upperLipPathString} fill={lipFillMain} style={{ transition: 'fill 1s ease-in-out' }} />
                 <path d={lowerLipPathString} fill={lipFillMain} style={{ transition: 'fill 1s ease-in-out' }} />
                 <path d={upperLipPathString} fill="url(#upper-lip-depth)" className="pointer-events-none" opacity="0.8" />
                 <path d={lowerLipPathString} fill="url(#lower-lip-depth)" className="pointer-events-none" opacity="0.8" />
                 <path d={upperLipStrokeString} fill="none" stroke={lipStrokeMain} strokeWidth="5.5" strokeLinecap="round" strokeLinejoin="round" style={{ filter: `drop-shadow(0 0 3px ${lipStrokeMain})`, transition: 'stroke 1s ease-in-out, filter 1s ease-in-out' }} />
                 <path d={lowerLipStrokeString} fill="none" stroke={lipStrokeMain} strokeWidth="5.5" strokeLinecap="round" strokeLinejoin="round" style={{ filter: `drop-shadow(0 0 3px ${lipStrokeMain})`, transition: 'stroke 1s ease-in-out, filter 1s ease-in-out' }} />
               </svg>
            </div>
          </div>
          </div> {/* END CHARACTER INNER WRAPPER */}

          {/* COMIC THOUGHT BUBBLES */}
          <ThoughtBubble text={thought} isVisible={showThought} side={thoughtSide} isEmphasized={isThoughtEmphasized} isVideo={false} />
          <ThoughtBubble isVisible={showVideo} videoPosition={videoPosition} isVideo={true} videoSrc="https://www.youtube.com/embed/n1_04eku2jQ?start=17" videoOffset={videoOffset} isVideoMuted={isVideoMuted} />
          <VideoCaption text={currentCaption} isVisible={showVideo && currentCaption !== "" && !isFullscreenVideo} side={captionSide} isFullscreenVideo={isFullscreenVideo} scale={currentCaptionScale} />
          <ComicSound text={sfxText} isVisible={showSfx} side={sfxSide} />
          
        </div>
      </div>

      {/* CINEMATIC VIGNETTE OVERLAY */}
      <div 
        className="fixed inset-0 pointer-events-none z-[9100]" 
        style={{ 
          background: 'radial-gradient(circle, transparent 45%, rgba(0,0,0,0.3) 85%, rgba(0,0,0,0.75) 100%)' 
        }} 
      />

      {/* TO BE CONTINUED TEXT */}
      <div 
        className="fixed inset-0 z-[9900] pointer-events-none flex items-center justify-center overflow-hidden"
        style={{
          opacity: showToBeContinued ? 1 : 0,
          transition: 'opacity 0.5s ease-in-out',
        }}
      >
        <div className="flex flex-col items-center justify-center leading-[0.85] -translate-y-[20vh] md:-translate-y-[25vh]">
          <div className="flex flex-row items-center justify-center gap-6 md:gap-12 whitespace-nowrap z-0">
            {['To', 'Be'].map((word, index) => (
              <span 
                key={index}
                className="text-[#fed959] text-[7rem] md:text-[12rem] lg:text-[14rem] font-black italic tracking-widest"
                style={{ 
                  fontFamily: "'MuseoModerno', sans-serif",
                  WebkitTextStroke: '2px #000000',
                  textShadow: showToBeContinued ? titleShadow : 'none',
                  transform: showToBeContinued ? 'rotate(-4deg) scale(1)' : 'rotate(0deg) scale(0.8)',
                  opacity: showToBeContinued ? 1 : 0,
                  // Stagger the first two words: 0s and 1.2s
                  transition: `transform 2.5s ease-out ${index * 1.2}s, text-shadow 2.5s ease-out ${index * 1.2}s, opacity 1.5s ease-out ${index * 1.2}s`,
                  display: 'inline-block'
                }}
              >
                {word}
              </span>
            ))}
          </div>
          
          <div className="whitespace-nowrap z-10 -mt-8 md:-mt-16">
            <span 
              className="text-[#fed959] text-[7rem] md:text-[12rem] lg:text-[14rem] font-black italic tracking-widest"
              style={{ 
                fontFamily: "'MuseoModerno', sans-serif",
                WebkitTextStroke: '2px #000000',
                textShadow: showToBeContinued ? titleShadow : 'none',
                transform: showToBeContinued ? 'rotate(-4deg) scale(1)' : 'rotate(0deg) scale(0.8)',
                opacity: showToBeContinued ? 1 : 0,
                // Third word triggers at 2.4s
                transition: `transform 2.5s ease-out 2.4s, text-shadow 2.5s ease-out 2.4s, opacity 1.5s ease-out 2.4s`,
                display: 'inline-block'
              }}
            >
              Continued...
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
