import Script from 'next/script';
import Starfield from '@/components/Starfield';
import SceneCrescentMoon from '@/components/venus-scene/SceneCrescentMoon';
import { sceneContent } from '@/components/venus-scene/sceneContent';
import SceneCanvas from '@/components/venus-scene/SceneCanvas';
import EpisodeHud from './EpisodeHud';
import SceneMarketQuoteFeed from '@/components/venus-scene/SceneMarketQuoteFeed';
import MuseumGrwmOverlay from '@/components/venus-scene/MuseumGrwmOverlay';
// import EpisodeTicker from './EpisodeTicker';

export default function EpisodeExperience() {
  const runtimeConfig = {
    grwmVideos: sceneContent.grwmVideos,
    grwmIntroVideos: sceneContent.grwmIntroVideos,
    grwmCaptions: sceneContent.grwmCaptions,
    marketStocks: sceneContent.marketStocks,
    sources: sceneContent.sources.map(({ code, originalName, symbol, isMother, category, goal }) => ({
      code, originalName, symbol, isMother, category, goal,
    })),
  };

  return (
    <main className="episode-one venus-scene">
      <script
        id="episode-config"
        type="application/json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(runtimeConfig).replace(/</g, '\\u003c'),
        }}
      />
      <SceneMarketQuoteFeed />
      <Starfield />
      <div id="walker-exit-background" aria-hidden="true" />
      <div id="post-museum-day-sky" aria-hidden="true" />
      <MuseumGrwmOverlay />
      <SceneCrescentMoon />
      <SceneCanvas />
      {/* <EpisodeTicker /> */}
      <EpisodeHud />
      <div id="idia-crossing-fade" aria-hidden="true" />
      <div id="idia-instruction-slides" aria-hidden="true" hidden>
        <p>Walk with the arrow keys.</p>
        <p>Spacebar to move between the Museum &amp; HQ.</p>
        <p>Esc to stop.</p>
      </div>
      <div id="idia-map-tips" aria-hidden="true" hidden>
        <p>You are the green arrow on the map</p>
        <p>Use it to find your way around</p>
      </div>
      <p id="idia-player-status" role="status" />
      <p id="cupid-performance-notice" role="status" hidden />
      <p id="museum-opening-notice" role="status" hidden>Please Wait. The Museum is about to Open</p>
      <div id="idia-dna-overlay" aria-hidden="true">
        <section id="idia-dna-panel" aria-labelledby="idia-dna-title">
          <div className="idia-dna-captions">
            <h2 id="idia-dna-title">Idia<sup>(B)</sup><span className="idia-dna-possessive">&apos;s</span> DNA</h2>
            <p id="idia-dna-alternate-caption" />
          </div>
          <div className="idia-dna-images">
            <img src="/leopard.png" alt="Bronze leopard sculpture" loading="lazy" decoding="async" />
            <img src="/idia.png" alt="Bronze head of Queen Mother Idia" loading="lazy" decoding="async" />
          </div>
        </section>
      </div>
      <dialog id="idia-join-comic" aria-labelledby="idia-join-title">
        <h2 id="idia-join-title">Would you like to explore as Idia<sup className="idia-suffix">(B)</sup><span className="idia-join-question-mark">?</span></h2>
        <form method="dialog">
          <button type="submit" value="yes">Yes</button>
          <button type="submit" value="no">No</button>
        </form>
      </dialog>
      <div id="idia-player-listing" className="speech-bubble dialogue-line idia-player-bubble" />
      <div id="idia-attention-response" className="speech-bubble dialogue-line idia-player-bubble" />
      <div id="idia-rest-thought" className="speech-bubble dialogue-line thought-text-bubble" />
      <div id="idia-entrance-name" className="cupid-name-tag">Idia<sup className="idia-suffix">(Q)</sup></div>
      <div id="idia-player-entrance-name" className="cupid-name-tag">Idia<sup className="idia-suffix">(B)</sup></div>
      <div id="venus-walker-name" className="cupid-name-tag">Venus</div>
      <div id="episode-hud">
        <aside id="episode-stats" aria-label="Episode stats" hidden>
          <dl className="episode-stat-rows">
            <dt>eBay Feed</dt>
            <dd>
              <span id="cupid-listing-id" aria-hidden="true">000000000000</span>
              <span id="cupid-confirmed-listing-id" className="sr-only">Waiting for a listing</span>
            </dd>
            <dt>Runtime</dt>
            <dd id="episode-timecode">00:00:00</dd>
          </dl>
          <nav id="episode-scene-map" aria-label="Episode map">
            <span className="episode-map-direction north" aria-hidden="true">N</span>
            <span className="episode-map-direction south" aria-hidden="true">S</span>
            <span className="episode-map-direction east" aria-hidden="true">E</span>
            <span className="episode-map-direction west" aria-hidden="true">W</span>
            <div className="episode-map-tracker episode-map-tracker--museum" aria-hidden="true">
              <span id="map-idia-marker" className="episode-map-dot idia" hidden />
            </div>
            <div id="map-walking-tracker" className="episode-map-tracker episode-map-tracker--walking">
              <span id="map-idia-player-marker" className="episode-map-dot idia-player" aria-hidden="true" hidden>
                <span className="idia-map-heading-trail">
                  <span />
                  <span />
                  <span />
                </span>
              </span>
            </div>
            <div id="map-cupid-tracker" className="episode-map-tracker episode-map-tracker--hq" />
            <button type="button" data-episode-scene="idia" disabled>The Museum</button>
            <button type="button" data-episode-scene="wander" aria-current="location" disabled><span>The HQ</span></button>
          </nav>
          {([['second', 'Panel II'], ['third', 'Panel III']] as const).map(([position, name]) => {
            const id = `episode-${position}-view`;
            return (
              <div key={id}>
                <div className="episode-camera-view-control" id={`${id}-control`} hidden={position === 'third'}>
                  <div className="episode-camera-view-actions">
                    <button className="episode-camera-view-toggle" id={`${id}-toggle`} type="button" aria-expanded="false" aria-controls={`${id}-focus ${id}-panel`} aria-describedby={`${id}-cost`}>Add {name}</button>
                    <div className="episode-camera-view-focus" id={`${id}-focus`} role="group" aria-label={`${name} camera controls`} hidden>
                      <button type="button" aria-label="Previous CUPID" disabled />
                      <button type="button" aria-label="Next CUPID" disabled />
                      <span className="sr-only" role="status" />
                    </div>
                  </div>
                  <span className="episode-camera-view-cost" id={`${id}-cost`}>Costs extra GPU</span>
                </div>
                <div className="episode-camera-view-panel" id={`${id}-panel`} aria-hidden="true">
                  <div className="episode-camera-view-frame">
                    <canvas className="episode-camera-view-canvas" id={id} width={120} height={90} aria-label={`${name} low-resolution camera view`} />
                  </div>
                </div>
              </div>
            );
          })}
        </aside>
        <section id="idia-photos-prompt" aria-label="Paparazzi pics" hidden>
          <p id="idia-photos-count" role="status" />
          <a id="idia-photos-download" download="idia-museum-photos.zip" aria-label="Download Museum photos" hidden>Download</a>
        </section>
      </div>
   
      <Script src="/episode-one.js?v=bbl-portrait" type="module" strategy="afterInteractive" />
    </main>
  );
}
