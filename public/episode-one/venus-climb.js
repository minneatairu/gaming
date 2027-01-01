// Venus's climbing poses. Her hands and feet are placed on the rim or pole itself, so they stay
// put while her body moves past them. Distances are street metres; `scale` turns them into world units.
const clamp = (n, a = 0, b = 1) => Math.max(a, Math.min(b, n));
const smooth = (n, a = 0, b = 1) => { const t = clamp((n - a) / (b - a)); return t * t * (3 - 2 * t); };
const frac = n => n - Math.floor(n);

// Smooth curve through [at, ...values] rows.
export function track(rows, s, out = []) {
  let i = 0;
  while (i < rows.length - 2 && s > rows[i + 1][0]) i++;
  const a = rows[i], b = rows[i + 1], span = b[0] - a[0], t = clamp((s - a[0]) / span);
  const slope = (k, n) => k <= 0 || k >= rows.length - 1 ? 0 : (rows[k + 1][n] - rows[k - 1][n]) / (rows[k + 1][0] - rows[k - 1][0]);
  for (let n = 1; n < a.length; n++) {
    const u = slope(i, n) * span, w = slope(i + 1, n) * span, p = a[n], q = b[n];
    out[n - 1] = p + t * (u + t * (3 * (q - p) - 2 * u - w + t * (2 * (p - q) + u + w)));
  }
  return out;
}

// Through the pull-up (0 hanging, 1 standing on top). Ankles: out from the rim, above it, toes down.
const LEAD_FOOT = [[0, .34, -1.95, .75], [.18, .2, -1.3, .1], [.38, .17, -.8, -.15], [.54, .15, -.42, .2], [.66, .08, -.02, .4], [.78, -.16, .34, .1], [.88, -.36, .28, 0], [1, -.5, .28, 0]];
const REAR_FOOT = [[0, .28, -1.93, .8], [.18, .2, -1.55, .35], [.38, .18, -1.1, .2], [.54, .24, -.78, .6], [.72, .32, -.42, .9], [.84, .02, .4, .6], [.94, -.3, .34, .1], [1, -.36, .28, 0]];
// Hips dropped, whole-body lean, spine bend, head tilt (all positive forward or down).
const BODY = [[0, 0, 0, -.04, -.5], [.32, .02, .1, .12, -.4], [.5, .04, .42, .3, -.35], [.7, .1, .62, .42, -.45], [.86, .2, .4, .3, -.3], [1, 0, 0, 0, 0]];

// Ways to rest up on the giant at home, in metres from where she sits: to her left, up, and ahead.
// Hips are a height above the seat; `low` points lie on whatever is beneath them. Left first, then right.
export const RESTS = {
  // On the edge with both legs hanging, leaning on her hands.
  edge: { hips: .2, back: .04, lean: -.06, bend: .03, look: .02,
    feet: [{ at: [.13, -.3, .5], toes: .5, knee: [.1, .5, 1] }, { at: [-.13, -.26, .46], toes: .6, knee: [-.1, .5, 1] }],
    hands: [{ at: [.4, .05, -.06], low: true, along: [.45, -.1, .85] }, { at: [-.4, .05, -.06], low: true, along: [-.45, -.1, .85] }] },
  // On the edge with one knee over the other, hands resting on it.
  crossed: { hips: .2, back: .04, lean: .02, bend: .05, look: -.04,
    feet: [{ at: [.02, -.3, .47], toes: .5, knee: [.12, .4, 1] }, { at: [.2, -.1, .66], toes: .55, knee: [-.02, .9, .8] }],
    hands: [{ at: [.02, .46, .4], along: [-.7, -.15, .6] }, { at: [-.42, .05, -.16], low: true, along: [-.6, -.1, .7] }] },
  // Leaning back on both hands with her legs out ahead, ankles crossed.
  recline: { hips: .2, back: 0, lean: -.38, bend: .03, look: .22,
    feet: [{ at: [.03, .1, .93], low: true, toes: .75, knee: [.1, 1, .2] }, { at: [-.02, .2, .9], low: true, toes: .7, knee: [-.1, 1, .2] }],
    hands: [{ at: [.36, .05, -.5], low: true, along: [.6, -.1, -.7] }, { at: [-.36, .05, -.5], low: true, along: [-.6, -.1, -.7] }] },
  // Both legs folded round to one side, one hand down on the other.
  folded: { hips: .2, back: 0, lean: -.02, bend: .03, look: 0,
    feet: [{ at: [.52, .1, -.12], low: true, toes: 1.1, knee: [.75, .1, 1] }, { at: [.3, .1, .04], low: true, toes: 1.1, knee: [.35, .1, 1] }],
    hands: [{ at: [.26, .34, .34], along: [.1, -.25, 1] }, { at: [-.4, .05, -.08], low: true, along: [-.7, -.1, .5] }] },
};

// One hand or foot on a pole: held still for half of each cycle, then reaching for the next hold.
export function poleGrip(phase, stride = .72) {
  const p = frac(phase), swing = p < .5 ? 0 : (p - .5) * 2;
  const top = stride / 4;
  return { lift: swing ? -top + 2 * top * smooth(swing) : top - stride * p, free: Math.sin(Math.PI * swing) };
}

export function createVenusClimb(THREE, root, visual) {
  const bones = new Map();
  visual.traverse(node => { if (node.isBone) bones.set(node.name.toLowerCase().replace(/[^a-z0-9]/g, ''), node); });
  const get = name => bones.get(name);
  const hips = get('rootx'), spine = ['spine01x', 'spine02x', 'spine03x'].map(get), head = get('headx');
  const limbs = ['l', 'r'].map(s => ({
    thigh: get(`thighstretch${s}`), shin: get(`legstretch${s}`), foot: get(`foot${s}`),
    arm: get(`armstretch${s}`), forearm: get(`forearmstretch${s}`), hand: get(`hand${s}`), finger: get(`cmiddle1${s}`),
    index: get(`cindex1${s}`), pinky: get(`cpinky1${s}`),
  }));
  if (!hips || !head || spine.some(b => !b) || limbs.some(l => !l.thigh || !l.shin || !l.foot || !l.arm || !l.forearm || !l.hand)) return null;
  const moved = [hips, ...spine, head, ...limbs.flatMap(l => [l.thigh, l.shin, l.foot, l.arm, l.forearm, l.hand])];
  const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), Q = () => new THREE.Quaternion();
  const saved = moved.map(Q), solved = moved.map(Q), last = moved.map(Q);
  const savedHip = V(), solvedHip = V(), lastHip = V();
  let applied = false, weight = 0, clock = 0;

  const at = bone => root.worldToLocal(bone.getWorldPosition(V()));
  const frame = () => root.getWorldQuaternion(Q());
  const refresh = bone => bone.updateWorldMatrix(false, true);
  function rotate(bone, turn) {
    const base = frame(), parent = bone.parent.getWorldQuaternion(Q());
    const world = base.clone().multiply(turn).multiply(base.clone().invert());
    bone.quaternion.copy(parent.clone().invert().multiply(world).multiply(parent).multiply(bone.quaternion));
    refresh(bone);
  }
  const aim = (bone, from, to) => rotate(bone, Q().setFromUnitVectors(from.normalize(), to.normalize()));
  function reach(upper, lower, end, target, pole) {
    const start = at(upper), a = start.distanceTo(at(lower)), b = at(lower).distanceTo(at(end));
    const line = target.clone().sub(start), far = Math.min((a + b) * .998, Math.max(Math.abs(a - b) * 1.01, line.length()));
    line.normalize();
    pole.addScaledVector(line, -pole.dot(line)).normalize();
    const along = (a * a - b * b + far * far) / (2 * far), out = Math.sqrt(Math.max(0, a * a - along * along));
    aim(upper, at(lower).sub(start), line.clone().multiplyScalar(along).addScaledVector(pole, out));
    const joint = at(lower);
    aim(lower, at(end).sub(joint), start.addScaledVector(line, far).sub(joint));
  }
  function turnHand(l, side, along, palm) {
    if (!l.finger) return;
    const want = along.clone().normalize();
    aim(l.hand, at(l.finger).sub(at(l.hand)), want.clone());
    if (!l.index || !l.pinky) return;
    const across = at(l.index).sub(at(l.pinky)).multiplyScalar(side), level = palm.clone().cross(want).normalize();
    across.addScaledVector(want, -across.dot(want)).normalize();
    rotate(l.hand, Q().setFromAxisAngle(want, Math.atan2(want.dot(across.clone().cross(level)), across.dot(level))));
  }
  visual.updateWorldMatrix(true, true);
  const built = visual.getWorldQuaternion(Q()).invert();
  const soles = limbs.map(l => built.clone().multiply(l.foot.getWorldQuaternion(Q())));
  const pitch = angle => Q().setFromAxisAngle(V(1, 0, 0), angle);

  function setBody(drop, back, lean, bend, look, twist, scale) {
    const p = at(hips);
    p.y -= drop * scale; p.z -= back * scale;
    hips.position.copy(hips.parent.worldToLocal(root.localToWorld(p)));
    refresh(hips);
    rotate(hips, pitch(lean).multiply(Q().setFromAxisAngle(V(0, 1, 0), twist)));
    for (const bone of spine) rotate(bone, pitch(bend).multiply(Q().setFromAxisAngle(V(0, 1, 0), -twist * .5)));
    rotate(head, pitch(look));
  }
  function setFoot(i, target, toesDown, knee, amount) {
    const l = limbs[i];
    if (amount <= .001) return;
    const rest = at(l.foot), flat = l.foot.getWorldQuaternion(Q());
    reach(l.thigh, l.shin, l.foot, rest.lerp(target, amount), knee);
    const sole = frame().multiply(pitch(toesDown)).multiply(soles[i]);
    l.foot.quaternion.copy(l.foot.parent.getWorldQuaternion(Q()).invert().multiply(flat.slerp(sole, amount)));
    refresh(l.foot);
  }

  const values = [], foot = [];
  function solveEdge(c, scale) {
    const { s, lead } = c, reaching = c.phase === 'reach' ? c.t : 1;
    const inward = c.normal.clone().multiplyScalar(-1), left = V(0, 1, 0).cross(inward);
    // A point near the rim: out from it, to her left, and above it.
    const point = (out, side, up) => root.worldToLocal(c.rim.clone()
      .addScaledVector(c.normal, out * scale).addScaledVector(left, side * scale).add(V(0, up * scale, 0)));
    const ankles = limbs.map(l => at(l.foot));
    const hang = 1 - smooth(s, 0, .2);
    const swing = c.phase === 'hang' ? c.swing * Math.exp(-c.hung * 1.7) * Math.sin(c.hung * 5.2) + Math.sin(clock * 1.5) * .018 : 0;
    const step = c.phase === 'hang' ? Math.abs(c.shuffle || 0) : 0;
    track(BODY, s, values);
    setBody(values[0] + (c.crouch || 0) * .2, swing * hang * -.2 + .02 * hang, values[1] * reaching - swing * .3 * hang,
      values[2] * reaching / 1.6 + (c.crouch || 0) * .1, values[3] * reaching, (lead ? -1 : 1) * .16 * smooth(s, .4, .6) * (1 - smooth(s, .74, .95)), scale);
    limbs.forEach((l, i) => {
      const side = i ? -1 : 1, mine = i === lead;
      const grab = c.phase === 'reach' ? smooth(c.t, .05, .75) : 1;
      const hold = grab * (1 - smooth(s, .74 + (mine ? .05 : 0), .9 + (mine ? .04 : 0)));
      if (hold > .001) {
        // Straight arms under the rim, then heels of the hands on top of it.
        const press = smooth(s, .26, .46), move = c.phase === 'hang' && c.slide ? poleGrip(c.slide / .4 + i * .5, .4) : { lift: 0, free: 0 };
        const wrist = point(.045 - .13 * press, side * (.2 + .03 * press) - move.lift, -.07 + .13 * press + move.free * step * .07);
        const before = [l.arm, l.forearm, l.hand].map(b => b.quaternion.clone());
        reach(l.arm, l.forearm, l.hand, wrist, V(side * (1 - .3 * press), -.45, -.25 - .7 * press));
        const over = .5 + 1.0 * press;
        turnHand(l, side, V(-side * .12 * press, Math.cos(over), Math.sin(over)), V(0, -Math.sin(over), Math.cos(over)));
        [l.arm, l.forearm, l.hand].forEach((b, n) => b.quaternion.copy(before[n].slerp(b.quaternion.clone(), hold)));
        refresh(l.arm);
      }
      track(mine ? LEAD_FOOT : REAR_FOOT, s, foot);
      // The leading leg swings out and over the rim, knee to the side.
      const out = mine ? smooth(s, .5, .7) * (1 - smooth(s, .82, .97)) : 0;
      const target = point(foot[0], side * (.1 + .05 * smooth(s, .3, .6) * (1 - smooth(s, .8, 1)) + .2 * out), foot[1]);
      target.z += (swing * 1.1 + (mine ? .04 : -.03) * Math.sin(clock * 1.9 + i)) * hang * scale;
      // Feet stay on the ground through the crouch, and join the standing pose at the top.
      const settle = 1 - smooth(s, .9, 1);
      if (c.phase === 'reach') target.lerpVectors(ankles[i], target, smooth(c.t, .1, 1));
      setFoot(i, target, foot[2] * (c.phase === 'reach' ? smooth(c.t) : 1), V(side * (.22 + 1.1 * out), .1 - .35 * out, 1 - .45 * out), settle);
    });
  }
  function solvePole(c, scale) {
    const cycle = c.foot / .72 + c.turned * .25, near = c.standOff, sway = Math.sin(cycle * Math.PI * 2);
    setBody(.02, .05, .1, .05, -.3, sway * .1, scale);
    limbs.forEach((l, i) => {
      const side = i ? -1 : 1, hand = poleGrip(cycle + i * .5), step = poleGrip(cycle + (1 - i) * .5);
      const grip = V(side * (c.radius * .75 + .025 + hand.free * .07), 2.03 + hand.lift, near - .05 - hand.free * .07).multiplyScalar(scale);
      reach(l.arm, l.forearm, l.hand, grip, V(side, -.55, -.35));
      turnHand(l, side, V(-side * .15, .45, 1), V(-side, 0, .1).normalize());
      // Ankles clasp the pole with the knees turned out.
      const ankle = V(side * (c.radius * .8 + .06 + step.free * .06), .7 + step.lift, near - .06 - step.free * .05).multiplyScalar(scale);
      setFoot(i, ankle, .45, V(side * .85, .15, .75), 1);
    });
  }

  // `floor(x, z)` is how far what lies beneath a point of hers is above the seat, in metres.
  function solveRest(c, scale) {
    const rest = RESTS[c.pose], t = c.t, way = c.mirror ? -1 : 1, floor = c.floor ?? (() => 0);
    const place = (part, lift = 0) => {
      const [x, y, z] = part.at;
      return V(x * way, y + lift + (part.low ? floor(x * way, z) : 0), z).multiplyScalar(scale);
    };
    const side = i => c.mirror ? 1 - i : i, pole = ([x, y, z]) => V(x * way, y, z);
    const drop = at(hips).y / scale - rest.hips;
    setBody(drop * t, rest.back * t, rest.lean * t + .35 * Math.sin(Math.PI * t), rest.bend * t, rest.look * t, 0, scale);
    limbs.forEach((l, i) => {
      const foot = rest.feet[side(i)], hand = rest.hands[side(i)], outward = i ? -1 : 1;
      setFoot(i, place(foot, Math.sin(Math.PI * t) * .08), foot.toes * t, pole(foot.knee), t);
      const before = [l.arm, l.forearm, l.hand].map(b => b.quaternion.clone());
      reach(l.arm, l.forearm, l.hand, place(hand), V(outward * .7, -.2, -.8));
      turnHand(l, outward, pole(hand.along), V(0, -1, 0));
      [l.arm, l.forearm, l.hand].forEach((b, n) => b.quaternion.copy(before[n].slerp(b.quaternion.clone(), t)));
      refresh(l.arm);
    });
  }

  function restore() {
    if (!applied) return;
    moved.forEach((bone, i) => bone.quaternion.copy(saved[i]));
    hips.position.copy(savedHip);
    applied = false;
  }
  return {
    get active() { return weight > .01; },
    restore,
    reset() { restore(); weight = 0; },
    // `climb` is null when she is not climbing; her last hold then melts into whatever comes next.
    update(delta, climb, scale) {
      restore();
      clock += delta;
      weight = clamp(weight + (climb ? delta / .13 : -delta / .22));
      if (weight <= .001) return false;
      root.updateMatrixWorld(true);
      moved.forEach((bone, i) => saved[i].copy(bone.quaternion));
      savedHip.copy(hips.position);
      // Once she has settled, her pose is kept rather than worked out again.
      if (climb && !(climb.still && weight >= 1)) {
        if (climb.kind === 'sit') solveRest(climb, scale);
        else if (climb.kind === 'pole') solvePole(climb, scale); else solveEdge(climb, scale);
        moved.forEach((bone, i) => solved[i].copy(bone.quaternion));
        solvedHip.copy(hips.position);
        // Changing hold, such as from a pole to a roof, eases from one to the other.
        const follow = weight >= 1 ? 1 - Math.exp(-delta * 26) : 1;
        moved.forEach((bone, i) => last[i].copy(follow < 1 ? last[i].slerp(solved[i], follow) : solved[i]));
        if (follow < 1) lastHip.lerp(solvedHip, follow); else lastHip.copy(solvedHip);
      }
      const w = weight * weight * (3 - 2 * weight);
      moved.forEach((bone, i) => bone.quaternion.copy(saved[i]).slerp(last[i], w));
      hips.position.copy(savedHip).lerp(lastHip, w);
      if (climb?.kind === 'sit') { // She still breathes.
        refresh(hips);
        rotate(spine[1], pitch(Math.sin(clock * 1.7) * .018 * climb.t));
        // Her body gives with whatever carries her, and her head stays level.
        if (climb.sway) {
          const give = share => pitch(climb.sway.pitch * share * climb.t).multiply(Q().setFromAxisAngle(V(0, 0, 1), climb.sway.roll * share * climb.t));
          rotate(spine[0], give(.6)); rotate(spine[1], give(.4)); rotate(head, give(-.8));
        }
      }
      applied = true;
      root.updateMatrixWorld(true);
      return true;
    },
  };
}
