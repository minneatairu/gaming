"use client";

import GameButton from '@/components/GameButton';
import GameMenu from '@/components/GameMenu';
import Image from "next/image";
import { useEffect, useLayoutEffect, useMemo, useReducer, useRef, useState } from "react";
import VenusMenu from "./VenusMenu";
import ChapterResults from "./ChapterResults";
import {
  formatCertificateElapsed,
  formatCertificateIssuedDate,
  formatCertificateLabel,
  formatPendingCertificateLabel,
  parseElapsedTimecode,
  UUID_V4_PATTERN,
} from "@/lib/certificates";
import UsernameCreation from "./UsernameCreation";
import { pickUsernamePrompt, readStoredUsername, saveUsername, type UsernamePrompt } from "./username";
import { useFundingTarget, useSisterhoodMission } from "./SisterhoodMissionContext";
import { clearMissionFromStorage, SISTERHOOD_MEMBERS } from "@/lib/sisterhood";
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

function ensureCertificateVisitor(): string | null {
  if (typeof window === "undefined") return null;
  const key = "bbl-intro-visitor";
  try {
    const existing = window.localStorage.getItem(key);
    if (existing && UUID_V4_PATTERN.test(existing)) return existing;
    if (typeof window.crypto?.randomUUID !== "function") return null;
    const next = window.crypto.randomUUID();
    window.localStorage.setItem(key, next);
    return next;
  } catch {
    return typeof window.crypto?.randomUUID === "function" ? window.crypto.randomUUID() : null;
  }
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

  const { saved, lots, percent, phase, target, progress, balance, personal, proceeds } = finances(fund);
  const label = phase === "factory" ? "Factory Fund" : "BBL Fund";
  const [selectedBeneficiaryIdx, setSelectedBeneficiaryIdx] = useState<number | null>(null);
  const [selectedMilestoneIdx, setSelectedMilestoneIdx] = useState<number | null>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const [ending, setEnding] = useState<"results" | "question" | "name" | "certificate" | null>(null);
  const [chapterStats, setChapterStats] = useState({ elapsedSeconds: 0, incorrectSelections: 0 });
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
    const outcome = phase === "complete" || (phase === "decision" && ending !== null);
    const showOutcome = outcome && lots > previous.lots;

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
          outcome: showOutcome && finalSale,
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

    function updateDialog() {
      if (outcome) {
        if (!modal.open) modal.showModal();
        modal.querySelector("h1")?.focus();
      } else if (!outcome && modal.open) {
        modal.close();
        setSelectedBeneficiaryIdx(null);
        setSelectedMilestoneIdx(null);
      }
      modal.dispatchEvent(new Event("fund-visibility"));
    }
    if (showOutcome) {
      const timer = window.setTimeout(updateDialog, 1800);
      return () => window.clearTimeout(timer);
    }
    updateDialog();
  }, [
    fund.sales,
    fund.decision,
    lots,
    saved,
    proceeds,
    phase,
    percent,
    ending,
    target,
    unitCostUSD,
    selectedBeneficiaries,
    breakdown,
  ]);
  useEffect(() => {
    const modal = dialog.current!;
    const showResults = (event: Event) => {
      const detail = (event as CustomEvent<{ elapsedSeconds?: number; incorrectSelections?: number }>).detail;
      setChapterStats({
        elapsedSeconds: typeof detail?.elapsedSeconds === "number" ? detail.elapsedSeconds : 0,
        incorrectSelections: typeof detail?.incorrectSelections === "number" ? detail.incorrectSelections : 0,
      });
      setEnding("results");
    };
    modal.addEventListener("bbl-completion-ready", showResults);
    return () => modal.removeEventListener("bbl-completion-ready", showResults);
  }, []);

  const certificateChapter = phase === "complete" && fund.decision === "INVEST" ? 2 : 1;
  const [certificateNames, setCertificateNames] = useState<Record<number, string>>({});
  const username = certificateNames[certificateChapter] ?? null;
  const [namePrompt, setNamePrompt] = useState<UsernamePrompt | null>(null);
  const [previousCertificateName, setPreviousCertificateName] = useState<string | null>(null);
  const namingCertificate = ending === "name" || (phase === "complete" && !username);
  const certificateVisible = !namingCertificate && Boolean(username) && (ending === "certificate" || phase === "complete");

  useEffect(() => {
    if (!namingCertificate || namePrompt) return;
    setNamePrompt(pickUsernamePrompt());
    setPreviousCertificateName(readStoredUsername());
  }, [namingCertificate, namePrompt]);

  function requestCertificateName() {
    setNamePrompt(pickUsernamePrompt());
    setPreviousCertificateName(username ?? readStoredUsername());
    setEnding("name");
  }

  function confirmCertificateName(name: string) {
    const saved = saveUsername(name);
    if (!saved) return;
    setCertificateNames(previous => ({ ...previous, [certificateChapter]: saved }));
    setEnding(phase === "complete" ? null : "certificate");
  }

  const [certificateNumbers, setCertificateNumbers] = useState<Record<number, string>>({});
  const [certificateIssuedDates, setCertificateIssuedDates] = useState<Record<number, string>>({});
  const [certificateElapsedByChapter, setCertificateElapsedByChapter] = useState<Record<number, number>>({});
  const issuedCertificateCode = certificateNumbers[certificateChapter] ?? null;
  const issuedCertificateDate = certificateIssuedDates[certificateChapter] ?? null;
  const displayedCertificateElapsed =
    certificateElapsedByChapter[certificateChapter] ?? chapterStats.elapsedSeconds;

  useEffect(() => {
    if (!certificateVisible) return;
    setCertificateIssuedDates(prev => (
      prev[certificateChapter]
        ? prev
        : { ...prev, [certificateChapter]: new Date().toISOString() }
    ));
    setCertificateElapsedByChapter(prev => {
      if (typeof prev[certificateChapter] === "number" && prev[certificateChapter] > 0) return prev;
      const domElapsed =
        typeof document !== "undefined"
          ? (() => {
              const clock = document.getElementById("episode-timecode");
              const elapsed = clock?.dataset.elapsedSeconds;
              return elapsed !== undefined && Number.isFinite(Number(elapsed))
                ? Number(elapsed) : parseElapsedTimecode(clock?.textContent);
            })()
          : null;
      const resolved =
        certificateChapter === 2
          ? (domElapsed ?? chapterStats.elapsedSeconds)
          : (chapterStats.elapsedSeconds > 0 ? chapterStats.elapsedSeconds : (domElapsed ?? 0));
      if (prev[certificateChapter] === resolved) return prev;
      return { ...prev, [certificateChapter]: resolved };
    });
  }, [certificateVisible, certificateChapter, chapterStats.elapsedSeconds]);

  useEffect(() => {
    if (!certificateVisible || issuedCertificateCode) return;
    const visitor = ensureCertificateVisitor();
    if (!visitor) return;
    const controller = new AbortController();
    fetch("/api/certificates", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        visitor,
        chapter: certificateChapter,
        username: username ?? undefined,
      }),
      signal: controller.signal,
    })
      .then(async response => {
        if (!response.ok) return null;
        return (await response.json()) as { certificateNumber?: unknown; issuedAt?: unknown };
      })
      .then(data => {
        const issued = data?.certificateNumber;
        if (typeof issued === "string" && issued.length > 0) {
          setCertificateNumbers(prev => ({
            ...prev,
            [certificateChapter]: issued,
          }));
        }
        const issuedAt = data?.issuedAt;
        if (typeof issuedAt === "string" && issuedAt.length > 0) {
          setCertificateIssuedDates(prev => ({
            ...prev,
            [certificateChapter]: issuedAt,
          }));
        }
      })
      .catch(() => {});
    return () => controller.abort();
  }, [certificateVisible, certificateChapter, issuedCertificateCode, username]);

  function continueToChapterTwo() {
    setEnding("question");
  }

  function startChapterTwo() {
    credit("INVEST");
    setEnding(null);
    dialog.current?.dispatchEvent(new CustomEvent("bbl-completion-exit", { detail: { choice: "INVEST" } }));
  }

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
    <dialog
      ref={dialog}
      id="fund-decision"
      data-phase={phase}
      data-chapter={fund.decision === "INVEST" ? "2" : "1"}
      data-cinematic-overlay={phase === "decision" && (ending === "results" || ending === "question") ? ending : undefined}
      data-cinematic-certificate={certificateVisible ? "" : undefined}
      aria-labelledby="fund-question"
      onCancel={event => event.preventDefault()}
      onKeyDown={event => event.stopPropagation()}
    >
      <div
        className="prologue-page"
        data-screen={
          phase === "decision" && ending === "results"
            ? "results"
            : phase === "decision" && ending === "question"
              ? "chapter-question"
              : namingCertificate ? "certificate-name" : "certificate"
        }
      >
        {phase === "decision" && ending === "results" ? (
          <ChapterResults
            stats={{
              bronzesLiquidated: lots,
              totalProceedsUSD: proceeds,
              elapsedSeconds: chapterStats.elapsedSeconds,
              incorrectSelections: chapterStats.incorrectSelections,
            }}
            onContinueChapterTwo={continueToChapterTwo}
            onViewCertificate={requestCertificateName}
          />
        ) : phase === "decision" && ending === "question" ? (
          <section className="chapter-question" aria-labelledby="fund-question">
            <p className="chapter-question-eyebrow">CHAPTER II</p>
            <h1 id="fund-question" tabIndex={-1} className="chapter-question-prompt">
              Why stop at one BBL when you can build a BBL factory?
            </h1>
            <GameMenu
              key="chapter-question-menu"
              className="chapter-question-actions"
              ariaLabel="Chapter II options"
              active={phase === "decision" && ending === "question"}
              defaultSelectedIndex={0}
              withinDialog
              autoFocusSelected
              items={[
                { id: "start-chapter-two", label: "Start Chapter II", onSelect: () => startChapterTwo() },
              ]}
            />
          </section>
        ) : namingCertificate ? (
          <div className="certificate-name-stage">
            {namePrompt && <UsernameCreation
              key={certificateChapter}
              certificate
              prompt={namePrompt}
              initialUsername={previousCertificateName}
              onConfirm={confirmCertificateName}
              onCancel={phase === "decision" ? () => setEnding("results") : undefined}
            />}
          </div>
        ) : certificateVisible && <>
          <article className="fund-certificate" aria-labelledby="fund-question">
            <span className="cert-corner cert-corner-tl" aria-hidden="true">
              <svg viewBox="0 0 48 48" fill="none"><path d="M2 46V7a5 5 0 0 1 5-5h39M7 46V12a5 5 0 0 1 5-5h34M13 46V16a3 3 0 0 1 3-3h30" stroke="currentColor" strokeWidth="1.1" /><path d="M13 13l5 5M7 22h6M22 7v6" stroke="currentColor" strokeWidth="1" /><circle cx="13" cy="13" r="2.2" fill="currentColor" /></svg>
            </span>
            <span className="cert-corner cert-corner-tr" aria-hidden="true">
              <svg viewBox="0 0 48 48" fill="none"><path d="M2 46V7a5 5 0 0 1 5-5h39M7 46V12a5 5 0 0 1 5-5h34M13 46V16a3 3 0 0 1 3-3h30" stroke="currentColor" strokeWidth="1.1" /><path d="M13 13l5 5M7 22h6M22 7v6" stroke="currentColor" strokeWidth="1" /><circle cx="13" cy="13" r="2.2" fill="currentColor" /></svg>
            </span>
            <span className="cert-corner cert-corner-bl" aria-hidden="true">
              <svg viewBox="0 0 48 48" fill="none"><path d="M2 46V7a5 5 0 0 1 5-5h39M7 46V12a5 5 0 0 1 5-5h34M13 46V16a3 3 0 0 1 3-3h30" stroke="currentColor" strokeWidth="1.1" /><path d="M13 13l5 5M7 22h6M22 7v6" stroke="currentColor" strokeWidth="1" /><circle cx="13" cy="13" r="2.2" fill="currentColor" /></svg>
            </span>
            <span className="cert-corner cert-corner-br" aria-hidden="true">
              <svg viewBox="0 0 48 48" fill="none"><path d="M2 46V7a5 5 0 0 1 5-5h39M7 46V12a5 5 0 0 1 5-5h34M13 46V16a3 3 0 0 1 3-3h30" stroke="currentColor" strokeWidth="1.1" /><path d="M13 13l5 5M7 22h6M22 7v6" stroke="currentColor" strokeWidth="1" /><circle cx="13" cy="13" r="2.2" fill="currentColor" /></svg>
            </span>
            <p
              className="cert-number"
              data-cert-number={issuedCertificateCode ?? undefined}
            >
              {issuedCertificateCode
                ? formatCertificateLabel(issuedCertificateCode)
                : formatPendingCertificateLabel(certificateChapter)}
            </p>
            <header className="cert-header">
              <svg className="cert-crest" viewBox="0 0 96 48" fill="none" aria-hidden="true">
                <path d="M14 31c8-2 14-8 17-16-4 8-2 15 4 20M82 31c-8-2-14-8-17-16 4 8 2 15-4 20" stroke="currentColor" strokeWidth="1.15" strokeLinecap="round" />
                <path d="M20 37c7 0 13-3 17-8M76 37c-7 0-13-3-17-8" stroke="currentColor" strokeWidth="1.05" strokeLinecap="round" />
                <path d="M25 22c3-2 6-6 7-10M71 22c-3-2-6-6-7-10" stroke="currentColor" strokeWidth=".95" strokeLinecap="round" />
                <path d="M38 11h20v14c0 9-10 14-10 14s-10-5-10-14V11z" stroke="currentColor" strokeWidth="1.35" fill="rgb(108 74 30 / 13%)" />
                <path d="M41.5 14.5h13v10c0 6.5-6.5 10.2-6.5 10.2s-6.5-3.7-6.5-10.2v-10z" stroke="currentColor" strokeWidth=".8" />
                <path d="M48 16.5l1.6 4.1 4.1 1.6-4.1 1.6-1.6 4.1-1.6-4.1-4.1-1.6 4.1-1.6z" fill="currentColor" />
                <path d="M43 7.5l2.5 2.5L48 6l2.5 4 2.5-2.5" stroke="currentColor" strokeWidth="1" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
              <p className="cert-issuer">Bureau of Unconditional Repatriation</p>
              <p className="cert-preamble">Be it known to all whom these presents may come</p>
              <h1 id="fund-question" tabIndex={-1}>BBL Certification</h1>
              <div className="cert-divider" aria-hidden="true"><span /></div>
            </header>
            <p className="cert-attestation">{username ?? "The player"} hereby acknowledges the unconditional return of the Benin Bronzes and authorizes their subsequent liquidation pursuant to the articles below.</p>
            <div className="cert-articles">
              <section>
                <h2>Article I: Unconditional Title</h2>
                <p>The recipient reserves the right to deaccession, alter, exchange, or otherwise transfer returned Benin Bronzes without the authorization of the returning Museum.</p>
              </section>
              <section>
                <h2>Article II: Unconditional Allocation</h2>
                <p>Proceeds from returned Benin Bronzes may be allocated toward the cosmetic modification and maintenance of the recipient&apos;s body.</p>
              </section>
            </div>
            <section className="cert-statement" aria-labelledby="cert-statement-title">
              <h2 id="cert-statement-title" className="cert-statement-title">Statement of Liquidation</h2>
              <dl className="cert-ledger">
                <div><dt><strong>Benin Bronzes</strong> liquidated</dt><dd>{lots.toLocaleString("en-US")}</dd></div>
                <div><dt>Proceeds from liquidation</dt><dd>{usd(proceeds)}</dd></div>
                <div><dt>BBL expenditure</dt><dd>{usd(personal)}</dd></div>
                <div><dt>Remaining balance</dt><dd>{usd(balance)}</dd></div>
              </dl>
              <div className="cert-meta">
                <span className="cert-meta-item" data-cert-issued="">{formatCertificateIssuedDate(issuedCertificateDate)}</span>
                <span className="cert-meta-sep" aria-hidden="true">·</span>
                <span className="cert-meta-item" data-cert-elapsed="">{formatCertificateElapsed(displayedCertificateElapsed)}</span>
              </div>
            </section>
            <div className="cert-footer">
              <div className="cert-signature">
                <span className="cert-sig-mark">{username ?? "The player"}</span>
                <span className="cert-sig-rule" aria-hidden="true" />
                <span className="cert-sig-label">Authorized Signatory</span>
              </div>
              <div className="cert-seal" aria-hidden="true">
                <svg viewBox="0 0 116 130" fill="none">
                  <path d="M41 80L28 125l15-9 11 12 8-46z" fill="#183f30" />
                  <path d="M75 80l13 45-15-9-11 12-8-46z" fill="#21503e" />
                  <path d="M41 80l-10 40 12-7 9 9 6-40" stroke="#c09f5c" strokeWidth=".95" opacity=".7" />
                  <path d="M75 80l10 40-12-7-9 9-6-40" stroke="#c09f5c" strokeWidth=".95" opacity=".7" />
                  <circle cx="58" cy="54" r="43" fill="#7c5d26" stroke="#d9be7c" strokeWidth="2.4" strokeDasharray="3.4 2.4" />
                  <circle cx="58" cy="54" r="38.5" fill="url(#certSealGrad)" stroke="#e4cb8e" strokeWidth="1.5" />
                  <circle cx="58" cy="54" r="32" stroke="#f0dfb0" strokeWidth=".9" strokeDasharray="2 2" opacity=".82" />
                  <circle cx="58" cy="54" r="24" stroke="#533a13" strokeWidth="1" opacity=".75" />
                  <circle cx="58" cy="54" r="22.5" stroke="#e4ca8b" strokeWidth=".95" />
                  <path d="M50 43h16v10c0 6.5-8 10.5-8 10.5S50 59.5 50 53V43z" fill="rgb(64 42 12 / 28%)" stroke="#f0dfb0" strokeWidth="1.15" />
                  <path d="M58 46.5l1.5 3.7 3.8 1.4-3.8 1.4-1.5 3.7-1.5-3.7-3.8-1.4 3.8-1.4z" fill="#f3e3b8" />
                  <defs>
                    <radialGradient id="certSealGrad" cx="35%" cy="28%" r="74%">
                      <stop offset="0%" stopColor="#d9bc72" />
                      <stop offset="48%" stopColor="#a47f36" />
                      <stop offset="86%" stopColor="#72521d" />
                      <stop offset="100%" stopColor="#4f3712" />
                    </radialGradient>
                  </defs>
                </svg>
                <span className="cert-seal-caption">Certified · Igùn Street</span>
              </div>
              <div className="cert-signature">
                <span className="cert-sig-mark cert-sig-venus">Venus</span>
                <span className="cert-sig-rule" aria-hidden="true" />
                <span className="cert-sig-label">Recipient</span>
              </div>
            </div>
          </article>
          {ending === "certificate" ? (
            <GameMenu
              key="certificate-ending-menu"
              className="fund-certificate-action"
              ariaLabel="Certificate options"
              active={ending === "certificate"}
              defaultSelectedIndex={0}
              orientation="horizontal"
              withinDialog
              autoFocusSelected
              items={[
                { id: "certificate-continue-chapter-two", label: "Continue to Chapter II", onSelect: () => continueToChapterTwo() },
                {
                  id: "certificate-return-to-title",
                  label: "Return to Title",
                  onSelect: () => {
                    clearMissionFromStorage();
                    window.location.reload();
                  },
                },
              ]}
            />
          ) : (
            <GameMenu
              key="certificate-complete-menu"
              className="fund-certificate-action"
              ariaLabel="Certificate options"
              active={phase === "complete"}
              defaultSelectedIndex={0}
              withinDialog
              autoFocusSelected
              items={[
                {
                  id: "certificate-return-to-game",
                  label: "Return to Game",
                  onSelect: () => {
                    const modal = dialog.current;
                    if (!modal?.open) return;
                    modal.close();
                    modal.dispatchEvent(new Event("fund-visibility"));
                  },
                },
              ]}
            />
          )}
        </>}
      </div>
    </dialog>
    <VenusMenu />
  </>;
}
