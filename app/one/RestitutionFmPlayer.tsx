'use client';

import { useEffect, useRef, useState, type CSSProperties, type SyntheticEvent } from 'react';
import { readPreferences, savePreferences } from '../../public/episode-one/preferences';

export type FmTrack = { id: string; title: string; collected: boolean; cached: boolean };

type Props = {
  tracks: readonly FmTrack[];
  selectedId: string | null;
  replaying: boolean;
  newLive: boolean;
  playing: boolean;
  offAir: boolean;
  currentTime: number;
  duration: number;
  onSelect: (id: string) => void;
  onLive: () => void;
  onTogglePlayback: () => void;
  onSeek: (seconds: number) => void;
};

export default function RestitutionFmPlayer({
  tracks, selectedId, replaying, newLive, playing, offAir, currentTime, duration,
  onSelect, onLive, onTogglePlayback, onSeek,
}: Props) {
  const [historyOpen, setHistoryOpen] = useState(false);
  const [volumeOpen, setVolumeOpen] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [level, setLevel] = useState(100);
  const lastAudible = useRef(100);
  const selected = tracks.find(track => track.id === selectedId) ?? tracks[0];
  const selectedIndex = tracks.findIndex(track => track.id === selected?.id);

  useEffect(() => {
    const sync = () => {
      const value = readPreferences().auctioneer;
      setLevel(value);
      if (value > 0) lastAudible.current = value;
    };
    sync();
    window.addEventListener('venus-audio-settings', sync);
    window.addEventListener('storage', sync);
    return () => { window.removeEventListener('venus-audio-settings', sync); window.removeEventListener('storage', sync); };
  }, []);

  const changeVolume = (value: number) => {
    setLevel(value);
    if (value > 0) lastAudible.current = value;
    savePreferences({ ...readPreferences(), auctioneer: value });
    window.dispatchEvent(new Event('venus-audio-settings'));
  };
  const choose = (index: number) => {
    const track = tracks[index];
    if (track) onSelect(track.id);
  };
  const stopInput = (event: SyntheticEvent) => event.stopPropagation();
  return <aside id="restitution-radio-hud" className="restitution-radio-hud fm-player"
    data-broadcast={offAir ? 'off-air' : playing ? 'speaking' : 'silent'}
    data-expanded={expanded}
    aria-label="Restitution FM player" onPointerDown={stopInput} onPointerUp={stopInput}
    onClick={event => {
      event.stopPropagation();
      if (event.detail > 0 && event.target instanceof HTMLElement && event.target.closest('button'))
        (event.target.closest('button') as HTMLButtonElement).blur();
    }} onDoubleClick={stopInput} onWheel={stopInput}
    onKeyDown={event => {
      if (event.key === 'Escape' && expanded) {
        event.stopPropagation(); setExpanded(false); setHistoryOpen(false); setVolumeOpen(false);
      }
      if (event.target instanceof HTMLButtonElement && [' ', 'Enter'].includes(event.key)) event.stopPropagation();
      if (event.target instanceof HTMLInputElement &&
          ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End'].includes(event.key)) event.stopPropagation();
    }}>
    <button type="button" className="fm-player-toggle" aria-expanded={expanded}
      aria-controls={expanded ? 'fm-player-expanded' : undefined} aria-label={`${expanded ? 'Collapse' : 'Expand'} Restitution FM player`}
      onClick={() => {
        if (expanded) { setHistoryOpen(false); setVolumeOpen(false); }
        setExpanded(!expanded);
      }}>
      <span className="fm-player-brand"><svg viewBox="0 0 20 20" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.5"><circle cx="10" cy="12" r="1.5" fill="currentColor" /><path d="M6 8a6 6 0 0 0 0 8m8-8a6 6 0 0 1 0 8M3 5a10 10 0 0 0 0 13m14-13a10 10 0 0 1 0 13" /></svg> Restitution FM</span>
      <span className="fm-player-toggle-state" data-new={newLive}>{offAir ? 'OFF AIR' : replaying ? 'REPLAY' : '● LIVE'}</span>
      <span aria-hidden="true" className="fm-player-chevron">{expanded ? '⌄' : '⌃'}</span>
    </button>
    {expanded && <div id="fm-player-expanded" className="fm-player-expanded">
    {replaying && <div className="fm-player-top">
      <span className="fm-player-mode">REPLAY</span>
      <button type="button" className="fm-player-live" data-new={newLive}
        aria-label="Return to live broadcast" onClick={onLive}>↪ LIVE</button>
    </div>}
    <strong className="fm-player-title" title={selected?.title} aria-live="polite">
      {selected?.title ?? 'Awaiting broadcast'}
    </strong>
    <input className="fm-player-progress" type="range" min="0" max={Math.max(duration, 0.01)}
      step="0.1" value={Math.min(currentTime, Math.max(duration, 0.01))}
      style={{ '--fm-progress': `${duration ? currentTime / duration * 100 : 0}%` } as CSSProperties}
      disabled={!selected?.cached || !duration} aria-label="Announcement playback position"
      onChange={event => onSeek(Number(event.target.value))} />
    <div className="fm-player-controls">
      <button type="button" aria-label="Previous announcement" disabled={selectedIndex >= tracks.length - 1 || selectedIndex < 0}
        onClick={() => choose(selectedIndex + 1)}><span aria-hidden="true">◀◀</span></button>
      <button type="button" aria-label={playing ? 'Pause radio' : 'Play radio'}
        disabled={!selected?.cached || offAir} onClick={onTogglePlayback}>
        <span aria-hidden="true">{playing ? '❚❚' : '▶'}</span>
      </button>
      <button type="button" aria-label="Next announcement" disabled={selectedIndex <= 0}
        onClick={() => choose(selectedIndex - 1)}><span aria-hidden="true">▶▶</span></button>
      <span className="fm-player-spacer" />
      <button type="button" aria-label={level ? 'Mute radio' : 'Unmute radio'}
        onClick={() => { changeVolume(level ? 0 : lastAudible.current); setVolumeOpen(true); }}>
        <span aria-hidden="true">{level ? '◖))' : '◖×'}</span>
      </button>
      <button type="button" aria-label="Radio volume control" aria-expanded={volumeOpen}
        onClick={() => setVolumeOpen(value => !value)}><span aria-hidden="true">⋮</span></button>
      <button type="button" aria-label="Announcement history" aria-expanded={historyOpen}
        onClick={() => setHistoryOpen(value => !value)}><span aria-hidden="true">☷</span></button>
    </div>
    {volumeOpen && <input className="fm-player-volume" type="range" min="0" max="100" value={level}
      aria-label="Radio volume" onChange={event => changeVolume(Number(event.target.value))} />}
    {historyOpen && <div className="fm-player-history" aria-label="Announcement history">
      {tracks.length ? tracks.map(track => <button type="button" key={track.id}
        className="fm-player-history-row" data-selected={track.id === selected?.id}
        data-collected={track.collected} aria-current={track.id === selected?.id ? 'true' : undefined}
        onClick={() => onSelect(track.id)} title={track.title}>
        <span className="fm-player-history-title">{track.title}</span>
        {track.collected && <span aria-label="Collected">✓</span>}
      </button>) : <span className="fm-player-empty">No announcements yet</span>}
    </div>}
    </div>}
  </aside>;
}
