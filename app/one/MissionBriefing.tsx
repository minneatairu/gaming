"use client";

import GameButton from '@/components/GameButton';
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { SISTERHOOD_MEMBERS, type SisterhoodMemberId, type SisterhoodMission } from '@/lib/sisterhood';
import { playMoneyCounterComplete, playMoneyCounterTick } from './counterAudio';
import { dollars, goal } from './funding';
import { useFundingTarget, useSisterhoodMission } from './SisterhoodMissionContext';
import { usePlayerUsername } from './PlayerUsername';
import { formatUsername, readStoredUsername } from './username';
import SisterhoodPortrait, { SisterhoodMark } from './SisterhoodPortrait';
import { hints } from './missionHints';

export const FUND_CINEMATIC_TIMING = Object.freeze({
  // Shot 8 — Beneficiary Reveal (~6.4s–7.7s total across 1–5 beneficiaries)
  shot8UsernameRevealMs: 180,
  shot8IntroRevealMs: 620,
  shot8PortraitsRevealMs: 1220,
  shot8IlluminationStartMs: 1920,
  shot8CountRevealDelayAfterLastMs: 440,
  shot8HoldShortMs: 3600,
  shot8HoldStandardMs: 3150,
  shot8ReducedHoldMs: 3450,
  shot8TransitionOutMs: 460,
  // Shot 9 — Financial Objective (~5.6s–6.2s total)
  shot9Line1Ms: 240,
  shot9Line2Ms: 920,
  shot9CounterStartMs: 1520,
  shot9SupportDelayMs: 420,
  shot9HoldAfterSupportMs: 2150,
  shot9ReducedHoldMs: 2200,
});

export function getShot8IlluminationStepMs(beneficiaryCount: number): number {
  if (beneficiaryCount <= 1) return 0;
  if (beneficiaryCount <= 3) return 420;
  if (beneficiaryCount <= 5) return 340;
  return 280;
}

export function formatBeneficiaryCountLabel(beneficiaryCount: number): string {
  return beneficiaryCount === 1 ? '1 BBL' : `${beneficiaryCount} BBLs`;
}

export function nextAmount(amount: number, targetAmount: number = goal) {
  const resolvedTarget = Number.isFinite(targetAmount) && targetAmount > 0 ? targetAmount : goal;
  const step = resolvedTarget <= goal
    ? 1000
    : Math.max(1000, Math.ceil(resolvedTarget / 18 / 1000) * 1000);
  return Math.min(resolvedTarget, amount + step);
}

function FundingCounter({
  targetAmount,
  reduced,
  cinematic = false,
  active = true,
  onComplete,
}: {
  targetAmount: number;
  reduced: boolean;
  cinematic?: boolean;
  active?: boolean;
  onComplete?: (done: boolean) => void;
}) {
  const target = dollars.format(targetAmount);
  const [amount, setAmount] = useState(reduced ? targetAmount : 0);
  const completedAudioRef = useRef(false);
  const completedNotifiedRef = useRef(false);

  useEffect(() => {
    if (!active) return;
    if (amount >= targetAmount) {
      if (amount !== targetAmount) {
        setAmount(targetAmount);
        return;
      }
      if (!reduced && !completedAudioRef.current) {
        completedAudioRef.current = true;
        playMoneyCounterComplete();
      }
      if (!completedNotifiedRef.current) {
        completedNotifiedRef.current = true;
        onComplete?.(true);
      }
      return;
    }
    if (reduced || window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches) {
      setAmount(targetAmount);
      return;
    }
    const delay = cinematic && amount === 0 ? 120 : 52;
    const timer = window.setTimeout(() => {
      setAmount(prev => {
        const next = nextAmount(prev, targetAmount);
        if (next < targetAmount) playMoneyCounterTick(next / targetAmount);
        return next;
      });
    }, delay);
    return () => window.clearTimeout(timer);
  }, [active, amount, cinematic, reduced, onComplete, targetAmount]);

  const display = dollars.format(amount).padStart(target.length);
  return (
    <IntroNumber
      label={target}
      display={display}
      flare={active && amount === targetAmount && !reduced}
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
  onShotChange?: (shot: 8 | 9) => void;
  onRevealComplete?: () => void;
  onSkip?: () => void;
  initialShot?: 8 | 9;
  replay?: boolean;
  playerCount?: number | null;
  playCount?: number | 'loading' | 'unavailable';
  reduced?: boolean;
  username?: string | null;
  cinematic?: boolean;
  fadingOut?: boolean;
  targetAmount?: number;
  mission?: SisterhoodMission | null;
  portraits?: Partial<Record<SisterhoodMemberId, string>>;
};

type Sb2PortraitsBridge = {
  getSnapshot?: () => Partial<Record<SisterhoodMemberId, string>>;
  subscribe?: (listener: (snapshot: Partial<Record<SisterhoodMemberId, string>>) => void) => () => void;
  ensureAll?: () => Promise<Partial<Record<SisterhoodMemberId, string>>>;
};

export default function MissionBriefing({
  onComplete,
  onShotChange,
  onRevealComplete,
  onSkip,
  initialShot = 8,
  replay = false,
  playerCount = null,
  playCount,
  reduced = false,
  username = null,
  cinematic = false,
  fadingOut = false,
  targetAmount,
  mission: missionProp,
  portraits: portraitsProp,
}: Props) {
  const [cachedPortraits, setCachedPortraits] = useState<Partial<Record<SisterhoodMemberId, string>>>(() => {
    if (typeof window === 'undefined') return {};
    const bridge = (window as Window & { __sb2PortraitsBridge?: Sb2PortraitsBridge }).__sb2PortraitsBridge;
    return bridge?.getSnapshot?.() ?? {};
  });

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const win = window as Window & { __sb2PortraitsBridge?: Sb2PortraitsBridge };
    const syncFromBridge = () => {
      const snap = win.__sb2PortraitsBridge?.getSnapshot?.();
      if (snap) setCachedPortraits(snap);
    };
    syncFromBridge();
    const unsub = win.__sb2PortraitsBridge?.subscribe?.(snapshot => {
      setCachedPortraits(snapshot);
    });
    const onPortraitsUpdated = (event: Event) => {
      const detail = (event as CustomEvent<Partial<Record<SisterhoodMemberId, string>>>).detail;
      if (detail && typeof detail === 'object') setCachedPortraits(detail);
    };
    window.addEventListener('sb2-portraits-updated', onPortraitsUpdated);
    return () => {
      unsub?.();
      window.removeEventListener('sb2-portraits-updated', onPortraitsUpdated);
    };
  }, []);

  const resolvedPortraits = useMemo<Partial<Record<SisterhoodMemberId, string>>>(
    () => (portraitsProp ? { ...cachedPortraits, ...portraitsProp } : cachedPortraits),
    [cachedPortraits, portraitsProp],
  );

  const contextUsername = usePlayerUsername();
  const rawUsername = username ?? contextUsername ?? readStoredUsername();
  const resolvedUsername = rawUsername ? (formatUsername(rawUsername) || rawUsername) : null;

  const contextMission = useSisterhoodMission();
  const contextTarget = useFundingTarget();
  const activeMission = missionProp ?? contextMission;
  const resolvedTarget =
    typeof targetAmount === 'number' && Number.isFinite(targetAmount) && targetAmount > 0
      ? targetAmount
      : activeMission?.fundingTargetUSD ?? contextTarget;

  const selectedBeneficiarySet = useMemo<ReadonlySet<SisterhoodMemberId>>(() => {
    if (activeMission && activeMission.beneficiaryIds.length > 0) {
      return new Set(activeMission.beneficiaryIds);
    }
    return new Set<SisterhoodMemberId>(['sb2-venus']);
  }, [activeMission]);

  const orderedSelectedIds = useMemo<SisterhoodMemberId[]>(
    () => SISTERHOOD_MEMBERS.filter(member => selectedBeneficiarySet.has(member.id)).map(member => member.id),
    [selectedBeneficiarySet],
  );
  const beneficiaryCount = orderedSelectedIds.length;
  const fundedCharacterNames = SISTERHOOD_MEMBERS
    .filter(member => selectedBeneficiarySet.has(member.id))
    .map(member => member.displayName);
  const fundedCharacterList = fundedCharacterNames.length < 3
    ? fundedCharacterNames.join(' and ')
    : `${fundedCharacterNames.slice(0, -1).join(', ')}, and ${fundedCharacterNames.at(-1)}`;


  const [shot, setShot] = useState<8 | 9>(initialShot);
  const [shot8IntroVisible, setShot8IntroVisible] = useState(reduced);
  const [shot8PortraitsVisible, setShot8PortraitsVisible] = useState(reduced);
  const [illuminatedCount, setIlluminatedCount] = useState(reduced ? beneficiaryCount : 0);
  const [shot8CountVisible, setShot8CountVisible] = useState(reduced);
  const [shot8Exiting, setShot8Exiting] = useState(false);

  // Shot 9 reveal stages: 0 = blank, 1 = beneficiary sentence, 2 = liquidation instruction,
  // 3 = amount counting up, 4 = "worth of Benin Bronzes.", 5 = player support stat
  const [shot9Stage, setShot9Stage] = useState(reduced ? 5 : 0);
  const shot9CompleteNotifiedRef = useRef(false);

  const isReducedMotion = useCallback(() => {
    return reduced || (typeof window !== 'undefined' && Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches));
  }, [reduced]);

  // Shot 8 timeline: introductory text -> 5 portraits -> sequential beneficiary illumination -> count emphasis -> transition to Shot 9
  useEffect(() => {
    if (!cinematic || shot !== 8) return;
    const timers: number[] = [];
    const schedule = (fn: () => void, ms: number) => {
      timers.push(window.setTimeout(fn, ms));
    };

    if (isReducedMotion()) {
      setShot8IntroVisible(true);
      setShot8PortraitsVisible(true);
      setIlluminatedCount(beneficiaryCount);
      setShot8CountVisible(true);
      setShot8Exiting(false);
      schedule(() => {
        if (onRevealComplete) onRevealComplete();
        else { setShot(9); onShotChange?.(9); }
      }, FUND_CINEMATIC_TIMING.shot8ReducedHoldMs);
      return () => timers.forEach(id => window.clearTimeout(id));
    }

    setShot8IntroVisible(false);
    setShot8PortraitsVisible(false);
    setIlluminatedCount(0);
    setShot8CountVisible(false);
    setShot8Exiting(false);

    schedule(() => setShot8IntroVisible(true), FUND_CINEMATIC_TIMING.shot8IntroRevealMs);
    schedule(() => setShot8PortraitsVisible(true), FUND_CINEMATIC_TIMING.shot8PortraitsRevealMs);

    const stepMs = getShot8IlluminationStepMs(beneficiaryCount);
    for (let i = 0; i < beneficiaryCount; i++) {
      schedule(() => setIlluminatedCount(i + 1), FUND_CINEMATIC_TIMING.shot8IlluminationStartMs + i * stepMs);
    }

    const lastIlluminationAt = FUND_CINEMATIC_TIMING.shot8IlluminationStartMs + Math.max(0, beneficiaryCount - 1) * stepMs;
    const countRevealAt = lastIlluminationAt + FUND_CINEMATIC_TIMING.shot8CountRevealDelayAfterLastMs;
    schedule(() => setShot8CountVisible(true), countRevealAt);

    const holdMs = beneficiaryCount <= 2
      ? FUND_CINEMATIC_TIMING.shot8HoldShortMs
      : FUND_CINEMATIC_TIMING.shot8HoldStandardMs;
    const exitAt = countRevealAt + holdMs;
    schedule(() => setShot8Exiting(true), exitAt);
    schedule(() => {
      if (onRevealComplete) onRevealComplete();
      else { setShot(9); onShotChange?.(9); }
    }, exitAt + FUND_CINEMATIC_TIMING.shot8TransitionOutMs);

    return () => timers.forEach(id => window.clearTimeout(id));
  }, [beneficiaryCount, cinematic, isReducedMotion, onShotChange, onRevealComplete, shot]);

  // Shot 9 timeline: "To do so," -> "you'll need to liquidate" -> counter -> "worth of Benin Bronzes." -> support stat -> hold -> complete
  useEffect(() => {
    if (!cinematic || shot !== 9) return;
    shot9CompleteNotifiedRef.current = false;
    const timers: number[] = [];
    const schedule = (fn: () => void, ms: number) => {
      timers.push(window.setTimeout(fn, ms));
    };

    if (isReducedMotion()) {
      setShot9Stage(5);
      schedule(() => {
        if (!shot9CompleteNotifiedRef.current) {
          shot9CompleteNotifiedRef.current = true;
          onComplete?.(true);
        }
      }, FUND_CINEMATIC_TIMING.shot9ReducedHoldMs);
      return () => timers.forEach(id => window.clearTimeout(id));
    }

    setShot9Stage(0);
    schedule(() => setShot9Stage(1), FUND_CINEMATIC_TIMING.shot9Line1Ms);
    schedule(() => setShot9Stage(2), FUND_CINEMATIC_TIMING.shot9Line2Ms);
    schedule(() => setShot9Stage(3), FUND_CINEMATIC_TIMING.shot9CounterStartMs);

    return () => timers.forEach(id => window.clearTimeout(id));
  }, [cinematic, isReducedMotion, onComplete, shot]);

  const handleShot9CounterComplete = useCallback((done: boolean) => {
    if (!done || !cinematic || shot !== 9) return;
    if (isReducedMotion()) return;
    setShot9Stage(prev => (prev < 4 ? 4 : prev));
  }, [cinematic, isReducedMotion, shot]);

  useEffect(() => {
    if (!cinematic || shot !== 9 || isReducedMotion() || shot9Stage !== 4) return;
    const supportTimer = window.setTimeout(() => {
      setShot9Stage(5);
    }, FUND_CINEMATIC_TIMING.shot9SupportDelayMs);
    return () => window.clearTimeout(supportTimer);
  }, [cinematic, isReducedMotion, shot, shot9Stage]);

  useEffect(() => {
    if (!cinematic || shot !== 9 || isReducedMotion() || shot9Stage !== 5) return;
    const holdTimer = window.setTimeout(() => {
      if (!shot9CompleteNotifiedRef.current) {
        shot9CompleteNotifiedRef.current = true;
        onComplete?.(true);
      }
    }, FUND_CINEMATIC_TIMING.shot9HoldAfterSupportMs);
    return () => window.clearTimeout(holdTimer);
  }, [cinematic, isReducedMotion, onComplete, shot, shot9Stage]);

  const illuminatedSet = useMemo<ReadonlySet<SisterhoodMemberId>>(
    () => new Set(orderedSelectedIds.slice(0, illuminatedCount)),
    [illuminatedCount, orderedSelectedIds],
  );

  // Two-shot FUND cinematic sequence (Shot 8 -> Shot 9)
  if (cinematic) {
    const className = [
      'mission',
      'mission--cinematic',
      shot === 8 ? 'mission--fund-shot8' : 'mission--fund-shot9',
      shot === 8 && shot8Exiting ? 'mission--shot8-exiting' : '',
      fadingOut ? 'mission--fading' : '',
    ].filter(Boolean).join(' ');

    const countLabel = formatBeneficiaryCountLabel(beneficiaryCount);

    return (
      <section
        className={className}
        data-cinematic="true"
        data-fund-shot={String(shot)}
        data-fading={fadingOut ? 'true' : undefined}
        aria-label={shot === 8 ? 'Sisterhood of Benin Babes beneficiary reveal' : 'Financial liquidation objective'}
      >
        {shot === 8 ? (
          <div className="fund-shot8-stage" data-exiting={shot8Exiting ? 'true' : undefined}>
            <div className="fund-shot8-header">
              <div className="fund-shot8-copy">
                <p
                  className="fund-shot8-intro"
                  data-visible={shot8IntroVisible ? 'true' : 'false'}
                >
                  Today, you are funding
                </p>
                <h1
                  className="fund-shot8-headline"
                  data-visible={shot8CountVisible ? 'true' : 'false'}
                >
                  <strong className="fund-shot8-count">{countLabel}</strong>{' '}
                  <span className="fund-shot8-for">
                    for <SisterhoodMark />
                  </span>
                </h1>
              </div>
            </div>

            <ol
              className="sb2-portrait-row"
              data-visible={shot8PortraitsVisible ? 'true' : 'false'}
              aria-label="Sisterhood of Benin Babes members"
            >
              {SISTERHOOD_MEMBERS.map(member => {
                const selected = selectedBeneficiarySet.has(member.id);
                const illuminated = selected && illuminatedSet.has(member.id);
                return (
                  <li key={member.id} className="sb2-portrait-slot">
                    <SisterhoodPortrait
                      member={member}
                      selected={selected}
                      illuminated={illuminated}
                      portraitOverride={resolvedPortraits[member.id] ?? null}
                    />
                  </li>
                );
              })}
            </ol>
          </div>
        ) : (
          <div className="fund-shot9-stage">
            {resolvedUsername && <p className="fund-shot8-username" data-visible="true">Hi, {resolvedUsername}!</p>}
            <h1 className="mission-statement fund-shot9-statement">
              <span
                className="mission-lead fund-shot9-line"
                data-visible={shot9Stage >= 1 ? 'true' : 'false'}
              >
                To fund {fundedCharacterList}’s {beneficiaryCount === 1 ? 'BBL' : 'BBLs'},
              </span>
              <span
                className="mission-lead fund-shot9-line fund-shot9-line--sub"
                data-visible={shot9Stage >= 2 ? 'true' : 'false'}
              >
                you’ll need to liquidate
              </span>
              <span
                className="fund-shot9-amount-wrap"
                data-visible={shot9Stage >= 3 ? 'true' : 'false'}
              >
                <FundingCounter
                  targetAmount={resolvedTarget}
                  onComplete={handleShot9CounterComplete}
                  reduced={reduced}
                  active={shot9Stage >= 3}
                  cinematic
                />
              </span>
              <span
                className="mission-tail fund-shot9-line"
                data-visible={shot9Stage >= 4 ? 'true' : 'false'}
              >
                worth of Benin Bronzes.
              </span>
            </h1>

            {playerCount !== null && (
              <p
                className="mission-support fund-shot9-support"
                data-visible={shot9Stage >= 5 ? 'true' : 'false'}
              >
                <strong>{playerCount.toLocaleString('en-US')}</strong>{' '}
                {playerCount === 1 ? (
                  <>player supports <SisterhoodMark />’s BBLs.</>
                ) : (
                  <>players support <SisterhoodMark />’s BBLs.</>
                )}
              </p>
            )}
          </div>
        )}

        {onSkip && !fadingOut && (
          <button
            type="button"
            className="intro-skip-control fund-skip-control"
            data-custom-sound="true"
            onClick={onSkip}
          >
            Skip
          </button>
        )}
      </section>
    );
  }

  // Non-cinematic replay / dialog mode
  const className = [
    'mission',
    fadingOut ? 'mission--fading' : '',
  ].filter(Boolean).join(' ');

  return (
    <section
      className={className}
      data-fading={fadingOut ? 'true' : undefined}
    >
      <div className="mission-header">
        {!replay && resolvedUsername && (
          <p className="mission-username" aria-label={`Player username ${resolvedUsername}`}>
            {resolvedUsername}
          </p>
        )}
        <p className="mission-heading">YOUR MISSION</p>
      </div>
      <h1 className="mission-statement">
        <span className="mission-lead">Liquidate</span>
        <FundingCounter
          targetAmount={resolvedTarget}
          onComplete={onComplete}
          reduced={reduced || replay}
          cinematic={false}
        />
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
