// Venus's own arms; venus-hands.js has her hands and manicure. Her sisters are clones of the same model, so nothing shared with
// them (geometry, rest pose, animation clips) is changed in place.
//
// Lengths are in the model's own units (she stands 2.35 tall), measured from biped-optimized.glb.
// Barefoot and without her hair she is 1.92 tall. The shares are the standard human ones (Drillis and
// Contini): shoulder to elbow .186 of height, elbow to wrist .146. Her hands already match theirs, .108.
// The model had it the wrong way round, with her upper arm shorter than her forearm.
export const BODY_HEIGHT = 1.92;
export const UPPER_ARM = .186 * BODY_HEIGHT, FOREARM = .146 * BODY_HEIGHT;
// And how much further out her shoulders are than she was modelled with, on each side: a little, to carry her arms.
export const BROADER = .018;
const clean = name => String(name || '').replace(/[^a-z0-9]/gi, '').toLowerCase();
// Bones whose distance from their parent is a length of arm. `bonel` is the twist bone in her forearm.
const LENGTHENED = /^(?:armstretch|forearmstretch|hand|bone)[lr]$/;

// Gives her upper arms and forearms human lengths and sets her shoulders further apart, leaving her hands the size they were.
// Returns her clips, adjusted to match; a model without these arms is left alone.
export function lengthenArms(THREE, model, animations) {
  const meshes = [], bones = new Set();
  model.traverse(node => {
    if (node.isSkinnedMesh) meshes.push(node);
    if (node.isBone && LENGTHENED.test(clean(node.name))) bones.add(node);
  });
  if (!['forearmstretchl', 'handl', 'forearmstretchr', 'handr'].every(name => [...bones].some(bone => clean(bone.name) === name))) return animations;
  // How much longer each bone sits from its parent. The twist bone keeps its place along her forearm.
  const factors = new Map();
  for (const side of ['l', 'r']) {
    const find = name => [...bones].find(bone => clean(bone.name) === name + side);
    const fore = FOREARM / find('hand').position.length();
    const shoulder = find('armstretch')?.position.length();
    if (shoulder) factors.set(find('armstretch'), 1 + BROADER / shoulder);
    factors.set(find('forearmstretch'), UPPER_ARM / find('forearmstretch').position.length());
    factors.set(find('hand'), fore);
    if (find('bone')) factors.set(find('bone'), fore);
  }
  const rests = new Map();
  for (const mesh of meshes) {
    const { skeleton } = mesh;
    if (!rests.has(skeleton)) rests.set(skeleton, stretchRest(THREE, skeleton, factors));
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
  for (const [bone, factor] of factors) bone.position.multiplyScalar(factor);
  const byName = new Map([...factors].map(([bone, factor]) => [clean(bone.name), factor]));
  model.updateMatrixWorld(true);
  return animations.map(clip => {
    const longer = clip.clone();
    for (const track of longer.tracks) {
      const dot = track.name.lastIndexOf('.');
      const factor = track.name.slice(dot) === '.position' && byName.get(clean(track.name.slice(0, dot)));
      if (!factor) continue;
      track.values = track.values.map(value => value * factor);
    }
    return longer;
  });
}

// Moves the skeleton's rest pose to the longer arms. Returns, for each bone, how the skin it holds
// moves with it, or null where nothing changes.
function stretchRest(THREE, skeleton, factors) {
  const rest = skeleton.boneInverses.map(inverse => inverse.clone().invert());
  const origin = bone => new THREE.Vector3().setFromMatrixPosition(rest[skeleton.bones.indexOf(bone)]);
  const shiftOf = bone => {
    if (!bone?.isBone || !skeleton.bones.includes(bone)) return new THREE.Vector3();
    const shift = shiftOf(bone.parent);
    return factors.has(bone) ? shift.add(origin(bone).sub(origin(bone.parent)).multiplyScalar(factors.get(bone) - 1)) : shift;
  };
  const inverses = [...skeleton.boneInverses];
  const moves = skeleton.bones.map((bone, i) => {
    const [, part, side] = clean(bone.name).match(/^(shoulder|arm|forearm|bone)(?:stretch)?([lr])$/) ?? [], shift = shiftOf(bone);
    const end = part && skeleton.bones.find(other => clean(other.name) === ({ shoulder: 'armstretch', arm: 'forearmstretch' }[part] ?? 'hand') + side);
    const long = end && factors.get(end);
    if (!long && !shift.lengthSq()) return null;
    const placed = new THREE.Matrix4().makeTranslation(shift.x, shift.y, shift.z).multiply(rest[i]);
    const move = placed.clone();
    if (long) move.scale(new THREE.Vector3(1, long, 1)); // Every bone in her arm points along its own Y.
    move.multiply(skeleton.boneInverses[i]);
    inverses[i] = placed.invert();
    return move;
  });
  skeleton.boneInverses = inverses;
  return moves;
}
