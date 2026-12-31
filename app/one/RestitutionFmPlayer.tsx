'use client';

import { useEffect, useState, type CSSProperties, type MouseEvent } from 'react';

export type FmTrack = { id: string; title: string; collected: boolean; cached: boolean };

type Props = {
  tracks: readonly FmTrack[];
  selectedId: string | null;
  replaying: boolean;
  newLive: boolean;
  playing: boolean;
  offAir: boolean;
  active?: boolean;
  currentTime: number;
  duration: number;
  onSelect: (id: string) => void;
  onLive: () => void;
  onTogglePlayback: () => void;
  onSeek: (seconds: number) => void;
};

export default function RestitutionFmPlayer({
  tracks, selectedId, replaying, newLive, playing, offAir, active = true, currentTime, duration,
  onSelect, onLive, onTogglePlayback, onSeek,
}: Props) {
  const [historyOpen, setHistoryOpen] = useState(false);
  const selected = tracks.find(track => track.id === selectedId) ?? tracks[0];
  const selectedIndex = tracks.findIndex(track => track.id === selected?.id);

  useEffect(() => {
    if (!active) setHistoryOpen(false);
  }, [active]);

  const choose = (index: number) => {
    const track = tracks[index];
    if (track) onSelect(track.id);
  };
  const blurPointer = (event: MouseEvent<HTMLButtonElement>) => {
    if (event.detail > 0) event.currentTarget.blur();
  };

  return (
    <div className="fm-player-panel" aria-label="Restitution FM audio controls">
      {replaying && (
        <div className="fm-player-top">
          <span className="fm-player-mode">Replay</span>
          <button type="button" className="fm-player-live" data-new={newLive}
            aria-label="Return to live broadcast"
            onClick={event => { onLive(); blurPointer(event); }}>
            Live
          </button>
        </div>
      )}
      <strong className="fm-player-title" title={selected?.title} aria-live="polite">
        {selected?.title ?? 'Awaiting broadcast'}
      </strong>
      <input
        className="fm-player-progress"
        type="range"
        min="0"
        max={Math.max(duration, 0.01)}
        step="0.1"
        value={Math.min(currentTime, Math.max(duration, 0.01))}
        style={{ '--fm-progress': `${duration ? currentTime / duration * 100 : 0}%` } as CSSProperties}
        disabled={!selected?.cached || !duration}
        aria-label="Announcement playback position"
        onChange={event => onSeek(Number(event.target.value))}
      />
      <div className="fm-player-controls">
        <button type="button" className="fm-player-btn" aria-label="Previous announcement"
          disabled={selectedIndex >= tracks.length - 1 || selectedIndex < 0}
          onClick={event => { choose(selectedIndex + 1); blurPointer(event); }}>
          <svg viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
            <path d="M3 3.5h1.5v9H3zm9.5 0L6 8l6.5 4.5z" />
          </svg>
        </button>
        <button type="button" className="fm-player-btn" aria-label={playing ? 'Pause radio' : 'Play radio'}
          disabled={!selected?.cached || offAir}
          onClick={event => { onTogglePlayback(); blurPointer(event); }}>
          <svg viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
            {playing
              ? <path d="M4 3h2.8v10H4zm5.2 0H12v10H9.2z" />
              : <path d="M4.5 3 13 8l-8.5 5z" />}
          </svg>
        </button>
        <button type="button" className="fm-player-btn" aria-label="Next announcement"
          disabled={selectedIndex <= 0}
          onClick={event => { choose(selectedIndex - 1); blurPointer(event); }}>
          <svg viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
            <path d="M11.5 3.5H13v9h-1.5zM3.5 3.5 10 8l-6.5 4.5z" />
          </svg>
        </button>
        <span className="fm-player-spacer" />
        <button type="button" className="fm-player-btn" aria-label="Announcement history"
          aria-expanded={historyOpen} data-active={historyOpen}
          onClick={event => { setHistoryOpen(value => !value); blurPointer(event); }}>
          <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" aria-hidden="true">
            <path d="M2.5 4.2h11M2.5 8h11M2.5 11.8h7.5" />
          </svg>
        </button>
      </div>
      <div className="fm-player-history-wrap" data-open={historyOpen} aria-hidden={!historyOpen}>
        <div className="fm-player-history-inner">
          <div className="fm-player-history" aria-label="Announcement history">
            {tracks.length ? tracks.map(track => (
              <button type="button" key={track.id}
                className="fm-player-history-row" data-selected={track.id === selected?.id}
                data-collected={track.collected} aria-current={track.id === selected?.id ? 'true' : undefined}
                onClick={event => { onSelect(track.id); blurPointer(event); }} title={track.title}>
                <span className="fm-player-history-title">{track.title}</span>
                {track.collected && <span aria-label="Collected">✓</span>}
              </button>
            )) : <span className="fm-player-empty">No announcements yet</span>}
          </div>
        </div>
      </div>
    </div>
  );
}
