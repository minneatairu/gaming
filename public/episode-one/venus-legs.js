// Venus's idle had her standing in a crouch, with one knee fallen in. Here her hips rise until her legs are nearly
// straight, her knees come into line between hip and ankle, and her feet stay where they were, turned as they were. Her
// walk is left as it was animated, apart from easeSnaps. The clips are copies: her sisters keep theirs.
export const STRAIGHT = 11; // The least her knees bend, in degrees, unless her idle already had them straighter.
export const STANCE = .72; // How far apart her feet are when she stands still, next to her hip joints.
const LEVEL = .75; // How much of the tilt of her hips goes when she stands still.
const clean = name => String(name || '').replace(/[^a-z0-9]/gi, '').toLowerCase();

// How far apart hip and ankle are when the knee between them is bent by so many degrees.
export const reachAt = (thigh, shin, bend) => Math.sqrt(thigh * thigh + shin * shin + 2 * thigh * shin * Math.cos(bend * Math.PI / 180));

// Blends every key of a walk with its neighbours, round the loop. Returns a new track that ends just as it begins.
export function evenTrack(track, passes) {
  const size = track.getValueSize(), count = track.times.length - 1, next = track.clone();
  if (count < 8 || (size === 3 && /\.scale$/.test(track.name))) return next;
  let keys = Array.from({ length: count }, (_, i) => Array.from(track.values.slice(i * size, i * size + size)));
  const like = (a, b) => size === 4 && a.reduce((sum, n, k) => sum + n * b[k], 0) < 0 ? a.map(n => -n) : a;
  for (let pass = 0; pass < passes; pass++) keys = keys.map((key, i) => {
    const before = like(keys[(i + count - 1) % count], key), after = like(keys[(i + 1) % count], key);
    const mixed = key.map((n, k) => (before[k] + 2 * n + after[k]) / 4), long = size === 4 ? Math.hypot(...mixed) : 1;
    return mixed.map(n => n / long);
  });
  for (let i = 1; i < count; i++) keys[i] = like(keys[i], keys[i - 1]);
  next.values.set([...keys.flat(), ...like(keys[0], keys[count - 1])]);
  return next;
}

// Her walk is her animator's own. Only where a knee gives way all at once as its foot pushes off, half of its bend in a
// single frame, are the few keys around it eased. `bends` has each knee's bend at every key, and `names` the bones of its leg.
const AROUND = 4, EASE = 6;
export function easeSnaps(clip, legs) {
  const next = clip.clone();
  for (const { bends, names } of legs) {
    const count = bends.length - 1, jumps = Array.from({ length: count }, (_, i) => bends[(i + 1) % count] - bends[i]), snap = jumps.indexOf(Math.max(...jumps)) + .5;
    next.tracks = next.tracks.map(track => {
      if (!names.some(name => track.name === name + '.quaternion') || track.times.length !== count + 1) return track;
      const eased = evenTrack(track, EASE), a = [0, 0, 0, 0], made = track.clone();
      for (let i = 0; i <= count; i++) {
        const away = Math.abs(((i - snap) % count + count * 1.5) % count - count / 2), share = away < AROUND ? Math.cos(away / AROUND * Math.PI / 2) ** 2 : 0;
        if (!share) continue;
        const own = a.map((_, k) => track.values[i * 4 + k]), soft = a.map((_, k) => eased.values[i * 4 + k]), way = own.reduce((sum, n, k) => sum + n * soft[k], 0) < 0 ? -1 : 1;
        const mixed = own.map((n, k) => n * (1 - share) + soft[k] * way * share), long = Math.hypot(...mixed);
        mixed.forEach((n, k) => { made.values[i * 4 + k] = n / long; });
      }
      return made;
    });
  }
  return next;
}

export function straightenLegs(THREE, model, animations) {
  const bones = new Map();
  model.traverse(node => { if (node.isBone && !bones.has(clean(node.name))) bones.set(clean(node.name), node); });
  const hips = bones.get('rootx'), spine = bones.get('spine01x'), legs = ['l', 'r'].map(side => ({ out: side === 'l' ? 1 : -1, chain: ['thighstretch', 'legstretch', 'foot'].map(name => bones.get(name + side)) }));
  if (!hips || legs.some(({ chain }) => chain.some(bone => !bone))) return animations;
  const moving = [hips, ...legs.flatMap(({ chain }) => chain)], stood = new Map();
  model.traverse(node => stood.set(node, [node.position.clone(), node.quaternion.clone(), node.scale.clone()]));
  // Everything below is worked out in the model's own space, where y is up and z ahead.
  const toModel = new THREE.Matrix4(), at = bone => new THREE.Vector3().setFromMatrixPosition(bone.matrixWorld).applyMatrix4(toModel);
  const facing = bone => bone.getWorldQuaternion(new THREE.Quaternion()), base = new THREE.Quaternion();
  const restore = () => { for (const [node, [position, quaternion, scale]] of stood) { node.position.copy(position); node.quaternion.copy(quaternion); node.scale.copy(scale); } };
  // What she stands in is brought up to date as well: it may just have been resized.
  const settle = () => { model.updateWorldMatrix(true, true); toModel.copy(model.matrixWorld).invert(); model.getWorldQuaternion(base); };
  // Turns a bone so that the next one lies along a direction.
  const aim = (bone, next, way) => {
    const now = at(next).sub(at(bone)).normalize().applyQuaternion(base), turn = new THREE.Quaternion().setFromUnitVectors(now, way.clone().normalize().applyQuaternion(base));
    bone.quaternion.copy(facing(bone.parent).invert().multiply(turn).multiply(facing(bone)));
    bone.updateMatrixWorld(true);
  };
  // Standing, one hip hung so far below the other that its knee had to buckle. Most of that tilt goes; her back stays as it was.
  const level = () => {
    const [left, right] = legs.map(({ chain: [hip] }) => at(hip)), tilt = Math.atan2(left.y - right.y, left.x - right.x), back = spine && facing(spine);
    const turn = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1).applyQuaternion(base), -tilt * LEVEL);
    hips.quaternion.copy(facing(hips.parent).invert().multiply(turn).multiply(facing(hips)));
    hips.updateMatrixWorld(true);
    if (spine) spine.quaternion.copy(facing(hips).invert().multiply(back));
    settle();
  };
  const result = animations.map(clip => {
    const tracks = clip.tracks.filter(track => moving.some(bone => track.name.startsWith(bone.name + '.')));
    if (!(clip.duration > 0) || !tracks.some(track => track.name === legs[0].chain[0].name + '.quaternion')) return clip;
    const keys = Math.max(...tracks.map(track => track.times.length));
    const times = tracks.find(track => track.times.length === keys).times;
    // Poses her straight from the clip's own tracks.
    const driven = clip.tracks.flatMap(track => {
      const dot = track.name.lastIndexOf('.'), node = model.getObjectByName(track.name.slice(0, dot)), part = track.name.slice(dot + 1);
      return node?.isBone && ['position', 'quaternion', 'scale'].includes(part) ? [[node[part], track.createInterpolant()]] : [];
    });
    const show = time => { for (const [value, track] of driven) value.fromArray(track.evaluate(time)); settle(); };
    if (keys > 9) {
      return easeSnaps(clip, legs.map(({ chain: [hip, knee, ankle] }) => ({
        names: [hip, knee, ankle].map(bone => bone.name),
        bends: Array.from(times, time => { show(time); return at(knee).sub(at(hip)).angleTo(at(ankle).sub(at(knee))) * 180 / Math.PI; }),
      })));
    }
    const frames = Array.from(times, time => {
      show(time);
      const feet = legs.map(({ chain: [hip, knee, ankle], out }) => {
        const c = at(ankle), b = at(knee), bend = b.clone().sub(at(hip)).angleTo(c.clone().sub(b)) * 180 / Math.PI;
        // Standing still, her feet come in under her hips, as far to one side as to the other.
        { const [left, right] = legs.map(({ chain }) => at(chain[0]).x); c.x = (left + right) / 2 + out * STANCE * Math.abs(left - right) / 2; }
        return { ankle: c, turn: facing(ankle), bend };
      });
      level();
      return legs.map(({ chain: [hip, knee, ankle] }, which) => {
        const foot = feet[which], a = at(hip), b = at(knee), c = foot.ankle, thigh = a.distanceTo(b), shin = b.distanceTo(at(ankle));
        const most = reachAt(thigh, shin, Math.min(foot.bend, STRAIGHT));
        return { ...foot, thigh, shin, room: Math.sqrt(Math.max(0, most * most - (a.x - c.x) ** 2 - (a.z - c.z) ** 2)) - (a.y - c.y) };
      });
    });
    // Her hips rise as far as both legs allow.
    const lift = frames.map(both => Math.max(0, Math.min(...both.map(({ room }) => room))));
    const made = new Map((spine ? [...moving, spine] : moving).map(bone => [bone, { position: [], quaternion: [] }])), last = new Map();
    times.forEach((time, i) => {
      show(time);
      level();
      const up = new THREE.Vector3(0, lift[i], 0).applyMatrix4(new THREE.Matrix4().extractRotation(model.matrixWorld)).multiplyScalar(model.getWorldScale(new THREE.Vector3()).x);
      hips.position.copy(hips.parent.worldToLocal(hips.getWorldPosition(new THREE.Vector3()).add(up)));
      hips.updateMatrixWorld(true);
      legs.forEach(({ chain: [hip, knee, ankle], out }, which) => {
        const { ankle: goal, thigh, shin, turn } = frames[i][which], from = at(hip), line = goal.clone().sub(from);
        const far = Math.min(line.length(), reachAt(thigh, shin, .2)), along = line.normalize();
        // The knee points the way her toes do, and never inward.
        const ahead = new THREE.Vector3(0, 0, 1).addScaledVector(new THREE.Vector3(out, 0, 0), .10);
        ahead.addScaledVector(along, -ahead.dot(along)).normalize();
        const cos = (thigh * thigh + far * far - shin * shin) / (2 * thigh * far), sin = Math.sqrt(Math.max(0, 1 - cos * cos));
        aim(hip, knee, along.clone().multiplyScalar(cos).addScaledVector(ahead, sin));
        aim(knee, ankle, goal.clone().sub(at(knee)));
        ankle.quaternion.copy(facing(knee).invert().multiply(turn));
        ankle.updateMatrixWorld(true);
      });
      for (const [bone, out] of made) {
        const q = bone.quaternion.clone();
        if (last.has(bone) && last.get(bone).dot(q) < 0) q.set(-q.x, -q.y, -q.z, -q.w);
        last.set(bone, q);
        out.position.push(...bone.position.toArray());
        out.quaternion.push(...q.toArray());
      }
    });
    restore();
    const next = clip.clone(), turned = [hips, ...(spine ? [spine] : [])], swapped = new Set([...turned.map(bone => bone.name + '.quaternion'), hips.name + '.position', ...legs.flatMap(({ chain }) => chain.map(bone => bone.name + '.quaternion'))]);
    next.tracks = next.tracks.filter(track => !swapped.has(track.name));
    next.tracks.push(new THREE.VectorKeyframeTrack(hips.name + '.position', times, made.get(hips).position));
    for (const bone of [...turned, ...legs.flatMap(({ chain }) => chain)]) next.tracks.push(new THREE.QuaternionKeyframeTrack(bone.name + '.quaternion', times, made.get(bone).quaternion));
    return next;
  });
  restore();
  model.updateMatrixWorld(true);
  return result;
}
