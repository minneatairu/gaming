// How Venus's arms swing as she walks. Her animator moved them from the elbow alone, like a hinge, with her upper arms
// still and held away from her. Here each arm swings as a real one does, from the shoulder and against the opposite
// leg, with her hand a little late and her fingers last of all.
const clean = name => String(name || '').replace(/[^a-z0-9]/gi, '').toLowerCase();
const DEGREE = Math.PI / 180;

// Traced from a person's casual walk, whose stride is as long as hers (CMU Graphics Lab Motion Capture Database, 104_19):
// left arm and then right, from when the opposite foot is furthest forward. Degrees, as an average and then the cosine and
// sine of one, two and three waves to a stride.
export const SWING = [
  {
    forward: [-4.8, 11.9, -13.6, -.9, -1.0, -.5, -1.5], // Her upper arm, from hanging straight down. It spends most of its time behind her.
    out: [3.6, 5.0, -.6, -.1, -.7, .1, .2],
    bend: [27.9, 12.1, -7.3, 2.8, -4.4, 2.1, .9], // It folds as it comes forward, and hangs almost still behind.
    inward: [-1.9, 21.8, -12.4, -1.8, -1.3, .5, 2.5], // Which way her forearm folds: across her in front, and out behind.
  },
  {
    forward: [-10.4, 14.1, -10.5, -1.0, -2.6, 0, -1.5],
    out: [5.0, 4.7, -.7, -.3, -1.2, 0, -.1],
    bend: [34.1, 7.9, -2.1, 1.7, -3.4, .4, .1],
    inward: [3.4, 13.5, -5.8, -1.0, -1.3, .3, .9],
  },
];
// Her hips are wider than that person's, so her arms hang further out to pass them. Also how much her hand and palm turn.
const CLEAR = [10.5, 11], GIRDLE = 3, WRIST = 3.5, ROLL = 6, CURL = 5;
// How late her hand and fingers are, as a share of her stride.
export const LATE = { hand: .06, finger: .13, joint: .025 };

const wave = ([mean, ...parts], t) => parts.reduce((sum, v, i) => {
  const angle = (i >> 1) * 2 * Math.PI * t + 2 * Math.PI * t;
  return sum + v * (i % 2 ? Math.sin(angle) : Math.cos(angle));
}, mean);

// One arm, `t` strides after the opposite foot was furthest forward: how far it is forward, out from her side, bent at the
// elbow and folded inward, how far her hand tips forward, and how far her palm turns to face behind her.
export function swingAt(t, which) {
  const { forward, out, bend, inward } = SWING[which], size = Math.hypot(forward[1], forward[2]);
  // Where her arm is in its swing, from -1 behind her to 1 in front.
  const reach = late => (wave(forward, t - late) - forward[0]) / size;
  return {
    forward: wave(forward, t), out: CLEAR[which] + wave(out, t), bend: wave(bend, t), inward: wave(inward, t), reach: reach(0),
    wrist: WRIST * reach(LATE.hand), roll: ROLL * reach(LATE.hand),
    curl: (finger, joint) => CURL * reach(LATE.finger + finger * .012 + joint * LATE.joint),
  };
}

export function swingArms(THREE, model, animations) {
  const bones = new Map();
  model.traverse(node => { if (node.isBone && !bones.has(clean(node.name))) bones.set(clean(node.name), node); });
  const arms = ['l', 'r'].map((side, which) => ({
    which, out: which ? -1 : 1, girdle: bones.get('shoulder' + side), upper: bones.get('armstretch' + side), fore: bones.get('forearmstretch' + side),
    hand: bones.get('hand' + side), foot: bones.get('foot' + (which ? 'l' : 'r')),
    fingers: [...bones.values()].filter(bone => bone.userData.finger && clean(bone.name).endsWith(side)),
  }));
  if (arms.some(arm => !arm.girdle || !arm.upper || !arm.fore || !arm.hand || !arm.foot)) return animations;
  const stood = new Map([...bones.values()].map(bone => [bone, [bone.position.clone(), bone.quaternion.clone(), bone.scale.clone()]]));
  const base = new THREE.Quaternion(), toModel = new THREE.Matrix4(), V = (x, y, z) => new THREE.Vector3(x, y, z);
  const at = bone => V().setFromMatrixPosition(bone.matrixWorld).applyMatrix4(toModel);
  // Which way a bone faces, in her own frame.
  const facing = bone => base.clone().invert().multiply(bone.getWorldQuaternion(new THREE.Quaternion()));
  const face = (bone, turn) => { bone.quaternion.copy(facing(bone.parent).invert().multiply(turn)); bone.updateMatrixWorld(true); };
  const about = (axis, degrees) => new THREE.Quaternion().setFromAxisAngle(axis, degrees * DEGREE);
  const frame = (along, hinge) => new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(along, hinge, along.clone().cross(hinge)));

  const result = animations.map(clip => {
    const walk = clip.tracks.find(track => track.name === arms[0].upper.name + '.quaternion' && track.times.length > 9);
    if (!walk || !/walk/i.test(clip.name)) return clip;
    const driven = clip.tracks.flatMap(track => {
      const dot = track.name.lastIndexOf('.'), node = model.getObjectByName(track.name.slice(0, dot)), part = track.name.slice(dot + 1);
      return node?.isBone && ['position', 'quaternion', 'scale'].includes(part) ? [[node[part], track.createInterpolant()]] : [];
    });
    const show = time => {
      for (const [value, track] of driven) value.fromArray(track.evaluate(time));
      model.updateWorldMatrix(true, true); toModel.copy(model.matrixWorld).invert(); model.getWorldQuaternion(base);
    };
    const times = walk.times, count = times.length - 1, begin = times[0], long = times[count] - begin;
    // What her animator gave each arm: how her elbow is hinged, where it is most bent, and how her hand sits on average.
    const seen = arms.map(() => ({ most: -1, hands: [], swing: [0, 0] }));
    for (let i = 0; i < count; i++) {
      show(times[i]);
      arms.forEach((arm, which) => {
        const a = at(arm.upper), b = at(arm.fore), along = b.clone().sub(a).normalize(), on = at(arm.hand).sub(b).normalize(), bend = along.angleTo(on), record = seen[which];
        if (bend > record.most) {
          const mine = facing(arm.upper).invert(), hinge = along.clone().cross(on).normalize();
          Object.assign(record, { most: bend, along: along.clone().applyQuaternion(mine), hinge: hinge.clone().applyQuaternion(mine), fore: arm.fore.quaternion.clone() });
        }
        record.hands.push(arm.hand.quaternion.clone());
        // When the opposite foot is furthest forward, from the first wave of its path.
        const turn = i / count * 2 * Math.PI, z = at(arm.foot).z;
        record.swing[0] += z * Math.cos(turn); record.swing[1] += z * Math.sin(turn);
      });
    }
    for (const record of seen) {
      const sum = new THREE.Vector4();
      for (const q of record.hands) sum.add(new THREE.Vector4(...q.toArray()).multiplyScalar(q.dot(record.hands[0]) < 0 ? -1 : 1));
      record.hand = new THREE.Quaternion(...sum.normalize().toArray());
      record.peak = Math.atan2(record.swing[1], record.swing[0]) / (2 * Math.PI);
    }
    const made = new Map();
    const keep = bone => {
      const list = made.get(bone) ?? made.set(bone, []).get(bone), q = bone.quaternion.clone(), n = list.length;
      if (n && q.x * list[n - 4] + q.y * list[n - 3] + q.z * list[n - 2] + q.w * list[n - 1] < 0) q.set(-q.x, -q.y, -q.z, -q.w);
      list.push(...q.toArray());
    };
    Array.from(times, (time, i) => {
      show(i === count ? begin : time); // It ends just as it begins.
      arms.forEach((arm, which) => {
        const record = seen[which], { out } = arm, pose = swingAt((i % count) / count - record.peak, which);
        // Her shoulder goes along with her arm.
        face(arm.girdle, about(V(0, 1, 0), -out * GIRDLE * pose.reach).multiply(facing(arm.girdle)));
        const forward = pose.forward * DEGREE, side = pose.out * DEGREE;
        const along = V(out * Math.tan(side), -Math.cos(forward), Math.sin(forward)).normalize();
        // Her elbow hinges the way her forearm folds.
        const hinge = V(-1, 0, 0).applyQuaternion(about(V(0, 1, 0), -out * pose.inward));
        hinge.addScaledVector(along, -hinge.dot(along)).normalize();
        face(arm.upper, frame(along, hinge).multiply(frame(record.along, record.hinge).invert()));
        arm.fore.quaternion.copy(about(record.hinge, pose.bend - record.most / DEGREE)).multiply(record.fore);
        arm.fore.updateMatrixWorld(true);
        arm.hand.quaternion.copy(record.hand);
        arm.hand.updateMatrixWorld(true);
        const down = at(arm.hand).sub(at(arm.fore)).normalize();
        face(arm.hand, about(V(-1, 0, 0), pose.wrist).multiply(about(down, out * pose.roll)).multiply(facing(arm.hand)));
        for (const bone of arm.fingers) {
          const { poses: { loose }, which: finger, joint } = bone.userData.finger;
          bone.quaternion.copy(loose).multiply(about(V(1, 0, 0), pose.curl(finger, joint)));
        }
        for (const bone of [arm.girdle, arm.upper, arm.fore, arm.hand, ...arm.fingers]) keep(bone);
      });
    });
    const next = clip.clone(), swapped = new Set([...made.keys()].map(bone => bone.name + '.quaternion'));
    next.tracks = next.tracks.filter(track => !swapped.has(track.name));
    for (const [bone, values] of made) next.tracks.push(new THREE.QuaternionKeyframeTrack(bone.name + '.quaternion', times, values));
    return next;
  });
  for (const [bone, [position, quaternion, scale]] of stood) { bone.position.copy(position); bone.quaternion.copy(quaternion); bone.scale.copy(scale); }
  model.updateMatrixWorld(true);
  return result;
}
