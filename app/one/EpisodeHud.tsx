import GuardRoster from '@/components/venus-scene/GuardRoster';
import SceneControls from '@/components/venus-scene/SceneControls';
import SceneInfoModal from '@/components/venus-scene/SceneInfoModal';
import { sceneContent } from '@/components/venus-scene/sceneContent';
import SceneLoading from '@/components/venus-scene/SceneLoading';
import CartKaching from '@/components/venus-scene/CartKaching';

export default function EpisodeHud() {
  return (
    <>
      <div id="vignette" aria-hidden="true" />
      <div id="idia-paparazzi-flash" aria-hidden="true" />

      <SceneLoading />

      <div id="comic-text" aria-live="polite">
        Grrrrrrrrr!
      </div>

      <CartKaching />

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
              <span id="cupid-id-star-ratings" aria-label="No Venus rating yet">☆☆☆☆☆</span>
            </div>
            <img
              id="cupid-id-headshot"
              src="https://www.dropbox.com/scl/fi/llba69dpgzvqzgrmta1gz/muva.png?rlkey=5otdn4baje9yfvrjvdru255h7&amp;st=pz6j3uq2&amp;raw=1"
              alt="CUPID-I mother headshot"
            />
          </header>

          <dl className="cupid-id-stats">
            <div>
              <dt>Goal</dt>
              <dd id="cupid-id-goal">—</dd>
            </div>

            <div className="cupid-id-gallery-row">
              <dt>Identified today</dt>
              <dd id="cupid-id-gallery-count">—</dd>
            </div>

            <div>
              <dt>Lifetime Searches</dt>
              <dd id="cupid-id-recommendations">—</dd>
            </div>

            <div>
              <dt>Step count</dt>
              <dd id="cupid-id-steps">0</dd>
            </div>

          </dl>
          <p className="cupid-id-ratings-note">
            Ratings are based on Venus&apos; daily approvals of Wishlist items submitted by each CUPID
          </p>
          <dl id="idia-id-stats" className="cupid-id-stats" hidden>
            <div><dt>Location</dt><dd>The British Museum</dd></div>
            <div><dt>Focus</dt><dd>Iyoba Idia</dd></div>
            <div><dt>Total Identified</dt><dd id="idia-id-find-count">—</dd></div>
          </dl>
        </section>
        <div className="cupid-id-photos" hidden>
          <div className="cupid-id-photos-heading">
            <h2 className="cupid-id-photos-title" id="cupid-id-photos-title">Yet to identify Benin Bronzes during your session</h2>
            <button id="cupid-gallery-info" type="button" aria-label="View CUPID stats" hidden>
              <span aria-hidden="true">i</span>
            </button>
          </div>
          <p id="cupid-id-gallery-status" role="status">Loading finds…</p>
          <ul id="cupid-id-gallery" aria-labelledby="cupid-id-photos-title" />
        </div>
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
