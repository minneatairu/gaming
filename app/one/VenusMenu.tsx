import s from './VenusMenu.module.css';

const characters = [
  { key: 'B', title: 'Biped', image: '/idiab.png' },
  { key: 'Q', title: 'Quad', image: '/idia-q.png' },
];
const upgrades = [
  { key: 'walker', title: 'Oversized Legs', image: '/idiab3.png', description: 'Walk as the long-legged Walker.' },
  { key: 'mother', title: 'Mother Cupid', image: '/mothercupid.png', description: 'Chameleon — take the form of Mother Cupid.' },
  { key: 'odeshi', title: 'Odeshi', description: 'Red Fabric — preview only. Not yet available.' },
];

function Portrait({ id, title, image, description }: {
  id: string; title: string; image?: string; description?: string;
}) {
  return <button type="button" className={s.portrait} data-player={id} data-description={description}
    aria-controls={description ? 'upgrade-details' : undefined}>
    <span className={s.frame}>
      <span className={s.rim}>
        <span className={s.blue}>
          {image ? <img src={image} alt="" draggable={false} /> : <span className={s.fabric} />}
        </span>
      </span>
      {description && <span className={s.state}>
        <svg width="16" height="16" viewBox="0 0 24 24" stroke="currentColor" fill="none" strokeWidth="2" aria-hidden="true">
          <g className={s.lock}><rect x="4" y="10" width="16" height="12" rx="3"/><path d="M7 10V7a5 5 0 0 1 10 0v3"/></g>
          <path className={s.check} d="m3 12 6 6L21 5" />
        </svg>
        <span className={s.sr} data-status="" />
      </span>}
    </span>
    <strong>{title}</strong>
    {!description && <small>Selected</small>}
  </button>;
}

export default function VenusMenu() {
  return <dialog id="players-dialog" className={s.menu} aria-labelledby="players-heading">
    <header>
      <h2 id="players-heading">VENUS</h2>
      <form method="dialog"><button aria-label="Close VENUS">×</button></form>
    </header>
    <div role="tablist" aria-label="Venus customization">
      <button role="tab" id="character-tab" aria-controls="venus-character" aria-selected="true">CHARACTER</button>
      <button role="tab" id="upgrades-tab" aria-controls="venus-upgrades" aria-selected="false" tabIndex={-1}>UPGRADES</button>
    </div>
    <section role="tabpanel" id="venus-character" aria-labelledby="character-tab" className={s.character}>
      <div className={s.row}>
        {characters.map(({key, ...props}) => <Portrait key={key} id={key} {...props} />)}
      </div>
    </section>
    <section role="tabpanel" id="venus-upgrades" aria-labelledby="upgrades-tab" className={s.upgrades} hidden>
      <p className={s.count}><span data-unlocks="" /> unlocked</p>
      <div className={s.row}>
        {upgrades.map(({key, ...props}) => <Portrait key={key} id={key} {...props} />)}
      </div>
      <div id="upgrade-details" className={s.details} aria-live="polite" aria-atomic="true">
        <p data-description-text="" />
        <p data-requirement="" />
        <strong data-upgrade-status="" />
      </div>
    </section>
    <p role="status" />
  </dialog>;
}
