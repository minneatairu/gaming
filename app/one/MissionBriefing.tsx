"use client";

import { useEffect, useState } from "react";
import { dollars, goal } from './funding';

export const hints = {
  listen: 'Listen to the auctioneer.',
  identify: 'Identify the announced Bronze.',
  evade: 'Evade the CUPIDs.',
};

export function amountAt(elapsed: number) {
  const ticks = Math.ceil(goal / 1000);
  return Math.min(goal, Math.floor(elapsed * ticks / 800) * 1000);
}

function FundingCounter({ reduced }: { reduced: boolean }) {
  const [amount, setAmount] = useState(reduced ? goal : 0);
  useEffect(() => {
    if (reduced || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setAmount(goal);
      return;
    }
    const start = performance.now();
    let frame: number;
    function tick(now: number) {
      const next = amountAt(Math.max(0, now - start));
      setAmount(next);
      if (next < goal) frame = requestAnimationFrame(tick);
    }
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [reduced]);

  return <strong className="mission-amount venus-label" aria-label={dollars.format(goal)}>
    <span aria-hidden="true">{dollars.format(amount)}</span>
    {amount === goal && !reduced && <span className="mission-flare" aria-hidden="true">✦</span>}
  </strong>;
}

type Props = { replay?: boolean; playerCount?: number | null; reduced?: boolean };

export default function MissionBriefing({ replay = false, playerCount = null, reduced = false }: Props) {
  return <section className="mission">
    <p className="mission-heading">YOUR MISSION</p>
    <h1 className="mission-statement">
      SELL
      <FundingCounter reduced={reduced || replay} />
      WORTH OF BRONZES.
    </h1>
    {replay ? <>
      <div>{Object.values(hints).map(line => <p key={line}>{line}</p>)}</div>
      <form method="dialog"><button type="submit">BACK TO PAUSE</button></form>
    </> : playerCount !== null && <p className="mission-support">
      <strong>{playerCount.toLocaleString('en-US')}</strong>
      {playerCount === 1 ? 'Player supports the BBL' : 'Players support the BBL'}
    </p>}
  </section>;
}
