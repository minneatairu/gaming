'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { readPreferences, volume } from '../../public/episode-one/preferences';
import { createRestitutionPaGraph, getRestitutionPaBridge } from '../../public/episode-one/restitution-pa-audio';
import { createRadioTone, TUNE_IN_SECONDS } from '../../public/episode-one/radio-tone';

interface AudioAnalyserGraph {
  ctx: AudioContext;
  source: MediaElementAudioSourceNode;
  analyser: AnalyserNode;
  paGraph?: ReturnType<typeof createRestitutionPaGraph> | null;
  tone?: ReturnType<typeof createRadioTone>;
}

export interface UseAuctioneerOptions {
  enableOutdoorPa?: boolean;
  onBroadcast?: (id: string) => void;
}

// Each HTMLAudioElement can only be bound to one MediaElementAudioSourceNode in its lifetime.
const elementContexts = new WeakMap<HTMLAudioElement, AudioContext>();
const elementGraphs = new WeakMap<HTMLAudioElement, AudioAnalyserGraph>();
// Reuse already-fetched auctioneer recordings (e.g. when resuming after NEPA power returns).
const clipBlobCache = new Map<string, Blob>();
const pendingFmClips = new Map<string, Promise<Blob>>();

export function hasCachedFmClip(id: string): boolean { return clipBlobCache.has(`fm:${id}`); }

export async function cacheFmClip(id: string): Promise<boolean> {
  const key = `fm:${id}`;
  if (clipBlobCache.has(key)) return true;
  let pending = pendingFmClips.get(key);
  if (!pending) {
    pending = fetch('/api/restitution-fm-speech', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id }),
    }).then(response => {
      if (!response.ok) throw new Error('FM speech unavailable');
      return response.blob();
    }).then(blob => { clipBlobCache.set(key, blob); return blob; });
    pendingFmClips.set(key, pending);
    void pending.finally(() => pendingFmClips.delete(key)).catch(() => {});
  }
  try { await pending; return true; } catch { return false; }
}

function getAudioContextConstructor(): typeof AudioContext | null {
  if (typeof window === 'undefined') return null;
  const win = window as Window & { webkitAudioContext?: typeof AudioContext };
  return window.AudioContext || win.webkitAudioContext || null;
}

// Create and resume the AudioContext synchronously inside the user's click gesture
// (before awaiting the audio fetch) so autoplay policies never leave it suspended.
function primeAudioContext(audio: HTMLAudioElement): AudioContext | null {
  let ctx = elementContexts.get(audio);
  if (!ctx) {
    const AudioCtx = getAudioContextConstructor();
    if (!AudioCtx) return null;
    try {
      ctx = new AudioCtx();
      elementContexts.set(audio, ctx);
    } catch {
      return null;
    }
  }
  if (ctx.state === 'suspended') {
    void ctx.resume().catch(() => {});
  }
  return ctx;
}

function resumeWithTimeout(ctx: AudioContext, timeoutMs = 150): Promise<void> {
  if (ctx.state !== 'suspended') return Promise.resolve();
  return Promise.race([
    ctx.resume().catch(() => {}),
    new Promise<void>(resolve => {
      if (typeof window !== 'undefined') window.setTimeout(resolve, timeoutMs);
      else setTimeout(resolve, timeoutMs);
    }),
  ]);
}

function syncRadioTone(tone: NonNullable<ReturnType<typeof createRadioTone>>, audio: HTMLAudioElement) {
  const preferences = readPreferences();
  const level = volume(preferences, 'auctioneer');
  tone.setLevel(level, audio.volume);
  tone.setEnabled(preferences.oldRadio);
}

function ensureAudioGraph(
  audio: HTMLAudioElement,
  ctx: AudioContext | null,
  enableOutdoorPa = false,
): AudioAnalyserGraph | null {
  const existing = elementGraphs.get(audio);
  if (existing) {
    if (existing.ctx.state === 'suspended') {
      void existing.ctx.resume().catch(() => {});
    }
    return existing;
  }
  // Never hijack <audio> with createMediaElementSource unless the AudioContext is actually running;
  // attaching to a suspended context permanently silences the HTMLAudioElement.
  if (!ctx || ctx.state !== 'running') return null;
  try {
    const source = ctx.createMediaElementSource(audio);
    const analyser = ctx.createAnalyser();
    analyser.fftSize = 256;
    analyser.smoothingTimeConstant = 0.68;
    analyser.minDecibels = -82;
    analyser.maxDecibels = -18;
    source.connect(analyser);
    let paGraph: ReturnType<typeof createRestitutionPaGraph> | null = null;
    let tone: ReturnType<typeof createRadioTone> = null;
    if (enableOutdoorPa) {
      tone = createRadioTone(ctx);
      if (tone) {
        const radio = tone;
        audio.addEventListener('playing', () => radio.start());
        // A finished clip pauses too; only that case gets the sign-off static.
        audio.addEventListener('pause', () => radio.stop({ signOff: audio.ended }));
        // Unloading a clip can swallow its pause event.
        audio.addEventListener('emptied', () => radio.stop());
        syncRadioTone(radio, audio);
      }
      paGraph = createRestitutionPaGraph(ctx, source, analyser, tone);
    } else {
      analyser.connect(ctx.destination);
    }
    const graph: AudioAnalyserGraph = { ctx, source, analyser, paGraph, tone };
    elementGraphs.set(audio, graph);
    return graph;
  } catch {
    return null;
  }
}

export function useAuctioneer(onEnd?: () => void, options?: UseAuctioneerOptions) {
  const enableOutdoorPa = Boolean(options?.enableOutdoorPa);
  const player = useRef<HTMLAudioElement>(null);
  const current = useRef<AbortController | null>(null);
  const tutorialLocked = useRef(false);
  const activeId = useRef('');
  const replayAudio = useRef<{ id: string; time: number } | null>(null);
  const replayWasActive = useRef(false);
  const [active, setActive] = useState('');
  const [captions, setCaptions] = useState(true);
  const [playing, setPlaying] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string>();
  const [analyser, setAnalyser] = useState<AnalyserNode | null>(null);
  const [muted, setMuted] = useState(false);

  useEffect(() => () => current.current?.abort(), []);

  useEffect(() => {
    if (!enableOutdoorPa) return;
    // FM announcements start on a timer. Unlock their audio context during a
    // gameplay gesture, before the asynchronous speech request begins.
    const unlock = () => {
      if (!player.current) return;
      primeAudioContext(player.current);
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('keydown', unlock);
    };
    window.addEventListener('pointerdown', unlock);
    window.addEventListener('keydown', unlock);
    return () => {
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('keydown', unlock);
    };
  }, [enableOutdoorPa]);

  useEffect(() => {
    if (!enableOutdoorPa) return;
    // The station's background static starts with gameplay, before any announcement.
    const listeners = getRestitutionPaBridge().listeners as Set<(state: { active: boolean }) => void>;
    const openStation = (state: { active: boolean }) => {
      const audio = player.current;
      const ctx = audio && elementContexts.get(audio);
      if (!state.active || !audio || ctx?.state !== 'running') return;
      listeners.delete(openStation);
      ensureAudioGraph(audio, ctx, true);
    };
    listeners.add(openStation);
    return () => { listeners.delete(openStation); };
  }, [enableOutdoorPa]);

  useEffect(() => {
    function syncPreferences() {
      const preferences = readPreferences();
      const level = volume(preferences, 'auctioneer');
      setCaptions(preferences.captions);
      setMuted(level <= 0);
      if (player.current) {
        player.current.muted = level <= 0;
        player.current.volume = level;
        const tone = elementGraphs.get(player.current)?.tone;
        if (tone) syncRadioTone(tone, player.current);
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

  const stop = useCallback((force = false) => {
    if (tutorialLocked.current && !force) return;
    tutorialLocked.current = false;
    current.current?.abort();
    current.current = null;
    setLoading(false);
    setPlaying(false);
    setActive('');
    activeId.current = '';
    setError(undefined);
  }, []);

  useEffect(() => {
    if (!enableOutdoorPa) return;
    const handleTutorialChange = (event: Event) => {
      const detail = (event as CustomEvent<{ active: boolean; stage: number; replaying: boolean; suspended?: boolean; missionReady?: boolean }>).detail;
      if (detail?.active && detail.replaying && !replayWasActive.current) {
        const audio = player.current;
        replayAudio.current = activeId.current && audio && !audio.paused
          ? { id: activeId.current, time: audio.currentTime || 0 } : null;
        replayWasActive.current = true;
      }
      // Inactive handoff/refresh notifications must not stop an ordinary auction.
      if (detail?.active || detail?.suspended || tutorialLocked.current) {
        if (!detail?.active || detail.stage !== 2 || !tutorialLocked.current) stop(true);
      }
      if (!detail?.active && !detail?.suspended && replayWasActive.current) {
        replayWasActive.current = false;
        const saved = replayAudio.current; replayAudio.current = null;
        if (saved) void read(saved.id, { resumeAt: saved.time });
      }
    };
    const stopTutorial = () => stop(true);
    window.addEventListener('venus-tutorial-change', handleTutorialChange);
    window.addEventListener('venus-tutorial-announcement-stop', stopTutorial);
    return () => { window.removeEventListener('venus-tutorial-change', handleTutorialChange); window.removeEventListener('venus-tutorial-announcement-stop', stopTutorial); };
  }, [enableOutdoorPa, stop]);

  async function read(id: string, request: { tutorial?: boolean; resumeAt?: number; fm?: boolean; replay?: boolean; onStart?: () => void; onEnd?: () => void; onError?: () => void; canPlay?: () => boolean } = {}) {
    const root = document.querySelector('.episode-one');
    const inTutorial = enableOutdoorPa && (root?.getAttribute('data-tutorial-active') === 'true' || root?.getAttribute('data-mission-suspended') === 'true');
    if (enableOutdoorPa && root?.matches('[data-chapter-two-intro], [data-chapter-hud-reveal]') && !request.tutorial) {
      request.onError?.(); return;
    }
    if (tutorialLocked.current && !request.tutorial) { request.onError?.(); return; }
    if (request.tutorial && (root?.getAttribute('data-tutorial-active') !== 'true' || root?.getAttribute('data-tutorial-stage') !== '2' || root?.getAttribute('data-tutorial-bronze') !== id)) return;
    // FM's first bronze call follows the briefing, while the gameplay tutorial
    // is still active. Ordinary auction reads remain gated by the tutorial.
    if (inTutorial && !request.tutorial && !request.fm) return;
    stop(true);
    tutorialLocked.current = Boolean(request.tutorial);
    const audio = player.current;
    if (!audio || (id === active && !request.tutorial && !request.replay && request.resumeAt === undefined)) {
      tutorialLocked.current = false;
      request.onError?.();
      return;
    }
    // Unlock Web Audio synchronously while still inside the click gesture.
    const ctx = primeAudioContext(audio);
    const controller = new AbortController();
    current.current = controller;
    const { signal } = controller;
    setActive(id);
    activeId.current = id;
    setLoading(true);
    function fail(message: string) {
      if (signal.aborted) return;
      stop(true);
      setError(message);
      request.onError?.();
    }
    try {
      const cacheId = request.fm ? `fm:${id}` : id;
      let clip = clipBlobCache.get(cacheId);
      if (request.replay && !clip) return fail('This announcement is not cached for replay.');
      if (!clip) {
        const response = request.fm
          ? await fetch('/api/restitution-fm-speech', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id }), signal })
          : await fetch('/api/auctioneer?id=' + encodeURIComponent(id), { method: 'POST', signal });
        if (response.status === 503) return fail('The Restitution FM voice has not been configured yet.');
        if (!response.ok) throw new Error();
        clip = await response.blob();
        if (signal.aborted) return;
        clipBlobCache.set(cacheId, clip);
      }
      if (signal.aborted) return;
      const url = URL.createObjectURL(clip);
      signal.addEventListener('abort', () => {
        audio.pause();
        audio.removeAttribute('src');
        audio.load();
        URL.revokeObjectURL(url);
      }, { once: true });
      audio.addEventListener('ended', () => {
        if (signal.aborted) return;
        if (!request.replay) options?.onBroadcast?.(id);
        stop(true);
        request.onEnd?.();
        onEnd?.();
      }, { signal });
      audio.addEventListener('error', () => fail('Unable to play this recording.'), { signal });
      const preferences = readPreferences();
      const level = volume(preferences, 'auctioneer');
      audio.muted = level <= 0;
      audio.volume = level;
      setMuted(level <= 0);
      setCaptions(preferences.captions);
      if (ctx) {
        await resumeWithTimeout(ctx);
      }
      if (signal.aborted) return;
      const graph = ensureAudioGraph(audio, ctx, enableOutdoorPa);
      if (graph) {
        setAnalyser(graph.analyser);
      }
      if (request.resumeAt !== undefined) audio.addEventListener('loadedmetadata', () => {
        audio.currentTime = Math.min(request.resumeAt || 0, Number.isFinite(audio.duration) ? audio.duration : Infinity);
      }, { once: true, signal });
      audio.src = url;
      // Hold the broadcast while the game is paused or the power is out.
      const airtime = async () => {
        if (!request.fm || !request.canPlay || request.canPlay()) return;
        await new Promise<void>(resolve => {
          const resume = () => window.setTimeout(() => {
            if (request.canPlay?.()) { cleanup(); resolve(); }
          }, 0);
          const cleanup = () => {
            window.removeEventListener('venus-resume', resume);
            window.removeEventListener('venus-info-modal-close', resume);
            window.removeEventListener('venus-power-change', resume);
          };
          window.addEventListener('venus-resume', resume);
          window.addEventListener('venus-info-modal-close', resume);
          window.addEventListener('venus-power-change', resume);
          signal.addEventListener('abort', () => { cleanup(); resolve(); }, { once: true });
        });
      };
      await airtime();
      if (signal.aborted) return;
      if (graph?.tone?.enabled && level > 0) {
        // Let the connection static land before the first word instead of over it.
        graph.tone.tuneIn();
        await new Promise(resolve => window.setTimeout(resolve, TUNE_IN_SECONDS * 1000));
        if (signal.aborted) return;
        await airtime();
      }
      if (signal.aborted) return;
      await audio.play();
      if (!signal.aborted) { request.onStart?.(); setLoading(false); }
    } catch {
      fail('Unable to read this item. Please try again.');
    }
  }

  return { player, setPlaying, playing, active, captions, loading, error, read, stop, analyser, muted };
}

