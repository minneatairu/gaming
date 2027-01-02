// Nobody swings their arms the same way twice, but Venus's walk is one stride played over and over. This adds a small, slow
// wander to her arms as she walks, so that each stride comes out a little different.
const clean = name => String(name || '').replace(/[^a-z0-9]/gi, '').toLowerCase();
const DEGREE = Math.PI / 180;
// The most each part wanders, in degrees: about as much as the strides of the person her swing was traced from.
export const DRIFT = { swing: 3, out: 1.2, bend: 5, wrist: 4, roll: 4 };

// From -1 to 1, smooth, and never quite repeating.
export const wander = (time, seed) => .5 * Math.sin(time * 1.13 + seed * 2.4) + .3 * Math.sin(time * 1.87 + seed * 4.1 + 1) + .2 * Math.sin(time * 2.71 + seed * 1.7 + 2);

export function createArmDrift(THREE, model) {
  const bones = new Map();
  model.traverse(node => { if (node.isBone && !bones.has(clean(node.name))) bones.set(clean(node.name), node); });
  const arms = ['l', 'r'].map((side, which) => ({
    which, upper: bones.get('armstretch' + side), fore: bones.get('forearmstretch' + side), hand: bones.get('hand' + side),
  }));
  if (arms.some(arm => !arm.upper || !arm.fore || !arm.hand)) return null;
  const last = new Map(); // What each bone was, and what it was turned to.
  const facing = new THREE.Quaternion(), turn = new THREE.Quaternion(), axis = new THREE.Vector3();
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), left = new THREE.Vector3(), ahead = new THREE.Vector3(), down = new THREE.Vector3(), hinge = new THREE.Vector3();
  let weight = 0, time = 0;
  // Turns a bone about a line in the world.
  const about = (bone, line, degrees) => {
    bone.parent.getWorldQuaternion(facing).invert();
    bone.quaternion.premultiply(turn.setFromAxisAngle(axis.copy(line).applyQuaternion(facing).normalize(), degrees * DEGREE));
  };
  return {
    get weight() { return weight; },
    // Call it once her clips have posed her.
    update(delta, walking) {
      // A clip that is holding still leaves her bones as they were, so the last turn has to come off first.
      for (const [bone, { from, to }] of last) if (bone.quaternion.equals(to)) bone.quaternion.copy(from);
      last.clear();
      weight += ((walking ? 1 : 0) - weight) * (1 - Math.exp(-delta * 5));
      if (!walking && weight < .002) { weight = 0; return; }
      time += delta;
      model.getWorldQuaternion(facing);
      left.set(1, 0, 0).applyQuaternion(facing); ahead.set(0, 0, 1).applyQuaternion(facing);
      for (const { which, upper, fore, hand } of arms) {
        const from = [upper, fore, hand].map(bone => bone.quaternion.clone()), some = (n, most) => wander(time, n + which * 5) * most * weight;
        upper.updateWorldMatrix(true, false); fore.updateWorldMatrix(false, false); hand.updateWorldMatrix(false, false);
        a.setFromMatrixPosition(upper.matrixWorld); b.setFromMatrixPosition(fore.matrixWorld); c.setFromMatrixPosition(hand.matrixWorld);
        down.copy(c).sub(b).normalize();
        hinge.copy(b).sub(a).cross(down).normalize();
        about(upper, left, some(0, DRIFT.swing));
        about(upper, ahead, some(1, DRIFT.out));
        // Only ever more bent, never less, so that her elbow can't fold backward.
        if (hinge.lengthSq() > .5) about(fore, hinge, some(2, DRIFT.bend) + DRIFT.bend * weight * .5);
        about(hand, left, some(3, DRIFT.wrist));
        about(hand, down, some(4, DRIFT.roll));
        [upper, fore, hand].forEach((bone, i) => last.set(bone, { from: from[i], to: bone.quaternion.clone() }));
      }
    },
  };
}
