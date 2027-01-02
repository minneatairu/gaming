// The ways Venus makes herself comfortable on an edge, once she has sat a while: a knee drawn up with an arm over it, both
// knees hugged, a hand on her knee, a shoe seen to, a look back over her shoulder, or leaning back on a hand.
//
// Her thighs are short beside her shins, so with a foot up straight ahead of her she would be folded flat against her own leg.
// She turns along the edge instead, where there is room to stretch it out, and her arms stay outside her legs or over them.
//
// Her feet go on the real surface, so she first slides back far enough to make room for them, and doesn't if there is none.
import { POINTED, ankleBend, createLimbs, ease, swell } from './venus-limbs.js?v=falls-v1';

// `back` is how far behind the edge her hips need to be; `sink`, how far she settles once her thighs are off the surface;
// `turn`, how far she turns along the edge; `out` and `way`, how far off a raised heel stands and in which direction, measured
// from straight over the edge; `time`, the least she stays so and up to how much more.
export const LOUNGES = {
  drape: { back: .40, sink: .05, turn: .88, out: .84, way: 1.15, time: [15, 9], fuss: true },
  recline: { back: .40, sink: .05, turn: .88, out: .86, way: 1.15, time: [14, 8], fuss: true },
  knee: { back: 0, sink: 0, time: [10, 6], fuss: true },
  hug: { back: .64, sink: .12, turn: 1, out: .94, way: 1, time: [14, 8] },
  glance: { back: .64, sink: .12, turn: 1, out: .94, way: 1, time: [8, 4] },
  strap: { back: 0, sink: .06, time: [7, 2] },
};
export const SETTLE = 1.9; // Seconds to get into one, and out of it.
const WAIT = [2.5, 2.5];

export function chooseLounge(random, last, room, fits = () => true) {
  const names = Object.keys(LOUNGES).filter(name => name !== last && LOUNGES[name].back <= room && fits(name));
  return names[Math.floor(random() * names.length)] ?? null;
}

// How far back from the edge the surface runs on, near enough level to sit on: roofs are a little domed, but have no steps.
// 0 if it is too narrow. `heightAt(out, across)` is measured from where she sits.
export function roomBehind(heightAt, edge, deepest = 1) {
  const sides = [-.34, 0, .34];
  let before = sides.map(across => heightAt(edge - .06, across)), room = 0;
  if (before.some(y => !(Math.abs(y) < .16))) return 0;
  for (let back = .12; back <= deepest; back += .06) {
    const now = sides.map(across => heightAt(edge - back, across));
    if (now.some((y, n) => !(Math.abs(y - before[n]) < .035 && Math.abs(y) < .2))) break;
    room = back;
    before = now;
  }
  return Math.max(0, room - .2); // Her seat reaches this far behind her hips.
}

// Whether the surface carries on, level enough, all the way to where a raised foot would go: on her left for `s` 1, her right for -1.
export function roomBeside(heightAt, edge, { back, out = 0, way = 0 }, s) {
  let before = heightAt(edge - back, 0);
  for (let far = 0; far <= out + .02; far += .06) {
    const y = heightAt(edge - back + far * Math.cos(way), s * far * Math.sin(way));
    if (!(Math.abs(y - before) < .035 && Math.abs(y) < .2)) return false;
    before = y;
  }
  return true;
}

export function createVenusLounge(THREE, root, visual, { random = Math.random } = {}) {
  const body = createLimbs(THREE, visual);
  if (!body) return null;
  const { V, Q, limbs, hips, at, about, reach, touch, nod, lean, facing, refresh, fromWorld, toWorld, moveHips, built, meshes, measure } = body;
  const kept = body.keep(), toes = ['toes01l', 'toes01r'].map(body.get);
  if (toes.some(bone => !bone)) return null;
  // Where the tip of her heel is from her ankle, as she was modelled, in the shoes she came in.
  const heel = (() => {
    const { position } = (meshes.shoes ?? meshes.body).geometry.attributes, foot = built(limbs[0].foot);
    let low = Infinity, back = Infinity;
    for (let i = 0; i < position.count; i++) low = Math.min(low, position.getY(i));
    for (let i = 0; i < position.count; i++) if (position.getY(i) < low + .012) back = Math.min(back, position.getZ(i));
    return V(0, low - foot.y, back - foot.z);
  })();
  const ankle = -heel.y, shins = limbs.map(l => Q().setFromRotationMatrix(body.inverse(l.shin).clone().invert()));
  const bend = n => ankleBend(THREE, limbs[n].shin, limbs[n].foot, toes[n], shins[n]).angle;
  const soles = limbs.map(l => Q().setFromRotationMatrix(body.inverse(l.foot).clone().invert()));
  let now = null, last = null, clock = 0, hold = 0, strength = 0, wait = 0, side = 0, leaving = false, hurry = 1, breath = 0;
  const pause = ([least, more]) => least + random() * more;
  wait = pause(WAIT);

  // The roof, from her own middle: how high it is under a point, and how far ahead its edge is.
  function ground(seat) {
    const sat = at(hips), target = fromWorld(seat.target);
    const under = (x, z) => {
      const p = toWorld(V(x, target.y, z)), y = seat.surface(p.x, p.z);
      return Number.isFinite(y) ? fromWorld(V(p.x, y, p.z)).y : -Infinity;
    };
    const level = under(sat.x, sat.z);
    let edge = sat.z;
    while (edge < sat.z + 1 && under(sat.x, edge + .02) > level - .15) edge += .02;
    return { sat, level, edge, under };
  }

  // Bends her leg so that her foot is at `target`, rolling her thigh so that her knee bends the way a knee does.
  function swing({ thigh, shin, foot }, target, pole) {
    const start = at(thigh), a = start.distanceTo(at(shin)), b = at(shin).distanceTo(at(foot)), line = target.clone().sub(start);
    const far = Math.max(Math.abs(a - b) * 1.01 + .02, Math.min((a + b) * .998, line.length()));
    line.normalize();
    const bendWay = pole.clone().addScaledVector(line, -pole.dot(line)).normalize(), along = (a * a - b * b + far * far) / (2 * far);
    const upper = line.clone().multiplyScalar(along).addScaledVector(bendWay, Math.sqrt(Math.max(0, a * a - along * along)));
    body.aim(thigh, at(shin).sub(start), upper.clone());
    const axis = upper.clone().normalize(), flat = v => v.addScaledVector(axis, -v.dot(axis));
    const lower = flat(at(foot).sub(at(shin))), wanted = flat(line.clone().multiplyScalar(far).sub(upper));
    if (lower.length() > .02 && wanted.length() > .02) {
      body.rotate(thigh, Q().setFromAxisAngle(axis, Math.atan2(axis.dot(lower.clone().cross(wanted)), lower.dot(wanted))));
    }
    body.aim(shin, at(foot).sub(at(shin)), line.multiplyScalar(far).sub(upper));
  }

  const UP = V(0, 1, 0);
  function pose(w, t, seat) {
    const { sat, level, edge, under } = ground(seat), s = side ? -1 : 1, i = side, other = 1 - side, spec = LOUNGES[now], { back, sink } = spec;
    // Her legs lead, so that her knees are clear of the roof before she slides back over it.
    // Her hands come up and over on to her knees first, and ride up with them.
    const shift = ease(w, .14, .94), legs = ease(w, .06, .90), arms = ease(w, .04, .60), over = .20 * Math.sin(Math.PI * arms), slow = Math.sin(breath * .9);
    const turn = s * (spec.turn ?? 0) * shift, from = limbs.map(l => at(l.foot));
    // Which way each knee already points, so that she leaves and rejoins her own pose without a snap.
    const bent = limbs.map(l => at(l.shin).sub(at(l.thigh).lerp(at(l.foot), .5)).normalize());
    const slide = back ? Math.max(0, back - (edge - sat.z)) : 0, lip = sat.z - slide * shift + Math.max(back, edge - sat.z);
    const sit = sat.clone();
    if (sink) sit.add(V(0, .035 * Math.sin(Math.PI * shift) - sink * legs + (slide ? under(sat.x, sat.z - slide) - level : 0) * shift, -slide * shift));
    // All of her is turned for as long as she is being posed, so that `ahead` is the way she faces. `square` takes what
    // was measured square to the edge into that.
    const square = v => v.clone().applyAxisAngle(UP, -turn), stood = visual.quaternion.clone();
    visual.quaternion.multiply(Q().setFromAxisAngle(UP, turn));
    visual.updateMatrixWorld(true);
    const was = from.map(square), knees = bent.map(square), seated = square(sit);
    if (sink) moveHips(seated);
    // A foot goes up over the edge and down on to the roof. `aside` is which way, from the way she faces.
    // The place stays put on the roof while she is still sliding and turning toward how she will sit.
    const whole = s * (spec.turn ?? 0), middle = sat.clone().add(V(0, 0, -slide));
    const plant = (n, aside, wide, toe, knee) => {
      const l = limbs[n], spot = square(V(wide + spec.out * Math.sin(aside), 0, spec.out * Math.cos(aside)).applyAxisAngle(UP, whole).add(middle));
      const { x, z } = spot, top = under(x, z), pointing = toe + whole - turn;
      const before = l.foot.getWorldQuaternion(Q()), mine = [l.thigh, l.shin, l.foot], stands = mine.map(b => b.quaternion.clone());
      const set = (share, tip) => {
        const up = Math.sin(Math.PI * share);
        mine.forEach((b, k) => b.quaternion.copy(stands[k])); refresh(l.thigh);
        const shoe = Q().setFromAxisAngle(UP, pointing).multiply(Q().setFromAxisAngle(V(1, 0, 0), -tip));
        const target = was[n].clone().lerp(V(x, top > level - .2 ? top : level, z).sub(heel.clone().applyQuaternion(shoe)), share);
        target.y += .30 * up; target.add(square(V(0, 0, .22 * up)));
        swing(l, target, knees[n].clone().lerp(knee.clone().normalize(), share));
        const turned = before.clone().slerp(facing().multiply(shoe).multiply(soles[n]), share);
        l.foot.quaternion.copy(l.foot.parent.getWorldQuaternion(Q()).invert().multiply(turned));
        refresh(l.foot);
      };
      // With her shin leaning back, she tips her shoe up on to its heel rather than bend her ankle past straight.
      let tip = 0;
      for (let pass = 0; pass < 7; pass++) {
        set(1, tip);
        const over = POINTED - bend(n);
        if (over < .004 && (over > -.004 || !tip)) break;
        tip = Math.min(.9, Math.max(0, tip + over));
      }
      set(legs, tip);
    };
    // The other leg hangs clear of the edge.
    const dangle = (n, x) => {
      const m = n ? -1 : 1, rest = square(V(sit.x + x, level - .42 + ankle * .3, lip + .24 + .012 * slow));
      swing(limbs[n], was[n].clone().lerp(rest, legs), knees[n].clone().lerp(square(V(m * .05, .9, 1).normalize()), legs));
    };
    const knee = n => at(limbs[n].shin);
    // A forearm over a raised knee, the hand hanging from it.
    const overKnee = (n, weight, point, across = 0) => {
      const m = n ? -1 : 1;
      touch(n, point.add(V(0, over, 0)), { wrist: true, hold: 0, along: V(-m * (.3 + across), -.72, .45), palm: V(-m * .2, -.55, -.8), pole: V(m, .1, -.35), weight });
    };
    const onRoof = (n, weight, x, z, out) => {
      const m = n ? -1 : 1, px = seated.x + m * x, pz = seated.z + z, y = under(px, pz);
      touch(n, V(px, (y > level - .2 ? y : level) + .022, pz), { hold: 0, open: 'flat', along: V(m * .55, -.12, out), palm: V(0, -1, 0), pole: V(m * .6, .1, -1), weight });
    };
    // A hand on top of her own leg, `far` of the way to her knee.
    const onThigh = (n, leg, weight, far = .66, high = .098) => {
      const m = n ? -1 : 1, hip = at(limbs[leg].thigh), bone = knee(leg).sub(hip), off = UP.clone().addScaledVector(bone, -bone.y / bone.lengthSq()).normalize();
      const along = bone.clone().normalize().multiplyScalar(.9).add(V(-m * .3, 0, 0));
      touch(n, hip.addScaledVector(bone, far).addScaledVector(off, high + over * .5), { hold: 0, along, palm: off.negate(), pole: V(m, -.35, -.5), weight });
    };
    if (now === 'drape' || now === 'recline') {
      const leaning = now === 'recline';
      plant(i, s * (spec.way - spec.turn), s * .06, s * .10, V(-s * .12, 1, .2));
      dangle(other, s * .20);
      lean((leaning ? -.08 : .06) * shift + .012 * slow * w, (leaning ? -s * .08 : s * .04) * shift, -s * (leaning ? .46 : .40) * shift);
      nod((leaning ? .05 : -.02) * shift, (leaning ? s * .12 : -s * .26) * shift, 0);
      if (leaning) { onRoof(other, arms, .24, -.30, -.75); overKnee(i, arms, knee(i).add(V(s * .02, .135, .075)), -.1); }
      else { overKnee(i, arms, knee(i).add(V(-s * .08, .135, .06)), .2); onThigh(other, other, arms, .62); }
    } else if (now === 'knee') {
      lean(.20 * shift + .012 * slow * w, s * .09 * shift, s * .12 * shift);
      nod(-.08 * shift, s * .2 * shift, -s * .03 * shift);
      onThigh(i, i, arms, .84);
    } else if (now === 'strap') {
      // One ankle up across her other knee, and both hands at its strap.
      const busy = swell(t, SETTLE, SETTLE + .3, hold - .5, hold), tug = Math.sin(t * 7.5) * busy, l = limbs[i], up = Math.sin(Math.PI * legs);
      const rest = at(limbs[other].thigh).lerp(knee(other), .80).add(V(s * .03, .155, .02));
      swing(l, was[i].clone().lerp(rest, legs).add(V(0, .10 * up, .16 * up)), knees[i].clone().lerp(V(s, .25, .35).normalize(), legs));
      lean(.34 * shift, -s * .05 * shift, -s * .08 * shift);
      nod(.34 * shift, -s * .12 * shift, 0);
      // They wait over her lap for it.
      const near = legs ** 2, strap = rest.clone().lerp(at(l.foot), near).add(V(0, .05 + .08 * (1 - near), .01)), shin = V(s, .05, -.15).lerp(knee(i).sub(at(l.foot)).normalize(), near).normalize();
      for (const n of [0, 1]) {
        const m = n ? -1 : 1;
        touch(n, strap.clone().addScaledVector(shin, m * s * .035).add(V(0, .008 * tug * m + over, 0)), { along: V(-m * .5, -.6, .6), palm: V(-m * .6, -.5, -.4), pole: V(m, -.4, -.4), weight: arms });
      }
    } else {
      plant(0, 0, .12, .10, V(.30, 1, .2));
      plant(1, 0, -.12, -.10, V(-.30, 1, .2));
      if (now === 'hug') {
        lean(.10 * shift + .015 * slow * w, 0, 0);
        nod(.22 * shift, -s * .10 * shift, 0);
        // Forearms over her knees, one wrist across the other.
        overKnee(other, arms, knee(0).lerp(knee(1), .5).add(V(-s * .03, .105 + .16 * (1 - legs), .12)), .35);
        overKnee(i, arms, knee(0).lerp(knee(1), .5).add(V(s * .03, .145 + .16 * (1 - legs), .13)), .35);
      } else {
        const look = swell(t, SETTLE * .7, SETTLE + .5, hold - .6, hold + .4) * ease(w, .4, 1);
        lean(.06 * shift, 0, -s * .5 * look);
        nod(.02, -s * .98 * look, s * .05 * look);
        overKnee(i, arms, knee(i).add(V(-s * .05, .14, .07)), .1);
        onRoof(other, arms, .33, -.20, -.2);
      }
    }
    // And back, with her hips holding all of the turn.
    const held = hips.matrixWorld.clone();
    visual.quaternion.copy(stood);
    visual.updateMatrixWorld(true);
    held.premultiply(hips.parent.matrixWorld.clone().invert()).decompose(hips.position, hips.quaternion, V());
    refresh(hips);
  }

  const finish = () => { now = null; strength = 0; leaving = false; wait = pause(WAIT); };
  return {
    get doing() { return now; },
    // Whether her legs are spoken for, so nothing else should start to move them.
    get claims() { return Boolean(now) || wait <= 0; },
    get fussable() { return !now || (strength >= 1 && Boolean(LOUNGES[now].fuss)); },
    restore: () => kept.restore(),
    cancel() { kept.restore(); finish(); },
    play(name, hand = 0) { now = last = name; side = hand; clock = 0; strength = 0; leaving = false; hold = SETTLE + pause(LOUNGES[name].time); hurry = 1; },
    // Call it once everything else has seated her, and `restore` before anything poses her again. `settled` is whether she
    // sits at ease on an edge (`seat`), and `free` whether her legs are still.
    update(delta, { seat = null, settled = false, free = true, urgent = false }) {
      kept.restore();
      if (!seat) { if (now) finish(); return false; }
      breath += delta;
      if (!now) {
        if (!settled) { wait = Math.max(wait, WAIT[0]); return false; }
        wait -= delta;
        if (wait > 0 || !free) return false;
        root.updateMatrixWorld(true);
        measure();
        const { sat, level, edge, under } = ground(seat);
        const height = (z, x) => under(sat.x + x, z) - level, sides = name => [0, 1].filter(n => roomBeside(height, edge, LOUNGES[name], n ? -1 : 1));
        const next = chooseLounge(random, last, roomBehind(height, edge), name => sides(name).length);
        if (!next) { wait = WAIT[0]; return false; }
        const open = sides(next);
        this.play(next, open[Math.floor(random() * open.length)]);
      }
      clock += delta;
      if (!settled || clock > hold) leaving = true;
      if (!settled) hurry = urgent ? 3.4 : 2.2;
      strength = leaving ? strength - delta / SETTLE * hurry : Math.min(1, strength + delta / SETTLE);
      if (strength <= 0) { finish(); return false; }
      kept.save();
      root.updateMatrixWorld(true);
      measure();
      pose(strength, clock, seat);
      root.updateMatrixWorld(true);
      return true;
    },
  };
}
