export const RADIO_BAR_COUNT = 18;
export const RESTING_BAR_SCALE = 0.08;

const SILENCE_RMS_FLOOR = 0.008;
const SETTLE_THRESHOLD = 0.004;
const ATTACK_TAU_SEC = 0.038;
const RELEASE_TAU_SEC = 0.115;

// Precomputed symmetric vocal-band frequency boundaries (140 Hz to 3.6 kHz)
// mapped logarithmically so vowels, vocal fundamentals, and speech cadence
// drive each vertical bar directly from the AnalyserNode spectrum.
const MIN_VOCAL_HZ = 140;
const MAX_VOCAL_HZ = 3600;

export function computeSpeechRms(timeBins: Uint8Array): number {
  if (!timeBins.length) return 0;
  let sumSq = 0;
  for (let i = 0; i < timeBins.length; i++) {
    const centered = (timeBins[i] - 128) / 128;
    sumSq += centered * centered;
  }
  return Math.sqrt(sumSq / timeBins.length);
}

/**
 * Samples real AnalyserNode frequency and time-domain buffers into normalized
 * bar heights in [0, 1]. Returns all zeros when the voice is silent or paused
 * between words so the waveform settles to a flat resting line with zero fake motion.
 */
export function sampleVocalBars(
  freqBins: Uint8Array,
  timeBins: Uint8Array,
  barCount = RADIO_BAR_COUNT,
  sampleRate = 48000,
  fftSize = 256,
): number[] {
  const levels = new Array<number>(barCount).fill(0);
  if (!freqBins.length || !timeBins.length || barCount <= 0) return levels;

  const rms = computeSpeechRms(timeBins);
  if (rms < SILENCE_RMS_FLOOR) return levels;

  // Speech envelope: smooth boost for natural conversational dynamic range
  const speechGain = Math.min(1, Math.pow((rms - SILENCE_RMS_FLOOR) / 0.16, 0.72));
  const hzPerBin = sampleRate / fftSize;
  const maxBinIndex = freqBins.length - 1;
  const half = Math.ceil(barCount / 2);

  for (let i = 0; i < barCount; i++) {
    // Fold outward from center so lower/mid vocal fundamentals anchor the core
    // while upper vocal formants and sibilants articulate the outer bars.
    const distFromCenter = Math.abs(i - (barCount - 1) / 2) / Math.max(1, half - 0.5);
    const bandStartT = Math.max(0, distFromCenter - 0.12);
    const bandEndT = Math.min(1, distFromCenter + 0.18);

    const lowHz = MIN_VOCAL_HZ * Math.pow(MAX_VOCAL_HZ / MIN_VOCAL_HZ, bandStartT);
    const highHz = MIN_VOCAL_HZ * Math.pow(MAX_VOCAL_HZ / MIN_VOCAL_HZ, bandEndT);

    // Offset slightly per side so left and right halves reflect adjacent real bins
    // rather than an artificial mirror copy.
    const sideBinOffset = i < half ? 0 : 1;
    const startBin = Math.max(1, Math.min(maxBinIndex, Math.floor(lowHz / hzPerBin) + sideBinOffset));
    const endBin = Math.max(startBin, Math.min(maxBinIndex, Math.ceil(highHz / hzPerBin) + sideBinOffset));

    let peak = 0;
    let avg = 0;
    const span = endBin - startBin + 1;
    for (let b = startBin; b <= endBin; b++) {
      const value = freqBins[b] / 255;
      avg += value;
      if (value > peak) peak = value;
    }
    avg /= span;

    const spectralEnergy = avg * 0.55 + peak * 0.45;
    // Slight natural speech taper toward the outer edges while preserving real spectral response
    const edgeWeight = 1 - distFromCenter * 0.22;
    const raw = spectralEnergy * speechGain * edgeWeight * 1.38;
    levels[i] = Math.max(0, Math.min(1, raw));
  }

  return levels;
}

/**
 * Integrates bar levels with fast vocal attack and smooth release decay.
 * Reports `settled: true` once all bars have returned to rest so rAF can suspend.
 */
export function stepBarLevels(
  current: number[],
  target: number[],
  active: boolean,
  dtSec: number,
  reducedMotion = false,
): { levels: number[]; settled: boolean } {
  const clampedDt = Math.max(0.001, Math.min(0.1, dtSec));
  const attackFactor = 1 - Math.exp(-clampedDt / (reducedMotion ? ATTACK_TAU_SEC * 2.4 : ATTACK_TAU_SEC));
  const releaseFactor = 1 - Math.exp(-clampedDt / (reducedMotion ? RELEASE_TAU_SEC * 1.8 : RELEASE_TAU_SEC));
  const amplitudeCap = reducedMotion ? 0.55 : 1;

  let settled = !active;
  const next = new Array<number>(current.length);

  for (let i = 0; i < current.length; i++) {
    const goal = active ? Math.min(amplitudeCap, target[i] ?? 0) : 0;
    const prev = current[i] ?? 0;
    const alpha = goal > prev ? attackFactor : releaseFactor;
    let value = prev + (goal - prev) * alpha;
    if (!active && value < SETTLE_THRESHOLD) {
      value = 0;
    }
    if (value >= SETTLE_THRESHOLD) {
      settled = false;
    }
    next[i] = value;
  }

  return { levels: next, settled };
}

export function barScaleForLevel(level: number): number {
  const clamped = Math.max(0, Math.min(1, level));
  return RESTING_BAR_SCALE + clamped * (1 - RESTING_BAR_SCALE);
}
