export interface PowerupMeta {
  key: 'walker' | 'mother' | 'odeshi';
  title: string;
  description: string;
  unlockRequirement: string;
  milestone?: number;
  hotkey: string;
  gamepadKey: string;
  image?: string;
}

export const POWERUPS: PowerupMeta[] = [
  {
    key: 'walker',
    title: 'The Giant',
    description: 'Skip over CUPIDs.',
    unlockRequirement: 'Walk 100 m along Igùn Street',
    milestone: 100,
    hotkey: '1',
    gamepadKey: 'LB',
    image: '/idiab3.png',
  },
  {
    key: 'mother',
    title: 'The Chameleon',
    description: 'Blend in with CUPIDs.',
    unlockRequirement: 'Walk 300 m along Igùn Street',
    milestone: 300,
    hotkey: '2',
    gamepadKey: 'RB',
    image: '/mothercupid.png',
  },
  {
    key: 'odeshi',
    title: 'The Invisible',
    description: 'Hide in plain sight.',
    unlockRequirement: 'Locked',
    hotkey: '3',
    gamepadKey: 'Y',
  },
];

export default function PowerupsHud() {
  return (
    <div
      id="powerups-hud" data-tutorial-hud="powerups"
      role="toolbar"
      aria-label="Power-ups"
      aria-orientation="vertical"
    >
      {POWERUPS.map(powerup => {
        const tooltipId = `powerup-tooltip-${powerup.key}`;
        return (
          <div key={powerup.key} className="powerup-slot-wrap" data-state="locked">
            <span
              className="powerup-input-hint"
              data-powerup-input=""
              aria-hidden="true"
            >
              {powerup.hotkey}
            </span>
            <button
              type="button"
              className="powerup-slot"
              data-powerup={powerup.key}
              data-state="locked"
              data-hotkey={powerup.hotkey}
              data-gamepad-key={powerup.gamepadKey}
              aria-label={`${powerup.title} — Locked`}
              aria-describedby={tooltipId}
              aria-pressed="false"
              aria-disabled="true"
              aria-keyshortcuts={powerup.hotkey}
            >
              <svg className="powerup-ring" viewBox="0 0 44 44" aria-hidden="true">
                <circle className="powerup-ring-track" cx="22" cy="22" r="20" />
                <circle className="powerup-ring-fill" cx="22" cy="22" r="20" />
              </svg>
              <span className="powerup-icon" aria-hidden="true">
                {powerup.image ? (
                  /* eslint-disable-next-line @next/next/no-img-element */
                  <img src={powerup.image} alt="" draggable={false} />
                ) : (
                  <span className="powerup-fabric" />
                )}
              </span>
              <span className="powerup-lock-icon" aria-hidden="true">
                <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
                  <rect x="3.5" y="7.5" width="9" height="6.5" rx="1.5" />
                  <path d="M5.5 7.5V5.3a2.5 2.5 0 0 1 5 0v2.2" />
                </svg>
              </span>
              <span className="powerup-state-dot" aria-hidden="true" />
              <span className="powerup-timer" data-powerup-timer="" hidden />
            </button>
            <div id={tooltipId} className="powerup-tooltip" role="tooltip">
              <div className="powerup-tooltip-head">
                <span className="powerup-tooltip-name">{powerup.title}</span>
                <kbd className="powerup-tooltip-key" data-powerup-tooltip-key="">{powerup.hotkey}</kbd>
              </div>
              <p className="powerup-tooltip-desc">{powerup.description}</p>
              <p className="powerup-tooltip-status" data-powerup-status="">
                {powerup.unlockRequirement}
              </p>
            </div>
          </div>
        );
      })}
    </div>
  );
}
