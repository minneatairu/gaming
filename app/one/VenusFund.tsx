"use client";

import GameButton from '@/components/GameButton';
import Image from "next/image";
import { useEffect, useLayoutEffect, useReducer, useRef, useState } from "react";
import VenusMenu from "./VenusMenu";
import { usePlayerUsername } from "./PlayerUsername";
import { creditFund, dollars, emptyFund, factoryGoal, finances, tiers, usd, type BronzeSale } from "./funding";

function Receipt({ index, rows, paid, back }: {
  index: number;
  rows: BronzeSale[];
  paid: boolean;
  back: () => void;
}) {
  const tier = tiers[index];
  return <section className="fund-receipt" aria-label={tier.name}>
    <header>
      <GameButton size="icon" type="button" autoFocus onClick={back} aria-label="Back to BBL Fund">
        <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.75" aria-hidden="true">
          <path d="M11 4l-8 8 8 8M3 12h18" />
        </svg>
      </GameButton>
      <h3>{tier.name}</h3>
      <span className="fund-receipt-cost">{dollars.format(tier.cost)}</span>
    </header>
    <p className="fund-receipt-meta">Clears at {dollars.format(tier.target)} total loot.</p>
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
  const username = usePlayerUsername();
  const [fund, credit] = useReducer(creditFund, emptyFund);
  const { receipts } = fund;
  const { saved, lots, percent, phase, target, progress, outstanding, balance, personal, factory, proceeds } = finances(fund);
  const label = phase === "factory" ? "Factory Fund" : "BBL Fund";
  const [selected, select] = useState<number | null>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const [ending, setEnding] = useState<"summary" | "bonus" | null>(null);
  const completionStarted = useRef(false);
  const reported = useRef({ lots: 0, saved: 0 });
  useLayoutEffect(() => {
    const modal = dialog.current!;
    const previous = reported.current;
    reported.current = { lots, saved };
    const outcome = phase === "complete" || (phase === "decision" && ending !== null);
    const showOutcome = outcome && lots > previous.lots;
    const milestones = tiers.filter(t => previous.saved < t.target && t.target <= saved);
    for (const sale of fund.sales.slice(previous.lots)) {
      const finalSale = sale === fund.sales[lots - 1];
      modal.dispatchEvent(new CustomEvent("bronze-sold", {
        detail: { amount: usd(sale.amount), amountUSD: sale.amount, outcome: showOutcome && finalSale,
          progressMessage: fund.decision === "INVEST"
            ? `You've reached ${percent}% of your goal.`
            : `You've funded ${percent}% of the BBL!`,
          milestones: finalSale ? milestones.map(t => t.name) : [] },
      }));
    }
    if (phase === "decision" && !completionStarted.current) {
      completionStarted.current = true;
      modal.dispatchEvent(new Event("bbl-completion-start"));
    }
    function updateDialog() {
      if (outcome) {
        if (!modal.open) modal.showModal();
        modal.querySelector("h1")?.focus();
      } else if (!outcome && modal.open) {
        modal.close();
        select(null);
      }
      modal.dispatchEvent(new Event("fund-visibility"));
    }
    if (showOutcome) {
      const timer = window.setTimeout(updateDialog, 1800);
      return () => window.clearTimeout(timer);
    }
    updateDialog();
  }, [fund.sales, fund.decision, lots, saved, phase, percent, ending]);
  useEffect(() => {
    const modal = dialog.current!;
    const summarize = () => setEnding("summary");
    modal.addEventListener("bbl-completion-ready", summarize);
    return () => modal.removeEventListener("bbl-completion-ready", summarize);
  }, []);

  function investInFactory() {
    credit("INVEST");
    setEnding(null);
    dialog.current?.dispatchEvent(new CustomEvent("bbl-completion-exit", { detail: { choice: "INVEST" } }));
  }

  const returning = useRef<number | null>(null);
  const panel = useRef<HTMLDetailsElement>(null);
  useEffect(() => {
    function collect(event: Event) {
      credit((event as CustomEvent<BronzeSale>).detail);
    }
    window.addEventListener("bbl-fund-pickup", collect);
    return () => window.removeEventListener("bbl-fund-pickup", collect);
  }, []);
  useEffect(() => {
    if (selected === null && returning.current !== null) {
      panel.current?.querySelectorAll<HTMLButtonElement>(".fund-stage-btn")[returning.current]?.focus();
      returning.current = null;
    }
  }, [selected]);

  const next = tiers.find(tier => saved < tier.target);
  const completedStages = tiers.filter(tier => saved >= tier.target).length;
  const fillPercent = target > 0 ? Math.min(100, (progress / target) * 100) : 0;

  return <>
    <details ref={panel} className="venus-fund" data-label={label} data-percent={percent} data-lots={lots} data-complete={percent >= 100 ? "" : undefined}>
      <summary hidden={selected !== null} aria-label={`${label}, ${percent}% funded`}>
        <span className="fund-title" aria-live="polite">
          <span className="fund-label-group">
            <span className="fund-name">{label}</span>
            <span className="fund-stage-count">{completedStages}/{tiers.length}</span>
          </span>
          <span className="fund-pct">{percent}%</span>
        </span>
        <span className="fund-meter" aria-hidden="true">
          <span className="fund-meter-fill" style={{ width: `${fillPercent}%` }} />
          <span className="fund-meter-ticks"><span /><span /><span /></span>
        </span>
        <progress className="fund-sr-progress" aria-label="Fund progress" value={progress} max={target} />
        <span className="fund-loot-strip" aria-live="polite">
          <strong className="fund-loot-now">{usd(progress)}</strong>
          <span className="fund-loot-goal">
            {phase === "factory" ? `${usd(outstanding)} left` : `Goal ${usd(target)}`}
          </span>
        </span>
      </summary>
      {selected !== null ? <Receipt index={selected} rows={receipts[selected]}
        paid={saved >= tiers[selected].target} back={() => {
          returning.current = selected;
          select(null);
        }} /> :
        <ol className="fund-stages" aria-label="BBL funding stages">
          {tiers.map((tier, index) => {
            const prevTarget = index === 0 ? 0 : tiers[index - 1].target;
            const tierFill = Math.max(0, Math.min(100, ((saved - prevTarget) / tier.cost) * 100));
            const reached = saved >= tier.target;
            const isCurrent = next === tier;
            return (
              <li key={tier.name} className="fund-stage" data-reached={reached} aria-current={isCurrent ? "step" : undefined}>
                <button type="button" className="fund-stage-btn" onClick={() => select(index)}>
                  <span className="fund-stage-badge" aria-hidden="true">
                    {reached ? "✓" : `0${index + 1}`}
                  </span>
                  <span className="fund-stage-body">
                    <span className="fund-stage-top">
                      <span className="fund-stage-name" data-stage-name="">{tier.name}</span>
                      <span className="fund-stage-cost">{dollars.format(tier.cost)}</span>
                    </span>
                    <span className="fund-stage-bar-row">
                      <span className="fund-stage-bar" aria-hidden="true">
                        <span style={{ width: `${tierFill}%` }} />
                      </span>
                      <span className="fund-stage-state">
                        {reached ? "Cleared" : isCurrent ? "Active" : "Locked"}
                      </span>
                    </span>
                  </span>
                </button>
              </li>
            );
          })}
        </ol>}
    </details>
    <dialog ref={dialog} id="fund-decision" data-phase={phase} data-cinematic-certificate={ending === "summary" ? "" : undefined} aria-labelledby="fund-question"
      onCancel={event => event.preventDefault()} onKeyDown={event => event.stopPropagation()}>
      <div className="prologue-page" data-screen={phase === "decision" && ending !== "summary" ? "question" : "certificate"}>
        {phase === "decision" && ending !== "summary" ? <>
          <h1 id="fund-question" tabIndex={-1} className="prologue-copy">Why stop at one BBL?<br />Let&apos;s build a BBL Factory.</h1>
          <p>BBL factory cost = {usd(factoryGoal)}</p>
          <p>Current balance = {usd(balance)}</p>
          <div className="intro-responses">
            <GameButton size="large" type="button" onClick={() => window.location.reload()}>Finish Game</GameButton>
            <GameButton size="large" type="button" onClick={investInFactory}>Invest</GameButton>
          </div>
        </> : (ending === "summary" || phase === "complete") && <>
          <article className="fund-certificate" aria-labelledby="fund-question">
            <span className="cert-corner cert-corner-tl" aria-hidden="true">
              <svg viewBox="0 0 40 40" fill="none"><path d="M2 38V6a4 4 0 0 1 4-4h32M8 38V11a3 3 0 0 1 3-3h27M2 16h8M16 2v8" stroke="currentColor" strokeWidth="1.2" /><circle cx="11" cy="11" r="2" fill="currentColor" /></svg>
            </span>
            <span className="cert-corner cert-corner-tr" aria-hidden="true">
              <svg viewBox="0 0 40 40" fill="none"><path d="M2 38V6a4 4 0 0 1 4-4h32M8 38V11a3 3 0 0 1 3-3h27M2 16h8M16 2v8" stroke="currentColor" strokeWidth="1.2" /><circle cx="11" cy="11" r="2" fill="currentColor" /></svg>
            </span>
            <span className="cert-corner cert-corner-bl" aria-hidden="true">
              <svg viewBox="0 0 40 40" fill="none"><path d="M2 38V6a4 4 0 0 1 4-4h32M8 38V11a3 3 0 0 1 3-3h27M2 16h8M16 2v8" stroke="currentColor" strokeWidth="1.2" /><circle cx="11" cy="11" r="2" fill="currentColor" /></svg>
            </span>
            <span className="cert-corner cert-corner-br" aria-hidden="true">
              <svg viewBox="0 0 40 40" fill="none"><path d="M2 38V6a4 4 0 0 1 4-4h32M8 38V11a3 3 0 0 1 3-3h27M2 16h8M16 2v8" stroke="currentColor" strokeWidth="1.2" /><circle cx="11" cy="11" r="2" fill="currentColor" /></svg>
            </span>
            <header className="cert-header">
              <svg className="cert-crest" viewBox="0 0 64 36" fill="none" aria-hidden="true">
                <path d="M8 22c6-1 10-5 12-10-3 6-2 11 2 14M56 22c-6-1-10-5-12-10 3 6 2 11-2 14" stroke="currentColor" strokeWidth="1.15" strokeLinecap="round" />
                <path d="M14 27c5 0 9-2 12-6M50 27c-5 0-9-2-12-6" stroke="currentColor" strokeWidth="1.1" strokeLinecap="round" />
                <circle cx="32" cy="18" r="9.5" stroke="currentColor" strokeWidth="1.25" />
                <circle cx="32" cy="18" r="6.5" stroke="currentColor" strokeWidth=".75" strokeDasharray="1.8 1.8" />
                <path d="M32 12.2l1.6 4.2 4.2 1.6-4.2 1.6L32 23.8l-1.6-4.2-4.2-1.6 4.2-1.6z" fill="currentColor" />
              </svg>
              <p className="cert-issuer">Ministry of Unconditional Repatriation</p>
              <h1 id="fund-question" tabIndex={-1}>BBL Certification</h1>
              <div className="cert-divider" aria-hidden="true"><span /></div>
              <p className="cert-preamble">Be it known to all whom these presents may come</p>
            </header>
            <p className="cert-attestation">{username ?? "The player"} hereby acknowledges the unconditional return of the Benin Bronzes and authorizes their subsequent liquidation pursuant to the articles below.</p>
            <dl className="cert-ledger">
              <div><dt>Beneficiary</dt><dd>Venus</dd></div>
              <div><dt><strong>Benin Bronzes</strong> liquidated</dt><dd>{lots.toLocaleString("en-US")}</dd></div>
              <div><dt>Proceeds from liquidation</dt><dd>{usd(proceeds)}</dd></div>
              <div><dt>BBL expenditure</dt><dd>{usd(personal)}</dd></div>
              <div><dt>BBL Factory expenditure</dt><dd>{usd(factory)}</dd></div>
              <div><dt>Remaining balance</dt><dd>{usd(balance)}</dd></div>
            </dl>
            <div className="cert-articles">
              <section>
                <h2>Article I: Unconditional Title</h2>
                <p>The recipient reserves the right to deaccession, alter, exchange, or otherwise transfer returned Benin Bronzes without the authorization of the returning Museum.</p>
              </section>
              <section>
                <h2>Article II: Unconditional Allocation</h2>
                <p>Proceeds from returned Benin Bronzes may be allocated toward the cosmetic modification and maintenance of the beneficiary&apos;s body.</p>
              </section>
            </div>
            <div className="cert-footer">
              <div className="cert-signature">
                <span className="cert-sig-mark">{username ?? "The player"}</span>
                <span className="cert-sig-rule" aria-hidden="true" />
                <span className="cert-sig-label">Authorized Signatory</span>
              </div>
              <div className="cert-seal" aria-hidden="true">
                <svg viewBox="0 0 110 124" fill="none">
                  <path d="M38 78L27 119l14-8 11 11 7-42z" fill="#0b523b" />
                  <path d="M72 78l11 41-14-8-11 11-7-42z" fill="#11694c" />
                  <path d="M38 78l-9 37 11-6 9 9 6-38" stroke="#8be3be" strokeWidth=".9" opacity=".68" />
                  <path d="M72 78l9 37-11-6-9 9-6-38" stroke="#8be3be" strokeWidth=".9" opacity=".68" />
                  <circle cx="55" cy="52" r="41" fill="#0f6c4e" stroke="#8be3be" strokeWidth="2" strokeDasharray="3.2 2.4" />
                  <circle cx="55" cy="52" r="37" fill="url(#certSealGrad)" stroke="#a7f3d0" strokeWidth="1.4" />
                  <circle cx="55" cy="52" r="30.5" stroke="#d1fae5" strokeWidth=".85" strokeDasharray="2 2" opacity=".82" />
                  <circle cx="55" cy="52" r="22" stroke="#a7f3d0" strokeWidth="1" />
                  <path d="M55 36l3.4 9.5 9.8.4-7.7 6 2.7 9.5L55 55.8l-8.2 5.6 2.7-9.5-7.7-6 9.8-.4z" fill="#d1fae5" />
                  <defs>
                    <radialGradient id="certSealGrad" cx="38%" cy="32%" r="70%">
                      <stop offset="0%" stopColor="#20b484" />
                      <stop offset="68%" stopColor="#0f6f50" />
                      <stop offset="100%" stopColor="#08422f" />
                    </radialGradient>
                  </defs>
                </svg>
                <span className="cert-seal-caption">Certified · Igùn Street</span>
              </div>
              <div className="cert-signature">
                <span className="cert-sig-mark cert-sig-venus">Venus</span>
                <span className="cert-sig-rule" aria-hidden="true" />
                <span className="cert-sig-label">Beneficiary</span>
              </div>
            </div>
          </article>
          {ending === "summary" ? (
            <GameButton type="button" onClick={() => setEnding("bonus")}>Play Chapter 2</GameButton>
          ) : <GameButton type="button" onClick={() => {
            const modal = dialog.current;
            if (!modal?.open) return;
            modal.close();
            modal.dispatchEvent(new Event("fund-visibility"));
          }}>Return to Game</GameButton>}
        </>}
      </div>
    </dialog>
    <VenusMenu />
  </>;
}
