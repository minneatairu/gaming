import GuardRoster from '@/components/venus-scene/GuardRoster';
import SceneControls from '@/components/venus-scene/SceneControls';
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

          <dl className="cupid-id-stats">
            <div>
              <dt>Step count</dt>
              <dd id="cupid-id-steps">0</dd>
            </div>

          </dl>
          <dl id="idia-id-stats" className="cupid-id-stats" hidden>
            <div><dt>Location</dt><dd>The HQ</dd></div>
            <div><dt>Focus</dt><dd>Iyoba Idia</dd></div>
          </dl>
        </section>
      </div>

      <SceneInfoModal>
        <p><em>BBL: Benin Bronze Lift</em> embodies an anxiety that surfaces in debates surrounding the repatriation of looted cultural heritage: that African recipients might commercially dispose of returned objects.</p>
        <p>Through Venus, a fictional character who seeks to finance her bodily transformation through the exchange of Benin Bronzes, I explore the relationship between ownership, dispossession and self-determination.</p>
        <p>At the heart of the work is a question: Why should the dispossessed have to justify what they intend to do with their inheritance to those responsible for its dispossession?</p>
        <p>Venus’s actions are not necessarily an endorsement of the sale of cultural heritage. Rather, they challenge the notion that the right to restitution should be conditional upon the anticipated behaviour of its recipients.</p>
      </SceneInfoModal>

      <SceneControls />
      <GuardRoster guards={sceneContent.guards} />
    </>
  );
}
