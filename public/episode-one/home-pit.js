// The conversation pit in the middle of home: a round well sunk into the floor, with steps
// down to it and one long curved sofa. Angles are measured round it from its steps.
//
// The first half only works out places and heights, in street metres; the second builds what is drawn.
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const smooth = t => t * t * (3 - 2 * t);
const TAU = Math.PI * 2;

export const DEPTH = 0.96;
const RIM = 3.7, FRONT = 2.5, SEAT = 0.5; // Its edge, the front of the sofa, and the height of the cushions.
const STEPS = 4, TREAD = 0.36, WIDTH = 1.9;
const TOP = Math.sqrt(RIM * RIM - WIDTH * WIDTH / 4); // Where the steps begin, straight across the curve.
const SOFA_FROM = 0.46, CUSHIONS = 7;
const BACK = 3.21, BACK_TOP = 0.09; // Where the back of the sofa rises, and its top above home's floor.
const SITTING = 2.87; // How far out she sits.

/** `facing` is the way the steps look out, as a heading. */
export function createPitPlan({ x, z, facing }) {
  const point = (angle, out) => ({ x: x + Math.sin(facing + angle) * out, z: z + Math.cos(facing + angle) * out });
  const around = (px, pz) => {
    const out = Math.hypot(px - x, pz - z), turned = Math.atan2(px - x, pz - z) - facing;
    return { out, angle: Math.atan2(Math.sin(turned), Math.cos(turned)) };
  };
  /** How high the floor, a step or the sofa is here, against home's own floor. */
  function elevation(px, pz) {
    const { out, angle } = around(px, pz);
    if (out > RIM + 0.1) return 0;
    const side = Math.abs(Math.sin(angle) * out), ahead = Math.cos(angle) * out;
    if (ahead > 0 && side <= WIDTH / 2) {
      let level = 0;
      for (let i = 0; i < STEPS; i++) level -= DEPTH / STEPS * smooth(clamp((TOP - TREAD * i - ahead) / 0.14 + 0.5, 0, 1));
      return level;
    }
    return out > RIM + 0.04 ? 0 : out > BACK ? BACK_TOP : out > FRONT ? SEAT - DEPTH : -DEPTH;
  }
  /** How deep someone `radius` wide is into the sofa, its back or the sides of the steps, with her feet at `foot`. */
  function overlap(px, pz, radius, foot = -DEPTH) {
    const { out, angle } = around(px, pz);
    // Up on the cushions only the back is in her way, and nothing is once she is over that.
    if (foot >= BACK_TOP - 0.03) return 0;
    const from = foot >= SEAT - DEPTH - 0.03 ? BACK : FRONT;
    const ring = Math.min(out + radius - from, RIM + 0.04 + radius - out);
    if (ring <= 0) return 0;
    const side = Math.abs(Math.sin(angle) * out);
    return Math.cos(angle) > 0 ? Math.max(0, Math.min(ring, side + radius - WIDTH / 2)) : ring;
  }
  /** A place on the sofa, in the same form as the chairs on the street. */
  function seatAt(angle) {
    const inward = facing + angle + Math.PI, seat = point(angle, SITTING);
    const at = (aside, height, forward) => ({
      x: seat.x + Math.cos(inward) * aside + Math.sin(inward) * forward, y: height - DEPTH,
      z: seat.z - Math.sin(inward) * aside + Math.cos(inward) * forward,
    });
    return {
      ...at(0, SEAT, 0), yaw: inward, chair: true,
      approach: at(0, 0, 0.85), lip: at(0, SEAT, SITTING - FRONT), feet: [at(-0.16, 0, 0.62), at(0.16, 0, 0.62)],
      handSupports: [at(-0.44, SEAT, 0.06), at(0.44, SEAT, 0.06)],
    };
  }
  /** Where Venus would sit from here, if she is down by the sofa and nobody has that place. */
  function nearestSeat(px, pz, taken = []) {
    const { out, angle } = around(px, pz);
    if (out < 1.05 || out > FRONT) return null;
    const first = SOFA_FROM + 0.2, at = Math.sign(angle || 1) * Math.max(first, Math.abs(angle));
    for (let shift = 0; shift <= 0.36; shift += 0.09) for (const way of shift ? [1, -1] : [1]) {
      const place = at + shift * way;
      if (Math.abs(place) < first) continue;
      const seat = seatAt(place), { approach } = seat;
      if (Math.hypot(approach.x - px, approach.z - pz) > 1.1) continue;
      if (taken.every(other => Math.hypot(other.x - seat.x, other.z - seat.z) > 0.95 && Math.hypot(other.x - approach.x, other.z - approach.z) > 0.6)) return seat;
    }
    return null;
  }
  return { x, z, facing, room: RIM + 1.15, point, around, elevation, overlap, seatAt, nearestSeat };
}

/** Which way to walk to get past a round place instead of across it. */
export function headingAround(from, target, round) {
  const direct = Math.atan2(target.x - from.x, target.z - from.z);
  const cx = round.x - from.x, cz = round.z - from.z, away = Math.hypot(cx, cz), centre = Math.atan2(cx, cz);
  const off = Math.atan2(Math.sin(direct - centre), Math.cos(direct - centre));
  const wide = Math.asin(Math.min(1, round.room / Math.max(away, 1e-4)));
  const past = Math.hypot(target.x - from.x, target.z - from.z) > Math.sqrt(Math.max(0, away * away - round.room * round.room));
  const outward = Math.max(0, round.room - away) * 1.2;
  if (Math.abs(off) >= wide || (!past && !outward)) return direct;
  return centre + (off < 0 ? -1 : 1) * Math.min(Math.PI, wide + outward);
}

const BLUE = [0.285, 0.43, 0.55]; // Steel blue, as it is seen on screen.

/**
 * Everything drawn of the pit, in metres round its own middle with +z towards the steps.
 * Home has no lamps, so the softness of the sofa is worked out here once and kept in its colours.
 */
export function buildPit({ THREE, silver, scale }) {
  const group = new THREE.Group();
  const tint = new THREE.Color();
  function surface() {
    const position = [], color = [], uv = [], index = [], normal = [];
    return {
      add(p, rgb, at = [0, 0], n = [0, 1, 0]) {
        tint.setRGB(...rgb.map(v => clamp(v, 0, 1)), THREE.SRGBColorSpace);
        position.push(...p); color.push(tint.r, tint.g, tint.b); uv.push(...at); normal.push(...n);
        return position.length / 3 - 1;
      },
      quad(a, b, c, d) { index.push(a, b, c, a, c, d); },
      mesh(material) {
        const geometry = new THREE.BufferGeometry();
        geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
        geometry.setAttribute('color', new THREE.Float32BufferAttribute(color, 3));
        geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
        geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
        geometry.setIndex(index);
        const made = new THREE.Mesh(geometry, material);
        group.add(made);
        return made;
      },
    };
  }
  /** Carries an outline of [out, height] round from one angle to another. */
  function sweep(into, outline, from, to, parts, shadeAt) {
    let before = null;
    for (let i = 0; i <= parts; i++) {
      const along = i / parts, angle = from + (to - from) * along, s = Math.sin(angle), c = Math.cos(angle);
      const row = outline(along).map(([out, height, nx, ny]) =>
        into.add([s * out, height, c * out], shadeAt(along, out, height, nx, ny), [0, 0], [s * nx, ny, c * nx]));
      if (before) for (let j = 1; j < row.length; j++) into.quad(before[j - 1], before[j], row[j], row[j - 1]);
      before = row;
    }
  }
  const grey = v => [v, v, v];

  // The floor: steel blue and black squares that wind outwards, growing with the circle.
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 128;
  const draw = canvas.getContext('2d');
  draw.fillStyle = `rgb(${BLUE.map(v => Math.round(v * 1.12 * 255)).join()})`; draw.fillRect(0, 0, 128, 128);
  draw.fillStyle = '#000'; draw.fillRect(64, 0, 64, 64); draw.fillRect(0, 64, 64, 64);
  const checker = new THREE.CanvasTexture(canvas);
  checker.colorSpace = THREE.SRGBColorSpace;
  checker.wrapS = checker.wrapT = THREE.RepeatWrapping;
  checker.anisotropy = 8;
  const floor = surface();
  const WEDGES = 24, PARTS = WEDGES * 4, growth = 1 + TAU / WEDGES;
  const inShade = out => grey(1 - 0.62 * smooth(clamp((out - 1.9) / 0.65, 0, 1)));
  let before = null;
  for (let ring = 0, out = 0.24; out < RIM * growth; ring++, out *= growth) {
    const row = [];
    for (let i = 0; i <= PARTS; i++) {
      const a = i / PARTS * TAU;
      row.push(floor.add([Math.sin(a) * out, -DEPTH, Math.cos(a) * out], inShade(out), [i / PARTS * WEDGES / 2, ring / 2]));
    }
    if (before) for (let i = 0; i < PARTS; i++) floor.quad(before[i], before[i + 1], row[i + 1], row[i]);
    before = row;
  }
  // The treads carry the same squares, straight across.
  const square = WIDTH / 6;
  for (let i = 1; i < STEPS; i++) {
    const y = -DEPTH / STEPS * i, far = TOP - TREAD * (i - 1), near = TOP - TREAD * i;
    floor.quad(...[[-1, far], [1, far], [1, near], [-1, near]].map(([side, f]) =>
      floor.add([side * WIDTH / 2, y, f], grey(1 - 0.1 * i), [side * WIDTH / 4 / square, (f === far ? 0 : 0.5) + i / 2])));
  }
  floor.mesh(new THREE.MeshBasicMaterial({ map: checker, vertexColors: true, side: THREE.DoubleSide, toneMapped: false }));
  const button = new THREE.Mesh(new THREE.CircleGeometry(0.245, 40), new THREE.MeshBasicMaterial({ color: 0x000000 }));
  button.rotation.x = -Math.PI / 2;
  button.position.y = -DEPTH + 0.004;
  group.add(button);

  const solid = surface();
  const painted = (amount, lift = 0) => BLUE.map(v => v * amount + lift);
  // The wall behind, seen beside the steps, then the risers and the sides of the steps.
  const opening = Math.asin(WIDTH / 2 / RIM);
  sweep(solid, () => [[RIM, 0, -1, 0], [RIM, -DEPTH, -1, 0]], opening, TAU - opening, 96, (_, out, height) => painted(height < -0.5 ? 0.16 : 0.4));
  for (let i = 0; i < STEPS; i++) {
    const f = TOP - TREAD * i, top = -DEPTH / STEPS * i, low = top - DEPTH / STEPS;
    const face = (points, shades) => solid.quad(...points.map((p, n) => solid.add(p, painted(shades[n]))));
    face([[-WIDTH / 2, top, f], [WIDTH / 2, top, f], [WIDTH / 2, low, f], [-WIDTH / 2, low, f]], [0.62, 0.62, 0.3, 0.3]);
    if (i) for (const side of [-1, 1]) {
      const sx = side * WIDTH / 2;
      face([[sx, top, f], [sx, top, f + TREAD], [sx, -DEPTH, f + TREAD], [sx, -DEPTH, f]], [0.42, 0.42, 0.15, 0.15]);
    }
  }
  // The sofa. Its outline runs from the floor in front, over the cushion, up the back and down behind it.
  const spine = [[2.56, 0.03], [2.49, 0.1], [2.47, 0.24], [2.49, 0.38], [2.55, 0.465], [2.66, 0.505], [2.88, 0.515], [3.08, 0.5], [3.19, 0.475],
    [3.235, 0.5], [3.2, 0.6], [3.19, 0.74], [3.215, 0.9], [3.28, 1.01], [3.38, 1.055], [3.5, 1.055], [3.6, 1.0], [3.65, 0.9], [3.66, 0.6]];
  const normals = spine.map((_, i) => {
    const a = spine[Math.max(0, i - 1)], b = spine[Math.min(spine.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    return [-(b[1] - a[1]) / l, (b[0] - a[0]) / l];
  });
  const each = (TAU - SOFA_FROM * 2) / CUSHIONS;
  const seam = along => Math.pow(Math.abs(along * 2 - 1), 14); // 1 at the two ends of a cushion, where it tucks in.
  for (let n = 0; n < CUSHIONS; n++) {
    const from = SOFA_FROM + each * n, to = from + each;
    sweep(solid, along => spine.map(([out, height], i) => {
      const tuck = seam(along) * 0.035, [nx, ny] = normals[i];
      return [out - nx * tuck, height - ny * tuck - DEPTH, nx, ny];
    }), from, to, 22, (along, out, height, nx, ny) => {
      const up = height + DEPTH;
      // Soft light from above, darker low down and in the fold where the back meets the seat.
      const light = 0.5 + 0.44 * Math.max(0, ny) + 0.16 * Math.max(0, -nx);
      const fold = 1 - 0.55 * Math.exp(-(((out - 3.2) / 0.09) ** 2) - (((up - 0.5) / 0.1) ** 2));
      const low = 0.45 + 0.55 * smooth(clamp(up / 0.42, 0, 1));
      const sheen = 0.1 * Math.pow(Math.max(0, ny), 6) * (1 - seam(along));
      return painted(light * 1.12 * fold * low * (1 - 0.5 * seam(along)), sheen);
    });
  }
  // Its two ends, beside the steps.
  for (const angle of [SOFA_FROM, TAU - SOFA_FROM]) {
    const s = Math.sin(angle), c = Math.cos(angle);
    const inner = spine.map(([out, height], i) => [out - normals[i][0] * 0.035, height - normals[i][1] * 0.035]);
    for (let i = 1; i < inner.length; i++) {
      const at = ([out, height]) => solid.add([s * out, height - DEPTH, c * out], painted(0.28 + 0.34 * clamp(height, 0, 1)));
      const under = ([out]) => solid.add([s * out, -DEPTH, c * out], painted(0.2));
      solid.quad(at(inner[i - 1]), at(inner[i]), under(inner[i]), under(inner[i - 1]));
    }
  }
  solid.mesh(new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide, toneMapped: false }));

  // One slim silver line round the edge, and along the front of each step.
  const metal = surface();
  sweep(metal, () => [[RIM - 0.035, -0.04, -1, 0], [RIM - 0.035, 0.012, -0.7, 0.7], [RIM - 0.015, 0.022, 0, 1], [RIM + 0.04, 0.022, 0, 1], [RIM + 0.06, 0, 0.7, 0.7]],
    opening, TAU - opening, 128, () => [1, 1, 1]);
  for (let i = 0; i < STEPS; i++) {
    const f = TOP - TREAD * i, y = -DEPTH / STEPS * i;
    const outline = [[f - 0.008, y - 0.03, -1, 0], [f - 0.008, y + 0.004, -0.7, 0.7], [f + 0.028, y + 0.004, 0, 1]];
    for (let j = 1; j < outline.length; j++) metal.quad(...[[-1, j - 1], [1, j - 1], [1, j], [-1, j]].map(([side, k]) =>
      metal.add([side * WIDTH / 2, outline[k][1], outline[k][0]], [1, 1, 1], [0, 0], [0, outline[k][3], outline[k][2]])));
  }
  metal.mesh(silver);
  group.scale.setScalar(scale);
  return group;
}

/** The outline cut out of home's floor for it, as [angle, out]. */
export function pitOpening(parts = 96) {
  const opening = Math.asin(WIDTH / 2 / RIM);
  return Array.from({ length: parts + 1 }, (_, i) => {
    return [opening + (TAU - opening * 2) * i / parts, RIM];
  });
}
