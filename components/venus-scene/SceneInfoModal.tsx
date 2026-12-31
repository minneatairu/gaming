'use client';

import { useState } from 'react';
import ReadingMenu, { ReadingMenuChevron } from './ReadingMenu';
import IgunStreetIRL from './IgunStreetIRL';
import s from './SceneInfoModal.module.css';

const sections = [
  { id: 'overview', tab: 'The Game', heading: 'The Home Leopards',
    text: null },
  { id: 'society', tab: 'The Society', heading: 'Society of the Home Leopards',
    text: 'Founded by Venus, the Society of the Home Leopards is a collective of five non-royal Benin women seeking to acquire powers traditionally associated with royalty. Through a specialized BBL procedure at the Quadrupedal Clinic, members seek to activate their quadrupedal superpowers by incorporating genetic material derived from the Oba’s second form, a leopard, and the warrior Queen Idia.' },
  { id: 'location', tab: 'The Location', heading: 'Igùn Street',
    text: null },
  { id: 'history', tab: 'The History', heading: 'Repatriation',
    text: 'The return of the Benin Bronzes raises questions about ownership, custodianship and their future.' },
  { id: 'glossary', tab: 'Glossary', heading: 'Glossary', text: null },
  { id: 'credits', tab: 'Credits', heading: 'Credits', text: null },
];

const glossary = [
  ['RB²', 'Repatriated Benin Bronzes'],
  ['CUPID', 'Cyber Unit for Pinpointing my Items of Desire'],
  ['NEPA', 'Colloquial Nigerian reference to electricity supply'],
  ['Odeshi', 'Protective power associated with invulnerability, adapted in the game as invisibility'],
  ['Ekpen N’Owa', 'Home Leopard'],
  ['Quadrupedal', 'Moving on four limbs'],
  ['Okada', 'Motorcycle transport'],
  ['Danfo', 'Commercial passenger minibus'],
  ['Keke', 'Commercial motorized tricycle'],
] as const;

export function AboutContent({ onReplay, embedded = false, idPrefix }: { onReplay?: () => void; embedded?: boolean; idPrefix?: string }) {
  const [active, setActive] = useState(0);
  const prefix = idPrefix ?? (embedded ? 'unified-about' : 'about');
  return <>
    <div className={s.editorialLayout}>
      <nav className={s.editorialTabs} role="tablist" aria-label="About sections" aria-orientation="vertical">
        {sections.map(({ id, tab }, index) => (
          <button id={`${prefix}-tab-${id}`} key={id} type="button" role="tab"
            className={s.menuAction} aria-selected={index === active} data-selected={index === active}
            aria-controls={`${prefix}-panel-${id}`} tabIndex={index === active ? 0 : -1}
            onClick={() => setActive(index)}
            onKeyDown={event => {
              const last = sections.length - 1;
              const next = { ArrowUp: index === 0 ? last : index - 1,
                ArrowDown: index === last ? 0 : index + 1, Home: 0, End: last }[event.key];
              if (next === undefined) return;
              event.preventDefault();
              setActive(next);
              document.getElementById(`${prefix}-tab-${sections[next].id}`)?.focus();
            }}>
            <ReadingMenuChevron /><span>{tab}</span>
          </button>
        ))}
      </nav>
      {sections.map(({ id, heading, text }, index) => (
        <section key={id} id={`${prefix}-panel-${id}`} role="tabpanel" aria-labelledby={`${prefix}-tab-${id}`}
          className={s.editorialPanel} hidden={index !== active} tabIndex={0}>
          {index === active && <article className={s.editorialArticle}>
            <h2>{heading}</h2>
            {id === 'overview' ? <>
              <p>Set in Benin City in 2097, <em>The Home Leopards</em> imagines a future in which the Benin Bronzes have been unconditionally repatriated. The Society of the Home Leopards sees the returned objects as a financial resource through which its members can fund their quadrupedal transformation.</p>
              <p>Playing as Venus, you must acquire and liquidate the repatriated Benin Bronzes while evading the CUPIDs.</p>
            </> : id === 'location' ? <>
              <p>Igùn Street, located in Benin City, Nigeria, is home to the hereditary guild of Benin bronze casters, whose practice spans centuries. Generations of casters have produced works for the royal court, including many of the objects looted during the British invasion of 1897.</p>
              <p>In <em>The Home Leopards</em>, the repatriated Benin Bronzes are housed on Igùn Street, reimagined as a bustling commercial district in 2097.</p>
              <IgunStreetIRL />
            </> : id === 'glossary' ? <dl className={s.glossary}>
              {glossary.map(([term, meaning]) => <div key={term}>
                <dt>{term}</dt><dd>{meaning}</dd>
              </div>)}
            </dl> : id === 'credits' ? <p>
              The street generators are adapted from <a href="https://sketchfab.com/3d-models/old-fuel-generator-generator-dilemma-36f8b82b739146d09a011b75056e0b2b" target="_blank" rel="noopener noreferrer">Old Fuel Generator (Generator Dilemma)</a> by <a href="https://sketchfab.com/Rigdhi" target="_blank" rel="noopener noreferrer">Rigdhi</a>, licensed under <a href="https://creativecommons.org/licenses/by-nc/4.0/" target="_blank" rel="noopener noreferrer">CC BY-NC 4.0</a>. The model was simplified and resized, and the maker’s names were painted over.
            </p> : <p>{text}</p>}
            {id === 'overview' && onReplay && <button type="button" id={embedded ? 'unified-replay-intro' : 'replay-intro'} onClick={onReplay}>Replay Intro</button>}
          </article>}
        </section>
      ))}
    </div>
  </>;
}

export default function SceneInfoModal({ onReplay }: { onReplay?: () => void }) {
  return <ReadingMenu id="info-modal" title="About" editorial><AboutContent onReplay={onReplay} /></ReadingMenu>;
}
