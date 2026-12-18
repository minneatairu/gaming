import { dollars, factoryGoal, goal, tiers } from "./funding";

export default function FundingNotes() {
  const [consultation, deposit, surgery, recovery] = tiers;
  return <details className="funding-notes">
    <summary>BBL budget and data notes</summary>
    <p>The game uses an illustrative {dollars.format(goal)} USD budget based on public pricing
      research. These fixed costs are fictional game rules. They do not constitute medical advice,
      an endorsement or a live quote.</p>
    <p>Venus pays {dollars.format(consultation.cost)} for a consultation and a modeled 10% deposit
      of {dollars.format(deposit.cost)}. Both count toward the {dollars.format(surgery.target)} surgery
      package, leaving {dollars.format(surgery.cost)} for surgery. Seven nights of recovery with
      massages add {dollars.format(recovery.cost)}. The credits and combined arrangement are game
      assumptions. No single provider is represented as offering these terms.</p>
    <p>Research links pending verification of rates and terms
      {" "}· <a href="https://alameddinemd.com/procedures-and-pricing">Alameddine Plastic Surgery</a> (consultation and surgery)
      {" "}· <a href="https://www.pureplasticsurgery.com/pricing">PURE Plastic Surgery</a> (booking policy)
      {" "}· <a href="https://bodiedinmia.com/pricing">Bodied in MIA</a> (recovery).
      {" "}<a href="https://www.realself.com/surgical/brazilian-butt-lift/cost">RealSelf</a> provides context only.</p>
    <p>The optional BBL Factory costs an additional {dollars.format(factoryGoal)}.
      For gameplay consistency, auction prices are converted once to USD using fixed
      December 14, 2026 rates and rounded to the nearest dollar. These values do not
      represent historical dollar equivalents.</p>
    <p>One euro equals 1.07445 USD using the ChatGPT quote from 22:18 UTC.
      One British pound equals 1.28785307 USD using the{" "}
      <a href="https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@2026.12.14/v1/currencies/gbp.json">December 14 currency snapshot</a>.
      USD prices retain their dollar value. The catalogue preserves original prices.
      The seven records in 1897 German marks remain archival pending an approved conversion.</p>
  </details>;
}
