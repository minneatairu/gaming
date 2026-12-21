import { jewelryOptions, options } from '../../public/episode-one/style-options';
import s from './VenusMenu.module.css';

const characters = [
  { key: 'B', title: 'Bipedal', image: '/idiab.png' },
  { key: 'Q', title: 'Quadrupedal', image: '/idia-q.png' },
];
const upgrades = [
  { key: 'walker', title: 'The Giant', image: '/idiab3.png', description: 'Skip over CUPIDs.' },
  { key: 'mother', title: 'The Chameleon', image: '/mothercupid.png', description: 'Blend in with CUPIDs.' },
  { key: 'odeshi', title: 'The Invisible', description: 'Hide in plain sight.' },
];

function Medallion({ id, title, image, description }: { id: string; title: string; image?: string; description?: string }) {
  const prefix = 'venus-' + id;
  return <button type="button" className={s.medal} data-player={id} data-description={description}
    aria-label={(description ? 'View ' : 'Select ') + title}
    aria-describedby={description ? prefix + '-status ' + prefix + '-caption' : undefined}>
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
      {['top', 'bottom'].map(side => (
        <text key={side} data-frame-title="" transform={side === 'top' ? 'translate(0 10)' : undefined}>
          <textPath href={'#' + prefix + '-' + side} startOffset="50%" textAnchor="middle">
            {side === 'top' ? (description ? 'The' : 'Venus') : title.replace(/^The /, '')}
          </textPath>
        </text>
      ))}
      <ellipse className={s.ring} cx="180" cy="220" rx="164" ry="204" fill="none" vectorEffect="non-scaling-stroke" />
    </svg>
    <span className={s.opening} data-portrait={id}>
      {image ? <img src={image} alt="" draggable={false} /> : <span className={s.fabric} />}
    </span>
  </button>;
}

export default function VenusMenu() {
  return <dialog id="players-dialog" className={s.menu} aria-label="Venus">
    <header>
      <div role="tablist" aria-label="Venus customization">
        <button type="button" data-frame-title="" role="tab" id="character-tab" aria-controls="venus-character" aria-selected="true">Character</button>
        <button type="button" data-frame-title="" role="tab" id="upgrades-tab" aria-controls="venus-upgrades" aria-selected="false" tabIndex={-1}>Upgrades</button>
      </div>
      <form method="dialog"><button type="submit" data-frame-title="" aria-label="Close VENUS">X</button></form>
    </header>
    <section role="tabpanel" id="venus-character" aria-labelledby="character-tab" className={s.character}>
      <div className={s.pair}>
        {characters.map(({key, ...props}) => <Medallion key={key} id={key} {...props} />)}
        <div className={s.dock}>
          <svg className={s.link} viewBox="0 0 200 60" preserveAspectRatio="none" aria-hidden="true">
            <path d="M200 60 V36 Q200 30 194 30 H6 Q0 30 0 24 V0" fill="none" vectorEffect="non-scaling-stroke" />
          </svg>
          <section id="venus-style" aria-label="Character Customizer" className={s.styling}>
            <div className={s.head}>
              <span className={s.led} aria-hidden="true" />
              <p data-style-note="" aria-live="polite" />
              <button type="button" data-reset-style="" title="Reset appearance" aria-label="Reset appearance">
                <svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none"
                  stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" pointerEvents="none">
                  <path d="M3 4v6h6M3 10a9 9 0 1 1 2 8" />
                </svg>
              </button>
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
              <div className={`${s.group} ${s.jewelry}`} role="group" aria-labelledby="venus-jewelry">
                <span id="venus-jewelry">Jewelry</span>
                <div className={s.jewelryToggles}>
                  {jewelryOptions.map(({ id, label }) => (
                    <button key={id} type="button" data-jewelry="" value={id}
                      aria-label={label} title={label} aria-pressed="false">
                      {label}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </section>
        </div>
      </div>
    </section>
    <section role="tabpanel" id="venus-upgrades" aria-labelledby="upgrades-tab" className={s.upgrades} hidden>
      <p className={s.sr}><span data-unlocks="" /> unlocked</p>
      <div className={s.row}>
        {upgrades.map(({key, ...props}) => (
          <div key={key} className={s.upgrade}>
            <Medallion id={key} {...props} />
            <button type="button" className={s.details}
              aria-label={props.description} data-equip={key} disabled>
              <svg viewBox="0 0 360 100" aria-hidden="true">
                <defs>
                  <path id={'venus-' + key + '-caption-arc'} d="M10 30 Q180 154 350 30" />
                </defs>
                <text data-frame-title="">
                  <textPath href={'#venus-' + key + '-caption-arc'} startOffset="50%" textAnchor="middle">
                    {props.description}
                  </textPath>
                </text>
              </svg>
            </button>
            <span className={s.sr} id={'venus-' + key + '-caption'}>{props.description}</span>
            <span className={s.sr} id={'venus-' + key + '-status'} data-status="" />
          </div>
        ))}
      </div>
    </section>
    <p role="status" />
  </dialog>;
}
