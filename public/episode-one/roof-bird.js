// The bird that stands over the python on the roofs of Benin's palace: a long neck, a hooked beak,
// wings cut square from sheet metal, a broad tail out to one side and two legs on a mound. Traced from a photograph,
// and bent like the python from neon tube, on a dark metal body.
// Its parts are given in the photograph's own points, about its middle, and scaled to `tall` street metres.
const MIDDLE = 545, FOOT = 1030, HEAD = 175, METAL = [0.085, 0.05, 0.05];
const RED = [1, 0.07, 0.035], ORANGE = [1, 0.4, 0.03], EYE = [1, 0.95, 0.85];

// Its glass, as [x, y] in the photograph. The outline of each part, then the feathers inside it.
const BODY = [[500, 262], [499, 320], [495, 380], [488, 430], [478, 470], [468, 530], [464, 610], [460, 700], [464, 770], [492, 828], [543, 850], [594, 828],
  [622, 770], [630, 700], [626, 610], [616, 530], [600, 470], [583, 430], [569, 380], [564, 320], [566, 262], [574, 226], [566, 192], [534, 174], [503, 190], [496, 226], [500, 262]];
const BEAK = [[492, 192], [474, 199], [459, 218], [459, 244], [472, 270]];
const WING_LEFT = [[470, 444], [372, 452], [376, 540], [384, 626], [440, 642], [462, 656]];
const WING_RIGHT = [[602, 440], [698, 434], [724, 492], [750, 548], [712, 560], [734, 606], [754, 664], [694, 600], [654, 612], [632, 642]];
const TAIL = [[460, 690], [330, 668], [218, 660], [242, 740], [260, 810], [290, 852], [455, 842], [486, 826]];
const TIP = [[630, 734], [650, 738], [718, 770], [660, 810], [606, 824]];
const FEATHERS = [
  [[458, 498], [404, 500]], [[456, 546], [408, 548]], [[454, 594], [414, 594]],
  [[622, 488], [694, 488]], [[630, 534], [706, 530]], [[634, 580], [686, 572]],
  [[450, 722], [266, 704]], [[450, 762], [280, 752]], [[462, 804], [296, 806]],
];

/** Its triangles, added to the serpent's mesh. `at` places a point; it stands at `foot` up and `o` out. */
export function buildRoofBird({ at, foot, o, tall }) {
  const out = [], unit = tall / (FOOT - HEAD), origin = at(0, 0, 0);
  const dir = v => { const far = Math.hypot(...v) || 1; return at(...v.map(n => n / far)).map((n, i) => n - origin[i]); };
  // A corner as [x, y] in the photograph and z towards the road, its normal as [a, y, o], and where it is across the feathers.
  const push = ([p, normal, groove, color = METAL, kind = 4]) => out.push(...at((p[0] - MIDDLE) * unit, foot + (FOOT - p[1]) * unit, o + p[2] * unit), ...color, 1, kind, groove, ...dir(normal));
  const quad = (p, q, r, s) => { for (const corner of [p, q, r, p, r, s]) push(corner); };

  // A round part drawn through `rings` of [x, y, z, half its width, half its depth], closed at both ends.
  function round(rings, sides = 12, color = METAL, kind = 4) {
    const loops = rings.map(([x, y, z, w, d], n) => {
      const a = rings[Math.max(0, n - 1)], b = rings[Math.min(rings.length - 1, n + 1)], run = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) || 1;
      const along = [(b[0] - a[0]) / run, (a[1] - b[1]) / run, (b[2] - a[2]) / run], swell = (a[3] + a[4] - b[3] - b[4]) / 2 / run;
      // Across the run, in the plane of the photograph, and out of it.
      const flat = Math.hypot(along[0], along[1]) || 1, side = [along[1] / flat, -along[0] / flat, 0];
      const front = [side[1] * along[2], -side[0] * along[2], side[0] * along[1] - side[1] * along[0]].map(k => -k);
      return Array.from({ length: sides + 1 }, (_, k) => {
        const turn = k / sides * Math.PI * 2, c = Math.cos(turn), s = Math.sin(turn);
        const p = [x + side[0] * c * w + front[0] * s * d, y - side[1] * c * w - front[1] * s * d, z + front[2] * s * d];
        return [p, [0, 1, 2].map(i => side[i] * c / Math.max(w, 1) * 20 + front[i] * s / Math.max(d, 1) * 20 + along[i] * swell * 20 / Math.max(w, d, 1)), 0, color, kind];
      });
    });
    for (let n = 1; n < loops.length; n++) for (let k = 1; k <= sides; k++) quad(loops[n - 1][k - 1], loops[n][k - 1], loops[n][k], loops[n - 1][k]);
  }
  // A plate cut to `outline`, its faces slightly domed, with feathers scored along `grain`. `depth` gives z at a point.
  function plate(outline, thick, depth, grain) {
    const middle = [0, 1].map(k => outline.reduce((sum, p) => sum + p[k], 0) / outline.length);
    const face = way => (p, rim) => {
      const z = depth(p) + way * thick * (rim ? 0.3 : 1), lean = rim ? 0.45 : 0;
      const far = Math.hypot(p[0] - middle[0], p[1] - middle[1]) || 1;
      return [[p[0], p[1], z], [(p[0] - middle[0]) / far * lean, (middle[1] - p[1]) / far * lean, way], (p[0] * grain[0] + p[1] * grain[1]) / 34];
    };
    for (const way of [1, -1]) outline.forEach((p, n) => {
      const q = outline[(n + 1) % outline.length], put = face(way), inner = c => middle.map((m, k) => m + (c[k] - m) * 0.82);
      quad(put(p, true), put(q, true), put(inner(q)), put(inner(p)));
      for (const corner of [put(inner(p)), put(inner(q)), put(middle)]) push(corner);
      if (way > 0) {
        const edge = [-(q[1] - p[1]), -(q[0] - p[0]), 0].map(k => -k), outward = (edge[0] * (p[0] - middle[0]) - edge[1] * (p[1] - middle[1])) < 0 ? edge.map(k => -k) : edge;
        const rim = (c, side) => [[c[0], c[1], depth(c) + side * thick * 0.3], outward, 0];
        quad(rim(p, -1), rim(q, -1), rim(q, 1), rim(p, 1));
      }
    });
  }

  // Glass tube through `points`, as [x, y, z], its corners bent round. `along` gives where a point is in the light's run.
  function tube(points, radius, color, kind, along, bends = 3) {
    const SIDES = 7, line = [points[0]];
    for (let n = 1; n < points.length; n++) {
      const a = points[n - 1], b = points[n], steps = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) / 20));
      for (let k = 1; k <= steps; k++) line.push(a.map((v, i) => v + (b[i] - v) * k / steps));
    }
    for (let pass = 0; pass < bends; pass++) {
      const was = line.map(point => point.slice());
      for (let n = 1; n < line.length - 1; n++) line[n] = was[n].map((v, k) => v * 0.5 + (was[n - 1][k] + was[n + 1][k]) * 0.25);
    }
    const ring = line.map((point, n) => {
      const a = line[Math.max(0, n - 1)], b = line[Math.min(line.length - 1, n + 1)], run = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      const nx = -(b[1] - a[1]) / run, ny = (b[0] - a[0]) / run;
      return Array.from({ length: SIDES + 1 }, (_, k) => {
        const turn = k / SIDES * Math.PI * 2, c = Math.cos(turn), d = Math.sin(turn);
        return [[point[0] + nx * c * radius, point[1] + ny * c * radius, point[2] + d * radius], [nx * c, -ny * c, d], along(point), color, kind];
      });
    });
    for (let n = 1; n < ring.length; n++) for (let k = 1; k <= SIDES; k++) quad(ring[n - 1][k - 1], ring[n][k - 1], ring[n][k], ring[n - 1][k]);
  }

  // The mound, in two rough steps, with the feet let into it.
  round([[545, 1185, 0, 185, 150], [545, 1030, 0, 168, 135], [543, 985, 0, 150, 118], [541, 935, 0, 122, 96], [540, 905, 0, 96, 74], [540, 896, 0, 2, 2]], 14);
  for (const [x, knee] of [[472, 462], [616, 622]]) {
    round([[x, 925, 6, 27, 27], [x, 890, 6, 22, 22], [(x + knee) / 2, 850, 0, 19, 19], [knee, 810, -4, 27, 30], [knee, 770, -4, 30, 34]], 10);
    for (const toe of [-1, 0, 1]) round([[x, 905, 20, 13, 13], [x + toe * 26, 905, 58, 11, 11], [x + toe * 40, 916, 88, 4, 4]], 6);
  }
  // The body, its breast forward, up into the neck; then the head, and the beak hooked down to the left.
  round([[545, 850, -6, 4, 4], [543, 828, -6, 52, 50], [543, 770, -4, 80, 72], [546, 700, 2, 84, 74], [546, 610, 6, 80, 70], [544, 530, 6, 72, 62], [540, 470, 6, 58, 52],
    [536, 430, 4, 46, 45], [532, 380, 0, 36, 36], [531, 320, 0, 32, 32], [532, 262, 2, 33, 33], [534, 228, 4, 40, 42], [532, 200, 6, 40, 42], [530, 180, 6, 24, 26], [530, 174, 6, 2, 2]], 14);
  round([[520, 205, 12, 30, 30], [492, 200, 14, 27, 23], [472, 210, 15, 21, 17], [461, 232, 15, 14, 11], [466, 256, 15, 6, 5], [472, 268, 15, 1, 1]], 10);
  // The square wings, swept a little back. The right one is notched at the tip.
  plate([[372, 452], [440, 444], [508, 438], [526, 540], [506, 664], [440, 642], [384, 626], [376, 540]], 11, p => 14 - Math.max(0, 500 - p[0]) * 0.2, [0.25, 1]);
  plate([[590, 440], [645, 440], [698, 434], [724, 492], [748, 548], [716, 560], [734, 606], [752, 660], [694, 600], [654, 612], [634, 664], [586, 644]], 11, p => 14 - Math.max(0, p[0] - 590) * 0.2, [-0.3, 1]);
  // The tail, a broad fan low on the left, and the tip of it seen past the body on the right.
  plate([[220, 660], [330, 668], [455, 690], [520, 700], [520, 830], [455, 842], [290, 852], [262, 810], [244, 740]], 13, p => -24 - Math.max(0, 520 - p[0]) * 0.42, [0.1, 1]);
  plate([[600, 735], [645, 738], [716, 770], [660, 810], [600, 822]], 12, p => -10 - Math.max(0, p[0] - 600) * 0.3, [0.1, 1]);

  // The glass: its outline, lit from the beak to the feet, just in front of each part.
  const wing = x => 32 - Math.max(0, 500 - x, x - 590) * 0.2, fan = x => x > 560 ? 10 - Math.max(0, x - 600) * 0.3 : -4 - Math.max(0, 520 - x) * 0.42;
  const down = ([, y]) => (y - HEAD) / (FOOT - HEAD), on = (points, depth) => points.map(([x, y]) => [x, y, depth(x)]);
  tube(on(BODY, () => 12), 13, RED, 5, down, 2);
  tube(on(BEAK, () => 22), 12, RED, 5, down, 1);
  for (const part of [WING_LEFT, WING_RIGHT]) tube(on(part, wing), 12, RED, 5, down, 2);
  for (const part of [TAIL, TIP]) tube(on(part, fan), 12, RED, 5, down, 2);
  for (const [x, knee] of [[472, 462], [616, 622]]) {
    tube([[knee, 800, 30], [x, 894, 32]], 11, RED, 5, down, 0);
    tube([[x - 44, 912, 84], [x - 20, 896, 52], [x, 890, 34], [x + 20, 896, 52], [x + 44, 912, 84]], 9, RED, 5, down, 1);
  }
  // The feathers run outward from the body, and bent tubes lie down its breast like the serpent's scales.
  for (const feather of FEATHERS) tube(on(feather, feather[0][1] > 680 ? fan : wing), 8.5, ORANGE, 6, ([x]) => Math.abs(x - MIDDLE) / 330, 0);
  for (let y = 520; y < 800; y += 52) tube([-44, -24, 0, 24, 44].map(x => [545 + x, y + 26 - Math.abs(x) * 0.6, 14 + 74 * Math.sqrt(1 - (x / 84) ** 2)]), 8.5, ORANGE, 6, () => (y - 520) / 560, 1);
  // One round eye: the head is seen from the side.
  round([[526, 200, 44, 1, 1], [526, 202, 44, 7, 7], [526, 211, 44, 10, 10], [526, 220, 44, 7, 7], [526, 222, 44, 1, 1]], 10, EYE, 7);
  return out;
}

/** Its dark metal and its glass. The round of light starts at its beak, and passes from its feet into the serpent. */
export const roofBirdShader = level => `if(uv.x>3.5){
 vec2 w=vec2(uv.y,1.-headOn);float on=(1.-blackout)*restrike;
 if(uv.x<4.5){
  float groove=smoothstep(.0,.16,abs(fract(w.x)-.5));
  vec3 metal=c.rgb*(.6+.5*headOn)*(.6+.4*groove)*(.5+.9*amb);
  gl_FragColor=vec4((metal+vec3(.17,.022,.018)*on*(.35+.65*groove)*(.45+.55*headOn)+vec3(.12,.08,.10)*pow(w.y,3.)*(.3+amb))*vis,1.);return;
 }
 float beat=uv.x<5.5?1.:uv.x<6.5?(windTime>0.?.45+.75*smoothstep(.25,.85,.5+.5*sin(w.x*6.-windTime*4.)):1.):1.;
 float shine=(${level('(uv.x<5.5?w.x-1.:-.1)*.16')})*on*beat;
 vec3 dead=vec3(.13,.108,.118)*(.35+.65*headOn)*(.4+amb);
 vec3 gas=c.rgb*(.80+.45*headOn)+vec3(.62,.36,.26)*pow(headOn,4.)*(.35+.65*shine);
 gl_FragColor=vec4(mix(dead,gas*min(shine,1.35),clamp(shine*2.,0.,1.))*vis,1.);return;
}`;
