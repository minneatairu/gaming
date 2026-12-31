// The kekes' doorway curtains: gathered cloth on a rail, and the wind that carries it.
import { canopySide } from './keke-canopy.js?v=keke-canopy-v1';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const mix = (a, b, t) => a + (b - a) * t;
const smooth = t => t * t * (3 - 2 * t);

export const CURTAIN_STYLES = ['drawn', 'partial', 'tied'];
// For the tears: how loose each style is at its hem, and the texture width it spans.
export const CURTAIN_HEMS = [{ hem: 1, span: 2.25 }, { hem: 1, span: 1.75 }, { hem: .8, span: 2.25 }];

// How worn a curtain is, 0 to 1, from an even roll: a few nearly new, the rest worn, many in rags.
export function curtainWear(roll) {
  if (roll < .15) return roll * .8;
  if (roll < .55) return .35 + (roll - .15) / .4 * .25;
  return .7 + (roll - .55) / .45 * .3;
}
const RAIL = 1.728, TIE = .46;
const railHalf = z => .495 + .16 * clamp((z + .645) / 1.225, 0, 1);

// Aft of the doorway the cloth tucks in behind the hood.
const inside = (out, y, z) => z > .1 ? Math.min(out, canopySide(y, z) - .035) : out;

// Where the cloth hangs. u runs along the rail, v down the drop.
function cloth(style, u, v, pleats) {
  const [front, back, drop] = style === 'partial' ? [-.04, .62, .84] : [-.49, .62, .92];
  const angle = u * Math.PI * 2 * pleats, spacing = (back - front) / pleats;
  // Tight gathers at the rail loosen into deep, uneven folds that flare at the hem.
  let depth = mix(.014, .046, smooth(v)) * (1 + .28 * Math.sin(u * 17 + 1.3));
  let z = mix(front, back, u) - Math.sin(angle * 2) * spacing * .13 * (.4 + .6 * v);
  let hem = 0;
  if (style === 'tied') {
    const pull = v < TIE ? smooth(v / TIE) : 1 - .72 * smooth((v - TIE) / (1 - TIE));
    // The swag bellies toward the front before the tie pulls it back.
    z = mix(z, .5 + (u - .5) * .15, pull);
    z -= v < TIE ? .06 * Math.sin(Math.PI * v / TIE) * (1 - u) : 0;
    depth *= v < TIE ? 1.1 - .5 * pull : mix(.75, 1.5, (v - TIE) / (1 - TIE));
    hem = v < TIE ? .05 * Math.sin(Math.PI * v / TIE) * (1 - u) : 0;
  } else {
    z += (u - .5) * (style === 'partial' ? .2 : .1) * v * v;
    // The last hand's width kicks out like a skirt.
    depth *= 1 + .7 * smooth(clamp((v - .76) / .24, 0, 1));
    hem = -.018 * Math.cos(angle) * smooth(clamp((v - .7) / .3, 0, 1));
  }
  const y = RAIL - v * drop - hem + .012 * Math.sin(angle * .5 + 1) * v;
  // How freely the wind moves it: not at all at the rail or the tie.
  const loose = style !== 'tied' ? v ** 1.25
    : v < TIE ? .16 * Math.sin(Math.PI * v / TIE) : .8 * ((v - TIE) / (1 - TIE)) ** 1.2;
  return { out: inside(railHalf(z) + Math.cos(angle) * depth, y, z), y, z, loose, fold: Math.cos(angle) };
}

// Quads for one side, as points [out, y, z], texture coordinates [stripe, looseness] and a shade.
export function curtainQuads(style) {
  const quads = [], pleats = style === 'partial' ? 4 : 5;
  const strip = (at, columns, rows, repeat, tint) => {
    for (let r = 1; r < rows.length; r++) for (let i = 0; i < columns; i++) {
      const cells = [[i, r - 1], [i + 1, r - 1], [i + 1, r], [i, r]].map(([a, b]) => ({ u: a / columns, ...at(a / columns, rows[b]) }));
      const fold = cells.reduce((sum, c) => sum + c.fold, 0) / 4;
      quads.push({
        points: cells.map(c => [c.out, c.y, c.z]),
        uvs: cells.map(c => [c.u * repeat, c.loose]),
        shade: tint * mix(.5, 1, (fold + 1) / 2),
      });
    }
  };
  const rows = style === 'tied' ? [0, .16, .32, TIE, .6, .8, 1] : [0, .2, .4, .6, .8, 1];
  strip((u, v) => cloth(style, u, v, pleats), pleats * 5, rows, CURTAIN_HEMS[CURTAIN_STYLES.indexOf(style)].span, 1);
  if (style === 'tied') {
    // A sash round the waist of it.
    strip((u, v) => {
      const p = cloth(style, u, TIE - .025 + v * .055, pleats);
      return { ...p, out: p.out + .008, loose: 0 };
    }, pleats * 5, [0, 1], .24, .8);
  }
  // A ruffled frill along the rail.
  const front = -.52, back = .63, ruffles = 8;
  strip((u, v) => {
    const angle = u * Math.PI * 2 * ruffles, z = mix(front, back, u), y = RAIL + .012 - v * (.15 + .014 * Math.cos(angle));
    return {
      out: inside(railHalf(z) + .026 + Math.cos(angle) * mix(.008, .024, v), y, z), z: z + Math.sin(angle * 2) * .006 * v, y, loose: .3 * v * v, fold: Math.cos(angle),
    };
  }, ruffles * 4, [0, 1], 3, 1);
  return quads;
}

// A breeze that travels down the street, so kekes stir one after another.
export function breeze(time, z, phase = 0) {
  const gust = Math.sin(time * .62 - z * .16) * .6 + Math.sin(time * 1.47 - z * .23 + phase * .4) * .4;
  return clamp(.22 + .78 * gust, 0, 1);
}

// Each keke's cloth swings on its own weight: back with speed, forward under braking, out in turns.
export function swingCurtain(state, vehicle, dt, time) {
  const speed = vehicle.v ?? 0, heading = vehicle.a ?? 0;
  if (state.lean === undefined) Object.assign(state, { lean: 0, turn: 0, air: 0, gust: 0, leanSpeed: 0, turnSpeed: 0, push: 0, side: 0, speed, heading });
  if (!(dt > 0)) return state;
  const push = clamp((speed - state.speed) / dt, -7, 7);
  const turning = Math.atan2(Math.sin(heading - state.heading), Math.cos(heading - state.heading)) / dt;
  state.speed = speed;
  state.heading = heading;
  const ease = rate => 1 - Math.exp(-dt * rate);
  state.push += (push - state.push) * ease(12);
  state.side += (clamp(turning * speed, -6, 6) - state.side) * ease(12);
  state.air += (clamp(speed / 5.5, 0, 1) - state.air) * ease(3);
  state.gust += (breeze(time, vehicle.z, state.phase) - state.gust) * ease(5);
  const lean = .4 * state.air + .16 * state.gust + state.push * .055, turn = state.side * .05;
  for (let left = Math.min(dt, .1); left > 1e-6; left -= 1 / 60) {
    const h = Math.min(left, 1 / 60);
    state.leanSpeed += ((lean - state.lean) * 34 - state.leanSpeed * 3.8) * h;
    state.turnSpeed += ((turn - state.turn) * 34 - state.turnSpeed * 3.8) * h;
    state.lean = clamp(state.lean + state.leanSpeed * h, -.4, .75);
    state.turn = clamp(state.turn + state.turnSpeed * h, -.3, .3);
  }
  return state;
}
