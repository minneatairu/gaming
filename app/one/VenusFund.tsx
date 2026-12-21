"use client";

import GameButton from '@/components/GameButton';
import Image from "next/image";
import { useEffect, useLayoutEffect, useReducer, useRef, useState } from "react";
import VenusMenu from "./VenusMenu";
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
      <span>{dollars.format(tier.cost)}</span>
    </header>
    <p>Funded at {dollars.format(tier.target)} in total proceeds.</p>
    {rows.length === 0 ? <p>No Bronzes sold for this tier yet.</p> : <>
      <p>These Bronzes {paid ? "paid for" : "are funding"} your {tier.name.toLowerCase()}.</p>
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

  function chooseFactory(choice: "KEEP" | "INVEST") {
    credit(choice);
    setEnding(null);
    dialog.current?.dispatchEvent(new CustomEvent("bbl-completion-exit", { detail: { choice } }));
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
      panel.current?.querySelectorAll<HTMLButtonElement>("tbody button")[returning.current]?.focus();
      returning.current = null;
    }
  }, [selected]);

  const next = tiers.find(tier => saved < tier.target);

  return <>
    <details ref={panel} className="venus-fund" data-label={label} data-percent={percent} data-lots={lots}>
      <summary hidden={selected !== null} aria-label={`${label}, ${percent}% funded`}>
        <span className="fund-title" aria-live="polite">{label}: {percent}%</span>
        <progress aria-label="Fund progress" value={progress} max={target} />
      </summary>
      <p aria-live="polite">{usd(progress)} / {usd(target)}</p>
      {phase === "factory" && <p>{usd(outstanding)} outstanding</p>}
      {selected !== null ? <Receipt index={selected} rows={receipts[selected]}
        paid={saved >= tiers[selected].target} back={() => {
          returning.current = selected;
          select(null);
        }} /> :
        <table aria-label="Savings milestones">
          <thead><tr><th>Tier</th><th>Cost</th></tr></thead>
          <tbody>
            {tiers.map((tier, index) => (
              <tr key={tier.name} data-reached={saved >= tier.target} aria-current={next === tier ? "step" : undefined}>
                <th scope="row">
                  <button type="button" onClick={() => select(index)}>
                    <span aria-hidden="true">{saved >= tier.target ? "✓" : ["I", "II", "III", "IV"][index]}</span>
                    {tier.name}
                  </button>
                </th>
                <td>{dollars.format(tier.cost)}</td>
              </tr>
            ))}
          </tbody>
        </table>}
    </details>
    <dialog ref={dialog} id="fund-decision" data-phase={phase} data-cinematic-summary={ending === "summary" ? "" : undefined} aria-labelledby="fund-question"
      onCancel={event => event.preventDefault()} onKeyDown={event => event.stopPropagation()}>
      <div className="prologue-page" data-screen={ending === "summary" ? "mission-summary" : phase === "decision" ? "question" : "certificate"}>
        {ending === "summary" ? <div className="bbl-mission-summary">
          <p>MISSION ACCOMPLISHED</p>
          <h1 id="fund-question" tabIndex={-1} className="venus-label">BBL COMPLETE!</h1>
          <dl>
            <div><dt>Total money raised</dt><dd>{usd(proceeds)}</dd></div>
            <div><dt>Total BBL expenditure</dt><dd>{usd(personal)}</dd></div>
            <div><dt>Benin Bronzes liquidated</dt><dd>{lots.toLocaleString("en-US")}</dd></div>
            <div><dt>Remaining balance</dt><dd>{usd(balance)}</dd></div>
          </dl>
          <GameButton type="button" onClick={() => setEnding("bonus")}>CONTINUE</GameButton>
        </div> : phase === "decision" ? <>
          <p>BONUS MISSION UNLOCKED</p>
          <p>Remaining balance · {usd(balance)}</p>
          <h1 id="fund-question" tabIndex={-1} className="prologue-copy">Why stop at one BBL?<br />Let&apos;s build a BBL Factory.</h1>
          <p>Keep your balance and finish, or invest toward {usd(factoryGoal)}.</p>
          <div className="intro-responses">
            <GameButton size="large" type="button" onClick={() => chooseFactory("KEEP")}>FINISH GAME</GameButton>
            <GameButton size="large" type="button" onClick={() => chooseFactory("INVEST")}>INVEST</GameButton>
          </div>
        </> : phase === "complete" && <>
          <article className="fund-certificate" aria-labelledby="fund-question">
            <h1 id="fund-question" tabIndex={-1}>Certificate of BBL</h1>
            <p>The player hereby acknowledges the unconditional return of the Benin Bronzes and authorizes their subsequent liquidation pursuant to the articles below.</p>
            <dl>
              <div><dt>Beneficiary</dt><dd>Venus</dd></div>
              <div><dt><strong>Benin Bronzes</strong> liquidated</dt><dd>{lots.toLocaleString("en-US")}</dd></div>
              <div><dt>Proceeds from liquidation</dt><dd>{usd(proceeds)}</dd></div>
              <div><dt>BBL expenditure</dt><dd>{usd(personal)}</dd></div>
              <div><dt>BBL Factory expenditure</dt><dd>{usd(factory)}</dd></div>
              <div><dt>Remaining balance</dt><dd>{usd(balance)}</dd></div>
            </dl>
            <section>
              <h2>Article I: Unconditional Title</h2>
              <p>The recipient reserves the right to deaccession, alter, exchange, or otherwise transfer returned Benin Bronzes without the authorization of the returning Museum.</p>
            </section>
            <section>
              <h2>Article II: Unconditional Allocation</h2>
              <p>Proceeds from returned Benin Bronzes may be allocated toward the cosmetic modification and maintenance of the beneficiary&apos;s body.</p>
            </section>
          </article>
          <GameButton type="button" onClick={() => {
            const modal = dialog.current;
            if (!modal?.open) return;
            modal.close();
            modal.dispatchEvent(new Event("fund-visibility"));
          }}>Return to Game</GameButton>
        </>}
      </div>
    </dialog>
    <VenusMenu />
  </>;
}
