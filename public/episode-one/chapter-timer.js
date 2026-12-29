// Change this value to tune Chapter I during playtesting; timer behavior stays unchanged.
export const CHAPTER_ONE_TIME_LIMIT_SECONDS = 10 * 60;

export function createChapterTimer({ durationSeconds = CHAPTER_ONE_TIME_LIMIT_SECONDS } = {}) {
  const duration = Number.isFinite(durationSeconds) && durationSeconds > 0 ? durationSeconds : CHAPTER_ONE_TIME_LIMIT_SECONDS;
  let state = 'idle', elapsed = 0;
  return {
    get state() { return state; },
    get remaining() { return Math.max(0, duration - elapsed); },
    get elapsed() { return elapsed; },
    start() { if (state !== 'idle') return false; state = 'running'; return true; },
    advance(delta, onTick) {
      if (state !== 'running' || !Number.isFinite(delta) || delta <= 0) return false;
      const previousSecond = Math.ceil(duration - elapsed);
      elapsed = Math.min(duration, elapsed + delta);
      if (duration - elapsed <= 1e-8) { elapsed = duration; state = 'expired'; return true; }
      const second = Math.ceil(duration - elapsed);
      if (second <= 10 && second < previousSecond) onTick?.(second);
      return false;
    },
    complete() { if (state === 'expired') return false; state = 'completed'; return true; },
    stop() { if (state === 'running') state = 'stopped'; },
    reset() { state = 'idle'; elapsed = 0; },
  };
}

export function formatChapterTime(seconds) {
  const total = Math.max(0, Math.ceil(seconds));
  return `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`;
}

export function renderChapterTimer(element, timer) {
  if (!element) return;
  element.textContent = formatChapterTime(timer.remaining);
  element.dataset.urgency = timer.remaining <= 10 ? 'critical' : timer.remaining <= 60 ? 'warning' : 'normal';
  element.dataset.running = String(timer.state === 'running');
  element.setAttribute('aria-label', 'Chapter I time remaining');
}
