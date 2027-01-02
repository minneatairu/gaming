// Cuts each society member's name for her earring, and saves them in home-earring.glb beside Venus's own earring, which is
// kept exactly as it is. The lighter hoop had "Venus" welded into it, so the two bamboo pieces that held it are replaced by
// copies of their neighbours. Needs `three`, and the font Lobster (SIL Open Font License, github.com/google/fonts):
//   node tools/name-earrings.mjs Lobster-Regular.ttf
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { EARRING_NAMES } from '../public/episode-one/home-names.js';

const FILE = fileURLToPath(new URL('../public/episode-one/home-earring.glb', import.meta.url));
// An earring hangs from its top, half a metre to its middle, and is read from +x with its words running towards -z.
const MIDDLE = -.5, ROW = -.47;
const REACH = .385; // How far from the middle a name ends: just inside the bamboo at either side.
const TALL = .34, WIDEN = 1.32; // The tallest a capital may be, and the most a short name may be stretched to reach.
const THICK = .05, ROUND = .016;
const STEP = .004; // Every other letter is this much thicker, so that where two overlap their faces do not flicker.
const OVERLAP = .03; // How far each letter runs into the last, in letter heights, so that a name is one piece of metal.
const INNER = .335, EASE = 1.5; // Nearer the middle than the bamboo ever comes, and how ragged the ends of its pieces are, in degrees.
const WELDED = [[71, 103, 133, 165], [259, 291, 198, 231]]; // Where the name was held, and what goes there instead, in degrees.

function read() {
  const data = readFileSync(FILE), length = data.readUInt32LE(12), json = JSON.parse(data.subarray(20, 20 + length));
  const view = index => { const { byteOffset = 0, byteLength } = json.bufferViews[index]; return data.subarray(28 + length + byteOffset, 28 + length + byteOffset + byteLength); };
  const mesh = name => {
    const node = json.nodes.find(one => one.name === name);
    if (!node) return null;
    const { attributes, indices } = json.meshes[node.mesh].primitives[0], points = json.accessors[attributes.POSITION], order = json.accessors[indices];
    const bytes = view(points.bufferView), faces = view(order.bufferView).subarray(order.byteOffset ?? 0);
    return { bytes, count: points.count, index: Array.from({ length: order.count }, (_, i) => faces.readUInt16LE(i * 2)),
      point: i => [0, 2, 4].map(at => bytes.readInt16LE(i * 12 + at) / 32767), normal: i => [8, 9, 10].map(at => bytes.readInt8(i * 12 + at) / 127) };
  };
  return { whole: mesh('whole'), light: mesh('light'), hoop: mesh('hoop') };
}

/** Lists of `{ point, normal }` corners, three to a triangle, packed as the file has them. */
function pack(corners) {
  const seen = new Map(), rows = [], index = corners.map(({ point, normal }) => {
    const row = Buffer.alloc(12), size = Math.hypot(...normal) || 1;
    point.forEach((n, i) => row.writeInt16LE(Math.round(Math.max(-1, Math.min(1, n)) * 32767), i * 2));
    normal.forEach((n, i) => row.writeInt8(Math.round(n / size * 127), 8 + i));
    const key = row.toString('latin1');
    if (!seen.has(key)) seen.set(key, rows.push(row) - 1);
    return seen.get(key);
  });
  return { bytes: Buffer.concat(rows), count: rows.length, index };
}

function clearHoop({ index, point, normal }) {
  const angle = ([, y, z]) => (Math.atan2(z, y - MIDDLE) * 180 / Math.PI + 360) % 360, corners = [];
  const turned = ([x, y, z], by, about) => { const c = Math.cos(by), s = Math.sin(by); return [x, about + (y - about) * c - z * s, (y - about) * s + z * c]; };
  for (let f = 0; f < index.length; f += 3) {
    const face = index.slice(f, f + 3).map(i => ({ point: point(i), normal: normal(i) }));
    const at = face.map(({ point: p }) => angle(p)), within = (from, to) => at.every(a => a > from - EASE && a < to + EASE);
    if (face.some(({ point: [, y, z] }) => Math.hypot(y - MIDDLE, z) < INNER)) continue; // Her name.
    if (!WELDED.some(([from, to]) => at.some(a => a > from + EASE && a < to - EASE) || within(from, to))) corners.push(...face);
    for (const [from, to, first, last] of WELDED) if (within(first, last)) {
      const by = ((from + to) - (first + last)) / 2 * Math.PI / 180;
      corners.push(...face.map(one => ({ point: turned(one.point, by, MIDDLE), normal: turned(one.normal, by, 0) })));
    }
  }
  return pack(corners);
}

async function cutNames(fontFile) {
  const THREE = await import('three');
  const { TTFLoader } = await import('three/addons/loaders/TTFLoader.js');
  const { Font } = await import('three/addons/loaders/FontLoader.js');
  const { toCreasedNormals } = await import('three/addons/utils/BufferGeometryUtils.js');
  const file = readFileSync(fontFile), data = new TTFLoader().parse(file.buffer.slice(file.byteOffset, file.byteOffset + file.length)), font = new Font(data);
  const ROWS = 160, LOW = -.4, HIGH = 1.1, rowOf = y => Math.round((y - LOW) / (HIGH - LOW) * ROWS);
  // The leftmost and rightmost a shape goes in each row of a letter.
  const sides = shapes => {
    const left = new Float64Array(ROWS + 1).fill(Infinity), right = new Float64Array(ROWS + 1).fill(-Infinity);
    for (const shape of shapes) { const points = shape.getPoints(24); points.forEach((a, i) => {
      const b = points[(i + 1) % points.length];
      for (let k = 0; k <= 60; k++) { const row = rowOf(a.y + (b.y - a.y) * k / 60), x = a.x + (b.x - a.x) * k / 60; left[row] = Math.min(left[row], x); right[row] = Math.max(right[row], x); }
    }); }
    return { left, right };
  };
  // An outline in as few points as look round.
  const spare = list => {
    const points = list.filter((p, i) => p.distanceTo(list[(i + 1) % list.length]) > 1e-5), keep = new Set([0, Math.floor(points.length / 2)]);
    const split = (a, b) => {
      const from = points[a], to = points[b % points.length], along = to.clone().sub(from), size = along.length() || 1;
      let far = 0, which = -1;
      for (let i = a + 1; i < b; i++) { const off = Math.abs(points[i].clone().sub(from).cross(along)) / size; if (off > far) { far = off; which = i; } }
      if (far > .006) { keep.add(which); split(a, which); split(which, b); }
    };
    split(0, Math.floor(points.length / 2)); split(Math.floor(points.length / 2), points.length);
    return points.filter((_, i) => keep.has(i));
  };
  const moved = (shape, dx, dy) => {
    const { shape: outline, holes } = shape.extractPoints(8), to = list => list.map(p => new THREE.Vector2(p.x + dx, p.y + dy)), next = new THREE.Shape(to(outline));
    next.holes = holes.map(hole => new THREE.Path(to(hole)));
    return next;
  };
  const capital = (() => { const box = new THREE.Box2(); for (const shape of font.generateShapes('E', 1)) box.expandByPoint(new THREE.Vector2(0, Math.max(...shape.getPoints().map(p => p.y)))); return box.max.y; })();
  return EARRING_NAMES.filter(Boolean).map(name => {
    let all = [], pen = 0, count = 0;
    for (const letter of name) {
      let shapes = font.generateShapes(letter, 1);
      if (!shapes.length) throw new Error(`The font has no ${letter}`);
      if (letter === 'i') { // Its dot is brought down onto it, as on a real name earring.
        const [stem, dot] = shapes.sort((a, b) => Math.min(...a.getPoints().map(p => p.y)) - Math.min(...b.getPoints().map(p => p.y)));
        const gap = Math.min(...dot.getPoints().map(p => p.y)) - Math.max(...stem.getPoints().map(p => p.y));
        shapes = [stem, moved(dot, -.02, -gap - OVERLAP)];
      }
      if (all.length) { // Up against the last letter, until they run together.
        const before = sides(all), next = sides(shapes);
        let gap = Infinity;
        for (let row = 0; row <= ROWS; row++) gap = Math.min(gap, next.left[row] - before.right[row]);
        pen = Math.min(pen, -gap - OVERLAP);
      }
      all.push(...shapes.map(shape => Object.assign(moved(shape, pen, 0), { stands: (count++ % 2) * STEP })));
      pen += (data.glyphs[letter].ha) / data.resolution;
    }
    const box = new THREE.Box2();
    for (const shape of all) for (const p of shape.getPoints()) box.expandByPoint(p);
    const width = box.max.x - box.min.x, high = Math.min(TALL / capital, REACH * 2 / width), wide = Math.min(high * WIDEN, REACH * 2 / width);
    const middle = new THREE.Vector2((box.min.x + box.max.x) / 2, (box.min.y + box.max.y) / 2);
    const sized = all.map(shape => {
      const { shape: outline, holes } = shape.extractPoints(1), to = list => spare(list).map(p => new THREE.Vector2((p.x - middle.x) * wide, (p.y - middle.y) * high)), next = new THREE.Shape(to(outline));
      next.holes = holes.map(hole => new THREE.Path(to(hole)));
      return Object.assign(next, { stands: shape.stands });
    });
    const corners = [];
    for (const shape of sized) {
      const thick = THICK + shape.stands;
      const geometry = toCreasedNormals(new THREE.ExtrudeGeometry(shape, { depth: (thick - ROUND) * 2, bevelEnabled: true, bevelThickness: ROUND, bevelSize: ROUND, bevelOffset: -ROUND * .7, bevelSegments: 1, curveSegments: 1 }).translate(0, 0, ROUND - thick), .9);
      const { position, normal } = geometry.attributes;
      for (let i = 0; i < position.count; i++) corners.push({ point: [position.getZ(i), position.getY(i) + ROW, -position.getX(i)], normal: [normal.getZ(i), normal.getY(i), -normal.getX(i)] });
    }
    console.log(name, 'width', (wide * width).toFixed(3), 'capital', (high * capital).toFixed(3), 'stretch', (wide / high).toFixed(2), 'triangles', corners.length / 3);
    return { name, ...pack(corners) };
  });
}

function write(parts) {
  const json = { asset: { version: '2.0', generator: 'name-earrings' }, scene: 0, scenes: [{ nodes: parts.map((_, i) => i) }], nodes: [], meshes: [], accessors: [], bufferViews: [], buffers: [],
    extensionsUsed: ['KHR_mesh_quantization'], extensionsRequired: ['KHR_mesh_quantization'] }, chunks = [];
  let size = 0;
  const add = (bytes, view) => { json.bufferViews.push({ buffer: 0, byteOffset: size, byteLength: bytes.length, ...view }); const padded = Buffer.concat([bytes, Buffer.alloc(-bytes.length & 3)]); chunks.push(padded); size += padded.length; return json.bufferViews.length - 1; };
  parts.forEach(({ name, bytes, count, index }, n) => {
    const view = add(bytes, { byteStride: 12, target: 34962 }), min = [1, 1, 1].map(() => Infinity), max = min.map(() => -Infinity);
    for (let i = 0; i < count; i++) for (let k = 0; k < 3; k++) { const v = bytes.readInt16LE(i * 12 + k * 2); min[k] = Math.min(min[k], v); max[k] = Math.max(max[k], v); }
    const order = Buffer.alloc(index.length * 2);
    index.forEach((i, k) => order.writeUInt16LE(i, k * 2));
    const at = json.accessors.push({ bufferView: view, componentType: 5122, normalized: true, count, type: 'VEC3', min, max }, { bufferView: view, byteOffset: 8, componentType: 5120, normalized: true, count, type: 'VEC3' },
      { bufferView: add(order, { target: 34963 }), componentType: 5123, count: index.length, type: 'SCALAR' }) - 3;
    json.meshes.push({ name, primitives: [{ attributes: { POSITION: at, NORMAL: at + 1 }, indices: at + 2 }] });
    json.nodes.push({ name, mesh: n });
  });
  json.buffers.push({ byteLength: size });
  let text = Buffer.from(JSON.stringify(json));
  text = Buffer.concat([text, Buffer.alloc(-text.length & 3, 32)]);
  const head = Buffer.alloc(20), body = Buffer.alloc(8);
  head.write('glTF'); head.writeUInt32LE(2, 4); head.writeUInt32LE(28 + text.length + size, 8); head.writeUInt32LE(text.length, 12); head.write('JSON', 16);
  body.writeUInt32LE(size, 0); body.write('BIN\0', 4);
  writeFileSync(FILE, Buffer.concat([head, text, body, ...chunks]));
  console.log('bytes', 28 + text.length + size);
}

const { whole, light, hoop } = read();
write([{ name: 'whole', ...whole }, { name: 'hoop', ...(hoop ?? clearHoop(light)) }, ...await cutNames(process.argv[2])]);
