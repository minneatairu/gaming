export function paparazziTimings(random = Math.random, workout = false) {
  const count = workout ? 2 + Math.min(1, Math.floor(random() * 2)) : 5 + Math.min(3, Math.floor(random() * 4));
  let delay = workout ? 2000 : 350;
  return Array.from({ length: count }, () => {
    const at = delay;
    delay += workout ? 3500 + random() * 1500 : 650 + random() * 450;
    return at;
  });
}
export function createPaparazzi({ schedule, overlay, narrate, burst, playClick, allowed, onShot = () => {}, onComplete = () => {} }) {
  let run = null;
  function reset() { run = null; overlay?.classList.remove('flashing'); }
  function interrupt() {
    const interrupted = run;
    reset();
    if (!interrupted || interrupted.finished) return null;
    if (!interrupted.hasShot) return interrupted.workout;
    onComplete();
    return null;
  }
  function begin(workout = false, afterDna = false, subject = 'Q') {
    reset();
    const currentRun = run = { workout, hasShot: false, finished: false };
    const timings = paparazziTimings(Math.random, workout);
    const firstDelay = afterDna ? timings[0] : 0;
    const canTakeShot = () => currentRun === run && allowed(workout, afterDna, subject, currentRun.hasShot);
    timings.forEach((delay, index) => {
      const takeShot = () => {
        if (currentRun !== run) return;
        const last = index === timings.length - 1;
        if (last) currentRun.finished = true;
        if (!canTakeShot()) {
          if (last) onComplete();
          return;
        }
        if (!currentRun.hasShot && !workout) {
          narrate('Paparazzi', 'What a show off!', timings.at(-1) - delay + 1000);
        }
        currentRun.hasShot = true;
        overlay?.classList.add('flashing');
        burst('CLICK', 650, false, true, false, true);
        playClick?.(canTakeShot);
        onShot();
        if (last) onComplete();
        schedule(() => { if (currentRun === run) overlay?.classList.remove('flashing'); }, 90);
      };
      if (delay === firstDelay) takeShot();
      else schedule(takeShot, delay - firstDelay);
    });
  }
  return { begin, reset, interrupt };
}
