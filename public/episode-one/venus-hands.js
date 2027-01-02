// Venus's own hands and manicure. The hands she was modelled with have fused and extra fingers, so
// they are cut off at the wrist and sculpted again here. The finger bones she came with are moved into the new
// joints, so any pose that moves them moves these fingers. Her sisters share her model; it is not changed.
//
// A hand is described in the space of her left hand bone, and mirrored in X for the right: Y runs to
// the fingertips, +Z is the back of the hand and the thumb is on +X. Lengths are in the model's own units.
export const NAIL_COLOR = '#b00020';
export const clean = name => String(name || '').replace(/[^a-z0-9]/gi, '').toLowerCase();

// knuckle, how far each joint curls toward the palm, how far the finger fans toward the thumb,
// the length of each segment, its thickness from knuckle to tip, and how far the nail runs past it.
export const FINGERS = {
  index: { at: [.0395, .088, -.005], curl: [10, 16, 8], fan: 7, bones: [.047, .030, .024], thick: [.0120, .0082], nail: .030 },
  middle: { at: [.0135, .094, 0], curl: [18, 20, 10], fan: 1.5, bones: [.052, .034, .025], thick: [.0122, .0083], nail: .031 },
  ring: { at: [-.0125, .089, -.001], curl: [22, 24, 10], fan: -4, bones: [.048, .032, .024], thick: [.0116, .0079], nail: .030 },
  pinky: { at: [-.0365, .078, -.006], curl: [16, 20, 10], fan: -11, bones: [.037, .024, .021], thick: [.0102, .0070], nail: .026 },
};
export const THUMB = { from: [.016, .012, -.012], at: [.044, .046, -.026], lean: [.42, .86, -.28], back: [.62, 0, .78], bend: 8, bones: [.034, .030], thick: [.0138, .0092], nail: .028 };
const CUT = .008, WELD = -.03, CELL = .0032;

const mix = (a, b, t) => a + (b - a) * t;
export const ramp = (from, to, v) => { const t = Math.min(1, Math.max(0, (v - from) / (to - from))); return t * t * (3 - 2 * t); };
const blend = (a, b, k) => { const h = Math.max(0, 1 - Math.abs(a - b) / k); return Math.min(a, b) - h * h * k / 4; };
// A rounded, tapering limb.
function limb(x, y, z, bone) {
  // Read one by one: unpacking the array is several times slower, and this runs millions of times.
  const ax = bone[0], ay = bone[1], az = bone[2], bx = bone[3], by = bone[4], bz = bone[5], from = bone[6], to = bone[7];
  const dx = bx - ax, dy = by - ay, dz = bz - az;
  const t = Math.min(1, Math.max(0, ((x - ax) * dx + (y - ay) * dy + (z - az) * dz) / (dx * dx + dy * dy + dz * dz)));
  const u = x - ax - dx * t, v = y - ay - dy * t, w = z - az - dz * t;
  return Math.sqrt(u * u + v * v + w * w) - mix(from, to, t); // Much quicker here than Math.hypot.
}

// Poses the fingers. Returns each as limbs, with the frame its nail grows in.
export function poseHand(THREE) {
  const turn = Math.PI / 180, fingers = [];
  const walk = (start, along, back, bends, lengths, [thick, thin], nail) => {
    const at = start.clone(), side = new THREE.Vector3().crossVectors(along, back).normalize(), joints = [];
    const frameAt = () => new THREE.Matrix4().makeBasis(side, along, new THREE.Vector3().crossVectors(side, along).normalize()).setPosition(at);
    const total = lengths.reduce((sum, length) => sum + length, 0), limbs = [];
    let gone = 0;
    lengths.forEach((length, i) => {
      // Turning about this axis carries the fingertip away from the back of the hand.
      along.applyAxisAngle(side, -bends[i] * turn);
      joints.push(frameAt()); // A bone runs along its own Y, and turning it back about X curls the finger.
      const end = at.clone().addScaledVector(along, length);
      limbs.push([...at.toArray(), ...end.toArray(), mix(thick, thin, gone / total), mix(thick, thin, (gone + length) / total)]);
      gone += length;
      if (i < lengths.length - 1) at.copy(end);
    });
    const up = new THREE.Vector3().crossVectors(side, along).normalize();
    fingers.push({ limbs, joints, nail, thin, last: lengths.at(-1), frame: new THREE.Matrix4().makeBasis(new THREE.Vector3().crossVectors(along, up), along, up).setPosition(at) });
  };
  for (const { at, curl, fan, bones, thick, nail } of Object.values(FINGERS)) {
    walk(new THREE.Vector3(...at), new THREE.Vector3(Math.sin(fan * turn), Math.cos(fan * turn), 0), new THREE.Vector3(0, 0, 1), curl, bones, thick, nail);
  }
  const along = new THREE.Vector3(...THUMB.lean).normalize(), back = new THREE.Vector3(...THUMB.back);
  back.addScaledVector(along, -back.dot(along)).normalize();
  walk(new THREE.Vector3(...THUMB.at), along, back, [0, THUMB.bend], THUMB.bones, THUMB.thick, THUMB.nail);
  // The ball of her thumb moves too.
  const from = new THREE.Vector3(...THUMB.from), run = new THREE.Vector3(...THUMB.at).sub(from).normalize(), up = new THREE.Vector3(...THUMB.back);
  up.addScaledVector(run, -up.dot(run)).normalize();
  fingers.at(-1).joints.unshift(new THREE.Matrix4().makeBasis(new THREE.Vector3().crossVectors(run, up), run, up).setPosition(from));
  return fingers;
}

// How far a point is from her skin; negative inside.
export function createHandShape(fingers) {
  const palm = Object.values(FINGERS).map(({ at: [x, y, z] }) => [x * .52, .012, -.003, x * .97, y - .010, z - .004, .0185, .0106]);
  const heel = [-.020, .018, -.012, -.030, .055, -.012, .0165, .0145];
  const thenar = [...THUMB.from, ...THUMB.at, .0185, .0150];
  return (x, y, z) => {
    // Her wrist is wider than it is deep.
    let hand = limb(x * .82, y, z, [0, -.08, 0, 0, .020, -.003, .0305, .0245]);
    for (const bone of palm) hand = blend(hand, limb(x, y, z, bone), .020);
    hand = blend(hand, limb(x, y, z, heel), .016);
    hand = blend(hand, limb(x, y, z, thenar), .020);
    let apart = Infinity;
    for (const { limbs } of fingers) {
      let finger = Infinity;
      for (const part of limbs) finger = blend(finger, limb(x, y, z, part), .002);
      apart = Math.min(apart, finger);
    }
    return blend(hand, apart, .009);
  };
}

// Skins the shape with "surface nets": one vertex per grid cell the surface crosses.
export function sculptHand(THREE) {
  const fingers = poseHand(THREE), shape = createHandShape(fingers);
  // Her hand starts under her sleeve and comes out through it, so the join is a line with no step.
  const inset = (x, y, z) => shape(x, y, z) + .0025 * (1 - ramp(-.018, -.004, y));
  const low = [-.075, -.022, -.115], size = [.175, .245, .155].map(v => Math.ceil(v / CELL));
  const [nx, ny, nz] = size, at = (i, j, k) => i + nx * (j + ny * k), field = new Float32Array(nx * ny * nz);
  // Most of the grid is nowhere near her skin: one look at the middle of a block settles all of it.
  const BLOCK = 6, far = CELL * BLOCK * .87 + .012;
  for (let k = 0; k < nz; k += BLOCK) for (let j = 0; j < ny; j += BLOCK) for (let i = 0; i < nx; i += BLOCK) {
    const middle = inset(...[i, j, k].map((v, n) => low[n] + (v + BLOCK / 2) * CELL)), skip = Math.abs(middle) > far;
    for (let c = k; c < Math.min(nz, k + BLOCK); c++) for (let b = j; b < Math.min(ny, j + BLOCK); b++) for (let a = i; a < Math.min(nx, i + BLOCK); a++) {
      field[at(a, b, c)] = skip ? middle : inset(low[0] + a * CELL, low[1] + b * CELL, low[2] + c * CELL);
    }
  }
  const slope = (x, y, z) => {
    const e = .0006, g = [inset(x + e, y, z) - inset(x - e, y, z), inset(x, y + e, z) - inset(x, y - e, z), inset(x, y, z + e) - inset(x, y, z - e)];
    const long = Math.hypot(...g) || 1;
    return g.map(v => v / long);
  };
  const points = [], normals = [], cell = new Int32Array(field.length).fill(-1), faces = [];
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    const sum = [0, 0, 0];
    let crossings = 0;
    for (let edge = 0; edge < 12; edge++) {
      const axis = edge >> 2, a = [0, 0, 0];
      a[(axis + 1) % 3] = edge & 1;
      a[(axis + 2) % 3] = edge >> 1 & 1;
      const b = [...a];
      b[axis] = 1;
      const u = field[at(i + a[0], j + a[1], k + a[2])], v = field[at(i + b[0], j + b[1], k + b[2])];
      if (u < 0 === v < 0) continue;
      a[axis] = u / (u - v);
      for (let n = 0; n < 3; n++) sum[n] += a[n];
      crossings++;
    }
    if (!crossings) continue;
    let point = [i, j, k].map((v, n) => low[n] + (v + sum[n] / crossings) * CELL);
    for (let pass = 0; pass < 2; pass++) {
      const off = Math.max(-CELL / 2, Math.min(CELL / 2, inset(...point))), g = slope(...point);
      point = point.map((v, n) => v - g[n] * off);
    }
    cell[at(i, j, k)] = points.length;
    points.push(point);
    normals.push(slope(...point));
  }
  const step = [1, nx, nx * ny];
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) for (let axis = 0; axis < 3; axis++) {
    const here = at(i, j, k), inside = field[here] < 0;
    if (inside === field[here + step[axis]] < 0) continue;
    const u = step[(axis + 1) % 3], v = step[(axis + 2) % 3];
    const quad = [here - u - v, here - v, here, here - u].map(n => cell[n]);
    if (quad.includes(-1)) continue;
    const [a, b, c, d] = inside ? quad : quad.reverse();
    faces.push([a, b, c], [a, c, d]);
  }
  return { fingers, shape, points, normals, faces };
}

// How much each of her fingers' bones holds a point on her hand: [finger, joint, weight]. The rest is her palm's.
export function holdFingers(fingers) {
  const chains = fingers.map(({ joints, limbs }, which) => {
    const at = joints.map(({ elements: e }) => [e[12], e[13], e[14]]), way = joints.map(({ elements: e }) => [e[4], e[5], e[6]]);
    const thumb = which === fingers.length - 1;
    const parts = thumb ? [[...at[0], ...at[1], .0185, .0150], ...limbs] : limbs;
    const bends = at.slice(1).map((p, i) => ({ p, n: way[i].map((v, k) => (v + way[i + 1][k]) / 2), r: parts[i + 1][6] * .8 }));
    return { thumb, at: at[0], way: way[0], parts, bends };
  });
  const across = (x, y, z, p, n) => (x - p[0]) * n[0] + (y - p[1]) * n[1] + (z - p[2]) * n[2];
  return (x, y, z) => {
    const near = chains.map(({ parts }) => Math.min(...parts.map(part => limb(x, y, z, part))));
    const least = Math.min(...near), shares = near.map(d => Math.exp(-(d - least) / .0016)), sum = shares.reduce((a, b) => a + b, 0), held = [];
    chains.forEach(({ thumb, at, way, bends }, finger) => {
      const s = across(x, y, z, at, way);
      let share = shares[finger] / sum * (thumb ? ramp(.002, .028, s) * ramp(.016, .002, near[finger]) : ramp(-.010, .012, s));
      if (share < 1e-3) return;
      bends.forEach(({ p, n, r }, i) => {
        const past = ramp(-r, r, across(x, y, z, p, n));
        held.push([finger, i, share * (1 - past)]);
        share *= past;
      });
      held.push([finger, bends.length, share]);
    });
    return held;
  };
}

const NAMES = ['index', 'middle', 'ring', 'pinky', 'thumb'];
// How far each joint is curled, knuckle first, and how far the fingers are spread. For her thumb: in over her palm, then its two joints.
export const POSES = {
  flat: { index: [2, 3, 2], middle: [2, 3, 2], ring: [2, 4, 2], pinky: [2, 4, 2], thumb: [-4, 0, 2], spread: 1.25 },
  ledge: { index: [34, 26, 12], middle: [34, 28, 12], ring: [36, 28, 12], pinky: [38, 28, 12], thumb: [4, 8, 10], spread: 1 },
  grip: { index: [52, 62, 30], middle: [56, 64, 30], ring: [58, 64, 30], pinky: [60, 62, 28], thumb: [26, 26, 24], spread: .4 },
  fist: { index: [74, 86, 34], middle: [78, 88, 34], ring: [80, 88, 34], pinky: [80, 86, 32], thumb: [34, 34, 36], spread: .1 },
};
const REST = Object.fromEntries([...Object.entries(FINGERS).map(([name, { curl }]) => [name, curl]), ['thumb', [0, 0, THUMB.bend]]]);

// Moves the finger bones on one side to the new joints, and works out how to turn each for every pose.
function setFingers(THREE, skeleton, inverses, hand, side, fingers) {
  const mirror = side === 'r' ? -1 : 1, flip = new THREE.Matrix4().makeScale(mirror, 1, 1), toModel = inverses[hand].clone().invert();
  const X = new THREE.Vector3(1, 0, 0), Z = new THREE.Vector3(0, 0, 1), turn = Math.PI / 180;
  return fingers.map(({ joints }, which) => joints.map((joint, i) => {
    const name = NAMES[which], at = skeleton.bones.findIndex(bone => clean(bone.name) === `c${name}${i + 1}${side}`), bone = skeleton.bones[at];
    if (!bone) return -1;
    const mine = flip.clone().multiply(joint).multiply(flip), base = i ? flip.clone().multiply(joints[i - 1]).multiply(flip).invert().multiply(mine) : mine;
    base.decompose(bone.position, bone.quaternion, bone.scale);
    bone.scale.set(1, 1, 1);
    inverses[at] = toModel.clone().multiply(mine).invert();
    const rest = bone.quaternion.clone();
    bone.userData.finger = {
      rest, which, joint: i,
      poses: Object.fromEntries(Object.entries(POSES).map(([pose, { [name]: curl, spread }]) => {
        const fan = i || name === 'thumb' ? 0 : FINGERS[name].fan * (spread - 1) * turn * -mirror;
        const made = new THREE.Quaternion().setFromAxisAngle(Z, fan).multiply(rest).multiply(new THREE.Quaternion().setFromAxisAngle(X, -(curl[i] - REST[name][i]) * turn));
        return [pose, made];
      })),
    };
    return at;
  }));
}

// Turns the fingers of a hand toward a pose.
export function poseFingers(hand, pose, weight) {
  if (!(weight > 0)) return;
  hand?.traverse?.(bone => { if (bone.userData?.finger) bone.quaternion.slerp(bone.userData.finger.poses[pose], Math.min(1, weight)); });
}

// What her clips did with her old fingers does not fit the new ones. Now they hang loose and stir a little.
export function looseFingers(THREE, { body }, animations) {
  const bones = body.skeleton.bones.filter(bone => bone.userData.finger), names = new Set(bones.map(bone => bone.name));
  const X = new THREE.Vector3(1, 0, 0), turn = new THREE.Quaternion();
  return animations.map(clip => {
    const loose = clip.clone(), times = Array.from({ length: 17 }, (_, i) => clip.duration * i / 16);
    loose.tracks = loose.tracks.filter(track => !names.has(track.name.slice(0, track.name.lastIndexOf('.'))));
    if (clip.duration > 0) for (const bone of bones) {
      const { rest, which, joint } = bone.userData.finger, late = which * .7 + joint * .5 + (/r$/i.test(bone.name) ? 1.9 : 0);
      const beats = Math.max(1, Math.round(clip.duration / 4.5)), most = (which === 4 ? 1.5 : 3.2) * Math.PI / 180;
      const values = times.flatMap(t => {
        const wave = Math.PI * 2 * beats * t / clip.duration;
        return rest.clone().multiply(turn.setFromAxisAngle(X, most * (Math.sin(wave + late) + .4 * Math.sin(2 * wave + late * 1.7)))).toArray();
      });
      loose.tracks.push(new THREE.QuaternionKeyframeTrack(bone.name + '.quaternion', times, values));
    }
    return loose;
  });
}

// Adds corners to a shape, as lists by attribute, and gives it a new index. Returns a new shape.
export function extend(THREE, geometry, extra, index) {
  const next = new THREE.BufferGeometry(), count = geometry.attributes.position.count, total = count + extra.position.length / 3;
  next.name = geometry.name;
  for (const [name, attribute] of Object.entries(geometry.attributes)) {
    const { itemSize, normalized } = attribute, added = extra[name];
    const Store = name === 'skinIndex' ? Uint16Array : Float32Array, values = new Store(total * itemSize);
    for (let i = 0; i < count; i++) for (let k = 0; k < itemSize; k++) values[i * itemSize + k] = attribute.getComponent(i, k);
    if (added) values.set(added, count * itemSize);
    next.setAttribute(name, new THREE.BufferAttribute(values, itemSize, name === 'skinIndex' && normalized));
  }
  next.setIndex(index);
  return next;
}

// Gives her skin a skeleton of its own: the same bones and any new ones.
export function reskin(THREE, body, bones, inverses) {
  body.bind(new THREE.Skeleton(bones, inverses), body.bindMatrix);
  body.boundingBox = body.boundingSphere = null;
}

// Swaps her hands for new ones, as part of the same skin. Returns the hand, or null for a model without these arms.
export function giveHands(THREE, model) {
  let body = null;
  model.traverse(node => { if (node.isSkinnedMesh && /^muse/.test(clean(node.name))) body ??= node; });
  const hands = ['l', 'r'].map(side => body?.skeleton.bones.findIndex(bone => clean(bone.name) === `hand${side}`) ?? -1);
  if (hands.includes(-1)) return null;
  const hand = sculptHand(THREE), { skeleton, geometry } = body, inverses = [...skeleton.boneInverses], holds = holdFingers(hand.fingers), tips = [], old = geometry.attributes, count = old.position.count;
  const extra = { position: [], normal: [], uv: [], skinIndex: [], skinWeight: [] }, gone = new Uint8Array(count), faces = [];
  const position = old.position.clone(), normal = old.normal.clone(), point = new THREE.Vector3(), face = new THREE.Vector3();
  hands.forEach((bone, which) => {
    const mirror = which ? -1 : 1, side = which ? 'r' : 'l', toHand = skeleton.boneInverses[bone], toModel = toHand.clone().invert();
    const arm = skeleton.bones.findIndex(other => clean(other.name) === `forearmstretch${side}`);
    const parts = new Set(skeleton.bones.flatMap((other, i) => (new RegExp(`^(?:forearmstretch|hand|bone|c(?:thumb|index|middle|ring|pinky)\\d)${side}$`).test(clean(other.name)) ? [i] : [])));
    for (let i = 0; i < count; i++) {
      let held = 0;
      for (let k = 0; k < 4; k++) if (parts.has(old.skinIndex.getComponent(i, k))) held += old.skinWeight.getComponent(i, k);
      if (held < .5) continue;
      point.fromBufferAttribute(position, i).applyMatrix4(toHand);
      if (point.y > CUT) gone[i] = 1;
      else if (point.y > WELD) {
        // The end of her sleeve settles onto the new wrist.
        const e = .0006, x = point.x * mirror, { y, z } = point, { shape } = hand, near = shape(x, y, z), share = ramp(WELD, -.010, y);
        face.set(shape(x + e, y, z) - shape(x - e, y, z), shape(x, y + e, z) - shape(x, y - e, z), shape(x, y, z + e) - shape(x, y, z - e)).normalize();
        face.x *= mirror;
        point.addScaledVector(face, -(near + .003 * ramp(-.012, .004, y)) * share).applyMatrix4(toModel);
        position.setXYZ(i, point.x, point.y, point.z);
        face.transformDirection(toModel);
        point.fromBufferAttribute(normal, i).lerp(face, share).normalize();
        normal.setXYZ(i, point.x, point.y, point.z);
      }
    }
    const first = count + extra.position.length / 3, joints = setFingers(THREE, skeleton, inverses, bone, side, hand.fingers);
    tips.push(joints.map(chain => chain.at(-1)));
    hand.points.forEach(([x, y, z], i) => {
      const [nx, ny, nz] = hand.normals[i], weight = ramp(-.02, .012, y);
      extra.position.push(...point.set(x * mirror, y, z).applyMatrix4(toModel).toArray());
      extra.normal.push(...point.set(nx * mirror, ny, nz).transformDirection(toModel).toArray());
      extra.uv.push(x, y); // Her print ignores the unwrapping; see seamless-print.js.
      const held = holds(x, y, z).filter(([finger, joint]) => joints[finger][joint] >= 0).map(([finger, joint, share]) => [joints[finger][joint], share * weight]);
      const palm = weight - held.reduce((sum, [, share]) => sum + share, 0);
      const most = [...held, [bone, palm], [arm, 1 - weight]].sort((a, b) => b[1] - a[1]).slice(0, 4), total = most.reduce((sum, [, share]) => sum + share, 0);
      for (let k = 0; k < 4; k++) { extra.skinIndex.push(most[k]?.[0] ?? 0); extra.skinWeight.push((most[k]?.[1] ?? 0) / total); }
    });
    for (const [a, b, c] of hand.faces) faces.push(first + a, first + (which ? c : b), first + (which ? b : c));
  });
  const index = [], from = geometry.index;
  for (let i = 0; i < from.count; i += 3) {
    const corners = [from.getX(i), from.getX(i + 1), from.getX(i + 2)];
    if (!corners.some(c => gone[c])) index.push(...corners);
  }
  for (const face of faces) index.push(face);
  body.geometry = extend(THREE, { name: geometry.name, attributes: { ...old, position, normal } }, extra, index);
  reskin(THREE, body, [...skeleton.bones], inverses);
  return { body, bones: hands, tips, fingers: hand.fingers, shape: hand.shape, first: count, each: hand.points.length };
}

const ROWS = 12, COLUMNS = 10, BED = .016;

// One long tapered square ("coffin") nail: a curved top and a shallower underside meeting at the edges.
function addNail(THREE, out, toModel, mirror, bone, { thin, last, nail }) {
  const point = new THREE.Vector3(), tip = last + thin * .9, half = thin * 1.02, length = BED + nail;
  for (const under of [0, 1]) {
    const first = out.positions.length / 3;
    for (let row = 0; row <= ROWS; row++) {
      const t = row / ROWS, past = Math.max(0, (t - .35) / .65), along = t * length;
      const wide = half * (t < .17 ? .6 + .4 * Math.sqrt(t / .17) : 1) * (1 - .5 * past);
      for (let column = 0; column <= COLUMNS; column++) {
        const u = column / COLUMNS * 2 - 1, arch = wide * .62 * (1 - u * u) * (under ? .72 : 1);
        // The cuticle is rounded, and the whole nail dips a little toward its end.
        point.set(u * wide, tip - BED + along + Math.max(0, 1 - t / .17) * .004 * u * u, thin * 1.06 - half * .5 + arch + (half - wide) * (t < .17 ? .25 : 0) - .006 * past * past);
        point.applyMatrix4(toModel);
        out.positions.push(point.x, point.y, point.z);
        out.joints.push(bone, 0, 0, 0);
        out.weights.push(1, 0, 0, 0);
      }
    }
    for (let row = 0; row < ROWS; row++) for (let column = 0; column < COLUMNS; column++) {
      const a = first + row * (COLUMNS + 1) + column, b = a + 1, c = a + COLUMNS + 1, d = c + 1;
      const quad = Boolean(under) === mirror > 0 ? [a, c, b, b, c, d] : [a, b, c, b, d, c];
      out.index.push(...quad);
    }
  }
}

// Draws all ten nails as one mesh on her own skeleton.
export function createNails(THREE, { body, bones, tips, fingers }, envMap = null) {
  const { skeleton } = body, out = { positions: [], joints: [], weights: [], index: [] };
  bones.forEach((bone, which) => {
    const mirror = which ? -1 : 1, toModel = skeleton.boneInverses[bone].clone().invert().scale(new THREE.Vector3(mirror, 1, 1));
    fingers.forEach((finger, i) => addNail(THREE, out, toModel.clone().multiply(finger.frame), mirror, tips[which][i] < 0 ? bone : tips[which][i], finger));
  });
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(out.positions, 3));
  geometry.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(out.joints, 4));
  geometry.setAttribute('skinWeight', new THREE.Float32BufferAttribute(out.weights, 4));
  geometry.setIndex(out.index);
  geometry.computeVertexNormals();
  const material = new THREE.MeshStandardMaterial({
    name: 'Nail polish', color: NAIL_COLOR, emissive: NAIL_COLOR, emissiveIntensity: .2,
    roughness: .14, metalness: 0, envMap, envMapIntensity: .2, fog: false,
  });
  const mesh = new THREE.SkinnedMesh(geometry, material);
  mesh.name = 'nails';
  mesh.frustumCulled = false;
  mesh.castShadow = true;
  mesh.bind(skeleton, body.bindMatrix);
  body.parent.add(mesh);
  return mesh;
}
