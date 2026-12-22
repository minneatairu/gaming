'use client';

import { createContext, useContext } from 'react';

export const PlayerUsernameContext = createContext<string | null>(null);

export function usePlayerUsername(): string | null {
  return useContext(PlayerUsernameContext);
}

export function EpisodePlayerUsername() {
  const username = usePlayerUsername();
  if (!username) return null;
  return (
    <p
      id="episode-player-username"
      className="episode-player-username"
      title={username}
      aria-label={`Player username ${username}`}
    >
      {username}
    </p>
  );
}
