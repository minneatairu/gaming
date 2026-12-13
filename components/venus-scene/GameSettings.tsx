const tabs = ['Audio', 'Controls', 'Graphics', 'Accessibility'];
const controls = [
  ['Movement', 'WASD / Arrow keys'],
  ['Jump', 'Space (Venus)'],
  ['Double jump', 'Unavailable'],
  ['Sprint', 'Unavailable'],
  ['Camera rotation', 'Left drag'],
  ['Object interaction', 'Click character'],
  ['Pause', 'Pause button'],
];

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

export default function GameSettings() {
  return <dialog id="scene-settings" aria-labelledby="settings-title">
    <h2 id="settings-title">Paused</h2>
    <div id="pause-actions">
      <button type="button" id="resume-game">Resume</button>
      <button type="button" id="open-settings">Settings</button>
    </div>
    <div id="settings-options" hidden>
      <div role="tablist" aria-label="Settings">
        {tabs.map((tab, i) => <button key={tab} type="button" role="tab" id={'tab-' + tab}
          aria-selected={i === 0} tabIndex={i ? -1 : 0} aria-controls={'panel-' + tab}>{tab}</button>)}
      </div>
      <section role="tabpanel" id="panel-Audio" aria-labelledby="tab-Audio">
        {slider('master', 'Master volume')}
        {slider('auctioneer', 'Auctioneer volume')}
        {slider('music', 'Background music volume')}
        {slider('effects', 'Sound effects volume')}
      </section>
      <section role="tabpanel" id="panel-Controls" aria-labelledby="tab-Controls" hidden>
        <dl>{controls.map(([action, key]) => <div className="setting-row" key={action}>
          <dt>{action}</dt><dd>{key}</dd>
        </div>)}</dl>
        {slider('sensitivity', 'Camera sensitivity', 10, 200)}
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
        {toggle('captions', 'Auctioneer captions')}
        {toggle('hints', 'Contextual hints')}
        {toggle('reduced', 'Reduced motion')}
        {toggle('minimap', 'Show minimap')}
      </section>
      <footer>
        <button type="button" id="settings-back">Back</button>
        <button type="button" id="settings-reset">Restore Defaults</button>
      </footer>
    </div>
  </dialog>;
}
