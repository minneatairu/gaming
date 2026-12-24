import { options } from '../../public/episode-one/style-options';
import s from './VenusMenu.module.css';

function Medallion({ id, title, image, hidden }: { id: string; title: string; image: string; hidden?: boolean }) {
  const prefix = 'venus-' + id;
  return <button type="button" className={s.medal} data-player={id} hidden={hidden}
    aria-label={'Select ' + title}>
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
            {side === 'top' ? 'Venus' : title}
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

export default function VenusMenu() {
  return <dialog id="players-dialog" className={s.menu} aria-labelledby="players-dialog-title">
    <header>
      <h2 id="players-dialog-title" className={s.title} data-frame-title="">Venus</h2>
      <form method="dialog"><button type="submit" data-frame-title="" aria-label="Close VENUS">X</button></form>
    </header>
    <section id="venus-character" className={s.character}>
      <div className={s.pair}>
        <Medallion id="B" title="Bipedal" image="/idiab.png" />
        <Medallion id="Q" title="Quadrupedal" image="/idia-q.png" hidden />
        <div className={s.dock}>
          <svg className={s.link} viewBox="0 0 2 60" preserveAspectRatio="none" aria-hidden="true">
            <path d="M1 0 V60" fill="none" vectorEffect="non-scaling-stroke" />
          </svg>
          <section id="venus-style" aria-label="Player Customizer" className={s.styling}>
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
            </div>
          </section>
        </div>
      </div>
    </section>
    <p role="status" />
  </dialog>;
}
