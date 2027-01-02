// Venus feeling things: walking into a wall, a car or a person, banging her head, a car going by too close.
//
// Two layers. First her body gives way, as a loose spring pushed from whichever side and however hard, so that no two
// knocks look alike. Then, a beat later, she answers it: hands out to save herself, a look at what did it, and a hand to
// where it hurts. The answers are traced from Carnegie Mellon's motion capture library (76_03 fending off, 77_09 ducking,
// 79_73 afraid, 142_12 a sore knee, 120_15 surprised).
// Lengths are in the model's own units (she stands 2.35 tall), in her own frame: x to her left, y up, z ahead of her.
import { createLimbs, ease, swell } from './venus-limbs.js?v=falls-v1';

export const REST = { knock: .55, answer: 2.6, pass: 9 }; // Seconds before she feels, and answers, the next one.
const SPRING = 95, DAMPING = 8.5;

// Where it hurts. `ahead` is how squarely she met it: 1 face on, -1 from behind. `low` is something below her hips.
export function soreSpot({ what, ahead, low = false, speed = 1 }) {
  if (what === 'head') return 'crown';
  if (low) return 'knee';
  if (what === 'person') return ahead > .8 ? 'chest' : 'shoulder';
  if (what === 'vehicle') return ahead > .75 && speed > .8 ? 'chest' : 'hip';
  return ahead > .75 ? (speed > .8 ? 'brow' : 'arm') : ahead < -.6 ? 'hip' : 'shoulder';
}
// How long each answer takes, with her hand there from about .5.
export const ANSWERS = { crown: 2.3, brow: 2.4, chest: 2, shoulder: 2.2, arm: 2, hip: 2, knee: 2.6, pass: 2.4 };

// A weight on a spring, for each way she can sway.
export function createSway() {
  const at = [0, 0], going = [0, 0];
  return {
    at, going,
    push(x, z) { going[0] += x; going[1] += z; },
    stop() { at.fill(0); going.fill(0); },
    get still() { return Math.abs(at[0]) + Math.abs(at[1]) < .002 && Math.abs(going[0]) + Math.abs(going[1]) < .02; },
    step(delta) {
      for (let left = Math.min(delta, .1); left > 1e-6; left -= 1 / 120) {
        const dt = Math.min(left, 1 / 120);
        for (let i = 0; i < 2; i++) { going[i] += (-SPRING * at[i] - DAMPING * going[i]) * dt; at[i] += going[i] * dt; }
      }
    },
  };
}

export function createVenusReact(THREE, root, visual, { random = Math.random } = {}) {
  const body = createLimbs(THREE, visual);
  if (!body) return null;
  const { V, Q, limbs, hips, head, neck, spine, meshes, skeleton, inverse, built, measure, at, place, facing, about, reach, touch, nod, lean, moveHips } = body;
  const { position } = meshes.body.geometry.attributes;
  // The point of her skin furthest out along `out`, near `from`, tied to the bone that carries it.
  const skinAt = (bone, from, out, near) => {
    const p = V(), best = from.clone(), dir = out.clone().normalize();
    let far = -Infinity;
    for (let i = 0; i < position.count; i++) {
      p.fromBufferAttribute(position, i).sub(from);
      const along = p.dot(dir), off = p.lengthSq() - along * along;
      if (off < near * near && along > far && along < .3) { far = along; best.copy(p).add(from); }
    }
    const into = inverse(bone);
    return { bone, point: best.clone().applyMatrix4(into), outside: best.clone().addScaledVector(dir, .1).applyMatrix4(into) };
  };
  const headAt = built(head), frame = new THREE.Box3().setFromBufferAttribute(meshes.glasses.geometry.attributes.position);
  const spots = [1, -1].map((s, i) => {
    const l = limbs[i], arm = built(l.arm), elbow = built(l.forearm), wrist = built(l.hand), thigh = built(l.thigh), knee = built(l.shin);
    return {
      shoulder: skinAt(l.arm, arm.clone().lerp(elbow, .3), V(s * .7, .5, .5), .03),
      arm: skinAt(l.forearm, elbow.clone().lerp(wrist, .35), V(s * .3, .4, 1), .03),
      hip: skinAt(l.thigh, thigh.clone().add(V(0, -.02, 0)), V(s, 0, .25), .03),
      knee: skinAt(l.shin, knee.clone().add(V(0, .01, 0)), V(0, 0, 1), .025),
      brow: skinAt(head, V(headAt.x + s * .04, frame.max.y + .035, headAt.z), V(s * .2, .1, 1), .02),
      crown: skinAt(head, V(headAt.x + s * .03, frame.max.y + .1, headAt.z), V(s * .7, .1, .8), .02),
      chest: skinAt(spine[2], V(headAt.x - s * .01, built(neck).y - .1, headAt.z), V(0, .1, 1), .025),
    };
  });
  const kept = body.keep();
  const sway = createSway();
  const other = { shoulder: 1, arm: 1 }; // These are reached by the hand on the far side.
  let now = null, clock = 0, side = 0, toward = V(), strength = 0, leaving = false, knocked = 0, answered = 0, passed = 0, spin = 0;

  // The flat of a hand laid on a sore place, rubbing it.
  function rub(spot, t, [a, b, c, d], w, { along, pole, hand = other[spot] ? 1 - side : side, far = .016 }) {
    const mark = spots[side][spot], point = place(mark), out = place({ bone: mark.bone, point: mark.outside }).sub(point).normalize();
    const s = hand ? -1 : 1, stroke = Math.sin((t - b) * 8.5) * swell(t, b, b + .15, c - .15, c);
    const way = along(s).normalize();
    touch(hand, point.addScaledVector(out, .012).addScaledVector(way, stroke * far), { along: way, palm: out.negate(), pole: pole(s), open: 'flat', hold: 0, weight: swell(t, a, b, c, d) * w });
  }
  // Both palms up against what she has met.
  function brace(w, { up = -.02, out = .36, wide = .17, toe = .25, turn = 1 } = {}) {
    if (w < .001) return;
    const chest = at(spine[2]), way = V(toward.x * turn, 0, toward.z);
    way.z = Math.max(way.z, .35); way.normalize();
    limbs.forEach((l, i) => {
      const s = i ? -1 : 1, mark = chest.clone().addScaledVector(way, out).add(V(s * wide * way.z, up, -s * wide * way.x));
      touch(i, mark, { along: V(-s * toe, .95, .1), palm: way, pole: V(s * .8, -.8, -.2), open: 'flat', hold: 0, weight: w });
    });
  }
  // Her eyes go to what did it, as far round as her neck allows.
  const glance = (amount, down = 0, tilt = 0) => nod(down * amount, Math.max(-1, Math.min(1, Math.atan2(toward.x, toward.z))) * amount, tilt * amount);

  const answers = {
    crown(t, w) {
      const on = swell(t, .12, .5, 1.5, 2.2) * w, s = side ? -1 : 1;
      // She shrinks from it, then feels her head and looks up at what she hit.
      lean(.16 * swell(t, 0, .14, .5, 1) * w, 0, 0);
      nod((.26 * swell(t, 0, .12, .55, 1) - .3 * swell(t, 1, 1.3, 1.7, 2.1)) * w, 0, -s * .1 * on);
      rub('crown', t, [.1, .42, 1.55, 2.2], w, { along: () => V(-s * .35, .9, -.2), pole: () => V(s, -.35, .15) });
    },
    brow(t, w) {
      const s = side ? -1 : 1;
      brace(swell(t, .02, .16, .34, .6) * w);
      lean(.12 * swell(t, .4, .8, 1.5, 2.2) * w, 0, 0);
      nod(.24 * swell(t, .35, .7, 1.45, 1.9) * w, 0, -s * .08 * swell(t, .5, .8, 1.5, 2.1) * w);
      rub('brow', t, [.34, .74, 1.65, 2.3], w, { along: () => V(-s * .75, .6, .05), pole: () => V(s * .8, -.75, .15), far: .012 });
    },
    chest(t, w) {
      const s = side ? -1 : 1;
      brace(swell(t, .02, .16, .4, .7) * w);
      glance(.5 * swell(t, .3, .6, 1.2, 1.7) * w, .1, 0);
      rub('chest', t, [.4, .76, 1.35, 1.95], w, { along: () => V(-s * .8, .45, .1), pole: () => V(s * .9, -.6, -.05), far: .004 });
    },
    shoulder(t, w) {
      const s = side ? -1 : 1;
      lean(.04 * swell(t, .2, .5, 1.4, 2) * w, 0, s * .12 * swell(t, .2, .6, 1.3, 1.9) * w);
      glance(.75 * swell(t, .12, .34, .95, 1.35) * w, 0, -.06);
      nod(.08 * swell(t, 1, 1.3, 1.5, 2) * w, s * .2 * swell(t, 1, 1.3, 1.5, 2) * w, 0);
      rub('shoulder', t, [.18, .6, 1.6, 2.15], w, { along: h => V(-h * .75, .6, .1), pole: h => V(h * .35, -.9, .5) });
    },
    arm(t, w) {
      const i = side, s = i ? -1 : 1, hold = swell(t, .2, .55, 1.4, 1.95) * w, chest = at(spine[2]);
      brace(swell(t, .02, .14, .26, .45) * w);
      nod(.28 * swell(t, .3, .65, 1.3, 1.8) * w, s * .18 * hold, 0);
      touch(i, V(chest.x - s * .02, chest.y - .2, chest.z + .32), { along: V(-s * .8, .1, .5), palm: V(-s * .1, -.9, -.4), pole: V(s * .9, -.8, -.3), hold: 0, weight: hold });
      rub('arm', t, [.28, .62, 1.42, 1.95], w, { along: h => V(-h * .7, .1, .6), pole: h => V(h * .9, -.8, -.1), far: .03 });
    },
    hip(t, w) {
      const s = side ? -1 : 1;
      glance(.7 * swell(t, .1, .32, .8, 1.2) * w, .15, 0);
      lean(.05 * swell(t, .2, .5, 1.3, 1.9) * w, s * .09 * swell(t, .2, .5, 1.3, 1.9) * w, 0);
      nod(.16 * swell(t, .9, 1.15, 1.4, 1.85) * w, s * .3 * swell(t, .9, 1.15, 1.4, 1.85) * w, 0);
      rub('hip', t, [.14, .5, 1.45, 1.95], w, { along: h => V(-h * .1, -.85, .5), pole: h => V(h * .8, .1, -.9), far: .028 });
    },
    // She folds over the sore knee and holds it, her weight on the other leg.
    knee(t, w) {
      const i = side, s = i ? -1 : 1, on = swell(t, .08, .55, 1.7, 2.5) * w, l = limbs[i], stand = limbs[1 - i];
      const planted = limbs.map(x => at(x.foot)), soles = limbs.map(x => x.foot.getWorldQuaternion(Q())), hip = at(hips);
      hip.x += (planted[1 - i].x - hip.x) * .45 * on; hip.y -= .12 * on; hip.z -= .06 * on;
      moveHips(hip);
      reach(stand.thigh, stand.shin, stand.foot, planted[1 - i], V(-s * .1, 0, 1));
      reach(l.thigh, l.shin, l.foot, planted[i].add(V(0, .05 * on, -.03 * on)), V(s * .1, .1, 1));
      limbs.forEach((x, n) => { x.foot.quaternion.copy(x.foot.parent.getWorldQuaternion(Q()).invert().multiply(soles[n])); body.refresh(x.foot); });
      about(hips, 1, 0, 0, .3 * on);
      lean(.55 * on, s * .06 * on, 0);
      nod(-.2 * on, s * .1 * on, -s * .06 * on);
      rub('knee', t, [.14, .58, 1.65, 2.35], w, { along: h => V(-h * .35, -.9, .2), pole: h => V(h * .9, .1, -.4), hand: i, far: .022 });
      const thigh = at(stand.thigh).lerp(at(stand.shin), .62).add(V(-s * .01, .05, .07));
      touch(1 - i, thigh, { along: V(s * .2, -.5, .8), palm: V(0, -.9, -.3), pole: V(-s, .1, -.5), open: 'flat', hold: 0, weight: swell(t, .2, .62, 1.65, 2.4) * w });
    },
    // A car all but takes her with it: away from it with her arms up, then a hand to her heart, staring after it.
    pass(t, w) {
      const i = side, s = i ? -1 : 1;
      const up = swell(t, 0, .2, .5, .85) * w;
      lean(.12 * up, 0, 0);
      nod(.16 * up, 0, 0);
      brace(up, { up: .12, out: .24, wide: .13, toe: .1, turn: .15 });
      glance(.85 * swell(t, .55, .8, 1.6, 2.2) * w);
      rub('chest', t, [.6, .95, 1.75, 2.35], w, { along: () => V(-s * .8, .45, .1), pole: () => V(s * .9, -.6, -.05), far: .003 });
    },
  };

  function stop() { now = null; leaving = false; strength = 0; }
  const restore = () => kept.restore();
  return {
    restore,
    get doing() { return now; },
    get active() { return Boolean(now) || !sway.still; },
    play(name, hand = 0, from = V(0, 0, 1)) { now = name; side = hand; clock = 0; strength = 1; leaving = false; toward.copy(from); },
    cancel() { restore(); stop(); sway.stop(); spin = 0; },
    // Something has met her. `way` points from her toward it, in the world; `speed` is 1 at a run.
    // Returns where it hurts if she means to do something about it, 'knock' if she only gives way, or null if it was nothing.
    hit({ what, way, speed = .5, low = false }, { able = true } = {}) {
      const force = Math.min(1.3, speed);
      if (force < .12 || (what === 'pass' ? passed : knocked) > 0) return null;
      const local = way.clone().applyQuaternion(facing().invert());
      local.y = 0;
      if (local.lengthSq() < 1e-6) local.set(0, 0, 1);
      local.normalize();
      // Her hips stop and her shoulders go on, toward it; from someone else's shove or a near miss, away.
      const give = (what === 'person' || what === 'pass' ? -1 : 1) * (1.1 + 2.6 * force) * (.85 + random() * .3);
      sway.push(what === 'head' ? 0 : local.x * give, what === 'head' ? 2.2 : local.z * give);
      spin = local.x * force * (random() < .5 ? .8 : 1.1);
      knocked = REST.knock;
      if (what === 'pass') passed = REST.pass;
      const worth = what === 'head' || what === 'pass' || speed > .6 || random() < .35 + speed * .8;
      if (!able || now || answered > 0 || !worth) return 'knock';
      const spot = what === 'pass' ? 'pass' : soreSpot({ what, ahead: local.z, low, speed });
      now = spot; clock = 0; strength = 1; leaving = false; toward.copy(local);
      side = Math.abs(local.x) > .2 && spot !== 'crown' ? Number(local.x < 0) : Number(random() < .6);
      answered = REST.answer + ANSWERS[spot];
      return spot;
    },
    // Call it after everything else has posed her, and `restore` before anything poses her again.
    // `able` is whether her hands are her own. At a run (`pace`, in street units a second) she shakes it off, and she
    // only bends to her knee standing still; but she gets a moment to come to a stop first.
    update(delta, { able = true, pace = 0 } = {}) {
      restore();
      knocked = Math.max(0, knocked - delta); answered = Math.max(0, answered - delta); passed = Math.max(0, passed - delta);
      sway.step(delta);
      spin *= Math.exp(-5 * delta);
      if (now) {
        clock += delta;
        if (!able || (clock > .3 && pace > (now === 'knee' ? .4 : 2.4))) leaving = true;
        if (leaving) strength = Math.max(0, strength - delta * 4.5);
        if (clock >= ANSWERS[now] || strength <= 0) stop();
      }
      if (!now && sway.still) { sway.stop(); return false; }
      kept.save();
      root.updateMatrixWorld(true);
      measure();
      const [x, z] = sway.at, [vx, vz] = sway.going;
      lean(z * 1.5, x * 1.2, spin * .5 * Math.min(1, Math.hypot(x, z) * 8));
      nod(-vz * .035 + z * .4, 0, vx * .03); // Her head is the last to hear of it.
      limbs.forEach((l, i) => {
        const s = i ? -1 : 1, fling = Math.min(.5, Math.hypot(x, z) * 1.6);
        about(l.arm, 0, 0, 1, s * fling * .6);
        about(l.arm, 1, 0, 0, -z * 1.4);
        about(l.forearm, 1, 0, 0, -fling * .9);
      });
      if (now) answers[now](clock, ease(strength));
      root.updateMatrixWorld(true);
      return true;
    },
  };
}
