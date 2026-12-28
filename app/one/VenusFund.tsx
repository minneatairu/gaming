"use client";

import GameButton from '@/components/GameButton';
import Image from "next/image";
import { useEffect, useLayoutEffect, useMemo, useReducer, useRef, useState } from "react";
import VenusMenu from "./VenusMenu";
import { useFundingTarget, useSisterhoodMission } from "./SisterhoodMissionContext";
import { SISTERHOOD_MEMBERS } from "@/lib/sisterhood";
import { playMoneyCounterTick } from "./counterAudio";
import {
  bblUnitCost,
  computeBeneficiaryProgress,
  createEmptyFund,
  creditFund,
  dollars,
  finances,
  formatBeneficiaryPossessive,
  getNewlyClearedBeneficiaryMilestones,
  getNewlyFundedBeneficiaries,
  usd,
  type BeneficiaryFundingStatus,
  type BeneficiaryMilestoneProgress,
  type BronzeSale,
} from "./funding";
import { SisterhoodMemberLabel, SisterhoodPortraitOval } from "./SisterhoodPortrait";
import { readPreferences } from "../../public/episode-one/preferences";

function formatStatusLabel(status: BeneficiaryFundingStatus): string {
  if (status === "fully-funded") return "Fully funded";
  if (status === "partially-funded") return "Partially funded";
  return "Pending";
}

function Receipt({ milestone, ownerName, rows, paid, back }: {
  milestone: BeneficiaryMilestoneProgress;
  ownerName: string;
  rows: BronzeSale[];
  paid: boolean;
  back: () => void;
}) {
  return <section className="fund-receipt" aria-label={`${ownerName} ${milestone.name}`}>
    <header>
      <GameButton size="icon" type="button" autoFocus onClick={back} aria-label={`Back to ${ownerName} milestones`}>
        <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.75" aria-hidden="true">
          <path d="M11 4l-8 8 8 8M3 12h18" />
        </svg>
      </GameButton>
      <h3>{milestone.name}</h3>
      <span className="fund-receipt-cost">{dollars.format(milestone.cost)}</span>
    </header>
    <p className="fund-receipt-meta">
      <SisterhoodMemberLabel displayName={ownerName} /> · Clears at {dollars.format(milestone.cumulativeTarget)} total proceeds.
    </p>
    {rows.length === 0 ? <p className="fund-receipt-empty">No Bronzes claimed for this stage yet.</p> : <>
      <p className="fund-receipt-sub">Claimed Bronzes {paid ? "that cleared" : "powering"} this stage:</p>
      <div className="fund-objects" tabIndex={0}>
        {rows.map(({ id, image, name, amount }) =>
          <figure key={id}>
            <Image src={image} alt="" width={180} height={180} />
            <figcaption>{name}<strong>{usd(amount)}</strong></figcaption>
          </figure>
        )}
      </div>
    </>}
  </section>;
}

export default function VenusFund() {
  const mission = useSisterhoodMission();
  const [practiceSale, setPracticeSale] = useState<BronzeSale | null>(null);
  useEffect(() => {
    const preview = (event: Event) => setPracticeSale((event as CustomEvent<BronzeSale | null>).detail);
    window.addEventListener('venus-tutorial-practice', preview);
    return () => window.removeEventListener('venus-tutorial-practice', preview);
  }, []);
  const missionTarget = useFundingTarget();
  const [fund, credit] = useReducer(creditFund, missionTarget, createEmptyFund);
  useEffect(() => {
    credit({ type: "SET_TARGET", target: missionTarget });
  }, [missionTarget]);

  const selectedBeneficiaries = useMemo(
    () => (mission && mission.beneficiaries.length > 0 ? mission.beneficiaries : [SISTERHOOD_MEMBERS[0]]),
    [mission],
  );
  const unitCostUSD = mission?.unitCostUSD ?? bblUnitCost;
  const breakdown = useMemo(
    () => computeBeneficiaryProgress(selectedBeneficiaries, fund.sales, unitCostUSD),
    [selectedBeneficiaries, fund.sales, unitCostUSD],
  );

  const { saved, lots, percent, phase, target, progress, proceeds } = finances(fund);
  const label = phase === "factory" ? "Factory Fund" : "BBL Fund";
  const [selectedBeneficiaryIdx, setSelectedBeneficiaryIdx] = useState<number | null>(null);
  const [selectedMilestoneIdx, setSelectedMilestoneIdx] = useState<number | null>(null);
  const dialog = useRef<HTMLDivElement>(null);
  const chapterTwoStarted = useRef(false);
  const completionStarted = useRef(false);
  const reported = useRef({ lots: 0, proceeds: 0 });

  useEffect(() => {
    if (selectedBeneficiaryIdx !== null && selectedBeneficiaryIdx >= breakdown.beneficiaries.length) {
      setSelectedBeneficiaryIdx(null);
      setSelectedMilestoneIdx(null);
    }
  }, [breakdown.beneficiaries.length, selectedBeneficiaryIdx]);

  useLayoutEffect(() => {
    const modal = dialog.current!;
    const previous = reported.current;
    reported.current = { lots, proceeds };

    const newlyFunded = getNewlyFundedBeneficiaries(selectedBeneficiaries, previous.proceeds, proceeds, unitCostUSD);
    const newlyClearedMilestones = getNewlyClearedBeneficiaryMilestones(
      selectedBeneficiaries,
      previous.proceeds,
      proceeds,
      unitCostUSD,
    );
    const beneficiaryCount = breakdown.totalCount;
    const progressMessage = fund.decision === "INVEST"
      ? `You've reached ${percent}% of your goal.`
      : beneficiaryCount === 1
        ? `You've funded ${percent}% of ${formatBeneficiaryPossessive(selectedBeneficiaries[0].displayName)} BBL!`
        : `You've funded ${percent}% of SB²'s BBLs!`;

    for (const sale of fund.sales.slice(previous.lots)) {
      const finalSale = sale === fund.sales[lots - 1];
      modal.dispatchEvent(new CustomEvent("bronze-sold", {
        detail: {
          amount: usd(sale.amount),
          amountUSD: sale.amount,
          outcome: phase === "complete" && finalSale,
          progressMessage,
          milestones: finalSale && newlyFunded.length === 0
            ? newlyClearedMilestones.map(item => item.milestoneName)
            : [],
          fundedBeneficiaries: finalSale
            ? newlyFunded.map(member => ({ id: member.id, displayName: member.displayName }))
            : [],
          fundedCount: breakdown.fundedCount,
          beneficiaryCount,
          nextTier: breakdown.activeMilestone?.name ?? "",
          totalProceedsUSD: proceeds,
          fundingTargetUSD: target,
          beneficiaryProgress: breakdown.beneficiaries.map(entry => ({
            id: entry.memberId,
            displayName: entry.displayName,
            status: entry.status,
            allocatedUSD: entry.allocatedUSD,
            unitCostUSD: entry.unitCostUSD,
            percent: entry.percent,
          })),
        },
      }));
    }

    if (phase === "decision" && breakdown.allFunded && !completionStarted.current) {
      completionStarted.current = true;
      modal.dispatchEvent(new CustomEvent("bbl-completion-start", {
        detail: {
          totalProceedsUSD: proceeds,
          fundingTargetUSD: target,
          lots,
          fundedBeneficiaries: breakdown.beneficiaries.map(entry => ({
            id: entry.memberId,
            displayName: entry.displayName,
            status: entry.status,
            allocatedUSD: entry.allocatedUSD,
          })),
        },
      }));
    }

    modal.dispatchEvent(new Event("fund-visibility"));
  }, [
    fund.sales,
    fund.decision,
    lots,
    saved,
    proceeds,
    phase,
    percent,
    target,
    unitCostUSD,
    selectedBeneficiaries,
    breakdown,
  ]);
  useEffect(() => {
    const modal = dialog.current!;
    const advanceChapter = () => {
      if (chapterTwoStarted.current || modal.dataset.phase !== "decision") return;
      chapterTwoStarted.current = true;
      // Keep the existing ledger and surplus; INVEST advances its existing reducer to Chapter II.
      credit("INVEST");
      modal.dispatchEvent(new CustomEvent("bbl-completion-exit", { detail: { choice: "INVEST" } }));
    };
    modal.addEventListener("bbl-completion-ready", advanceChapter);
    return () => modal.removeEventListener("bbl-completion-ready", advanceChapter);
  }, []);

  const returning = useRef<number | null>(null);
  const panel = useRef<HTMLDetailsElement>(null);
  useEffect(() => {
    function collect(event: Event) {
      const root = document.querySelector('.episode-one');
      if (root?.getAttribute('data-mission-suspended') === 'true' || root?.getAttribute('data-game-over') === 'true') return;
      credit((event as CustomEvent<BronzeSale>).detail);
    }
    window.addEventListener("bbl-fund-pickup", collect);
    return () => window.removeEventListener("bbl-fund-pickup", collect);
  }, []);
  useEffect(() => {
    if (selectedMilestoneIdx === null && returning.current !== null) {
      panel.current?.querySelectorAll<HTMLButtonElement>(".fund-stage-btn")[returning.current]?.focus();
      returning.current = null;
    }
  }, [selectedMilestoneIdx, selectedBeneficiaryIdx]);

  const activeBeneficiaryEntry =
    selectedBeneficiaryIdx !== null ? breakdown.beneficiaries[selectedBeneficiaryIdx] ?? null : null;
  const activeMilestoneEntry =
    activeBeneficiaryEntry && selectedMilestoneIdx !== null
      ? activeBeneficiaryEntry.milestones[selectedMilestoneIdx] ?? null
      : null;
  const [displayedBalance, setDisplayedBalance] = useState(progress);
  const [counting, setCounting] = useState(false);
  const displayedRef = useRef(progress);

  useEffect(() => {
    const from = displayedRef.current;
    const to = progress;
    if (from === to) return;

    const prefersReduced =
      readPreferences().reduced ||
      (typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches);

    if (to < from || prefersReduced || typeof window === "undefined" || typeof window.requestAnimationFrame !== "function") {
      displayedRef.current = to;
      setDisplayedBalance(to);
      setCounting(false);
      return;
    }

    const delta = to - from;
    const hasCents = !Number.isInteger(from) || !Number.isInteger(to);
    const duration = Math.min(900, Math.max(420, 420 + Math.log10(Math.max(10, delta)) * 120));
    const start = window.performance.now();
    let lastTickAt = start - 65;
    let frameId = 0;

    setCounting(true);
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      const raw = from + delta * eased;
      const nextValue = t >= 1 ? to : (hasCents ? Math.round(raw * 100) / 100 : Math.round(raw));
      if (nextValue !== displayedRef.current && now - lastTickAt >= 62) {
        lastTickAt = now;
        playMoneyCounterTick(Math.min(1, nextValue / Math.max(1, target)));
      }
      displayedRef.current = nextValue;
      setDisplayedBalance(nextValue);
      if (t < 1) {
        frameId = window.requestAnimationFrame(tick);
      } else {
        setCounting(false);
      }
    };

    frameId = window.requestAnimationFrame(tick);
    return () => {
      window.cancelAnimationFrame(frameId);
      setCounting(false);
    };
  }, [progress, target]);

  const previewBreakdown = practiceSale ? computeBeneficiaryProgress(selectedBeneficiaries, [practiceSale], unitCostUSD) : breakdown;
  const beneficiarySummaryLabel = `${breakdown.fundedCount} OF ${breakdown.totalCount} ${breakdown.totalCount === 1 ? "BBL" : "BBLs"} FUNDED`;

  const displayedBeneficiarySummaryLabel = practiceSale
    ? `${previewBreakdown.fundedCount} OF ${previewBreakdown.totalCount} ${previewBreakdown.totalCount === 1 ? "BBL" : "BBLs"} FUNDED`
    : beneficiarySummaryLabel;

  return <>
    <details
      ref={panel}
      className="venus-fund" data-tutorial-hud="funding"
      data-label={label}
      data-practice={practiceSale ? "true" : undefined}
      data-percent={percent}
      data-lots={lots}
      data-funded-count={breakdown.fundedCount}
      data-beneficiary-count={breakdown.totalCount}
      data-active-milestone={breakdown.activeMilestone?.name ?? ""}
      data-counting={counting ? "true" : undefined}
      data-complete={percent >= 100 ? "" : undefined}
    >
      <summary
        hidden={selectedMilestoneIdx !== null}
        aria-label={
          phase === "factory"
            ? `${label}, ${usd(progress)} of ${usd(target)}`
            : `${label}, ${usd(progress)} of ${usd(target)}, ${beneficiarySummaryLabel}`
        }
      >
        <span className="fund-currency-readout" aria-live="polite">
          <strong className="fund-balance">{usd(practiceSale ? Math.min(practiceSale.amount, target) : displayedBalance)}</strong>
          <span className="fund-target">OF {usd(target)}</span>
          {phase !== "factory" && (
            <span
              className="fund-beneficiary-counter"
              data-funded={previewBreakdown.fundedCount}
              data-total={breakdown.totalCount}
            >
              {displayedBeneficiarySummaryLabel}
            </span>
          )}
        </span>
        {practiceSale && <span className="fund-practice-note">Practice · {Math.min(100, Math.round(practiceSale.amount / target * 100))}% toward SB²’s BBL fund · not saved</span>}
        <span className="fund-chevron" aria-hidden="true" />
      </summary>
      {activeBeneficiaryEntry && activeMilestoneEntry ? (
        <Receipt
          milestone={activeMilestoneEntry}
          ownerName={activeBeneficiaryEntry.displayName}
          rows={activeMilestoneEntry.receipts}
          paid={activeMilestoneEntry.cleared}
          back={() => {
            returning.current = selectedMilestoneIdx;
            setSelectedMilestoneIdx(null);
          }}
        />
      ) : activeBeneficiaryEntry ? (
        <section className="fund-beneficiary-detail" aria-label={`${activeBeneficiaryEntry.displayName} funding milestones`}>
          <header className="fund-beneficiary-detail-head">
            <GameButton
              size="icon"
              type="button"
              autoFocus
              onClick={() => {
                returning.current = selectedBeneficiaryIdx;
                setSelectedBeneficiaryIdx(null);
              }}
              aria-label="Back to selected beneficiaries"
            >
              <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.75" aria-hidden="true">
                <path d="M11 4l-8 8 8 8M3 12h18" />
              </svg>
            </GameButton>
            <SisterhoodPortraitOval
              member={{
                id: activeBeneficiaryEntry.memberId,
                displayName: activeBeneficiaryEntry.displayName,
                portrait: activeBeneficiaryEntry.portrait,
              }}
              className="fund-beneficiary-oval"
            />
            <div className="fund-beneficiary-detail-title">
              <h3><SisterhoodMemberLabel displayName={activeBeneficiaryEntry.displayName} /></h3>
              <span className="fund-beneficiary-detail-meta" data-status={activeBeneficiaryEntry.status}>
                {formatStatusLabel(activeBeneficiaryEntry.status)} · {usd(activeBeneficiaryEntry.allocatedUSD)} / {dollars.format(activeBeneficiaryEntry.unitCostUSD)}
              </span>
            </div>
          </header>
          <ol className="fund-stages" aria-label={`${activeBeneficiaryEntry.displayName} BBL funding stages`}>
            {activeBeneficiaryEntry.milestones.map((milestone, mIndex) => (
              <li
                key={milestone.name}
                className="fund-stage"
                data-reached={milestone.cleared}
                aria-current={milestone.active ? "step" : undefined}
              >
                <button
                  type="button"
                  className="fund-stage-btn"
                  onClick={() => setSelectedMilestoneIdx(mIndex)}
                >
                  <span className="fund-stage-badge" aria-hidden="true">
                    {milestone.cleared ? "✓" : `0${mIndex + 1}`}
                  </span>
                  <span className="fund-stage-body">
                    <span className="fund-stage-top">
                      <span className="fund-stage-name" data-stage-name="">{milestone.name}</span>
                      <span className="fund-stage-cost">{dollars.format(milestone.cost)}</span>
                    </span>
                    <span className="fund-stage-bar-row">
                      <span className="fund-stage-bar" aria-hidden="true">
                        <span style={{ width: `${milestone.percent}%` }} />
                      </span>
                      <span className="fund-stage-state">
                        {milestone.cleared ? "Cleared" : milestone.active ? "Active" : "Locked"}
                      </span>
                    </span>
                  </span>
                </button>
              </li>
            ))}
          </ol>
        </section>
      ) : (
        <ol className="fund-stages fund-beneficiaries" aria-label="Selected SB² beneficiaries">
          {breakdown.beneficiaries.map((entry, index) => {
            const reached = entry.status === "fully-funded";
            const isCurrent = breakdown.activeBeneficiaryIndex === index;
            const currentStage = entry.milestones.find(m => m.active);
            return (
              <li
                key={entry.memberId}
                className="fund-stage fund-beneficiary-row"
                data-member-id={entry.memberId}
                data-status={entry.status}
                data-reached={reached}
                aria-current={isCurrent ? "step" : undefined}
              >
                <button
                  type="button"
                  className="fund-stage-btn fund-beneficiary-btn"
                  onClick={() => setSelectedBeneficiaryIdx(index)}
                >
                  <SisterhoodPortraitOval
                    member={{
                      id: entry.memberId,
                      displayName: entry.displayName,
                      portrait: entry.portrait,
                    }}
                    className="fund-beneficiary-oval"
                  />
                  <span className="fund-stage-body">
                    <span className="fund-stage-top">
                      <span className="fund-stage-name">
                        <SisterhoodMemberLabel displayName={entry.displayName} />
                      </span>
                      <span className="fund-stage-cost">
                        {usd(entry.allocatedUSD)} / {dollars.format(entry.unitCostUSD)}
                      </span>
                    </span>
                    <span className="fund-stage-bar-row">
                      <span className="fund-stage-bar" aria-hidden="true">
                        <span style={{ width: `${entry.percent}%` }} />
                      </span>
                      <span className="fund-stage-state">
                        {formatStatusLabel(entry.status)}
                      </span>
                    </span>
                    {currentStage && (
                      <span className="fund-beneficiary-next" data-stage-name="">
                        {currentStage.name}
                      </span>
                    )}
                  </span>
                </button>
              </li>
            );
          })}
        </ol>
      )}
    </details>
    <div ref={dialog} id="fund-decision" data-phase={phase}
      data-chapter={fund.decision === "INVEST" ? "2" : "1"} hidden />
    <VenusMenu />
  </>;
}
