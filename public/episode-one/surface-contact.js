// Compressed models interleave their data, which has no getComponent.
const READ = ['getX', 'getY', 'getZ', 'getW'];
// Lets a pose rest on whatever is really there, instead of on per-object numbers.
//
// A height profile is a small top-down map baked once from a model's own triangles.
// Every copy of the model shares it, and reading it is an array lookup.

const STRIDE = 12; // Street vertex layout: position first, 12 floats per vertex.

export function createHeightProfile(vertexLists, { cell = .03, stride = STRIDE } = {}) {
  const lists = vertexLists.filter(list => list?.length);
  let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
  for (const list of lists) {
    for (let i = 0; i < list.length; i += stride) {
      minX = Math.min(minX, list[i]); maxX = Math.max(maxX, list[i]);
      minZ = Math.min(minZ, list[i + 2]); maxZ = Math.max(maxZ, list[i + 2]);
    }
  }
  if (!(maxX > minX && maxZ > minZ)) return null;
  const columns = Math.ceil((maxX - minX) / cell) + 1, rows = Math.ceil((maxZ - minZ) / cell) + 1;
  const heights = new Float32Array(columns * rows).fill(-Infinity);
  for (const list of lists) {
    for (let i = 0; i + stride * 2 + 2 < list.length; i += stride * 3) {
      const ax = (list[i] - minX) / cell, ay = list[i + 1], az = (list[i + 2] - minZ) / cell;
      const bx = (list[i + stride] - minX) / cell, by = list[i + stride + 1], bz = (list[i + stride + 2] - minZ) / cell;
      const cx = (list[i + stride * 2] - minX) / cell, cy = list[i + stride * 2 + 1], cz = (list[i + stride * 2 + 2] - minZ) / cell;
      const area = (bz - cz) * (ax - cx) + (cx - bx) * (az - cz);
      if (Math.abs(area) < 1e-9) continue; // Seen edge-on from above.
      const x1 = Math.floor(Math.max(ax, bx, cx)), z1 = Math.floor(Math.max(az, bz, cz));
      for (let z = Math.ceil(Math.min(az, bz, cz)); z <= z1; z++) {
        for (let x = Math.ceil(Math.min(ax, bx, cx)); x <= x1; x++) {
          const s = ((bz - cz) * (x - cx) + (cx - bx) * (z - cz)) / area;
          const t = ((cz - az) * (x - cx) + (ax - cx) * (z - cz)) / area;
          if (s < -1e-6 || t < -1e-6 || s + t > 1 + 1e-6) continue;
          const at = z * columns + x;
          heights[at] = Math.max(heights[at], s * ay + t * by + (1 - s - t) * cy);
        }
      }
    }
  }
  const read = (x, z) => x < 0 || z < 0 || x >= columns || z >= rows ? -Infinity : heights[z * columns + x];
  // Interpolate over continuous surface, but never invent a ramp across an edge.
  return (x, z) => {
    const gx = (x - minX) / cell, gz = (z - minZ) / cell;
    const nearest = read(Math.round(gx), Math.round(gz));
    const x0 = Math.floor(gx), z0 = Math.floor(gz), fx = gx - x0, fz = gz - z0;
    const a = read(x0, z0), b = read(x0 + 1, z0), c = read(x0, z0 + 1), d = read(x0 + 1, z0 + 1);
    if (!(Math.max(a, b, c, d) - Math.min(a, b, c, d) < cell * 2)) return nearest;
    return (a * (1 - fx) + b * fx) * (1 - fz) + (c * (1 - fx) + d * fx) * fz;
  };
}

// How far the back of her thigh sits from the bone, as a fraction of thigh length.
// Measured from the loaded model once, so the seat fits her actual body and outfit.
export const DEFAULT_SEAT_PADDING = .2;
export const measureSeatPadding = (THREE, visual, chain) =>
  measureThigh(THREE, visual, chain, { side: 1, from: .1, to: .65, fallback: DEFAULT_SEAT_PADDING });
// The same for the top of her thigh near the knee, where her hands rest.
export const measureLapHeight = (THREE, visual, chain) =>
  measureThigh(THREE, visual, chain, { side: -1, from: .55, to: .95, fallback: .17 });
function measureThigh(THREE, visual, chain, { side, from, to, fallback }) {
  const { thigh, shin, foot } = chain ?? {};
  const toes = foot?.children?.find(node => node.isBone);
  if (!thigh || !shin || !toes) return fallback;
  const distances = [];
  visual.traverse(mesh => {
    if (!mesh.isSkinnedMesh || !mesh.skeleton) return;
    const { bones, boneInverses } = mesh.skeleton;
    const rest = bone => {
      const index = bones.indexOf(bone);
      return index < 0 ? null : new THREE.Vector3().setFromMatrixPosition(boneInverses[index].clone().invert());
    };
    const thighIndex = bones.indexOf(thigh);
    const hip = rest(thigh), knee = rest(shin), ankle = rest(foot), toe = rest(toes);
    const { position, skinIndex, skinWeight } = mesh.geometry.attributes;
    if (!hip || !knee || !ankle || !toe || !position || !skinIndex || !skinWeight) return;
    const axis = knee.clone().sub(hip), length = axis.length();
    if (length < 1e-6) return;
    axis.divideScalar(length);
    const back = ankle.clone().sub(toe);
    back.addScaledVector(axis, -back.dot(axis)).normalize();
    const point = new THREE.Vector3();
    const step = Math.max(1, Math.floor(position.count / 12000));
    for (let i = 0; i < position.count; i += step) {
      let weight = 0;
      for (let k = 0; k < 4; k++) if (skinIndex[READ[k]](i) === thighIndex) weight += skinWeight[READ[k]](i);
      if (weight < .6) continue;
      point.fromBufferAttribute(position, i).applyMatrix4(mesh.bindMatrix).sub(hip);
      const along = point.dot(axis) / length;
      if (along < from || along > to) continue;
      point.addScaledVector(axis, -point.dot(axis));
      const depth = point.dot(back) * side;
      // Only the strip directly underneath her (or on top) carries weight.
      if (depth > 0 && depth > point.length() * .85) distances.push(depth / length);
    }
  });
  if (distances.length < 12) return fallback;
  distances.sort((a, b) => a - b);
  return Math.min(.5, Math.max(.12, distances[Math.floor(distances.length * .9)]));
}

// How far her hips and upper thighs reach out from her centre line, as a fraction of thigh
// length, so her hands come down beside her body instead of inside it.
export const DEFAULT_HIP_WIDTH = .5;
export function measureHipWidth(THREE, visual, chains, hips) {
  const [a, b] = chains ?? [];
  if (!a?.thigh || !a.shin || !b?.thigh || !hips) return DEFAULT_HIP_WIDTH;
  const widths = [];
  visual.traverse(mesh => {
    if (!mesh.isSkinnedMesh || !mesh.skeleton) return;
    const { bones, boneInverses } = mesh.skeleton;
    const rest = bone => {
      const index = bones.indexOf(bone);
      return index < 0 ? null : new THREE.Vector3().setFromMatrixPosition(boneInverses[index].clone().invert());
    };
    const first = rest(a.thigh), second = rest(b.thigh), knee = rest(a.shin);
    const { position, skinIndex, skinWeight } = mesh.geometry.attributes;
    if (!first || !second || !knee || !position || !skinIndex || !skinWeight) return;
    const body = new Set([hips, a.thigh, b.thigh].map(bone => bones.indexOf(bone)));
    const down = knee.clone().sub(first), length = down.length();
    if (length < 1e-6) return;
    down.divideScalar(length);
    const middle = first.clone().add(second).multiplyScalar(.5);
    const lateral = first.clone().sub(second).normalize(), point = new THREE.Vector3();
    const step = Math.max(1, Math.floor(position.count / 12000));
    for (let i = 0; i < position.count; i += step) {
      let weight = 0;
      for (let k = 0; k < 4; k++) if (body.has(skinIndex[READ[k]](i))) weight += skinWeight[READ[k]](i);
      if (weight < .6) continue;
      point.fromBufferAttribute(position, i).applyMatrix4(mesh.bindMatrix).sub(middle);
      const along = point.dot(down) / length;
      if (along > -.35 && along < .5) widths.push(Math.abs(point.dot(lateral)) / length);
    }
  });
  if (widths.length < 24) return DEFAULT_HIP_WIDTH;
  widths.sort((x, y) => x - y);
  return Math.min(.85, Math.max(.4, widths[Math.floor(widths.length * .985)]));
}

// Pull a palm in toward the shoulder until the arm can really touch the surface there.
// near, when given, is the closest spot the palm may take, just outside her hip.
// Points are in one Y-up frame; returns null when nothing within reach is at seat level.
export function reachableContact({ shoulder, palm, arm, lift, floorAt, level, tolerance, near: from = shoulder }) {
  const dx = palm.x - from.x, dz = palm.z - from.z;
  const contact = t => {
    const x = from.x + dx * t, z = from.z + dz * t, y = floorAt(x, z);
    return Number.isFinite(y) && Math.abs(y - level) <= tolerance &&
      Math.hypot(x - shoulder.x, z - shoulder.z, shoulder.y - y - lift) <= arm * .985 ? { x, y, z } : null;
  };
  for (let step = 0; step <= 10; step++) {
    let near = 1 - step / 10, found = contact(near);
    if (!found) continue;
    // Close in on the exact limit so the palm glides instead of stepping.
    if (step) for (let far = near + .1, i = 0; i < 6; i++) {
      const middle = (near + far) / 2, better = contact(middle);
      if (better) { near = middle; found = better; } else far = middle;
    }
    return found;
  }
  return null;
}

// How far back she has to lean, turning about her lower spine, before both palms can press on
// the surface beside her, and where they land. Null when no comfortable lean gets them there.
// Shoulders and pivot are in one Y-up frame; forward is the way she faces, flat and unit length.
export function leanToReach({ pivot, shoulders, forward, arm, out, lift, floorAt, level, tolerance, most = .8 }) {
  const landing = (shoulder, lean) => {
    const dx = shoulder.x - pivot.x, dy = shoulder.y - pivot.y, dz = shoulder.z - pivot.z;
    const ahead = dx * forward.x + dz * forward.z;
    const back = ahead * Math.cos(lean) - dy * Math.sin(lean) - ahead;
    const beside = dx * forward.z - dz * forward.x; // Along her own left-right line.
    const wider = Math.sign(beside) * Math.max(0, out - Math.abs(beside));
    const x = shoulder.x + forward.x * back + forward.z * wider, z = shoulder.z + forward.z * back - forward.x * wider;
    const y = floorAt(x, z);
    return Number.isFinite(y) && Math.abs(y - level) <= tolerance &&
      Math.hypot(wider, pivot.y + dy * Math.cos(lean) + ahead * Math.sin(lean) - y - lift) <= arm ? { x, y, z } : null;
  };
  for (let lean = 0; lean <= most; lean += .02) {
    const palms = shoulders.map(shoulder => landing(shoulder, lean));
    if (palms.every(Boolean)) return { lean, palms };
  }
  return null;
}
