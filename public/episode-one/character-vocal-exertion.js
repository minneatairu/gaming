// Short voiced exertions synthesized on demand through the game's audio graph.
// No recordings are fetched, decoded, or played.
const VOICES = Object.freeze({
  jump: { duration: 0.23, pitch: [135, 175, 145], formants: [520, 1050, 2450], breath: 0.12 },
  landing: { duration: 0.27, pitch: [145, 112, 95], formants: [680, 1180, 2500], breath: 0.22 },
  sit: { duration: 0.34, pitch: [120, 106, 100], formants: [560, 1120, 2350], breath: 0.28 },
  stand: { duration: 0.29, pitch: [108, 135, 120], formants: [620, 1200, 2550], breath: 0.18 },
});

export const VENUS_VOCAL_ACTIONS = Object.freeze(Object.keys(VOICES));

const clamp = (value, minimum, maximum) => Math.min(maximum, Math.max(minimum, value));

/** Generate a low, breathy vowel-like vocalization for one movement. */
export function synthesizeVocalBuffer(context, action, random = Math.random) {
  const voice = VOICES[action];
  if (!voice) return null;
  const rate = context.sampleRate;
  const length = Math.ceil(rate * voice.duration);
  const buffer = context.createBuffer(1, length, rate);
  const data = buffer.getChannelData(0);
  const pitchFactor = 0.97 + random() * 0.06;
  const formantShift = 0.96 + random() * 0.08;
  const harmonicWeights = Array.from({ length: 27 }, (_, index) => {
    const harmonic = index + 1;
    const frequency = harmonic * voice.pitch[1];
    const resonance = voice.formants.reduce((sum, formant, band) => {
      const width = [170, 260, 390][band];
      return sum + [1, 0.72, 0.42][band] * Math.exp(-0.5 * ((frequency - formant * formantShift) / width) ** 2);
    }, 0);
    return resonance / Math.sqrt(harmonic);
  });
  let phase = 0;
  let breath = 0;
  for (let frame = 0; frame < length; frame++) {
    const progress = frame / length;
    const contour = progress < 0.5
      ? voice.pitch[0] + (voice.pitch[1] - voice.pitch[0]) * progress * 2
      : voice.pitch[1] + (voice.pitch[2] - voice.pitch[1]) * (progress - 0.5) * 2;
    phase += 2 * Math.PI * contour * pitchFactor / rate;
    const attack = Math.min(1, progress * voice.duration / 0.025);
    const release = Math.min(1, (1 - progress) * voice.duration / 0.075);
    const envelope = attack * release * (0.72 + 0.28 * Math.sin(Math.PI * progress));
    let voiced = 0;
    for (let harmonic = 1; harmonic <= harmonicWeights.length; harmonic++) {
      voiced += Math.sin(phase * harmonic) * harmonicWeights[harmonic - 1];
    }
    breath += ((random() * 2 - 1) - breath) * 0.28;
    data[frame] = clamp(envelope * (voiced * 0.16 + breath * voice.breath), -0.85, 0.85);
  }
  return buffer;
}

export function createCharacterVocalExertion({
  getContext = () => null,
  getOutput = () => null,
  random = Math.random,
  getVolume = () => 1,
  now = () => performance.now(),
} = {}) {
  const lastPlayedAt = new Map();
  let active = null;
  let activeGain = null;
  let volumeFactor = 1;
  let disposed = false;

  function stop() {
    if (active) {
      try { active.stop(); } catch {}
      active.disconnect();
      active = null;
    }
    activeGain?.disconnect();
    activeGain = null;
  }

  function syncVolume() {
    if (activeGain) activeGain.gain.value = clamp(getVolume() * volumeFactor, 0, 1);
  }

  function play(action) {
    if (disposed || !VOICES[action]) return null;
    const context = getContext();
    const output = getOutput();
    if (context?.state !== 'running' || !output) return null;
    const time = now();
    if (time - (lastPlayedAt.get(action) ?? -Infinity) < 180) return null;
    lastPlayedAt.set(action, time);
    stop();
    const buffer = synthesizeVocalBuffer(context, action, random);
    const source = context.createBufferSource();
    const gain = context.createGain();
    volumeFactor = 0.9 + random() * 0.2;
    gain.gain.value = clamp(getVolume() * volumeFactor, 0, 1);
    source.buffer = buffer;
    source.connect(gain);
    gain.connect(output);
    source.onended = () => {
      source.disconnect();
      gain.disconnect();
      if (active === source) { active = null; activeGain = null; }
    };
    active = source;
    activeGain = gain;
    source.start();
    return action;
  }

  function dispose() { disposed = true; stop(); }

  return { play, stop, syncVolume, dispose };
}
