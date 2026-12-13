'use client';

import { useState, type ReactNode } from 'react';
import content from './aboutContent.json';
import PriceArchive from './PriceArchive';
import s from './SceneInfoModal.module.css';

const { context, credits } = content;
const tabs = ['About', 'Context', 'Price Archive', 'Credits'];

export default function SceneInfoModal({ children }: { children: ReactNode }) {
  const [active, setActive] = useState(0);
  return (
    <dialog id="info-modal" className={s.dialog} aria-label="About BBL"
      onClick={event => {
        const dialog = event.currentTarget;
        if (event.target !== dialog) return;
        const box = dialog.getBoundingClientRect();
        if (event.clientX < box.left || event.clientX > box.right ||
            event.clientY < box.top || event.clientY > box.bottom) dialog.close();
      }}>
      <header>
        <div role="tablist" aria-label="About BBL sections">
          {tabs.map((tab, index) => (
            <button key={tab} type="button" role="tab" id={'info-tab-' + index}
              aria-controls={'info-section-' + index} aria-selected={index === active}
              tabIndex={index === active ? 0 : -1}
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
          <button id="info-modal-close" aria-label="Close About BBL">×</button>
        </form>
      </header>
      {tabs.map((tab, index) => (
        <section key={tab} role="tabpanel" id={'info-section-' + index}
          aria-labelledby={'info-tab-' + index} hidden={active !== index} tabIndex={0}>
          {index === 0 && <article>{children}</article>}
          {index === 1 && <article>
            <h2>{context.heading}</h2>
            {context.paragraphs.map((text, i) => <p key={i}>{text}</p>)}
          </article>}
          {index === 2 && active === index && <PriceArchive />}
          {index === 3 && <dl>{credits.map(({ heading, entries }) => (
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
