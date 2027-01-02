// The three dancers as a company. They dance on their own floor until Venus comes close, then shuffle out into
// a ring about her: they go some of the way round, stop for a phrase of legwork facing her, and go on. When she
// leaves they dance back to their places. Positions are in street metres and a heading of 0 looks along +z.
import { PHRASE, TEMPO, createSet, danceAt, stepBetween } from './home-dance.js?v=legwork-v5';

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const mix = (a, b, t) => a + (b - a) * t;
const ease = t => { const u = clamp(t, 0, 1); return u * u * (3 - 2 * u); };
const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));

export const RING = { radius: 2.8, wide: 3.4, room: 0.8, near: 3.7, far: 5, step: Math.PI / 3 };
const SPEED = 1.15, TURN = 2.6, OWN = 1.5, HERS = 1.75, LIFT = 0.1, BEAT = 60 / TEMPO;

/** How her body goes while she shuffles along, one foot to each half beat. */
export function shuffleAt(beat) {
  const swing = Math.sin(Math.PI * 2 * beat), pulse = 0.5 + 0.5 * Math.cos(Math.PI * 4 * beat);
  return {
    hips: { x: -swing * 0.05, y: -0.13 - pulse * 0.04, z: -0.02, yaw: swing * 0.14, roll: swing * 0.13, pitch: 0.07 },
    chest: { yaw: -swing * 0.16, roll: -swing * 0.08, pitch: 0.16 + pulse * 0.08 },
    head: { yaw: -swing * 0.05, roll: swing * 0.05, pitch: 0.04 + pulse * 0.1 },
  };
}
const blend = (a, b, t) => Object.fromEntries(Object.keys(a).map(part => [part, Object.fromEntries(Object.keys(a[part]).map(key => [key, mix(a[part][key], b[part][key], t)]))]));

/**
 * `stage` is their floor: `{ x, z, room, facing, spots }`. `stance` is where a foot rests, out from her middle and ahead.
 * After each `update`, every one of `dancers` has `x`, `z`, `heading` and the `pose` to lay on her.
 */
export function createCompany({ stage, stance = { x: 0.2, z: 0 } }) {
  const centre = { x: stage.x, z: stage.z }, floor = { x: stage.x, z: stage.z, room: stage.room };
  const set = createSet(); // What they dance, all together.
  let ringed = false, following = false, base = 0, gone = 0, radius = RING.radius, phrase = null, dancers = [], cell = null;
  const spot = ([left, ahead]) => ({ x: stage.x + left * Math.cos(stage.facing) + ahead * Math.sin(stage.facing), z: stage.z - left * Math.sin(stage.facing) + ahead * Math.cos(stage.facing) });
  const homeFoot = (one, n) => {
    const s = Math.sin(one.heading), c = Math.cos(one.heading), out = n ? -stance.x : stance.x;
    return { x: one.x - c * out + s * stance.z, z: one.z + s * out + c * stance.z, heading: one.heading };
  };
  // Where a foot is on the floor as she dances, so that she walks off from there.
  const standing = (one, n) => {
    if (!one.pose) return homeFoot(one, n);
    const foot = one.pose.feet[n], out = foot.x + (n ? -stance.x : stance.x), ahead = foot.z + stance.z, s = Math.sin(one.heading), c = Math.cos(one.heading);
    return { x: one.x - c * out + s * ahead, z: one.z + s * out + c * ahead, heading: one.heading - foot.yaw };
  };
  // What she was doing with her feet passes into what she does now.
  function carried(one, feet, beat) {
    const t = one.before ? (beat - one.before.beat) / (one.moving ? 0.5 : 0.75) : 1;
    if (t >= 1 || t < 0) { one.before = null; return feet; }
    if (!one.moving) return stepBetween(one.before.feet, feet, t);
    return feet.map((foot, n) => { const was = one.before.feet[n], left = 1 - ease(t); return { ...foot, y: foot.y + was.y * left, pitch: foot.pitch + was.pitch * left }; });
  }
  function reset() {
    set.reset();
    ringed = following = false;
    phrase = cell = null;
    gone = 0;
    radius = RING.radius;
    Object.assign(centre, { x: stage.x, z: stage.z });
    Object.assign(floor, { x: stage.x, z: stage.z, room: stage.room });
    dancers = stage.spots.map((at, place) => ({ ...spot(at), place, at: place, heading: stage.facing, vx: 0, vz: 0, moving: false, resting: true, shuffle: 0, glance: 0, feet: [null, null], before: null, pose: null }));
  }
  // Out to the sides she finds them on, so nobody crosses another or her.
  function surround(venus) {
    ringed = true;
    Object.assign(centre, { x: venus.x, z: venus.z });
    base = Math.atan2(stage.x - venus.x, stage.z - venus.z);
    gone = 0;
    for (const one of dancers) one.angle = base + wrap(Math.atan2(one.x - venus.x, one.z - venus.z) - base);
    [...dancers].sort((a, b) => a.angle - b.angle).forEach((one, n) => { one.slot = (n - 1) * Math.PI * 2 / 3; });
  }
  // Each to whichever of their places makes the shortest way home for all three.
  function disband() {
    ringed = false;
    const ways = [[0, 1, 2], [0, 2, 1], [1, 0, 2], [1, 2, 0], [2, 0, 1], [2, 1, 0]], spots = stage.spots.map(spot);
    const length = way => way.reduce((sum, to, n) => sum + Math.hypot(spots[to].x - dancers[n].x, spots[to].z - dancers[n].z) ** 2, 0);
    ways.reduce((a, b) => (length(b) < length(a) ? b : a)).forEach((to, n) => { dancers[n].at = to; });
  }
  function goal(one, beat, venus) {
    if (!ringed) return { ...spot(stage.spots[one.at]), heading: stage.facing };
    const was = one.angle;
    one.angle = was + wrap(Math.atan2(one.x - centre.x, one.z - centre.z) - was);
    const to = one.angle + clamp(base + one.slot + gone - one.angle, -0.5, 0.5);
    return { x: centre.x + Math.sin(to) * radius, z: centre.z + Math.cos(to) * radius, heading: Math.atan2(venus.x - one.x, venus.z - one.z) };
  }
  function travel(one, beat, delta, venus) {
    const to = goal(one, beat, venus), dx = to.x - one.x, dz = to.z - one.z, off = Math.hypot(dx, dz), turn = wrap(to.heading - one.heading);
    const beside = Math.hypot(one.x - venus.x, one.z - venus.z);
    if (one.resting && off < 0.35 && Math.abs(turn) < (ringed ? 0.4 : 0.02) && beside > HERS - 0.3) return;
    one.resting = false;
    if (!one.moving) return; // She sets off on the beat, when her feet are under her.
    const quick = off ? Math.min(SPEED, off * 4) / off : 0;
    let vx = dx * quick, vz = dz * quick;
    const shy = (other, room) => {
      const ax = one.x - other.x, az = one.z - other.z, gap = Math.hypot(ax, az) || 1e-3;
      if (gap < room) { vx += ax / gap * (room - gap) * 4; vz += az / gap * (room - gap) * 4; }
    };
    shy(venus, HERS);
    for (const other of dancers) if (other !== one) shy(other, OWN);
    const most = Math.hypot(vx, vz) / (SPEED * 1.25), rate = 1 - Math.exp(-delta * 6);
    if (most > 1) { vx /= most; vz /= most; }
    one.vx += (vx - one.vx) * rate; one.vz += (vz - one.vz) * rate;
    one.x += one.vx * delta; one.z += one.vz * delta;
    one.heading += clamp(turn * 6, -TURN, TURN) * delta;
    if (off < 0.03 && Math.hypot(one.vx, one.vz) < 0.08 && Math.abs(turn) < 0.015) { one.resting = true; one.vx = one.vz = 0; one.heading += turn; }
  }
  // Each foot is set down where she will be standing and stays just there until it is picked up again.
  function tread(one, beat) {
    return one.feet.map((foot, n) => {
      const u = ((beat + n * 0.5) % 1) * 2, lifted = u < 1;
      if (lifted) {
        if (!foot.from) foot.from = { x: foot.x, z: foot.z, heading: foot.heading };
        const to = homeFoot(one, n), ahead = ((1 - u) * 0.5 + 0.25) * BEAT, t = ease(u);
        foot.x = mix(foot.from.x, to.x + one.vx * ahead, t); foot.z = mix(foot.from.z, to.z + one.vz * ahead, t);
        foot.heading = foot.from.heading + wrap(to.heading - foot.from.heading) * t;
      } else foot.from = null;
      const dx = foot.x - one.x, dz = foot.z - one.z, s = Math.sin(one.heading), c = Math.cos(one.heading);
      return { x: dz * s - dx * c - (n ? -stance.x : stance.x), y: lifted ? LIFT * Math.sin(Math.PI * u) : 0, z: dx * s + dz * c - stance.z, pitch: lifted ? 0.3 * Math.sin(Math.PI * u) : 0, yaw: -wrap(foot.heading - one.heading) };
    });
  }
  const gathered = one => one.resting && one.feet.every((foot, n) => { const at = homeFoot(one, n); return Math.hypot(at.x - foot.x, at.z - foot.z) < 0.01; });
  reset();
  return {
    get dancers() { return dancers; },
    /** Whether Venus stands in the ring, and where its middle is. */
    get ringed() { return ringed; },
    centre, floor, reset, set,
    update(beat, delta, venus, { calm = false, wide = false } = {}) {
      radius = wide ? RING.wide : RING.radius; // Room for the camera when Venus dances.
      const away = Math.hypot(venus.x - stage.x, venus.z - stage.z);
      if (!ringed && !calm && away < RING.near) surround(venus);
      else if (ringed && (calm || away > RING.far)) disband();
      if (ringed) {
        // The ring comes along with her, but not for every small step.
        const off = Math.hypot(venus.x - centre.x, venus.z - centre.z);
        following = off > (following ? 0.08 : 0.5);
        if (following) { const t = 1 - Math.exp(-delta * 3); centre.x += (venus.x - centre.x) * t; centre.z += (venus.z - centre.z) * t; }
        const now = Math.floor(beat / PHRASE);
        if (phrase !== null && now !== phrase && now % 2) gone += RING.step;
        phrase = now;
      } else phrase = null;
      // Whoever walks by goes round all of it, and is given time to.
      const to = ringed ? { ...centre, room: radius + RING.room } : stage, gap = Math.hypot(to.x - floor.x, to.z - floor.z), by = gap ? Math.min(1, 1.4 * delta / gap) : 0;
      floor.x += (to.x - floor.x) * by; floor.z += (to.z - floor.z) * by;
      floor.room += clamp(to.room - floor.room, -0.5 * delta, 0.5 * delta);
      const on = Math.floor(beat * 2), fresh = on !== cell;
      cell = on;
      for (const one of dancers) {
        travel(one, beat, delta, venus);
        if (fresh) {
          if (!one.moving && !one.resting) { one.moving = true; one.feet = [0, 1].map(n => standing(one, n)); one.before = one.pose && { feet: one.pose.feet, beat }; }
          else if (one.moving && gathered(one)) { one.moving = false; one.before = { feet: one.pose.feet, beat }; }
        }
        one.shuffle = clamp(one.shuffle + (one.moving ? 1 : -1) * delta * 3, 0, 1);
        const { feet, ...body } = danceAt(beat, { calm, set });
        if (!ringed && !one.moving && one.resting) one.heading = stage.facing;
        one.pose = { ...(one.shuffle ? blend(body, shuffleAt(beat), ease(one.shuffle)) : body), feet: carried(one, one.moving ? tread(one, beat) : feet, beat) };
        // Her eyes are on Venus.
        const look = ringed ? clamp(-wrap(Math.atan2(venus.x - one.x, venus.z - one.z) - one.heading), -0.8, 0.8) : 0;
        one.glance += (look - one.glance) * (1 - Math.exp(-delta * 4));
        one.pose.head = { ...one.pose.head, yaw: one.pose.head.yaw + one.glance * 0.8 };
      }
    },
  };
}

// How the camera takes the ring: low behind Venus's shoulder, from inside it, so the dancers sweep past beyond her.
// Once she dances it drops back and down to knee height, looking up at her from the floor with her feet in view, and turns faster.
const WATCH = { distance: 1.9, elevation: 0.0, side: 0.86, lens: 48, focus: 1.5, turn: 0.2 };
const DANCE = { distance: 2.6, elevation: -0.17, side: 0.3, lens: 66, focus: 0.75, turn: 0.34 };
const ROOM = 0.43; // The least it sees to either side as she dances, for each metre it stands away: an upright phone takes a wider lens.
/** The shot at a moment: `dancing` goes from 0 to 1 and `aspect` is the screen's. It rises and sinks slowly and passes from shoulder to shoulder. */
export function shotAt(time, dancing = 0, aspect = 16 / 9) {
  const wide = Math.atan(ROOM / aspect) * 360 / Math.PI, dance = wide > DANCE.lens ? { ...DANCE, lens: wide, side: 0 } : DANCE;
  const shot = Object.fromEntries(Object.keys(WATCH).map(key => [key, mix(WATCH[key], dance[key], ease(dancing))]));
  shot.elevation += Math.sin(time * 0.37) * mix(0.09, 0.035, ease(dancing));
  shot.distance *= 1 + Math.sin(time * 0.29 + 1) * 0.08;
  shot.side *= Math.tanh(Math.cos(time * 0.19) * 5);
  return shot;
}

// Whoever films is in the dance too. The camera has a weight of its own: it is carried along by the dancer's hips
// and the bounce of her knees, a breath behind her, leans as she leans, and comes in on every kick.
const CARRY = { aside: 0, ahead: 0, lift: 0, roll: 0, swing: 0, push: 0 };
const PULL = 120, HOLD = 17;
export function createOperator() {
  const now = { ...CARRY }, speed = { ...CARRY };
  return {
    reset() { Object.assign(now, CARRY); Object.assign(speed, CARRY); },
    /** `pose` is the dance it follows and `amount` how far it is taken by it. Metres and radians, aside to the dancer's left. */
    update(beat, pose, amount, delta) {
      const { hips, feet } = pose, high = Math.max(feet[0].y, feet[1].y), t = beat * Math.PI / 4;
      const to = {
        aside: hips.x * 1.1, ahead: hips.z * 0.6, lift: (hips.y + 0.16) * 0.95,
        roll: clamp(hips.roll * 0.4, -0.09, 0.09),
        swing: Math.sin(t) * 0.15 - clamp(hips.yaw, -0.45, 0.45) * 0.28,
        push: -clamp(high - 0.1, 0, 0.3) * 0.5 - Math.sin(t / 2) ** 2 * 0.08,
      };
      for (let rest = Math.min(delta, 0.1); rest > 1e-6; rest -= 1 / 120) {
        const step = Math.min(rest, 1 / 120);
        for (const key of Object.keys(CARRY)) {
          speed[key] += ((to[key] * amount - now[key]) * PULL - speed[key] * HOLD) * step;
          now[key] += speed[key] * step;
        }
      }
      return now;
    },
  };
}
