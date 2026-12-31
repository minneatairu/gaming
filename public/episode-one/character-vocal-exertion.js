const assetRoot = '/episode-one/venus-exertions/';

export const VENUS_VOCAL_SAMPLES = Object.freeze(Object.fromEntries(
  Object.entries({ jump: 7, landing: 8, sit: 5, stand: 4 }).map(([action, count]) => [
    action,
    Object.freeze(Array.from({ length: count }, (_, index) =>
      `${assetRoot}${action}_${String(index + 1).padStart(2, '0')}.mp3`)),
  ]),
));

/** Play only the supplied Venus recordings, keeping pitch unchanged as rate varies. */
export function createCharacterVocalExertion({
  groups = VENUS_VOCAL_SAMPLES,
  AudioCtor = globalThis.Audio,
  random = Math.random,
  getVolume = () => 1,
  now = () => performance.now(),
} = {}) {
  const clips = new Map();
  const lastSample = new Map();
  const lastPlayedAt = new Map();
  let active = null;
  let volumeFactor = 1;

  function clipFor(source) {
    let clip = clips.get(source);
    if (!clip) {
      clip = new AudioCtor(source);
      clip.preload = 'auto';
      if ('preservesPitch' in clip) clip.preservesPitch = true;
      clips.set(source, clip);
    }
    return clip;
  }

  function syncVolume() {
    if (active) active.volume = Math.min(1, Math.max(0, getVolume() * volumeFactor));
  }

  function play(action) {
    const samples = groups[action];
    if (!samples?.length || !AudioCtor) return null;
    const time = now();
    if (time - (lastPlayedAt.get(action) ?? -Infinity) < 180) return null;
    lastPlayedAt.set(action, time);
    let index = Math.min(samples.length - 1, Math.floor(random() * samples.length));
    if (samples.length > 1 && index === lastSample.get(action)) {
      index = (index + 1 + Math.floor(random() * (samples.length - 1))) % samples.length;
    }
    lastSample.set(action, index);
    if (active) {
      active.pause();
      active.currentTime = 0;
    }
    active = clipFor(samples[index]);
    active.currentTime = 0;
    volumeFactor = 0.9 + random() * 0.2;
    active.volume = Math.min(1, Math.max(0, getVolume() * volumeFactor));
    active.playbackRate = 0.97 + random() * 0.06;
    void active.play().catch(() => {});
    return samples[index];
  }

  function stop() {
    if (!active) return;
    active.pause();
    active.currentTime = 0;
    active = null;
  }

  function dispose() {
    stop();
    for (const clip of clips.values()) {
      clip.pause();
      clip.removeAttribute?.('src');
      clip.load?.();
    }
    clips.clear();
  }

  return { play, stop, syncVolume, dispose };
}
