// The model has a hole torn in the outside of Venus's right thigh, a pucker in the skin behind it, and a
// neck crumpled into ridges and pinched in at the back.
// Places are in the pose she was modelled in. Her geometry must already be her own, not her sisters'.
const HOLE = { at: [-.256, 1.112, -.009], reach: .075 };
const PUCKER = { at: [-.264, 1.145, -.066], reach: .014 };
const NECK = { at: [.02, 1.75, -.02], reach: .14 };

// How far the back and sides of her neck stand from a line up its middle, going up in steps of .015.
// Each row is at an angle from straight behind her, her right side first.
const NAPE = {
  x: .02, z: -.01, from: 1.735, step: .015,
  angles: [-100, -80, -60, -40, -20, 0, 20, 40, 60, 80, 100],
  reach: [
    [.060, .058, .058, .058, .058, .061, .070, .082, .086, .090],
    [.080, .072, .069, .067, .066, .066, .068, .071, .075, .079],
    [.124, .100, .088, .081, .078, .076, .075, .075, .075, .077],
    [.118, .104, .094, .087, .083, .080, .079, .078, .078, .080],
    [.101, .093, .088, .085, .083, .082, .081, .081, .082, .084],
    [.093, .088, .085, .083, .082, .081, .081, .081, .082, .084],
    [.101, .094, .089, .086, .084, .082, .081, .081, .082, .084],
    [.120, .107, .098, .092, .088, .085, .084, .084, .085, .088],
    [.126, .106, .096, .090, .087, .086, .086, .088, .091, .096],
    [.088, .083, .081, .080, .080, .080, .082, .085, .089, .096],
    [.069, .070, .070, .070, .071, .073, .076, .081, .087, .094],
  ],
};

export const ramp = (from, to, v) => { const t = Math.min(1, Math.max(0, (v - from) / (to - from))); return t * t * (3 - 2 * t); };

// Every corner near `at`, with those that share a place counted as one, and the triangles on them.
export function patch(geometry, { at, reach }) {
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
  const { count } = position, index = [...geometry.index.array];
  for (const face of THREE.ShapeUtils.triangulateShape(flat, [])) index.push(...face.map(i => i + count));
  extend(THREE, geometry, loop, index);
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

// Fills the dip in the back of her neck, which was also narrower on her right.
function fillNape(THREE, geometry) {
  const { corners, of, triangles } = patch(geometry, NECK), { position, normal } = geometry.attributes;
  const between = (list, at) => {
    const i = Math.min(list.length - 2, Math.max(0, Math.floor(at))), t = Math.min(1, Math.max(0, at - i));
    return [i, t];
  };
  const moved = corners.map(([i]) => {
    const x = position.getX(i) - NAPE.x, y = position.getY(i), z = position.getZ(i) - NAPE.z;
    const now = Math.hypot(x, z), angle = Math.atan2(x, -z) * 180 / Math.PI;
    const share = ramp(1.718, 1.745, y) * ramp(1.872, 1.855, y) * ramp(125, 100, Math.abs(angle));
    if (!share) return 0;
    const [row, across] = between(NAPE.angles, (angle + 100) / 20), [column, up] = between(NAPE.reach[0], (y - NAPE.from) / NAPE.step);
    const at = k => NAPE.reach[k][column] * (1 - up) + NAPE.reach[k][column + 1] * up;
    const wanted = at(row) * (1 - across) + at(row + 1) * across;
    if (now < .04 || now - wanted > .03 || wanted - now > .05) return 0; // Not the skin of her neck.
    const scale = 1 + (wanted / now - 1) * share;
    for (const copy of corners[of.get(i)]) position.setXYZ(copy, NAPE.x + x * scale, y, NAPE.z + z * scale);
    return share;
  });
  const facing = corners.map(() => new THREE.Vector3()), [a, b, c] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  for (const triangle of triangles) {
    a.fromBufferAttribute(position, triangle[0]);
    b.fromBufferAttribute(position, triangle[1]).sub(a);
    c.fromBufferAttribute(position, triangle[2]).sub(a);
    b.cross(c);
    for (const i of triangle) if (of.has(i)) facing[of.get(i)].add(b);
  }
  corners.forEach((copies, corner) => {
    if (!moved[corner]) return;
    facing[corner].normalize();
    for (const i of copies) {
      a.fromBufferAttribute(normal, i).lerp(facing[corner], moved[corner]).normalize();
      normal.setXYZ(i, a.x, a.y, a.z);
    }
  });
}

// Irons the ridges out of her neck without thinning it.
function smoothNeck(THREE, geometry) {
  const { corners, of, triangles } = patch(geometry, NECK), { position, normal, skinIndex, skinWeight } = geometry.attributes;
  const [cx, , cz] = NECK.at, places = corners.map(([i]) => [position.getX(i), position.getY(i), position.getZ(i)]);
  // All of her neck, fading out into her shoulders, jaw and hair.
  const share = places.map(([x, y, z]) => ramp(.105, .078, Math.hypot(x - cx, z - cz)) * ramp(1.672, 1.70, y) * ramp(1.835, 1.815, y));
  const beside = corners.map(() => new Set());
  const whole = triangles.filter(triangle => triangle.every(c => of.has(c)));
  for (const triangle of whole) for (const c of triangle) for (const other of triangle) if (of.get(other) !== of.get(c)) beside[of.get(c)].add(of.get(other));
  const loose = share.flatMap((amount, c) => (amount && beside[c].size ? [[c, amount / beside[c].size, [...beside[c]]]] : []));
  // Draws every corner toward the middle of its neighbours, or away for a negative amount.
  const relax = (values, size, amount) => {
    const before = values.slice();
    for (const [corner, pull, others] of loose) for (let k = 0; k < size; k++) {
      const here = before[corner * size + k];
      let sum = 0;
      for (let n = 0; n < others.length; n++) sum += before[others[n] * size + k] - here;
      values[corner * size + k] = here + sum * pull * amount;
    }
  };
  // Each pass in is followed by a slightly stronger one out, so bumps go but her neck keeps its girth (Taubin).
  const flat = Float64Array.from(places.flat());
  for (let pass = 0; pass < 450; pass++) { relax(flat, 3, .6); relax(flat, 3, -.611); }
  const skin = places.map((_, c) => [...flat.subarray(c * 3, c * 3 + 3)]);

  // Her head's bronze follows these weights, so they are evened out too.
  const held = [...new Set(corners.flatMap(([i]) => [0, 1, 2, 3].map(k => skinIndex.getComponent(i, k))))];
  const grip = Float64Array.from(corners.flatMap(([i]) => {
    const all = held.map(() => 0);
    for (let k = 0; k < 4; k++) all[held.indexOf(skinIndex.getComponent(i, k))] += skinWeight.getComponent(i, k);
    return all;
  }));
  for (let pass = 0; pass < 60; pass++) relax(grip, held.length, .6);

  const facing = corners.map(() => new THREE.Vector3()), [a, b, c] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  for (const triangle of whole) {
    const at = triangle.map(i => of.get(i));
    a.fromArray(skin[at[0]]); b.fromArray(skin[at[1]]).sub(a); c.fromArray(skin[at[2]]).sub(a);
    b.cross(c);
    for (const corner of at) facing[corner].add(b);
  }
  corners.forEach((copies, corner) => {
    if (!share[corner]) return;
    const most = held.map((bone, k) => [grip[corner * held.length + k], bone]).sort((x, y) => y[0] - x[0]).slice(0, 4);
    const total = most.reduce((sum, [weight]) => sum + weight, 0);
    facing[corner].normalize();
    for (const i of copies) {
      position.setXYZ(i, ...skin[corner]);
      a.fromBufferAttribute(normal, i).lerp(facing[corner], Math.min(1, share[corner] * 4)).normalize();
      normal.setXYZ(i, a.x, a.y, a.z);
      for (let k = 0; k < 4; k++) {
        skinIndex.setComponent(i, k, most[k]?.[1] ?? 0);
        skinWeight.setComponent(i, k, (most[k]?.[0] ?? 0) / total);
      }
    }
  });
}

// Adds copies of the corners in `from`. Her print ignores the unwrapping; see seamless-print.js.
function extend(THREE, geometry, from, index) {
  for (const [name, attribute] of Object.entries(geometry.attributes)) {
    const { array, itemSize, normalized, count } = attribute, values = new array.constructor((count + from.length) * itemSize);
    values.set(array);
    from.forEach((i, n) => { for (let k = 0; k < itemSize; k++) values[(count + n) * itemSize + k] = array[i * itemSize + k]; });
    geometry.setAttribute(name, new THREE.BufferAttribute(values, itemSize, normalized));
  }
  geometry.setIndex(index);
}

// Moves her necklace straight out as far as the skin it lies on, so that it hangs as it did. It is hers alone afterwards.
function followNeck(THREE, chain, before, after) {
  if (!chain) return;
  const near = [];
  for (let i = 0; i < before.count; i++) {
    const from = new THREE.Vector3().fromBufferAttribute(before, i);
    const by = Math.hypot(after.getX(i) - NAPE.x, after.getZ(i) - NAPE.z) - Math.hypot(from.x - NAPE.x, from.z - NAPE.z);
    if (from.y > 1.66 && from.y < 1.82 && Math.hypot(from.x - NAPE.x, from.z - NAPE.z) < .17) near.push([from, by]);
  }
  const geometry = chain.geometry.clone(), { position } = geometry.attributes, at = new THREE.Vector3();
  for (let i = 0; i < position.count; i++) {
    at.fromBufferAttribute(position, i);
    if (at.y < 1.66) continue;
    let total = 0, push = 0;
    for (const [from, by] of near) {
      const away = from.distanceToSquared(at);
      if (away > .0016) continue;
      const weight = (1 - away / .0016) ** 2;
      total += weight;
      push += by * weight;
    }
    if (!total) continue;
    const scale = 1 + Math.max(0, push / total) * 1.2 / Math.hypot(at.x - NAPE.x, at.z - NAPE.z);
    position.setXYZ(i, NAPE.x + (at.x - NAPE.x) * scale, at.y, NAPE.z + (at.z - NAPE.z) * scale);
  }
  chain.geometry = geometry;
  chain.boundingBox = chain.boundingSphere = null;
}

export function mendSkin(THREE, body, necklace) {
  fillHole(THREE, body.geometry);
  smoothPucker(body.geometry);
  const before = body.geometry.attributes.position.clone();
  fillNape(THREE, body.geometry);
  smoothNeck(THREE, body.geometry);
  followNeck(THREE, necklace, before, body.geometry.attributes.position);
  body.boundingBox = body.boundingSphere = null;
}
