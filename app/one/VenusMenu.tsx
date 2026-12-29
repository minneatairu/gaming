import { options } from '../../public/episode-one/style-options';
import s from './VenusMenu.module.css';

function Medallion({ id, title, image, hidden }: { id: string; title: string; image: string; hidden?: boolean }) {
  return <button type="button" className={s.medal} data-player={id} hidden={hidden}
    aria-label={'Select ' + title}>
    <span className={s.opening} data-portrait={id}>
      <img src={image} alt="" draggable={false} />
    </span>
    <span className={s.previewName}>Venus · {title}</span>
  </button>;
}

export default function VenusMenu() {
  return <div id="players-dialog" className={s.menu} aria-label="Venus Customizer">
    <section id="venus-character" className={s.character}>
      <div className={s.pair}>
        <Medallion id="B" title="Bipedal" image="/idiab.png" />
        <Medallion id="Q" title="Quadrupedal" image="/idia-q.png" hidden />
        <div className={s.dock}>
          <section id="venus-style" aria-label="Player Customizer" className={s.styling}>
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
              <button type="button" className={s.reset} data-reset-style="" title="Reset appearance" aria-label="Reset appearance">
                <svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none"
                  stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" pointerEvents="none">
                  <path d="M3 4v6h6M3 10a9 9 0 1 1 2 8" />
                </svg>
              </button>
            </div>
          </section>
        </div>
      </div>
    </section>
    <p role="status" data-style-note="" aria-live="polite" />
  </div>;
}
