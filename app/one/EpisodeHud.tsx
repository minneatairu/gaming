import GuardRoster from '@/components/venus-scene/GuardRoster';
import SceneControls from '@/components/venus-scene/SceneControls';
import { sceneContent } from '@/components/venus-scene/sceneContent';
import SceneLoading from '@/components/venus-scene/SceneLoading';
import { PlayerProfileUsernameRow } from './PlayerUsername';

export default function EpisodeHud() {
  return (
    <>
      <div id="vignette" aria-hidden="true" />

      <SceneLoading />

      <div id="cupid-id-overlay" role="dialog" aria-modal="true" aria-labelledby="cupid-id-name" aria-hidden="true" tabIndex={-1}>
        <div id="cupid-id-portrait" aria-hidden="true" />
        <section
          id="cupid-id-card"
          data-panel-surface="glass"
          tabIndex={-1}
        >
          <header className="cupid-id-header">
            <div className="cupid-id-identity">
              <h2 id="cupid-id-name">CUPID</h2>
              <span id="idia-id-type">Q:Quadruped</span>
            </div>
            <img
              id="cupid-id-headshot"
              src="https://pub-36e8ee32ae6c4abcbbbdc04c56be492c.r2.dev/cupid-ii.png"
              alt="CUPID-II headshot"
            />
          </header>

          <div id="cupid-profile">
            <dl className="cupid-id-stats">
              <div><dt>Type</dt><dd>NPC</dd></div>
              <div><dt>Allegiance</dt><dd>Venus</dd></div>
              <div><dt>Behavior</dt><dd id="cupid-behavior" /></div>
              <div><dt>Ability</dt><dd id="cupid-ability" /></div>
              <div><dt id="cupid-trait" /><dd id="cupid-trait-value" /></div>
            </dl>
          </div>
          <div id="idia-id-stats" hidden>
            <dl className="cupid-id-stats">
              <PlayerProfileUsernameRow />
              <div><dt>Role</dt><dd>Leader of SB² (Playable)</dd></div>
              <div><dt>Mission</dt><dd>Fund SB²’s BBLs</dd></div>
              <div><dt>Obstruction</dt><dd>CUPIDs</dd></div>
              <div><dt id="venus-fund-name">BBL Fund</dt><dd id="venus-fund-percent">0%</dd></div>
            </dl>
          </div>
        </section>
      </div>

      <SceneControls />
      <GuardRoster guards={sceneContent.guards} />
    </>
  );
}
