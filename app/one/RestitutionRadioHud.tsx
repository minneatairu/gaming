'use client';

export type RadioBroadcastState = 'speaking' | 'silent' | 'off-air';

export interface RestitutionRadioHudProps {
  analyser?: AnalyserNode | null;
  speaking: boolean;
  offAir: boolean;
  paused?: boolean;
}

export default function RestitutionRadioHud({
  speaking,
  offAir,
  paused = false,
}: RestitutionRadioHudProps) {
  const broadcastState: RadioBroadcastState = offAir ? 'off-air' : speaking && !paused ? 'speaking' : 'silent';
  // Transmission represents the powered station, including pauses between spoken lines.
  const transmitting = !offAir && !paused;

  return (
    <aside
      id="restitution-radio-hud" data-tutorial-hud="radio nepa"
      className="restitution-radio-hud"
      data-broadcast={broadcastState}
      data-transmitting={transmitting}
      aria-label={`Restitution FM, ${offAir ? 'off air due to power outage' : paused ? 'broadcast paused' : 'broadcasting'}`}
    >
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
      <span className="radio-wordmark" data-tutorial-hud="radio">RESTITUTION FM</span>
    </aside>
  );
}
