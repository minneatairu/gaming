import s from './VenusMenu.module.css';

const upgrades = [
  { key: 'walker', title: 'Oversized Legs', description: 'Walk as the long-legged Walker.' },
  { key: 'mother', title: 'Mother Cupid / Chameleon', description: 'Take the form of Mother Cupid.' },
  { key: 'odeshi', title: 'Odeshi / Red Fabric', description: 'Red fabric preview. Not yet available.' },
];

type Progress = { balance: string; percent: number; completed: number; tier: string };

export default function VenusMenu({ balance, percent, completed, tier }: Progress) {
  return <dialog id="players-dialog" className={s.menu} aria-labelledby="players-heading">
    <header>
      <h2 id="players-heading">VENUS</h2>
      <form method="dialog"><button aria-label="Close VENUS">×</button></form>
    </header>
    <div className={s.layout}>
      <section className={s.overview} aria-label="Character overview">
        <canvas id="venus-render" width="420" height="420" aria-label="Current Venus render" role="img" />
        <h3 id="venus-equipped" />
        <div className={s.tier}>{tier}</div>
        <div className={s.balance}><span>BBL Fund</span><strong>{balance}</strong><span>{percent}%</span></div>
        <progress value={percent} max={100} aria-label="Overall funding progress" />
      </section>
      <div>
        <h3>Embodiment</h3>
        <div className="idia-choices">
          {(['B', 'Q'] as const).map(id =>
            <button key={id} type="button" data-player={id}>
              <span className="episode-entry-portrait">
                <img src={id === 'B' ? '/idiab.png' : '/idia-q.png'} alt="" />
              </span>
              <span>{id === 'B' ? 'Biped' : 'Quad'}<small /></span>
            </button>
          )}
        </div>
        <p role="status" />
        <h3>Upgrades <span data-unlocks="" /></h3>
        {upgrades.map(({ key, title, description }) =>
          <button type="button" className={s.upgrade} data-player={key} key={key} disabled data-locked="">
            {key === 'mother' ? <img src="/mothercupid.png" alt="" /> :
              key === 'walker' ? <svg viewBox="0 0 64 64" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="5">
                <path d="M20 6 24 29 15 52 5 55 M40 6 37 30 49 53 59 55" />
              </svg> : <span className={s.fabric} aria-hidden="true" />}
            <span><strong>{title}</strong><span>{description}</span><small data-requirement="" /></span>
            <span>
              <svg className={s.lock} width="16" height="16" viewBox="0 0 24 24" stroke="currentColor" fill="none" strokeWidth="2" aria-hidden="true">
                <rect x="4" y="10" width="16" height="12" rx="3"/><path d="M7 10V7a5 5 0 0 1 10 0v3"/>
              </svg>
              <small data-status="" />
            </span>
          </button>
        )}
      </div>
    </div>
    <section className={s.stats}>
      <h3>Gameplay statistics</h3>
      <dl>
        <div><dt>Lots successfully identified</dt><dd>{completed}</dd></div>
        <div><dt>Total funds accumulated</dt><dd>{balance}</dd></div>
        <div><dt>Funding tiers completed</dt><dd>{completed} / 5</dd></div>
        <div><dt>Upgrades unlocked</dt><dd data-unlocks="" /></div>
      </dl>
    </section>
  </dialog>;
}
