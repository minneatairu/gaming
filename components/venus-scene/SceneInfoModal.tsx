'use client';

import { useState } from 'react';
import ReadingMenu, { ReadingMenuChevron } from './ReadingMenu';
import IgunStreetIRL from './IgunStreetIRL';
import s from './SceneInfoModal.module.css';

const sections = [
  { id: 'overview', tab: 'Overview', eyebrow: 'BENIN CITY, 2097', heading: 'The Home Leopards',
    text: null },
  { id: 'institute', tab: 'The Institute', eyebrow: 'IQ', heading: 'Institute of Quadrupedalism',
    text: 'Founded by Venus, the Institute is a collective of five women pursuing superhuman quadrupedal abilities.' },
  { id: 'location', tab: 'The Location', eyebrow: 'BENIN CITY, NIGERIA', heading: 'Igùn Street',
    text: null },
  { id: 'history', tab: 'The History', eyebrow: '1897–2097', heading: 'Repatriation',
    text: 'The return of the Benin Bronzes raises questions about ownership, custodianship and their future.' },
];

export default function SceneInfoModal({ onReplay }: { onReplay?: () => void }) {
  const [active, setActive] = useState(0);
  return <ReadingMenu id="info-modal" title="About" editorial onClose={() => setActive(0)}>
    <div className={s.editorialLayout}>
      <nav className={s.editorialTabs} role="tablist" aria-label="About sections" aria-orientation="vertical">
        {sections.map(({ id, tab }, index) => (
          <button id={`about-tab-${id}`} key={id} type="button" role="tab"
            className={s.menuAction} aria-selected={index === active} data-selected={index === active}
            aria-controls={`about-panel-${id}`} tabIndex={index === active ? 0 : -1}
            onClick={() => setActive(index)}
            onKeyDown={event => {
              const last = sections.length - 1;
              const next = { ArrowUp: index === 0 ? last : index - 1,
                ArrowDown: index === last ? 0 : index + 1, Home: 0, End: last }[event.key];
              if (next === undefined) return;
              event.preventDefault();
              setActive(next);
              document.getElementById(`about-tab-${sections[next].id}`)?.focus();
            }}>
            <ReadingMenuChevron /><span>{tab}</span>
          </button>
        ))}
      </nav>
      {sections.map(({ id, eyebrow, heading, text }, index) => (
        <section key={id} id={`about-panel-${id}`} role="tabpanel" aria-labelledby={`about-tab-${id}`}
          className={s.editorialPanel} hidden={index !== active} tabIndex={0}>
          {index === active && <article className={s.editorialArticle}>
            <p className={s.editorialEyebrow}>{eyebrow}</p>
            <h2>{heading}</h2>
            {id === 'overview' ? <>
              <p><em>The Home Leopards</em> is set in Benin City, Nigeria, in 2097, two hundred years after the British invasion of the Benin Kingdom. The looted Benin Bronzes have been repatriated and are now housed on Igùn Street. Venus, founder of the Institute of Quadrupedalism (IQ), and her fellow members intend to resell the Bronzes to fund the bodily transformations that will grant them superhuman abilities.</p>
              <p>As a player, you must first decide whether to support their plans or keep the Benin Bronzes in Western museums. If you choose to support them, you will navigate Igùn Street as Venus, identify valuable Bronzes, evade CUPIDs and liquidate the objects to fund the Institute&apos;s BBLs.</p>
              <p><em>The Home Leopards</em> asks: Is repatriation truly unconditional if we disagree with what happens to the objects after their return?</p>
            </> : id === 'location' ? <>
              <p>Igùn Street, located in Benin City, Nigeria, is home to the hereditary guild of Benin bronze casters, whose practice spans centuries. Generations of casters have produced works for the royal court, including many of the objects looted during the British invasion of 1897.</p>
              <p>In <em>The Home Leopards</em>, the repatriated Benin Bronzes are housed on Igùn Street, reimagined as a bustling commercial district in 2097.</p>
              <IgunStreetIRL />
            </> : <p>{text}</p>}
            {id === 'overview' && onReplay && <button type="button" id="replay-intro" onClick={onReplay}>Replay Intro</button>}
          </article>}
        </section>
      ))}
    </div>
  </ReadingMenu>;
}
