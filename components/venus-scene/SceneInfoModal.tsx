'use client';

import { useState, type ReactNode } from 'react';
import content from './aboutContent.json';
import s from './SceneInfoModal.module.css';

const { credits } = content;
const tabs = ['How to Play', 'About', 'Credits'];

const steps = [
  {
    title: 'Listen',
    text: 'Press play in the auction panel to hear the Bronze’s name and price.',
    icon: 'M3 9h4l5-4v14l-5-4H3z M16 8a6 6 0 0 1 0 8 M19 5a10 10 0 0 1 0 14',
  },
  {
    title: 'Locate',
    text: 'Look for a gold sphere. Its price turns yellow while the auctioneer announces it.',
    icon: 'M19 10c0 5-7 12-7 12S5 15 5 10a7 7 0 1 1 14 0Z M15 10a3 3 0 1 1-6 0 3 3 0 1 1 6 0Z',
  },
  {
    title: 'Collect',
    text: 'Walk Venus into a sphere to collect the Bronze. You can pick up any available lot.',
    icon: 'M12 3v12m-5-5 5 5 5-5 M4 15v5h16v-5',
  },
  {
    title: 'Evade',
    text: 'Dodge CUPIDs. Walk to unlock upgrades, then select a green check in Venus → Upgrades to equip one.',
    icon: 'M3 18h4c5 0 5-12 10-12h4m-4-4 4 4-4 4 M3 6h4l2 2m6 8 2 2h4m-4-4 4 4-4 4',
  },
  {
    title: 'Liquidate',
    text: 'Each Bronze sells automatically on pickup. Open the BBL Fund to see which costs the sale covered.',
    icon: 'M12 2v20m5-16H9a3 3 0 0 0 0 6h6a3 3 0 0 1 0 6H7',
  },
];

function HowToPlay() {
  return <div className={s.guide}>
    <ol>
      {steps.map(({ title, text, icon }) => (
        <li key={title}>
          <svg aria-hidden="true" width="24" height="24" viewBox="0 0 24 24" fill="none"
            stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
            <path d={icon} />
          </svg>
          <div><h2>{title}</h2><p>{text}</p></div>
        </li>
      ))}
    </ol>
    <p>For key bindings, see <strong>Settings → Controls</strong>.</p>
  </div>;
}

export default function SceneInfoModal({ children }: { children: ReactNode }) {
  const [active, setActive] = useState(0);
  return (
    <dialog id="info-modal" className={s.dialog} aria-label="Information"
      onClose={() => setActive(0)}
      onClick={event => {
        const dialog = event.currentTarget;
        if (event.target !== dialog) return;
        const box = dialog.getBoundingClientRect();
        if (event.clientX < box.left || event.clientX > box.right ||
            event.clientY < box.top || event.clientY > box.bottom) dialog.close();
      }}>
      <header>
        <div role="tablist" aria-label="Information sections">
          {tabs.map((tab, index) => (
            <button key={tab} type="button" role="tab" id={'info-tab-' + index}
              aria-controls={'info-section-' + index} aria-selected={index === active}
              tabIndex={index === active ? 0 : -1}
              onFocus={() => {
                if (index === 0) document.getElementById('info-section-0')?.scrollTo(0, 0);
              }}
              onClick={() => setActive(index)}
              onKeyDown={event => {
                const next = new Map([['Home', 0], ['End', tabs.length - 1],
                  ['ArrowLeft', (index + tabs.length - 1) % tabs.length],
                  ['ArrowRight', (index + 1) % tabs.length]]).get(event.key);
                if (next === undefined) return;
                event.preventDefault();
                setActive(next);
                document.getElementById('info-tab-' + next)?.focus();
              }}>{tab}</button>
          ))}
        </div>
        <form method="dialog">
          <button id="info-modal-close" aria-label="Close Information">×</button>
        </form>
      </header>
      {tabs.map((tab, index) => (
        <section key={tab} role="tabpanel" id={'info-section-' + index}
          aria-labelledby={'info-tab-' + index} hidden={active !== index} tabIndex={0}>
          {tab === 'How to Play' && <HowToPlay />}
          {tab === 'About' && <article>{children}</article>}
          {tab === 'Credits' && <dl>{credits.map(({ heading, entries }) => (
            <div key={heading}>
              <dt>{heading}</dt>
              <dd>{entries.map((entry, i) => <p key={i}>{entry}</p>)}</dd>
            </div>
          ))}</dl>}
        </section>
      ))}
    </dialog>
  );
}
