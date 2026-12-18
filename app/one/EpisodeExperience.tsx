import GameButton from '@/components/GameButton';
import { hints } from './missionHints';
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
          <GameButton size="icon" type="button" key={direction} data-move={`Arrow${direction}`} aria-label={direction}>{'↑←↓→'[i]}</GameButton>
        ))}
        <GameButton size="icon" type="button" data-move="ShiftLeft">Run</GameButton>
        <GameButton size="icon" type="button" data-player-action="jump">Jump</GameButton>
        <GameButton size="icon" type="button" data-player-action="view" aria-label="Over the shoulder" aria-pressed="false">View</GameButton>
        <GameButton size="icon" type="button" data-player-action="center" aria-label="Recenter camera">Center</GameButton>
      </div>
      <div id="venus-goals" hidden aria-live="polite">
        <p data-listen={hints.listen} data-identify={hints.identify} />
      </div>
      <div id="idia-map-tips" aria-live="polite" hidden>
        <p>{hints.evade}</p>
      </div>
      <p id="idia-player-status" role="status" />
      <p id="cupid-performance-notice" role="status" hidden />
      <div id="idia-player-entrance-name" className="cupid-name-tag venus-label">Venus<sup className="idia-suffix">(B)</sup></div>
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
            <div id="map-vehicle-tracker" className="episode-map-tracker episode-map-tracker--vehicles" aria-hidden="true" />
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
          <span>CUPIDs <b data-npcs="">—</b></span>
        </div>
        <section id="game-traffic" aria-label="Vehicle traffic">
          <dl>
            <div><dt>Main street</dt><dd data-traffic="main">—</dd></div>
            <div><dt>Side roads</dt><dd data-traffic="side">—</dd></div>
            <div><dt>Parked</dt><dd data-traffic="parked">—</dd></div>
          </dl>
          <dl>
            <div><dt>Turns</dt><dd data-traffic="turns">—</dd></div>
            <div><dt>Horns</dt><dd data-traffic="horns">—</dd></div>
            <div><dt>Yielding</dt><dd data-traffic="yielding">—</dd></div>
            <div><dt>Pedestrian detours</dt><dd data-traffic="detours">—</dd></div>
          </dl>
          <strong id="traffic-riding" hidden>Riding bus roof</strong>
        </section>
        <VenusFund />
        <small className="game-disclaimer">BBL is a commentary on anti-repatriation discourse.</small>
        <AuctionItem />
      </div>
    </main>
  );
}
