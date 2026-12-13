// import ScreenshotMode from '@/components/venus-scene/ScreenshotMode';

export default function SceneControls() {
  return (
    <>
      <div id="controls-container" aria-label="Scene controls">
      <div className="scene-control-icons">
        <button id="players-btn" type="button" aria-label="More players" title="More players" aria-haspopup="dialog" aria-controls="players-dialog">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinejoin="round" aria-hidden="true">
            <path d="m12 2 3.1 6.4 7 1-5.05 4.95L18.25 21 12 17.7 5.75 21l1.2-6.65L1.9 9.4l7-1Z"/>
          </svg>
        </button>
        {/* <button id="roster-toggle-btn" type="button" aria-label="Show CUPID roster" title="CUPID roster" aria-controls="roster-list" aria-expanded="false">
          <svg className="lucide lucide-user-star" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M16.051 12.616a1 1 0 0 1 1.909.024l.737 1.452a1 1 0 0 0 .737.535l1.634.256a1 1 0 0 1 .588 1.806l-1.172 1.168a1 1 0 0 0-.282.866l.259 1.613a1 1 0 0 1-1.541 1.134l-1.465-.75a1 1 0 0 0-.912 0l-1.465.75a1 1 0 0 1-1.539-1.133l.258-1.613a1 1 0 0 0-.282-.866l-1.156-1.153a1 1 0 0 1 .572-1.822l1.633-.256a1 1 0 0 0 .737-.535z" />
            <path d="M8 15H7a4 4 0 0 0-4 4v2" />
            <circle cx="10" cy="7" r="4" />
          </svg>
        </button> */}
        <button id="info-btn" type="button" aria-label="Information" title="About BBL">
        <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
          <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm1 15h-2v-6h2v6zm0-8h-2V7h2v2z" />
        </svg>
      </button>
      <button id="pause-play-btn" type="button" aria-label="Pause scene" title="Pause Scene">
        <svg id="pause-icon" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
          <path d="M6 19h4V5H6v14zm8-14v14h4V5h-4z" />
        </svg>
        <svg id="play-icon" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" style={{ display: 'none' }}>
          <path d="M8 5v14l11-7z" />
        </svg>
      </button>
      <button id="mute-btn" type="button" aria-label="Mute sound" title="Mute sound" aria-pressed="false">
        <svg id="sound-on-icon" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
          <path d="M3 9v6h4l5 4V5L7 9H3zm12.5-3.5-1.4 1.4a7 7 0 0 1 0 10.2l1.4 1.4a9 9 0 0 0 0-13zM14 9l-1.4 1.4a2.3 2.3 0 0 1 0 3.2L14 15a4.3 4.3 0 0 0 0-6z" />
        </svg>
        <svg id="sound-off-icon" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" style={{ display: 'none' }}>
          <path d="M3 9v6h4l5 4V5L7 9H3zm12.4 3 3.1-3.1-1.4-1.4-3.1 3.1-3.1-3.1-1.4 1.4 3.1 3.1-3.1 3.1 1.4 1.4 3.1-3.1 3.1 3.1 1.4-1.4z" />
        </svg>
      </button>
      <button id="settings-btn" type="button" aria-label="Settings" title="Settings" popoverTarget="scene-settings">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" aria-hidden="true">
          <path d="M10 2h4l.6 2.7 2 .9 2.4-1.4 2 3.5-2 1.9v4.8l2 1.9-2 3.5-2.4-1.4-2 .9L14 22h-4l-.6-2.7-2-.9L5 19.8l-2-3.5 2-1.9V9.6L3 7.7l2-3.5 2.4 1.4 2-.9Z" />
          <circle cx="12" cy="12" r="3.5" />
        </svg>
      </button>
      <div id="scene-settings" popover="auto" aria-label="Settings">
        <label>Sound <input id="scene-sound" type="checkbox" defaultChecked /></label>
      </div>
      </div>
      </div>
      <dialog id="players-dialog" aria-labelledby="players-heading">
        <form method="dialog"><button aria-label="Close players">×</button></form>
        <h2 id="players-heading">More players</h2>
        <div className="player-options">
          <button type="button" data-player="walker" disabled>
            <svg viewBox="0 0 80 100" fill="currentColor" aria-hidden="true">
              <circle cx="46" cy="20" r="8"/>
              <path d="M42 35 35 56 48 68 52 87M35 56 27 74 14 82M20 52 27 39 42 35 52 48 66 52" fill="none" stroke="currentColor" strokeWidth="8" strokeLinecap="round" strokeLinejoin="round"/>
            </svg>
            Walker<small />
          </button>
          <button type="button" data-player="mother" disabled>
            <img src="/mothercupid.png" alt="" />
            Mother Cupid<small />
          </button>
        </div>
        <p role="status" />
        <button type="button" data-player="original" hidden />
      </dialog>
      <p id="scene-status-notice" role="status" />
    </>
  );
}
