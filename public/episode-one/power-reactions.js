// What the CUPIDs do when NEPA takes the light: at the bang they duck on all fours with their ears
// back, look towards the transformer, and only then go on. When power comes back to where they
// stand they look up at the lamp. Everything is laid over their walk, and taken off again before
// the walk is next read, so it can never build up.
const clamp = (n, a, b) => Math.min(b, Math.max(a, n));
const smooth = (a, b, n) => { const t = clamp((n - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const LEGS = ['', 'dupli001'].flatMap(end => ['l', 'r'].map(side => ['thighstretch', 'legstretch', 'foot'].map(name => name + end + side)));

// How deep the duck is, from 0 to 1, a time after the bang: down at once, up slowly.
export const flinchAt = t => smooth(0, .11, t) * (1 - smooth(.34, 1.25, t));
// Nearer CUPIDs duck lower. `away` is in street metres.
export const flinchDepth = away => clamp(1.15 - away / 48, .22, 1);
// Where to turn the head, from how someone standing at `from` and facing `yaw` sees a place.
export function gazeAt(from, yaw, eye, place) {
  const dx = place.x - from.x, dz = place.z - from.z;
  return {
    yaw: clamp(Math.atan2(dx * Math.cos(yaw) - dz * Math.sin(yaw), dx * Math.sin(yaw) + dz * Math.cos(yaw)), -1.05, 1.05),
    pitch: clamp(Math.atan2(eye - place.y, Math.max(Math.hypot(dx, dz), 3)), -.5, .35),
  };
}

export function createPowerReaction(THREE, model, height, random = Math.random) {
  const bones = {}, kept = new Map();
  model.traverse(node => { if (node.isBone) bones[node.name.replace(/[^a-z0-9]/gi, '').toLowerCase()] ??= node; });
  const { rootx: hips, neckx: neck, headx: head, earl, earr } = bones;
  const legs = LEGS.map(names => names.map(name => bones[name])).filter(leg => leg.every(Boolean));
  const between = (a, b) => a + random() * (b - a);
  const turn = new THREE.Quaternion(), parent = new THREE.Quaternion(), body = new THREE.Quaternion(), euler = new THREE.Euler(0, 0, 0, 'YXZ');
  const point = () => new THREE.Vector3(), [hip, knee, bend, aim, was, now] = Array.from({ length: 6 }, point);
  const feet = legs.map(() => ({ at: point(), way: new THREE.Quaternion() }));
  let ducked = Infinity, depth = 0, place = null, lookIn = 0, lookFor = 0, hold = 0, yaw = 0, pitch = 0;

  const keep = bone => { if (bone && !kept.has(bone)) kept.set(bone, { turn: bone.quaternion.clone(), at: bone.position.clone() }); };
  // Turns a bone by a rotation given in the world.
  function turnWorld(bone, by) {
    bone.parent.getWorldQuaternion(parent);
    bone.quaternion.premultiply(parent.clone().invert().multiply(by).multiply(parent));
    bone.updateWorldMatrix(false, true);
  }
  // Turns it as seen from the CUPID: down, then to the left, in radians.
  function nod(bone, down, left) {
    if (!bone || Math.abs(down) + Math.abs(left) < 1e-4) return;
    keep(bone);
    turn.setFromEuler(euler.set(down, left, 0));
    turnWorld(bone, body.clone().multiply(turn).multiply(body.clone().invert()));
  }
  function swing(bone, from, to) { turnWorld(bone, turn.setFromUnitVectors(from.normalize(), to.normalize())); }
  // Lowers the body while the paws stay exactly where the walk put them.
  function crouch(drop) {
    if (!hips || legs.length < 4) return;
    legs.forEach(([, , foot], i) => { foot.getWorldPosition(feet[i].at); foot.getWorldQuaternion(feet[i].way); });
    keep(hips);
    hips.getWorldPosition(aim);
    aim.y -= drop;
    hips.position.copy(hips.parent.worldToLocal(aim));
    hips.updateWorldMatrix(false, true);
    legs.forEach(([thigh, shin, foot], i) => {
      for (const bone of [thigh, shin, foot]) keep(bone);
      thigh.getWorldPosition(hip); shin.getWorldPosition(knee); foot.getWorldPosition(now);
      const upper = hip.distanceTo(knee), lower = knee.distanceTo(now);
      aim.subVectors(feet[i].at, hip);
      const reach = clamp(aim.length(), Math.abs(upper - lower) + 1e-4, (upper + lower) * .9999);
      aim.normalize();
      // The knee keeps to the side it already bends to.
      bend.subVectors(knee, hip);
      bend.addScaledVector(aim, -bend.dot(aim));
      if (bend.lengthSq() < 1e-8) return;
      bend.normalize();
      const along = (upper * upper + reach * reach - lower * lower) / (2 * reach);
      was.subVectors(knee, hip);
      now.copy(aim).multiplyScalar(along).addScaledVector(bend, Math.sqrt(Math.max(0, upper * upper - along * along)));
      swing(thigh, was, now);
      shin.getWorldPosition(knee); foot.getWorldPosition(now);
      was.subVectors(now, knee);
      now.subVectors(feet[i].at, knee);
      swing(shin, was, now);
      shin.getWorldQuaternion(parent);
      foot.quaternion.copy(parent.invert().multiply(feet[i].way));
      foot.updateWorldMatrix(false, true);
    });
  }

  return {
    // Seconds it should still stand where it is.
    get hold() { return hold; },
    get busy() { return ducked < 1.3 || lookFor > 0 || Math.abs(yaw) + Math.abs(pitch) > .002; },
    bang(at, away, chasing = false) {
      const wait = between(.03, .16);
      ducked = -wait;
      depth = flinchDepth(away) * (chasing ? .5 : 1);
      if (chasing) return;
      place = at; lookIn = wait + .22; lookFor = between(1.5, 2.7);
      hold = lookIn + lookFor * .8;
    },
    look(at, seconds, wait = 0) { place = at; lookIn = wait; lookFor = seconds; },
    stand(seconds) { hold = Math.max(hold, seconds); },
    reset() { ducked = Infinity; lookFor = hold = yaw = pitch = 0; place = null; this.restore(); },
    // Puts back the pose the walk left. Call before the walk moves on.
    restore() {
      for (const [bone, pose] of kept) { bone.quaternion.copy(pose.turn); bone.position.copy(pose.at); }
      kept.clear();
    },
    apply(delta, { still = 1, free = true } = {}) {
      ducked += delta;
      hold = Math.max(0, hold - delta);
      let to = null;
      if (lookIn > 0) lookIn -= delta;
      else if (lookFor > 0) {
        lookFor -= delta;
        if (free && place) to = gazeAt(model.position, model.rotation.y, model.position.y + height * .8, place);
      }
      const ease = 1 - Math.exp(-delta * (to ? 7.5 : 3.6));
      yaw += ((to?.yaw ?? 0) * still - yaw) * ease;
      pitch += ((to?.pitch ?? 0) * still - pitch) * ease;
      const duck = ducked > 0 ? flinchAt(ducked) * depth * still : 0;
      if (duck < .002 && Math.abs(yaw) + Math.abs(pitch) < .002) return;
      model.updateWorldMatrix(true, true);
      model.getWorldQuaternion(body);
      if (duck > .002) crouch(height * .13 * duck);
      nod(neck, pitch * .35 + duck * .20, yaw * .42);
      nod(head, pitch * .65 + duck * .16, yaw * .58);
      // Ears go back with the duck and prick up while it looks.
      const ears = -duck * .55 + Math.min(1, Math.abs(yaw) + Math.abs(pitch)) * .12 * (1 - duck);
      nod(earl, ears, 0); nod(earr, ears, 0);
    },
  };
}
