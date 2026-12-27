'use client';

import { createContext, useContext } from 'react';
import { formatUsername, readStoredUsername } from './username';

export const PlayerUsernameContext = createContext<string | null>(null);

export function usePlayerUsername(): string | null {
  const contextUsername = useContext(PlayerUsernameContext);
  const raw = contextUsername ?? readStoredUsername();
  if (!raw) return null;
  return formatUsername(raw) || raw;
}

export function EpisodePlayerUsername() {
  const displayName = usePlayerUsername();
  if (!displayName) return null;
  return (
    <p
      id="episode-player-username"
      className="episode-player-username"
      title={displayName}
      aria-label={`Player username ${displayName}`}
    >
      {displayName}
    </p>
  );
}

export function PlayerProfileUsernameRow() {
  const displayName = usePlayerUsername();
  if (!displayName) return null;
  return (
    <div>
      <dt>Player</dt>
      <dd id="venus-player-username" title={displayName}>
        {displayName}
      </dd>
    </div>
  );
}
