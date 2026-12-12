import Script from 'next/script';
import Starfield from '@/components/Starfield';
import SceneCrescentMoon from '@/components/venus-scene/SceneCrescentMoon';
import { sceneContent } from '@/components/venus-scene/sceneContent';
import SceneCanvas from '@/components/venus-scene/SceneCanvas';
import EpisodeHud from './EpisodeHud';

export default function EpisodeExperience() {
  const runtimeConfig = {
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
      <Starfield />
      <SceneCrescentMoon />
      <SceneCanvas />
      <EpisodeHud />
      <div id="idia-directions" aria-label="Move Idia" role="group" hidden>
        {['Up', 'Left', 'Down', 'Right'].map((direction, i) => (
          <button type="button" key={direction} data-move={`Arrow${direction}`} aria-label={direction}>{'↑←↓→'[i]}</button>
        ))}
      </div>
      <div id="idia-instruction-slides" aria-hidden="true" hidden>
        <p>Walk with the arrows.</p>
        <p>Esc to stop.</p>
      </div>
      <div id="idia-map-tips" aria-hidden="true" hidden>
        <p>You are the green arrow on the map</p>
        <p>Use it to find your way around</p>
      </div>
      <p id="idia-player-status" role="status" />
      <p id="cupid-performance-notice" role="status" hidden />
      <div id="idia-player-listing" className="speech-bubble dialogue-line idia-player-bubble" />
      <div id="idia-attention-response" className="speech-bubble dialogue-line idia-player-bubble" />
      <div id="idia-player-entrance-name" className="cupid-name-tag">Idia<sup className="idia-suffix">(B)</sup></div>
      <div id="venus-walker-name" className="cupid-name-tag">Venus</div>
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
      </div>
   
      <Script src="/episode-one.js?v=bbl-portraits" type="module" strategy="afterInteractive" />
    </main>
  );
}
