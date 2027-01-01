// Lagos legwork, in the styles of `home-legwork.js`. The weight goes over whichever foot is down, the hips and back
// answer it, and the knees are worked out from there, so no planted foot ever slides.
// Lengths are in metres on a leopard as tall as the others; x is to her left, y up and z ahead.
import { LEGWORK } from './home-legwork.js?v=legwork-v1';

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const ease = t => { const u = clamp(t, 0, 1); return u * u * (3 - 2 * u); };
const mix = (a, b, t) => a + (b - a) * t;

export const TEMPO = 83; // Beats a minute. One beat is a step of each foot.
export const PHRASE = 8, CYCLE = LEGWORK.length * PHRASE; // Left to themselves they dance each style for a phrase.
export const STYLES = LEGWORK.map(({ key, name }) => ({ key, name }));
const GRID = 12, CHANGE = 0.75; // Rows to a beat, and how many beats it takes to go from one style into the next.

// Through every row with a smooth speed, never past one: a foot that stays where it is stays exactly there.
function rowAt({ rows }, beat) {
  const at = ((beat * GRID) % rows.length + rows.length) % rows.length, i = Math.floor(at), u = at - i, n = rows.length;
  const [a, b, c, d] = [rows[(i + n - 1) % n], rows[i], rows[(i + 1) % n], rows[(i + 2) % n]];
  const slope = (p, q) => (p * q <= 0 ? 0 : 2 * p * q / (p + q));
  return b.map((from, k) => {
    const rise = c[k] - from, height = k === 1 || k === 6;
    // A foot leaves the floor and meets it steeply, so it is clear of it before it travels.
    const m0 = height && !from ? rise * 2.6 : slope(from - a[k], rise), m1 = height && !c[k] ? rise * 2.6 : slope(rise, d[k] - c[k]);
    return (from + u * (m0 + u * (3 * rise - 2 * m0 - m1 + u * (m0 + m1 - 2 * rise)))) / 1000;
  });
}
const foot = ([x, y, z, pitch, yaw]) => ({ x, y, z, pitch, yaw });
/** One style on its own. Angles are in radians: `yaw` to her left, `pitch` forward, `roll` her left side up. */
export function styleAt(style, beat) {
  const row = rowAt(LEGWORK[style], beat), [x, y, z, yaw, roll, pitch, chestYaw, chestRoll, chestPitch, headYaw, headRoll, headPitch] = row.slice(10);
  return {
    feet: [foot(row.slice(0, 5)), foot(row.slice(5, 10))],
    hips: { x, y, z, yaw, roll, pitch },
    chest: { yaw: chestYaw, roll: chestRoll, pitch: chestPitch },
    head: { yaw: headYaw, roll: headRoll, pitch: headPitch },
  };
}
const part = (p, q, u) => Object.fromEntries(Object.keys(p).map(key => [key, mix(p[key], q[key], u)]));
/** From one way of standing to another: one foot and then the other is picked up and set down where it is to be. */
export const stepBetween = (a, b, t) => a.map((from, n) => {
  const to = b[n], u = clamp(t * 1.8 - n * 0.8, 0, 1), now = part(from, to, ease(u));
  now.y += Math.min(0.1, Math.hypot(from.x - to.x, from.z - to.z) * 0.5) * Math.sin(Math.PI * u);
  return now;
});
function between(a, b, t) {
  return {
    feet: stepBetween(a.feet, b.feet, t),
    hips: part(a.hips, b.hips, ease(t)), chest: part(a.chest, b.chest, ease(t)), head: part(a.head, b.head, ease(t)),
  };
}

/** Which style is danced at `beat`: whichever was picked, or else each in its turn. */
export function createSet() {
  let picked = null, was = null, since = -Infinity, waiting; // `waiting` is a pick made in the middle of a change.
  const own = beat => Math.floor(beat / PHRASE) % LEGWORK.length;
  const styleNow = beat => picked ?? own(beat);
  return {
    get picked() { return picked; },
    reset() { picked = was = null; since = -Infinity; waiting = undefined; },
    /** `style` is a number, or null to go back to dancing each in its turn. */
    pick(style, beat) {
      const old = styleNow(beat), next = Number.isInteger(style) && LEGWORK[style] ? style : null;
      waiting = undefined;
      if (next === picked) return;
      if (beat >= since && this.at(beat).t < 1) { waiting = next; return; }
      picked = next;
      if (styleNow(beat) !== old) { was = old; since = beat; }
    },
    at(beat) {
      const style = styleNow(beat);
      if (beat >= since && beat - since < CHANGE) return { style, was, t: (beat - since) / CHANGE };
      const t = beat % PHRASE / CHANGE;
      if (picked === null && t < 1 && beat >= PHRASE) return { style, was: own(beat - PHRASE), t };
      if (waiting !== undefined) { this.pick(waiting, beat); return this.at(beat); }
      return { style, was: null, t: 1 };
    },
  };
}
const ALONE = createSet();

/** How a dancer stands at `beat` of a `set`. `calm` keeps her to a small, easy shuffle. */
export function danceAt(beat, { calm = false, set = ALONE } = {}) {
  if (calm) {
    const { feet, ...body } = styleAt(1, beat / 2), part = values => Object.fromEntries(Object.entries(values).map(([key, value]) => [key, value * 0.5]));
    return { feet: feet.map(part), hips: part(body.hips), chest: part(body.chest), head: part(body.head) };
  }
  const { style, was, t } = set.at(beat), now = styleAt(style, beat);
  return was === null || was === style ? now : between(styleAt(was, beat), now, t);
}

/** Lays a pose on a leopard, whose bones must be at rest when this is made. `unit` is a metre in the scene. */
export function createDancer(THREE, model, unit) {
  const V = () => new THREE.Vector3(), Q = () => new THREE.Quaternion();
  model.updateMatrixWorld(true);
  const into = model.matrixWorld.clone().invert(), rest = {}, scale = V();
  model.traverse(bone => {
    if (!bone.isBone) return;
    const at = V(), turn = Q();
    into.clone().multiply(bone.matrixWorld).decompose(at, turn, scale);
    rest[bone.name] = { bone, at, turn, now: Q() };
  });
  const { Hips } = rest, parent = { turn: Q() }, fromModel = into.clone().multiply(Hips.bone.parent.matrixWorld);
  fromModel.decompose(V(), parent.turn, scale);
  fromModel.invert();
  const legs = ['Left', 'Right'].map(name => {
    const [hip, knee, ankle, ball] = ['UpLeg', 'Leg', 'Foot', 'ToeBase'].map(part => rest[name + part]);
    return { hip, knee, ankle, ball, thigh: hip.at.distanceTo(knee.at), shin: knee.at.distanceTo(ankle.at),
      ballDown: ball.at.clone().setY(0), heel: ankle.at.clone().setY(0), goal: V(), from: V(), foot: Q(), tread: Q() };
  });
  const spare = Q(), euler = new THREE.Euler(), ahead = new THREE.Vector3(0, 0, 1), right = new THREE.Vector3(1, 0, 0), up = new THREE.Vector3(0, 1, 0);
  const turned = ({ yaw, pitch, roll = 0 }, out) => out.setFromEuler(euler.set(pitch, yaw, roll, 'YXZ'));
  // Sets a bone by how far it is turned from rest as seen from outside, whatever its parent is doing.
  const set = (part, turn, above) => {
    part.now.copy(turn).multiply(part.turn);
    part.bone.quaternion.copy(spare.copy(above).invert()).multiply(part.now);
  };
  const e1 = V(), e2 = V(), e3 = V(), basis = new THREE.Matrix4();
  const frame = (along, hinge, out) => { e1.copy(along).normalize(); e2.copy(hinge).addScaledVector(e1, -hinge.dot(e1)).normalize(); e3.crossVectors(e1, e2); return out.setFromRotationMatrix(basis.makeBasis(e1, e2, e3)); };
  const line = V(), hinge = V(), knee = V(), pole = V(), bent = Q();
  for (const leg of legs) {
    hinge.crossVectors(ahead, line.copy(leg.ankle.at).sub(leg.hip.at));
    leg.thighRest = frame(line.copy(leg.knee.at).sub(leg.hip.at), hinge, Q()).invert();
    leg.shinRest = frame(line.copy(leg.ankle.at).sub(leg.knee.at), hinge, Q()).invert();
  }
  const hipsTurn = Q(), chestTurn = Q(), headTurn = Q(), between = Q(), at = V();
  const moved = [Hips, ...['Spine', 'Spine1', 'Spine2', 'Neck', 'Head'].map(name => rest[name]), ...legs.flatMap(({ hip, knee, ankle, ball }) => [hip, knee, ankle, ball])];
  const kept = moved.map(() => Q()), keptAt = V();
  let over = false;
  return {
    /** Where her feet rest, in metres out from her middle and ahead. */
    stance: { x: (legs[0].ballDown.x - legs[1].ballDown.x) / 2 / unit, z: (legs[0].ballDown.z + legs[1].ballDown.z) / 2 / unit },
    /** Lays a pose over whatever she is doing, by `amount`, and `restore` takes it off again. */
    blend(pose, amount) {
      moved.forEach(({ bone }, n) => kept[n].copy(bone.quaternion));
      keptAt.copy(Hips.bone.position);
      over = true;
      this.pose(pose);
      moved.forEach(({ bone }, n) => bone.quaternion.slerp(kept[n], 1 - amount));
      Hips.bone.position.lerp(keptAt, 1 - amount);
    },
    restore() {
      if (!over) return;
      over = false;
      moved.forEach(({ bone }, n) => bone.quaternion.copy(kept[n]));
      Hips.bone.position.copy(keptAt);
    },
    pose({ feet, hips, chest, head }) {
      turned(hips, hipsTurn); turned(chest, chestTurn); turned(head, headTurn);
      at.copy(Hips.at).add(line.set(hips.x, hips.y, hips.z).multiplyScalar(unit));
      legs.forEach((leg, n) => {
        const foot = feet[n], pivot = foot.pitch > 0 ? leg.ballDown : leg.heel;
        leg.tread.setFromAxisAngle(up, foot.yaw);
        leg.foot.copy(leg.tread).multiply(spare.setFromAxisAngle(right, foot.pitch));
        leg.goal.copy(leg.ankle.at).sub(pivot).applyAxisAngle(right, foot.pitch).add(pivot).sub(leg.ballDown).applyQuaternion(leg.tread)
          .add(leg.ballDown).add(line.set(foot.x, foot.y, foot.z).multiplyScalar(unit));
      });
      // She sits as low as her legs need to reach their places.
      const most = leg => (leg.thigh + leg.shin) * 0.985;
      for (let k = 0; k < 3; k++) for (const leg of legs) {
        leg.from.copy(leg.hip.at).sub(Hips.at).applyQuaternion(hipsTurn).add(at);
        const flat = Math.hypot(leg.goal.x - leg.from.x, leg.goal.z - leg.from.z), reach = Math.sqrt(Math.max(0, most(leg) ** 2 - flat ** 2));
        if (leg.from.y - leg.goal.y > reach) at.y -= leg.from.y - leg.goal.y - reach;
      }
      Hips.bone.position.copy(line.copy(at).applyMatrix4(fromModel));
      set(Hips, hipsTurn, parent.turn);
      let above = Hips;
      for (const [name, a, b, t] of [['Spine', hipsTurn, chestTurn, 0.35], ['Spine1', hipsTurn, chestTurn, 0.7], ['Spine2', chestTurn, chestTurn, 0], ['Neck', chestTurn, headTurn, 0.45], ['Head', headTurn, headTurn, 0]]) {
        set(rest[name], between.copy(a).slerp(b, t), above.now);
        above = rest[name];
      }
      legs.forEach((leg, n) => {
        leg.from.copy(leg.hip.at).sub(Hips.at).applyQuaternion(hipsTurn).add(at);
        line.copy(leg.goal).sub(leg.from);
        const far = Math.min(line.length(), most(leg));
        // The knee bends the way the foot points.
        pole.copy(ahead).applyAxisAngle(up, feet[n].yaw * 0.8 + hips.yaw * 0.5);
        hinge.crossVectors(pole, line).normalize();
        const open = Math.acos(clamp((leg.thigh ** 2 + far ** 2 - leg.shin ** 2) / (2 * leg.thigh * far), -1, 1));
        knee.copy(line).normalize().applyAxisAngle(hinge, -open).multiplyScalar(leg.thigh);
        set(leg.hip, frame(knee, hinge, bent).multiply(leg.thighRest), Hips.now);
        set(leg.knee, frame(line.sub(knee), hinge, bent).multiply(leg.shinRest), leg.hip.now);
        set(leg.ankle, leg.foot, leg.knee.now);
        // On the ball of her foot, her toes stay flat.
        set(leg.ball, feet[n].pitch > 0 ? leg.tread : leg.foot, leg.ankle.now);
      });
    },
  };
}

// A log drum, low and woody, made of falling tones, with the knock of the stick on top, which small speakers can play. [beat of the bar, pitch, how strong].
const DRUM = [[0, 62, 1], [0.5, 124, 0.25], [0.75, 98, 0.45], [1, 124, 0.25], [1.5, 82, 0.6], [2, 62, 0.8], [2.5, 124, 0.25], [2.75, 98, 0.4], [3, 98, 0.5], [3.5, 82, 0.55]];
const STROKE = [[1, 0.85, 0.34], [3.1, 0.5, 0.18], [6.3, 0.2, 0.08]]; // The body, the wood and the knock: [pitch, how loud, how long].
/** How strongly the drum is heard from so many metres away. */
export const drumLevel = away => 1.15 / (1 + (away / 4.5) ** 2);
// Its hardest strokes are rounded off rather than cut, which also warms it.
export const rounded = x => 0.85 * Math.tanh(x / 0.85);
export function createDrum(getAudio) {
  let done = null, channel = null;
  return {
    /** `beat` is where the dance has got to; each stroke is set down a moment ahead, exactly on its beat. */
    update(beat, away, side = 0) {
      const { context, output, level, enabled } = getAudio();
      if (!enabled || !context || !output || context.state !== 'running') { done = null; return; }
      if (channel?.output !== output) {
        channel?.gain.disconnect();
        const skin = context.createGain(), shaper = context.createWaveShaper(), gain = context.createGain(), pan = context.createStereoPanner?.() ?? context.createGain();
        gain.gain.value = 0;
        skin.gain.value = 0.5; // The shaper hears from -1 to 1, which stands for twice that.
        shaper.curve = Float32Array.from({ length: 1025 }, (_, n) => rounded((n / 512 - 1) * 2));
        skin.connect(shaper).connect(gain).connect(pan).connect(output);
        channel = { skin, gain, pan, output };
      }
      const now = context.currentTime, until = beat + 0.25 * TEMPO / 60;
      channel.gain.gain.setTargetAtTime(level * drumLevel(away), now, 0.15);
      channel.pan.pan?.setTargetAtTime(side, now, 0.1);
      if (done === null || done > until || done < beat - 1) done = beat;
      for (let bar = Math.floor(done / 4); bar * 4 < until; bar++) for (const [at, pitch, strength] of DRUM) {
        const stroke = bar * 4 + at;
        if (stroke < done || stroke >= until) continue;
        const when = now + Math.max(0, (stroke - beat) * 60 / TEMPO);
        for (const [times, loud, lasts] of STROKE) {
          const tone = context.createOscillator(), fade = context.createGain();
          tone.frequency.setValueAtTime(pitch * times * 1.9, when);
          tone.frequency.exponentialRampToValueAtTime(pitch * times, when + 0.05);
          fade.gain.setValueAtTime(0.0001, when);
          fade.gain.exponentialRampToValueAtTime(strength * loud, when + 0.006);
          fade.gain.exponentialRampToValueAtTime(0.0001, when + lasts);
          tone.connect(fade).connect(channel.skin);
          tone.start(when); tone.stop(when + lasts + 0.02);
          tone.onended = () => fade.disconnect();
        }
      }
      done = until;
    },
    stop() { channel?.gain.disconnect(); channel = done = null; },
  };
}
