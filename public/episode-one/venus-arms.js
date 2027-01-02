// Venus's own arms and manicure. Her sisters are clones of the same model, so nothing shared with
// them (geometry, rest pose, animation clips) is changed in place.
//
// Lengths are in the model's own units (she stands 2.35 tall), measured from biped-optimized.glb.
export const ARM_LENGTH = 1.12;
export const NAIL_COLOR = '#b00020';
const clean = name => String(name || '').replace(/[^a-z0-9]/gi, '').toLowerCase();
// Bones whose distance from their parent is a length of arm. `bonel` is the twist bone in her forearm.
const LENGTHENED = /^(?:forearmstretch|hand|bone)[lr]$/;

// Lengthens her arms from shoulder to wrist, leaving her hands the size they were.
// Returns her clips, adjusted to match; a model without these arms is left alone.
export function lengthenArms(THREE, model, animations, factor = ARM_LENGTH) {
  const meshes = [], bones = new Set();
  model.traverse(node => {
    if (node.isSkinnedMesh) meshes.push(node);
    if (node.isBone && LENGTHENED.test(clean(node.name))) bones.add(node);
  });
  if (!['forearmstretchl', 'handl', 'forearmstretchr', 'handr'].every(name => [...bones].some(bone => clean(bone.name) === name))) return animations;
  const rests = new Map();
  for (const mesh of meshes) {
    const { skeleton } = mesh;
    if (!rests.has(skeleton)) rests.set(skeleton, stretchRest(THREE, skeleton, bones, factor));
    const moves = rests.get(skeleton), { position, skinIndex, skinWeight } = mesh.geometry.attributes;
    const from = new THREE.Vector3(), to = new THREE.Vector3(), part = new THREE.Vector3();
    let moved = null;
    for (let i = 0; i < position.count; i++) {
      let touched = false;
      for (let k = 0; k < 4; k++) touched ||= skinWeight.getComponent(i, k) > 0 && moves[skinIndex.getComponent(i, k)] !== null;
      if (!touched) continue;
      moved ??= position.clone();
      from.fromBufferAttribute(position, i);
      to.set(0, 0, 0);
      let total = 0;
      for (let k = 0; k < 4; k++) {
        const weight = skinWeight.getComponent(i, k), move = moves[skinIndex.getComponent(i, k)];
        if (!weight) continue;
        total += weight;
        part.copy(from);
        if (move) part.applyMatrix4(move);
        to.addScaledVector(part, weight);
      }
      to.divideScalar(total);
      moved.setXYZ(i, to.x, to.y, to.z);
    }
    if (!moved) continue;
    mesh.geometry = mesh.geometry.clone().setAttribute('position', moved);
    mesh.geometry.boundingBox = mesh.geometry.boundingSphere = mesh.boundingBox = mesh.boundingSphere = null;
  }
  for (const bone of bones) bone.position.multiplyScalar(factor);
  model.updateMatrixWorld(true);
  return animations.map(clip => {
    const longer = clip.clone();
    for (const track of longer.tracks) {
      const dot = track.name.lastIndexOf('.');
      if (track.name.slice(dot) !== '.position' || !LENGTHENED.test(clean(track.name.slice(0, dot)))) continue;
      track.values = track.values.map(value => value * factor);
    }
    return longer;
  });
}

// Moves the skeleton's rest pose to the longer arms. Returns, for each bone, how the skin it holds
// moves with it, or null where nothing changes.
function stretchRest(THREE, skeleton, bones, factor) {
  const rest = skeleton.boneInverses.map(inverse => inverse.clone().invert());
  const origin = bone => new THREE.Vector3().setFromMatrixPosition(rest[skeleton.bones.indexOf(bone)]);
  const shiftOf = bone => {
    if (!bone?.isBone || !skeleton.bones.includes(bone)) return new THREE.Vector3();
    const shift = shiftOf(bone.parent);
    return bones.has(bone) ? shift.add(origin(bone).sub(origin(bone.parent)).multiplyScalar(factor - 1)) : shift;
  };
  const inverses = [...skeleton.boneInverses];
  const moves = skeleton.bones.map((bone, i) => {
    const long = /^(?:arm|forearm)stretch[lr]$|^bone[lr]$/.test(clean(bone.name)), shift = shiftOf(bone);
    if (!long && !shift.lengthSq()) return null;
    const placed = new THREE.Matrix4().makeTranslation(shift.x, shift.y, shift.z).multiply(rest[i]);
    const move = placed.clone();
    if (long) move.scale(new THREE.Vector3(1, factor, 1)); // Every bone in her arm points along its own Y.
    move.multiply(skeleton.boneInverses[i]);
    inverses[i] = placed.invert();
    return move;
  });
  skeleton.boneInverses = inverses;
  return moves;
}

// Where each nail grows, in its last finger bone's space: across, along to the fingertip, the height
// of the nail bed at the cuticle and at the fingertip, then the nail's half width and how far it runs past the fingertip.
// That bone points along Y and the back of the finger faces +Z.
const NAILS = {
  cthumb3l: [0, .0284, .0124, .0176, .0104, .03],
  cindex3l: [.0022, .0290, .0084, .0076, .0094, .034],
  cmiddle3l: [.003, .0373, .0094, .0096, .0094, .036],
  cring3l: [.0015, .0297, .0080, .0084, .0094, .034],
  cpinky3l: [0, .0237, .0090, .0098, .0084, .028],
  cthumb3r: [-.0014, .0352, .0060, .0132, .0104, .03],
  cindex3r: [-.0018, .0327, .0116, .0088, .0094, .034],
  cmiddle3r: [-.001, .0370, .0052, .0034, .0094, .036],
  cring3r: [-.001, .0308, .0080, .0088, .0094, .034],
  cpinky3r: [-.001, .0253, .0098, .0130, .0084, .028],
};

const ROWS = 10, COLUMNS = 8, BED = .017;

// One long tapered square ("coffin") nail: a curved top and a shallower underside meeting at the edges.
function addNail(THREE, out, toModel, bone, [x, tip, cuticle, end, half, reach]) {
  const point = new THREE.Vector3(), length = BED + reach;
  for (const under of [0, 1]) {
    const first = out.positions.length / 3;
    for (let row = 0; row <= ROWS; row++) {
      const t = row / ROWS, past = Math.max(0, (t - .35) / .65);
      const wide = half * (t < .12 ? .72 + .28 * Math.sqrt(t / .12) : 1) * (1 - .5 * past);
      const along = t * length;
      for (let column = 0; column <= COLUMNS; column++) {
        const u = column / COLUMNS * 2 - 1;
        const arch = wide * .62 * (1 - u * u) * (under ? .72 : 1);
        // The cuticle is rounded, and the whole nail dips a little toward its end.
        point.set(x + u * wide, tip - BED + along + (row ? 0 : .003 * u * u), cuticle + (end - cuticle) * along / BED - half * .5 + arch - .006 * past * past);
        point.applyMatrix4(toModel);
        out.positions.push(point.x, point.y, point.z);
        out.joints.push(bone, 0, 0, 0);
        out.weights.push(1, 0, 0, 0);
      }
    }
    for (let row = 0; row < ROWS; row++) for (let column = 0; column < COLUMNS; column++) {
      const a = first + row * (COLUMNS + 1) + column, b = a + 1, c = a + COLUMNS + 1, d = c + 1;
      if (under) out.index.push(a, c, b, b, c, d); else out.index.push(a, b, c, b, d, c);
    }
  }
}

// Draws all ten nails as one mesh on her own skeleton. Returns null for a model without these fingers.
export function createNails(THREE, model, envMap = null) {
  let body = null;
  model.traverse(node => { if (node.isSkinnedMesh && !body) body = node; });
  if (!body) return null;
  const { skeleton } = body, out = { positions: [], joints: [], weights: [], index: [] };
  skeleton.bones.forEach((bone, i) => {
    const nail = NAILS[clean(bone.name)];
    if (nail) addNail(THREE, out, skeleton.boneInverses[i].clone().invert(), i, nail);
  });
  if (!out.index.length) return null;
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
