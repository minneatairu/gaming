'use client';

import { useCallback, useEffect, useId, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { readPreferences, savePreferences } from '../../public/episode-one/preferences';
import { broadcastSentences, type RadioAnnouncement, type RadioSentence } from './radioHistory';
const EMPTY_HISTORY: readonly RadioAnnouncement[] = [];
type PowerHistory = { started: boolean; elapsed: number; powered: boolean; outages: number; downtime: number; availability: number; transitions: { time: number; powered: boolean }[] };
const EMPTY_POWER_HISTORY: PowerHistory = { started: false, elapsed: 0, powered: true, outages: 0, downtime: 0, availability: 100, transitions: [] };
type PowerHistoryBridge = { getSnapshot: () => PowerHistory; subscribe: (listener: (history: PowerHistory) => void) => () => void };
const formatPowerTime = (seconds: number) => `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`;

function PowerChart({ history }: { history: PowerHistory }) {
  const left = 31, right = 276, onY = 18, offY = 68;
  const span = Math.max(history.elapsed, 1);
  const x = (time: number) => left + Math.min(time / span, 1) * (right - left);
  const segments = history.transitions.map((entry, index) => {
    const next = history.transitions[index + 1];
    const end = next?.time ?? history.elapsed;
    const y = entry.powered ? onY : offY;
    return <g key={`${index}-${entry.time}`}>
      <path d={`M${x(entry.time)} ${y}H${Math.max(x(end), x(entry.time) + (history.elapsed ? 0 : 2))}`}
        stroke={entry.powered ? '#f4e6d0' : '#c88fa6'} strokeWidth="2.5" fill="none" />
      {next && <path d={`M${x(end)} ${y}V${next.powered ? onY : offY}`}
        stroke={next.powered ? '#f4e6d0' : '#c88fa6'} strokeWidth="1.5" fill="none" />}
    </g>;
  });
  return <svg className="nepa-history-chart" viewBox="0 0 288 101" role="img"
    aria-label={`Power history over ${formatPowerTime(history.elapsed)}. ${history.outages} outages, ${formatPowerTime(history.downtime)} downtime.`}>
    <text x="1" y="21">ON</text><text x="1" y="71">OFF</text>
    <path d={`M${left} ${onY}H${right}M${left} ${offY}H${right}`} className="nepa-history-grid" />
    {segments}
    <text x={left} y="95">0:00</text><text x={right} y="95" textAnchor="end">{formatPowerTime(history.elapsed)}</text>
  </svg>;
}

export type RadioBroadcastState = 'speaking' | 'silent' | 'off-air';

export interface RestitutionRadioHudProps {
  analyser?: AnalyserNode | null;
  speaking: boolean;
  offAir: boolean;
  paused?: boolean;
  announcements?: readonly RadioAnnouncement[];
  simpleTitle?: string | null;
  renderFmControls?: (expanded: boolean) => ReactNode;
}

export default function RestitutionRadioHud({
  speaking,
  offAir,
  paused = false,
  announcements = EMPTY_HISTORY,
  simpleTitle,
  renderFmControls,
}: RestitutionRadioHudProps) {
  const broadcastState: RadioBroadcastState = offAir ? 'off-air' : speaking && !paused ? 'speaking' : 'silent';
  // Transmission represents the powered station, including pauses between spoken lines.
  const transmitting = !offAir && !paused;
  const panelId = useId();
  const powerPanelId = useId();
  const toggle = useRef<HTMLButtonElement>(null);
  const powerToggle = useRef<HTMLButtonElement>(null);
  const powerPanel = useRef<HTMLElement>(null);
  const [expanded, setExpanded] = useState(false);
  const [powerExpanded, setPowerExpanded] = useState(false);
  const [powerHistory, setPowerHistory] = useState<PowerHistory>(EMPTY_POWER_HISTORY);
  useEffect(() => {
    if (!powerExpanded) return;
    const closeOnOutsideClick = (event: MouseEvent) => {
      if (!(event.target instanceof Node)) return;
      if (powerToggle.current?.contains(event.target) || powerPanel.current?.contains(event.target)) return;
      setPowerExpanded(false);
    };
    document.addEventListener('click', closeOnOutsideClick, true);
    return () => document.removeEventListener('click', closeOnOutsideClick, true);
  }, [powerExpanded]);
  useEffect(() => {
    let unsubscribe: (() => void) | undefined;
    const connect = () => {
      unsubscribe?.();
      const bridge = (window as Window & { __nepaPowerHistory?: PowerHistoryBridge }).__nepaPowerHistory;
      if (bridge) unsubscribe = bridge.subscribe(setPowerHistory);
    };
    connect();
    window.addEventListener('venus-power-history-ready', connect);
    return () => { unsubscribe?.(); window.removeEventListener('venus-power-history-ready', connect); };
  }, []);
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
    if (!expanded || !transmitting || entries.length < 2 || renderFmControls) return;
    const timer = window.setTimeout(() => advance(view.revision), Math.max(6500, (entries[view.index]?.text.length ?? 0) * 45));
    return () => window.clearTimeout(timer);
  }, [expanded, transmitting, entries, view.index, view.revision, advance, renderFmControls]);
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

  if (simpleTitle !== undefined) return (
    <aside id="restitution-radio-hud" className="restitution-radio-hud restitution-radio-hud--simple"
      data-broadcast={broadcastState} aria-label="Restitution FM"
      onPointerDown={event => event.stopPropagation()} onClick={event => event.stopPropagation()}>
      <span className="radio-wordmark">Restitution FM</span>
      <strong className="radio-current-title" aria-live="polite">{simpleTitle || 'Awaiting broadcast'}</strong>
      <div className="radio-volume-row">
        <button type="button" className="radio-mute" aria-label={level === 0 ? 'Unmute radio' : 'Mute radio'}
          aria-pressed={level === 0} onClick={() => changeVolume(level === 0 ? lastAudibleLevel.current : 0)}>
          {level === 0 ? 'Muted' : 'Sound'}
        </button>
        <input type="range" className="radio-volume" min="0" max="100" step="1" value={level}
          style={{ '--radio-level': `${level}%` } as CSSProperties}
          aria-label="Radio volume" aria-valuetext={`${level}%`}
          onChange={event => changeVolume(Number(event.target.value))} />
      </div>
    </aside>
  );

  return (
    <aside
      id="restitution-radio-hud" data-tutorial-hud="radio nepa"
      className="restitution-radio-hud"
      data-broadcast={broadcastState}
      data-transmitting={transmitting}
      data-expanded={expanded}
      onPointerDown={event => event.stopPropagation()}
      onPointerUp={event => event.stopPropagation()}
      onClick={event => event.stopPropagation()}
      onDoubleClick={event => event.stopPropagation()}
      onWheel={event => event.stopPropagation()}
      onKeyDown={event => {
        if (event.key === 'Escape' && (expanded || powerExpanded)) {
          event.preventDefault();
          event.stopPropagation();
          setExpanded(false);
          setPowerExpanded(false);
          (document.activeElement as HTMLElement | null)?.blur?.();
          return;
        }
        if ((event.target as HTMLElement | null)?.matches?.('input[type="range"]') &&
            ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End'].includes(event.key)) {
          event.stopPropagation();
        }
      }}
      aria-label={`Restitution FM, ${offAir ? 'off air due to power outage' : paused ? 'broadcast paused' : 'broadcasting'}`}
    >
      <button ref={powerToggle} type="button" className="nepa-power-status" data-powered={!offAir} data-tutorial-hud="nepa"
        aria-expanded={powerExpanded} aria-controls={powerPanelId}
        onClick={event => {
          setPowerExpanded(value => !value);
          if (event.detail > 0) event.currentTarget.blur();
        }}>
        <svg className="nepa-power-icon" viewBox="0 0 20 20" aria-hidden="true">
          <path d="M11.7 1.5 4.8 10h4.1l-.7 8.5 7-9h-4.1z" fill="currentColor" />
          {offAir && <path d="M2.5 17.5 17.5 2.5" fill="none" stroke="currentColor" strokeWidth="2.1"
            strokeLinecap="round" />}
        </svg>
        <span role="status" aria-live="polite" aria-atomic="true" className="nepa-power-state">
          {offAir ? 'Power off' : 'Power on'}
        </span>
      </button>
      {powerExpanded && <section ref={powerPanel} id={powerPanelId} className="nepa-history-panel" data-tutorial-hud="nepa" aria-label="Power Supply History">
        <h3>Power Supply History</h3>
        <dl className="nepa-history-stats">
          <div><dt>Availability</dt><dd>{Math.round(powerHistory.availability)}%</dd></div>
          <div><dt>Outages</dt><dd>{powerHistory.outages}</dd></div>
          <div><dt>Downtime</dt><dd>{formatPowerTime(powerHistory.downtime)}</dd></div>
        </dl>
        <PowerChart history={powerHistory} />
      </section>}
      <button ref={toggle} type="button" className="radio-toggle" aria-expanded={expanded}
        aria-controls={panelId} onClick={event => {
          setExpanded(value => !value);
          if (event.detail > 0) event.currentTarget.blur();
        }}>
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
      <div id={panelId} className="radio-expanded-wrap" data-open={expanded} aria-hidden={!expanded} data-tutorial-hud="radio">
        <div className="radio-expanded-inner">
          <div className="radio-expanded">
            {renderFmControls ? renderFmControls(expanded) : (selected && (
              <button type="button" className="radio-ticker" aria-label={`Next broadcast announcement. ${selected.text}`}
                onClick={event => {
                  advance();
                  if (event.detail > 0) event.currentTarget.blur();
                }}>
                {view.previous && <span key={`out-${view.revision}`} className="radio-ticker-outgoing" aria-hidden="true"
                  data-latest={view.previous.broadcastId === latestId}>{view.previous.text}</span>}
                <span key={`in-${view.revision}`} className="radio-ticker-incoming" data-latest={selected.broadcastId === latestId}>{selected.text}</span>
              </button>
            ))}
            <div className="radio-volume-row">
              <button type="button" className="radio-mute" aria-label={level === 0 ? 'Unmute radio' : 'Mute radio'}
                aria-pressed={level === 0} onClick={event => {
                  changeVolume(level === 0 ? lastAudibleLevel.current : 0);
                  if (event.detail > 0) event.currentTarget.blur();
                }}>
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
          </div>
        </div>
      </div>
    </aside>
  );
}
