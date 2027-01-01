// Where everyone at home looks. Each of them chooses among what there is to see, stays with it a while,
// then finds something else; her eyes lead, and her neck and shoulders follow. Positions are in the
// scene's own units, so nothing here needs to know about streets or headings.

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

/** Turns toward a point `{ x, y, z }` to her left, up and ahead: `yaw` is to her left and `pitch` is down. */
export function bearing({ x, y, z }) {
  return { yaw: Math.atan2(x, z), pitch: Math.atan2(-y, Math.hypot(x, z)), away: Math.hypot(x, y, z) };
}

/**
 * `reach` is how far she can turn, `up` and `down` how far she can tilt, in radians, and `pace` how quick she is.
 * `update` takes what she could look at: `{ id, yaw, pitch, away, pull }`, with `away` in metres and `pull`
 * how much it draws her.
 */
export function createGaze({ reach = 1.1, up = 0.6, down = 0.55, pace = 1, random = Math.random } = {}) {
  let target = null, left = 0, last = null, yaw = 0, pitch = 0, turning = 0, tilting = 0, clock = random() * 20;
  const score = sight => {
    const aside = Math.abs(sight.yaw);
    if (aside > reach + 0.75) return 0; // Behind her.
    return sight.pull / (1 + sight.away * 0.16) * (1.25 - aside / (reach + 0.75)) * (sight.id === last ? 0.45 : 1);
  };
  return {
    get yaw() { return yaw; },
    get pitch() { return pitch; },
    get target() { return target; },
    reset() { target = last = null; left = yaw = pitch = turning = tilting = 0; },
    update(delta, sights = [], amount = 1) {
      clock += delta;
      left -= delta;
      let seen = sights.find(sight => sight.id === target);
      const best = sights.reduce((a, b) => (score(b) * (b.id === target ? 1.6 : 1) > (a ? score(a) * (a.id === target ? 1.6 : 1) : 0.02) ? b : a), null);
      // Something much more striking takes her at once; otherwise she looks for as long as it holds her.
      if (!seen || !score(seen) || left <= 0 || (best && best.id !== target && score(best) > score(seen) * 2.6)) {
        if (seen && left <= 0) {
          last = target;
          seen = sights.reduce((a, b) => (b.id !== target && score(b) * (0.7 + random() * 0.6) > (a ? score(a) : 0.02) ? b : a), null) ?? seen;
        } else seen = best;
        target = seen?.id ?? null;
        left = (1.5 + random() * 2.6) * (seen ? 0.8 + Math.min(1, seen.pull / 3) : 0.6);
      }
      // Never quite still, even on one thing.
      const drift = Math.sin(clock * 0.9) * 0.035 + Math.sin(clock * 2.3 + 1) * 0.015;
      const toYaw = (clamp(seen ? seen.yaw : 0, -reach, reach) + drift) * amount;
      const toPitch = (clamp(seen ? seen.pitch : 0, -up, down) + drift * 0.5) * amount;
      // Gathers speed and slows into place, as a head with weight does.
      for (let rest = Math.min(delta, 0.1); rest > 0; rest -= 1 / 60) {
        const step = Math.min(rest, 1 / 60), pull = 34 * pace * pace, hold = 10.6 * pace;
        turning += ((toYaw - yaw) * pull - turning * hold) * step;
        tilting += ((toPitch - pitch) * pull - tilting * hold) * step;
        yaw += clamp(turning, -3.2 * pace, 3.2 * pace) * step;
        pitch += clamp(tilting, -2 * pace, 2 * pace) * step;
      }
      return seen ?? null;
    },
  };
}

// How a turn of the head is shared out: her shoulders a little, then her neck, and mostly her head.
const SHARES = [[/^spine_?03x$/, 0.2, 0.12], [/^neckx$/, 0.34, 0.34], [/^headx$/, 0.46, 0.54]];
// A leopard's: lower down its long neck, and mostly its head.
export const LEOPARD_SHARES = [[/^spine2$/, 0.15, 0.1], [/^neck$/, 0.35, 0.35], [/^head$/, 0.5, 0.55]];

/** Lays a gaze over whatever pose she is in, and takes it off again with `restore`. */
export function createHeadTurn(THREE, model, shares = SHARES) {
  const bones = shares.map(([name, yaw, pitch]) => {
    let bone = null;
    model.traverse(node => { if (node.isBone && name.test(node.name.replace(/[^a-z0-9]/gi, '').toLowerCase())) bone ??= node; });
    return bone && { bone, yaw, pitch, saved: new THREE.Quaternion(), on: false };
  }).filter(Boolean);
  const frame = new THREE.Quaternion(), parent = new THREE.Quaternion(), turn = new THREE.Quaternion(), tilt = new THREE.Quaternion();
  const up = new THREE.Vector3(0, 1, 0), side = new THREE.Vector3(1, 0, 0), point = new THREE.Vector3(), eye = new THREE.Vector3();
  const head = bones.at(-1)?.bone;
  return {
    head,
    /** A point in the scene as she would turn to it, for `createGaze`. */
    toward(at) {
      model.worldToLocal(head.getWorldPosition(eye));
      return bearing(model.worldToLocal(point.copy(at)).sub(eye));
    },
    restore() { for (const part of bones) if (part.on) { part.bone.quaternion.copy(part.saved); part.on = false; } },
    apply(yaw, pitch, roll = 0) {
      model.getWorldQuaternion(frame);
      for (const part of bones) {
        const { bone } = part;
        part.saved.copy(bone.quaternion); part.on = true;
        // Turned about her own upright, whatever her neck is doing.
        turn.setFromAxisAngle(up, yaw * part.yaw).multiply(tilt.setFromAxisAngle(side, pitch * part.pitch));
        if (roll) turn.multiply(tilt.setFromAxisAngle(point.set(0, 0, 1), roll * part.yaw));
        bone.parent.getWorldQuaternion(parent);
        const inModel = parent.premultiply(tilt.copy(frame).invert());
        bone.quaternion.premultiply(tilt.copy(inModel).invert().multiply(turn).multiply(inModel));
        bone.updateWorldMatrix(false, true);
      }
    },
  };
}
