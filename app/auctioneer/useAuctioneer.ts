'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { readPreferences, volume } from '../../public/episode-one/preferences';

interface AudioAnalyserGraph {
  ctx: AudioContext;
  source: MediaElementAudioSourceNode;
  analyser: AnalyserNode;
}

// Each HTMLAudioElement can only be bound to one MediaElementAudioSourceNode in its lifetime.
const elementGraphs = new WeakMap<HTMLAudioElement, AudioAnalyserGraph>();

function getAudioContextConstructor(): typeof AudioContext | null {
  if (typeof window === 'undefined') return null;
  const win = window as Window & { webkitAudioContext?: typeof AudioContext };
  return window.AudioContext || win.webkitAudioContext || null;
}

function ensureAudioGraph(audio: HTMLAudioElement): AudioAnalyserGraph | null {
  const existing = elementGraphs.get(audio);
  if (existing) return existing;
  const AudioCtx = getAudioContextConstructor();
  if (!AudioCtx) return null;
  try {
    const ctx = new AudioCtx();
    const source = ctx.createMediaElementSource(audio);
    const analyser = ctx.createAnalyser();
    analyser.fftSize = 256;
    analyser.smoothingTimeConstant = 0.68;
    analyser.minDecibels = -82;
    analyser.maxDecibels = -18;
    source.connect(analyser);
    analyser.connect(ctx.destination);
    const graph: AudioAnalyserGraph = { ctx, source, analyser };
    elementGraphs.set(audio, graph);
    return graph;
  } catch {
    return null;
  }
}

export function useAuctioneer(onEnd?: () => void) {
  const player = useRef<HTMLAudioElement>(null);
  const current = useRef<AbortController | null>(null);
  const [active, setActive] = useState('');
  const [captions, setCaptions] = useState(true);
  const [playing, setPlaying] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string>();
  const [analyser, setAnalyser] = useState<AnalyserNode | null>(null);
  const [muted, setMuted] = useState(false);

  useEffect(() => () => current.current?.abort(), []);

  useEffect(() => {
    function syncPreferences() {
      const preferences = readPreferences();
      const level = volume(preferences, 'auctioneer');
      setCaptions(preferences.captions);
      setMuted(level <= 0);
      if (player.current) {
        player.current.volume = level;
      }
    }
    syncPreferences();
    window.addEventListener('venus-audio-settings', syncPreferences);
    window.addEventListener('storage', syncPreferences);
    return () => {
      window.removeEventListener('venus-audio-settings', syncPreferences);
      window.removeEventListener('storage', syncPreferences);
    };
  }, []);

  const stop = useCallback(() => {
    current.current?.abort();
    current.current = null;
    setLoading(false);
    setPlaying(false);
    setActive('');
    setError(undefined);
  }, []);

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
      const level = volume(preferences, 'auctioneer');
      audio.volume = level;
      setMuted(level <= 0);
      setCaptions(preferences.captions);
      const graph = ensureAudioGraph(audio);
      if (graph) {
        setAnalyser(graph.analyser);
        if (graph.ctx.state === 'suspended') {
          await graph.ctx.resume().catch(() => {});
        }
      }
      audio.src = url;
      await audio.play();
      if (!signal.aborted) setLoading(false);
    } catch {
      fail('Unable to read this item. Please try again.');
    }
  }

  return { player, setPlaying, playing, active, captions, loading, error, read, stop, analyser, muted };
}

