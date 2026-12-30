const SWITCH_MARGIN = 1.5;
const ARRIVAL = 3.25;

export function createRB2Proximity(element, street) {
  const RANGE = Math.max(65, street.scale * 9);
  const bars = [...(element?.querySelectorAll('.rb2-bars i') ?? [])];
  bars.forEach((bar, index) => bar.style.setProperty('--bar-index', index + 1));
  let selected = null, distance = Infinity, nextScan = 0, lastPulse = 0;
  let context = null, unlocked = false, arrived = false;

  function unlock() {
    unlocked = true;
    context ??= new (window.AudioContext || window.webkitAudioContext)();
    context.resume?.();
  }
  window.addEventListener('pointerdown', unlock, { passive: true });
  window.addEventListener('keydown', unlock);

  function tone(frequency, duration = .065, volume = .045, delay = 0) {
    if (!unlocked || !context || context.state !== 'running') return;
    const now = context.currentTime + delay;
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    oscillator.type = 'triangle';
    oscillator.frequency.setValueAtTime(frequency, now);
    oscillator.frequency.exponentialRampToValueAtTime(frequency * .82, now + duration);
    gain.gain.setValueAtTime(.001, now);
    gain.gain.exponentialRampToValueAtTime(volume, now + .008);
    gain.gain.exponentialRampToValueAtTime(.001, now + duration);
    oscillator.connect(gain); gain.connect(context.destination);
    oscillator.start(now); oscillator.stop(now + duration + .01);
  }
  function cue(kind) {
    if (kind === 'acquire') { tone(740, .08); tone(1110, .09, .035, .095); }
    else if (kind === 'loss') { tone(480, .1); tone(260, .13, .035, .105); }
    else { tone(880, .075); tone(1320, .075, .045, .085); tone(1760, .15, .04, .17); }
  }
  function routeDistance(from, target) {
    // Measure to a reachable collection edge. Keep the route search bounded so
    // jumping onto a vehicle cannot start a full street-wide path search.
    const reach = Math.max(2.5, target.reach || 2.5);
    const approaches = [target];
    for (let i = 0; i < 4; i++) {
      const angle = i * Math.PI / 2;
      approaches.push({ x: target.x + Math.cos(angle) * reach, z: target.z + Math.sin(angle) * reach });
    }
    let shortest = Infinity;
    for (const approach of approaches) {
      if (!street.canWalk(approach, approach)) continue;
      const direct = Math.hypot(approach.x - from.x, approach.z - from.z);
      if (direct >= shortest) continue;
      if (street.canWalk(approach, from)) {
        shortest = direct;
        continue;
      }
      for (const bend of [{ x: from.x, z: approach.z }, { x: approach.x, z: from.z }]) {
        if (!street.canWalk(bend, from) || !street.canWalk(approach, bend)) continue;
        shortest = Math.min(shortest,
          Math.hypot(bend.x - from.x, bend.z - from.z) +
          Math.hypot(approach.x - bend.x, approach.z - bend.z));
      }
    }
    return shortest;
  }
  function scan(position, footHeight, targets) {
    const candidates = [];
    const nearby = targets.map(target => ({
      target,
      direct: Math.hypot(target.x - position.x, target.z - position.z),
    })).filter(({ target, direct }) => Math.hypot(direct, Math.abs(footHeight - target.y) * 2) <= RANGE)
      .sort((a, b) => a.direct - b.direct);
    const shortlist = nearby.slice(0, 4);
    const currentTarget = nearby.find(item => item.target.id === selected);
    if (currentTarget && !shortlist.includes(currentTarget)) shortlist.push(currentTarget);
    for (const { target } of shortlist) {
      const path = routeDistance(position, target);
      const cost = Math.hypot(path, Math.abs(footHeight - target.y) * 2);
      if (cost <= RANGE) candidates.push({ id: target.id, cost });
    }
    candidates.sort((a, b) => a.cost - b.cost);
    const best = candidates[0];
    const current = candidates.find(candidate => candidate.id === selected);
    const choice = current && best && current.cost <= best.cost + SWITCH_MARGIN ? current : best;
    const previous = selected;
    selected = choice?.id ?? null;
    distance = choice?.cost ?? Infinity;
    if (!previous && selected) cue('acquire');
    if (previous && !selected) cue('loss');
    if (previous !== selected) arrived = false;
  }
  function paint() {
    const detected = selected !== null;
    const level = detected ? Math.max(1, Math.min(12, Math.ceil(12 * (RANGE - distance) / (RANGE - ARRIVAL)))) : 0;
    element.dataset.detected = String(detected);
    element.dataset.level = String(level);
    bars.forEach((bar, index) => { bar.dataset.lit = String(index < level); });
    if (detected && distance <= ARRIVAL && !arrived) { arrived = true; cue('arrival'); }
    if (distance > ARRIVAL + 1) arrived = false;
    if (detected && performance.now() - lastPulse > 900 - (level / 12) * 700) {
      tone(420 + level * 22, .055, .025);
      lastPulse = performance.now();
    }
  }
  function update(position, footHeight, targets, immediate = false) {
    if (!element || !position) return;
    const now = performance.now();
    if (immediate || now >= nextScan || (selected && !targets.some(target => target.id === selected))) {
      scan(position, footHeight, targets);
      nextScan = now + 250;
    }
    paint();
  }
  function dispose() {
    window.removeEventListener('pointerdown', unlock);
    window.removeEventListener('keydown', unlock);
    context?.close?.();
  }
  return { update, dispose };
}
