// Three leopards dance Lagos legwork at the middle of home. Every move is written as where each foot is on
// which beat: taps, kicks, stamps, crosses and swivels. The weight goes over whichever foot is down, the
// hips and back answer it, and the knees are worked out from there, so no planted foot ever slides.
// Lengths are in metres on a leopard as tall as the others; x is to her left, y up and z ahead.

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const ease = t => { const u = clamp(t, 0, 1); return u * u * (3 - 2 * u); };
const mix = (a, b, t) => a + (b - a) * t;

export const TEMPO = 108; // Beats a minute.
// A cell lasts two beats, led by one foot; the next is led by the other. Each key is
// [beat, out to her side, up, ahead, toe down, toe out], starting and ending where she stands.
const HOME_KEY = [0, 0, 0, 0, 0];
const keys = (...list) => [[0, ...HOME_KEY], ...list, [2, ...HOME_KEY]];
const CELLS = {
  // Easy on both feet, one heel lifting at a time.
  groove: { lead: keys([0.5, 0, 0, 0, 0.5, 0.1], [1, 0, 0, 0, 0, 0.05]), hold: keys([1, 0, 0, 0, 0, 0], [1.5, 0, 0, 0, 0.5, 0.1]), low: 0.11, roll: 0.26, yaw: 0.2, lean: 0.08 },
  // Heel to the front, toe to the side.
  tap: { lead: keys([0.5, 0.05, 0, 0.36, -0.6, 0.15], [1, 0, 0, 0, 0, 0], [1.5, 0.27, 0, 0.02, 0.6, 0.5]), hold: keys([0.5, 0, 0, 0, 0.12, 0], [1, 0, 0, 0, 0, 0]), low: 0.14, roll: 0.17, yaw: 0.36, lean: 0.2 },
  // The foot flicks back, shoots out, and is down again before the next beat.
  kick: { lead: keys([0.3, 0, 0.24, -0.2, 0.9, 0], [0.6, 0.05, 0.38, 0.5, 0.1, 0.05], [0.8, 0.05, 0.32, 0.42, 0.2, 0.05], [1.1, 0, 0, 0, 0, 0], [1.5, 0.16, 0, -0.24, 0.8, 0.3]), hold: keys([0.35, 0, 0, 0, 0, 0], [0.6, 0, 0, 0, 0.3, 0], [1, 0, 0, 0, 0, 0]), low: 0.13, roll: 0.22, yaw: 0.42, lean: -0.1 },
  // Knee up, held a moment, and stamped down.
  stamp: { lead: keys([0.45, 0.06, 0.36, 0.2, 0.45, 0.1], [0.72, 0.08, 0.41, 0.23, 0.5, 0.1], [1, 0.1, 0, 0.12, 0, 0.2], [1.5, 0.1, 0, 0.12, 0, 0.2]), hold: keys([1, 0, 0, 0, 0, 0]), low: 0.12, roll: 0.26, yaw: 0.26, lean: 0.16, drop: [[0.72, -0.03], [1, 0.09], [1.5, 0.02]] },
  // Across in front, out wide, and home.
  cross: { lead: keys([0.5, -0.34, 0, 0.29, 0.4, -0.25], [1, 0.24, 0, 0.04, 0, 0.4], [1.5, 0.24, 0, 0.04, 0.3, 0.4]), hold: keys([0.5, 0, 0, 0, 0.3, 0.1], [1, 0, 0, 0, 0, 0.1]), low: 0.15, roll: 0.16, yaw: 0.5, lean: 0.18 },
  // On the balls of both feet, heels and knees swinging out and in.
  swivel: { lead: keys([0.5, 0, 0, 0, 0.3, 0.6], [1, 0, 0, 0, 0.3, -0.4], [1.5, 0, 0, 0, 0.3, 0.6]), hold: keys([0.5, 0, 0, 0, 0.3, 0.6], [1, 0, 0, 0, 0.3, -0.4], [1.5, 0, 0, 0, 0.3, 0.6]), low: 0.2, roll: 0.1, yaw: 0.12, lean: 0.34 },
  // A dip and a hop, a quarter of the way round.
  hop: { lead: keys([0.5, 0, 0, 0, 0.2, 0], [0.75, 0.02, 0.19, 0.02, 0.5, 0], [1, 0, 0, 0, 0, 0]), hold: keys([0.5, 0, 0, 0, 0.2, 0], [0.75, 0.02, 0.15, -0.02, 0.5, 0], [1, 0, 0, 0, 0, 0]), low: 0.12, roll: 0, yaw: 0, lean: 0.08, drop: [[0.4, 0.09], [0.75, -0.17], [1, 0.1], [1.5, 0.01]], turn: Math.PI / 2 },
};
// Four cells to a phrase. `snap`: every head turns at once. `sink`: down and slowly up again. `ripple`: each a beat after the last.
export const ROUTINE = [
  { cells: ['tap', 'tap', 'tap', 'tap'] },
  { cells: ['kick', 'kick', 'kick', 'kick'] },
  { cells: ['groove', 'groove', 'groove', 'groove'], snap: true },
  { cells: ['stamp', 'stamp', 'cross', 'cross'] },
  { cells: ['swivel', 'swivel', 'kick', 'kick'] },
  { cells: ['groove', 'groove', 'groove', 'groove'], sink: true, ripple: true },
  { cells: ['cross', 'cross', 'kick', 'hop'] },
];
export const PHRASE = 8, CYCLE = ROUTINE.length * PHRASE;

/** Through `[beat, value]` pairs from rest to rest, slowing into each. */
function along(list, t, end) {
  let from = [0, 0];
  for (const to of [...list, [end, 0]]) { if (t <= to[0]) return mix(from[1], to[1], ease((t - from[0]) / (to[0] - from[0] || 1))); from = to; }
  return 0;
}
function footAt(list, t, side) {
  const n = Math.max(1, list.findIndex(([beat]) => beat >= t)), a = list[n - 1], b = list[n], u = clamp((t - a[0]) / (b[0] - a[0]), 0, 1), e = ease(u);
  const [out, up, ahead, toe, turn] = [1, 2, 3, 4, 5].map(k => mix(a[k], b[k], e));
  // A foot that goes from floor to floor is carried over, never dragged.
  const far = Math.hypot(a[1] - b[1], a[3] - b[3]), lift = a[2] || b[2] ? 0 : Math.min(0.1, far * 0.45) * Math.sin(Math.PI * u);
  // And one that leaves or meets the floor does so steeply.
  const steep = !a[2] !== !b[2] && far ? Math.min(0.05, far * 0.3) * Math.sin(Math.PI * u) : 0;
  return { x: out * side, y: up + lift + steep, z: ahead, pitch: toe, yaw: turn * side };
}

/**
 * How a dancer stands at `beat`. `place` is hers among the three, and `calm` keeps her to the groove alone. With `stay` she never turns.
 * Angles are in radians: `yaw` to her left, `pitch` forward, `roll` her left side up.
 */
export function danceAt(beat, { place = 0, calm = false, stay = false } = {}) {
  const phrase = ROUTINE[Math.floor(beat / PHRASE) % ROUTINE.length], at = beat % PHRASE;
  const named = name => (stay && name === 'hop' ? 'kick' : name);
  const cellName = n => (calm ? 'groove' : named(ROUTINE[Math.floor((((beat - at) / PHRASE * 4 + n) / 4) % ROUTINE.length + ROUTINE.length) % ROUTINE.length].cells[(n + 4) % 4]));
  const n = Math.floor(at / 2), t = at - n * 2, cell = CELLS[cellName(n)], before = CELLS[cellName(n - 1)];
  const side = n % 2 ? -1 : 1, settle = ease(t / 0.6), sway = Math.sin(Math.PI * t), pulse = 0.5 + 0.5 * Math.cos(Math.PI * 2 * beat);
  const lead = footAt(cell.lead, t, side), hold = footAt(cell.hold, t, -side), feet = side > 0 ? [lead, hold] : [hold, lead];
  // Her weight is over whichever foot bears it.
  const bears = ({ y }) => 1 / (1 + y * 14), [left, right] = feet, wl = bears(left), wr = bears(right), stance = 0.2;
  const over = ((stance + left.x) * wl + (right.x - stance) * wr) / (wl + wr), fore = (left.z * wl + right.z * wr) / (wl + wr);
  const own = phrase.ripple ? at - place : at; // When each begins what they do one after another.
  const sink = phrase.sink && !calm ? along([[1, 0.2], [2.5, 0.2], [4.5, 0]], own, 6) : 0;
  const snap = phrase.snap && !calm ? ease((at - 3.6) / 0.45) * (1 - ease((at - 5.4) / 0.6)) - ease((at - 5.6) / 0.45) * (1 - ease((at - 7.2) / 0.6)) : 0;
  const roll = sway * cell.roll * side, yaw = -sway * cell.yaw * side, lean = mix(before.lean, cell.lean, settle);
  return {
    feet,
    hips: {
      x: over * 0.62 + sway * cell.roll * -0.25 * side, z: fore * 0.35 - lean * 0.18 - sink * 0.35,
      y: -mix(before.low, cell.low, settle) - pulse * 0.055 - (cell.drop ? along(cell.drop, t, 2) : 0) - sink,
      yaw, roll, pitch: lean * 0.5 + sink * 0.9,
    },
    chest: { yaw: -yaw * 0.8, roll: -roll * 0.6, pitch: lean + pulse * 0.13 + sink * 1.4 },
    head: { yaw: yaw * -0.5 + snap * 0.95, roll: roll * 0.45, pitch: lean * 0.3 + pulse * 0.2 - sink * 0.5 },
    // Only ever while both feet are off the floor.
    turn: stay ? 0 : (calm ? 0 : Math.floor(beat / CYCLE) * Math.PI / 2) + (cell.turn ? cell.turn * ease((t - 0.5) / 0.5) : 0),
  };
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
const DRUM = [[0, 62, 1], [0.75, 98, 0.45], [1.5, 82, 0.6], [2, 62, 0.8], [2.75, 124, 0.35], [3, 98, 0.5], [3.5, 82, 0.55]];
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
