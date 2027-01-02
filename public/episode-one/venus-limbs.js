// Venus's own hands and feet, for whatever places them by hand: her fussing, and the ways she lounges on an edge.
// Lengths are in the model's own units (she stands 2.35 tall), in her own frame: x to her left, y up, z ahead of her.
import { poseFingers } from './venus-hands.js?v=ankles-v1';

const clean = name => String(name || '').replace(/[^a-z0-9]/gi, '').toLowerCase();
const clamp = (n, a = 0, b = 1) => Math.max(a, Math.min(b, n));
export const ease = (n, a = 0, b = 1) => { const t = clamp((n - a) / (b - a)); return t * t * (3 - 2 * t); };
// Up to 1 between a and b, and back down between c and d.
export const swell = (t, a, b, c, d) => ease(t, a, b) * (1 - ease(t, c, d));

// How far past straight, in radians, she lets a foot point at most (negative is past it).
export const POINTED = -.08;
// How far an ankle is bent: 0 with the foot in line with the shin, and less if it is pointed past that, which no ankle does.
// `rest` is the shin's rotation as she was modelled. Turning the foot by `-angle` about `across` bends it up by as much.
export function ankleBend(THREE, shin, foot, toe, rest) {
  const [knee, ankle, ball] = [shin, foot, toe].map(bone => bone.getWorldPosition(new THREE.Vector3()));
  const a = ankle.clone().sub(knee).normalize(), b = ball.sub(ankle).normalize();
  const across = new THREE.Vector3(1, 0, 0).applyQuaternion(shin.getWorldQuaternion(new THREE.Quaternion()).multiply(rest.clone().invert()));
  return { angle: Math.atan2(-a.clone().cross(b).dot(across), a.dot(b)), across };
}

export function createLimbs(THREE, visual) {
  const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), Q = () => new THREE.Quaternion();
  const bones = new Map(), meshes = {};
  visual.traverse(node => {
    if (node.isBone && !bones.has(clean(node.name))) bones.set(clean(node.name), node);
    if (node.isSkinnedMesh) for (const [key, name] of [['glasses', /^glasses/i], ['earring', /^ear/i], ['necklace', /^model002/i], ['shoes', /^shoe/i], ['body', /^muse/i]]) if (name.test(node.name)) meshes[key] ??= node;
  });
  const get = name => bones.get(name), hips = get('rootx'), head = get('headx'), neck = get('neckx');
  const spine = ['spine01x', 'spine02x', 'spine03x'].map(get);
  const limbs = ['l', 'r'].map(s => ({
    thigh: get(`thighstretch${s}`), shin: get(`legstretch${s}`), foot: get(`foot${s}`), ear: get(`ear${s}`),
    arm: get(`armstretch${s}`), forearm: get(`forearmstretch${s}`), hand: get(`hand${s}`),
    index: [1, 2, 3].map(n => get(`cindex${n}${s}`)), thumb: [2, 3].map(n => get(`cthumb${n}${s}`)), middle: get(`cmiddle1${s}`), pinky: get(`cpinky1${s}`),
  }));
  const needed = [hips, head, ...spine, ...limbs.flatMap(l => [l.thigh, l.shin, l.foot, l.arm, l.forearm, l.hand, ...l.index, ...l.thumb, l.middle, l.pinky])];
  if (!meshes.body || !meshes.glasses || needed.some(bone => !bone)) return null;
  const fingers = limbs.flatMap(l => { const all = []; l.hand.traverse(b => { if (b.isBone) all.push(b); }); return all; });

  // Where things are on her as she was modelled, each tied to the bone that carries it.
  const { skeleton } = meshes.body;
  const inverse = (bone, from = skeleton) => from.boneInverses[from.bones.indexOf(bone)];
  const built = bone => V().setFromMatrixPosition(inverse(bone).clone().invert());
  const armLength = built(limbs[0].arm).distanceTo(built(limbs[0].forearm));
  let scale = 1;
  const measure = () => {
    scale = limbs[0].arm.getWorldPosition(V()).distanceTo(limbs[0].forearm.getWorldPosition(V())) / armLength / (visual.getWorldScale(V()).x || 1);
  };

  const refresh = bone => bone.updateWorldMatrix(false, true);
  const at = bone => visual.worldToLocal(bone.getWorldPosition(V())).divideScalar(scale);
  const place = mark => visual.worldToLocal(mark.point.clone().applyMatrix4(mark.bone.matrixWorld)).divideScalar(scale);
  const facing = () => visual.getWorldQuaternion(Q());
  function rotate(bone, turn) {
    const base = facing(), parent = bone.parent.getWorldQuaternion(Q());
    const world = base.clone().multiply(turn).multiply(base.invert());
    bone.quaternion.premultiply(parent.clone().invert().multiply(world).multiply(parent));
    refresh(bone);
  }
  const about = (bone, x, y, z, angle) => { if (bone && Math.abs(angle) > 1e-5) rotate(bone, Q().setFromAxisAngle(V(x, y, z), angle)); };
  const aim = (bone, a, b) => rotate(bone, Q().setFromUnitVectors(a.normalize(), b.normalize()));
  // Bends a limb so that its end is at `target`, its joint toward `pole`.
  function reach(upper, lower, end, target, pole) {
    const start = at(upper), a = start.distanceTo(at(lower)), b = at(lower).distanceTo(at(end)), line = target.clone().sub(start);
    const far = clamp(line.length(), Math.abs(a - b) * 1.01 + .02, (a + b) * .998);
    line.normalize();
    const bend = pole.clone().addScaledVector(line, -pole.dot(line)).normalize();
    const along = (a * a - b * b + far * far) / (2 * far), out = Math.sqrt(Math.max(0, a * a - along * along));
    aim(upper, at(lower).sub(start), line.clone().multiplyScalar(along).addScaledVector(bend, out));
    const joint = at(lower);
    aim(lower, at(end).sub(joint), start.addScaledVector(line, far).sub(joint));
  }
  // Past the ends of her fingers, for her nails.
  const fingertip = l => { const [, b, c] = l.index.map(at); return c.clone().lerp(b, -1.5); };
  const thumbtip = l => { const [b, c] = l.thumb.map(at); return c.clone().lerp(b, -1.3); };
  // Puts the tips of finger and thumb (`hold` 1), or the flat of her fingers (0), at a point; or else her wrist.
  function touch(i, point, { along, palm, pole, open = 'loose', hold = 1, wrist = false, weight }) {
    if (weight < .001) return;
    const l = limbs[i], mine = [l.arm, l.forearm, l.hand], before = mine.map(b => b.quaternion.clone());
    poseFingers(l.hand, open, weight * Number(hold < 1));
    poseFingers(l.hand, 'pinch', weight * hold);
    refresh(l.hand);
    const turnHand = () => {
      const want = along.clone().normalize();
      aim(l.hand, at(l.middle).sub(at(l.hand)), want.clone());
      const across = at(l.index[0]).sub(at(l.pinky)).multiplyScalar(i ? -1 : 1), level = palm.clone().cross(want).normalize();
      across.addScaledVector(want, -across.dot(want)).normalize();
      rotate(l.hand, Q().setFromAxisAngle(want, Math.atan2(want.dot(across.clone().cross(level)), across.dot(level))));
    };
    turnHand();
    const grip = () => at(l.index[1]).lerp(at(l.index[2]), .5).addScaledVector(palm.clone().normalize(), .012).lerp(fingertip(l).lerp(thumbtip(l), .5), hold);
    reach(l.arm, l.forearm, l.hand, wrist ? point : at(l.hand).add(point).sub(grip()), pole);
    turnHand();
    mine.forEach((bone, n) => bone.quaternion.copy(before[n].slerp(bone.quaternion, weight)));
    refresh(l.arm);
  }
  const nod = (down, left = 0, tilt = 0) => { about(head, 1, 0, 0, down * .65); about(neck, 1, 0, 0, down * .35); about(head, 0, 1, 0, left * .65); about(neck, 0, 1, 0, left * .35); about(head, 0, 0, 1, tilt); };
  // Shares a turn of her body between the bones of her back.
  const lean = (ahead, left, twist) => { for (const bone of spine) { about(bone, 1, 0, 0, ahead / 3); about(bone, 0, 0, 1, -left / 3); about(bone, 0, 1, 0, twist / 3); } };

  // Remembers how she was before something poses her over the top, so that it can be undone.
  function keep(extra = []) {
    const moved = [...new Set([...needed, neck, ...fingers, ...extra])].filter(Boolean), saved = moved.map(Q), savedHip = V();
    let applied = false;
    return {
      save() { moved.forEach((bone, i) => saved[i].copy(bone.quaternion)); savedHip.copy(hips.position); applied = true; },
      restore() {
        if (!applied) return false;
        moved.forEach((bone, i) => bone.quaternion.copy(saved[i]));
        hips.position.copy(savedHip);
        applied = false;
        return true;
      },
    };
  }
  // A point of hers, in the world.
  const toWorld = point => visual.localToWorld(point.clone().multiplyScalar(scale));
  const fromWorld = point => visual.worldToLocal(point.clone()).divideScalar(scale);
  function moveHips(to) { hips.position.copy(hips.parent.worldToLocal(toWorld(to))); refresh(hips); }
  return { V, Q, get, limbs, hips, head, neck, spine, meshes, skeleton, inverse, built, measure, refresh, at, place, facing, rotate, about, aim, reach, touch, fingertip, nod, lean, keep, toWorld, fromWorld, moveHips };
}
