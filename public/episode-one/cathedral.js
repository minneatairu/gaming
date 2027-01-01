// The way home: a cathedral in Benin's ribbed red and white mud, after the Holy Aruosa Cathedral. Its
// left gate stands open on home; the others are shut. Only what has real depth is built here. The ribs
// on the gable, the block joints and the weather are worked out as it is drawn, in `churchSurface`.
// Everything is in street metres: `a` along the front, from left to right as you face it, `o` out
// towards the road from the main wall, and `y` up.

const RED = '#B92E1D', DEEP_RED = '#8E2317', WHITE = '#CCC8BD', DARK = '#0B0909', BAR = '#9E2014';
const RIBBED = 23, BLOCK = 24, PAINTED = 25, PLAIN = 9, IRON = 13, TIN = 10;
const WALL = 10.2, BACK = 14.9;         // The main wall and the rear, measured from the middle of the road.
const HALF = 8.2, CEILING = 3.25, WING_TOP = 3.85;
const PORCH = { half: 3.55, out: 3.3, ceiling: 3.45, top: 4.3 };
const WING_OUT = 1.85;
const GABLE = { half: 6.6, out: 1, eave: 4.55, peak: 8.35 };
const RIB = 0.17;
export const ENTRANCE = { a: -7.1, width: 1.5, height: 2.75 };
export const CATHEDRAL_DEPTH = BACK - WALL;

/** How high the red gable stands at `a`. */
export const gableTop = a => GABLE.eave + (GABLE.peak - GABLE.eave) * Math.max(0, 1 - Math.abs(a) / GABLE.half);

/** Builds it on the left of the road around `z`, with the street's own `face` and `rod`. */
export function buildCathedral({ z, face, bulb }) {
  const X = o => -(WALL - o), at = (a, y, o) => [X(o), y, z + a];
  const tone = (hex, k) => `#${[1, 3, 5].map(i => Math.min(255, Math.round(parseInt(hex.slice(i, i + 2), 16) * k)).toString(16).padStart(2, '0')).join('')}`;
  // The height and place of the edge of the roof over what is being built, for its shade.
  const OPEN = [0, 0], UNDER_WING = [CEILING, WALL - WING_OUT], UNDER_PORCH = [PORCH.ceiling, WALL - PORCH.out];
  let cover = UNDER_WING;
  // A flat piece given by its corners, turned to face `out` (in a, y, o).
  function panel(corners, out, color, mat) {
    const [p, q, r] = corners, u = q.map((v, i) => v - p[i]), v = r.map((w, i) => w - q[i]);
    const facing = (u[1] * v[2] - u[2] * v[1]) * out[0] + (u[2] * v[0] - u[0] * v[2]) * out[1] + (u[0] * v[1] - u[1] * v[0]) * out[2];
    // Going from (a, y, o) to the street's axes mirrors a shape once, so it is turned back here.
    const turned = facing > 0, order = turned ? corners.slice().reverse() : corners;
    face(order.map(c => at(...c)), color, mat, order.map(() => cover));
  }
  /** A block from `a0` to `a1`, `y0` to `y1` and `o0` to `o1`, without the sides named in `skip`. */
  function block(a0, a1, y0, y1, o0, o1, color, mat, skip = '') {
    const has = side => !skip.includes(side);
    if (has('f')) panel([[a0, y0, o1], [a1, y0, o1], [a1, y1, o1], [a0, y1, o1]], [0, 0, 1], color, mat);
    if (has('l')) panel([[a0, y0, o0], [a0, y0, o1], [a0, y1, o1], [a0, y1, o0]], [-1, 0, 0], tone(color, 0.96), mat);
    if (has('r')) panel([[a1, y0, o0], [a1, y0, o1], [a1, y1, o1], [a1, y1, o0]], [1, 0, 0], tone(color, 0.96), mat);
    if (has('t')) panel([[a0, y1, o0], [a1, y1, o0], [a1, y1, o1], [a0, y1, o1]], [0, 1, 0], color, mat);
    if (has('b')) panel([[a0, y0, o0], [a1, y0, o0], [a1, y0, o1], [a0, y0, o1]], [0, -1, 0], tone(color, 0.8), mat);
  }
  // A band of hand-laid ribs that really stand out, round the front and sides of a pillar. No two are
  // quite as thick or as level as each other.
  function ribs(a0, a1, y0, y1, o0, o1, color) {
    const rows = Math.max(1, Math.round((y1 - y0) / RIB)), high = (y1 - y0) / rows;
    const SHAPE = [[0, 0], [0.16, 0.8], [0.62, 1], [0.86, 0.55], [1, 0]];
    for (let row = 0; row < rows; row++) {
      const odd = Math.sin(row * 12.9898 + a0 * 78.233), lean = Math.sin(row * 4.1 + a0 * 31) * 0.014, thick = 0.042 * (1 + 0.3 * odd);
      for (let i = 0; i < SHAPE.length - 1; i++) {
        const [low, swellLow] = SHAPE[i], [top, swellTop] = SHAPE[i + 1];
        const ring = (share, swell) => {
          const y = y0 + (row + share) * high, out = swell * thick, sag = row && row < rows - 1 ? lean : 0;
          return [[a0 - out, y - sag, o0], [a0 - out, y - sag, o1 + out], [a1 + out, y + sag, o1 + out], [a1 + out, y + sag, o0]];
        };
        const under = ring(low, swellLow), over = ring(top, swellTop), shadeOf = i === 0 ? 0.62 : i === 3 ? 0.9 : 1;
        for (const [n, out] of [[0, [-1, 0, 0]], [1, [0, 0, 1]], [2, [1, 0, 0]]])
          panel([under[n], under[n + 1], over[n + 1], over[n]], out, tone(color, shadeOf), PAINTED);
      }
    }
  }
  const solids = [], beams = [];
  const solid = (a0, a1, y0, y1, o0, o1) => { const box = [X(o0), y0, z + a0, X(o1), y1, z + a1]; solids.push(box); return box; };
  const ribbedPillar = (a0, a1, high, o0, o1) => {
    block(a0 + 0.01, a1 - 0.01, 0, high, o0, o1 - 0.01, tone(WHITE, 0.6), PAINTED, 'tb');
    ribs(a0, a1, 0.02, high - 0.12, o0, o1, WHITE);
    solid(a0, a1, 0, high, o0, o1);
  };
  const blockPillar = (a0, a1, high, o0, o1) => {
    block(a0, a1, 0.66, high, o0, o1, WHITE, BLOCK, 'tb');
    block(a0 + 0.01, a1 - 0.01, 0, 0.7, o0, o1 - 0.01, tone(WHITE, 0.6), PAINTED, 'tb');
    ribs(a0, a1, 0.02, 0.7, o0, o1, WHITE);
    solid(a0, a1, 0, high, o0, o1);
  };
  const bar = (a0, a1, y0, y1, o, thick = 0.045) => block(a0, a1, y0, y1, o - thick / 2, o + thick / 2, BAR, IRON);
  // Upright bars with short ties between them, one high, one low, like the real gates.
  function gate(a0, a1, high, o) {
    const count = Math.round((a1 - a0) / 0.2), step = (a1 - a0) / count, w = 0.024;
    for (let i = 0; i <= count; i++) bar(a0 + i * step - w, a0 + i * step + w, 0.05, high, o);
    for (const y of [0.06, high - 0.42, high - 0.05]) bar(a0, a1, y, y + 0.05, o);
    for (let i = 0; i < count; i++) for (const y of i % 2 ? [0.78, 1.62] : [0.42, 1.2, 2.04])
      if (y < high - 0.5) bar(a0 + i * step, a0 + (i + 1) * step, y, y + 0.045, o);
  }

  // The body behind it all, and the walls seen between the pillars.
  const open = [ENTRANCE.a - ENTRANCE.width / 2, ENTRANCE.a + ENTRANCE.width / 2];
  block(-HALF, HALF, 0, WING_TOP, WALL - BACK, 0, tone(WHITE, 0.86), PAINTED, 'tb');
  solids.push([-BACK, 0, z - HALF, -WALL, WING_TOP, z + HALF]);

  // Left to right, one wing. The right is its mirror, with its outer gate shut.
  for (const way of [-1, 1]) {
    const span = (near, far) => way < 0 ? [-far, -near] : [near, far];
    ribbedPillar(...span(7.87, HALF), CEILING, 0, 1.45);
    ribbedPillar(...span(5.5, 6.33), CEILING, 0, 1.3);
    blockPillar(...span(4.45, 5.5), CEILING, 0, 1.62);
    const [a0, a1] = span(PORCH.half - 0.1, 4.45);
    panel([[a0, 0, 0.03], [a1, 0, 0.03], [a1, CEILING, 0.03], [a0, CEILING, 0.03]], [0, 0, 1], DARK, 0);
    gate(a0, a1, 2.85, 0.75);
    solid(a0, a1, 0, CEILING, 0, 0.8);
    const edge = span(PORCH.half, HALF + 0.12);
    cover = OPEN;
    block(...edge, CEILING, WING_TOP, 0, WING_OUT, RED, PAINTED, 'b');
    cover = UNDER_WING;
    panel([[edge[0], CEILING, 0], [edge[1], CEILING, 0], [edge[1], CEILING, WING_OUT], [edge[0], CEILING, WING_OUT]], [0, -1, 0], tone(WHITE, 0.82), PAINTED);
    beams.push([X(0), CEILING, z + edge[0], X(WING_OUT), WING_TOP, z + edge[1]]);
  }
  // The shut gate on the far right, and the open one on the left with a leaf folded back on either side.
  panel([[-open[1], 0, 0.03], [-open[0], 0, 0.03], [-open[0], 2.95, 0.03], [-open[1], 2.95, 0.03]], [0, 0, 1], DARK, 0);
  gate(-open[1], -open[0], 2.95, 0.85);
  solid(-open[1], -open[0], 0, CEILING, 0, 0.9);
  for (const [a, way] of [[open[0], 1], [open[1], -1]]) for (let i = 0; i < 4; i++) {
    const o = 0.3 + i * 0.2, hang = a + way * 0.075;
    block(hang - 0.02, hang + 0.02, 0.05, 2.9, o - 0.022, o + 0.022, BAR, IRON);
    if (i < 3) for (const y of [0.06, 2.5, 2.85, ...(i % 2 ? [0.78, 1.62] : [0.42, 1.2, 2.04])]) block(hang - 0.018, hang + 0.018, y, y + 0.045, o, o + 0.2, BAR, IRON);
  }

  // The porch stands forward, on two great pillars.
  cover = UNDER_PORCH;
  for (const way of [-1, 1]) {
    const span = (near, far) => way < 0 ? [-far, -near] : [near, far];
    blockPillar(...span(2.35, 3.45), PORCH.ceiling, 0.8, 2.85);
    ribbedPillar(...span(1.35, 2.36), PORCH.ceiling, 0.8, 2.5);
    block(...span(1.35, 3.45), 0, PORCH.ceiling, 0, 0.82, tone(WHITE, 0.8), PAINTED, 'tb');
    solid(...span(1.35, 3.45), 0, PORCH.ceiling, 0, 0.82);
  }
  cover = OPEN;
  block(-PORCH.half, PORCH.half, PORCH.ceiling, PORCH.top, 0, PORCH.out, RED, PAINTED, 'b');
  cover = UNDER_PORCH;
  panel([[-PORCH.half, PORCH.ceiling, 0], [PORCH.half, PORCH.ceiling, 0], [PORCH.half, PORCH.ceiling, PORCH.out], [-PORCH.half, PORCH.ceiling, PORCH.out]], [0, -1, 0], tone(WHITE, 0.85), PAINTED);
  beams.push([X(0), PORCH.ceiling, z - PORCH.half, X(PORCH.out), PORCH.top, z + PORCH.half]);
  panel([[-1.36, 0, 0.9], [1.36, 0, 0.9], [1.36, PORCH.ceiling, 0.9], [-1.36, PORCH.ceiling, 0.9]], [0, 0, 1], DARK, 0);
  block(-0.62, -0.02, 0.1, 2.5, 0.92, 0.96, DEEP_RED, 12, 'b');
  block(0.02, 0.62, 0.1, 2.5, 0.92, 0.96, DEEP_RED, 12, 'b');
  gate(-1.33, 1.33, 3.2, 1.7);
  solid(-1.36, 1.36, 0, PORCH.ceiling, 0.82, 1.75);
  // The crossed ceremonial blades on the gate, in outline.
  for (const way of [-1, 1]) {
    const leaf = [[-0.34, 1.12], [-0.25, 1.24], [0.1, 1.66], [0.16, 1.86], [0.34, 2.0], [0.3, 1.78], [0.2, 1.56], [-0.22, 1.14]];
    leaf.forEach(([a, y], i) => {
      const [b, v] = leaf[(i + 1) % leaf.length], run = Math.hypot(b - a, v - y), n = [(y - v) / run * 0.014, (b - a) / run * 0.014];
      panel([[way * (a - n[0]), y - n[1], 1.745], [way * (b - n[0]), v - n[1], 1.745], [way * (b + n[0]), v + n[1], 1.745], [way * (a + n[0]), y + n[1], 1.745]], [0, 0, 1], '#3A0E0A', IRON);
    });
  }

  // The red gable, its raised edge and the ribbed strips that divide it.
  const { half, out, eave, peak } = GABLE;
  cover = OPEN;
  panel([[-half, WING_TOP, out], [half, WING_TOP, out], [half, eave, out], [0, peak, out], [-half, eave, out]], [0, 0, 1], RED, RIBBED);
  for (const way of [-1, 1]) {
    for (const [a, wide] of [[1.95, 0.62], [4.05, 0.62], [6.3, 0.5]]) {
      const a0 = way * (a - wide / 2), a1 = way * (a + wide / 2), stand = out + 0.13, drop = 0.2;
      const y0 = gableTop(a0) - drop, y1 = gableTop(a1) - drop;
      panel([[a0, WING_TOP, stand], [a1, WING_TOP, stand], [a1, y1, stand], [a0, y0, stand]], [0, 0, 1], tone(RED, 1.05), RIBBED);
      for (const [side, y, face2] of [[a0, y0, -way], [a1, y1, way]]) panel([[side, WING_TOP, out], [side, WING_TOP, stand], [side, y, stand], [side, y, out]], [face2, 0, 0], tone(RED, 0.8), PAINTED);
    }
    // The raised edge along the slope, and the tin roof running back from it.
    const end = way * (half + 0.35), low = eave - 0.2, deep = 0.3, lip = out + 0.2;
    panel([[0, peak + 0.05, lip], [end, low + 0.05, lip], [end, low - deep, lip], [0, peak - deep, lip]], [0, 0, 1], DEEP_RED, PAINTED);
    panel([[0, peak - deep, out], [end, low - deep, out], [end, low - deep, lip], [0, peak - deep, lip]], [-way * 0.5, -1, 0], tone(DEEP_RED, 0.7), PAINTED);
    panel([[end, low - deep, out - 0.1], [end, low - deep, lip], [end, low + 0.05, lip], [end, low + 0.05, out - 0.1]], [way, 0, 0], DEEP_RED, PAINTED);
    panel([[0, peak + 0.05, WALL - BACK], [end, low + 0.05, WALL - BACK], [end, low + 0.05, lip], [0, peak + 0.05, lip]], [way * 0.5, 1, 0], tone(DEEP_RED, 0.8), TIN);
    panel([[way * half, WING_TOP, WALL - BACK], [way * half, WING_TOP, out], [way * half, eave, out], [way * half, eave, WALL - BACK]], [way, 0, 0], tone(RED, 0.8), PAINTED);
  }
  panel([[-half, WING_TOP, WALL - BACK], [half, WING_TOP, WALL - BACK], [half, eave, WALL - BACK], [0, peak, WALL - BACK], [-half, eave, WALL - BACK]], [0, 0, -1], tone(RED, 0.75), PAINTED);
  panel([[-HALF, WING_TOP, WALL - BACK], [HALF, WING_TOP, WALL - BACK], [HALF, WING_TOP, 0], [-HALF, WING_TOP, 0]], [0, 1, 0], tone(DEEP_RED, 0.8), PAINTED);
  // The small white tile with its red eye.
  block(-0.27, 0.27, 5.72, 6.3, out, out + 0.06, '#D8D2C4', PAINTED);
  const eye = Array.from({ length: 16 }, (_, i) => { const t = i / 16 * Math.PI * 2; return [Math.cos(t) * 0.2, 5.98 + Math.sin(t) * 0.085 * Math.abs(Math.sin(t)), out + 0.066]; });
  panel(eye, [0, 0, 1], '#8C1E14', PAINTED);

  // Two bare bulbs under the porch, which also light the wings.
  const lamps = [-1, 1].map((way, i) => bulb(at(way * 2.9, PORCH.ceiling - 0.01, WALL - 7.08), 0.31 + i * 0.42));
  const sign = { a: 2.95, low: 3.5, high: 4.24, out: PORCH.out };
  // Its iron edge, a little proud of the board.
  for (const [a0, a1, y0, y1] of [[-sign.a - 0.04, sign.a + 0.04, sign.high, sign.high + 0.04], [-sign.a - 0.04, sign.a + 0.04, sign.low - 0.04, sign.low],
    [-sign.a - 0.04, -sign.a, sign.low, sign.high], [sign.a, sign.a + 0.04, sign.low, sign.high]]) block(a0, a1, y0, y1, sign.out, sign.out + 0.05, '#4B3A2C', IRON);

  // What she can stand on. The roof is a slope, so what is solid beneath it rises in steps.
  const roof = { minX: -BACK, maxX: X(out + 0.2), minZ: z - half - 0.3, maxZ: z + half + 0.3 };
  const tops = [
    { ...roof, kind: 'roof', material: 'tin_roof', topY: eave, blockBelow: false, heightAt: (x, at) => gableTop(at - z) + 0.05 },
    { kind: 'roof', material: 'step', minX: X(0), maxX: X(PORCH.out), minZ: z - PORCH.half, maxZ: z + PORCH.half, topY: PORCH.top, blockBelow: false },
    ...[-1, 1].map(way => ({ kind: 'roof', material: 'step', minX: -BACK, maxX: X(WING_OUT), minZ: z + (way < 0 ? -HALF - 0.12 : PORCH.half), maxZ: z + (way < 0 ? -PORCH.half : HALF + 0.12), topY: WING_TOP, blockBelow: false })),
  ];
  const upper = beams.map(box => ({ box, walkableTop: true, material: 'step' }));
  const STEPS = 12;
  for (let i = 0; i < STEPS; i++) {
    const a0 = -half + i * 2 * half / STEPS, a1 = a0 + 2 * half / STEPS;
    upper.push({ box: [-BACK, WING_TOP, z + a0, X(out), Math.min(gableTop(a0), gableTop(a1)) - 0.02, z + a1], walkableTop: false, material: 'tin_roof' });
  }
  const order = ([x0, y0, z0, x1, y1, z1]) => [Math.min(x0, x1), y0, z0, Math.max(x0, x1), y1, z1];
  return {
    side: -1, x: -(WALL - PORCH.out + BACK) / 2, z, w: BACK - WALL + PORCH.out, d: HALF * 2, h: peak, color: RED, roof: DEEP_RED,
    front: X(WING_OUT), solids: solids.map(order), ceilings: beams.map(order), platforms: tops, lamps,
    upper: upper.map(one => ({ ...one, box: order(one.box) })),
    signCorners: [[-sign.a, sign.high], [sign.a, sign.high], [sign.a, sign.low], [-sign.a, sign.low]].map(([a, y]) => at(a, y, sign.out + 0.03)),
    signShape: (sign.a * 2) / (sign.high - sign.low),
    door: { x: X(0.02), y: 0, z: z + ENTRANCE.a, width: ENTRANCE.width, height: ENTRANCE.height, side: -1, depth: WING_OUT },
  };
}

/** Paints the board over the porch: worn white enamel, lettered by hand, with rust creeping in. */
export function paintSign(canvas, shape) {
  const g = canvas.getContext('2d'), { width: W, height: H } = canvas;
  let seed = 1517;
  const random = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
  g.fillStyle = '#DED8C8'; g.fillRect(0, 0, W, H);
  g.save();
  g.translate(W / 2, H * 0.53); g.scale(W / H / shape, 1);
  g.font = `800 ${H * 0.66}px "Arial Narrow", Arial, sans-serif`;
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillStyle = '#8A5A33'; g.fillText('HOLY ARUOSA CATHEDRAL', 0, 0, H * shape * 0.93);
  g.restore();
  for (let i = 0; i < 700; i++) {
    const x = random() * W, edge = random() ** 3 * H * 0.5, y = random() < 0.5 ? edge : H - edge;
    // Rust blooms from the edges and runs down a little; everywhere else the letters have just faded.
    const rust = random() < 0.7 - edge / H * 1.6;
    g.fillStyle = rust ? `rgba(104,58,26,${0.06 + random() * 0.2})` : random() < 0.5 ? 'rgba(222,216,200,.22)' : 'rgba(80,66,50,.06)';
    g.beginPath(); g.ellipse(x, y, 1 + random() * 6, 1 + random() * (rust ? 9 : 4), 0, 0, Math.PI * 2); g.fill();
  }
  return canvas;
}

/** Colour and relief for its walls. `church` is its kind: 1 ribbed, 2 blocks, 3 painted, 0 not it. */
export const churchRelief = `int church=mode==0&&c.a>22.5&&c.a<25.5?int(c.a-22.5)+1:0;float churchGroove=0.;
if(church>0&&abs(nn.y)<.8){
 vec2 at=abs(nn.x)>abs(nn.z)?surface.zy:surface.xy;float near=1.-smoothstep(16.,44.,depth);
 if(church==1){
  // Each rib was laid by hand: thicker here, dipping there, and broken in places.
  vec3 hand=texture2D(weatherMap,vec2(at.x*.09,at.y*.31)).rgb;
  float q=at.y/.15+(hand.r-.5)*1.5+.12*sin(at.x*2.3+floor(at.y/.15)*1.7),f=fract(q);
  float tilt=mix(1.,-1.,smoothstep(.12,.9,f))*smoothstep(0.,.14,f);
  nn=normalize(nn+vec3(0.,-tilt*.62*near,0.));
  churchGroove=(1.-smoothstep(.04,.24,f)+smoothstep(.9,1.,f))*mix(.42,1.,near);
 }else if(church==2){
  // Big dressed blocks, every other course shifted by half.
  float row=floor(at.y/.44),across=at.x/.74+.5*mod(row,2.);
  vec2 e=vec2(abs(fract(across)-.5)*.74,abs(fract(at.y/.44)-.5)*.44);
  float gap=min(.37-e.x,.22-e.y);
  churchGroove=(1.-smoothstep(.0,.016,gap))*.55*near;
  float chop=texture2D(weatherMap,at*vec2(1.9,2.7)+row*.37+floor(across)*.21).g-.5;
  nn=normalize(nn+vec3(chop*.09,chop*.14,-chop*.09)*near);
 }
}`;
export const churchWeather = `if(church>0){
 vec3 coarse=texture2D(weatherMap,st*.21+.37).rgb,fine=texture2D(weatherMap,st*1.3).rgb;
 float run=texture2D(weatherMap,vec2(st.x*.83,st.y*.07+.2)).g*.7+fine.b*.3,wall=1.-abs(nn.y)*.6;
 bool red=base.r>base.g*1.8;
 vec3 coat=base*(.90+.20*coarse.g);
 if(red){
  // Sun-faded in drifts, and black below each edge where the rain runs off.
  coat=mix(coat,coat*1.25+vec3(.03,.02,.015),smoothstep(.40,.75,coarse.r)*.5);
  float stain=church==1?smoothstep(.60,.82,coarse.b*.6+fine.g*.4)*.55:smoothstep(.50,.74,run)*.72*wall;
  coat*=1.-stain;
 }else{
  // Limewash, greyed by the rain, with red earth splashed up from the road.
  coat*=1.-.20*smoothstep(.50,.80,run)*wall;
  float foot=1.-smoothstep(.02,.42+.4*coarse.r,surface.y);
  coat=mix(coat,coat*vec3(.66,.49,.38),foot*(.3+.55*fine.g));
  coat=mix(coat,coat*vec3(.72,.70,.64),smoothstep(.62,.80,fine.r*.5+coarse.b*.5)*.45);
 }
 colr=coat*(1.-.66*min(churchGroove,1.))*illum;
}`;
/** The white light of home, falling on the ribs either side of its gate whether or not NEPA is on. */
export const homeLight = `if(homeDoor.w>0.&&architecture){
 vec3 d=surface-homeDoor.xyz;float dd=dot(d,d);
 if(dd<20.&&d.x>-.1){vec3 L=-d*inversesqrt(max(dd,.001));archDirect+=vec3(.94,.97,1.)*homeDoor.w*3.4/(dd+.7)*(1.-dd/20.)*(.16+.84*max(dot(nn,L),0.));}
}`;
