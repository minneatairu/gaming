'use client';

import { useCallback, useEffect, useId, useMemo, useRef, useState, type CSSProperties } from 'react';
import { readPreferences, savePreferences } from '../../public/episode-one/preferences';
import { broadcastSentences, type RadioAnnouncement, type RadioSentence } from './radioHistory';
const EMPTY_HISTORY: readonly RadioAnnouncement[] = [];

export type RadioBroadcastState = 'speaking' | 'silent' | 'off-air';

export interface RestitutionRadioHudProps {
  analyser?: AnalyserNode | null;
  speaking: boolean;
  offAir: boolean;
  paused?: boolean;
  announcements?: readonly RadioAnnouncement[];
}

export default function RestitutionRadioHud({
  speaking,
  offAir,
  paused = false,
  announcements = EMPTY_HISTORY,
}: RestitutionRadioHudProps) {
  const broadcastState: RadioBroadcastState = offAir ? 'off-air' : speaking && !paused ? 'speaking' : 'silent';
  // Transmission represents the powered station, including pauses between spoken lines.
  const transmitting = !offAir && !paused;
  const panelId = useId();
  const toggle = useRef<HTMLButtonElement>(null);
  const [expanded, setExpanded] = useState(false);
  const [level, setLevel] = useState(100);
  const lastAudibleLevel = useRef(100);
  const entries = useMemo(() => broadcastSentences(announcements), [announcements]);
  const [view, setView] = useState<{ history: readonly RadioAnnouncement[]; index: number; previous: RadioSentence | null; revision: number }>(
    { history: announcements, index: 0, previous: null, revision: 0 });
  // Prioritize new broadcasts before painting, rather than briefly showing an old cursor.
  if (view.history !== announcements) {
    setView({ history: announcements, index: 0, previous: broadcastSentences(view.history)[view.index] ?? null, revision: view.revision + 1 });
  }
  const advance = useCallback((revision?: number) => setView(current => {
    if (revision !== undefined && current.revision !== revision) return current;
    const sentences = broadcastSentences(current.history);
    if (sentences.length < 2) return current;
    return { ...current, index: (current.index + 1) % sentences.length,
      previous: sentences[current.index], revision: current.revision + 1 };
  }), []);
  useEffect(() => {
    if (!expanded || !transmitting || entries.length < 2) return;
    const timer = window.setTimeout(() => advance(view.revision), Math.max(6500, (entries[view.index]?.text.length ?? 0) * 45));
    return () => window.clearTimeout(timer);
  }, [expanded, transmitting, entries, view.index, view.revision, advance]);
  useEffect(() => {
    if (!view.previous) return;
    const revision = view.revision;
    const timer = window.setTimeout(() => setView(current => current.revision === revision ? { ...current, previous: null } : current), 380);
    return () => window.clearTimeout(timer);
  }, [view.revision, view.previous]);
  useEffect(() => {
    const sync = () => {
      const volume = readPreferences().auctioneer;
      if (volume > 0) lastAudibleLevel.current = volume;
      setLevel(volume);
    };
    sync();
    window.addEventListener('venus-audio-settings', sync);
    window.addEventListener('storage', sync);
    return () => { window.removeEventListener('venus-audio-settings', sync); window.removeEventListener('storage', sync); };
  }, []);
  const changeVolume = (auctioneer: number) => {
    if (auctioneer > 0) lastAudibleLevel.current = auctioneer;
    setLevel(auctioneer);
    savePreferences({ ...readPreferences(), auctioneer });
    window.dispatchEvent(new Event('venus-radio-volume-change'));
    window.dispatchEvent(new Event('venus-audio-settings'));
  };
  const selected = entries[view.index] ?? entries[0];
  const latestId = announcements[0]?.id;

  return (
    <aside
      id="restitution-radio-hud" data-tutorial-hud="radio nepa"
      className="restitution-radio-hud"
      data-broadcast={broadcastState}
      data-transmitting={transmitting}
      data-expanded={expanded}
      onPointerDown={event => event.stopPropagation()}
      onClick={event => event.stopPropagation()}
      onKeyDown={event => {
        event.stopPropagation();
        if (event.key === 'Escape') { setExpanded(false); toggle.current?.focus(); }
      }}
      aria-label={`Restitution FM, ${offAir ? 'off air due to power outage' : paused ? 'broadcast paused' : 'broadcasting'}`}
    >
      <div className="nepa-power-status" data-powered={!offAir} data-tutorial-hud="nepa"
        role="status" aria-live="polite" aria-atomic="true">
        <svg className="nepa-power-icon" viewBox="0 0 20 20" aria-hidden="true">
          <path d="M11.7 1.5 4.8 10h4.1l-.7 8.5 7-9h-4.1z" fill="currentColor" />
          {offAir && <path d="M2.5 17.5 17.5 2.5" fill="none" stroke="currentColor" strokeWidth="2.1"
            strokeLinecap="round" />}
        </svg>
        <span className="nepa-power-label">NEPA · </span>
        <span className="nepa-power-state">{offAir ? 'Power outage' : 'Power on'}</span>
      </div>
      <button ref={toggle} type="button" className="radio-toggle" aria-expanded={expanded}
        aria-controls={panelId} onClick={() => setExpanded(value => !value)}>
        <svg className="radio-signal" data-tutorial-hud="radio nepa" viewBox="0 0 28 24" fill="none"
          stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" aria-hidden="true">
          <circle cx="14" cy="12" r="1.5" fill="currentColor" stroke="none" />
          <g className="radio-signal-wave radio-signal-wave--inner">
            <path d="M10.5 8.5a5 5 0 0 0 0 7M17.5 8.5a5 5 0 0 1 0 7" />
          </g>
          <g className="radio-signal-wave radio-signal-wave--middle">
            <path d="M7.5 5.5a9.2 9.2 0 0 0 0 13M20.5 5.5a9.2 9.2 0 0 1 0 13" />
          </g>
          <g className="radio-signal-wave radio-signal-wave--outer">
            <path d="M4.5 2.5a13.4 13.4 0 0 0 0 19M23.5 2.5a13.4 13.4 0 0 1 0 19" />
          </g>
        </svg>
        <span className="radio-wordmark" data-tutorial-hud="radio">Restitution FM</span>
      </button>
      {expanded && <div id={panelId} className="radio-expanded" data-tutorial-hud="radio">
        {selected && <button type="button" className="radio-ticker" aria-label={`Next broadcast announcement. ${selected.text}`}
          onClick={() => advance()}>
          {view.previous && <span key={`out-${view.revision}`} className="radio-ticker-outgoing" aria-hidden="true"
            data-latest={view.previous.broadcastId === latestId}>{view.previous.text}</span>}
          <span key={`in-${view.revision}`} className="radio-ticker-incoming" data-latest={selected.broadcastId === latestId}>{selected.text}</span>
        </button>}
        <div className="radio-volume-row">
          <button type="button" className="radio-mute" aria-label={level === 0 ? 'Unmute radio' : 'Mute radio'}
            aria-pressed={level === 0} onClick={() => changeVolume(level === 0 ? lastAudibleLevel.current : 0)}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"
              strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M3 9h4l5-4v14l-5-4H3Z" />
              {level === 0 ? <path d="m16 9 6 6m0-6-6 6" /> : <>
                <path d="M15 10a3 3 0 0 1 0 4" />
                {level > 33 && <path d="M17.5 7.5a6.5 6.5 0 0 1 0 9" />}
                {level > 66 && <path d="M20 5a10 10 0 0 1 0 14" />}
              </>}
            </svg>
          </button>
          <input type="range" className="radio-volume" min="0" max="100" step="1" value={level}
            style={{ '--radio-level': `${level}%` } as CSSProperties}
            aria-label="Radio volume" aria-valuetext={`${level}%`}
            onChange={event => changeVolume(Number(event.target.value))} />
        </div>
      </div>}
    </aside>
  );
}
