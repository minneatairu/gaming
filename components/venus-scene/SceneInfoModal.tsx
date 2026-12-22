'use client';

import GameButton from '@/components/GameButton';
import { useState, type ReactNode } from 'react';
import IgunStreetIRL from './IgunStreetIRL';
import s from './SceneInfoModal.module.css';

const tabs = ['About', 'Igùn Str.', 'Tips', 'Controls'];
const controls = [
  ['Movement', 'WASD', '↑ ↓ ← →'],
  ['Run', 'Hold Shift'],
  ['Jump or board a vehicle', 'Space'],
  ['Quadruped hop / mid-air flip', 'Space', 'Space again in the air'],
  ['Switch camera', 'V'],
  ['Recenter camera', 'R'],
  ['Go to the golden-ball vehicle', 'B'],
  ['Orbit or steer', 'Drag', 'Q / E'],
  ['Zoom', 'Scroll'],
  ['Object interaction', 'Click character'],
  ['Pause', 'Pause button'],
];

const steps = [
  {
    title: 'Listen',
    text: 'Press play in the auction panel to hear the Bronze’s name and price.',
  },
  {
    title: 'Locate',
    text: 'Look for a gold sphere. Its price turns yellow while the auctioneer announces it.',
  },
  {
    title: 'Collect',
    text: 'Walk Venus into a sphere to collect the Bronze. You can pick up any available lot.',
  },
  {
    title: 'Evade',
    text: 'Dodge CUPIDs. Walk to unlock upgrades, then select a green check in Venus → Upgrades to equip one.',
  },
  {
    title: 'Liquidate',
    text: 'Each Bronze sells automatically on pickup. Open the BBL Fund to see which costs the sale covered.',
  },
];

function HowToPlay() {
  return <div className={s.guide}>
    <ol>
      {steps.map(({ title, text }) => (
        <li key={title}>
          <h2>{title}</h2><p>{text}</p>
        </li>
      ))}
    </ol>
    <h2>Chapter 2 — Quadruped Venus</h2>
    <p>Move relative to the camera, sprint, and hop onto vehicles. Hop again in mid-air to perform a double-hop flip. Movement eases into a run and slows smoothly when released.</p>
    <p>For key bindings, see <strong>Information → Controls</strong>.</p>
  </div>;
}

export default function SceneInfoModal({ children }: { children: ReactNode }) {
  const [active, setActive] = useState(0);
  return (
    <dialog id="info-modal" data-panel-surface="glass" className={s.dialog} aria-labelledby="info-modal-title"
      onClose={() => setActive(0)}
      onClick={event => {
        const dialog = event.currentTarget;
        if (event.target !== dialog) return;
        const box = dialog.getBoundingClientRect();
        if (event.clientX < box.left || event.clientX > box.right ||
            event.clientY < box.top || event.clientY > box.bottom) dialog.close();
      }}>
      <header>
        <div className={s.titleRow}>
          <h2 id="info-modal-title" className={s.title}>About Unconditionally</h2>
          <form method="dialog">
            <GameButton size="icon" id="info-modal-close" aria-label="Close Information">×</GameButton>
          </form>
        </div>
        <div role="tablist" aria-label="Information sections">
          {tabs.map((tab, index) => (
            <GameButton size="small" key={tab} type="button" role="tab" id={'info-tab-' + index}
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
              }}>{tab}</GameButton>
          ))}
        </div>
      </header>
      {tabs.map((tab, index) => (
        <section key={tab} role="tabpanel" id={'info-section-' + index}
          className={tab === 'Tips' || tab === 'Controls' ? s.flushSection : undefined}
          aria-labelledby={'info-tab-' + index} hidden={active !== index} tabIndex={0}>
          {tab === 'Tips' && <HowToPlay />}
          {tab === 'About' && <article>{children}</article>}
          {tab === 'Igùn Str.' && active === index && <IgunStreetIRL />}
          {tab === 'Controls' && <dl className={s.bindings}>
            {controls.map(([action, ...keys]) => (
              <div key={action}>
                <dt>{action}</dt>
                <dd>{keys.map(key => <kbd key={key}>{key}</kbd>)}</dd>
              </div>
            ))}
          </dl>}
        </section>
      ))}
    </dialog>
  );
}
