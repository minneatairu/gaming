import { finishes, options } from '../../public/episode-one/style-options';
import s from './VenusMenu.module.css';

function Medallion({ id, title, hidden }: { id: string; title: string; hidden?: boolean }) {
  return <button type="button" className={s.medal} data-player={id} hidden={hidden}
    aria-label={'Select ' + title}>
    <span className={s.opening} data-portrait={id} />
  </button>;
}

export default function VenusMenu() {
  return <div id="players-dialog" className={s.menu} aria-label="Venus Customizer">
    <section id="venus-character" className={s.character}>
      <div className={s.pair}>
        <Medallion id="B" title="Bipedal" />
        <Medallion id="Q" title="Quadrupedal" hidden />
        <div className={s.dock}>
          <section id="venus-style" aria-label="Player Customizer" className={s.styling}>
            <div className={s.controls}>
              {Object.entries(options).map(([key, choices]) => {
                const finish = key in finishes ? finishes[key as keyof typeof finishes] : null;
                return <div key={key} className={s.group} role="group" aria-labelledby={'venus-' + key}
                  data-finish={finish ? key : undefined} hidden={Boolean(finish)}>
                  <span id={'venus-' + key}>{key === 'print' ? 'Skin' : finish?.label ?? key}</span>
                  <div className={s.samples}>
                    {choices.map(choice => (
                      <button key={choice.id} type="button" data-style={key} value={choice.id}
                        aria-label={choice.label} title={choice.label} aria-pressed="false"
                        style={key === 'print' ? { backgroundImage: `url(/venus/${choice.id}.webp)` }
                          : key === 'slingbacks' ? { backgroundImage: `url(/venus/${choice.id.replace('slingbacks-', '')}.webp)` }
                          : key === 'outfit' ? { backgroundImage: `url(/venus/outfit-${choice.id}.webp?v=2)` }
                          : key === 'shoes' ? { backgroundImage: `url(/venus/shoe-${choice.id}.webp)` }
                          : 'color' in choice && !('chrome' in choice) ? { backgroundColor: choice.color } : undefined} />
                    ))}
                  </div>
                </div>;
              })}
              <button type="button" className={s.reset} data-reset-style="" title="Restore default appearance">Restore Defaults</button>
            </div>
          </section>
        </div>
      </div>
    </section>
    <p role="status" data-style-note="" aria-live="polite" />
  </div>;
}
