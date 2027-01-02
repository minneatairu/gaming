// Venus was modelled with her arms fused to her ribs far below where an armpit sits, and with her ribs partly
// held by her arms, so raising an arm drew a web of skin out from her side.
// Places are in the pose she was modelled in, with `x` measured outward from the middle of her body.
import { BROADER } from './venus-arms.js?v=muscle-v1';
import { patch, ramp } from './venus-mend.js?v=nape-v1';

const MIDDLE = .021;
const CREASE = { x: .157 + BROADER / 2, y: 1.462, z: -.045 }; // Where her arm meets her side.
const RAISE = .08; // Brings it to a human height, a little under a tenth of her height below her shoulder joint.
const SOFTEN = 10; // Passes that even out how the skin is shared.
const clean = name => String(name || '').replace(/[^a-z0-9]/gi, '').toLowerCase();

export function shapeArmpits(THREE, body) {
  for (const side of ['l', 'r']) shapeArmpit(THREE, body, side);
  body.boundingBox = body.boundingSphere = null;
}

function shapeArmpit(THREE, { geometry, skeleton }, side) {
  const { position, normal, skinIndex, skinWeight } = geometry.attributes, out = side === 'l' ? 1 : -1;
  const { corners, of, triangles } = patch(geometry, { at: [MIDDLE + out * CREASE.x, CREASE.y + .03, CREASE.z], reach: .24 });
  const names = skeleton.bones.map(bone => clean(bone.name));
  const arm = names.indexOf('armstretch' + side), chest = names.indexOf('spine03x');
  if (arm < 0 || chest < 0) return;
  const onArm = names.map(name => new RegExp(`^(?:arm|forearm)stretch${side}$|^(?:hand|bone)${side}$|^c.*${side}$`).test(name));
  const pit = CREASE.y + RAISE, moved = [];

  const armHolds = corners.map(([i]) => {
    let sum = 0;
    for (let k = 0; k < 4; k++) if (onArm[skinIndex.getComponent(i, k)]) sum += skinWeight.getComponent(i, k);
    return Math.min(1, sum);
  });
  // How much of each corner her arm should hold, and how far that replaces what it held.
  const change = [];
  let wanted = corners.map((copies, corner) => {
    const i = copies[0], x = (position.getX(i) - MIDDLE) * out, z = position.getZ(i);
    let y = position.getY(i);
    // Draw the crease up between her arm and her side, closing up the skin above it.
    const lift = RAISE * ramp(.05, .012, Math.abs(x - CREASE.x)) * ramp(1.36, 1.45, y) * ramp(1.64, 1.47, y) * ramp(.11, .03, z);
    moved[corner] = lift > 1e-5;
    y += lift;
    for (const copy of copies) position.setY(copy, y);
    // Share the skin out by how far it is from the crease, on her arm or on her side.
    change[corner] = ramp(1.66, 1.57, y);
    const away = Math.hypot(x - CREASE.x, Math.min(0, y - pit));
    const share = armHolds[corner] > .5 ? .4 + .6 * ramp(0, .06, away) : .4 * ramp(.045, 0, away) * ramp(.07, .01, z); // Not her breast.
    return armHolds[corner] + (share - armHolds[corner]) * change[corner];
  });
  const beside = corners.map(() => new Set());
  for (const triangle of triangles) if (triangle.every(i => of.has(i)))
    for (const i of triangle) for (const other of triangle) if (of.get(i) !== of.get(other)) beside[of.get(i)].add(of.get(other));

  // Smooth what was drawn up and the underside of her arm, where the corners are few and the edge was rough.
  const places = corners.map(([i]) => [position.getX(i), position.getY(i), position.getZ(i)]);
  const loose = places.map(([px, y, z], corner) => {
    const x = (px - MIDDLE) * out, near = ramp(.085, .04, Math.hypot(x - CREASE.x, (y - pit) * .8)) * ramp(.11, .06, z);
    const along = (x - .172 - BROADER) * .311 + (1.64 - y) * .95, under = (.172 + BROADER - x) * .95 + (1.64 - y) * .311; // From her shoulder joint.
    return Math.max(near, armHolds[corner] > .5 ? ramp(.03, .05, under) * ramp(.32, .26, along) : 0);
  });
  const relax = (amount, shares) => {
    const before = places.map(place => [...place]);
    places.forEach((place, corner) => {
      if (!shares[corner] || !beside[corner].size) return;
      for (let k = 0; k < 3; k++) {
        let sum = 0;
        for (const other of beside[corner]) sum += before[other][k];
        place[k] += (sum / beside[corner].size - before[corner][k]) * amount * shares[corner];
      }
    });
  };
  for (let pass = 0; pass < 12; pass++) relax(.5, loose.map((share, corner) => share * ramp(.06, .02, Math.hypot((places[corner][0] - MIDDLE) * out - CREASE.x, places[corner][1] - pit))));
  for (let pass = 0; pass < 80; pass++) { relax(.6, loose); relax(-.62, loose); }
  places.forEach((place, corner) => {
    if (!loose[corner]) return;
    moved[corner] = true;
    for (const copy of corners[corner]) position.setXYZ(copy, ...place);
  });

  for (let pass = 0; pass < SOFTEN; pass++) wanted = wanted.map((here, corner) => {
    let sum = 0;
    for (const other of beside[corner]) sum += wanted[other];
    return beside[corner].size ? here + (sum / beside[corner].size - here) * .5 * change[corner] : here;
  });

  corners.forEach((copies, corner) => {
    const i = copies[0], had = armHolds[corner], rest = 1 - had, held = new Map();
    for (let k = 0; k < 4; k++) {
      const bone = skinIndex.getComponent(i, k), weight = skinWeight.getComponent(i, k);
      if (weight) held.set(bone, (held.get(bone) ?? 0) + (onArm[bone] ? weight / had * wanted[corner] : weight / rest * (1 - wanted[corner])));
    }
    if (had < 1e-4) held.set(arm, wanted[corner]);
    if (rest < 1e-4) held.set(chest, 1 - wanted[corner]);
    const most = [...held].sort((a, b) => b[1] - a[1]).slice(0, 4), total = most.reduce((sum, [, weight]) => sum + weight, 0);
    for (const copy of copies) for (let k = 0; k < 4; k++) {
      skinIndex.setComponent(copy, k, most[k]?.[0] ?? 0);
      skinWeight.setComponent(copy, k, (most[k]?.[1] ?? 0) / total);
    }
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
    const { x, y, z } = facing[corner].normalize();
    for (const i of copies) normal.setXYZ(i, x, y, z);
  });
}
