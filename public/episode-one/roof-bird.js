// The cast bronze bird that stands over the python on the roofs of Benin's palace: a long neck, a hooked beak,
// wings cut square from sheet metal, a broad tail out to one side and two legs on a mound. Traced from a photograph.
// Its parts are given in the photograph's own points, about its middle, and scaled to `tall` street metres.
const MIDDLE = 545, FOOT = 1030, HEAD = 175, BRONZE = [0.86, 0.56, 0.25];

/** Its triangles, added to the serpent's mesh. `at` places a point; it stands at `foot` up and `o` out. */
export function buildRoofBird({ at, foot, o, tall }) {
  const out = [], unit = tall / (FOOT - HEAD), origin = at(0, 0, 0);
  const dir = v => { const far = Math.hypot(...v) || 1; return at(...v.map(n => n / far)).map((n, i) => n - origin[i]); };
  // A corner as [x, y] in the photograph and z towards the road, its normal as [a, y, o], and where it is across the feathers.
  const push = ([p, normal, groove]) => out.push(...at((p[0] - MIDDLE) * unit, foot + (FOOT - p[1]) * unit, o + p[2] * unit), ...BRONZE, 1, 4, groove, ...dir(normal));
  const quad = (p, q, r, s) => { for (const corner of [p, q, r, p, r, s]) push(corner); };

  // A round part drawn through `rings` of [x, y, z, half its width, half its depth], closed at both ends.
  function round(rings, sides = 12) {
    const loops = rings.map(([x, y, z, w, d], n) => {
      const a = rings[Math.max(0, n - 1)], b = rings[Math.min(rings.length - 1, n + 1)], run = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) || 1;
      const along = [(b[0] - a[0]) / run, (a[1] - b[1]) / run, (b[2] - a[2]) / run], swell = (a[3] + a[4] - b[3] - b[4]) / 2 / run;
      // Across the run, in the plane of the photograph, and out of it.
      const flat = Math.hypot(along[0], along[1]) || 1, side = [along[1] / flat, -along[0] / flat, 0];
      const front = [side[1] * along[2], -side[0] * along[2], side[0] * along[1] - side[1] * along[0]].map(k => -k);
      return Array.from({ length: sides + 1 }, (_, k) => {
        const turn = k / sides * Math.PI * 2, c = Math.cos(turn), s = Math.sin(turn);
        const p = [x + side[0] * c * w + front[0] * s * d, y - side[1] * c * w - front[1] * s * d, z + front[2] * s * d];
        return [p, [0, 1, 2].map(i => side[i] * c / Math.max(w, 1) * 20 + front[i] * s / Math.max(d, 1) * 20 + along[i] * swell * 20 / Math.max(w, d, 1)), 0];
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
  return out;
}

/** Burnished bronze in the night street: the lamps along its edges, the sky on its back, the serpent's light from below. */
export const roofBirdShader = `if(uv.x>3.5){
 vec3 R=reflect(-V,N);float groove=smoothstep(.0,.16,abs(fract(uv.y)-.5)),live=1.-blackout,tarnish=texture2D(weatherMap,surface.zy*.9).g;
 vec3 world=mix(vec3(.035,.04,.06),vec3(.20,.25,.40),smoothstep(-.1,1.,R.y));
 world+=vec3(1.,.74,.44)*(.12+.88*live)*(.85*exp(-pow((R.y+.16)*3.6,2.))+.9*pow(max(dot(R,normalize(vec3(.80,-.24,.55))),0.),14.));
 vec3 metal=c.rgb*(world*1.35+(.14+.40*live)*max(dot(N,normalize(vec3(.85,-.1,.3))),0.))*(.62+.38*groove)*(.72+.45*tarnish);
 metal+=vec3(.05,.95,.50)*lit*.42*max(dot(N,normalize(vec3(.35,-.92,0.))),0.)*(.5+.5*c.rgb);
 metal+=vec3(.30,.36,.50)*pow(1.-headOn,3.)*.35;
 gl_FragColor=vec4(metal*vis,1.);return;
}`;
