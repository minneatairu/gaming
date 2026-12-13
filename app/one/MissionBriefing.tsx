import { dollars, goal } from './funding';

export const hints = {
  listen: 'Listen to the auctioneer.',
  identify: 'Identify the announced Bronze.',
  evade: 'Evade the CUPIDs.',
};

export default function MissionBriefing({ replay = false }: { replay?: boolean }) {
  return <section className="mission">
    <p className="venus-label prologue-kicker">YOUR MISSION</p>
    <h1 className="venus-label">FUND THE BBL.</h1>
    <strong className="venus-label prologue-type">{dollars.format(goal)}</strong>
    {replay ? <>
      <div>{Object.values(hints).map(line => <p className="venus-label" key={line}>{line}</p>)}</div>
      <form method="dialog"><button type="submit">BACK TO PAUSE</button></form>
    </> : <p className="venus-label">Identify &amp; sell Bronzes. Evade the CUPIDs.</p>}
  </section>;
}
