// Venus's arms from above the elbow down to the wrist, made again. Her own skin there is too coarse to bend: an elbow of
// flat facets, and a wrist pinched shut when her hand turns. Hers are swept in even rings, held by three bones she did
// not have: one in the elbow that takes half of the bend, and two along the forearm that share out the turn of her hand.
// The joints themselves, and every animation of them, stay as they were.
//
// Lengths are in the model's own units, measured along her arm from the elbow: her shoulder is behind it, her wrist ahead.
import { clean, extend, ramp, reskin } from './venus-hands.js?v=swing-v1';
import { muscle } from './venus-muscle.js?v=shoulders-v1';

export const START = -.200; // Where her own skin hands over, below her armpit.
const AROUND = 40, EVERY = .006, BEND = .052;
export const TWISTS = [{ at: .42, share: .4 }, { at: .84, share: .8 }]; // How far down her forearm, and how much of her hand's turn.
// Half her arm's width across the elbow's hinge, and half its depth.
const SIZE = [
  [-.155, .0520, .0560], [-.100, .0500, .0530], [-.050, .0490, .0480], [0, .0490, .0440], [.040, .0510, .0465], [.080, .0490, .0460],
  [.120, .0445, .0425], [.160, .0390, .0375], [.200, .0345, .0325], [.240, .0320, .0285], [.290, .0310, .0262],
];
const mix = (a, b, t) => a + (b - a) * t;
const size = (s, n) => {
  let k = 0;
  while (k < SIZE.length - 2 && SIZE[k + 1][0] < s) k++;
  const at = i => SIZE[Math.max(0, Math.min(SIZE.length - 1, i))][n], t = Math.max(0, Math.min(1, (s - SIZE[k][0]) / (SIZE[k + 1][0] - SIZE[k][0])));
  const [a, b, c, d] = [at(k - 1), at(k), at(k + 1), at(k + 2)];
  return b + .5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a)));
};

// How her arm holds the skin at each place along it: [upper arm, elbow, forearm], adding up to one.
export function elbowHold(s) {
  const u = Math.max(0, Math.min(1, (s + BEND) / (2 * BEND)));
  return [(1 - u) ** 2, 2 * u * (1 - u), u * u];
}

// A bone that works out its own pose from others whenever the skeleton is brought up to date, whatever posed them.
function helperBone(THREE, name, parent, position, follow) {
  const bone = new THREE.Bone();
  bone.name = name;
  bone.position.copy(position);
  const update = bone.updateMatrixWorld;
  bone.updateMatrixWorld = function (force) { follow(bone); update.call(bone, force); };
  parent.add(bone);
  return bone;
}

export function rebuildArms(THREE, hands) {
  const { body, shape, first, each } = hands, { geometry } = body;
  const bones = [...body.skeleton.bones], inverses = [...body.skeleton.boneInverses];
  const find = name => bones.findIndex(bone => clean(bone.name) === name);
  const { position, skinIndex, skinWeight } = geometry.attributes, count = position.count;
  const V = (...at) => new THREE.Vector3(...at);
  const added = { position: [], normal: [], uv: [], skinIndex: [], skinWeight: [] }, gone = new Uint8Array(count), faces = [], cuts = [];
  const isHand = i => i >= first && i < first + each * 2;

  ['l', 'r'].forEach((side, which) => {
    const mirror = which ? -1 : 1, upper = find('armstretch' + side), fore = find('forearmstretch' + side), hand = find('hand' + side);
    const place = bone => V().setFromMatrixPosition(inverses[bone].clone().invert());
    const S = place(upper), E = place(fore), W = place(hand), long = W.distanceTo(E);
    const along = E.clone().sub(S).normalize(), on = W.clone().sub(E).normalize();
    const toHand = inverses[hand], toModel = toHand.clone().invert();

    // The bones, each where her elbow or forearm already is.
    const elbowRest = bones[fore].quaternion.clone(), handRest = bones[hand].quaternion.clone().invert(), turn = new THREE.Quaternion();
    bones.push(helperBone(THREE, 'elbow_half_' + side, bones[upper], bones[fore].position, bone => bone.quaternion.copy(elbowRest).slerp(bones[fore].quaternion, .5)));
    inverses.push(inverses[fore].clone());
    const elbow = bones.length - 1;
    const twists = TWISTS.map(({ at, share }, n) => {
      bones.push(helperBone(THREE, `forearm_twist${n + 1}_${side}`, bones[fore], V(0, long * at, 0), bone => {
        turn.copy(bones[hand].quaternion).multiply(handRest);
        let angle = 2 * Math.atan2(turn.y, turn.w);
        if (angle > Math.PI) angle -= Math.PI * 2; else if (angle < -Math.PI) angle += Math.PI * 2;
        bone.quaternion.set(0, Math.sin(angle * share / 2), 0, Math.cos(angle * share / 2));
      }));
      inverses.push(new THREE.Matrix4().makeTranslation(0, -long * at, 0).multiply(inverses[fore]));
      return bones.length - 1;
    });
    // [bone, weight] pairs for a place along her arm, `y` being how far past her wrist it is.
    const heldBy = (s, y) => {
      const [a, b, c] = elbowHold(s), t = s / long, palm = ramp(-.022, .014, y);
      const one = ramp(.12, TWISTS[0].at, t), two = ramp(TWISTS[0].at, TWISTS[1].at, t);
      return [[upper, a], [elbow, b], [fore, c * (1 - one)], [twists[0], c * one * (1 - two)], [twists[1], c * two * (1 - palm)], [hand, c * palm]];
    };

    // Across her arm at the elbow: along its hinge, outward, and toward the front.
    const hinge = V().crossVectors(along, on).normalize();
    if (hinge.x * mirror < 0) hinge.negate();
    const front = V().crossVectors(hinge, along).normalize();
    if (front.z < 0) front.negate();
    const spot = V(), local = V();

    const ringAt = s => {
      const near = Math.max(0, Math.min(1, (s + .05) / .1)), axis = along.clone().lerp(on, near).normalize();
      const middle = s < -.05 ? E.clone().addScaledVector(along, s) : s > .05 ? E.clone().addScaledVector(on, s)
        : E.clone().addScaledVector(along, -.05 * (1 - near) ** 2).addScaledVector(on, .05 * near ** 2);
      middle.addScaledVector(front, .011 * ramp(-.17, -.02, s) * ramp(.24, .06, s));
      // Her wrist leads into her hand, which is set at a slight angle.
      const wrist = ramp(long - .07, long - .005, s);
      middle.lerp(V(0, s - long, -.0015).applyMatrix4(toModel), wrist);
      axis.lerp(V(0, 1, 0).transformDirection(toModel), wrist).normalize();
      const wide = hinge.clone().addScaledVector(axis, -hinge.dot(axis)).normalize(), deep = V().crossVectors(wide, axis).normalize();
      if (deep.dot(front) < 0) deep.negate();
      return { s, middle, wide, deep };
    };
    // Her forearm turns with her palm, so that it is broad where her wrist is.
    const last = ringAt(long), thumb = V(mirror, 0, 0).transformDirection(toModel);
    let lay = Math.atan2(thumb.dot(last.deep), thumb.dot(last.wide));
    if (lay > Math.PI / 2) lay -= Math.PI; else if (lay < -Math.PI / 2) lay += Math.PI;
    const designed = ({ s }, angle) => {
      const at = angle - lay * ramp(.05, long - .02, s), w = size(s, 1), d = size(s, 2);
      const back = Math.max(0, -Math.sin(angle)), outer = Math.max(0, Math.cos(angle));
      return 1 / Math.hypot(Math.cos(at) / w, Math.sin(at) / d) + muscle(s, angle) + .0035 * back ** 6 * Math.exp(-(((s + .004) / .020) ** 2)) + .0030 * outer ** 3 * Math.exp(-(((s - .055) / .045) ** 2));
    };
    const out = ({ wide, deep }, angle) => wide.clone().multiplyScalar(Math.cos(angle)).addScaledVector(deep, Math.sin(angle));
    // Out from the middle of her wrist to the skin of her new hand.
    const sculpted = (ring, angle) => {
      const way = out(ring, angle);
      let far = .02;
      for (let n = 0; n < 9; n++) {
        local.copy(ring.middle).addScaledVector(way, far).applyMatrix4(toHand);
        far = Math.max(.01, Math.min(.06, far - shape(local.x * mirror, local.y, local.z)));
      }
      return far;
    };

    // Her own skin near where it hands over.
    const arm = new Set([upper, fore, hand, ...bones.flatMap((bone, i) => (new RegExp(`^(?:bone|c.*\\d)${side}$`).test(clean(bone.name)) ? [i] : []))]);
    const mine = i => {
      let held = 0;
      for (let k = 0; k < 4; k++) if (arm.has(skinIndex.getComponent(i, k))) held += skinWeight.getComponent(i, k);
      return held > .5;
    };
    const reach = new Float32Array(count).fill(-1); // How far along, for corners of this arm.
    for (let i = 0; i < count; i++) if (!isHand(i) && mine(i)) reach[i] = 10 + spot.fromBufferAttribute(position, i).sub(E).dot(along);
    const own = [], { index } = geometry;
    for (let t = 0; t < index.count; t += 3) {
      const corners = [0, 1, 2].map(k => index.getX(t + k));
      if (corners.every(i => reach[i] > 10 - .32 && reach[i] < 10)) own.push(corners.map(i => V().fromBufferAttribute(position, i)));
    }
    const ray = new THREE.Ray(), hit = V(), stations = [-.065, -.045, -.025, -.005, .015, .05, .10].map(v => START + v);
    const found = stations.map(s => {
      const ring = ringAt(s);
      let radii = Array.from({ length: AROUND }, (_, j) => {
        ray.set(ring.middle, out(ring, j / AROUND * Math.PI * 2));
        let far = Infinity;
        for (const [a, b, c] of own) if (ray.intersectTriangle(a, b, c, false, hit)) far = Math.min(far, hit.distanceTo(ring.middle));
        return far < .13 ? far : designed(ring, j / AROUND * Math.PI * 2);
      });
      for (let pass = 0; pass < 14; pass++) radii = radii.map((r, j) => (radii[(j + AROUND - 1) % AROUND] + 2 * r + radii[(j + 1) % AROUND]) / 4);
      return radii;
    });
    for (let pass = 0; pass < 3; pass++) for (let k = 1; k < found.length - 1; k++) found[k] = found[k].map((r, j) => (found[k - 1][j] + 2 * r + found[k + 1][j]) / 4);
    const measured = (s, angle) => {
      const at = ((angle / (Math.PI * 2)) % 1 + 1) % 1 * AROUND, j = Math.floor(at), f = at - j;
      let k = 0;
      while (k < stations.length - 2 && stations[k + 1] < s) k++;
      const t = Math.max(0, Math.min(1, (s - stations[k]) / (stations[k + 1] - stations[k]))), take = list => mix(list[j % AROUND], list[(j + 1) % AROUND], f);
      return mix(take(found[k]), take(found[k + 1]), t);
    };
    const radius = (ring, angle) => {
      const { s } = ring, skin = ramp(START + .09, START - .01, s), palm = ramp(long - .075, long - .025, s);
      let r = designed(ring, angle);
      if (skin) r = mix(r, measured(s, angle), skin);
      if (palm) r = mix(r, sculpted(ring, angle), palm);
      return r;
    };

    // The rings, starting a little inside her own skin and ending a little inside her hand.
    const from = START - .012, to = long + .004, ROWS = Math.ceil((to - from) / EVERY), base = count + added.position.length / 3;
    const rings = Array.from({ length: ROWS + 1 }, (_, i) => {
      const ring = ringAt(mix(from, to, i / ROWS)), y = ring.s - long;
      ring.sink = .0026 * ramp(START + .002, START - .010, ring.s) + .003 * ramp(-.012, .004, y);
      ring.points = Array.from({ length: AROUND }, (_, j) => {
        const angle = j / AROUND * Math.PI * 2;
        return ring.middle.clone().addScaledVector(out(ring, angle), radius(ring, angle));
      });
      return ring;
    });
    rings.forEach((ring, i) => ring.points.forEach((p, j) => {
      const a = rings[Math.max(0, i - 1)].points[j], b = rings[Math.min(ROWS, i + 1)].points[j];
      const normal = b.clone().sub(a).cross(ring.points[(j + 1) % AROUND].clone().sub(ring.points[(j + AROUND - 1) % AROUND])).normalize();
      const way = out(ring, j / AROUND * Math.PI * 2);
      if (normal.dot(way) < 0) normal.negate();
      added.position.push(...p.clone().addScaledVector(way, -ring.sink).toArray());
      added.normal.push(...normal.toArray());
      added.uv.push(j / AROUND, i / ROWS);
      local.copy(p).applyMatrix4(toHand);
      const held = heldBy(ring.s, ring.s > long - .05 ? local.y : -1).filter(([, w]) => w > 1e-4).sort((m, n) => n[1] - m[1]).slice(0, 4), total = held.reduce((sum, [, w]) => sum + w, 0);
      for (let k = 0; k < 4; k++) { added.skinIndex.push(held[k]?.[0] ?? 0); added.skinWeight.push((held[k]?.[1] ?? 0) / total); }
    }));
    const [a, b, c] = [rings[1].points[0], rings[1].points[1], rings[2].points[0]].map(p => p.clone());
    const outward = b.sub(a).cross(c.sub(a)).dot(out(rings[1], 0)) > 0;
    for (let i = 0; i < ROWS; i++) for (let j = 0; j < AROUND; j++) {
      const k = (j + 1) % AROUND, [p, q, r, s] = [base + i * AROUND + j, base + i * AROUND + k, base + (i + 1) * AROUND + j, base + (i + 1) * AROUND + k];
      faces.push(...(outward ? [p, q, r, q, s, r] : [p, r, q, q, r, s]));
    }

    // The end of her own skin settles onto the first of them, and is held by her upper arm alone.
    const settle = (p, normal) => {
      const s = p.clone().sub(E).dot(along), share = ramp(START - .065, START - .012, s);
      if (!share) return 0;
      const ring = ringAt(s), way = p.clone().sub(ring.middle), angle = Math.atan2(way.dot(ring.deep), way.dot(ring.wide)), flat = out(ring, angle);
      p.addScaledVector(flat, (radius(ring, angle) - .0022 * ramp(START - .006, START, s) - way.dot(flat)) * share);
      const e = .004, next = ringAt(s + e), turned = angle + .08;
      const up = next.middle.clone().addScaledVector(out(next, angle), radius(next, angle)).sub(ring.middle.clone().addScaledVector(flat, radius(ring, angle)));
      const face = up.cross(ring.middle.clone().addScaledVector(out(ring, turned), radius(ring, turned)).sub(ring.middle.clone().addScaledVector(flat, radius(ring, angle)))).normalize();
      if (face.dot(flat) < 0) face.negate();
      normal.lerp(face, share).normalize();
      return share;
    };
    for (let i = 0; i < count; i++) if (reach[i] > 0 && reach[i] - 10 > START) gone[i] = 1;
    cuts.push({ reach, settle, upper });
  });

  // Her own skin is cut off square where the rings begin, and the cut edge gets corners of its own.
  const { index } = geometry, kept = [], edges = new Map(), old = geometry.attributes.normal;
  let next = count + added.position.length / 3;
  for (let t = 0; t < index.count; t += 3) {
    const corners = [index.getX(t), index.getX(t + 1), index.getX(t + 2)], lost = corners.filter(i => gone[i]).length;
    if (!lost) { kept.push(...corners); continue; }
    if (lost === 3) continue;
    const { reach } = cuts.find(cut => corners.some(i => gone[i] && cut.reach[i] > 0)), loop = [];
    corners.forEach((i, k) => {
      const j = corners[(k + 1) % 3];
      if (!gone[i]) loop.push(i);
      if (gone[i] === gone[j]) return;
      const [keep, drop] = gone[i] ? [j, i] : [i, j], key = keep + ':' + drop;
      if (!edges.has(key)) {
        // A corner that is not of this arm has no place along it, so the cut stays by it.
        const f = reach[keep] > 0 ? (10 + START - reach[keep]) / (reach[drop] - reach[keep]) : 0;
        for (const [name, list] of [['position', added.position], ['normal', added.normal], ['uv', added.uv]]) {
          const attribute = geometry.attributes[name];
          for (let n = 0; n < (name === 'uv' ? 2 : 3); n++) list.push(attribute ? mix(attribute.getComponent(keep, n), attribute.getComponent(drop, n), f) : 0);
        }
        for (let n = 0; n < 4; n++) { added.skinIndex.push(skinIndex.getComponent(keep, n)); added.skinWeight.push(skinWeight.getComponent(keep, n)); }
        edges.set(key, next++);
      }
      loop.push(edges.get(key));
    });
    for (let k = 1; k + 1 < loop.length; k++) kept.push(loop[0], loop[k], loop[k + 1]);
  }
  const normals = { get: i => V().fromBufferAttribute(old, i) };
  for (const { reach, settle, upper } of cuts) {
    const finish = (p, normal, hold) => {
      const share = settle(p, normal);
      if (share) hold(share, upper);
      return share;
    };
    for (let i = 0; i < count; i++) {
      if (!(reach[i] > 0) || gone[i]) continue;
      const p = V().fromBufferAttribute(position, i), normal = normals.get(i);
      if (!finish(p, normal, share => blendHold(share, upper, k => skinIndex.getComponent(i, k), k => skinWeight.getComponent(i, k), (k, bone, w) => { skinIndex.setComponent(i, k, bone); skinWeight.setComponent(i, k, w); }))) continue;
      position.setXYZ(i, ...p.toArray());
      old.setXYZ(i, ...normal.toArray());
    }
    for (const [key, id] of edges) {
      if (!(reach[+key.split(':')[1]] > 0)) continue;
      const n = id - count, p = V().fromArray(added.position, n * 3), normal = V().fromArray(added.normal, n * 3).normalize();
      finish(p, normal, share => blendHold(share, upper, k => added.skinIndex[n * 4 + k], k => added.skinWeight[n * 4 + k], (k, bone, w) => { added.skinIndex[n * 4 + k] = bone; added.skinWeight[n * 4 + k] = w; }));
      p.toArray(added.position, n * 3);
      normal.toArray(added.normal, n * 3);
    }
  }

  // Her hand joins on to the turning forearm rather than a still one.
  const { body: skin } = hands;
  for (let i = first; i < first + each * 2; i++) {
    const side = i < first + each ? 'l' : 'r', fore = find('forearmstretch' + side), twist = find('forearmtwist2' + side);
    for (let k = 0; k < 4; k++) if (skinIndex.getComponent(i, k) === fore) skinIndex.setComponent(i, k, twist);
  }
  skin.geometry = extend(THREE, geometry, added, kept.concat(faces));
  reskin(THREE, body, bones, inverses);
}

// Moves `share` of a corner's weight to one bone.
function blendHold(share, bone, boneAt, weightAt, set) {
  const held = new Map([[bone, share]]);
  for (let k = 0; k < 4; k++) if (weightAt(k)) held.set(boneAt(k), (held.get(boneAt(k)) ?? 0) + weightAt(k) * (1 - share));
  const most = [...held].sort((a, b) => b[1] - a[1]).slice(0, 4), total = most.reduce((sum, [, w]) => sum + w, 0);
  for (let k = 0; k < 4; k++) set(k, most[k]?.[0] ?? 0, (most[k]?.[1] ?? 0) / total);
}
