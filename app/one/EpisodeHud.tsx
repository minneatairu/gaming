import GameButton from '@/components/GameButton';
import GuardRoster from '@/components/venus-scene/GuardRoster';
import SceneControls from '@/components/venus-scene/SceneControls';
import FundingNotes from './FundingNotes';
import SceneInfoModal from '@/components/venus-scene/SceneInfoModal';
import { sceneContent } from '@/components/venus-scene/sceneContent';
import SceneLoading from '@/components/venus-scene/SceneLoading';

export default function EpisodeHud() {
  return (
    <>
      <div id="vignette" aria-hidden="true" />

      <SceneLoading />

      <div id="cupid-id-overlay" role="dialog" aria-modal="true" aria-labelledby="cupid-id-name" aria-hidden="true" tabIndex={-1}>
        <div id="cupid-id-portrait" aria-hidden="true" />
        <section
          id="cupid-id-card"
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
              <div><dt>Role</dt><dd>Playable character</dd></div>
              <div><dt>Desire</dt><dd>A Brazilian butt lift</dd></div>
              <div><dt>Obstruction</dt><dd>CUPIDs</dd></div>
              <div><dt id="venus-fund-name">BBL Fund</dt><dd id="venus-fund-percent">0%</dd></div>
            </dl>
          </div>
        </section>
      </div>

      <SceneInfoModal>
        <p><strong>BBL: Igún Street</strong> is a browser-based game that takes up a recurring argument against the repatriation of looted West African art: that its rightful owners might resell it.</p>
        <p>Set in a fictional post-repatriation world, the game follows Venus, who intends to finance her Brazilian butt lift (BBL) by selling Benin Bronzes. Guided by an AI-voiced auctioneer, players navigate a 3D environment, identify announced lots, and accumulate funds toward Venus’s surgery and recovery. The lots are priced using documented historical transactions involving Benin objects, spanning early colonial sales to contemporary auctions.</p>
        <p>Obstructing Venus are her CUPIDs, manifestations of her inner voices. Players must dodge, outrun, and outmaneuver them without destroying them.</p>
        <p>Through satire and gameplay, BBL interrogates the politics of ownership and self-determination following repatriation, asking whether the return of looted cultural property also entails the return of the right to decide its fate.</p>
        <GameButton type="button" id="replay-intro">Replay Intro</GameButton>
        <FundingNotes />
      </SceneInfoModal>

      <SceneControls />
      <GuardRoster guards={sceneContent.guards} />
    </>
  );
}
