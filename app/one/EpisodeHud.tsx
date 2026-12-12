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
        <div className="episode-info-description">
        <h2>ABOUT EPISODE ONE</h2>
        <p style={{ marginBottom: 40 }}>
          Venus has a taste for expensive things & Benin Bronzes are among the
          objects that hold her attention. In Episode 1, Venus&apos;s autonomous
          pets, CUPID (Cyber Unit for Pinpointing my Items of Desire), search
          for pre-1897 Benin Bronzes via regional eBay
          marketplace (UK, US, DE & worldwide) APIs
          in real-time.
        </p>

        <h2>WHY EBAY?</h2>
        <p style={{ marginBottom: 40 }}>
          In 2023, approximately 2,000 objects were reported missing, stolen, or damaged from the British Museum. Some of the stolen objects were reportedly listed for sale on eBay. Although the Benin Bronzes were not part of the 2023 theft, the episode amplifies the role cultural institutions (e.g., the British Museum) have historically played in the commodification of Benin Bronzes since the 1897 looting. See below a 1899 document drafted by a British Museum official. The document titled &quot;Fate of the Benin Bronze Plaques&quot; outlines plans for the sale of approximately one-third of the looted plaques to museums across Europe.
        </p>

        <img
          src="https://pub-36e8ee32ae6c4abcbbbdc04c56be492c.r2.dev/Benin%20Bronze%20Ledger%20Manuscript.png"
          alt="Benin Bronze ledger manuscript"
          loading="lazy"
          decoding="async"
          className="episode-ledger-image"
        />
        <section className="episode-bronze-objects" aria-labelledby="episode-bronze-objects-title">
          <h2 id="episode-bronze-objects-title">BENIN BRONZES IN EPISODE ONE</h2>
          <article className="episode-bronze-object">
            <figure>
            <a href={sceneContent.museumObjectImages.pendantMask.src} target="_blank" rel="noreferrer">
              <img
                {...sceneContent.museumObjectImages.pendantMask}
                loading="lazy"
                decoding="async"
                className="episode-bronze-object-image"
              />
            </a>
            <figcaption>Object I</figcaption>
            </figure>
            <div className="episode-bronze-object-details">
            <h3>16th century Pendant mask</h3>
            <p>
              Location: <a href="https://www.britishmuseum.org/collection/object/E_CRS-49" target="_blank" rel="noreferrer">British Museum</a>
              <br />
              <strong>Museum #:</strong> Af1910,0513.1
            </p>
            </div>
          </article>
          <article className="episode-bronze-object">
            <figure>
            <a href="https://www.britishmuseum.org/collection/image/884918001" target="_blank" rel="noreferrer">
              <img
                {...sceneContent.museumObjectImages.queenMotherHead}
                loading="lazy"
                decoding="async"
                className="episode-bronze-object-image"
              />
            </a>
            <figcaption>Object II</figcaption>
            </figure>
            <div className="episode-bronze-object-details">
            <h3>Head of Queen Mother</h3>
            <p>
              Location: <a href="https://www.britishmuseum.org/collection/object/E_Af1897-1011-1?selectedImageId=884918001" target="_blank" rel="noreferrer">British Museum</a>
              <br />
              <strong>Museum #:</strong> Af1897,1011.1
            </p>
            </div>
          </article>
        </section>
        </div>
        <div className="episode-info-references">
        <h2>REFERENCES</h2>
        <p style={{ marginBottom: 40 }}>
          <span>
            Hooks, B., & Hooks, B. (1995). Women artists: the creative process.
            “Art of my Mind: Visual Politics”, The New Press, New York, 125-132.
          </span>
            <br />  <br />
 <span>
Razzall, K., Kennelly, L., Graham, D., & Saunders, E. (2024, March 26). Thief sold stolen gems to at least 45 buyers on eBay, British Museum says. BBC News. https://www.bbc.com/news/entertainment-arts-68665773
    </span>

        </p>

        <h2>TECHNICAL NOTES</h2>
        <table className="episode-data-usage">
          <thead>
            <tr><th scope="col">Data source</th><th scope="col">Usage in Episode One</th></tr>
          </thead>
          <tbody>
            <tr><td>eBay API</td><td>Dialogue, Narration &amp; Wishlist</td></tr>
            <tr><td>eBay API + internal ranking</td><td>Expression (Excitement/Distraction)</td></tr>
            <tr><td>Open-Meteo API</td><td>Weather-Informed Reaction Symbols</td></tr>
            <tr><td>eBay API</td><td>Seller Stars (in Dialogue)</td></tr>
            <tr><td>Finnhub API</td><td>Dollar Clouds (Fart)</td></tr>
            <tr><td>eBay API</td><td>CUPID Skins</td></tr>
          </tbody>
        </table>
        <p className="episode-data-credit" style={{ marginBottom: 40 }}>
          <span>Video Model: Gemini Omni 1.1 Flash</span>
          <span>3D models: Rodin Diffusion + Luma Genie (Now defunct)</span>
        </p>

        <p className="episode-support">Designed by Minne Atairu</p>
        <p className="episode-support">
          Supported by Goethe-Institut South Africa
        </p>
        </div>
      </SceneInfoModal>

      <SceneControls />
      <GuardRoster guards={sceneContent.guards} />
    </>
  );
}
