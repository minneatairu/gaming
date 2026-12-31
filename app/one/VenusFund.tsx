"use client";

import { useEffect, useLayoutEffect, useMemo, useReducer, useRef, useState } from "react";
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
  type BronzeSale,
} from "./funding";
import { SisterhoodMemberLabel } from "./SisterhoodPortrait";
import { readPreferences } from "../../public/episode-one/preferences";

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
  const dialog = useRef<HTMLDivElement>(null);
  const chapterTwoStarted = useRef(false);
  const completionStarted = useRef(false);
  const reported = useRef({ lots: 0, proceeds: 0 });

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

  useEffect(() => {
    function collect(event: Event) {
      const root = document.querySelector('.episode-one');
      if (root?.getAttribute('data-mission-suspended') === 'true' || root?.getAttribute('data-game-over') === 'true') return;
      credit((event as CustomEvent<BronzeSale>).detail);
    }
    window.addEventListener("bbl-fund-pickup", collect);
    return () => window.removeEventListener("bbl-fund-pickup", collect);
  }, []);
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
        aria-label={`${label}, ${usd(progress)} of ${usd(target)}`}
      >
        <span className="fund-currency-readout" aria-live="polite">
          <strong className="fund-balance">{usd(practiceSale ? Math.min(practiceSale.amount, target) : displayedBalance)}</strong>
          <span className="fund-target">OF {usd(target)}</span>
        </span>
        {practiceSale && <span className="fund-practice-note">Practice · {Math.min(100, Math.round(practiceSale.amount / target * 100))}% toward SB²’s BBL fund · not saved</span>}
        <span className="fund-chevron" aria-hidden="true">
          <svg viewBox="0 0 10 12">
            <path d="M2 1.5L8.5 6L2 10.5V1.5Z" fill="currentColor" />
          </svg>
        </span>
      </summary>
      {phase !== "factory" && (
        <span
          className="fund-beneficiary-counter"
          data-funded={previewBreakdown.fundedCount}
          data-total={breakdown.totalCount}
        >
          {displayedBeneficiarySummaryLabel}
        </span>
      )}
      <ol className="fund-stages fund-beneficiaries" aria-label="Selected SB² beneficiaries">
        {breakdown.beneficiaries.map((entry, index) => {
          const reached = entry.status === "fully-funded";
          const isCurrent = breakdown.activeBeneficiaryIndex === index;
          return (
            <li
              key={entry.memberId}
              className="fund-stage fund-beneficiary-row"
              data-member-id={entry.memberId}
              data-status={entry.status}
              data-reached={reached}
              aria-current={isCurrent ? "step" : undefined}
            >
              <div className="fund-beneficiary-line">
                <span className="fund-stage-name">
                  <SisterhoodMemberLabel displayName={entry.displayName} />
                </span>
                <span className="fund-stage-cost">
                  {usd(entry.allocatedUSD)} / {dollars.format(entry.unitCostUSD)}
                </span>
              </div>
            </li>
          );
        })}
      </ol>
    </details>
    <div ref={dialog} id="fund-decision" data-phase={phase}
      data-chapter={fund.decision === "INVEST" ? "2" : "1"} hidden />
  </>;
}
