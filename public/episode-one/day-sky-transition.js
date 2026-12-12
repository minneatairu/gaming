export function createDaySkyTransition({ element, moon, onBegin = () => {}, viewport = () => ({ width: window.innerWidth, height: window.innerHeight }) }) {
  let phase = 'waiting', elapsed = 0;
  function reset() {
    phase = 'waiting'; elapsed = 0;
    element?.classList.remove('visible');
    if (moon) moon.style.visibility = '';
    if (element) { element.style.opacity = '0'; element.style.maskImage = element.style.webkitMaskImage = ''; }
  }
  function update(delta, walkerPhase) {
    if (!element) return;
    if (phase === 'waiting' && walkerPhase === 'walk-out') {
      phase = 'day'; elapsed = 0;
      element.classList.add('visible'); onBegin();
      if (moon) moon.style.visibility = 'hidden';
    }
    if (phase === 'day') {
      elapsed += delta;
      element.style.opacity = String(Math.min(1, elapsed / 1.2));
      if (walkerPhase === 'complete') { phase = 'closing'; elapsed = 0; }
    } else if (phase === 'closing') {
      elapsed += delta;
      const progress = Math.min(1, elapsed / 3);
      const eased = progress * progress * (3 - 2 * progress);
      const { width, height } = viewport();
      // The visible sky occupies the upper half; close around its centre.
      const radius = Math.hypot(width / 2, height / 4) * 1.1 * (1 - eased);
      const feather = Math.min(80, radius * .35);
      const mask = `radial-gradient(circle at 50% 25%, #000 ${Math.max(0, radius - feather)}px, transparent ${radius}px)`;
      element.style.maskImage = element.style.webkitMaskImage = mask;
      if (progress >= 1) { reset(); phase = 'complete'; }
    }
  }
  return { update, reset, get active() { return phase === 'day' || phase === 'closing'; } };
}
