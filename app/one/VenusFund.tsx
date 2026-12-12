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
  return (
    <details className="venus-fund" open>
      <summary>
        <span className="fund-title">Venus BBL Fund</span>
        <span className="fund-balance">
          <strong>{dollars.format(saved)}</strong> saved of {dollars.format(goal)}
        </span>
        <progress aria-label="Fund progress" value={saved} max={goal} />
        <span className="fund-next">
          {next ? `${dollars.format(next.target - saved)} to ${next.name}` : "Goal reached"}
        </span>
      </summary>
      <table aria-label="Savings milestones">
        <thead><tr><th>Tier</th><th>Cost</th><th>Target</th></tr></thead>
        <tbody>
          {tiers.map((tier, index) => (
            <tr key={tier.name} aria-current={next === tier ? "step" : undefined}>
              <th scope="row">
                <span>{saved >= tier.target ? "✓" : String(index + 1).padStart(2, "0")}</span>
                {tier.name}
              </th>
              <td>{dollars.format(tier.cost)}</td>
              <td>{dollars.format(tier.target)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </details>
  );
}
