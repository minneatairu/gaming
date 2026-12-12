export function createGrwmTitleAudio({ audio, getAudio }) {
  audio.preload = 'auto';
  let active = false, elapsed = 0, fadeElapsed = null, blocked = false;
  function reset() {
    active = false; elapsed = 0; fadeElapsed = null; blocked = false;
    audio.pause(); audio.currentTime = 0; audio.volume = 0;
  }
  function begin() {
    reset(); active = true;
    audio.muted = getAudio().muted;
    audio.play().catch(() => {});
  }
  function fadeOut() { if (active && fadeElapsed === null) fadeElapsed = 0; }
  function update(delta, paused = false) {
    if (!active) return;
    const settings = getAudio();
    audio.muted = settings.muted;
    if (paused) { if (!blocked) audio.pause(); blocked = true; return; }
    if (blocked) { blocked = false; audio.play().catch(() => {}); }
    elapsed += delta;
    if (fadeElapsed !== null) fadeElapsed += delta;
    const gain = Math.min(1, elapsed / 0.8) * (fadeElapsed === null ? 1 : Math.max(0, 1 - fadeElapsed / 1.5));
    audio.volume = Math.max(0, Math.min(1, settings.volume * gain));
    if (fadeElapsed >= 1.5) reset();
  }
  return { begin, fadeOut, update, reset };
}
