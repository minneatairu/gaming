import { readPreferences, volume } from '../../public/episode-one/preferences';

let sharedCtx: AudioContext | null = null;

function getAudioContext(): { ctx: AudioContext; level: number } | null {
  if (typeof window === 'undefined') return null;
  const level = volume(readPreferences(), 'effects');
  if (!level) return null;
  const AudioCtx = window.AudioContext || (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx) return null;
  try {
    sharedCtx ??= new AudioCtx();
    if (sharedCtx.state === 'suspended') {
      void sharedCtx.resume().catch(() => {});
    }
    if (sharedCtx.state !== 'running') return null;
    return { ctx: sharedCtx, level };
  } catch {
    return null;
  }
}

/**
 * Plays a crisp, tactile mechanical register click that rises gently with progress (0..1)
 * as the fund screen money counter rolls up.
 */
export function playMoneyCounterTick(progress = 0): void {
  const audio = getAudioContext();
  if (!audio) return;
  const { ctx, level } = audio;
  const t = Math.max(0, Math.min(1, progress));
  const now = ctx.currentTime;

  try {
    // Crisp pitched register click
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    const baseFreq = 680 + t * 540;
    osc.frequency.setValueAtTime(baseFreq, now);
    osc.frequency.exponentialRampToValueAtTime(baseFreq * 1.28, now + 0.028);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.068 * level, now + 0.003);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.042);

    osc.connect(gain).connect(ctx.destination);
    osc.onended = () => {
      try { osc.disconnect(); gain.disconnect(); } catch {}
    };
    osc.start(now);
    osc.stop(now + 0.045);

    // Subtle coin shimmer overtone
    const overtone = ctx.createOscillator();
    const overtoneGain = ctx.createGain();
    overtone.type = 'sine';
    overtone.frequency.setValueAtTime(baseFreq * 2.5, now);
    overtoneGain.gain.setValueAtTime(0.0001, now);
    overtoneGain.gain.linearRampToValueAtTime(0.022 * level, now + 0.002);
    overtoneGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.028);
    overtone.connect(overtoneGain).connect(ctx.destination);
    overtone.onended = () => {
      try { overtone.disconnect(); overtoneGain.disconnect(); } catch {}
    };
    overtone.start(now);
    overtone.stop(now + 0.032);
  } catch {}
}

/**
 * Plays a bright cash-register completion chime when the counter hits its target.
 */
export function playMoneyCounterComplete(): void {
  const audio = getAudioContext();
  if (!audio) return;
  const { ctx, level } = audio;
  const now = ctx.currentTime;
  const notes = [1046.5, 1318.5, 1567.98, 2093.0];

  try {
    notes.forEach((freq, index) => {
      const start = now + index * 0.045;
      const dur = index === notes.length - 1 ? 0.34 : 0.16;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.linearRampToValueAtTime((index === notes.length - 1 ? 0.09 : 0.055) * level, start + 0.008);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + dur);
      osc.connect(gain).connect(ctx.destination);
      osc.onended = () => {
        try { osc.disconnect(); gain.disconnect(); } catch {}
      };
      osc.start(start);
      osc.stop(start + dur + 0.01);
    });
  } catch {}
}
