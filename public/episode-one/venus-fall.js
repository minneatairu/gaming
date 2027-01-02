// Venus losing her footing: toppling off an edge, hitting the ground, lying there a moment and
// getting up. Each fall is a few key poses with her hands and feet placed on real ground, laid
// over whatever she was doing and taken off again. The street player decides when she falls.
//
// Lengths are in leg lengths and angles in radians, in her own frame: x is her left, y is up,
// z is ahead. Poses are written for a fall onto her right side and mirrored for her left.
// hip: middle of her pelvis. turn: pitch, yaw, roll. spine: pitch and roll shared along her back.
// head: pitch and yaw against the world. hands, feet: wrists and ankles, [left, right].
const DOWN = 1.9; // When the street player lets her walk again.
const FADE = .32;

export const FALLS = {
  forward: [
    { at: 0, hip: [0, .98, .02], turn: [.5, 0, -.05], spine: [.1, 0], head: [-.1, 0], hands: [[.3, .75, .85], [-.32, .6, .9]], feet: [[.12, .28, -.42], [-.12, .22, -.12]], sole: [.9, .5], knees: [[.1, 0, 1], [-.1, 0, 1]] },
    { at: .13, hip: [0, .48, .02], turn: [1.12, 0, -.08], spine: [.12, 0], head: [.2, 0], hands: [[.26, .07, .78], [-.3, .07, .72]], feet: [[.16, .16, -.6], [-.14, .16, -.56]], sole: [2.3, 2.3], knees: [[.15, -.5, 1], [-.1, -.5, 1]] },
    { at: .32, hip: [-.03, .34, .0], turn: [.98, .2, -.4], spine: [.16, .05], head: [.62, .1], hands: [[.2, .07, .7], [-.34, .07, .55]], feet: [[.42, .14, -.42], [.3, .13, -.62]], sole: [2.6, 2.6], knees: [[.4, -.2, 1], [-.3, -.5, 1]] },
    { at: .6, hip: [-.03, .29, .0], turn: [.88, .24, -.42], spine: [.14, .04], head: [.7, .12], hands: [[.2, .07, .68], [-.33, .07, .52]], feet: [[.42, .14, -.42], [.3, .13, -.62]], sole: [2.6, 2.6], knees: [[.4, -.2, 1], [-.3, -.5, 1]] },
  ],
  backward: [
    { at: 0, hip: [0, .9, -.08], turn: [-.38, 0, .04], spine: [.16, 0], head: [.12, 0], hands: [[.62, 1.25, -.2], [-.6, 1.1, .05]], feet: [[.14, .26, .4], [-.14, .3, .22]], sole: [-.3, -.1], knees: [[.1, .4, 1], [-.1, .4, 1]] },
    { at: .15, hip: [0, .18, -.12], turn: [-.46, 0, 0], spine: [.1, 0], head: [.1, 0], hands: [[.3, .08, -.58], [-.32, .08, -.54]], feet: [[.18, .3, .72], [-.16, .36, .66]], sole: [-.5, -.4], knees: [[.15, 1, .4], [-.15, 1, .4]] },
    { at: .34, hip: [0, .15, -.12], turn: [-.5, .04, -.04], spine: [.2, 0], head: [.25, 0], hands: [[.3, .08, -.58], [-.32, .08, -.54]], feet: [[.2, .29, .62], [-.16, .3, .84]], sole: [-.1, -.25], knees: [[.2, 1, .3], [-.2, 1, .2]] },
    { at: .62, hip: [0, .16, -.12], turn: [-.3, .04, -.06], spine: [.26, 0], head: [.4, .1], hands: [[.3, .08, -.54], [-.32, .08, -.5]], feet: [[.2, .28, .56], [-.16, .3, .84]], sole: [0, -.25], knees: [[.2, 1, .3], [-.2, 1, .2]] },
  ],
  sideways: [
    { at: 0, hip: [-.06, .95, 0], turn: [.1, 0, -.5], spine: [.08, .1], head: [0, 0], hands: [[.7, 1.35, .15], [-.75, .75, .25]], feet: [[.36, .36, -.05], [.1, .24, .08]], sole: [.2, .1], knees: [[.2, 0, 1], [-.1, 0, 1]] },
    { at: .14, hip: [-.1, .32, .0], turn: [.25, 0, -.72], spine: [.12, .1], head: [.2, 0], hands: [[.25, .5, .5], [-.72, .07, .3]], feet: [[.5, .3, -.05], [.36, .28, -.2]], sole: [.6, 1.5], knees: [[.3, .3, 1], [-.2, 0, 1]] },
    { at: .34, hip: [-.08, .28, .0], turn: [.78, .2, -.5], spine: [.14, .06], head: [.6, .1], hands: [[.14, .07, .62], [-.44, .07, .44]], feet: [[.44, .14, -.36], [.32, .13, -.54]], sole: [2.5, 2.5], knees: [[.4, -.1, 1], [-.3, -.4, 1]] },
    { at: .62, hip: [-.05, .29, .0], turn: [.84, .24, -.44], spine: [.14, .04], head: [.68, .12], hands: [[.19, .07, .66], [-.35, .07, .52]], feet: [[.42, .14, -.42], [.3, .13, -.62]], sole: [2.6, 2.6], knees: [[.4, -.2, 1], [-.3, -.5, 1]] },
  ],
};
// Pushed from behind she is already headlong as she meets the ground, and goes on down as in any fall forward.
FALLS.pushed = [
  { at: 0, hip: [0, .78, .02], turn: [.98, 0, -.06], spine: [.04, 0], head: [-.2, 0], hands: [[.28, .36, .95], [-.3, .28, .98]], feet: [[.14, .34, -.62], [-.12, .3, -.44]], sole: [1.5, 1.2], knees: [[.1, -.2, 1], [-.1, -.2, 1]] },
  ...FALLS.forward.slice(1),
];
// However she fell, she gets up the same way: head up, onto a knee, a push, and standing.
export const GET_UP = [
  { at: .95, hip: [-.02, .345, .02], turn: [.8, .2, -.34], spine: [.1, .02], head: [.2, .06], hands: [[.2, .07, .66], [-.32, .07, .54]], feet: [[.36, .14, -.3], [.12, .15, -.6]], sole: [2.4, 1.8], knees: [[.4, 0, 1], [-.2, -.5, 1]] },
  { at: 1.27, hip: [0, .47, .0], turn: [.82, 0, -.05], spine: [.12, 0], head: [.1, 0], hands: [[.16, .5, .55], [-.24, .07, .6]], feet: [[.15, .28, .34], [-.12, .31, -.52]], sole: [0, 1.2], knees: [[.2, .5, 1], [-.1, -.6, 1]] },
  { at: 1.58, hip: [.02, .78, .06], turn: [.42, 0, 0], spine: [.14, 0], head: [.05, 0], hands: [[.2, .72, .46], [-.34, .72, .3]], feet: [[.14, .28, .3], [-.13, .34, -.3]], sole: [0, .8], knees: [[.15, .3, 1], [-.1, 0, 1]] },
  { at: DOWN, hip: [.01, 1.13, .03], turn: [.1, 0, 0], spine: [.06, 0], head: [0, 0], hands: [[.36, .95, .12], [-.38, .95, .06]], feet: [[.13, .28, .1], [-.13, .28, -.04]], sole: [0, .06], knees: [[.1, 0, 1], [-.1, 0, 1]] },
];

const flatten = key => [...key.hip, ...key.turn, ...key.spine, ...key.head, ...key.hands.flat(), ...key.feet.flat(), ...key.sole, ...key.knees.flat()];
const TRACKS = Object.fromEntries(Object.entries(FALLS).map(([kind, keys]) =>
  [kind, [...keys, ...GET_UP].map(key => ({ at: key.at, values: flatten(key) }))]));

// How high her ankle must be for her shoe to clear the ground, by how far the foot is pitched.
const CLEAR = [[-.6, .32], [0, .27], [.6, .34], [1.2, .31], [1.8, .16], [2.5, .13]];
export function ankleClearance(sole) {
  let i = 1;
  while (i < CLEAR.length - 1 && sole > CLEAR[i][0]) i++;
  const [a, from] = CLEAR[i - 1], [b, to] = CLEAR[i];
  return from + (to - from) * Math.min(1, Math.max(0, (sole - a) / (b - a)));
}

// One smooth motion through the keys, never overshooting them: a hand on the ground stays on it.
export function fallPoseAt(kind, time, out = []) {
  const keys = TRACKS[kind] ?? TRACKS.forward;
  let i = 0;
  while (i < keys.length - 2 && time > keys[i + 1].at) i++;
  const a = keys[i], b = keys[i + 1], span = b.at - a.at, t = Math.min(1, Math.max(0, (time - a.at) / span));
  const slope = (k, n) => {
    if (k === 0) return (keys[1].values[n] - keys[0].values[n]) / (keys[1].at - keys[0].at);
    if (k === keys.length - 1) return 0;
    const back = (keys[k].values[n] - keys[k - 1].values[n]) / (keys[k].at - keys[k - 1].at);
    const on = (keys[k + 1].values[n] - keys[k].values[n]) / (keys[k + 1].at - keys[k].at);
    return back * on <= 0 ? 0 : 2 * back * on / (back + on);
  };
  for (let n = 0; n < a.values.length; n++) {
    const p = a.values[n], q = b.values[n], u = slope(i, n) * span, w = slope(i + 1, n) * span;
    out[n] = p + t * (u + t * (3 * (q - p) - 2 * u - w + t * (2 * (p - q) + u + w)));
  }
  return out;
}

export function createVenusFall(THREE, root, visual) {
  const bones = new Map();
  visual.traverse(node => { if (node.isBone) bones.set(node.name.toLowerCase().replace(/[^a-z0-9]/g, ''), node); });
  const get = name => bones.get(name);
  const hips = get('rootx'), spine = ['spine01x', 'spine02x', 'spine03x'].map(get), head = get('headx');
  const limbs = ['l', 'r'].map(s => ({
    thigh: get(`thighstretch${s}`), shin: get(`legstretch${s}`), foot: get(`foot${s}`), toe: get(`toes01${s}`),
    arm: get(`armstretch${s}`), forearm: get(`forearmstretch${s}`), hand: get(`hand${s}`), finger: get(`cmiddle1${s}`),
    index: get(`cindex1${s}`), pinky: get(`cpinky1${s}`),
  }));
  if (!hips || !head || spine.some(b => !b) || limbs.some(l => !l.thigh || !l.shin || !l.foot || !l.arm || !l.forearm || !l.hand)) return null;
  const moved = [hips, ...spine, head, ...limbs.flatMap(l => [l.thigh, l.shin, l.foot, l.arm, l.forearm, l.hand])];
  const saved = moved.map(() => new THREE.Quaternion()), savedHip = new THREE.Vector3(), wanted = moved.map(() => new THREE.Quaternion()), wantedHip = new THREE.Vector3();
  const V = () => new THREE.Vector3(), Q = () => new THREE.Quaternion();
  let applied = false, weight = 0, state = null, time = 0, air = 0, kind = 'forward', mirror = 1, was = null;
  const pose = [];

  const at = bone => root.worldToLocal(bone.getWorldPosition(V()));
  const frame = () => root.getWorldQuaternion(Q());
  const refresh = bone => bone.updateWorldMatrix(false, true);
  // Turn a bone, in her own frame, by a rotation about her own axes.
  function rotate(bone, turn) {
    const base = frame(), parent = bone.parent.getWorldQuaternion(Q());
    const world = base.clone().multiply(turn).multiply(base.clone().invert());
    bone.quaternion.copy(parent.clone().invert().multiply(world).multiply(parent).multiply(bone.quaternion));
    refresh(bone);
  }
  const aim = (bone, from, to) => rotate(bone, Q().setFromUnitVectors(from.normalize(), to.normalize()));
  function reach(upper, lower, end, target, pole) {
    const start = at(upper), a = start.distanceTo(at(lower)), b = at(lower).distanceTo(at(end));
    const line = target.clone().sub(start), far = Math.min((a + b) * .999, Math.max(Math.abs(a - b) * 1.01, line.length()));
    line.normalize();
    pole.addScaledVector(line, -pole.dot(line)).normalize();
    const along = (a * a - b * b + far * far) / (2 * far), out = Math.sqrt(Math.max(0, a * a - along * along));
    aim(upper, at(lower).sub(start), line.clone().multiplyScalar(along).addScaledVector(pole, out));
    const joint = at(lower);
    aim(lower, at(end).sub(joint), start.addScaledVector(line, far).sub(joint));
  }

  function solve(leg) {
    const value = (i, side = false) => pose[i] * (side ? mirror : 1);
    const triple = i => V().set(value(i, true), value(i + 1), value(i + 2));
    // Mirrored, her left limbs take the right ones' places.
    const pick = (start, size, which) => start + size * (mirror < 0 ? 1 - which : which);
    hips.position.copy(hips.parent.worldToLocal(root.localToWorld(triple(0).multiplyScalar(leg))));
    const turn = Q().setFromEuler(new THREE.Euler(value(3), value(4, true), value(5, true), 'YXZ'));
    hips.quaternion.copy(hips.parent.getWorldQuaternion(Q()).invert().multiply(frame()).multiply(turn).multiply(upright));
    refresh(hips);
    const bend = Q().setFromEuler(new THREE.Euler(value(6), 0, value(7, true)));
    for (const bone of spine) rotate(bone, turn.clone().multiply(bend).multiply(turn.clone().invert()));
    const faced = frame().invert().multiply(head.getWorldQuaternion(Q()));
    const look = Q().setFromEuler(new THREE.Euler(value(8), value(9, true), 0, 'YXZ')).multiply(headRest);
    rotate(head, faced.clone().slerp(look, .85).multiply(faced.clone().invert()));
    limbs.forEach((l, i) => {
      const side = i ? -1 : 1;
      const wrist = triple(pick(10, 3, i)).multiplyScalar(leg);
      reach(l.arm, l.forearm, l.hand, wrist, V().set(side, .15, -.55));
      const planted = Math.min(1, Math.max(0, (.32 - wrist.y / leg) / .2));
      if (planted && l.finger) {
        // Palm down and flat, fingers ahead.
        const palm = at(l.hand), along = at(l.finger).sub(palm).normalize();
        const want = V().set(side * .35, -.1, kind === 'backward' && time < .9 ? -.8 : 1).normalize();
        const before = l.hand.quaternion.clone();
        aim(l.hand, along, want);
        if (l.index && l.pinky) {
          const across = at(l.index).sub(at(l.pinky)).multiplyScalar(side), n = want.clone();
          const level = V().set(0, 1, 0).cross(n).normalize().multiplyScalar(-1);
          across.addScaledVector(n, -across.dot(n)).normalize();
          rotate(l.hand, Q().setFromAxisAngle(n, Math.atan2(n.dot(across.clone().cross(level)), across.dot(level))));
        }
        l.hand.quaternion.copy(before.slerp(l.hand.quaternion.clone(), planted));
        refresh(l.hand);
      }
      const ankle = triple(pick(16, 3, i));
      ankle.y = Math.max(ankle.y, ankleClearance(value(pick(22, 1, i))));
      reach(l.thigh, l.shin, l.foot, ankle.multiplyScalar(leg), triple(pick(24, 3, i)));
      const sole = Q().setFromAxisAngle(V().set(1, 0, 0), value(pick(22, 1, i))).multiply(soles[i]);
      l.foot.quaternion.copy(l.foot.parent.getWorldQuaternion(Q()).invert().multiply(frame()).multiply(sole));
      refresh(l.foot);
    });
  }
  // How she is built: level head, level hips and flat soles, whatever she is doing now.
  visual.updateWorldMatrix(true, true);
  const built = visual.getWorldQuaternion(Q()).invert();
  const restOf = bone => built.clone().multiply(bone.getWorldQuaternion(Q()));
  const upright = restOf(hips), headRest = restOf(head), soles = limbs.map(l => restOf(l.foot));

  function restore() {
    if (!applied) return;
    moved.forEach((bone, i) => bone.quaternion.copy(saved[i]));
    hips.position.copy(savedHip);
    applied = false;
  }
  return {
    get active() { return weight > .01; },
    get impact() { return state === 'down' ? time : null; },
    restore,
    reset() { restore(); weight = 0; state = was = null; },
    // `slip` and `fallen` come from the street player; either may be null.
    update(delta, { slip = null, fallen = null } = {}) {
      restore();
      const now = fallen ? 'down' : slip ? 'air' : null;
      if (now) {
        kind = (fallen ?? slip).kind;
        mirror = (fallen ?? slip).side === 'left' ? -1 : 1;
      }
      if (now === 'air') { air = state === 'air' ? air + delta : 0; time = 0; }
      if (now === 'down') time = fallen.time;
      else if (!now && state === 'down' || !now && was === 'down') time += delta;
      if (now) was = now;
      const target = now ? 1 : 0;
      weight = now === 'down' ? 1 : target ? Math.min(1, weight + delta / .2) : Math.max(0, weight - delta / FADE);
      state = now;
      if (weight <= .001) { was = null; return false; }

      root.updateMatrixWorld(true);
      moved.forEach((bone, i) => saved[i].copy(bone.quaternion));
      savedHip.copy(hips.position);
      fallPoseAt(kind, was === 'air' ? 0 : time, pose);
      if (was === 'air') flail();
      const leg = at(limbs[0].thigh).distanceTo(at(limbs[0].shin)) + at(limbs[0].shin).distanceTo(at(limbs[0].foot));
      solve(leg);
      applied = true;
      const w = weight * weight * (3 - 2 * weight);
      if (w < 1) {
        moved.forEach((bone, i) => bone.quaternion.copy(wanted[i].copy(saved[i]).slerp(bone.quaternion, w)));
        wantedHip.copy(savedHip).lerp(hips.position, w);
        hips.position.copy(wantedHip);
      }
      root.updateMatrixWorld(true);
      return true;
    },
  };
  // Arms wheel and legs kick, wilder at first; then both give way to bracing for the ground.
  function flail() {
    const pushed = kind === 'pushed', wild = Math.exp(-air * (pushed ? 5 : 1.6)), swing = air * 13;
    // Her chest goes before her head and hips do.
    if (pushed) { const jolt = Math.exp(-air * 9); pose[3] -= .45 * jolt; pose[6] -= .2 * jolt; pose[8] -= .4 * jolt; }
    [10, 13].forEach((i, n) => {
      const turn = swing + n * 2.4;
      pose[i + 1] += Math.sin(turn) * .34 * wild + .22 * wild;
      pose[i + 2] += Math.cos(turn) * .3 * wild - .12 * wild;
      pose[i] += (n ? -1 : 1) * .16 * wild;
    });
    pose[18] += Math.sin(swing * .8) * .16 * wild;
    pose[21] -= Math.sin(swing * .8) * .16 * wild;
  }
}
