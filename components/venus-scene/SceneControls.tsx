"use client";

import GameButton from '@/components/GameButton';
import GameSettings from "./GameSettings";
import { useEffect, useState } from 'react';
import { readPreferences, savePreferences } from '../../public/episode-one/preferences';
// import ScreenshotMode from '@/components/venus-scene/ScreenshotMode';

export default function SceneControls() {
  const [fmEnabled, setFmEnabled] = useState(false);
  useEffect(() => {
    const sync = () => setFmEnabled(readPreferences().restitutionFm);
    sync();
    window.addEventListener('venus-fm-toggle', sync);
    return () => window.removeEventListener('venus-fm-toggle', sync);
  }, []);

  return (
    <>
      <div id="controls-container" aria-label="Scene controls">
      <label className="scene-fm-toggle">
        <span>Restitution FM <small>{fmEnabled ? 'ON' : 'OFF'}</small></span>
        <input type="checkbox" role="switch" aria-label="Restitution FM"
          checked={fmEnabled} onChange={event => {
            const enabled = event.target.checked;
            setFmEnabled(enabled);
            savePreferences({ ...readPreferences(), restitutionFm: enabled });
            window.dispatchEvent(new CustomEvent('venus-fm-toggle', { detail: { enabled } }));
          }} />
      </label>
      <div className="scene-control-icons">
        <GameButton size="icon" id="players-btn" type="button" aria-label="VENUS" title="VENUS" aria-haspopup="dialog" aria-controls="scene-settings">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinejoin="round" aria-hidden="true">
            <circle cx="12" cy="7" r="4" />
            <path d="M3 22v-2a9 7 0 0 1 18 0v2Z" />
          </svg>
        </GameButton>
        {/* <GameButton size="icon" id="roster-toggle-btn" type="button" aria-label="Show CUPID roster" title="CUPID roster" aria-controls="roster-list" aria-expanded="false">
          <svg className="lucide lucide-user-star" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M16.051 12.616a1 1 0 0 1 1.909.024l.737 1.452a1 1 0 0 0 .737.535l1.634.256a1 1 0 0 1 .588 1.806l-1.172 1.168a1 1 0 0 0-.282.866l.259 1.613a1 1 0 0 1-1.541 1.134l-1.465-.75a1 1 0 0 0-.912 0l-1.465.75a1 1 0 0 1-1.539-1.133l.258-1.613a1 1 0 0 0-.282-.866l-1.156-1.153a1 1 0 0 1 .572-1.822l1.633-.256a1 1 0 0 0 .737-.535z" />
            <path d="M8 15H7a4 4 0 0 0-4 4v2" />
            <circle cx="10" cy="7" r="4" />
          </svg>
        </GameButton> */}
        <GameButton size="icon" id="info-btn" type="button" aria-haspopup="dialog" aria-controls="scene-settings" aria-label="How to Play" title="How to Play">
        <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <path d="M7.5 7.5a4.5 4.5 0 1 1 7.1 3.7c-1.7 1.2-2.6 2-2.6 3.8"
            stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" />
          <circle cx="12" cy="20" r="1.4" fill="currentColor" />
        </svg>
      </GameButton>
      <GameButton size="icon" id="pause-play-btn" type="button" aria-label="Pause scene" title="Pause Scene">
        <svg id="pause-icon" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
          <path d="M6 19h4V5H6v14zm8-14v14h4V5h-4z" />
        </svg>
        <svg id="play-icon" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" style={{ display: 'none' }}>
          <path d="M8 5v14l11-7z" />
        </svg>
      </GameButton>
      <GameButton size="icon" id="settings-btn" type="button" aria-label="Settings" title="Settings" aria-haspopup="dialog" aria-controls="scene-settings">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" aria-hidden="true">
          <path d="M10 2h4l.6 2.7 2 .9 2.4-1.4 2 3.5-2 1.9v4.8l2 1.9-2 3.5-2.4-1.4-2 .9L14 22h-4l-.6-2.7-2-.9L5 19.8l-2-3.5 2-1.9V9.6L3 7.7l2-3.5 2.4 1.4 2-.9Z" />
          <circle cx="12" cy="12" r="3.5" />
        </svg>
      </GameButton>
      </div>
      </div>
      <GameSettings />
      <p id="scene-status-notice" role="status" />
    </>
  );
}
