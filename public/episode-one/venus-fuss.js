// Venus is always fixing something: her glasses, an earring, her name on its chain, her hair, her bangles, the strap of a
// shoe. She does it when she has nothing better to do, and she grabs her glasses when the lights go out.
//
// Her fingertips are placed on the thing itself, wherever her head and body have taken it. Lengths are in the model's own
// units (she stands 2.35 tall), in her own frame: x to her left, y up, z ahead of her.
import { poseFingers } from './venus-hands.js?v=fuss-v1';

const clean = name => String(name || '').replace(/[^a-z0-9]/gi, '').toLowerCase();
const clamp = (n, a = 0, b = 1) => Math.max(a, Math.min(b, n));
export const ease = (n, a = 0, b = 1) => { const t = clamp((n - a) / (b - a)); return t * t * (3 - 2 * t); };
// Up to 1 between a and b, and back down between c and d.
export const swell = (t, a, b, c, d) => ease(t, a, b) * (1 - ease(t, c, d));

// How long each takes, and whether she needs to be standing with both hands free.
export const FUSSES = {
  glasses: { time: 2.5 }, earring: { time: 2.9 }, necklace: { time: 3.1 }, hair: { time: 3 },
  bangles: { time: 4, free: true }, swap: { time: 4.8, free: true }, shoe: { time: 3.5, free: true, rare: true },
  shock: { time: 3.5 },
};
export const WAIT = { first: [3.5, 3], next: [5, 6] }; // Seconds: at least, and up to this much more.

// What she does next: never the same thing twice running, and her shoe only now and then.
export function chooseFuss(random, last, allowed) {
  const names = Object.keys(FUSSES).filter(name => name !== 'shock' && name !== last && allowed(name));
  const weights = names.map(name => FUSSES[name].rare ? .5 : 1);
  let at = random() * weights.reduce((sum, n) => sum + n, 0);
  return names.find((_, i) => (at -= weights[i]) < 0) ?? names.at(-1) ?? null;
}

export function createVenusFuss(THREE, root, visual, { bangles = null, random = Math.random } = {}) {
  const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), Q = () => new THREE.Quaternion();
  const bones = new Map(), meshes = {};
  visual.traverse(node => {
    if (node.isBone && !bones.has(clean(node.name))) bones.set(clean(node.name), node);
    if (node.isSkinnedMesh) for (const [key, name] of [['glasses', /^glasses/i], ['earring', /^ear/i], ['necklace', /^model002/i], ['body', /^muse/i]]) if (name.test(node.name)) meshes[key] ??= node;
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

  // Where things are on her as she was modelled, each tied to the bone that carries it.
  const { skeleton } = meshes.body;
  const inverse = (bone, from = skeleton) => from.boneInverses[from.bones.indexOf(bone)];
  const built = bone => V().setFromMatrixPosition(inverse(bone).clone().invert());
  const tied = (bone, point, from) => ({ bone, point: point.clone().applyMatrix4(inverse(bone, from)) });
  const bounds = (mesh, keep = () => true) => {
    const box = new THREE.Box3(), { position } = mesh.geometry.attributes, p = V();
    for (let i = 0; i < position.count; i++) if (keep(p.fromBufferAttribute(position, i), i)) box.expandByPoint(p);
    return box;
  };
  const headAt = built(head), frame = bounds(meshes.glasses), lens = frame.getSize(V());
  // The glasses get a joint of their own, so that they can slip down her nose.
  const slip = new THREE.Bone();
  slip.name = 'glasses_slip';
  const nose = V(frame.getCenter(V()).x, frame.min.y + lens.y * .5, frame.max.z);
  const own = meshes.glasses.skeleton, headInverse = inverse(head, own) ?? inverse(head);
  head.add(slip);
  slip.position.copy(nose).applyMatrix4(headInverse);
  slip.updateMatrix();
  const slipRest = slip.position.clone(), slipInverse = slip.matrix.clone().invert().multiply(headInverse);
  meshes.glasses.bind(new THREE.Skeleton(own.bones.map(b => b === head ? slip : b), own.boneInverses.map((m, i) => own.bones[i] === head ? slipInverse : m)), meshes.glasses.bindMatrix);
  const corner = [1, -1].map(side => ({ bone: slip, point: V(nose.x + side * (lens.x * .5 + .012), nose.y + lens.y * .1, frame.max.z - lens.z * .32).applyMatrix4(slipInverse) }));
  const lobes = meshes.earring && limbs.every(l => l.ear) ? [1, -1].map((side, i) => {
    const hoop = bounds(meshes.earring, p => (p.x - headAt.x) * side > 0), c = hoop.getCenter(V());
    return tied(limbs[i].ear, V(side > 0 ? hoop.max.x : hoop.min.x, hoop.min.y + (hoop.max.y - hoop.min.y) * .3, c.z), meshes.earring.skeleton);
  }) : null;
  const chest = spine[2];
  const plate = meshes.necklace ? (() => { const box = bounds(meshes.necklace), c = box.getCenter(V()); return [1, -1].map(side => tied(chest, V(c.x + side * .045, box.min.y + .035, box.max.z))); })() : null;
  // Her hair, as an outline: how far out it stands at each height above her ears.
  const hair = [1, -1].map(side => [.20, .30, .40].map(up => {
    const box = bounds(meshes.body, p => Math.abs(p.y - headAt.y - up) < .02 && (p.x - headAt.x) * side > 0 && Math.abs(p.x - headAt.x) < .2);
    const c = box.isEmpty() ? V(headAt.x + side * .07, headAt.y + up, headAt.z) : V(side > 0 ? box.max.x : box.min.x, headAt.y + up, (box.min.z + box.max.z) / 2 + .01);
    return tied(head, c);
  }));
  const upright = Q().setFromRotationMatrix(inverse(head).clone().invert()).invert(); // Undoes how her head bone was built.
  const armLength = built(limbs[0].arm).distanceTo(built(limbs[0].forearm));

  const moved = [...new Set([...needed, neck, ...limbs.map(l => l.ear), slip, ...limbs.flatMap(l => { const all = []; l.hand.traverse(b => { if (b.isBone) all.push(b); }); return all; })])].filter(Boolean);
  const saved = moved.map(Q), savedHip = V();
  let applied = false, now = null, last = null, clock = 0, wait = 0, scale = 1, strength = 0, leaving = false, startled = 0, side = 0, from = 0;
  let sway = [0, 0];
  const pause = ([least, more]) => least + random() * more;
  wait = pause(WAIT.first);

  const refresh = bone => bone.updateWorldMatrix(false, true);
  const at = bone => root.worldToLocal(bone.getWorldPosition(V())).divideScalar(scale);
  const place = mark => root.worldToLocal(mark.point.clone().applyMatrix4(mark.bone.matrixWorld)).divideScalar(scale);
  const facing = () => root.getWorldQuaternion(Q());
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
  // Puts the tips of finger and thumb (`hold` 1), or the flat of her fingers (0), at a point.
  function touch(i, point, { along, palm, pole, open = 'loose', hold = 1, weight }) {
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
    reach(l.arm, l.forearm, l.hand, at(l.hand).add(point).sub(grip()), pole);
    turnHand();
    mine.forEach((bone, n) => bone.quaternion.copy(before[n].slerp(bone.quaternion, weight)));
    refresh(l.arm);
  }
  // A direction on her face, wherever it is turned.
  const faced = (x, y, z) => V(x, y, z).applyQuaternion(facing().invert().multiply(head.getWorldQuaternion(Q())).multiply(upright));
  const nod = (down, left = 0, tilt = 0) => { about(head, 1, 0, 0, down * .65); about(neck, 1, 0, 0, down * .35); about(head, 0, 1, 0, left * .65); about(neck, 0, 1, 0, left * .35); about(head, 0, 0, 1, tilt); };
  // Lets the glasses down her nose, tipped forward (or back up, a touch too far).
  const letDown = (far, tilt = 0) => {
    slip.position.copy(slipRest).add(V(0, -far, far * .62).applyQuaternion(upright.clone().invert()));
    const turn = upright.clone().invert().multiply(Q().setFromAxisAngle(V(0, 0, 1), tilt)).multiply(Q().setFromAxisAngle(V(1, 0, 0), far * 5)).multiply(upright);
    slip.quaternion.copy(turn);
    refresh(slip);
  };
  // Shares a turn of her body between the bones of her back.
  const lean = (ahead, left, twist) => { for (const bone of spine) { about(bone, 1, 0, 0, ahead / 3); about(bone, 0, 0, 1, -left / 3); about(bone, 0, 1, 0, twist / 3); } };

  const moves = {
    // Thumb and finger on the corner of the frame: a wiggle, then up where they belong.
    glasses(t, w) {
      const i = side, s = i ? -1 : 1, on = swell(t, 0, .62, 1.75, 2.45) * w;
      const wiggle = Math.sin((t - .65) * 13) * swell(t, .65, .8, 1.15, 1.35);
      nod(.13 * swell(t, .1, .6, 1.1, 1.6) * w - .07 * swell(t, 1.1, 1.5, 1.6, 2.2) * w, 0, s * .05 * on);
      letDown((.012 * swell(t, .6, .8, 1.15, 1.45) - .003 * swell(t, 1.2, 1.45, 1.6, 1.9)) * w, wiggle * .05 * w);
      touch(i, place(corner[i]), { along: faced(-s * .72, .42, .38), palm: faced(-s * .45, -.45, -.75), pole: V(s * .8, -.75, .1), weight: on });
    },
    // The lights have gone. She drags them down her nose to look over the top, and can't believe it.
    shock(t, w) {
      const i = side, s = i ? -1 : 1, on = swell(t, 0, .42, 2.75, 3.4) * w, peer = swell(t, .42, .7, 1.95, 2.35);
      lean(.1 * swell(t, .35, .8, 1.8, 2.5) * w - .07 * swell(t, 0, .2, .3, .6) * w, 0, 0);
      nod((-.1 * swell(t, 0, .18, .3, .5) + .2 * peer - .05 * swell(t, 2.1, 2.4, 2.5, 3)) * w, (Math.sin((t - 1) * 3.6) * .16 * swell(t, .9, 1.2, 1.8, 2.1)) * w, s * .04 * peer * w);
      letDown((.030 * peer - .003 * swell(t, 2.3, 2.45, 2.55, 2.8)) * w, s * .03 * peer * w);
      touch(i, place(corner[i]), { along: faced(-s * .72, .42, .38), palm: faced(-s * .45, -.45, -.75), pole: V(s * .9, -.5, .15), weight: on });
    },
    // Her head goes over to it, she turns the hoop between her fingers, and it is left swinging.
    earring(t, w) {
      const i = side, s = i ? -1 : 1, on = swell(t, 0, .7, 2, 2.75) * w, twirl = Math.sin((t - .75) * 7) * swell(t, .75, 1, 1.7, 1.95) * w;
      nod(.05 * on, -s * .2 * on, -s * .13 * on);
      const mark = place(lobes[i]);
      touch(i, mark.add(V(0, twirl * .006, twirl * .012)), { along: faced(-s * .3, .85, -.35), palm: faced(-s * .9, .05, -.25), pole: V(s * .75, -.8, .25), weight: on });
      about(limbs[i].ear, 0, 1, 0, twirl * .3);
      if (t > 1.95 && from === 0) { sway[i] = .001; from = 3; }
    },
    // Runs a finger and thumb along the plate to set her name straight, looking down at it.
    necklace(t, w) {
      const i = side, s = i ? -1 : 1, on = swell(t, 0, .7, 2.3, 3) * w, slide = ease(t, .8, 1.9);
      nod(.34 * swell(t, .2, .8, 2, 2.7) * w, s * .06 * on, 0);
      const mark = place(plate[i]).lerp(place(plate[1 - i]), slide * .55);
      touch(i, mark, { along: V(-s * .62, .72, -.1), palm: V(-s * .25, .1, -1), pole: V(s * .85, -.7, -.1), weight: on });
    },
    // The flat of her hand up the side of her hair, twice.
    hair(t, w) {
      const i = side, s = i ? -1 : 1, on = swell(t, 0, .7, 2.2, 2.9) * w, stroke = (ease(t, .7, 1.25) - ease(t, 1.3, 1.6) + ease(t, 1.65, 2.25)) * 2;
      nod(.1 * on, -s * .16 * on, -s * .1 * on);
      const [low, middle, high] = hair[i].map(place), mark = stroke < 1 ? low.lerp(middle, stroke) : middle.lerp(high, stroke - 1);
      const lift = Math.sin(Math.PI * ease(t, 1.3, 1.62)) * .03;
      touch(i, mark.add(faced(s * (.006 + lift), 0, 0)), { along: faced(-s * .2, .93, -.25), palm: faced(-s, -.1, -.1), pole: V(s * .95, -.35, .2), open: 'flat', hold: 0, weight: on });
    },
    // One arm up in front of her. The other hand pushes the bangles up it, and lets them fall back.
    bangles(t, w) {
      const on = swell(t, 0, .75, 3.2, 3.95) * w, other = 1 - side;
      nod(.3 * swell(t, .2, .8, 3, 3.6) * w, (side ? -1 : 1) * .12 * on, 0);
      offer(side, on, Math.sin(t * 9) * .1 * swell(t, 2.55, 2.7, 2.95, 3.2));
      const push = swell(t, .9, 1.3, 1.5, 1.75) * .22 + swell(t, 1.75, 2.1, 2.3, 2.5) * .30, along = .93 - push;
      const grasp = swell(t, .7, .95, 2.35, 2.7);
      circle(other, side, along, swell(t, .15, .85, 2.45, 3.2) * w);
      bangles.hold(side, 1 - (1 - along + .03) * (w > .99 ? grasp : 0));
    },
    // One bangle off this wrist, over her hand, and on to the other.
    swap(t, w) {
      const on = swell(t, 0, .7, 4, 4.7) * w, giver = side, taker = 1 - side, handed = t >= 2.1, swapped = ease(t, 1.75, 2.45);
      nod(.3 * swell(t, .2, .8, 3.5, 4.2) * w, (giver ? -1 : 1) * .08 * (1 - 2 * swapped) * on, 0);
      // It changes hands in front of her. Each hand turns from holding still to working, or back, as it does.
      const chestAt = at(chest), middle = V(0, chestAt.y, chestAt.z + .42);
      const pose = (i, ring) => {
        const work = i === giver ? swapped : 1 - swapped, still = offered(i, 0), busy = working(i, ring);
        const arrive = i === giver ? 1 - ease(t, 3.45, 4) : ease(t, .15, .85);
        for (const key of ['mark', 'along', 'palm', 'pole']) still[key].lerp(busy[key], work);
        touch(i, still.mark, { ...still, hold: work, weight: on * (work > .5 ? arrive : 1) });
      };
      const arm = handed ? taker : giver;
      pose(arm, middle.clone());
      const wrist = at(limbs[arm].hand), tip = fingertip(limbs[arm]), way = tip.clone().sub(wrist), length = way.length() + .05;
      way.normalize();
      const ring = wrist.addScaledVector(way, -.02 + length * (handed ? 1 - ease(t, 2.55, 3.4) : ease(t, .95, 1.75))).lerp(middle, swell(t, 1.75, 2.08, 2.12, 2.45));
      pose(1 - arm, ring);
      if (t > .9 && from === 0 && w > .99) { bangles.take(giver); from = 1; }
      if (from === 1) {
        bangles.carry(root.localToWorld(ring.clone().multiplyScalar(scale)), way.applyQuaternion(facing()));
        if (t > 3.42) { bangles.give(taker); from = 2; }
      }
    },
    // Kicks a heel up behind her, leans back for it, and hooks a finger in the strap.
    shoe(t, w) {
      const i = side, s = i ? -1 : 1, on = swell(t, 0, .85, 2.5, 3.35) * w, l = limbs[i], stand = limbs[1 - i];
      const planted = at(stand.foot), sole = stand.foot.getWorldQuaternion(Q()), hip = at(hips), lifted = at(l.foot);
      hip.x += (planted.x - hip.x) * .62 * on; hip.y -= .012 * on;
      hips.position.copy(hips.parent.worldToLocal(root.localToWorld(hip.multiplyScalar(scale))));
      refresh(hips);
      about(hips, 0, 0, 1, s * .05 * on); about(hips, 0, 1, 0, -s * .12 * on);
      reach(stand.thigh, stand.shin, stand.foot, planted, V(-s * .08, 0, 1));
      stand.foot.quaternion.copy(stand.foot.parent.getWorldQuaternion(Q()).invert().multiply(sole));
      refresh(stand.foot);
      const up = at(l.thigh);
      const heel = lifted.lerp(V(up.x + s * .03, up.y - .38, up.z - .36), on);
      heel.z -= .12 * Math.sin(Math.PI * on);
      if (on > .001) {
        reach(l.thigh, l.shin, l.foot, heel, V(s * .12, -.3, 1));
        about(l.foot, 1, 0, 0, .15 * on);
      }
      const work = Math.sin((t - 1.2) * 9) * swell(t, 1.2, 1.4, 2, 2.3);
      lean(.12 * on, s * .30 * on, -s * .42 * on);
      nod(.26 * on, s * -.5 * on, -s * .06 * on);
      const ankle = at(l.foot), calf = at(l.shin).sub(ankle).normalize();
      const mark = ankle.addScaledVector(calf, .01).add(V(s * .035, .02 + work * .006, -.02));
      touch(i, mark, { along: V(-s * .15, -.9, -.35), palm: V(-s * .9, 0, .3), pole: V(s * .5, 0, -1), weight: swell(t, .2, 1, 2.3, 3.1) * w });
      // Her other arm drifts out to keep her steady.
      about(stand.arm, 0, 0, 1, -s * .24 * on);
      about(stand.forearm, 0, 0, 1, -s * .12 * on);
    },
  };
  // A forearm held up across the front of her, back of the hand to the sky.
  function offered(i, shake) {
    const s = i ? -1 : 1, chestAt = at(chest);
    return { mark: V(s * .03, chestAt.y + .01 + shake * .1, chestAt.z + .37), along: V(-s * .72, .22 + shake, .42), palm: V(-s * .1, -.85, -.5), pole: V(s, -.75, -.35), hold: 0 };
  }
  // A hand with the near edge of a ring in its fingers.
  function working(i, ring) {
    const s = i ? -1 : 1;
    return { mark: ring.clone().add(V(s * .03, .035, 0)), along: V(-s * .7, .02, .45), palm: V(-s * .3, -.65, -.55), pole: V(s * .8, -1, -.2), hold: 1 };
  }
  const offer = (i, weight, shake) => { const held = offered(i, shake); touch(i, held.mark, { ...held, weight }); };
  // The other hand closes round that forearm.
  const circle = (i, arm, along, weight) => { const held = working(i, at(limbs[arm].forearm).lerp(at(limbs[arm].hand), along)); touch(i, held.mark, { ...held, weight }); };

  const can = (name, { seated }) => {
    if (FUSSES[name].free && seated) return false;
    if (name === 'earring') return Boolean(lobes && meshes.earring.visible);
    if (name === 'necklace') return Boolean(plate && meshes.necklace.visible);
    if (name === 'glasses' || name === 'shock') return meshes.glasses.visible;
    if (name === 'bangles' || name === 'swap') return Boolean(bangles?.mesh.visible);
    return true;
  };
  function begin(name) {
    now = last = name;
    clock = from = 0;
    leaving = false;
    strength = 1;
    // She reaches with either hand, and a bangle goes back the way it came.
    side = name === 'swap' ? (bangles.count(0) === bangles.count(1) ? Number(random() < .5) : Number(bangles.count(1) > bangles.count(0))) : Number(random() < .6);
  }
  function finish() {
    if (from === 1) bangles.give(1 - side);
    from = 0;
    bangles?.hold(side, 1);
    now = null;
    wait = pause(WAIT.next);
  }
  const restore = () => {
    if (!applied) return;
    moved.forEach((bone, i) => bone.quaternion.copy(saved[i]));
    hips.position.copy(savedHip);
    slip.position.copy(slipRest);
    applied = false;
  };
  return {
    restore,
    get doing() { return now; },
    get startling() { return now === 'shock' || startled > 0; },
    play(name, hand = null) { begin(name); if (hand !== null) side = hand; },
    // The power has gone. She takes a moment to notice.
    startle() { startled = .3 + random() * .25; },
    cancel() { restore(); if (now) finish(); startled = 0; sway = [0, 0]; wait = pause(WAIT.first); },
    // Call it last, once everything else has posed her, and `restore` before anything poses her again.
    // `idle` is whether she is standing or sitting with nothing to do; `able`, whether a hand is free at all.
    update(delta, { idle, able = idle, seated = false, mirrored = false }) {
      restore();
      if (startled > 0 && (startled -= delta) <= 0) {
        if (able && can('shock', { seated }) && now !== 'shock') { if (now) finish(); begin('shock'); }
      }
      const stays = now === 'shock' ? able : idle;
      if (now && !stays) leaving = true;
      if (!now) {
        if (!idle) wait = Math.max(wait, WAIT.first[0]);
        else if ((wait -= delta * (mirrored ? 2.2 : 1)) <= 0) {
          const next = chooseFuss(random, last, name => can(name, { seated }));
          if (next) begin(next); else wait = WAIT.next[0];
        }
      }
      if (now) {
        clock += delta;
        if (leaving) strength = Math.max(0, strength - delta * 4.5);
        if (clock >= FUSSES[now].time || strength <= 0) finish();
      }
      const swinging = sway.some(n => n > 0);
      if (!now && !swinging) return false;
      moved.forEach((bone, i) => saved[i].copy(bone.quaternion));
      savedHip.copy(hips.position);
      applied = true;
      root.updateMatrixWorld(true);
      const rootScale = limbs[0].arm.getWorldPosition(V()).distanceTo(limbs[0].forearm.getWorldPosition(V())) / armLength;
      scale = rootScale / (root.getWorldScale(V()).x || 1);
      if (now) moves[now](clock, ease(strength));
      // A hoop she has let go of rocks to a stop.
      sway = sway.map((t, i) => {
        if (!(t > 0)) return 0;
        about(limbs[i].ear, 1, 0, 0, Math.sin(t * 11) * .22 * Math.exp(-t * 2.2));
        return t > 2.5 ? 0 : t + delta;
      });
      root.updateMatrixWorld(true);
      return true;
    },
  };
}
