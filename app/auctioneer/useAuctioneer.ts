'use client';

import { useEffect, useRef, useState } from 'react';
import { readPreferences, volume } from '../../public/episode-one/preferences';

export function useAuctioneer(onEnd?: () => void) {
  const player = useRef<HTMLAudioElement>(null);
  const current = useRef<AbortController | null>(null);
  const [active, setActive] = useState('');
  const [captions, setCaptions] = useState(true);
  const [playing, setPlaying] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string>();

  useEffect(() => () => current.current?.abort(), []);

  function stop() {
    current.current?.abort();
    current.current = null;
    setLoading(false);
    setPlaying(false);
    setActive('');
    setError(undefined);
  }

  async function read(id: string) {
    stop();
    const audio = player.current;
    if (!audio || id === active) return;
    const controller = new AbortController();
    current.current = controller;
    const { signal } = controller;
    setActive(id);
    setLoading(true);
    function fail(message: string) {
      if (signal.aborted) return;
      stop();
      setError(message);
    }
    try {
      const response = await fetch('/api/auctioneer?id=' + encodeURIComponent(id), { method: 'POST', signal });
      if (response.status === 503) return fail('The auctioneer voice has not been configured yet.');
      if (!response.ok) throw new Error();
      const clip = await response.blob();
      if (signal.aborted) return;
      const url = URL.createObjectURL(clip);
      signal.addEventListener('abort', () => {
        audio.pause();
        audio.removeAttribute('src');
        URL.revokeObjectURL(url);
      }, { once: true });
      audio.addEventListener('ended', () => {
        stop();
        onEnd?.();
      }, { signal });
      audio.addEventListener('error', () => fail('Unable to play this recording.'), { signal });
      const preferences = readPreferences();
      audio.volume = volume(preferences, 'auctioneer');
      setCaptions(preferences.captions);
      audio.src = url;
      await audio.play();
      if (!signal.aborted) setLoading(false);
    } catch {
      fail('Unable to read this item. Please try again.');
    }
  }

  return { player, setPlaying, playing, active, captions, loading, error, read, stop };
}
