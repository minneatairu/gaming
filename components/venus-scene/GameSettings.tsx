import GameButton from '@/components/GameButton';
import MissionBriefing from '@/app/one/MissionBriefing';

const tabs = ['Audio', 'Controls', 'Graphics', 'Accessibility'];
const controls = [
  ['Movement', 'WASD', '↑ ↓ ← →'],
  ['Run', 'Hold Shift'],
  ['Jump or board a bus', 'Space'],
  ['Switch camera', 'V'],
  ['Recenter camera', 'R'],
  ['Orbit or steer', 'Drag', 'Q / E'],
  ['Zoom', 'Scroll'],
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
  return <>
  <dialog id="scene-settings" aria-labelledby="settings-title">
    <h2 id="settings-title">Paused</h2>
    <div id="pause-actions">
      <GameButton type="button" id="resume-game">Resume</GameButton>
      <GameButton type="button" id="open-briefing" aria-haspopup="dialog">Mission briefing</GameButton>
    </div>
    <div id="settings-options" hidden>
      <GameButton size="small" type="button" id="settings-back">Back</GameButton>
      <div role="tablist" aria-label="Settings">
        {tabs.map((tab, i) => <GameButton size="small" key={tab} type="button" role="tab" id={'tab-' + tab}
          aria-selected={i === 0} tabIndex={i ? -1 : 0} aria-controls={'panel-' + tab}>{tab}</GameButton>)}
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
      <section role="tabpanel" id="panel-Controls" aria-labelledby="tab-Controls" hidden>
        <dl>{controls.map(([action, ...keys]) => <div className="setting-row" key={action}>
          <dt>{action}</dt><dd>{keys.map(key => key === 'Unavailable'
            ? <span key={key}>{key}</span>
            : <kbd key={key}>{key}</kbd>)}</dd>
        </div>)}</dl>
        <div className="street-controls">
          <p>In third person, move relative to the camera. Over the shoulder, steer with A/D and walk forward or back with W/S.</p>
          <div>
            <GameButton type="button" data-player-action="view" aria-pressed="false">Over the shoulder</GameButton>
            <GameButton type="button" data-player-action="center">Recenter</GameButton>
          </div>
          <p>Jump toward an empty bus roof to ride it. Walk off or jump away to dismount.</p>
          <p>Move your character when you resume</p>
          <div>
            <GameButton type="button" data-player-action="entrance" aria-pressed="false">Outside arch</GameButton>
            <GameButton type="button" data-player-action="stall" aria-pressed="false">Beside stall</GameButton>
          </div>
        </div>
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
        <GameButton fullWidth type="button" id="settings-reset">Restore defaults</GameButton>
      </footer>
    </div>
  </dialog>
  <dialog id="pause-briefing" aria-label="Mission briefing">
    <MissionBriefing replay />
  </dialog>
  </>;
}
