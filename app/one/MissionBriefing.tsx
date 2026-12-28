"use client";

import GameButton from '@/components/GameButton';
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { SISTERHOOD_MEMBERS, type SisterhoodMemberId, type SisterhoodMission } from '@/lib/sisterhood';
import { playMoneyCounterComplete, playMoneyCounterTick } from './counterAudio';
import { dollars, goal } from './funding';
import { useFundingTarget, useSisterhoodMission } from './SisterhoodMissionContext';
import SisterhoodPortrait, { SisterhoodMark } from './SisterhoodPortrait';
import { hints } from './missionHints';

export const FUND_CINEMATIC_TIMING = Object.freeze({
  leadRevealMs: 240,
  counterStartMs: 750,
  portraitsDelayMs: 450,
  illuminationDelayMs: 250,
  supportDelayMs: 420,
  holdAfterSupportMs: 2500,
  reducedHoldMs: 4500,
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
      if (!cinematic && !reduced && !completedAudioRef.current) {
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
        if (!cinematic && next < targetAmount) playMoneyCounterTick(next / targetAmount);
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
  onSkip?: () => void;
  replay?: boolean;
  playerCount?: number | null;
  playCount?: number | 'loading' | 'unavailable';
  reduced?: boolean;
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
  onSkip,
  replay = false,
  playerCount = null,
  playCount,
  reduced = false,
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
  // One continuous shot: lead -> amount -> objective -> portraits -> support count.
  const [revealStage, setRevealStage] = useState(reduced ? 5 : 0);
  const [illuminatedCount, setIlluminatedCount] = useState(reduced ? beneficiaryCount : 0);
  const completeNotifiedRef = useRef(false);

  const isReducedMotion = useCallback(() => {
    return reduced || (typeof window !== 'undefined' && Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches));
  }, [reduced]);

  useEffect(() => {
    if (!cinematic) return;
    completeNotifiedRef.current = false;
    if (isReducedMotion()) {
      setRevealStage(5);
      setIlluminatedCount(beneficiaryCount);
      return;
    }
    setRevealStage(0);
    setIlluminatedCount(0);
    const lead = window.setTimeout(() => setRevealStage(1), FUND_CINEMATIC_TIMING.leadRevealMs);
    const amount = window.setTimeout(() => setRevealStage(2), FUND_CINEMATIC_TIMING.counterStartMs);
    return () => { window.clearTimeout(lead); window.clearTimeout(amount); };
  }, [beneficiaryCount, cinematic, isReducedMotion]);

  const handleCounterComplete = useCallback((done: boolean) => {
    if (done && cinematic && !isReducedMotion()) setRevealStage(stage => Math.max(stage, 3));
  }, [cinematic, isReducedMotion]);

  useEffect(() => {
    if (!cinematic || revealStage !== 3) return;
    const timer = window.setTimeout(() => setRevealStage(4), FUND_CINEMATIC_TIMING.portraitsDelayMs);
    return () => window.clearTimeout(timer);
  }, [cinematic, revealStage]);

  useEffect(() => {
    if (!cinematic || revealStage !== 4) return;
    const step = getShot8IlluminationStepMs(beneficiaryCount);
    const timers = orderedSelectedIds.map((_, index) => window.setTimeout(
      () => setIlluminatedCount(index + 1), FUND_CINEMATIC_TIMING.illuminationDelayMs + index * step,
    ));
    timers.push(window.setTimeout(() => setRevealStage(5), FUND_CINEMATIC_TIMING.illuminationDelayMs
      + Math.max(0, beneficiaryCount - 1) * step + FUND_CINEMATIC_TIMING.supportDelayMs));
    return () => timers.forEach(timer => window.clearTimeout(timer));
  }, [beneficiaryCount, cinematic, orderedSelectedIds, revealStage]);

  useEffect(() => {
    if (!cinematic || revealStage !== 5) return;
    const timer = window.setTimeout(() => {
      if (completeNotifiedRef.current) return;
      completeNotifiedRef.current = true;
      onComplete?.(true);
    }, isReducedMotion() ? FUND_CINEMATIC_TIMING.reducedHoldMs : FUND_CINEMATIC_TIMING.holdAfterSupportMs);
    return () => window.clearTimeout(timer);
  }, [cinematic, isReducedMotion, onComplete, revealStage]);

  const fundingCue = revealStage === 1 ? 'mission' : revealStage === 2 ? 'funding'
    : revealStage === 4 ? 'beneficiaries' : isReducedMotion() && revealStage === 5 ? 'funding' : '';
  const playedFundingCues = useRef(new Set<string>());
  useLayoutEffect(() => {
    if (!cinematic || !fundingCue || playedFundingCues.current.has(fundingCue)) return;
    const frame = window.requestAnimationFrame(() => {
      playedFundingCues.current.add(fundingCue);
      window.dispatchEvent(new CustomEvent('venus-cinematic-text-cue', { detail: { cue: fundingCue, owner: 'funding' } }));
    });
    return () => window.cancelAnimationFrame(frame);
  }, [cinematic, fundingCue]);
  useLayoutEffect(() => () => {
    if (cinematic) window.dispatchEvent(new CustomEvent('venus-cinematic-text-stop', { detail: { owner: 'funding' } }));
  }, [cinematic]);

  const illuminatedSet = useMemo<ReadonlySet<SisterhoodMemberId>>(
    () => new Set(orderedSelectedIds.slice(0, illuminatedCount)),
    [illuminatedCount, orderedSelectedIds],
  );

  if (cinematic) {
    const countLabel = formatBeneficiaryCountLabel(beneficiaryCount);
    return (
      <section
        className={['mission', 'mission--cinematic', 'mission--fund', fadingOut ? 'mission--fading' : ''].filter(Boolean).join(' ')}
        data-cinematic="true"
        data-fund-shot="8"
        data-fading={fadingOut ? 'true' : undefined}
        aria-label="Sisterhood funding mission"
      >
        <div className="fund-mission-stage">
          <h1 className="mission-statement fund-mission-statement">
            <span className="mission-lead fund-mission-line" data-visible={revealStage >= 1 ? 'true' : 'false'}>
              Your mission is to liquidate
            </span>
            <span className="fund-mission-amount" data-visible={revealStage >= 2 ? 'true' : 'false'}>
              <FundingCounter targetAmount={resolvedTarget} onComplete={handleCounterComplete}
                reduced={reduced} active={revealStage >= 2} cinematic />
            </span>
            <span className="mission-tail fund-mission-line" data-visible={revealStage >= 3 ? 'true' : 'false'}>
              worth of Benin Bronzes to fund <strong className="fund-shot8-count">{countLabel}</strong> for <SisterhoodMark />.
            </span>
          </h1>
          <ol className="sb2-portrait-row" data-visible={revealStage >= 4 ? 'true' : 'false'}
            aria-label="Selected Sisterhood beneficiaries">
            {SISTERHOOD_MEMBERS.filter(member => selectedBeneficiarySet.has(member.id)).map(member => (
              <li key={member.id} className="sb2-portrait-slot">
                <SisterhoodPortrait member={member} selected illuminated={illuminatedSet.has(member.id)}
                  portraitOverride={resolvedPortraits[member.id] ?? null} />
              </li>
            ))}
          </ol>
          {playerCount !== null && (
            <p className="mission-support fund-mission-support" data-visible={revealStage >= 5 ? 'true' : 'false'}>
              <strong>{playerCount.toLocaleString('en-US')}</strong>{' '}
              {playerCount === 1 ? <>player supports <SisterhoodMark />’s BBLs.</> : <>players support <SisterhoodMark />’s BBLs.</>}
            </p>
          )}
        </div>
        {onSkip && !fadingOut && (
          <button type="button" className="intro-skip-control fund-skip-control" data-custom-sound="true" onClick={onSkip}>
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
