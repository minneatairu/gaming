// The model has a hole torn in the outside of Venus's right thigh, and a pucker in the skin behind it.
// Places are in the pose she was modelled in. Her geometry must already be her own, not her sisters'.
const HOLE = { at: [-.256, 1.112, -.009], reach: .075 };
const PUCKER = { at: [-.264, 1.145, -.066], reach: .014 };
const PRINT = 1.77; // Her bodysuit's print runs 1.77 repeats to a unit.

// Every corner near `at`, with those that share a place counted as one, and the triangles on them.
function patch(geometry, { at, reach }) {
  const { position } = geometry.attributes, { index } = geometry, places = new Map(), corners = [], of = new Map();
  for (let i = 0; i < position.count; i++) {
    const p = [position.getX(i), position.getY(i), position.getZ(i)];
    if (Math.hypot(p[0] - at[0], p[1] - at[1], p[2] - at[2]) > reach) continue;
    const key = p.map(v => Math.round(v * 1e5)).join();
    if (!places.has(key)) { places.set(key, corners.length); corners.push([]); }
    corners[places.get(key)].push(i);
    of.set(i, places.get(key));
  }
  const triangles = [];
  for (let i = 0; i < index.count; i += 3) {
    const triangle = [index.getX(i), index.getX(i + 1), index.getX(i + 2)];
    if (triangle.some(c => of.has(c))) triangles.push(triangle);
  }
  return { corners, of, triangles };
}

// The edges of the hole in order, each corner once, or null if it is closed.
export function findHole(geometry, where = HOLE) {
  const { corners, of, triangles } = patch(geometry, where), edges = new Set(), next = new Map();
  for (const triangle of triangles) triangle.forEach((c, k) => {
    const a = of.get(c), b = of.get(triangle[(k + 1) % 3]);
    if (a !== undefined && b !== undefined && a !== b) edges.add(`${a}_${b}`);
  });
  for (const edge of edges) {
    const [a, b] = edge.split('_').map(Number);
    if (!edges.has(`${b}_${a}`)) next.set(b, a); // The patch runs the other way along each edge.
  }
  let best = null;
  const seen = new Set();
  for (const start of next.keys()) {
    if (seen.has(start)) continue;
    const loop = [];
    let here = start;
    while (here !== undefined && !seen.has(here)) { seen.add(here); loop.push(corners[here][0]); here = next.get(here); }
    if (here === start && loop.length > (best?.length ?? 2)) best = loop;
  }
  return best;
}

function fillHole(THREE, geometry) {
  const loop = findHole(geometry);
  if (!loop) return;
  const { position } = geometry.attributes, points = loop.map(i => new THREE.Vector3().fromBufferAttribute(position, i));
  // Lay the edge flat, seen from outside her leg, to cut the patch.
  const out = new THREE.Vector3();
  points.forEach((point, i) => out.add(new THREE.Vector3().crossVectors(point, points[(i + 1) % points.length])));
  out.normalize();
  const across = new THREE.Vector3(0, 1, 0).cross(out).normalize(), up = new THREE.Vector3().crossVectors(out, across);
  const flat = points.map(point => new THREE.Vector2(point.dot(across), point.dot(up)));
  const count = position.count, fresh = {};
  for (const [name, attribute] of Object.entries(geometry.attributes)) {
    const { itemSize } = attribute, values = new attribute.array.constructor((count + loop.length) * itemSize);
    for (let i = 0; i < count + loop.length; i++) for (let k = 0; k < itemSize; k++) {
      values[i * itemSize + k] = name === 'uv' && i >= count ? flat[i - count][k ? 'y' : 'x'] * PRINT : attribute.array[(i < count ? i : loop[i - count]) * itemSize + k];
    }
    fresh[name] = new THREE.BufferAttribute(values, itemSize, attribute.normalized);
  }
  const index = [...geometry.index.array];
  for (const face of THREE.ShapeUtils.triangulateShape(flat, [])) index.push(...face.map(i => i + count));
  for (const [name, attribute] of Object.entries(fresh)) geometry.setAttribute(name, attribute);
  geometry.setIndex(index);
}

// Lets the puckered skin settle level with the skin around it.
function smoothPucker(geometry) {
  const { corners, of, triangles } = patch(geometry, PUCKER), { position, normal } = geometry.attributes;
  const beside = corners.map(() => new Map()), fixed = new Map();
  const read = (attribute, i) => [attribute.getX(i), attribute.getY(i), attribute.getZ(i)];
  const key = i => read(position, i).map(v => Math.round(v * 1e5)).join();
  for (const triangle of triangles) for (const c of triangle) if (of.has(c)) for (const other of triangle) {
    if (of.get(other) === of.get(c)) continue;
    if (!of.has(other)) fixed.set(key(other), other);
    beside[of.get(c)].set(of.has(other) ? of.get(other) : key(other), of.has(other));
  }
  for (const attribute of [position, normal]) {
    const now = corners.map(([i]) => read(attribute, i)), edge = new Map([...fixed].map(([name, i]) => [name, read(attribute, i)]));
    for (let pass = 0; pass < 200; pass++) now.forEach((value, c) => {
      if (!beside[c].size) return;
      const sum = [0, 0, 0];
      for (const [other, loose] of beside[c]) (loose ? now[other] : edge.get(other)).forEach((v, k) => { sum[k] += v; });
      for (let k = 0; k < 3; k++) value[k] = sum[k] / beside[c].size;
    });
    now.forEach((value, c) => {
      const long = attribute === normal ? Math.hypot(...value) || 1 : 1;
      for (const i of corners[c]) attribute.setXYZ(i, ...value.map(v => v / long));
    });
  }
}

export function mendSkin(THREE, body) {
  fillHole(THREE, body.geometry);
  smoothPucker(body.geometry);
  body.boundingBox = body.boundingSphere = null;
}
