'use client';

import ReadingMenu, { ReadingMenuChevron } from './ReadingMenu';
import { POWERUPS } from '@/app/one/PowerupsHud';
import { useEffect, useState } from 'react';
import s from './SceneInfoModal.module.css';

const tabs = ['How to Play', 'Controls', 'Power-ups'];

const controls = [
  ['Movement', 'WASD', '↑ ↓ ← →', 'Left stick'],
  ['Run', 'Hold Shift', 'Hold L3 (Controller)'],
  ['Low jump', 'Space', 'A / Cross (Controller)'],
  ['Climb a bus, keke, pole or roof (hold in mid-air to catch an edge)', 'G', 'B / Circle (Controller)'],
  ['Front flip', 'Press Space again in the air'],
  ['Backflip', 'Hold S or ↓ and press Space again in the air'],
  ['Sit in a street chair / stand up', 'X', 'D-pad down (Controller)'],
  ['Walk to a clear bus or keke roof edge and sit / return to squat', 'X', 'D-pad down (Controller)'],
  ['Quadruped hop / mid-air flip', 'Space', 'Space again in the air'],
  ['Activate power-ups', '1 / 2 / 3', 'Click or tap HUD', 'LB / RB / Y'],
  ['Switch camera', 'V', 'D-pad up (Controller)'],
  ['Recenter camera', 'R', 'R3 (Controller)'],
  ['Look around', 'Click and drag', 'Right stick'],
  ['Zoom', 'Scroll', 'Pinch', 'LT / RT (Controller)'],
  ['Object interaction / collect Bronze / read sign', 'E', 'X / Square (Controller)'],
  ['Leave home, back to the street', 'H', 'X / Square (Controller)'],
  ['Dance with the dancers at home', 'E', 'A / Cross (Controller)'],
  ['Pick dance moves at home, or Auto dance', '1–6, 0', 'LB / RB (Controller)'],
  // ['Mark / Unmark Bronze', 'F', 'X (Controller)'],
  ['Open or close the map', 'M', 'View / Select (Controller)'],
  ['Pause', 'Esc', 'Pause button', 'Menu / Start (Controller)'],
];

const steps = [
  {
    title: 'Listen',
    text: 'Press play in the auction panel to hear the Bronze’s name and price.',
  },
  {
    title: 'Locate',
    text: 'Look for a Bronze head. Its name appears when you get close.',
  },
  {
    title: 'Collect',
    text: 'Walk Venus up to a Bronze head to collect it. You can pick up any available lot.',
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
      <h2>Chapter 2 — Quadruped Venus</h2>
      <p>Move relative to the camera, sprint, and hop onto vehicles. Hop again in mid-air to perform a double-hop flip. Movement eases into a run and slows smoothly when released.</p>
      <p>For key bindings, see <strong>Controls</strong>.</p>
    </div>
  );
}

export function GuideContent({ embedded = false, idPrefix }: { embedded?: boolean; idPrefix?: string }) {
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
  const prefix = idPrefix ?? (embedded ? 'unified-guide' : 'how-to-play');
  return (
    <div className={embedded ? s.editorialLayout : undefined}>
      <nav className={embedded ? s.editorialTabs : s.tabs} role="tablist" aria-label="Guide sections" aria-orientation={embedded ? 'vertical' : undefined}>
        {tabs.map((tab, index) => (
          <button key={tab} type="button" className={s.menuAction} data-selected={index === active}
            role="tab" id={prefix + '-tab-' + index}
            aria-controls={prefix + '-section-' + index}
            aria-selected={index === active} tabIndex={index === active ? 0 : -1}
            onClick={() => setActive(index)}
            onKeyDown={event => {
              const next = new Map([
                ['Home', 0], ['End', tabs.length - 1],
                [embedded ? 'ArrowUp' : 'ArrowLeft', (index + tabs.length - 1) % tabs.length],
                [embedded ? 'ArrowDown' : 'ArrowRight', (index + 1) % tabs.length],
              ]).get(event.key);
              if (next === undefined) return;
              event.preventDefault(); setActive(next);
              document.getElementById(prefix + '-tab-' + next)?.focus();
            }}><ReadingMenuChevron /><span>{tab}</span></button>
        ))}
      </nav>
      {tabs.map((tab, index) => (
        <section
          key={tab}
          role="tabpanel"
          id={prefix + '-section-' + index}
          className={embedded ? s.editorialPanel : s.tabPanel}
          aria-labelledby={prefix + '-tab-' + index}
          hidden={active !== index}
          tabIndex={0}
        >
          {tab === 'How to Play' && <><GameplayGuide />{canReplay && <button type="button" id={embedded ? 'unified-replay-gameplay-tutorial' : 'replay-gameplay-tutorial'} className={s.menuAction}
            onClick={() => window.dispatchEvent(new Event('venus-replay-tutorial'))}>
            <ReadingMenuChevron /><span>REPLAY TUTORIAL</span>
          </button>}</>}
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
          {tab === 'Power-ups' && <div className={s.guide}>
            <p>Hover or focus a slot in the bottom HUD to check its ability and unlock progress. Available slots light up in green and can be activated during play. Each power-up lasts 15 seconds and can only be used once.</p>
            <ul>{POWERUPS.map(powerup => <li key={powerup.key}><strong>{powerup.title}</strong> (Key {powerup.hotkey}) — {powerup.description} <span>({powerup.unlockRequirement}.)</span></li>)}</ul>
          </div>}
        </section>
      ))}
    </div>
  );
}

export default function HowToPlayModal() {
  return <ReadingMenu id="how-to-play-modal" title="How to Play"><GuideContent /></ReadingMenu>;
}
