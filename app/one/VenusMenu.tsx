import s from './VenusMenu.module.css';

const upgrades = [
  { key: 'walker', title: 'Oversized Legs', description: 'Walk as the long-legged Walker.' },
  { key: 'mother', title: 'Mother Cupid', description: 'Take the form of Mother Cupid.' },
  { key: 'odeshi', title: 'Odeshi', description: 'Red fabric preview. Not yet available.' },
];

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
      <div className={s.stage}>
        <button data-direction="-1" aria-label="Previous embodiment">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M16 3 7 12l9 9"/></svg>
        </button>
        <canvas id="venus-render" tabIndex={0} role="img" aria-label="Venus. Drag or use left and right arrow keys to rotate." />
        <button data-direction="1" aria-label="Next embodiment">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m8 3 9 9-9 9"/></svg>
        </button>
      </div>
      <h3 id="venus-equipped" aria-live="polite" />
      <div className={s.dots}>
        <button data-player="B" aria-label="Biped" />
        <button data-player="Q" aria-label="Quad" />
      </div>
    </section>
    <section role="tabpanel" id="venus-upgrades" aria-labelledby="upgrades-tab" className={s.upgrades} hidden>
      <p><span data-unlocks="" /> unlocked</p>
      {upgrades.map(({ key, title, description }) =>
        <button type="button" className={s.upgrade} data-player={key} key={key} disabled data-locked="">
          {key === 'mother' ? <img src="/mothercupid.png" alt="" /> :
            key === 'walker' ? <svg viewBox="0 0 64 64" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="5">
              <path d="M20 6 24 29 15 52 5 55 M40 6 37 30 49 53 59 55" />
            </svg> : <span className={s.fabric} aria-hidden="true" />}
          <span><strong>{title}</strong><span>{description}</span><small data-requirement="" /></span>
          <span className={s.state}>
            <svg width="20" height="20" viewBox="0 0 24 24" stroke="currentColor" fill="none" strokeWidth="2" aria-hidden="true">
              <g className={s.lock}><rect x="4" y="10" width="16" height="12" rx="3"/><path d="M7 10V7a5 5 0 0 1 10 0v3"/></g>
              <path className={s.check} d="m3 12 6 6L21 5" />
            </svg>
            <small data-status="" />
          </span>
        </button>
      )}
    </section>
    <p role="status" />
  </dialog>;
}
