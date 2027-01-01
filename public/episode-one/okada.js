// The society's okada: a curvy street motorcycle in deep red and chrome, built from a few smooth
// shapes and joined by material, so a whole bike is about a dozen draws. Lengths are metres, the
// front points to +z and the wheels stand on y = 0. Riders sit by the anchors below.
import { drawIgunPlate, IGUN_PLATE_ASPECT } from './igun-vehicle-style.js?v=bolted-plates-v1';
import { ageMaterial, wearTexture } from './okada-wear.js?v=home-leopard-v1';
import { GLARE_CELLS, GLARE_SIZE, GLARE_TILT, glareOf, paintGlare } from './glare.js?v=okada-v1';

export const WHEEL_RADIUS = 0.315;
export const AXLE = 0.72;
export const DRIVER_SEAT = [0, 0.80, -0.24];
export const DRIVER_PEG = [0.24, 0.39, -0.25];
export const PILLION_SEAT = [0, 0.905, -0.57];
export const PILLION_PEG = [0.28, 0.50, -0.52];
const REAR_SEAT_EXTENSION = .37;
export const THIRD_SEAT = [0, .93, PILLION_SEAT[2] - REAR_SEAT_EXTENSION];
export const THIRD_PEG = [.31, .52, PILLION_PEG[2] - REAR_SEAT_EXTENSION];
export const HANDLEBAR_GRIP = [.34, .968, .273];
export const HEADLAMP = [0, .865, .70];
export const TAIL_LAMP = [0, .605, -1.035];
export const TAILPIPE = [-.175, .345, -.93];

// Every okada now in the scene, so the street can light the road for it.
export const motorcycles = new Set();

const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const unit = v => { const n = Math.hypot(...v) || 1; return v.map(c => c / n); };
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = t => t * t * (3 - 2 * t);
const TAU = Math.PI * 2;
const CREASE = Math.cos(50 * Math.PI / 180);

// Collects closed shapes as triangles, shaded smooth except across real edges.
function createMould() {
  const positions = [], normals = [], colors = [];
  // `rings` are loops of points, first to last; a loop whose points coincide closes an end.
  function solid(rings, color, loop = false) {
    const faces = [], n = rings[0].length, rows = loop ? rings.length : rings.length - 1;
    for (let i = 0; i < rows; i++) for (let j = 0; j < n; j++) {
      const a = rings[i][j], b = rings[i][(j + 1) % n], c = rings[(i + 1) % rings.length][(j + 1) % n], d = rings[(i + 1) % rings.length][j];
      faces.push([a, b, c], [a, c, d]);
    }
    const volume = faces.reduce((sum, [a, b, c]) => sum + dot(a, cross(b, c)), 0);
    const around = new Map(), key = p => `${Math.round(p[0] * 2e4)},${Math.round(p[1] * 2e4)},${Math.round(p[2] * 2e4)}`;
    const kept = [];
    for (const face of faces) {
      if (volume < 0) face.reverse();
      const area = cross(sub(face[1], face[0]), sub(face[2], face[0]));
      if (Math.hypot(...area) < 1e-10) continue;
      const entry = { face, area, flat: unit(area) };
      kept.push(entry);
      for (const p of face) { const k = key(p); around.has(k) ? around.get(k).push(entry) : around.set(k, [entry]); }
    }
    for (const { face, flat } of kept) for (const p of face) {
      const sum = [0, 0, 0];
      for (const other of around.get(key(p))) if (dot(other.flat, flat) > CREASE) for (let k = 0; k < 3; k++) sum[k] += other.area[k];
      positions.push(...p); normals.push(...unit(sum));
      colors.push(...(typeof color === 'function' ? color(p) : color));
    }
  }
  const capped = rings => {
    const middle = ring => ring[0].map((_, k) => ring.reduce((sum, p) => sum + p[k], 0) / ring.length);
    const point = ring => { const m = middle(ring); return ring.map(() => m); };
    return [point(rings[0]), ...rings, point(rings.at(-1))];
  };
  // A bent rod through `points`; `radius` may change along it, as a function of 0 to 1.
  function tube(points, radius, color, { sides = 8, steps = points.length > 2 ? (points.length - 1) * 5 : 1 } = {}) {
    const at = t => {
      if (points.length === 2) return points[0].map((v, k) => lerp(v, points[1][k], t));
      const s = Math.min(points.length - 1.0001, t * (points.length - 1)), i = Math.floor(s), f = s - i;
      const p = [points[Math.max(0, i - 1)], points[i], points[i + 1], points[Math.min(points.length - 1, i + 2)]];
      return p[1].map((_, k) => .5 * (2 * p[1][k] + (p[2][k] - p[0][k]) * f + (2 * p[0][k] - 5 * p[1][k] + 4 * p[2][k] - p[3][k]) * f * f + (3 * p[1][k] - p[0][k] - 3 * p[2][k] + p[3][k]) * f ** 3));
    };
    const path = Array.from({ length: steps + 1 }, (_, i) => at(i / steps));
    let side = null;
    solid(capped(path.map((p, i) => {
      const along = unit(sub(path[Math.min(steps, i + 1)], path[Math.max(0, i - 1)]));
      side = side ? sub(side, along.map(v => v * dot(side, along))) : cross(along, Math.abs(along[1]) < .9 ? [0, 1, 0] : [1, 0, 0]);
      side = unit(side);
      const other = cross(along, side), r = typeof radius === 'function' ? radius(i / steps) : radius;
      return Array.from({ length: sides }, (_, j) => {
        const c = Math.cos(j / sides * TAU) * r, s = Math.sin(j / sides * TAU) * r;
        return p.map((v, k) => v + side[k] * c + other[k] * s);
      });
    })), color);
  }
  // A turned part: `profile` lists [radius, distance along `axis`]. `loop` joins its ends, for tyres and rims.
  function turned(origin, axis, profile, color, { sides = 24, loop = false } = {}) {
    const along = unit(axis), side = unit(cross(along, Math.abs(along[1]) < .9 ? [0, 1, 0] : [0, 0, 1])), other = cross(along, side);
    const rings = profile.map(([r, h]) => Array.from({ length: sides }, (_, j) => {
      const c = Math.cos(j / sides * TAU) * r, s = Math.sin(j / sides * TAU) * r;
      return origin.map((v, k) => v + along[k] * h + side[k] * c + other[k] * s);
    }));
    solid(loop ? rings : capped(rings), color, loop);
  }
  // A body drawn through rounded sections along z: [z, middle height, half width, half height, squareness].
  function hull(sections, color, { sides = 28, rows = 26, x = 0, shape } = {}) {
    const rings = [];
    sections = sections.map(section => section.length > 4 ? section : [...section, 2]);
    for (let i = 0; i <= rows; i++) {
      const s = i / rows * (sections.length - 1), a = Math.min(sections.length - 2, Math.floor(s)), f = s - a;
      const p = [sections[Math.max(0, a - 1)], sections[a], sections[a + 1], sections[Math.min(sections.length - 1, a + 2)]];
      const [z, y, w, h, square = 2] = p[1].map((_, k) => .5 * (2 * p[1][k] + (p[2][k] - p[0][k]) * f + (2 * p[0][k] - 5 * p[1][k] + 4 * p[2][k] - p[3][k]) * f * f + (3 * p[1][k] - p[0][k] - 3 * p[2][k] + p[3][k]) * f ** 3));
      rings.push(Array.from({ length: sides }, (_, j) => {
        const c = Math.cos(j / sides * TAU), q = Math.sin(j / sides * TAU), e = 2 / Math.max(2, square);
        const point = [x + Math.sign(c) * Math.abs(c) ** e * Math.max(.0005, w), y + Math.sign(q) * Math.abs(q) ** e * Math.max(.0005, h), z];
        return shape ? shape(point, c, q) : point;
      }));
    }
    solid(capped(rings), color);
  }
  // A curved guard over a wheel, from one angle to another (0 is straight ahead, a quarter turn is up).
  function guard(centreZ, radius, half, from, to, color, { arch = .03, thick = .006, rows = 26 } = {}) {
    const rings = [];
    for (let i = 0; i <= rows; i++) {
      const t = i / rows, angle = lerp(from, to, t), w = half * (1 - .35 * Math.max(0, Math.abs(t * 2 - 1) - .75) * 4 * .5);
      const ring = [];
      for (const inner of [0, 1]) for (let j = 0; j <= 10; j++) {
        const u = (inner ? 1 - j / 10 : j / 10) * 2 - 1;
        const r = radius + arch * (1 - Math.abs(u) ** 2.4) - inner * thick;
        ring.push([u * (w - inner * thick * .5), WHEEL_RADIUS + Math.sin(angle) * r, centreZ + Math.cos(angle) * r]);
      }
      rings.push(ring);
    }
    solid(capped(rings), color);
  }
  return { solid, tube, turned, hull, guard, positions, normals, colors, get triangles() { return positions.length / 9; } };
}

const WHITE = [1, 1, 1], RUBBER = [.012, .012, .014], BLACK = [.02, .02, .024], ALLOY = [.055, .057, .064], CREAM = [.62, .58, .5];
// Not its colour but its mark: okada-wear.js stains the exhaust by it.
const PIPE = [1, 1, .5];
const PAINT = [.20, .004, .014];

/** Everything that shapes one okada, as plain numbers: no renderer needed. */
export function mouldOkada(hasThirdSeat = false) {
  const parts = Object.fromEntries(['chrome', 'paint', 'dark', 'glow', 'tyre', 'spokes'].map(name => [name, createMould()]));
  const { chrome, paint, dark, glow, tyre, spokes } = parts;
  const extra = hasThirdSeat ? REAR_SEAT_EXTENSION : 0;
  const both = draw => { draw(1); draw(-1); };

  // One wheel serves both ends: a tyre with a fine pale line, a chrome rim and crossed spokes.
  const across = [1, 0, 0], middle = [0, 0, 0];
  const section = Array.from({ length: 24 }, (_, i) => {
    const a = i / 24 * TAU;
    return [.262 + .053 * Math.cos(a) * (Math.cos(a) > 0 ? 1 : .8), .05 * Math.sin(a)];
  });
  tyre.turned(middle, across, section, ([x, y, z]) => {
    const r = Math.hypot(y, z);
    return Math.abs(x) > .03 && r > .2715 && r < .2815 ? CREAM : RUBBER;
  }, { sides: 52, loop: true });
  // Grooves that catch the light as it turns.
  both(s => tyre.turned([s * .017, 0, 0], across, [[.3125, -.003], [.3148, -.001], [.3148, .001], [.3125, .003]], BLACK, { sides: 52, loop: true }));
  spokes.turned(middle, across, [[.232, -.036], [.226, -.038], [.214, -.02], [.21, 0], [.214, .02], [.226, .038], [.232, .036], [.221, .018], [.218, 0], [.221, -.018]], WHITE, { sides: 52, loop: true });
  spokes.turned(middle, across, [[.02, -.075], [.034, -.07], [.072, -.05], [.074, -.03], [.034, -.018], [.03, 0], [.034, .018], [.06, .03], [.06, .045], [.03, .066], [.018, .072]], WHITE, { sides: 24 });
  for (let i = 0; i < 36; i++) {
    const side = i % 2 ? 1 : -1, a = i / 36 * TAU, b = a + (i % 4 < 2 ? .42 : -.42);
    spokes.tube([[side * .036, Math.sin(b) * .055, Math.cos(b) * .055], [side * .008, Math.sin(a) * .214, Math.cos(a) * .214]], .0021, WHITE, { sides: 4 });
  }

  // Tank: a teardrop, broad at the front and drawn to a point under the seat.
  paint.hull([[.425, .875, .03, .035, 2], [.40, .88, .085, .075, 2.2], [.31, .895, .145, .108, 2.4], [.18, .892, .152, .112, 2.4], [.05, .868, .125, .098, 2.3], [-.05, .836, .085, .070, 2.1], [-.12, .812, .045, .040, 2]], PAINT, { sides: 36, rows: 34 });
  chrome.turned([0, .998, .20], [0, 1, .06], [[.043, -.004], [.045, .006], [.040, .013], [.014, .017]], WHITE);
  // A slim chrome line along each flank.
  both(s => chrome.tube([[s * .100, .846, .385], [s * .149, .858, .29], [s * .1555, .862, .18], [s * .130, .846, .05], [s * .088, .823, -.05]], t => .0016 + .0034 * Math.sin(Math.PI * t), WHITE, { sides: 6 }));
  // Side covers, like two smooth pebbles.
  both(s => paint.hull([[.02, .655, .004, .01], [-.02, .655, .022, .055, 2.4], [-.12, .655, .032, .078, 2.5], [-.24, .668, .026, .062, 2.3], [-.31, .678, .004, .01]], PAINT, { x: s * .108, sides: 20, rows: 16 }));

  // The long seat steps up for whoever rides behind. Buttoned diamonds are pressed into its top.
  const rear = -.80 - extra, top = z => z > -.34 ? .822 : z > -.47 ? lerp(.822, .922, smooth((-.34 - z) / .13)) : lerp(.922, .945, (-.47 - z) / (.33 + extra));
  const seat = [];
  for (let i = 0; i <= 14; i++) {
    const t = i / 14, z = lerp(-.035, rear, t), end = Math.min(1, Math.sin(Math.PI * Math.min(.5, Math.min(t, 1 - t) * 6)) * .9 + .1);
    const half = lerp(.078, .128, smooth(Math.min(1, t * 3.2))) * lerp(.72, 1, end) * (1 - .1 * Math.max(0, t - .75) * 4), depth = .052 * lerp(.45, 1, end);
    seat.push([z, top(z) - depth - (1 - end) * .012, half, depth, 2.9]);
  }
  const leather = [.030, .006, .010];
  dark.hull(seat, leather, { sides: 40, rows: Math.round(56 * (1 + extra)), shape: ([x, y, z], c, q) => {
    if (q <= .25) return [x, y, z];
    // The stuffing has given a little where each rider sits.
    const sunk = .007 * smooth(Math.min(1, (q - .25) * 2)) * Math.max(...[DRIVER_SEAT, PILLION_SEAT, THIRD_SEAT].map(seat => Math.max(0, 1 - ((z - seat[2]) / .13) ** 2)));
    const u = x / .052, v = z / .052, tuft = Math.min(Math.abs(Math.sin((u + v) * Math.PI / 2)), Math.abs(Math.sin((u - v) * Math.PI / 2)));
    return [x, y - sunk - .0065 * (1 - Math.min(1, tuft * 2.6)) * smooth(Math.min(1, (q - .25) * 2.5)), z];
  } });
  both(s => chrome.tube(seat.slice(1, -1).filter((_, i) => i % 2 === 0).map(([z, y, w, h]) => [s * (w + .001), y - h * .45, z]), .0042, WHITE, { sides: 6 }));
  // A grab rail sweeps round behind the last seat.
  const railEnd = rear - .05;
  chrome.tube([[.122, .80, -.50], [.158, .878, -.60 - extra], [.142, .925, rear + .05], [.06, .945, railEnd], [-.06, .945, railEnd], [-.142, .925, rear + .05], [-.158, .878, -.60 - extra], [-.122, .80, -.50]], .0095, WHITE, { steps: 44 });

  // Frame.
  dark.tube([[0, .78, .475], [0, .80, .30], [0, .775, .05], [0, .74, -.22]], .021, BLACK);
  dark.turned([0, .76, .515], [0, .918, -.396], [[.03, 0], [.034, .01], [.034, .15], [.03, .16]], BLACK);
  dark.tube([[0, .775, .49], [0, .56, .385], [0, .36, .325], [.05, .262, .24], [.10, .250, .08], [.108, .265, -.12], [.108, .42, -.19], [.100, .70, -.22]], .0155, BLACK);
  dark.tube([[0, .36, .325], [-.05, .262, .24], [-.10, .250, .08], [-.108, .265, -.12], [-.108, .42, -.19], [-.100, .70, -.22]], .0155, BLACK);
  both(s => {
    dark.tube([[s * .05, .775, .02], [s * .100, .765, -.22], [s * .108, .80, -.50], [s * .100, .845, rear + .04]], .013, BLACK);
    dark.tube([[s * .108, .33, -.16], [s * .108, .56, -.36], [s * .108, .795, -.52]], .012, BLACK);
    dark.tube([[s * .098, .40, -.17], [s * .098, .36, -.45], [s * .092, WHEEL_RADIUS, -AXLE]], .0185, BLACK);
    chrome.turned([s * .092, WHEEL_RADIUS, -AXLE], [s, 0, 0], [[.022, -.012], [.022, .014], [.013, .018], [.011, .028]], WHITE, { sides: 12 });
    // Shock absorber: a chrome spring round a dark rod.
    const upper = [s * .128, .755, -.545], lower = [s * .122, .355, -.695], along = sub(lower, upper);
    const on = (t, a = 0, r = 0) => [upper[0] + along[0] * t + Math.cos(a) * r, upper[1] + along[1] * t + Math.sin(a) * r * .35, upper[2] + along[2] * t + Math.sin(a) * r * .94];
    dark.tube([upper, lower], .012, BLACK);
    chrome.tube([on(0), on(.30)], .0245, WHITE, { sides: 14 });
    chrome.tube([on(.80), on(.97)], .0215, WHITE, { sides: 14 });
    chrome.tube(Array.from({ length: 49 }, (_, i) => on(.27 + i / 48 * .56, i / 8 * TAU, .0235)), .0042, WHITE, { sides: 5, steps: 72 });
  });

  // Engine: a finned upright single between polished cases.
  dark.hull([[.285, .385, .05, .05, 2.6], [.25, .39, .085, .095, 2.8], [.12, .395, .098, .118, 3], [-.04, .40, .098, .112, 3], [-.14, .405, .075, .08, 2.8], [-.165, .405, .03, .03, 2]], ALLOY, { sides: 26, rows: 18 });
  both(s => {
    chrome.turned([s * .090, .385, .125], [s, 0, 0], [[.096, 0], [.094, .012], [.080, .030], [.045, .040], [.012, .042]], WHITE, { sides: 30 });
    chrome.turned([s * .090, .405, -.055], [s, 0, 0], [[.066, 0], [.064, .010], [.050, .024], [.014, .030]], WHITE, { sides: 24 });
  });
  const lean = .16, up = [0, Math.cos(lean), Math.sin(lean)], fore = [0, -Math.sin(lean), Math.cos(lean)], foot = [0, .485, .115];
  const slab = (mould, h, thick, w, d, color, square = 5) => {
    const ring = (at, shrink) => Array.from({ length: 20 }, (_, j) => {
      const c = Math.cos((j + .5) / 20 * TAU), q = Math.sin((j + .5) / 20 * TAU), e = 2 / square;
      const x = Math.sign(c) * Math.abs(c) ** e * (w - shrink), f = Math.sign(q) * Math.abs(q) ** e * (d - shrink);
      return foot.map((v, k) => v + up[k] * at + fore[k] * f + (k ? 0 : x));
    });
    mould.slab([ring(h, .002), ring(h + thick * .5, 0), ring(h + thick, .002)], color);
  };
  for (const mould of [dark, chrome]) mould.slab = (rings, color) => {
    const flat = ring => { const m = [0, 1, 2].map(k => ring.reduce((sum, p) => sum + p[k], 0) / ring.length); return ring.map(() => m); };
    mould.solid([flat(rings[0]), ...rings, flat(rings.at(-1))], color);
  };
  slab(dark, 0, .225, .058, .062, BLACK, 3);
  for (let i = 0; i < 8; i++) slab(chrome, .018 + i * .0185, .0065, .088 - .002 * Math.abs(i - 4), .092 - .002 * Math.abs(i - 4), WHITE);
  slab(chrome, .172, .046, .070, .076, WHITE, 4);
  // Carburettor and its round chrome filter.
  dark.tube([[0, .60, .06], [.03, .605, -.02], [.05, .605, -.05]], .024, ALLOY, { sides: 12 });
  // Exhaust: out of the cylinder, down and under, into one long tapered silencer.
  chrome.tube([[-.03, .635, .215], [-.055, .60, .315], [-.085, .46, .365], [-.118, .30, .29], [-.150, .252, .10], [-.166, .268, -.12], [-.170, .292, -.30]], .0205, PIPE, { sides: 14, steps: 40 });
  chrome.tube([[-.170, .290, -.28], [-.171, .296, -.34], [-.173, .318, -.62], [-.175, .343, -.90], TAILPIPE], t => t < .22 ? lerp(.021, .043, smooth(t / .22)) : t < .8 ? .043 : lerp(.043, .030, smooth((t - .8) / .2)), PIPE, { sides: 20, steps: 30 });
  dark.turned(TAILPIPE, [0, .09, -1], [[.024, -.004], [.022, .0015]], RUBBER, { sides: 16 });

  // Footrests.
  both(s => {
    for (const [[x, y, z], from] of [[DRIVER_PEG, [.108, .33, -.16]], [PILLION_PEG, [.108, .62, -.40]], ...(hasThirdSeat ? [[THIRD_PEG, [.104, .83, -.70]]] : [])]) {
      chrome.tube([[s * from[0], from[1], from[2]], [s * (x - .055), y, z]], .0095, WHITE);
      dark.tube([[s * (x - .06), y, z], [s * (x + .045), y, z]], .0155, RUBBER, { sides: 10 });
    }
  });

  // Mudguards, each held by thin chrome stays.
  paint.guard(AXLE, WHEEL_RADIUS + .018, .068, .55, 2.75, PAINT);
  paint.guard(-AXLE, WHEEL_RADIUS + .026, .082, .95, 2.78, PAINT, { arch: .036, rows: 32 });
  both(s => {
    for (const angle of [.72, 2.6]) chrome.tube([[s * .082, WHEEL_RADIUS, AXLE], [s * .070, WHEEL_RADIUS + Math.sin(angle) * .332, AXLE + Math.cos(angle) * .332]], .0045, WHITE, { sides: 6 });
    chrome.tube([[s * .100, WHEEL_RADIUS, -AXLE], [s * .082, WHEEL_RADIUS + Math.sin(2.66) * .342, -AXLE + Math.cos(2.66) * .342]], .005, WHITE, { sides: 6 });
  });

  // Forks, yokes and the round headlamp.
  const fork = t => [.915 - .6 * t, .46 + .26 * t];
  both(s => {
    const at = t => [s * .085, ...fork(t)];
    chrome.tube([at(0), at(.72)], .0175, WHITE, { sides: 14 });
    dark.tube([at(.18), at(.40)], .0265, BLACK, { sides: 14 });
    chrome.tube([at(.58), at(1.03)], .0245, WHITE, { sides: 14 });
    chrome.turned([s * .085, WHEEL_RADIUS, AXLE], [s, 0, 0], [[.020, -.03], [.022, .024], [.012, .034]], WHITE, { sides: 12 });
  });
  for (const t of [.02, .19]) {
    const [y, z] = fork(t);
    chrome.hull([[z + .032, y + .004, .07, .010], [z + .016, y, .112, .016, 3], [z - .026, y, .106, .016, 3], [z - .04, y - .003, .05, .010]], WHITE, { sides: 20, rows: 10 });
  }
  const [, lampY, lampZ] = HEADLAMP;
  chrome.turned([0, lampY, lampZ], [0, 0, 1], [[.010, -.155], [.050, -.145], [.080, -.105], [.094, -.050], [.0985, -.016], [.103, -.008], [.104, .002], [.100, .009], [.094, .010]], WHITE, { sides: 36 });
  both(s => chrome.tube([[s * .078, .80, .515], [s * .100, lampY, lampZ - .06]], .010, WHITE));
  glow.turned([0, lampY, lampZ + .004], [0, 0, 1], [[.094, 0], [.084, .011], [.060, .019], [.030, .0235], [.008, .0245]], ([x, y]) => {
    const r = Math.hypot(x, y - lampY) / .094, rib = .92 + .08 * Math.cos(x * 420);
    return [1, .965, .88].map((c, k) => (k === 2 ? 1 - .1 * r : 1) * c * lerp(2.1, .62, smooth(Math.min(1, r))) * rib);
  }, { sides: 36 });
  // One small dial on the top yoke.
  chrome.turned([0, .955, .475], [0, .86, -.5], [[.030, -.03], [.042, -.008], [.044, .010], [.040, .014]], WHITE, { sides: 26 });
  glow.turned([0, .955, .475], [0, .86, -.5], [[.037, .0135], [.010, .0155]], [.30, .34, .36], { sides: 22 });

  // Handlebar, grips, levers and a small round mirror each side, its shell painted like the tank.
  const half = [[.0, .972, .425], [.075, .976, .42], [.20, .992, .36], [.34, .954, .279], [.405, .938, .244]];
  chrome.tube([...half.slice(1).reverse().map(([x, y, z]) => [-x, y, z]), ...half], .0125, WHITE, { sides: 12, steps: 44 });
  both(s => {
    chrome.tube([[s * .055, .915, .455], [s * .055, .976, .422]], .013, WHITE);
    dark.tube([[s * .285, .9695, .311], [s * .34, .954, .279], [s * .41, .9365, .242]], .0195, RUBBER, { sides: 14, steps: 6 });
    chrome.turned([s * .408, .937, .243], unit([s * .065, -.016, -.035]), [[.0205, 0], [.0215, .006], [.012, .014]], WHITE, { sides: 14 });
    chrome.tube([[s * .262, .972, .335], [s * .30, .972, .345], [s * .385, .945, .300]], t => .0068 - .002 * t, WHITE, { sides: 7 });
    chrome.tube([[s * .235, .984, .342], [s * .262, 1.05, .335], [s * .318, 1.105, .315]], .0052, WHITE, { sides: 8 });
    const centre = [s * .335, 1.125, .30], out = unit([s * .22, .02, 1]);
    paint.turned(centre, out, [[.0505, -.004], [.051, .002], [.046, .013], [.031, .022], [.010, .026]], PAINT, { sides: 24 });
    chrome.turned(centre, out.map(v => -v), [[.0515, -.002], [.0525, .003], [.049, .006], [.046, .0045]], WHITE, { sides: 24 });
  });

  // Tail lamp in a chrome shell, and the bracket for the plate.
  const [, tailY, tailZ] = TAIL_LAMP;
  chrome.turned([0, tailY, tailZ], [0, .12, -1], [[.012, -.085], [.034, -.055], [.042, -.02], [.0435, -.002], [.040, .003]], WHITE, { sides: 24 });
  glow.turned([0, tailY, tailZ], [0, .12, -1], [[.039, .002], [.034, .011], [.018, .017], [.005, .018]], ([x, y]) => {
    const r = Math.hypot(x, y - tailY) / .04;
    return [lerp(1.5, .62, Math.min(1, r)), lerp(.13, .012, Math.min(1, r)), lerp(.07, .012, Math.min(1, r))];
  }, { sides: 24 });
  dark.tube([[0, .565, -1.01], [0, .50, -1.055], [0, .455, -1.06]], .012, BLACK);
  return Object.fromEntries(Object.entries(parts).map(([name, { positions, normals, colors, triangles }]) => [name, { positions, normals, colors, triangles }]));
}

const PLATE = { y: .475, z: -1.082, width: .2, tilt: .16 };
let shared = null;
const geometries = new Map();

function glareTexture(THREE) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = GLARE_SIZE;
  paintGlare(canvas.getContext('2d'));
  const texture = new THREE.CanvasTexture(canvas);
  return ([x, y, w, h]) => {
    const cell = texture.clone();
    cell.repeat.set(w / GLARE_SIZE, h / GLARE_SIZE);
    cell.offset.set(x / GLARE_SIZE, 1 - (y + h) / GLARE_SIZE);
    cell.needsUpdate = true;
    return cell;
  };
}

// Lights and shade are the same for every okada, so they are made once and kept.
function materials(THREE) {
  if (shared) return shared;
  const cell = glareTexture(THREE);
  const light = (map, color) => new THREE.SpriteMaterial({ map, color, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, toneMapped: false, fog: false });
  shared = {
    glow: new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false, fog: false }),
    burst: light(cell(GLARE_CELLS.burst[0]), 0xeef5ff), streak: light(cell(GLARE_CELLS.streak), 0xe6f1ff), tail: light(cell(GLARE_CELLS.tail), 0xff2a14),
  };
  const canvas = document.createElement('canvas');
  canvas.width = 64; canvas.height = 128;
  const g = canvas.getContext('2d');
  g.scale(1, 2);
  const fade = g.createRadialGradient(32, 32, 3, 32, 32, 31);
  for (const [t, a] of [[0, .78], [.5, .42], [1, 0]]) fade.addColorStop(t, `rgba(0,0,0,${a})`);
  g.fillStyle = fade; g.fillRect(0, 0, 64, 64);
  shared.contact = new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(canvas), transparent: true, opacity: .6, depthWrite: false });
  return shared;
}

// Each bike has its own wear, over the same paint and metal. There are only a few plates, so each
// finish is kept for when that bike comes back and nothing is built again in the middle of play.
const finished = new Map();
function finishes(THREE, envMap, seed) {
  if (finished.has(seed)) return finished.get(seed);
  const chrome = { color: 0xdfe3ea, metalness: 1, roughness: .1, envMap, envMapIntensity: 2.1, fog: false };
  const made = Object.fromEntries(Object.entries({
    chrome: { ...chrome, vertexColors: true }, spokes: chrome,
    paint: { vertexColors: true, metalness: .6, roughness: .2, envMap, envMapIntensity: 2.2 },
    dark: { vertexColors: true, metalness: .2, roughness: .46, envMap, envMapIntensity: .5 },
    tyre: { vertexColors: true, metalness: 0, roughness: .82 },
  }).map(([kind, options]) => [kind, ageMaterial(THREE, new THREE.MeshStandardMaterial(options), kind, seed)]));
  for (const kind of ['chrome', 'spokes']) made[kind].defines = { ...made[kind].defines, SILVER_FINISH: '' }; // Keeps its contrast; see scene-look.js.
  finished.set(seed, made);
  return made;
}

function shapes(THREE, hasThirdSeat) {
  const key = Boolean(hasThirdSeat);
  if (!geometries.has(key)) {
    geometries.set(key, Object.fromEntries(Object.entries(mouldOkada(key)).map(([name, part]) => {
      // Corners that agree in place, direction and colour are stored once.
      const seen = new Map(), index = [], flat = { position: [], normal: [], color: [] };
      for (let i = 0; i < part.positions.length; i += 3) {
        const p = part.positions.slice(i, i + 3), n = part.normals.slice(i, i + 3), c = part.colors.slice(i, i + 3);
        const id = [...p.map(v => Math.round(v * 2e4)), ...n.map(v => Math.round(v * 200)), ...c.map(v => Math.round(v * 200))].join();
        let at = seen.get(id);
        if (at === undefined) { seen.set(id, at = seen.size); flat.position.push(...p); flat.normal.push(...n); flat.color.push(...c); }
        index.push(at);
      }
      const geometry = new THREE.BufferGeometry();
      for (const [attribute, values] of Object.entries(flat)) geometry.setAttribute(attribute, new THREE.Float32BufferAttribute(values, 3));
      geometry.setIndex(index);
      return [name, geometry];
    })));
  }
  return geometries.get(key);
}

/** Shapes the bikes ahead of time, one a moment, so none has to be made in the middle of play. */
export function prepareOkadas(THREE) {
  setTimeout(() => { shapes(THREE, false); setTimeout(() => { shapes(THREE, true); wearTexture(THREE); }, 50); }, 0);
}

/** `envMap` is what the chrome reflects. A bike's plate and its wear are its own; the rest is shared. */
export function buildOkada(THREE, plateNumber, hasThirdSeat, envMap = null) {
  const look = { ...materials(THREE), ...finishes(THREE, envMap, Number(plateNumber) || 0) }, parts = shapes(THREE, hasThirdSeat), root = new THREE.Group();
  const add = (name, parent = root) => {
    const mesh = new THREE.Mesh(parts[name], look[name]);
    mesh.name = `okada_${name}`;
    mesh.castShadow = name !== 'glow';
    mesh.receiveShadow = name === 'paint' || name === 'dark';
    parent.add(mesh);
    return mesh;
  };
  for (const name of ['paint', 'chrome', 'dark', 'glow']) add(name);
  const wheels = [AXLE, -AXLE].map(z => {
    const wheel = new THREE.Group();
    wheel.position.set(0, WHEEL_RADIUS, z);
    add('tyre', wheel); add('spokes', wheel);
    root.add(wheel);
    return wheel;
  });
  const contact = new THREE.Mesh(new THREE.PlaneGeometry(.62, 2.25), look.contact);
  contact.rotation.x = -Math.PI / 2;
  contact.position.y = .006;
  root.add(contact);
  const art = new THREE.CanvasTexture(drawIgunPlate(plateNumber));
  art.colorSpace = THREE.SRGBColorSpace;
  const plate = new THREE.Mesh(new THREE.PlaneGeometry(PLATE.width, PLATE.width / IGUN_PLATE_ASPECT),
    new THREE.MeshStandardMaterial({ map: art, alphaTest: .5, roughness: .6, side: THREE.DoubleSide }));
  plate.position.set(0, PLATE.y, PLATE.z);
  plate.rotation.set(PLATE.tilt, Math.PI, 0);
  root.add(plate);

  // Its lamps dazzle exactly as the buses' do. The street draws theirs, but it is painted before the
  // bike, which would cover its own; so these hang on the bike, a little toward the eye.
  const lights = { on: false, level: 1 };
  const place = new THREE.Vector3(), eye = new THREE.Vector3(), ahead = new THREE.Vector3(), turn = new THREE.Matrix4();
  for (const [name, at, k] of [['burst', HEADLAMP, 2], ['streak', HEADLAMP, 2], ['tail', TAIL_LAMP, 3]]) {
    const sprite = new THREE.Sprite(look[name].clone());
    sprite.name = `okada_${name}`;
    sprite.frustumCulled = false;
    sprite.renderOrder = 5;
    sprite.raycast = () => {}; // Light is nothing to click on.
    if (name === 'streak') sprite.material.rotation = GLARE_TILT;
    sprite.onBeforeRender = (_renderer, _scene, camera) => {
      const size = root.scale.x;
      place.fromArray(at).applyMatrix4(root.matrixWorld);
      eye.setFromMatrixPosition(camera.matrixWorld).sub(place);
      const far = eye.length(), distance = far / size;
      ahead.setFromMatrixColumn(root.matrixWorld, 2).normalize();
      const facing = ahead.dot(eye) / far * (k === 2 ? 1 : -1);
      const { strength, spread, length } = glareOf({ k, w: k === 2 ? 1 : .6, facing, distance });
      sprite.material.opacity = lights.on ? Math.min(1, strength * lights.level * (name === 'streak' ? .42 : 1)) : 0;
      place.addScaledVector(eye, Math.min(.4, distance * .1) * size / far);
      const wide = (name === 'streak' ? length : spread) * 2 * size;
      sprite.matrixWorld.copy(turn.makeScale(wide, name === 'streak' ? wide / 4 : wide, 1).setPosition(place));
    };
    root.add(sprite);
  }
  return {
    root, wheels, lights, grip: HANDLEBAR_GRIP,
    dispose() {
      contact.geometry.dispose(); plate.geometry.dispose(); plate.material.dispose(); art.dispose();
      root.traverse(node => { if (node.isSprite) node.material.dispose(); });
    },
  };
}
