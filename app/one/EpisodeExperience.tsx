import GameButton from '@/components/GameButton';
import { hints } from './missionHints';
// import Starfield from '@/components/Starfield';
// import SceneCrescentMoon from '@/components/venus-scene/SceneCrescentMoon';
import SceneCanvas from "@/components/venus-scene/SceneCanvas";
import EpisodeHud from "./EpisodeHud";
import VenusFund from "./VenusFund";
import AuctionItem from "./AuctionItem";
import PowerupsHud from "./PowerupsHud";
import MissionGuidance from "./MissionGuidance";
import InteractionPrompt from "./InteractionPrompt";
import CinematicLetterbox from "./CinematicLetterbox";

export default function EpisodeExperience() {
  return (
    <main className="episode-one venus-scene">
      {/* <Starfield /> */}
      {/* <SceneCrescentMoon /> */}
      <SceneCanvas />
      <EpisodeHud />
      <div id="gameplay-tutorial" role="region" aria-label="Gameplay tutorial" hidden>
        <span className="gameplay-tutorial-label" role="status">TUTORIAL 1/4</span>
        <div id="gameplay-tutorial-prompt" role="status" aria-live="polite" aria-atomic="true" data-visible="false" aria-hidden="true">
          <p id="gameplay-tutorial-instruction" />
          <div id="gameplay-tutorial-keycaps" />
          <p id="gameplay-tutorial-audio-status" />
          <button id="gameplay-tutorial-audio-retry" type="button" hidden>Play announcement</button>
        </div>
        <button id="skip-gameplay-tutorial" type="button">SKIP TUTORIAL <kbd id="gameplay-tutorial-skip-hint" hidden>View</kbd></button>
      </div>
      <h1 id="mission-start" role="status" aria-live="polite" aria-atomic="true" hidden>
        <span className="mission-chapter-number">CHAPTER I</span>
        <span className="mission-chapter-name">THE LIQUIDATION</span>
      </h1>
      <h1 id="chapter-two-title" role="status" aria-live="polite" aria-atomic="true" hidden>
        <span className="mission-chapter-number">CHAPTER II</span>
        <span className="mission-chapter-name">THE INDUSTRIALIZATION</span>
      </h1>
      <div id="idia-directions" aria-label="Move Venus" role="group" hidden>
        {['Up', 'Left', 'Down', 'Right'].map((direction, i) => (
          <GameButton size="icon" type="button" key={direction} data-move={`Arrow${direction}`} aria-label={direction}>{'↑←↓→'[i]}</GameButton>
        ))}
        <GameButton size="icon" type="button" data-move="ShiftLeft">Run</GameButton>
        <GameButton size="icon" type="button" data-player-action="jump">Jump</GameButton>
        <GameButton size="icon" type="button" data-player-action="view" aria-label="Over the shoulder" aria-pressed="false">View</GameButton>
        <GameButton size="icon" type="button" data-player-action="center" aria-label="Recenter camera">Center</GameButton>
      </div>
      <InteractionPrompt />
      <GameButton id="street-read-prompt" type="button" size="small" aria-keyshortcuts="R" hidden>Read</GameButton>
      <dialog id="street-reading" aria-label="Street sign" aria-keyshortcuts="R Escape">
        {/* The game displays the original poster texture for the selected sign. */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img alt="" hidden />
        <p id="street-reading-transcript" />
      </dialog>
      <dialog id="scene-inspection" aria-label="Scene close-up" aria-keyshortcuts="Escape" />
      <div id="venus-goals" data-tutorial-hud="objectives" hidden aria-live="polite">
        <p data-listen={hints.listen} data-identify={hints.identify} />
      </div>
      <p id="idia-player-status" role="status" />
      <p id="bronze-pickup-amount" data-tutorial-hud="funding" role="status" aria-atomic="true" />
      <p id="cupid-performance-notice" role="status" hidden />
      <div id="cupid-denial-layer" aria-live="polite" />
      <div id="episode-hud">
        <aside id="episode-stats" aria-label="Episode stats" hidden>
          <div id="rb2-proximity" aria-label="RB² PROXIMITY" data-level="0">
            <span className="rb2-bars" aria-hidden="true">{Array.from({ length: 12 }, (_, index) => <i key={index} />)}</span>
            <span>RB² PROXIMITY</span>
          </div>
          <div role="group" id="episode-scene-map" data-tutorial-hud="minimap" title="Open tactical map (M)" aria-label="Top-down map of Igùn Street showing roads, sidewalks, buildings, stalls, entrance arch, Restitution FM, and Quadrupedal Clinic">
            <canvas id="episode-map-canvas" className="episode-map-canvas" aria-hidden="true" />
            <button type="button" id="episode-map-clinic" aria-label="Go to Quadrupedal Clinic" title="Go to Quadrupedal Clinic" hidden>
              <span className="episode-map-clinic-icon" aria-hidden="true">
                <svg viewBox="0 0 16 16" fill="none">
                  <path d="M8 3.2v9.6M3.2 8h9.6" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" />
                </svg>
              </span>
              <span className="episode-map-clinic-label">Quadrupedal Clinic</span>
            </button>
            <button type="button" id="episode-map-radio" aria-label="Go to Restitution FM" title="Go to Restitution FM" hidden>
              <span className="episode-map-radio-icon" aria-hidden="true">
                <svg viewBox="0 0 16 16" fill="none">
                  <circle cx="8" cy="6.6" r="1.5" fill="currentColor" />
                  <path d="M8 8.2v4.6M4.8 4.2a4.4 4.4 0 0 0 0 4.8M11.2 4.2a4.4 4.4 0 0 1 0 4.8" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" />
                </svg>
              </span>
              <span className="episode-map-radio-label">Restitution FM</span>
            </button>
            <div id="map-vehicle-tracker" className="episode-map-tracker episode-map-tracker--vehicles" aria-hidden="true" />
            <div id="map-starred-tracker" className="episode-map-tracker episode-map-tracker--starred" aria-hidden="true" />
            <div id="map-walking-tracker" className="episode-map-tracker episode-map-tracker--walking">
              <span id="map-idia-player-marker" className="episode-map-dot idia-player" aria-hidden="true" hidden>
                <span className="idia-map-heading-trail">
                  <span><svg viewBox="0 0 12 10"><path d="M1.5 8L6 1.5L10.5 8H1.5Z" fill="currentColor" /></svg></span>
                  <span><svg viewBox="0 0 12 10"><path d="M1.5 8L6 1.5L10.5 8H1.5Z" fill="currentColor" /></svg></span>
                  <span><svg viewBox="0 0 12 10"><path d="M1.5 8L6 1.5L10.5 8H1.5Z" fill="currentColor" /></svg></span>
                </span>
              </span>
            </div>
            <div id="map-cupid-tracker" className="episode-map-tracker episode-map-tracker--hq" />
            <span id="map-waypoint-marker" className="episode-map-waypoint" aria-hidden="true" hidden />
            <span id="map-waypoint-edge" className="episode-map-waypoint-edge" aria-hidden="true" hidden />
          </div>
          <div id="auction-chances" data-tutorial-hud="penalties" role="status" aria-label="3 chances left">
            {Array.from({ length: 3 }, (_, index) => (
              <span key={index} className="chance-segment" aria-hidden="true" />
            ))}
          </div>
        </aside>
        <div id="episode-timecode" data-tutorial-hud="mission-clock" role="timer" aria-label="Chapter I time remaining">10:00</div>
        <PowerupsHud />
        <MissionGuidance />
        <VenusFund />
        <p className="game-disclaimer">
          <span>The Home Leopards is a commentary</span>{' '}
          <span>on anti-repatriation discourse.</span>
        </p>
        <AuctionItem />
        <aside id="auction-targets" data-tutorial-hud="auction" aria-labelledby="auction-targets-title" hidden>
          <h2 id="auction-targets-title">Valid auction items</h2>
          <ol />
        </aside>
      </div>
      <div id="bbl-cinematic" hidden>
        <CinematicLetterbox />
        <p id="bbl-achievement" className="venus-label" role="status" hidden>BBL Fully Funded!</p>
        <div id="bbl-clock" hidden aria-hidden="true">
          <div className="bbl-clock-readout" data-clock-readout="">
            <span className="bbl-clock-cell bbl-clock-digit" data-clock-char="0">0</span>
            <span className="bbl-clock-cell bbl-clock-digit" data-clock-char="1">0</span>
            <span className="bbl-clock-cell bbl-clock-sep" data-clock-char="2">:</span>
            <span className="bbl-clock-cell bbl-clock-digit" data-clock-char="3">0</span>
            <span className="bbl-clock-cell bbl-clock-digit" data-clock-char="4">0</span>
            <span className="bbl-clock-cell bbl-clock-sep" data-clock-char="5">:</span>
            <span className="bbl-clock-cell bbl-clock-digit" data-clock-char="6">0</span>
            <span className="bbl-clock-cell bbl-clock-digit" data-clock-char="7">0</span>
          </div>
        </div>
        <p id="bbl-cinematic-status" role="status" hidden />
        <button type="button" id="bbl-skip">Skip Epilogue</button>
      </div>
      <div id="auction-selection-warning" data-tutorial-hud="penalties" role="alert" hidden>
        <span className="wrong-item-title">Wrong Item</span>
        <span className="wrong-item-chances" />
      </div>
      <dialog id="auction-game-over" aria-labelledby="auction-game-over-title">
        <h1 id="auction-game-over-title">LIQUIDATION DENIED</h1>
        <div className="auction-game-over-actions">
          <button type="button" id="auction-try-again" className="game-menu-option" data-selected="true" autoFocus>
            <span className="game-menu-chevron" aria-hidden="true">
              <svg viewBox="0 0 10 12"><path d="M8 1.5L1.5 6L8 10.5V1.5Z" fill="currentColor" /></svg>
            </span>
            <span className="game-menu-label">TRY AGAIN</span>
          </button>
        </div>
      </dialog>
      <dialog id="tactical-map-dialog" className="tactical-map-dialog" aria-labelledby="tactical-map-title" aria-keyshortcuts="Escape M">
        <div className="tactical-map-shell">
          <header className="tactical-map-header">
            <div className="tactical-map-heading">
              <h1 id="tactical-map-title">IGÙN STREET, BENIN CITY</h1>
              <span id="tactical-map-zoom-readout" className="tactical-map-zoom" aria-label="Zoom level">1.0×</span>
              <div id="game-population" className="episode-population-meta" aria-label="Live status" data-connected="false">
                <span className="episode-population-online">
                  <span className="episode-online-dot" aria-hidden="true" />
                  <span data-online="">—</span>
                </span>
              </div>
            </div>
            <div id="tactical-map-selection" className="tactical-map-selection" role="status" aria-live="polite" hidden />
            <div className="tactical-map-header-actions">
              <button type="button" id="tactical-map-recenter" className="tactical-map-action-btn" title="Recenter on Venus (C)">Recenter</button>
              <button type="button" id="tactical-map-reset" className="tactical-map-action-btn" title="Full-street overview (R)">Overview</button>
              <button type="button" id="tactical-map-clear-waypoint" className="tactical-map-action-btn" title="Remove waypoint (Backspace)" hidden>Clear Waypoint</button>
              <button type="button" id="tactical-map-back" className="tactical-map-action-btn tactical-map-back-btn" title="Return to Igùn Street (Esc / M)">Back</button>
            </div>
          </header>
          <div className="tactical-map-body">
            <div id="tactical-map-stage" className="tactical-map-stage" tabIndex={0} aria-label="Interactive tactical map of Igùn Street">
              <canvas id="tactical-map-canvas" className="tactical-map-canvas" />
              <div id="tactical-map-crosshair" className="tactical-map-crosshair" aria-hidden="true" hidden />
              <p id="tactical-map-status" className="tactical-map-status" role="status" aria-live="polite" hidden />
            </div>
            <aside id="tactical-map-sidebar" className="tactical-map-sidebar" aria-label="Igùn Street map directory">
              <div className="tactical-sidebar-head">
                <h2 className="tactical-sidebar-title">Directory</h2>
              </div>
              <ul id="tactical-map-directory" className="tactical-dir-list" />
              <div id="tactical-starred-detail" className="tactical-starred-detail" hidden />
            </aside>
          </div>
          <footer className="tactical-map-footer">
            <div id="tactical-map-controls" className="tactical-map-controls" aria-label="Map controls" />
          </footer>
        </div>
      </dialog>
    </main>
  );
}
