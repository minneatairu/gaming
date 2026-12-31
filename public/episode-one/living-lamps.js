// Street lamps that behave like old ones: each burns its own shade of gold, a few are tired, one is
// dying, and after a power cut they strike one by one and take a few seconds to come up to strength.
const clamp = (n, a = 0, b = 1) => Math.min(b, Math.max(a, n));
const smooth = n => n * n * (3 - 2 * n);
const hash = (n, salt) => { const x = Math.sin(n * 127.1 + salt * 311.7) * 43758.5453; return x - Math.floor(x); };

// The street's shader works out the same shade from the lamp's position.
export const shadeOf = ([x, , z]) => { const n = z * .2137 + x * .11; return n - Math.floor(n); };
export const shadeColor = (lamp, [r, g, b]) => { const s = shadeOf(lamp) - .5; return [r, clamp(g + s * .13), clamp(b + s * .22)]; };

// A stutter: two or three soft dips, never closer than MIN_GAP. That keeps any lamp under three
// flashes a second, the accepted limit for people whom flashing light can harm.
export const MIN_GAP = .42;
function stutter(time, seed) {
  const period = 9 + hash(seed, 3) * 7, cycle = Math.floor(time / period + hash(seed, 4)), t = (time / period + hash(seed, 4) - cycle) * period;
  const dips = 2 + Math.floor(hash(cycle, seed + 5) * 2);
  let level = 1, at = .3;
  for (let i = 0; i < dips; i++) {
    const depth = .45 + .4 * hash(cycle * 7 + i, seed + 6);
    level = Math.min(level, 1 - depth * smooth(clamp(1 - Math.abs(t - at) / .13)));
    at += MIN_GAP + .35 * hash(cycle * 5 + i, seed + 7);
  }
  return level;
}
// The dying one sinks to an ember, hangs there, then catches again.
function sink(time) {
  const t = time % 24;
  return 1 - .72 * (smooth(clamp((t - 14) / 2.2)) - smooth(clamp((t - 18.6) / .5)));
}

export function createLivingLamps(lamps) {
  const kinds = lamps.map((_, i) => hash(i, 1) < .2 ? 'tired' : 'sound');
  if (lamps.length > 3) kinds[Math.floor(lamps.length * .4)] = 'dying';
  let time = 0, lit = Infinity, wait = null;
  for (const lamp of lamps) lamp.power = 1;
  return {
    kinds,
    // `waits` tells how long the supply takes to reach a lamp.
    powerBack(waits = null) { lit = 0; wait = waits; },
    // Leaves each lamp's strength on the lamp itself, as `power`: exactly 1 whenever it is steady.
    update(delta, reduced = false) {
      if (!reduced) time += delta;
      lit += delta;
      lamps.forEach((lamp, i) => {
        const strike = clamp((lit - (wait ? wait(lamp) : 0) - hash(i, 2) * 1.2) / 2.8);
        const warm = strike <= 0 ? 0 : .22 + .78 * smooth(strike);
        lamp.power = reduced ? 1 : warm * (kinds[i] === 'tired' ? stutter(time, i) : kinds[i] === 'dying' ? sink(time) : 1);
      });
    },
  };
}

// Lamps in a row at the same strength can be drawn together: [first, count, power].
export function lampRuns(lamps) {
  const runs = [];
  lamps.forEach((lamp, i) => {
    const last = runs.at(-1);
    if (last && last[2] === lamp.power) last[1]++;
    else runs.push([i, 1, lamp.power]);
  });
  return runs;
}
