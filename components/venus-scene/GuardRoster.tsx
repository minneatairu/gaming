type Guard = { name: string; type: string };

export default function GuardRoster({ guards }: { guards: readonly Guard[] }) {
  return (
    <div id="roster-list" aria-label="Guard roster" aria-hidden="true">
      {guards.map((guard) => (
        <button type="button" className={`roster-item ${guard.type}`} key={guard.name} data-visible="false">
          <span className="roster-name">{guard.name}</span>
          <span className="roster-visibility" aria-hidden="true">
            <svg className="lucide lucide-eye roster-eye" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
              <path d="M2.062 12.348a1 1 0 0 1 0-.696 10.75 10.75 0 0 1 19.876 0 1 1 0 0 1 0 .696 10.75 10.75 0 0 1-19.876 0" />
              <circle cx="12" cy="12" r="3" />
            </svg>
            <svg className="lucide lucide-eye-off roster-eye-off" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
              <path d="m2 2 20 20M10.733 5.076a10.75 10.75 0 0 1 11.205 6.575 1 1 0 0 1 0 .696 10.75 10.75 0 0 1-1.444 2.49M14.084 14.158a3 3 0 0 1-4.242-4.242M6.71 6.71a10.75 10.75 0 0 0-4.648 4.942 1 1 0 0 0 0 .696 10.75 10.75 0 0 0 16.228 4.942" />
            </svg>
          </span>
        </button>
      ))}
      <button id="idia-roster-item" type="button" className="roster-item" data-visible="false" disabled>
        <span className="roster-name">Venus</span>
      </button>
    </div>
  );
}
