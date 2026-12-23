'use client';

import { createContext, useContext } from 'react';

export const PlayerUsernameContext = createContext<string | null>(null);

export function usePlayerUsername(): string | null {
  return useContext(PlayerUsernameContext);
}

export function EpisodePlayerUsername() {
  const username = usePlayerUsername();
  if (!username) return null;
  const displayName = username
    .split('_')
    .map(part => (part ? part[0].toUpperCase() + part.slice(1).toLowerCase() : part))
    .join('_');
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
