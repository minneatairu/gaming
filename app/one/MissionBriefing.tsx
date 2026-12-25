"use client";

import GameButton from '@/components/GameButton';
import { useEffect, useRef, useState } from "react";
import { playMoneyCounterComplete, playMoneyCounterTick } from './counterAudio';
import { dollars, goal } from './funding';

import { hints } from './missionHints';

export function nextAmount(amount: number) {
  return Math.min(goal, amount + 1000);
}

const target = dollars.format(goal);

function FundingCounter({
  reduced,
  cinematic = false,
  onComplete,
}: {
  reduced: boolean;
  cinematic?: boolean;
  onComplete?: (done: boolean) => void;
}) {
  const [amount, setAmount] = useState(reduced ? goal : 0);
  const completedAudioRef = useRef(false);
  useEffect(() => {
    if (amount === goal) {
      if (!reduced && !completedAudioRef.current) {
        completedAudioRef.current = true;
        playMoneyCounterComplete();
      }
      onComplete?.(true);
      return;
    }
    if (reduced || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setAmount(goal);
      return;
    }
    // In the integrated cinematic briefing, pause briefly on the opening frame so the heading
    // fades in before the funding target begins counting up.
    const delay = cinematic && amount === 0 ? 440 : 50;
    const timer = window.setTimeout(() => {
      setAmount(prev => {
        const next = nextAmount(prev);
        if (next < goal) playMoneyCounterTick(next / goal);
        return next;
      });
    }, delay);
    return () => window.clearTimeout(timer);
  }, [amount, cinematic, reduced, onComplete]);

  const display = dollars.format(amount).padStart(target.length);
  return (
    <IntroNumber
      label={target}
      display={display}
      flare={amount === goal && !reduced}
      cinematic={cinematic}
    />
  );
}

export function IntroNumber({
  label,
  display = label,
  prefix = '',
  flare = false,
  live = false,
  cinematic = false,
}: {
  label: string;
  display?: string;
  prefix?: string;
  flare?: boolean;
  live?: boolean;
  cinematic?: boolean;
}) {
  return (
    <strong
      className={cinematic ? 'mission-amount mission-amount--cinematic' : 'mission-amount venus-label'}
      aria-label={prefix + label}
      aria-live={live ? 'polite' : undefined}
    >
      {prefix && <span aria-hidden="true">{prefix}</span>}
      <span aria-hidden="true" className="mission-digits">
        {Array.from(display, (character, index) => (
          <span key={index} className={label[index] === ',' ? 'separator' : undefined}>
            {character}
          </span>
        ))}
      </span>
      {flare && <span className="mission-flare" aria-hidden="true">✦</span>}
    </strong>
  );
}

type Props = {
  onComplete?: (done: boolean) => void;
  replay?: boolean;
  playerCount?: number | null;
  playCount?: number | 'loading' | 'unavailable';
  reduced?: boolean;
  username?: string | null;
  cinematic?: boolean;
  fadingOut?: boolean;
};

export default function MissionBriefing({
  onComplete,
  replay = false,
  playerCount = null,
  playCount,
  reduced = false,
  username = null,
  cinematic = false,
  fadingOut = false,
}: Props) {
  const className = [
    'mission',
    cinematic ? 'mission--cinematic' : '',
    fadingOut ? 'mission--fading' : '',
  ].filter(Boolean).join(' ');

  return (
    <section
      className={className}
      data-cinematic={cinematic ? 'true' : undefined}
      data-fading={fadingOut ? 'true' : undefined}
    >
      <div className="mission-header">
        {!replay && username && (
          <p className="mission-username" aria-label={`Player username ${username}`}>
            {username}
          </p>
        )}
        <p className="mission-heading">YOUR MISSION</p>
      </div>
      <h1 className="mission-statement">
        <span className="mission-lead">Liquidate</span>
        <FundingCounter onComplete={onComplete} reduced={reduced || replay} cinematic={cinematic} />
        <span className="mission-tail">worth of Benin Bronzes.</span>
      </h1>
      {replay ? (
        <>
          <div>
            {Object.values(hints).map(line => (
              <p key={line}>{line}</p>
            ))}
          </div>
          <form method="dialog">
            <GameButton type="submit">BACK TO PAUSE</GameButton>
          </form>
        </>
      ) : (
        <>
          {playerCount !== null && (
            <p className="mission-support">
              <strong>{playerCount.toLocaleString('en-US')}</strong>{' '}
              {playerCount === 1 ? 'player supports the BBL.' : 'players support the BBL.'}
            </p>
          )}
          {playCount !== undefined && (
            <p className="mission-plays" role="status">
              {typeof playCount === 'number'
                ? `${playCount.toLocaleString('en-US')} ${playCount === 1 ? 'game started' : 'games started'}`
                : playCount === 'loading'
                  ? 'Loading play count…'
                  : 'Play count unavailable'}
            </p>
          )}
        </>
      )}
    </section>
  );
}
