// The python that comes down the roof of Benin's palace, tail at the ridge and head to the ground, bent here
// from neon tube on a dark scaled body. Its bends are traced from a photograph of the palace turret.
// Everything is in street metres: `a` along the front, `y` up and `o` out towards the road.
import { roofBirdShader } from './roof-bird.js?v=red-home-v1';

const TRACE = [
  [415, 195], [418, 235], [405, 285], [410, 325], [412, 365], [401, 400], [397, 430], [406, 458], [389, 486], [411, 511], [403, 542],
  [418, 566], [402, 592], [429, 633], [407, 672], [426, 702], [397, 746], [413, 776], [401, 812], [407, 850], [407, 905],
];
const WIDER = 3.5; // Its bends are opened out a little, to be read from across the street.
// Home's neon is red, orange and pink. The serpent is pink, as red would be lost on the wall.
const PINK = [1, 0.1, 0.52], ORANGE = [1, 0.4, 0.03], SCALE = [0.05, 0.03, 0.038];

/** Glass bends in curves: lets every point between the ends settle toward its neighbours. */
function ease(line, times) {
  for (let pass = 0; pass < times; pass++) {
    const was = line.map(point => point.slice());
    for (let n = 1; n < line.length - 1; n++) for (const k of [0, 1]) line[n][k] = was[n][k] * 0.5 + (was[n - 1][k] + was[n + 1][k]) * 0.25;
  }
}

/** The line of its back from tail to nose, as [a, y] in a run `high` tall, with how far along each point is. */
export function serpentLine(high, count = 150) {
  const top = TRACE[0][1], unit = high / (TRACE.at(-1)[1] - top);
  const points = TRACE.map(([x, y]) => [(x - 409) * unit * WIDER, (top - y) * unit]), line = [];
  for (let n = 0; n < count; n++) {
    const at = n / (count - 1) * (points.length - 1), i = Math.min(points.length - 2, Math.floor(at)), t = at - i;
    const [p, q, r, s] = [-1, 0, 1, 2].map(k => points[Math.min(points.length - 1, Math.max(0, i + k))]);
    line.push([0, 1].map(k => 0.5 * (2 * q[k] + (r[k] - p[k]) * t + (2 * p[k] - 5 * q[k] + 4 * r[k] - s[k]) * t * t + (3 * q[k] - p[k] - 3 * r[k] + s[k]) * t ** 3)));
  }
  ease(line, 9);
  let far = 0;
  const along = line.map((point, n) => n ? far += Math.hypot(point[0] - line[n - 1][0], point[1] - line[n - 1][1]) : 0);
  return { line, along: along.map(one => one / far), length: far };
}
/** Half its width at `s`, from the tail (0) to the nose (1): it swells slowly, narrows at the neck and ends in a diamond. */
export function serpentWidth(s) {
  const smooth = (a, b) => { const t = Math.min(1, Math.max(0, (s - a) / (b - a))); return t * t * (3 - 2 * t); };
  if (s > 0.955) return 0.145 * (1 - s) / 0.045;
  return 0.018 + 0.054 * smooth(0, 0.3) - 0.014 * smooth(0.84, 0.92) + 0.087 * smooth(0.925, 0.955);
}

/** Its triangles, as the street's own meshes hold them. `at` places a point; the tail starts at `top` and it stands at `o`. */
export function buildSerpent({ at, top, high, o }) {
  const out = [], origin = at(0, 0, 0), dir = v => { const p = at(...v); return p.map((n, i) => n - origin[i]); };
  const { line, along, length } = serpentLine(high);
  const push = (p, color, kind, s, normal) => out.push(...at(p[0], top + p[1], o + p[2]), ...color, 1, kind, s, ...dir(normal));
  const quad = (p, q, r, s) => { for (const corner of [p, q, r, p, r, s]) push(...corner); };
  const sideways = line.map((_, n) => {
    const a = line[Math.max(0, n - 1)], b = line[Math.min(line.length - 1, n + 1)], far = Math.hypot(b[0] - a[0], b[1] - a[1]);
    return [-(b[1] - a[1]) / far, (b[0] - a[0]) / far];
  });
  const beside = (n, share) => { const w = serpentWidth(along[n]) * share; return [line[n][0] + sideways[n][0] * w, line[n][1] + sideways[n][1] * w]; };
  // Glass tube through `points`, as [a, y, s], drawn round its front. Its back is never seen.
  function tube(points, radius, z, color, kind) {
    const SIDES = 5, ring = points.map((point, n) => {
      const a = points[Math.max(0, n - 1)], b = points[Math.min(points.length - 1, n + 1)], far = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      const nx = -(b[1] - a[1]) / far, ny = (b[0] - a[0]) / far;
      return Array.from({ length: SIDES }, (_, k) => {
        const turn = (k / (SIDES - 1) * 1.3 - 0.15) * Math.PI, c = Math.cos(turn), d = Math.sin(turn);
        return [[point[0] + nx * c * radius, point[1] + ny * c * radius, z + d * radius], color, kind, point[2], [nx * c, ny * c, d]];
      });
    });
    for (let n = 1; n < ring.length; n++) for (let k = 1; k < SIDES; k++) quad(ring[n - 1][k - 1], ring[n][k - 1], ring[n][k], ring[n - 1][k]);
  }
  // The body: a low dome, a little wider than the tubes along its edges.
  const DOME = [[-1.35, -0.06], [-0.7, 0.012], [0, 0.03], [0.7, 0.012], [1.35, -0.06]];
  const body = line.map((_, n) => DOME.map(([share, z]) => {
    const [x, y] = beside(n, share), lean = share * 0.7, front = Math.sqrt(1 - lean * lean);
    return [[x, y, z], SCALE, 2, along[n], [sideways[n][0] * lean, sideways[n][1] * lean, front]];
  }));
  for (let n = 1; n < body.length; n++) for (let k = 1; k < DOME.length; k++) quad(body[n - 1][k - 1], body[n][k - 1], body[n][k], body[n - 1][k]);
  // One run of tube down either side, meeting at the nose.
  for (const way of [-1, 1]) {
    const run = line.map((_, n) => beside(n, way)), neck = along.findIndex(s => s > 0.915), back = run.slice(0, neck);
    ease(back, 10); // The inside of a bend would pinch.
    tube([...back, ...run.slice(neck)].map((point, n) => [...point, along[n]]), 0.025, 0.02, PINK, 0);
  }
  // Its scales: short bent tubes across the back, each pointing the way it goes.
  const place = s => {
    const n = Math.max(1, along.findIndex(one => one >= s)), t = (s - along[n - 1]) / (along[n] - along[n - 1]);
    const mix = list => [0, 1].map(k => list[n - 1][k] + (list[n][k] - list[n - 1][k]) * t);
    return { point: mix(line), side: mix(sideways) };
  };
  const count = Math.round(length / 0.13);
  for (let i = 2; i < count; i++) {
    const s = i / count, w = serpentWidth(s) * 0.6;
    if (s > 0.925 || w < 0.02) continue;
    const { point: [x, y], side: [sx, sy] } = place(s), dx = sy, dy = -sx, back = 0.04;
    tube([-1, -0.5, 0, 0.5, 1].map(t => [x + sx * w * t - dx * back * t * t, y + sy * w * t - dy * back * t * t, s]), 0.015, 0.045, ORANGE, 1);
  }
  // Two eyes, high on the head.
  const { point: [x, y], side: [sx, sy] } = place(0.95);
  for (const way of [-1, 1]) tube([[x + sx * way * 0.052 - 0.001, y + sy * way * 0.052 + 0.02, 0.95], [x + sx * way * 0.052, y + sy * way * 0.052 - 0.02, 0.95]], 0.017, 0.045, [1, 0.95, 0.85], 3);
  return out;
}

// A round of seven seconds: the light strikes at the bird's beak, passes into the tail and runs down to the head, then ripples along it, then sinks.
const LIFE = `float round7=windTime>0.?mod(windTime,7.):4.5,reach=round7*.62-.16;`;
const level = s => `mix(.58,1.1,smoothstep(0.,.07,reach-${s})*(1.-smoothstep(6.1,7.,round7)))+.75*exp(-pow((reach-${s}-.03)*15.,2.))`;
/** How its glass and its body look, in the street's own shader. */
export const serpentShader = `if(mode==26){
 ${LIFE}float s=uv.y,lit=(${level('s')})*(1.-blackout)*restrike;
 vec3 N=normalize(n),V=normalize(eye-surface);float headOn=abs(dot(N,V)),ripple=.5+.5*sin(s*46.-windTime*5.);
 ${roofBirdShader(level)}
 if(uv.x>1.5&&uv.x<2.5){
  // Burnished scales, catching the glass beside them.
  float scale=abs(fract(s*92.)-.5)*2.;vec3 metal=c.rgb*(.7+.9*pow(headOn,5.))*(.55+.45*scale)*(.5+.9*amb);
  gl_FragColor=vec4((metal+vec3(.11,.012,.05)*lit*(.45+.55*scale))*vis,1.);return;
 }
 float glow=lit*(uv.x<.5?.86+.14*ripple:uv.x<1.5?.30+.95*smoothstep(.3,.8,ripple):.8+.5*smoothstep(.9,1.,reach));
 vec3 dead=vec3(.125,.108,.10)*(.35+.65*headOn)*(.4+amb);
 vec3 gas=c.rgb*(.80+.45*headOn)+vec3(.62,.46,.50)*pow(headOn,4.)*(.35+.65*glow);
 gl_FragColor=vec4(mix(dead,gas*min(glow,1.35),clamp(glow*2.,0.,1.))*vis,1.);return;
}`;
/** Its light on the gable behind it. `place` is its distance from the door home, along x and z, then its foot and top. */
export const serpentLight = ([x, z, foot, top]) => `if(homeDoor.w>0.&&architecture&&blackout<1.){
 vec3 from=vec3(homeDoor.x+${x.toFixed(3)},clamp(surface.y,${foot.toFixed(2)},${top.toFixed(2)}),homeDoor.z+${z.toFixed(3)});
 vec3 d=surface-from;float dd=dot(d,d);
 if(dd<7.&&d.x<.4){${LIFE}float s=(${top.toFixed(2)}-from.y)/${(top - foot).toFixed(2)};vec3 L=-d*inversesqrt(max(dd,.001));
  archDirect+=vec3(1.,.10,.22)*(${level('s')})*(1.-blackout)*restrike*.42/(dd+.30)*(1.-dd/7.)*(.25+.75*max(dot(nn,L),0.));}
}`;
