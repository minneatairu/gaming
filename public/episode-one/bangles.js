// Five thin bangles on each arm, loose enough to slide, tilt and roll, no two alike. Each ring's centre is a weight that gravity
// and the swing of her arm throw about; the arm inside it only stops it going too far. So the rings
// drop to her hand when it hangs, run back toward the elbow when it lifts, and knock as they stack.
//
// Lengths are in the model's own units (she stands 2.35 tall), measured from biped-optimized.glb.
export const PER_ARM = 5, WIRE = .0024;
const GRAVITY = 13, STEP = 1 / 120, HANDOFF = .97, CREASE = .07;
// How thick her forearm is, elbow (0) to wrist (1), and where its middle lies from the bone.
const THICKNESS = [[.05, .066], [.14, .071], [.3, .068], [.46, .060], [.62, .051], [.78, .0415], [.94, .0355], [1.1, .047]];
const MIDDLE = { l: [0, 0, .003], r: [0, 0, .003] };
const clamp = (n, a, b) => Math.min(b, Math.max(a, n));
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = v => { const size = Math.hypot(...v) || 1; return v.map(n => n / size); };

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
    // The loosest rides nearest her elbow, so each can slide as far up as her arm lets it.
    radius: .0540 + .0017 * (count - 1 - i) + random() * .001, at: null, speed: [0, 0, 0], along: 0,
    lean: [0, 0, 0], sway: [0, 0, 0], spin: random() * Math.PI * 2, roll: 0,
    // Which way each one sags when nothing else decides it, and how far.
    tip: i * 2.4 + random(), sag: .2 + random() * .3,
    // How it wobbles, how much air and skin hold it back, and how hard a swing throws it.
    beat: 13 + random() * 11, calm: .13 + random() * .1, drag: .8 + random() * 1.6, grip: .13 + random() * .09, toss: .08 + random() * .14,
    // No bangle is quite flat, so each holds a different distance from the one above it.
    gap: WIRE * 2 + .001 + random() * .0085, touching: true, stacked: true, crowded: true,
  }));
  for (const ring of rings) {
    ring.wedge = CREASE;
    while (ring.wedge < .7 && armThickness(ring.wedge) > ring.radius - WIRE) ring.wedge += .005;
  }
  // How far each ring must stay from the last one on her arm.
  let below = [];
  const measure = () => {
    below = rings.map(() => 0);
    for (let i = rings.length - 2; i >= 0; i--) below[i] = below[i + 1] + rings[i + 1].gap;
  };
  measure();
  let last = null, limit = 1; // `limit` is how far down her arm the rings may come, when her other hand holds them back.
  const knocks = [];
  const place = (elbow, axis, length) => rings.forEach((ring, i) => {
    ring.along = length * HANDOFF - below[i];
    ring.at = elbow.map((v, k) => v + axis[k] * ring.along);
    ring.speed = [0, 0, 0];
    ring.lean = [0, 0, 0];
    ring.sway = [0, 0, 0];
    ring.roll = 0;
  });
  function step(elbow, axis, length, carried, pull) {
    const weight = Math.hypot(...pull);
    for (const ring of rings) {
      const before = ring.at;
      const next = before.map((v, k) => v + (ring.speed[k] = ring.speed[k] * (1 - ring.drag * STEP) + pull[k] * STEP) * STEP);
      const from = next.map((v, k) => v - elbow[k]);
      let along = from[0] * axis[0] + from[1] * axis[1] + from[2] * axis[2];
      const side = from.map((v, k) => v - axis[k] * along), off = Math.hypot(...side);
      // Tilted, a ring has less room around her arm.
      const tilt = ring.lean[0] ** 2 + ring.lean[1] ** 2 + ring.lean[2] ** 2;
      const room = Math.max(.001, ring.radius * (1 - .3 * tilt) - WIRE - armThickness(along / length));
      const touching = off > room;
      if (touching) {
        for (let k = 0; k < 3; k++) side[k] *= room / off;
        // Skin holds a ring back a little: it stays on a level arm and runs down a sloping one.
        const slide = along - ring.along, held = ring.grip * weight * STEP * STEP;
        along = ring.along + Math.sign(slide) * Math.max(0, Math.abs(slide) - held);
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
    // Her hand stops them at one end, and at the other each stops where her arm grows too thick for it.
    const top = length * Math.min(HANDOFF, limit);
    let foot = 0;
    const stops = rings.map(ring => foot = Math.max(length * ring.wedge, foot + (foot ? ring.gap : 0)));
    for (let pass = 0; pass < 4; pass++) {
      for (let i = 0; i < rings.length; i++) {
        const ring = rings[i];
        ring.next = clamp(ring.next, Math.min(stops[i], top - below[i]), top - below[i]);
        if (!i) continue;
        const previous = rings[i - 1], overlap = previous.next + ring.gap - ring.next;
        if (overlap > 0) { previous.next -= overlap / 2; ring.next += overlap / 2; }
      }
    }
    const heavy = Math.hypot(...pull) || 1, fall = pull.map(v => v / heavy), droop = dot(axis, fall);
    // Two directions across her arm, to sag along.
    const across = Math.abs(axis[1]) < .9 ? unit(cross(axis, [0, 1, 0])) : unit(cross(axis, [1, 0, 0])), up = cross(across, axis);
    rings.forEach((ring, i) => {
      const at = ring.side.map((v, k) => v + elbow[k] + axis[k] * ring.next);
      const speed = at.map((v, k) => (v - ring.before[k]) / STEP);
      const upper = rings[i - 1], stacked = !upper || ring.next - upper.next < ring.gap * 1.03;
      let hit = ring.landed * .55;
      if (stacked && !ring.stacked) hit = Math.max(hit, upper.pace - ring.pace);
      ring.stacked = stacked;
      if (hit > .22) knocks.push([i, hit]);
      // Her arm moving under it rolls it round; off her arm it keeps turning by itself.
      const reach = Math.hypot(...ring.side);
      if (ring.touching && reach > 1e-4) {
        const way = cross(axis, ring.side), slip = way.reduce((sum, v, k) => sum + v / reach * (carried[k] - speed[k]), 0);
        ring.roll += (clamp(slip / ring.radius * 2.2, -14, 14) - ring.roll) * .05;
      } else ring.roll *= .997;
      if (Math.abs(ring.roll) < .03) ring.roll = 0;
      ring.spin += ring.roll * STEP;
      ring.tip += ring.roll * STEP * .5;
      // It hangs from the top of her arm, sags its own way, and is thrown back by a swing. A spring
      // brings it there, so it overshoots and wobbles before it settles.
      const most = Math.sqrt(Math.max(.01, (ring.radius / (armThickness(ring.next / length) + WIRE)) ** 2 - 1)) * .8;
      const ca = Math.cos(ring.tip) * ring.sag, sa = Math.sin(ring.tip) * ring.sag;
      for (let k = 0; k < 3; k++) {
        const hang = -(fall[k] - axis[k] * droop) * droop * .85;
        const want = hang + across[k] * ca + up[k] * sa + clamp((speed[k] - carried[k]) * ring.toss, -.5, .5);
        ring.sway[k] += ((want - ring.lean[k]) * ring.beat * ring.beat - 2 * ring.calm * ring.beat * ring.sway[k]) * STEP;
        ring.lean[k] += ring.sway[k] * STEP;
      }
      const flat = dot(ring.lean, axis);
      for (let k = 0; k < 3; k++) ring.lean[k] -= axis[k] * flat;
      const size = Math.hypot(...ring.lean);
      if (size > most) for (let k = 0; k < 3; k++) { ring.lean[k] *= most / size; ring.sway[k] *= .6; }
      ring.along = ring.next;
      ring.at = at;
      ring.speed = speed;
    });
    // Neighbours may cross a little, as rings of different sizes do, but knock before they swap over.
    for (let i = 1; i < rings.length; i++) {
      const a = rings[i - 1], b = rings[i], limit = (b.along - a.along) / b.radius + .24;
      const apart = b.lean.map((v, k) => v - a.lean[k]), size = Math.hypot(...apart), crowded = size > limit;
      if (crowded) {
        const closing = apart.reduce((sum, v, k) => sum + v / size * (b.sway[k] - a.sway[k]), 0);
        for (let k = 0; k < 3; k++) {
          const push = apart[k] / size;
          a.lean[k] += push * (size - limit) / 2; b.lean[k] -= push * (size - limit) / 2;
          if (closing > 0) { a.sway[k] += push * closing * .65; b.sway[k] -= push * closing * .65; }
        }
        const hit = closing * b.radius;
        if (!b.crowded && hit > .22) knocks.push([i, hit]);
      }
      b.crowded = crowded;
    }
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
      last = { elbow: [...elbow], axis, length };
      return knocks;
    },
    reset() { last = null; },
    hold(along = 1) { limit = along; },
    // The ring nearest her hand comes off, and goes on again there.
    take() { const ring = rings.pop(); measure(); return ring; },
    give(ring) {
      rings.push(ring);
      measure();
      if (!last) return;
      ring.along = last.length * HANDOFF;
      ring.at = last.elbow.map((v, k) => v + last.axis[k] * ring.along);
      for (const still of [ring.speed, ring.lean, ring.sway]) still.fill(0);
      ring.roll = 0;
      ring.touching = ring.stacked = ring.crowded = true;
    },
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
  arms.forEach(({ stack }, arm) => stack.rings.forEach((ring, i) => { ring.slot = arm * PER_ARM + i; }));
  let carried = null;
  const toModel = new THREE.Matrix4(), origin = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3(), shift = new THREE.Vector3();
  const spot = new THREE.Vector3(), normal = new THREE.Vector3(), turn = new THREE.Quaternion(), own = new THREE.Quaternion(), size = new THREE.Vector3();
  const face = new THREE.Vector3(0, 0, 1), matrix = new THREE.Matrix4(), down = new THREE.Vector3(), rotation = new THREE.Matrix3();
  let seen = null, drift = [0, 0, 0], pull = [0, -GRAVITY, 0];
  const knocks = [];
  const eye = new THREE.Vector3(), centre = new THREE.Vector3(), across = new THREE.Vector3();
  let eyeKnown = false;
  // Somewhere for star flares to sit on one arm's rings: the edge nearest the camera, a little to
  // either side of it, so a flare runs round the ring as the light on real metal would.
  const SPOTS = 5;
  const flares = arm => ({
    isMesh: true, name: 'loose_rings', geometry: { attributes: { position: { count: PER_ARM * SPOTS } } },
    getVertexPosition(at, out) {
      const { rings } = arms[arm].stack;
      mesh.getMatrixAt(rings[Math.floor(at / SPOTS) % rings.length].slot, matrix);
      centre.setFromMatrixPosition(matrix);
      normal.setFromMatrixColumn(matrix, 2).normalize();
      if (eyeKnown) out.copy(eye).sub(centre); else out.set(0, 0, 1);
      out.addScaledVector(normal, -out.dot(normal));
      if (out.lengthSq() < 1e-8) out.setFromMatrixColumn(matrix, 0);
      out.normalize();
      const angle = (at % SPOTS / (SPOTS - 1) - .5) * 1.8, reach = size.setFromMatrixColumn(matrix, 0).length() * (mid + WIRE);
      across.crossVectors(normal, out).multiplyScalar(Math.sin(angle));
      return out.multiplyScalar(Math.cos(angle)).add(across).multiplyScalar(reach).add(centre);
    },
    localToWorld: point => mesh.localToWorld(point),
  });
  return {
    mesh,
    flares: [flares(0), flares(1)],
    // Where the camera is, in the world.
    facing(position) { eye.copy(position); mesh.worldToLocal(eye); eyeKnown = true; },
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
        for (const [ring, hit] of stack.update(a.toArray(), b.toArray(), delta, pull)) knocks.push([stack.rings[ring].slot, hit]);
        b.sub(a).normalize();
        stack.rings.forEach(ring => {
          spot.fromArray(ring.at).multiplyScalar(scale).add(origin).applyMatrix4(toModel);
          normal.set(b.x + ring.lean[0], b.y + ring.lean[1], b.z + ring.lean[2]).applyMatrix3(rotation).normalize();
          turn.setFromUnitVectors(face, normal).multiply(own.setFromAxisAngle(face, ring.spin));
          mesh.setMatrixAt(ring.slot, matrix.compose(spot, turn, down.setScalar(ring.radius / mid)));
        });
      });
      if (carried) {
        spot.copy(carried.at).applyMatrix4(toModel);
        normal.copy(carried.facing).applyMatrix3(rotation).normalize();
        mesh.setMatrixAt(carried.ring.slot, matrix.compose(spot, turn.setFromUnitVectors(face, normal), down.setScalar(carried.ring.radius / mid)));
      }
      mesh.instanceMatrix.needsUpdate = true;
      return knocks;
    },
    count: arm => arms[arm].stack.rings.length,
    // Her other hand keeps the rings from coming further down her forearm than this, elbow (0) to wrist (1).
    hold(arm, along) { arms[arm].stack.hold(along); },
    // One bangle off an arm, carried in her fingers, and on to an arm. Places are in the world.
    take(arm) { carried ??= { ring: arms[arm].stack.take(), at: new THREE.Vector3(), facing: new THREE.Vector3(0, 1, 0) }; },
    carry(at, facing) { if (carried) { carried.at.copy(at); carried.facing.copy(facing); } },
    give(arm) { if (carried) arms[arm].stack.give(carried.ring); carried = null; },
    dispose() { wire.dispose(); mesh.dispose(); mesh.removeFromParent(); },
  };
}
