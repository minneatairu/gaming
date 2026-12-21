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
      <GameButton id="street-read-prompt" type="button" size="small" aria-keyshortcuts="R" hidden>Read</GameButton>
      <dialog id="street-reading" aria-label="Street sign" aria-keyshortcuts="R Escape">
        {/* The game displays the original poster texture for the selected sign. */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img alt="" hidden />
        <p id="street-reading-transcript" />
      </dialog>
      <dialog id="scene-inspection" aria-label="Scene close-up" aria-keyshortcuts="Escape" />
      <div id="venus-goals" hidden aria-live="polite">
        <p data-listen={hints.listen} data-identify={hints.identify} />
      </div>
      <p id="idia-player-status" role="status" />
      <p id="bronze-pickup-amount" role="status" aria-atomic="true" />
      <p id="cupid-performance-notice" role="status" hidden />
      <div id="idia-player-entrance-name" className="cupid-name-tag venus-label">Venus<sup className="idia-suffix">(B)</sup></div>
      <div id="episode-hud">
        <aside id="episode-stats" aria-label="Episode stats" hidden>
          <dl id="game-population" className="episode-stat-rows">
            <dt>Runtime</dt>
            <dd id="episode-timecode">00:00:00</dd>
            <dt>Players</dt><dd data-online="">—</dd>
            <dt>CUPIDs</dt><dd data-npcs="">—</dd>
            <dt>Vehicles</dt><dd id="traffic-count">—</dd>
          </dl>
          <div role="group" id="episode-scene-map" aria-label="Episode map with Igùn Street and the gate marked in green">
            <span className="episode-map-main-street" aria-hidden="true">
              <span className="episode-map-street-label">Igùn Street</span>
            </span>
            <span className="episode-map-entrance" aria-hidden="true">
              <svg className="episode-map-entrance-arch" viewBox="0 0 48 16" preserveAspectRatio="none">
                <path d="M 1 15 C 1 -3 47 -3 47 15" vectorEffect="non-scaling-stroke" />
              </svg>
              <span className="episode-map-entrance-label">Gate</span>
            </span>
            <button type="button" id="episode-map-clinic" aria-label="Go to BBL Clinic" title="Go to BBL Clinic" hidden>
              <span className="episode-map-clinic-label">BBL Clinic</span>
              <span className="episode-map-clinic-icon" aria-hidden="true">+</span>
            </button>
            <button type="button" id="episode-map-home" aria-label="Return to the gate" title="Return to the gate">
              <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="m3 10 9-7 9 7M5 9v11h5v-6h4v6h5V9" />
              </svg>
            </button>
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
        <VenusFund />
        <AuctionItem />
      </div>
    </main>
  );
}
