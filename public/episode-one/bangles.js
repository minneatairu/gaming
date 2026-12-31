// Five thin bangles on each arm, loose enough to slide. Each ring's centre is a weight that gravity
// and the swing of her arm throw about; the arm inside it only stops it going too far. So the rings
// drop to her hand when it hangs, run back toward the elbow when it lifts, and knock as they stack.
//
// Lengths are in the model's own units (she stands 2.35 tall), measured from biped-optimized.glb.
export const PER_ARM = 5, WIRE = .0024;
const GRAVITY = 13, STEP = 1 / 120, HANDOFF = .97, HIGHEST = .45;
// How thick her forearm is, elbow (0) to wrist (1), and where its middle lies from the bone.
const THICKNESS = [[.3, .059], [.46, .051], [.62, .0447], [.78, .0418], [.94, .0415], [1.1, .047]];
const MIDDLE = { l: [.002, .002, 0], r: [-.007, .005, .006] };
const clamp = (n, a, b) => Math.min(b, Math.max(a, n));

export function armThickness(along) {
  let i = 1;
  while (i < THICKNESS.length - 1 && along > THICKNESS[i][0]) i++;
  const [a, from] = THICKNESS[i - 1], [b, to] = THICKNESS[i];
  return from + (to - from) * clamp((along - a) / (b - a), 0, 1);
}

// One arm's rings, free of any drawing. `elbow` and `wrist` are [x, y, z]; `pull` is what the rings
// feel, gravity and the lurch of her body together. Returns how hard rings met: [[ring, speed], ...].
export function createRingStack({ count = PER_ARM, random = Math.random } = {}) {
  const rings = Array.from({ length: count }, (_, i) => ({
    radius: .0565 + (random() - .5) * .0028, at: null, speed: [0, 0, 0], along: 0,
    lean: [0, 0, 0], own: [random() - .5, random() - .5, random() - .5], spin: random() * Math.PI * 2,
    // No bangle is quite flat, so each holds a different distance from the one above it.
    gap: WIRE * 2 + .0012 + random() * .0062, touching: true, stacked: true,
  }));
  // How far each ring must stay from the first and from the last.
  const above = rings.map((_, i) => rings.slice(1, i + 1).reduce((sum, ring) => sum + ring.gap, 0));
  const below = above.map(sum => above[count - 1] - sum);
  let last = null;
  const knocks = [];
  const place = (elbow, axis, length) => rings.forEach((ring, i) => {
    ring.along = length * HANDOFF - below[i];
    ring.at = elbow.map((v, k) => v + axis[k] * ring.along);
    ring.speed = [0, 0, 0];
    ring.lean = [0, 0, 0];
  });
  function step(elbow, axis, length, carried, pull) {
    for (const ring of rings) {
      const before = ring.at;
      const next = before.map((v, k) => v + (ring.speed[k] = ring.speed[k] * (1 - 1.4 * STEP) + pull[k] * STEP) * STEP);
      const from = next.map((v, k) => v - elbow[k]);
      let along = from[0] * axis[0] + from[1] * axis[1] + from[2] * axis[2];
      const side = from.map((v, k) => v - axis[k] * along), off = Math.hypot(...side);
      const room = Math.max(.001, ring.radius - WIRE - armThickness(along / length));
      const touching = off > room;
      if (touching) {
        for (let k = 0; k < 3; k++) side[k] *= room / off;
        // Skin holds a resting ring a little, so it slides rather than falls.
        along = ring.along + (along - ring.along) * .94;
      }
      // Falling onto her arm among the others makes them clink; resting there does not.
      ring.landed = touching && !ring.touching ? (off - ring.off) / STEP : 0;
      ring.touching = touching;
      ring.off = Math.min(off, room);
      ring.pace = (along - ring.along) / STEP;
      ring.next = along;
      ring.side = side;
      ring.before = before;
    }
    // The hand stops the last ring and the swell of the forearm the first; the rest stop each other.
    const top = length * HANDOFF, foot = length * HIGHEST;
    for (let pass = 0; pass < 4; pass++) {
      for (let i = 0; i < count; i++) {
        const ring = rings[i];
        ring.next = clamp(ring.next, foot + above[i], top - below[i]);
        if (!i) continue;
        const previous = rings[i - 1], overlap = previous.next + ring.gap - ring.next;
        if (overlap > 0) { previous.next -= overlap / 2; ring.next += overlap / 2; }
      }
    }
    rings.forEach((ring, i) => {
      const at = ring.side.map((v, k) => v + elbow[k] + axis[k] * ring.next);
      const speed = at.map((v, k) => (v - ring.before[k]) / STEP);
      const upper = rings[i - 1], stacked = !upper || ring.next - upper.next < ring.gap * 1.03;
      let hit = ring.landed * .55;
      if (stacked && !ring.stacked) hit = Math.max(hit, upper.pace - ring.pace);
      ring.stacked = stacked;
      if (hit > .22) knocks.push([i, hit]);
      // It leans the way it is thrown, and never so far that it cuts into its neighbour.
      const space = Math.min(i ? ring.next - rings[i - 1].next : 1, i < count - 1 ? rings[i + 1].next - ring.next : 1);
      const loose = clamp((space - WIRE * 2) / (2 * ring.radius), .004, .16);
      for (let k = 0; k < 3; k++) {
        const thrown = clamp((speed[k] - carried[k]) * .05, -loose, loose);
        ring.lean[k] += (ring.own[k] * 2 * loose + thrown - ring.lean[k]) * .09;
      }
      ring.along = ring.next;
      ring.at = at;
      ring.speed = speed;
    });
  }
  return {
    rings,
    update(elbow, wrist, delta, pull = [0, -GRAVITY, 0]) {
      knocks.length = 0;
      const reach = wrist.map((v, k) => v - elbow[k]), length = Math.hypot(...reach), axis = reach.map(v => v / length);
      const jumped = last && Math.hypot(...elbow.map((v, k) => v - last.elbow[k])) > .5;
      if (!last || jumped) place(elbow, axis, length);
      else if (!(delta > 0)) {
        // No time passes: the rings simply ride along where they lie.
        for (const ring of rings) ring.at = elbow.map((v, k) => v + axis[k] * ring.along + ring.at[k] - last.elbow[k] - last.axis[k] * ring.along);
      } else {
        const steps = Math.min(8, Math.max(1, Math.round(delta / STEP)));
        let from = last.elbow, along = last.axis;
        for (let s = 1; s <= steps; s++) {
          const t = s / steps, at = last.elbow.map((v, k) => v + (elbow[k] - v) * t);
          let way = last.axis.map((v, k) => v + (axis[k] - v) * t);
          const size = Math.hypot(...way);
          way = way.map(v => v / size);
          step(at, way, length, at.map((v, k) => (v - from[k]) / STEP), pull);
          from = at; along = way;
        }
      }
      last = { elbow: [...elbow], axis };
      return knocks;
    },
    reset() { last = null; },
  };
}

// A diamond-cut ring: small flat faces, each row turned half a face from the last so they meet in
// points. The faces are in the shape itself, so it shares the smooth silver of her other jewellery.
export function diamondCutRing(radius, wire, faces = 6, cuts = 60) {
  const positions = [], normals = [];
  const corner = (face, cut) => {
    const around = cut / cuts * Math.PI * 2, turn = (face - cut / 2) / faces * Math.PI * 2;
    const out = radius + wire * Math.cos(turn);
    return [out * Math.cos(around), out * Math.sin(around), wire * Math.sin(turn)];
  };
  const add = (a, b, c) => {
    const u = b.map((v, k) => v - a[k]), w = c.map((v, k) => v - a[k]);
    const n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]], size = Math.hypot(...n);
    positions.push(...a, ...b, ...c);
    for (let i = 0; i < 3; i++) normals.push(...n.map(v => v / size));
  };
  for (let cut = 0; cut < cuts; cut++) for (let face = 0; face < faces; face++) {
    // Each corner of the next row sits midway between two of this one.
    const a = corner(face, cut), b = corner(face + 1, cut), c = corner(face + 1, cut + 1), d = corner(face + 2, cut + 1);
    add(a, c, b);
    add(b, c, d);
  }
  return { positions, normals };
}

// Draws both arms' rings as one instanced mesh inside `model`. Returns null for a model without these arms.
export function createBangles({ THREE, model, material, random = Math.random }) {
  const bones = {};
  let skeleton;
  model.traverse(node => {
    if (node.isSkinnedMesh) skeleton ??= node.skeleton;
    if (!node.isBone) return;
    const found = node.name.replace(/[^a-z]/gi, '').toLowerCase().match(/^(forearmstretch|hand)([lr])$/);
    if (found) bones[found[1] + found[2]] = node;
  });
  if (!skeleton || !['forearmstretchl', 'handl', 'forearmstretchr', 'handr'].every(name => bones[name])) return null;
  const mid = .0565, wire = new THREE.BufferGeometry(), cut = diamondCutRing(mid, WIRE);
  wire.setAttribute('position', new THREE.Float32BufferAttribute(cut.positions, 3));
  wire.setAttribute('normal', new THREE.Float32BufferAttribute(cut.normals, 3));
  const mesh = new THREE.InstancedMesh(wire, material, PER_ARM * 2);
  mesh.name = 'loose_rings';
  mesh.frustumCulled = false;
  mesh.castShadow = true;
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  model.add(mesh);
  const arms = ['l', 'r'].map(side => {
    const bone = bones[`forearmstretch${side}`], index = skeleton.bones.indexOf(bone);
    const rest = index < 0 ? new THREE.Matrix4() : skeleton.boneInverses[index];
    // The middle of her arm, carried from the pose she was modelled in to the bone itself.
    return { bone, hand: bones[`hand${side}`], middle: new THREE.Vector3(...MIDDLE[side]).transformDirection(rest).multiplyScalar(Math.hypot(...MIDDLE[side])), stack: createRingStack({ random }) };
  });
  const toModel = new THREE.Matrix4(), origin = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3(), shift = new THREE.Vector3();
  const spot = new THREE.Vector3(), normal = new THREE.Vector3(), turn = new THREE.Quaternion(), own = new THREE.Quaternion(), size = new THREE.Vector3();
  const face = new THREE.Vector3(0, 0, 1), matrix = new THREE.Matrix4(), down = new THREE.Vector3(), rotation = new THREE.Matrix3();
  let seen = null, drift = [0, 0, 0], pull = [0, -GRAVITY, 0];
  const knocks = [];
  return {
    mesh,
    // Call after her pose is final and before she is drawn. A delta of 0 only carries the rings along,
    // and `calm` leaves out the lurches of her body, so they rest on her arm.
    update(delta, calm = false) {
      knocks.length = 0;
      if (!mesh.visible) { arms.forEach(arm => arm.stack.reset()); return knocks; }
      model.updateWorldMatrix(true, true);
      const scale = model.getWorldScale(size).x;
      origin.setFromMatrixPosition(model.matrixWorld);
      // Rings are simulated beside her, in her own size, but upright with the world. Her body's own
      // speeding up and slowing down reaches them as a pull: weightless in a fall, heavy on landing.
      if (delta > 0) {
        const now = [origin.x / scale, origin.y / scale, origin.z / scale];
        const speed = seen ? now.map((v, k) => (v - seen[k]) / delta) : [0, 0, 0];
        const cut = Math.hypot(...speed) > 40;
        const share = calm ? [0, 0, 0] : [.12, .3, .12];
        pull = speed.map((v, k) => (cut ? 0 : -clamp((v - drift[k]) / delta * share[k], k === 1 ? -26 : -9, k === 1 ? GRAVITY : 9)) - (k === 1 ? GRAVITY : 0));
        drift = cut ? [0, 0, 0] : speed;
        seen = now;
      }
      toModel.copy(model.matrixWorld).invert();
      rotation.setFromMatrix4(toModel);
      arms.forEach(({ bone, hand, middle, stack }, arm) => {
        shift.copy(middle).transformDirection(bone.matrixWorld).multiplyScalar(middle.length());
        a.setFromMatrixPosition(bone.matrixWorld).sub(origin).divideScalar(scale).add(shift);
        b.setFromMatrixPosition(hand.matrixWorld).sub(origin).divideScalar(scale).add(shift);
        for (const [ring, hit] of stack.update(a.toArray(), b.toArray(), delta, pull)) knocks.push([arm * PER_ARM + ring, hit]);
        b.sub(a).normalize();
        stack.rings.forEach((ring, i) => {
          spot.fromArray(ring.at).multiplyScalar(scale).add(origin).applyMatrix4(toModel);
          normal.set(b.x + ring.lean[0], b.y + ring.lean[1], b.z + ring.lean[2]).applyMatrix3(rotation).normalize();
          turn.setFromUnitVectors(face, normal).multiply(own.setFromAxisAngle(face, ring.spin));
          mesh.setMatrixAt(arm * PER_ARM + i, matrix.compose(spot, turn, down.setScalar(ring.radius / mid)));
        });
      });
      mesh.instanceMatrix.needsUpdate = true;
      return knocks;
    },
    dispose() { wire.dispose(); mesh.dispose(); mesh.removeFromParent(); },
  };
}
