const costs = [
  ["Consultation", 250],
  ["Booking Deposit", 1000],
  ["Surgery", 8764],
  ["Post-Op Recovery", 2150],
  ["Aftercare & Maintenance", 1470],
] as const;

const tiers = costs.map(([name, cost], index) => ({
  name, cost,
  target: costs.slice(0, index + 1).reduce((sum, [, amount]) => sum + amount, 0),
}));
const goal = tiers[tiers.length - 1].target;
const dollars = new Intl.NumberFormat("en-US", {
  style: "currency", currency: "USD", maximumFractionDigits: 0,
});

export default function VenusFund({ saved }: { saved: number }) {
  const next = tiers.find(tier => saved < tier.target);
  const percent = Math.min(100, Math.floor(100 * Math.max(0, saved) / goal));
  return (
    <details className="venus-fund">
      <summary aria-label={`BBL Fund, ${percent}% funded`}>
        <span className="fund-title">{percent}%</span>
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
  );
}
