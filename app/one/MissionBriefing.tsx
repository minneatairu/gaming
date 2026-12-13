import { dollars, goal } from './funding';

const instructions = [
  ['Listen to the auctioneer.', 'M3 15v-3a9 9 0 0118 0v3 M3 13h4v8H5a2 2 0 01-2-2z M21 13h-4v8h2a2 2 0 002-2z'],
  ['Add identified lots to your cart.', 'M2 8V3h5 M17 3h5v5 M22 16v5h-5 M7 21H2v-5 M7 12l3 3 7-7'],
  ['Evade the CUPIDs.', 'M3 18h4c6 0 5-12 11-12h3 M17 2l4 4-4 4 M3 6h4l2 1 M15 17l3 1h3 M17 14l4 4-4 4'],
  ['Grow your BBL Fund.', 'M2 19l7-7 4 4 9-11 M15 5h7v7'],
];

export default function MissionBriefing({ begin }: { begin?: () => void }) {
  return <section className="mission">
    <header><span>YOUR MISSION</span><span>2666 / VENUS HQ</span></header>
    <h1>FUND THE BBL.</h1>
    <div className="mission-target">FUNDING TARGET
      <strong className="prologue-type">{dollars.format(goal)}</strong>
    </div>
    <ul>{instructions.map(([line, path]) => <li key={line}>
      <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d={path} /></svg>
      {line}
    </li>)}</ul>
    {begin ? <button type="button" onClick={begin}>BEGIN MISSION →</button> :
      <form method="dialog"><button type="submit">BACK TO PAUSE</button></form>}
  </section>;
}
