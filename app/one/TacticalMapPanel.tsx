export default function TacticalMapPanel() {
  return (
      <div id="tactical-map-dialog" className="tactical-map-dialog" aria-labelledby="tactical-map-title" aria-keyshortcuts="Escape M">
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
              <button type="button" id="tactical-map-directory-toggle" className="tactical-map-action-btn" aria-controls="tactical-map-sidebar" aria-expanded="false">Directory</button>
              <button type="button" id="tactical-map-back" className="tactical-map-action-btn tactical-map-back-btn" title="Return to Igùn Street (Esc / M)">Back</button>
            </div>
          </header>
          <div className="tactical-map-body">
            <div id="tactical-map-stage" className="tactical-map-stage" tabIndex={0} aria-label="Interactive tactical map of Igùn Street">
              <canvas id="tactical-map-canvas" className="tactical-map-canvas" />
              <div id="tactical-map-crosshair" className="tactical-map-crosshair" aria-hidden="true" hidden />
              <p id="tactical-map-status" className="tactical-map-status" role="status" aria-live="polite" hidden />
            </div>
            <aside id="tactical-map-sidebar" className="tactical-map-sidebar" aria-label="Igùn Street map directory" hidden>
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
      </div>
  );
}
