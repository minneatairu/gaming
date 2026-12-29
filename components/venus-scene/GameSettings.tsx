import GameButton from '@/components/GameButton';
import { GameMenuOption } from '@/components/GameMenu';

const tabs = ['Audio', 'Graphics', 'Accessibility', 'Developer'];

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
  <dialog id="scene-settings" data-panel-surface="glass" data-mode="pause" aria-labelledby="settings-title">
    <div className="pause-menu-shell">
      <h2 id="settings-title">PAUSED</h2>
      <div id="pause-actions">
        <GameMenuOption id="resume-game" className="pause-menu-option" data-custom-sound="true" selected>Resume</GameMenuOption>
        <GameMenuOption id="restart-chapter" className="pause-menu-option" data-custom-sound="true">Restart Chapter</GameMenuOption>
        <GameMenuOption id="pause-about" className="pause-menu-option" data-custom-sound="true">About</GameMenuOption>
        <GameMenuOption id="return-to-title" className="pause-menu-option" data-custom-sound="true">Return to Title</GameMenuOption>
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
        {slider('auctioneer', 'Restitution FM')}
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
        {toggle('captions', 'Restitution FM captions')}
        {toggle('hints', 'Contextual hints')}
        {toggle('reduced', 'Reduced motion')}
        {toggle('minimap', 'Show minimap')}
      </section>
      <section role="tabpanel" id="panel-Developer" aria-labelledby="tab-Developer" hidden>
        <p>Gameplay camera occlusion</p>
        <label className="setting-row">Camera mode
          <select name="occlusionMode">
            <option>Transparency</option><option>Dynamic Camera</option><option>Hybrid</option>
          </select>
        </label>
        {slider('cameraResponsiveness', 'Response speed', 10, 100)}
        {slider('cameraMinimumDistance', 'Minimum distance', 45, 95)}
        {slider('cameraSmoothing', 'Camera smoothing', 0, 90)}
        {slider('cameraObstructionTolerance', 'Obstruction tolerance', 2, 30)}
        {slider('cameraRecoverySpeed', 'Recovery speed', 10, 100)}
      </section>
      <footer>
        <GameButton fullWidth type="button" id="settings-reset">Restore Defaults</GameButton>
      </footer>
    </div>
  </dialog>
  </>;
}
