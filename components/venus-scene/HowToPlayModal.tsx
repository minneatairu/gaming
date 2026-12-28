'use client';

import GameButton from '@/components/GameButton';
import { POWERUPS } from '@/app/one/PowerupsHud';
import { useEffect, useState } from 'react';
import s from './SceneInfoModal.module.css';

const tabs = ['Tips', 'Controls'];

const controls = [
  ['Movement', 'WASD', '↑ ↓ ← →'],
  ['Run', 'Hold Shift'],
  ['Jump or board a vehicle', 'Space'],
  ['Quadruped hop / mid-air flip', 'Space', 'Space again in the air'],
  ['Activate power-ups', '1 / 2 / 3', 'Click or tap HUD', 'LB / RB / Y'],
  ['Switch camera', 'V'],
  ['Recenter camera', 'R'],
  ['Go to the golden-ball vehicle', 'B'],
  ['Look around', 'Click and drag', 'Right stick'],
  ['Zoom', 'Scroll'],
  ['Object interaction / collect Bronze', 'E', 'X / Square (Controller)'],
  ['Mark / Unmark Bronze', 'F', 'X (Controller)'],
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
    text: 'Dodge CUPIDs. Walk down Igùn Street to unlock power-ups, then activate them directly from the bottom HUD (keys 1–3, tap, or controller) without pausing.',
  },
  {
    title: 'Liquidate',
    text: 'Each Bronze sells automatically on pickup to fund the selected SB² beneficiaries in sequence. Open the BBL Fund to inspect each beneficiary’s funding milestones.',
  },
];

function GameplayGuide() {
  return (
    <div className={s.guide}>
      <ol>
        {steps.map(({ title, text }) => (
          <li key={title}>
            <h2>{title}</h2><p>{text}</p>
          </li>
        ))}
      </ol>
      <h2>Chapter I — Time limit</h2>
      <p>You have 10 minutes of active gameplay to fund the selected BBLs. The countdown starts after the opening and tutorial, pauses in menus and the expanded map, and stops as soon as the funding target is reached. CUPIDs, outages and power-ups do not stop it. Reaching 00:00 ends the game with TIME&apos;S UP, independently of your remaining chances.</p>
      <h2>Power-ups</h2>
      <p>Hover or focus any slot in the bottom power-ups HUD to check its ability and unlock progress. Available slots light up in green and can be activated immediately during play. Each power-up lasts 15 seconds and can only be used once.</p>
      <ul>
        {POWERUPS.map(powerup => (
          <li key={powerup.key}>
            <strong>{powerup.title}</strong> ({`Key ${powerup.hotkey}`}) — {powerup.description} <span>({powerup.unlockRequirement}.)</span>
          </li>
        ))}
      </ul>
      <h2>Chapter 2 — Quadruped Venus</h2>
      <p>Move relative to the camera, sprint, and hop onto vehicles. Hop again in mid-air to perform a double-hop flip. Movement eases into a run and slows smoothly when released.</p>
      <p>For key bindings, see <strong>Controls</strong>.</p>
    </div>
  );
}

export default function HowToPlayModal() {
  const [active, setActive] = useState(0);
  const [canReplay, setCanReplay] = useState(false);
  useEffect(() => {
    const sync = () => {
      const root = document.querySelector('.episode-one');
      setCanReplay(root?.getAttribute('data-gameplay-ready') === 'true' && root?.getAttribute('data-mission-suspended') !== 'true');
    };
    sync();
    window.addEventListener('venus-gameplay-ready', sync);
    window.addEventListener('venus-tutorial-change', sync);
    return () => { window.removeEventListener('venus-gameplay-ready', sync); window.removeEventListener('venus-tutorial-change', sync); };
  }, []);
  return (
    <dialog
      id="how-to-play-modal"
      data-panel-surface="glass"
      className={s.dialog}
      aria-labelledby="how-to-play-modal-title"
      onClose={() => setActive(0)}
      onClick={event => {
        const dialog = event.currentTarget;
        if (event.target !== dialog) return;
        const box = dialog.getBoundingClientRect();
        if (event.clientX < box.left || event.clientX > box.right ||
            event.clientY < box.top || event.clientY > box.bottom) dialog.close();
      }}
    >
      <header>
        <div className={s.titleRow}>
          <h2 id="how-to-play-modal-title" className={s.title}>How to Play</h2>
          <form method="dialog">
            <GameButton size="icon" id="how-to-play-modal-close" aria-label="Close How to Play">×</GameButton>
          </form>
        </div>
        <div role="tablist" aria-label="How to Play sections">
          {tabs.map((tab, index) => (
            <GameButton
              size="small"
              key={tab}
              type="button"
              role="tab"
              id={'how-to-play-tab-' + index}
              aria-controls={'how-to-play-section-' + index}
              aria-selected={index === active}
              tabIndex={index === active ? 0 : -1}
              onFocus={() => {
                if (index === 0) document.getElementById('how-to-play-section-0')?.scrollTo(0, 0);
              }}
              onClick={() => setActive(index)}
              onKeyDown={event => {
                const next = new Map([
                  ['Home', 0],
                  ['End', tabs.length - 1],
                  ['ArrowLeft', (index + tabs.length - 1) % tabs.length],
                  ['ArrowRight', (index + 1) % tabs.length],
                ]).get(event.key);
                if (next === undefined) return;
                event.preventDefault();
                setActive(next);
                document.getElementById('how-to-play-tab-' + next)?.focus();
              }}
            >
              {tab}
            </GameButton>
          ))}
        </div>
      </header>
      <div className={s.guide}>
        <GameButton type="button" id="replay-gameplay-tutorial" disabled={!canReplay}
          onClick={() => window.dispatchEvent(new Event('venus-replay-tutorial'))}>
          REPLAY TUTORIAL
        </GameButton>
      </div>
      {tabs.map((tab, index) => (
        <section
          key={tab}
          role="tabpanel"
          id={'how-to-play-section-' + index}
          className={s.flushSection}
          aria-labelledby={'how-to-play-tab-' + index}
          hidden={active !== index}
          tabIndex={0}
        >
          {tab === 'Tips' && <GameplayGuide />}
          {tab === 'Controls' && (
            <dl className={s.bindings}>
              {controls.map(([action, ...keys]) => (
                <div key={action}>
                  <dt>{action}</dt>
                  <dd>{keys.map(key => <kbd key={key}>{key}</kbd>)}</dd>
                </div>
              ))}
            </dl>
          )}
        </section>
      ))}
    </dialog>
  );
}
