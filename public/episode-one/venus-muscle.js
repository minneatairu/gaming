// The muscles of Venus's arms, to match the legs she stands on: biceps and triceps, and a forearm that is full below the
// elbow and tapers to her wrist. Her shoulders stay as narrow as she was modelled. They only add to her arms' width; their length is set in venus-arms.js.
//
// Places run along her arm from the elbow, in the model's own units: her shoulder joint is at -.357, her wrist at .28.
import { patch, ramp } from './venus-mend.js?v=nape-v1';

// Each swells from `from` to its fullest at `peak` and dies away by `to`, and is `high` there. `at` is the way it faces, in
// degrees round her arm: 0 outward, 90 to the front, 180 toward her body. `tight` is how narrow it is.
export const MUSCLES = {
  shoulder: { from: -.36, peak: -.235, to: -.140, at: 5, tight: 1.1, high: .009 },
  biceps: { from: -.265, peak: -.125, to: -.030, at: 100, tight: 1.6, high: .018 },
  triceps: { from: -.315, peak: -.185, to: -.055, at: -52, tight: 1.8, high: .016 },
  innerTriceps: { from: -.265, peak: -.140, to: -.035, at: -132, tight: 1.8, high: .012 },
  brachialis: { from: -.190, peak: -.090, to: .000, at: 8, tight: 2.2, high: .009 },
  outerForearm: { from: -.065, peak: .045, to: .215, at: 32, tight: 1.5, high: .012 },
  innerForearm: { from: -.025, peak: .070, to: .235, at: 188, tight: 1.5, high: .010 },
  backForearm: { from: .000, peak: .070, to: .235, at: -62, tight: 1.8, high: .010 },
};
// The same for the grooves between them, `high` being how deep.
export const GROOVES = {
  underShoulder: { from: -.250, peak: -.190, to: -.120, at: 48, tight: 7, high: .0075 },
  behindShoulder: { from: -.270, peak: -.205, to: -.130, at: -24, tight: 8, high: .0060 },
  besideBiceps: { from: -.190, peak: -.095, to: -.020, at: 46, tight: 9, high: .0060 },
  insideBiceps: { from: -.220, peak: -.110, to: -.020, at: 162, tight: 9, high: .0060 },
  crook: { from: -.045, peak: .004, to: .060, at: 104, tight: 5, high: .0075 },
  forearm: { from: .010, peak: .080, to: .200, at: 112, tight: 7, high: .0050 },
  backOfForearm: { from: .010, peak: .080, to: .200, at: -12, tight: 9, high: .0045 },
};
// How much fuller she is all the way round: none by her shoulder joint, most in her upper arm, little at her wrist.
const fuller = s => .010 * ramp(-.34, -.20, s) * ramp(.01, -.07, s) + .005 * ramp(-.07, .01, s) * ramp(.275, .22, s);
const clean = name => String(name || '').replace(/[^a-z0-9]/gi, '').toLowerCase();
const LIST = [[MUSCLES, 1], [GROOVES, -1]].flatMap(([group, sign]) => Object.values(group).map(one => ({ ...one, at: one.at * Math.PI / 180, high: one.high * sign })));

// How much further out her skin is for her muscles, at a place along and an angle round her arm.
export function muscle(s, angle) {
  let more = fuller(s);
  for (const { from, peak, to, at, tight, high } of LIST) {
    if (s <= from || s >= to) continue;
    more += high * (s < peak ? ramp(from, peak, s) : ramp(to, peak, s)) * ((1 + Math.cos(angle - at)) / 2) ** (2 * tight);
  }
  return more;
}

// Swells her own skin, from her shoulder to where her new arms take over; those ask for muscle() themselves.
export function buildShoulders(THREE, { geometry, skeleton }) {
  const { position, normal, skinIndex, skinWeight } = geometry.attributes, names = skeleton.bones.map(bone => clean(bone.name));
  const V = (...at) => new THREE.Vector3(...at), [a, b, c] = [V(), V(), V()];
  for (const side of ['l', 'r']) {
    const mirror = side === 'l' ? 1 : -1, place = name => V().setFromMatrixPosition(skeleton.boneInverses[names.indexOf(name + side)].clone().invert());
    if (['armstretch', 'forearmstretch', 'hand'].some(name => !names.includes(name + side))) continue;
    const S = place('armstretch'), E = place('forearmstretch'), W = place('hand');
    const along = E.clone().sub(S).normalize(), outward = V().crossVectors(along, W.sub(E)).normalize();
    if (outward.x * mirror < 0) outward.negate();
    const front = V().crossVectors(outward, along).normalize();
    if (front.z < 0) front.negate();
    const onArm = names.map(name => new RegExp(`^(?:arm|forearm)stretch${side}$|^(?:hand|bone)${side}$|^c.*${side}$`).test(name));
    const { corners, of, triangles } = patch(geometry, { at: S.clone().lerp(E, .5).toArray(), reach: .34 }), moved = [];
    corners.forEach((copies, corner) => {
      const p = V().fromBufferAttribute(position, copies[0]), way = p.clone().sub(E), s = way.dot(along);
      let held = 0;
      for (let k = 0; k < 4; k++) if (onArm[skinIndex.getComponent(copies[0], k)]) held += skinWeight.getComponent(copies[0], k);
      if (!held) return;
      way.addScaledVector(along, -s);
      const more = muscle(s, Math.atan2(way.dot(front), way.dot(outward))) * ramp(.1, .8, held);
      if (more < 1e-5) return;
      p.addScaledVector(way.normalize(), more);
      moved[corner] = true;
      for (const i of copies) position.setXYZ(i, p.x, p.y, p.z);
    });
    const facing = corners.map(() => V());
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
  geometry.boundingBox = geometry.boundingSphere = null;
}
