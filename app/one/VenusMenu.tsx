import { options } from '../../public/episode-one/style-options';
import s from './VenusMenu.module.css';

const characters = [
  { key: 'B', title: 'Biped', image: '/idiab.png' },
  { key: 'Q', title: 'Quadruped', image: '/idia-q.png' },
];
const upgrades = [
  { key: 'walker', title: 'The Giant', image: '/idiab3.png', description: 'Step over CUPIDs.' },
  { key: 'mother', title: 'The Chameleon', image: '/mothercupid.png', description: 'Blend in with the CUPIDs.' },
  { key: 'odeshi', title: 'The Invisible', description: 'Hide in plain sight.' },
];

function Medallion({ id, title, image }: { id: string; title: string; image: string }) {
  const prefix = 'venus-' + id;
  return <button type="button" className={s.medal} data-player={id} aria-label={'Select ' + title}>
    <svg viewBox="0 0 360 440" aria-hidden="true">
      <defs>
        <clipPath id={prefix + '-outer'}><ellipse cx="180" cy="220" rx="164" ry="204" /></clipPath>
        <linearGradient id={prefix + '-shade'} x1="0" y1="0" x2="0" y2="1">
          <stop stopColor="#100a05" stopOpacity=".49" />
          <stop offset=".24" stopColor="#100a05" stopOpacity="0" />
          <stop offset=".73" stopColor="#100a05" stopOpacity="0" />
          <stop offset="1" stopColor="#100a05" stopOpacity=".78" />
        </linearGradient>
        <path id={prefix + '-top'} d="M61 113 A145 185 0 0 1 299 113" />
        <path id={prefix + '-bottom'} d="M44 285 A145 185 0 0 0 316 285" />
      </defs>
      <image href="/venus/frame.webp" x="-60" width="480" height="440" preserveAspectRatio="xMidYMid slice"
        clipPath={'url(#' + prefix + '-outer)'} />
      <ellipse cx="180" cy="220" rx="164" ry="204" fill={'url(#' + prefix + '-shade)'} />
      {['top', 'bottom'].map(side => [6, 5, 4, 3, 2, 1, 0].map(depth =>
        <text key={side + depth} className={depth ? s.depth : undefined}
          transform={`translate(${depth * .8} ${depth + (side === 'top' ? 10 : 0)})`}>
          <textPath href={'#' + prefix + '-' + side} startOffset="50%" textAnchor="middle">
            {side === 'top' ? 'VENUS' : title.toUpperCase()}
          </textPath>
        </text>
      ))}
      <ellipse className={s.ring} cx="180" cy="220" rx="164" ry="204" fill="none" vectorEffect="non-scaling-stroke" />
    </svg>
    <span className={s.opening} data-portrait={id}>
      <img src={image} alt="" draggable={false} />
    </span>
  </button>;
}

function Portrait({ id, title, image, description }: {
  id: string; title: string; image?: string; description?: string;
}) {
  return <button type="button" className={s.portrait} data-player={id} data-description={description}
    aria-controls={description ? 'upgrade-details' : undefined}>
    <span className={s.frame}>
      <span className={s.image} data-portrait={id}>
        {image ? <img src={image} alt="" draggable={false} /> : <span className={s.fabric} />}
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
  </button>;
}

export default function VenusMenu() {
  return <dialog id="players-dialog" className={s.menu} aria-label="Venus">
    <header>
      <form method="dialog"><button aria-label="Close VENUS">×</button></form>
    </header>
    <div role="tablist" aria-label="Venus customization">
      <button role="tab" id="character-tab" aria-controls="venus-character" aria-selected="true">Character</button>
      <button role="tab" id="upgrades-tab" aria-controls="venus-upgrades" aria-selected="false" tabIndex={-1}>Upgrades</button>
    </div>
    <section role="tabpanel" id="venus-character" aria-labelledby="character-tab" className={s.character}>
      <div className={s.pair}>
        {characters.map(({key, ...props}) => <Medallion key={key} id={key} {...props} />)}
        <div className={s.dock}>
          <svg className={s.link} aria-hidden="true">
            <line x1="50%" x2="50%" y1="100%" y2="0" />
          </svg>
          <section id="venus-style" aria-label="Character Customizer" className={s.styling}>
            <div className={s.head}>
              <span className={s.led} aria-hidden="true" />
              <button type="button" data-reset-style="" title="Reset appearance" aria-label="Reset appearance">Reset</button>
            </div>
            <div className={s.controls}>
              {Object.entries(options).map(([key, choices]) => (
                <div key={key} className={s.group} role="group" aria-labelledby={'venus-' + key}>
                  <span id={'venus-' + key}>{key === 'print' ? 'Skin' : key}</span>
                  <div className={s.samples}>
                    {choices.map((choice, index) => (
                      <button key={choice.id} type="button" data-style={key} value={choice.id}
                        aria-label={choice.label} title={choice.label} aria-pressed="false"
                        style={key === 'print' ? { backgroundImage: `url(/venus/${choice.id}.webp)` } : undefined}>
                        {key === 'shoes' ? index + 1 : null}
                      </button>
                    ))}
                  </div>
                </div>
              ))}
              <p data-style-note="" aria-live="polite" />
            </div>
          </section>
        </div>
      </div>
    </section>
    <section role="tabpanel" id="venus-upgrades" aria-labelledby="upgrades-tab" className={s.upgrades} hidden>
      <p className={s.count}><span data-unlocks="" /> unlocked</p>
      <div className={s.row}>
        {upgrades.map(({key, ...props}) => <Portrait key={key} id={key} {...props} />)}
      </div>
      <div id="upgrade-details" className={s.details} aria-live="polite" aria-atomic="true">
        <p data-description-text="" />
      </div>
    </section>
    <p role="status" />
  </dialog>;
}
