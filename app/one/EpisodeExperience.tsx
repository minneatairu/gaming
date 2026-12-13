import Script from 'next/script';
import Starfield from '@/components/Starfield';
import SceneCrescentMoon from '@/components/venus-scene/SceneCrescentMoon';
import SceneCanvas from "@/components/venus-scene/SceneCanvas";
import EpisodeHud from "./EpisodeHud";
import VenusFund from "./VenusFund";
import AuctionItem from "./AuctionItem";

export default function EpisodeExperience() {
  return (
    <main className="episode-one venus-scene">
      <Starfield />
      <SceneCrescentMoon />
      <SceneCanvas />
      <EpisodeHud />
      <div id="idia-directions" aria-label="Move Venus" role="group" hidden>
        {['Up', 'Left', 'Down', 'Right'].map((direction, i) => (
          <button type="button" key={direction} data-move={`Arrow${direction}`} aria-label={direction}>{'↑←↓→'[i]}</button>
        ))}
      </div>
      <div id="venus-goals" hidden>
        <p>Listen to the auctioneer.</p>
        <p>Add identified lots to your cart.</p>
        <p>Grow her BBL Fund.</p>
      </div>
      <div id="idia-map-tips" aria-hidden="true" hidden>
        <p>The CUPIDs are your inner voices. Some will get in your way.</p>
        <p>Dodge them. Outrun them. Whatever you do, don&apos;t let them come between you and your BBL.</p>
      </div>
      <p id="idia-player-status" role="status" />
      <p id="cupid-performance-notice" role="status" hidden />
      <div id="idia-player-entrance-name" className="cupid-name-tag">Venus<sup className="idia-suffix">(B)</sup></div>
      <div id="episode-hud">
        <aside id="episode-stats" aria-label="Episode stats" hidden>
          <dl className="episode-stat-rows">
            <dt>Runtime</dt>
            <dd id="episode-timecode">00:00:00</dd>
          </dl>
          <div role="group" id="episode-scene-map" aria-label="Episode map">
            <span className="episode-map-direction north" aria-hidden="true">N</span>
            <span className="episode-map-direction south" aria-hidden="true">S</span>
            <span className="episode-map-direction east" aria-hidden="true">E</span>
            <span className="episode-map-direction west" aria-hidden="true">W</span>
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
          </div>
        </aside>
        <div id="game-population" role="group" aria-label="Population">
          <span>ONLINE <b data-online="">—</b></span>
          <span>NPCs <b data-npcs="">—</b></span>
        </div>
        <VenusFund />
        <small className="game-disclaimer">BBL is a commentary on anti-repatriation discourse.</small>
        <AuctionItem />
      </div>
   
      <Script src="/episode-one.js?v=venus-portraits" type="module" strategy="afterInteractive" />
    </main>
  );
}
