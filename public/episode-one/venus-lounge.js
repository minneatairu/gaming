// The ways Venus makes herself comfortable on an edge, once she has sat a while: a knee drawn up with an arm over it, both
// knees hugged, a hand on her knee, her shoes seen to, a look back over her shoulder, or leaning back on a hand.
//
// Her feet go on the real surface, so she first slides back far enough to make room for them, and doesn't if there is none.
import { POINTED, ankleBend, createLimbs, ease, swell } from './venus-limbs.js?v=ankles-v1';

// `back` is how far behind the edge her hips need to be; `sink`, how far she settles once her thighs are off the surface; `time`, the least she stays so and up to how much more.
export const LOUNGES = {
  drape: { back: .39, sink: .05, ahead: .43, time: [9, 7], fuss: true },
  recline: { back: .39, sink: .05, ahead: .43, time: [8, 6], fuss: true },
  knee: { back: 0, sink: 0, time: [7, 5], fuss: true },
  hug: { back: .64, sink: .15, ahead: .64, time: [8, 6] },
  glance: { back: .64, sink: .15, ahead: .64, time: [5, 3] },
  strap: { back: .64, sink: .15, ahead: .64, time: [4.5, 1.5] },
};
export const SETTLE = 1.5; // Seconds to get into one, and out of it.
const WAIT = [4, 5];

export function chooseLounge(random, last, room) {
  const names = Object.keys(LOUNGES).filter(name => name !== last && LOUNGES[name].back <= room);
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

  function pose(w, t, seat) {
    const { sat, level, edge, under } = ground(seat), s = side ? -1 : 1, i = side, other = 1 - side, { back, sink, ahead } = LOUNGES[now];
    const shift = ease(w, 0, .62), legs = ease(w, .22, .92), arms = ease(w, .45, 1), slow = Math.sin(breath * .9);
    const slide = back ? Math.max(0, back - (edge - sat.z)) : 0, was = limbs.map(l => at(l.foot));
    // Which way each knee already points, so that she leaves and rejoins her own pose without a snap.
    const bent = limbs.map(l => at(l.shin).sub(at(l.thigh).lerp(at(l.foot), .5)).normalize());
    if (back) moveHips(sat.clone().add(V(0, .035 * Math.sin(Math.PI * shift) - sink * legs + (slide ? under(sat.x, sat.z - slide) - level : 0) * shift, -slide * shift)));
    const seated = at(hips), lip = seated.z + Math.max(back, edge - sat.z);
    // A foot goes up over the edge and down on to the roof.
    const plant = (n, x, z, turn, knee) => {
      const l = limbs[n], m = n ? -1 : 1, top = under(seated.x + x + heel.z * Math.sin(turn), z + heel.z), up = Math.sin(Math.PI * legs);
      const from = was[n], way = bent[n].clone().lerp(knee.normalize(), legs), before = l.foot.getWorldQuaternion(Q());
      // With her shin leaning back, she tips her shoe up on to its heel rather than bend her ankle past straight.
      for (let pass = 0, tip = 0; pass < 7; pass++) {
        const shoe = Q().setFromAxisAngle(V(0, 1, 0), turn).multiply(Q().setFromAxisAngle(V(1, 0, 0), -tip));
        const target = from.clone().lerp(V(seated.x + x, (top > level - .2 ? top : level), z + heel.z).sub(heel.clone().applyQuaternion(shoe)), legs);
        target.y += .30 * up; target.z += .22 * up;
        reach(l.thigh, l.shin, l.foot, target, way);
        const turned = before.clone().slerp(facing().multiply(shoe).multiply(soles[n]), legs);
        l.foot.quaternion.copy(l.foot.parent.getWorldQuaternion(Q()).invert().multiply(turned));
        refresh(l.foot);
        const over = POINTED - bend(n);
        if (over < .004 && (over > -.004 || !tip)) break;
        tip = Math.min(.9, Math.max(0, tip + over));
      }
    };
    // The other leg hangs clear of the edge.
    const dangle = (n, x) => {
      const l = limbs[n], m = n ? -1 : 1;
      const rest = V(seated.x + x, level - .42 + ankle * .3, lip + .24 + .012 * slow);
      reach(l.thigh, l.shin, l.foot, was[n].lerp(rest, legs), bent[n].lerp(V(m * .05, .9, 1).normalize(), legs));
    };
    const knee = n => at(limbs[n].shin);
    // A wrist over a raised knee, the hand hanging from it.
    const overKnee = (n, weight, point, across = 0) => {
      const m = n ? -1 : 1;
      touch(n, point, { wrist: true, hold: 0, along: V(-m * (.25 + across), -.72, .5), palm: V(-m * .2, -.55, -.8), pole: V(m, -.6, -.15), weight });
    };
    const onRoof = (n, weight, x, z, out) => {
      const m = n ? -1 : 1, px = seated.x + m * x, pz = seated.z + z;
      const y = under(px, pz);
      touch(n, V(px, (y > level - .2 ? y : level) + .022, pz), { hold: 0, open: 'flat', along: V(m * .55, -.12, out), palm: V(0, -1, 0), pole: V(m * .6, .1, -1), weight });
    };
    const onThigh = (n, leg, weight, far = .66) => {
      const m = n ? -1 : 1, mark = at(limbs[leg].thigh).lerp(knee(leg), far).add(V(0, .098, .01));
      touch(n, mark, { hold: 0, along: V(-m * .35, -.18, .9), palm: V(-m * .1, -1, -.15), pole: V(m, -.35, -.5), weight });
    };
    if (now === 'drape' || now === 'recline') {
      const leaning = now === 'recline';
      about(hips, 0, 1, 0, s * .24 * shift);
      plant(i, s * .24, seated.z + ahead, s * .30, V(s * .16, 1, .35));
      dangle(other, -s * .11);
      lean((leaning ? -.16 : .02) * shift + .012 * slow * w, (leaning ? -s * .12 : s * .07) * shift, (leaning ? -s * .22 : s * .10) * shift);
      nod((leaning ? .05 : -.05) * shift, (leaning ? s * .18 : -s * .22) * shift, 0);
      if (leaning) { onRoof(other, arms, .26, -.34, -.75); onThigh(i, other, arms, .5); }
      else { overKnee(i, arms, knee(i).add(V(-s * .04, .075, .11))); onThigh(other, other, arms, .62); }
    } else if (now === 'knee') {
      lean(.20 * shift + .012 * slow * w, s * .09 * shift, s * .12 * shift);
      nod(-.08 * shift, s * .2 * shift, -s * .03 * shift);
      onThigh(i, i, arms, .84);
    } else {
      const looking = now === 'glance', fixing = now === 'strap';
      plant(0, .12, seated.z + ahead, .10, V(.22, 1, .3));
      plant(1, -.12, seated.z + ahead, -.10, V(-.22, 1, .3));
      if (now === 'hug') {
        lean(.42 * shift + .015 * slow * w, 0, 0);
        nod(.20 * shift, -s * .05 * shift, 0);
        const between = knee(0).lerp(knee(1), .5);
        overKnee(other, arms, between.clone().add(V(s * .01, .055, .09)), .35);
        overKnee(i, arms, between.add(V(-s * .01, .095, .11)), .35);
      } else if (looking) {
        const turn = swell(t, SETTLE * .7, SETTLE + .5, hold - .6, hold + .4) * ease(w, .4, 1);
        lean(.24 * shift, 0, -s * .66 * turn);
        nod(.02, -s * .98 * turn, s * .05 * turn);
        overKnee(i, arms, knee(i).add(V(-s * .06, .085, .08)), .2);
        onRoof(other, arms, .30, -.02, .6);
      } else if (fixing) {
        const busy = swell(t, SETTLE, SETTLE + .3, hold - .5, hold), tug = Math.sin(t * 7.5) * busy;
        lean(.66 * shift, -s * .08 * shift, 0);
        nod(.30 * shift, s * .10 * shift, 0);
        // Both hands at the strap across her ankle.
        const strap = at(limbs[i].foot).add(V(0, .035, .055));
        for (const n of [0, 1]) { const m = n ? -1 : 1; touch(n, strap.clone().add(V(m * (.03 + .010 * tug), .006 * tug * m, 0)), { along: V(-m * .35, -.75, .45), palm: V(-m * .7, -.35, -.5), pole: V(m, -.1, -.3), weight: arms }); }
      }
    }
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
        const next = chooseLounge(random, last, roomBehind((z, x) => under(sat.x + x, z) - level, edge));
        if (!next) { wait = WAIT[0]; return false; }
        this.play(next, Number(random() < .5));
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
