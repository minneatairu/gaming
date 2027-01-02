// Cutting Venus's glasses down to 5,000 triangles left each lens fused to its rim, with a ragged edge and
// shading that ran across it, which showed as spikes in the mirror finish.
const LENS = Math.cos(12 / 57.3); // Neighbouring triangles of a lens turn from each other by less than this.
const CREASE = Math.cos(38 / 57.3); // Sharper edges than this on the frame are left crisp.
const FRONT = [[.041, 1.928, .157], [-.060, 1.934, .130]]; // The middle of each lens, in the pose she was modelled in.
// A smooth metal edge laid in the groove around each lens, where too few triangles were left to be round.
const BEZEL = { steps: 128, sides: 12, out: .0011, wide: .0025, high: .0030 };

export function polishGlasses(THREE, glasses) {
  if (!glasses?.geometry?.index) return;
  const source = glasses.geometry, { position } = source.attributes, { index } = source;
  const points = [], first = new Map(), corner = [];
  for (let i = 0; i < position.count; i++) {
    const point = new THREE.Vector3().fromBufferAttribute(position, i), key = point.toArray().map(v => Math.round(v * 1e5)).join();
    if (!first.has(key)) { first.set(key, points.length); points.push(point); }
    corner.push(first.get(key));
  }
  const faces = [], edges = new Map();
  for (let i = 0; i < index.count; i += 3) faces.push([0, 1, 2].map(k => corner[index.getX(i + k)]));
  const normalOf = ([a, b, c]) => points[b].clone().sub(points[a]).cross(points[c].clone().sub(points[a]));
  let flat = faces.map(face => normalOf(face).normalize());
  faces.forEach((face, f) => face.forEach((a, k) => {
    const b = face[(k + 1) % 3], key = Math.min(a, b) + '_' + Math.max(a, b);
    if (!edges.has(key)) edges.set(key, []);
    edges.get(key).push(f);
  }));
  const beside = faces.map(() => []);
  for (const [a, b] of edges.values()) if (b !== undefined) { beside[a].push(b); beside[b].push(a); }

  const lensOf = new Map(), lenses = [];
  for (const middle of FRONT.map(at => new THREE.Vector3(...at))) {
    // The triangle facing forward nearest the middle of the lens, and all that carry on smoothly from it.
    let seed = -1, best = .02;
    faces.forEach((face, f) => {
      const away = face.reduce((sum, i) => sum.add(points[i]), new THREE.Vector3()).divideScalar(3).distanceTo(middle);
      if (flat[f].z > .5 && away < best) { best = away; seed = f; }
    });
    if (seed < 0) return;
    const lens = new Set([seed]), queue = [seed];
    while (queue.length) for (const next of beside[queue.pop()]) {
      const here = [...beside[next]].find(f => lens.has(f));
      if (lens.has(next) || flat[next].dot(flat[here]) < LENS) continue;
      lens.add(next);
      queue.push(next);
    }
    const shape = polishLens(THREE, points, faces, flat, lens);
    if (!shape) return;
    for (const f of lens) lensOf.set(f, lenses.length);
    lenses.push(shape);
  }

  // Every triangle gets corners of its own, so the lenses and the frame can be shaded apart.
  flat = faces.map(normalOf); // As long as the triangle is large.
  const around = points.map(() => []), facing = flat.map(n => n.clone().normalize());
  faces.forEach((face, f) => { for (const i of face) around[i].push(f); });
  const normals = [], sum = new THREE.Vector3();
  faces.forEach((face, f) => {
    for (const i of face) {
      if (lensOf.has(f)) sum.copy(lenses[lensOf.get(f)].facing(points[i]));
      else {
        sum.set(0, 0, 0);
        for (const other of around[i]) if (!lensOf.has(other) && facing[other].dot(facing[f]) > CREASE) sum.add(flat[other]);
      }
      normals.push(...sum.normalize().toArray());
    }
  });
  const places = faces.flatMap(face => face.flatMap(i => points[i].toArray())), from = [...index.array]; // `from`: whose other attributes each corner has.
  for (const lens of lenses) addBezel(THREE, lens, places, normals, from, corner);
  const geometry = new THREE.BufferGeometry(); // Her sisters share the original.
  for (const [name, { array, itemSize, normalized }] of Object.entries(source.attributes)) {
    const values = new array.constructor(from.length * itemSize);
    from.forEach((i, n) => { for (let k = 0; k < itemSize; k++) values[n * itemSize + k] = array[i * itemSize + k]; });
    geometry.setAttribute(name, new THREE.BufferAttribute(values, itemSize, normalized));
  }
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(places, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  glasses.geometry = geometry;
  glasses.boundingBox = glasses.boundingSphere = null;
}

// Lays a lens on one smooth curve and evens out its outline. Returns which way it faces at a point.
function polishLens(THREE, points, faces, flat, lens) {
  const middle = new THREE.Vector3(), out = new THREE.Vector3(), inside = new Set(), next = new Map(), open = new Set();
  for (const f of lens) {
    out.add(flat[f]);
    faces[f].forEach((a, k) => { inside.add(a); open.add(a + '_' + faces[f][(k + 1) % 3]); });
  }
  for (const edge of open) {
    const [a, b] = edge.split('_').map(Number);
    if (!open.has(b + '_' + a)) next.set(a, b);
  }
  out.normalize();
  for (const i of inside) middle.add(points[i]);
  middle.divideScalar(inside.size);
  const across = new THREE.Vector3(0, 1, 0).cross(out).normalize(), up = new THREE.Vector3().crossVectors(out, across);
  const local = point => { const p = point.clone().sub(middle); return [p.dot(across), p.dot(up), p.dot(out)]; };

  // The curve: height over the lens as a quadratic, by least squares on the corners away from its edge.
  const terms = ([x, y]) => [1, x, y, x * x, x * y, y * y].map((v, k) => v * (k < 1 ? 1 : k < 3 ? 30 : 900));
  const rows = Array.from({ length: 6 }, () => new Array(7).fill(0));
  const inner = [...inside].filter(i => !next.has(i));
  if (inner.length < 12) return null;
  for (const i of inner) {
    const p = local(points[i]), t = [...terms(p), p[2]];
    for (let a = 0; a < 6; a++) for (let b = 0; b < 7; b++) rows[a][b] += t[a] * t[b];
  }
  for (let a = 0; a < 6; a++) {
    const pivot = rows.slice(a).reduce((best, row, k) => (Math.abs(row[a]) > Math.abs(rows[best][a]) ? a + k : best), a);
    [rows[a], rows[pivot]] = [rows[pivot], rows[a]];
    if (Math.abs(rows[a][a]) < 1e-12) return null;
    for (let b = 0; b < 6; b++) if (b !== a) {
      const by = rows[b][a] / rows[a][a];
      for (let k = a; k < 7; k++) rows[b][k] -= by * rows[a][k];
    }
  }
  const [c0, cx, cy, cxx, cxy, cyy] = rows.map((row, k) => row[6] / row[k] * (k < 1 ? 1 : k < 3 ? 30 : 900));
  const height = (x, y) => c0 + cx * x + cy * y + cxx * x * x + cxy * x * y + cyy * y * y;
  const place = (i, x, y) => points[i].copy(middle).addScaledVector(across, x).addScaledVector(up, y).addScaledVector(out, height(x, y));

  // The outline, in order, evened out without shrinking.
  const loops = [], seen = new Set();
  for (const start of next.keys()) {
    const loop = [];
    for (let i = start; i !== undefined && !seen.has(i); i = next.get(i)) { seen.add(i); loop.push(i); }
    if (loop.length > (loops[0]?.length ?? 2)) loops.unshift(loop);
  }
  let outline = loops[0].map(i => local(points[i]));
  const even = amount => {
    outline = outline.map(([x, y], i) => {
      const a = outline.at(i - 1), b = outline[(i + 1) % outline.length];
      const before = 1 / (Math.hypot(x - a[0], y - a[1]) + 1e-6), after = 1 / (Math.hypot(x - b[0], y - b[1]) + 1e-6), total = before + after;
      return [0, 1].map(k => [x, y][k] + ((a[k] * before + b[k] * after) / total - [x, y][k]) * amount);
    });
  };
  for (let pass = 0; pass < 40; pass++) { even(.6); even(-.63); }
  for (const i of inner) { const [x, y] = local(points[i]); place(i, x, y); }
  loops[0].forEach((i, k) => place(i, ...outline[k]));

  const facing = point => {
    const [x, y] = local(point);
    return out.clone().addScaledVector(across, -(cx + 2 * cxx * x + cxy * y)).addScaledVector(up, -(cy + cxy * x + 2 * cyy * y)).normalize();
  };
  return { facing, outline: loops[0].map(i => points[i]), from: loops[0] };
}

// Sweeps a half-round edge along the outline of a lens.
function addBezel(THREE, { facing, outline, from }, places, normals, sources, corner) {
  const curve = new THREE.CatmullRomCurve3(outline, true, 'centripetal'), { steps, sides } = BEZEL, rings = [];
  curve.arcLengthDivisions = 600;
  // Even steps, then a few rounds of averaging, so that it bends without kinks.
  let line = curve.getSpacedPoints(steps).slice(0, steps);
  for (let pass = 0; pass < 6; pass++) line = line.map((p, i) => p.clone().multiplyScalar(2).add(line.at(i - 1)).add(line[(i + 1) % steps]).divideScalar(4));
  const source = corner.indexOf(from[0]);
  line.forEach((point, i) => {
    const along = line[(i + 1) % steps].clone().sub(line.at(i - 1)).normalize(), up = facing(point);
    const away = along.clone().cross(up).normalize(); // The outline runs round anticlockwise, so this is outward.
    rings.push(Array.from({ length: sides + 1 }, (_, k) => {
      const turn = Math.PI * (k / sides), c = Math.cos(turn), h = Math.sin(turn);
      return {
        at: point.clone().addScaledVector(away, BEZEL.out - c * BEZEL.wide).addScaledVector(up, h * BEZEL.high - .0002),
        normal: away.clone().multiplyScalar(-c / BEZEL.wide).addScaledVector(up, h / BEZEL.high).normalize(),
      };
    }));
  });
  rings.forEach((ring, i) => {
    const next = rings[(i + 1) % steps];
    for (let k = 0; k < sides; k++) for (const { at, normal } of [ring[k], ring[k + 1], next[k], next[k], ring[k + 1], next[k + 1]]) {
      places.push(...at.toArray());
      normals.push(...normal.toArray());
      sources.push(source);
    }
  });
}
