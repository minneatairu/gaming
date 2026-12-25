import GameButton from '@/components/GameButton';

const tabs = ['Audio', 'Graphics', 'Accessibility'];

function slider(name: string, label: string, min = 0, max = 100) {
  return <label className="setting-row" key={name}>
    <span>{label}</span>
    <input type="range" name={name} min={min} max={max} defaultValue={100} />
    <output>100%</output>
  </label>;
}

function toggle(name: string, label: string) {
  return <label className="setting-row">
    {label}<input type="checkbox" role="switch" name={name} />
  </label>;
}

function PauseChevron() {
  return (
    <span className="pause-option-chevron" aria-hidden="true">
      <svg viewBox="0 0 10 14" fill="none">
        <path d="M2.25 2.25L7.75 7L2.25 11.75" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </span>
  );
}

export default function GameSettings() {
  return <>
  <dialog id="scene-settings" data-panel-surface="glass" data-mode="pause" aria-labelledby="settings-title">
    <div className="pause-menu-shell">
      <h2 id="settings-title">PAUSED</h2>
      <div id="pause-actions">
        <button type="button" id="resume-game" className="pause-menu-option" data-custom-sound="true" data-selected="true" aria-current="true">
          <PauseChevron />
          <span className="pause-option-label">Resume</span>
        </button>
        <button type="button" id="restart-chapter" className="pause-menu-option" data-custom-sound="true">
          <PauseChevron />
          <span className="pause-option-label">Restart Chapter</span>
        </button>
        <button type="button" id="pause-about" className="pause-menu-option" data-custom-sound="true">
          <PauseChevron />
          <span className="pause-option-label">About</span>
        </button>
        <button type="button" id="return-to-title" className="pause-menu-option" data-custom-sound="true">
          <PauseChevron />
          <span className="pause-option-label">Return to Title</span>
        </button>
      </div>
    </div>
    <div id="settings-options" hidden>
      <GameButton size="icon" type="button" id="settings-back" aria-label="Close Settings">×</GameButton>
      <div role="tablist" aria-label="Settings">
        {tabs.map((tab, i) => <GameButton size="small" key={tab} type="button" role="tab" id={'tab-' + tab}
          aria-selected={i === 0} tabIndex={i ? -1 : 0} aria-controls={'panel-' + tab}>
          {tab}
        </GameButton>)}
      </div>
      <section role="tabpanel" id="panel-Audio" aria-labelledby="tab-Audio">
        {slider('master', 'Master volume')}
        {slider('auctioneer', 'Auctioneer')}
        {slider('music', 'Background music')}
        {slider('effects', 'Sound effects')}
        {toggle('streetSound', 'Street sound')}
        {slider('ambience', 'Street ambience')}
        {slider('horns', 'Vehicle horns')}
        {toggle('streetActivity', 'Window lights and workshop sounds')}
      </section>
      <section role="tabpanel" id="panel-Graphics" aria-labelledby="tab-Graphics" hidden>
        <label className="setting-row">Graphics quality
          <select name="quality">{['Low','Medium','High'].map(q => <option key={q}>{q}</option>)}</select>
        </label>
        {toggle('fullscreen', 'Full screen')}
        {toggle('shadows', 'Shadows')}
        {toggle('visuals', 'Visual effects')}
        <p role="status" />
      </section>
      <section role="tabpanel" id="panel-Accessibility" aria-labelledby="tab-Accessibility" hidden>
        {slider('sensitivity', 'Camera sensitivity', 10, 200)}
        {toggle('captions', 'Auctioneer captions')}
        {toggle('hints', 'Contextual hints')}
        {toggle('reduced', 'Reduced motion')}
        {toggle('minimap', 'Show minimap')}
      </section>
      <footer>
        <GameButton fullWidth type="button" id="settings-reset">Restore Defaults</GameButton>
      </footer>
    </div>
  </dialog>
  </>;
}
