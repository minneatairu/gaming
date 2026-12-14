"use client";

import Image from "next/image";
import { useEffect, useReducer, useRef, useState } from "react";
import VenusMenu from "./VenusMenu";
import { creditFund, dollars, emptyFund, goal, tiers, type BronzeSale } from "./funding";

const expenses = ["consultation", "deposit", "surgery", "recovery", "aftercare"];
const fractional = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });

function Receipt({ index, rows, paid, back }: {
  index: number;
  rows: BronzeSale[];
  paid: boolean;
  back: () => void;
}) {
  const tier = tiers[index];
  return <section className="fund-receipt" aria-label={tier.name}>
    <header>
      <button type="button" autoFocus onClick={back} aria-label="Back to BBL Fund">
        <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.75" aria-hidden="true">
          <path d="M11 4l-8 8 8 8M3 12h18" />
        </svg>
      </button>
      <h3>{tier.name}</h3>
      <span>{dollars.format(tier.cost)}</span>
    </header>
    {rows.length === 0 ? <p>No Bronzes sold for this tier yet.</p> : <>
      <p>These Bronzes {paid ? "paid for" : "are funding"} your {expenses[index]}.</p>
      <div className="fund-objects" tabIndex={0}>
        {rows.map(({ id, image, name, amount }) =>
          <figure key={id}>
            <Image src={image} alt="" width={180} height={180} />
            <figcaption>{name}<strong>{(Number.isInteger(amount) ? dollars : fractional).format(amount)}</strong></figcaption>
          </figure>
        )}
      </div>
    </>}
  </section>;
}

export default function VenusFund() {
  const [{ saved, lots, receipts }, credit] = useReducer(creditFund, emptyFund);
  const [selected, select] = useState<number | null>(null);
  const returning = useRef<number | null>(null);
  const panel = useRef<HTMLDetailsElement>(null);
  useEffect(() => {
    function collect(event: Event) {
      credit((event as CustomEvent<number | BronzeSale>).detail);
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
  const percent = Math.floor(100 * saved / goal);
  return <>
    <details ref={panel} className="venus-fund" data-percent={percent} data-lots={lots}
      data-pickup-credit={next ? next.target - saved : 0}>
      <summary hidden={selected !== null} aria-label={`BBL Fund, ${percent}% funded`}>
        <span className="fund-title" aria-live="polite">BBL Fund: {percent}%</span>
        <progress aria-label="Fund progress" value={saved} max={goal} />
      </summary>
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
                    <span aria-hidden="true">{saved >= tier.target ? "✓" : ["I", "II", "III", "IV", "V"][index]}</span>
                    {tier.name}
                  </button>
                </th>
                <td>{dollars.format(tier.cost)}</td>
              </tr>
            ))}
          </tbody>
        </table>}
    </details>
    <VenusMenu />
  </>;
}
