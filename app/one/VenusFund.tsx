"use client";

import { useEffect, useState } from "react";

import VenusMenu from "./VenusMenu";

const costs = [
  ["Consultation", 250],
  ["Deposit", 1000],
  ["Surgery", 8764],
  ["Post-Op Recovery", 2150],
  ["Aftercare", 1470],
] as const;

const tiers = costs.map(([name, cost], index) => ({
  name, cost,
  target: costs.slice(0, index + 1).reduce((sum, [, amount]) => sum + amount, 0),
}));
const goal = tiers[tiers.length - 1].target;
const dollars = new Intl.NumberFormat("en-US", {
  style: "currency", currency: "USD", maximumFractionDigits: 0,
});

export default function VenusFund() {
  const [saved, setSaved] = useState(0);
  useEffect(() => {
    function collect(event: Event) {
      const tier = tiers[(event as CustomEvent<number>).detail - 1];
      if (tier) setSaved(tier.target);
    }
    window.addEventListener("bbl-fund-pickup", collect);
    return () => window.removeEventListener("bbl-fund-pickup", collect);
  }, []);


  const next = tiers.find(tier => saved < tier.target);
  const percent = Math.min(100, Math.floor(100 * Math.max(0, saved) / goal));
  const completed = tiers.filter(tier => saved >= tier.target).length;
  return <>
    <details className="venus-fund" data-percent={percent} data-lots={completed}>
      <summary aria-label={`BBL Fund, ${percent}% funded`}>
        <span className="fund-title" aria-live="polite">BBL Fund: {percent}%</span>
        <progress aria-label="Fund progress" value={saved} max={goal} />
      </summary>
      <table aria-label="Savings milestones">
        <thead><tr><th>Tier</th><th>Cost</th></tr></thead>
        <tbody>
          {tiers.map((tier, index) => (
            <tr key={tier.name} data-reached={saved >= tier.target} aria-current={next === tier ? "step" : undefined}>
              <th scope="row">
                <span>{saved >= tier.target ? "✓" : ["I", "II", "III", "IV", "V"][index]}</span>
                {tier.name}
              </th>
              <td>{dollars.format(tier.cost)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </details>
    <VenusMenu balance={dollars.format(saved)} percent={percent} completed={completed}
      tier={next ? `Tier ${completed + 1} · ${next.name}` : 'Tier 5 · Aftercare complete'} />
  </>;
}
