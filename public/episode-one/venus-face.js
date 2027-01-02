// Venus's face: a mouth that opens, purses and smiles, with teeth, gums and a tongue inside it.
// Her animation pulled ten little bones about to hold her lips apart round the bubble gum, which tore them
// unevenly and showed her hollow head. Those bones now hold nothing, and the gum moves her mouth instead.
import { findHole, patch, ramp } from './venus-mend.js?v=nape-v1';

// In the pose she was modelled in, where her face is turned a little to her right.
const MOUTH = { at: [-.0197, 1.846, .143], turn: 15 / 57.3 };
const JAW = { back: .105, up: .035, angle: 13 / 57.3 }; // Its hinge, from her mouth, and how far it drops.
const SHAPES = ['open', 'purse', 'smile'];
const MOUTH_BONE = /^Bone_?\.?0(?:0[4-9]|1[0-2]|14)$/; // 013 is the one that blows the bubble up.

const bell = (...terms) => Math.exp(-terms.reduce((sum, [v, width]) => sum + (v / width) ** 2, 0));

// Her clips without the lip pulling, and with the gum out of sight until she blows a bubble: it used to
// poke out through her lips as she chewed.
export function quietMouth(animations, gumBone = 'Bone013', bubble = .2) {
  return animations.map(clip => {
    const quiet = clip.clone();
    quiet.tracks = quiet.tracks.filter(track => !MOUTH_BONE.test(track.name.slice(0, track.name.lastIndexOf('.'))));
    for (const track of quiet.tracks) {
      if (track.name !== gumBone + '.scale') continue;
      const { values } = track, count = values.length / 3, small = .0005; // Too small to see between her teeth.
      for (let k = 0; k < values.length; k++) if (values[k] <= .006) values[k] = small;
      for (let from = 0; from < count;) {
        let to = from, peak = 0;
        while (to < count && values[to * 3] > .006) peak = Math.max(peak, values[to++ * 3]);
        if (peak && peak < bubble) values.fill(small, from * 3, to * 3);
        from = Math.max(to, from + 1);
      }
    }
    return quiet;
  });
}

export function giveFace(THREE, body) {
  const { geometry, skeleton } = body;
  const head = skeleton.bones.findIndex(bone => /^headx$/i.test(bone.name.replace(/[^a-z]/gi, '')));
  const loop = head < 0 ? null : findHole(geometry, { at: MOUTH.at, reach: .05 });
  if (!loop || loop.length < 20) return null;
  holdByHead(geometry, skeleton, head);

  const middle = new THREE.Vector3(...MOUTH.at);
  const across = new THREE.Vector3(Math.cos(MOUTH.turn), 0, Math.sin(MOUTH.turn)), up = new THREE.Vector3(0, 1, 0);
  const out = new THREE.Vector3().crossVectors(across, up);
  const local = p => { const d = p.clone().sub(middle); return [d.dot(across), d.y, d.dot(out)]; };
  const world = ([u, v, w]) => middle.clone().addScaledVector(across, u).addScaledVector(up, v).addScaledVector(out, w);

  const { position, normal } = geometry.attributes;
  const { corners, of, triangles } = patch(geometry, { at: [0, 1.84, .05], reach: .17 });
  const points = corners.map(([i]) => local(new THREE.Vector3().fromBufferAttribute(position, i)));
  const beside = corners.map(() => new Set()), whole = triangles.filter(triangle => triangle.every(i => of.has(i)));
  for (const triangle of whole) for (const i of triangle) for (const other of triangle) if (of.get(i) !== of.get(other)) beside[of.get(i)].add(of.get(other));

  // The edge of her lips, in order, split where they meet at either side.
  const edge = loop.map(i => of.get(i)), ends = [0, 0];
  edge.forEach((c, k) => {
    if (points[c][0] < points[edge[ends[0]]][0]) ends[0] = k;
    if (points[c][0] > points[edge[ends[1]]][0]) ends[1] = k;
  });
  const arc = (from, to) => { const list = []; for (let k = from; k !== to; k = (k + 1) % edge.length) list.push(k); return list.slice(1); };
  const arcs = [arc(ends[0], ends[1]), arc(ends[1], ends[0])];
  const mean = list => list.reduce((sum, k) => sum + points[edge[k]][1], 0) / list.length;
  const [lower, upper] = mean(arcs[0]) < mean(arcs[1]) ? arcs : [arcs[1], arcs[0]];

  // Even out the ragged edge.
  for (let pass = 0; pass < 6; pass++) for (const amount of [.5, -.52]) {
    const now = edge.map(c => [...points[c]]);
    edge.forEach((c, k) => {
      if (ends.includes(k)) return;
      const a = now.at(k - 1), b = now[(k + 1) % now.length];
      for (let n = 0; n < 3; n++) points[c][n] += ((a[n] + b[n]) / 2 - now[k][n]) * amount;
    });
  }
  edge.forEach(c => { const p = world(points[c]); for (const i of corners[c]) position.setXYZ(i, p.x, p.y, p.z); });

  // How far each corner follows her jaw: her chin and lower lip wholly, her upper lip and nose not at all,
  // and everything between shared out evenly.
  const fixed = new Map();
  points.forEach(([u, v, w], c) => {
    if (v > .02 || v < -.101 || w < -.125 || (Math.abs(u) < .05 && w > -.025 && v > .007)) fixed.set(c, 0);
    else if (Math.abs(u) < .03 && w > -.03 && v < -.014 && v > -.07) fixed.set(c, 1);
  });
  for (const k of upper) fixed.set(edge[k], 0);
  for (const k of lower.slice(3, -3)) fixed.set(edge[k], 1);
  const jaw = Float32Array.from(points, ([, v], c) => fixed.get(c) ?? (v < 0 ? .5 : 0));
  const loose = corners.flatMap((_, c) => (fixed.has(c) || !beside[c].size ? [] : [[c, [...beside[c]]]]));
  for (let pass = 0; pass < 260; pass++) for (const [c, others] of loose) {
    let sum = 0;
    for (const other of others) sum += jaw[other];
    jaw[c] += (sum / others.length - jaw[c]) * 1.6;
  }

  const drop = ([u, v, w], share) => {
    const angle = JAW.angle * share, y = v - JAW.up, z = w + JAW.back, c = Math.cos(angle), s = Math.sin(angle);
    return [0, y * c - z * s - y, y * s + z * c - z];
  };
  // How each shape moves a point of her skin: across, up and out.
  const shapes = {
    open: (p, share) => {
      const pull = bell([Math.abs(p[0]) - .032, .016], [p[1], .016], [p[2] + .01, .03]);
      return drop(p, share).map((v, k) => (k ? v : v - Math.sign(p[0]) * .003 * pull));
    },
    purse: ([u, v, w], share) => {
      const near = bell([u, .046], [v, .021]) * ramp(-.06, -.03, w);
      return [-u * .36 * near, (1 - 2 * share) * .0022 * near * bell([u, .026]) - v * .1 * near, .010 * near * bell([u, .035]) + .002 * near];
    },
    smile: ([u, v, w], share) => {
      const side = Math.max(-1, Math.min(1, u / .028)), front = ramp(-.075, -.04, w);
      const corner = bell([Math.abs(u) - .034, .02], [v, .020]) * front, cheek = bell([Math.abs(u) - .050, .022], [v - .024, .022]) * front;
      const lip = bell([u, .030], [v, .013]) * front;
      return [side * .0085 * corner, (.0062 - .0020 * share) * corner + .003 * cheek + (share > .5 ? -.0068 : .0026) * lip, -.0045 * corner + .003 * cheek - .002 * lip];
    },
  };

  const facing = at => {
    const sum = corners.map(() => new THREE.Vector3()), a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
    for (const triangle of whole) {
      const [i, j, k] = triangle.map(n => of.get(n));
      a.fromArray(at[i]); b.fromArray(at[j]).sub(a); c.fromArray(at[k]).sub(a);
      b.cross(c);
      sum[i].add(b); sum[j].add(b); sum[k].add(b);
    }
    return sum.map(n => n.normalize());
  };
  const turned = ([u, v, w]) => [across.x * u + out.x * w, v, across.z * u + out.z * w];
  const was = facing(points), moves = {};
  const morphs = { position: [], normal: [] };
  for (const name of SHAPES) {
    const move = moves[name] = points.map((p, c) => shapes[name](p, jaw[c]));
    const now = facing(points.map((p, c) => p.map((v, k) => v + move[c][k])));
    const places = new Float32Array(position.count * 3), normals = new Float32Array(normal.count * 3);
    corners.forEach((copies, c) => {
      if (Math.hypot(...move[c]) < 1e-5) return;
      const by = turned(move[c]), bend = turned(now[c].sub(was[c]).toArray());
      for (const i of copies) { places.set(by, i * 3); normals.set(bend, i * 3); }
    });
    for (const [kind, values] of [['position', places], ['normal', normals]])
      morphs[kind].push(Object.assign(new THREE.BufferAttribute(values, 3), { name }));
  }
  geometry.morphAttributes = morphs;
  geometry.morphTargetsRelative = true;
  body.updateMorphTargets();

  const mouth = buildMouth(THREE, body, head, { edge: edge.map((c, k) => ({ at: points[c], upper: upper.includes(k), moves: SHAPES.map(name => moves[name][c]) })), world, turned, drop });
  const face = createExpression();
  const pose = () => SHAPES.forEach((name, k) => { body.morphTargetInfluences[k] = mouth.morphTargetInfluences[k] = face[name]; });
  return {
    mouth, face, pose,
    // `gum` is the bone that blows the bubble up. Runs just before she is drawn, so play and cutscenes are covered alike.
    follow(gum, still = () => false) {
      let clock = null;
      body.onBeforeRender = () => {
        const now = performance.now(), delta = clock === null ? 0 : (now - clock) / 1000;
        if (clock !== null && delta < .004) return; // A second view of the same frame.
        clock = now;
        face.update(delta, gum ? Math.min(Math.abs(gum.scale.x), Math.abs(gum.scale.y), Math.abs(gum.scale.z)) : 0, still());
        pose();
      };
    },
  };
}

// What her mouth is doing, from how big her bubble is: chewing, blowing, and now and then a smile when it pops.
export function createExpression(random = Math.random) {
  let last = 0, peak = 0, smiling = 0, popped = 0, chew = 0, rest = .6, chewing = false;
  const state = {
    open: 0, purse: 0, smile: 0,
    update(delta, bubble, still = false) {
      const step = Math.min(.05, Math.max(0, delta));
      if (!step) return state;
      peak = Math.max(peak, bubble);
      if (peak > .3 && bubble < peak * .5) { popped = .16; smiling = random() < .6 ? 1.1 + random() * .5 : 0; peak = 0; }
      if (bubble < .01) peak = 0;
      const blowing = bubble > .012 && (bubble >= last || bubble > .2);
      last = bubble;
      popped = Math.max(0, popped - step);
      if (!popped) smiling = Math.max(0, smiling - step);
      // She chews a few times, then rests.
      rest -= step;
      if (rest < 0) { chewing = !chewing; rest = chewing ? 1.4 + random() * 1.4 : .8 + random() * 1.6; }
      if (chewing || chew % 1 > .05) chew += step * 1.7;
      const bite = chewing || chew % 1 > .05 ? Math.sin((chew % 1) * Math.PI) ** 2 : 0;

      const wanted = blowing ? [.16 + .12 * Math.min(1, bubble), 1, 0]
        : popped && !still ? [.45, .25, 0]
          : smiling && !still ? [.10, 0, 1]
            : [still ? 0 : .2 * bite, still ? 0 : .12 * bite, 0];
      const pace = blowing || popped ? 24 : 11;
      ['open', 'purse', 'smile'].forEach((name, k) => { state[name] += (wanted[k] - state[name]) * (1 - Math.exp(-step * pace)); });
      return state;
    },
  };
  return state;
}

// Hands all that the mouth bones held to her head.
function holdByHead(geometry, { bones }, head) {
  const { skinIndex, skinWeight } = geometry.attributes, small = new Set(bones.flatMap((bone, i) => (MOUTH_BONE.test(bone.name) ? [i] : [])));
  for (let i = 0; i < skinIndex.count; i++) {
    const held = new Map();
    let change = false;
    for (let k = 0; k < 4; k++) {
      let bone = skinIndex.getComponent(i, k);
      const weight = skinWeight.getComponent(i, k);
      if (!weight) continue;
      if (small.has(bone)) { bone = head; change = true; }
      held.set(bone, (held.get(bone) ?? 0) + weight);
    }
    if (!change) continue;
    const list = [...held];
    for (let k = 0; k < 4; k++) { skinIndex.setComponent(i, k, list[k]?.[0] ?? 0); skinWeight.setComponent(i, k, list[k]?.[1] ?? 0); }
  }
}

// Widths and heights from the middle of her mouth back: two incisors, a canine, two premolars and a molar.
const TEETH = {
  upper: [[.0106, .0172], [.0084, .0162], [.0088, .0170], [.0080, .0160], [.0080, .0156], [.0112, .0152]],
  lower: [[.0064, .0118], [.0070, .0118], [.0078, .0126], [.0080, .0116], [.0082, .0112], [.0112, .0110]],
};
const GAP = .0034; // Between her two front teeth.
const ARCH = { upper: { out: -.0075, bend: 11 }, lower: { out: -.0100, bend: 12 } };
const COLOURS = { tooth: [.80, .72, .58], gum: [.36, .10, .11], tongue: [.50, .13, .15], lip: [.16, .04, .045], deep: [.035, .008, .010] };

function buildMouth(THREE, body, head, { edge, world, turned, drop }) {
  const places = [], colours = [], index = [], moves = SHAPES.map(() => []), still = [0, 0, 0];
  const add = (p, colour, by) => {
    places.push(...world(p).toArray());
    // Darker the farther in, where little light reaches.
    const light = .35 + .65 * ramp(-.05, -.008, p[2]);
    colours.push(...colour.map(v => v * light));
    by.forEach((move, k) => moves[k].push(...turned(move)));
    return places.length / 3 - 1;
  };
  const fixed = [still, still, still], onJaw = p => [drop(p, 1), still, still];
  const sheet = (rows, columns, at, colour, moveOf, closed = false) => {
    const grid = Array.from({ length: rows + 1 }, (_, i) => Array.from({ length: columns + (closed ? 0 : 1) }, (_, j) => {
      const p = at(i / rows, j / columns);
      return add(p, colour, moveOf(p));
    }));
    for (let i = 0; i < rows; i++) for (let j = 0; j < columns; j++) {
      const k = closed ? (j + 1) % columns : j + 1;
      index.push(grid[i][j], grid[i][k], grid[i + 1][j], grid[i][k], grid[i + 1][k], grid[i + 1][j]);
    }
  };
  const power = (v, n) => Math.sign(v) * Math.abs(v) ** n;

  for (const row of ['upper', 'lower']) {
    const { out, bend } = ARCH[row], down = row === 'upper' ? -1 : 1, moveOf = row === 'upper' ? () => fixed : onJaw;
    const tip = row === 'upper' ? -.0042 : -.0045, curve = u => out - bend * u * u;
    for (const side of [-1, 1]) {
      let u = row === 'upper' ? GAP / 2 : 0;
      for (const [n, [width, height]] of TEETH[row].entries()) {
        // Step along the arch by the width of the tooth.
        const slope = 2 * bend * (u + width * .4), along = 1 / Math.hypot(1, slope), centre = u + width * along / 2;
        const turn = Math.atan(2 * bend * centre), deep = n < 2 ? .0026 : n < 3 ? .0034 : .0044, blunt = n === 2 ? .8 : row === 'upper' ? .62 : .45;
        u += width * along;
        sheet(12, 18, (i, j) => {
          // From the root, a little narrower, to the biting edge, rounded over.
          const turnBy = j * Math.PI * 2, h = Math.min(1, i * 1.02), round = Math.sqrt(Math.max(0, 1 - Math.max(0, (h - .66) / .34) ** 2.4)), wide = (.80 + .20 * Math.min(1, h * 1.7)) * (i === 1 ? 0 : .35 + .65 * round ** blunt);
          const x = power(Math.cos(turnBy), .7) * width * .495 * wide, z = power(Math.sin(turnBy), .8) * deep * (1 - .45 * h) * (i === 1 ? 0 : .4 + .6 * round);
          const c = Math.cos(turn), s = Math.sin(turn);
          // The tooth's own face is tangent to the arch.
          return [side * (centre + x * c + z * s), tip - down * height * (1 - h), curve(centre) - deep * .6 - x * s + z * c];
        }, COLOURS.tooth, moveOf, true);
      }
    }
    // Her gums: a ridge along the arch over the roots.
    const reach = .041;
    sheet(88, 12, (i, j) => {
      const u = (i * 2 - 1) * reach, turnBy = j * Math.PI * 2, slope = 2 * bend * u, long = Math.hypot(1, slope);
      // It rises over each tooth and dips between them, most of all in the gap.
      const scallop = -.0010 * Math.cos(u / .0096 * Math.PI * 2) - (row === 'upper' ? .0050 * bell([u, .0022]) : 0), thick = .0036 + .0004 * Math.cos(turnBy * 2);
      const z = Math.cos(turnBy) * thick, y = Math.sin(turnBy) * .0062;
      return [u + slope / long * z, tip - down * ((row === 'upper' ? .0212 : .0160) + scallop) + y, curve(u) - .0024 + z / long];
    }, COLOURS.gum, moveOf, true);
  }

  // Her tongue lies in her lower jaw.
  sheet(14, 18, (i, j) => {
    const a = i * Math.PI, b = j * Math.PI * 2, tipward = (1 - Math.cos(a)) / 2;
    return [Math.sin(a) * Math.cos(b) * .0185, -.0125 + Math.sin(a) * Math.sin(b) * .0052 + .003 * Math.sin(a) - .002 * (1 - tipward), -.066 + tipward * .047];
  }, COLOURS.tongue, onJaw, true);

  // The inside of her mouth runs back from the edge of her lips, round her teeth, and closes behind them.
  const rings = [
    ({ at }) => at,
    ({ at: [u, , w], upper }) => [u * 1.04, upper ? .019 : -.021, Math.min(w - .001, -.0035 - 9 * u * u)],
    ({ at: [u], upper }) => [u * 1.08, upper ? .024 : -.027, -.030 - 6 * u * u],
    ({ at: [u], upper }) => [u * .9, upper ? .020 : -.026, -.070],
    ({ at: [u], upper }) => [u * .2, upper ? .002 : -.006, -.084],
  ];
  const lining = rings.map((place, r) => edge.map(e => {
    const p = place(e), share = e.upper ? 0 : 1;
    const by = r ? [drop(p, share * [1, 1, 1, .8, .4][r]), ...e.moves.slice(1).map(move => move.map(v => v * (r === 1 ? .6 : 0)))] : e.moves;
    return add(p, r ? COLOURS.deep : COLOURS.lip, by);
  }));
  for (let r = 0; r + 1 < lining.length; r++) edge.forEach((_, k) => {
    const next = (k + 1) % edge.length, [a, b, c, d] = [lining[r][k], lining[r][next], lining[r + 1][k], lining[r + 1][next]];
    index.push(a, b, c, b, d, c);
  });
  const ending = add([0, -.002, -.086], COLOURS.deep, fixed);
  edge.forEach((_, k) => index.push(lining.at(-1)[k], lining.at(-1)[(k + 1) % edge.length], ending));

  const geometry = new THREE.BufferGeometry(), count = places.length / 3;
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(places, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colours, 3));
  geometry.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(Array.from({ length: count * 4 }, (_, i) => (i % 4 ? 0 : head)), 4));
  geometry.setAttribute('skinWeight', new THREE.Float32BufferAttribute(Array.from({ length: count * 4 }, (_, i) => (i % 4 ? 0 : 1)), 4));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  geometry.morphAttributes.position = moves.map((values, k) => Object.assign(new THREE.Float32BufferAttribute(values, 3), { name: SHAPES[k] }));
  geometry.morphTargetsRelative = true;
  const material = new THREE.MeshStandardMaterial({ name: 'mouth', vertexColors: true, roughness: .32, metalness: 0, fog: false, side: THREE.DoubleSide });
  // Only what is near her lips is wet enough to shine.
  material.onBeforeCompile = shader => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <roughnessmap_fragment>',
      '#include <roughnessmap_fragment>\n  roughnessFactor = mix(1., roughnessFactor, smoothstep(.1, .4, vColor.r));');
  };
  const mouth = new THREE.SkinnedMesh(geometry, material);
  mouth.name = 'mouth';
  mouth.castShadow = false;
  mouth.frustumCulled = body.frustumCulled;
  body.parent.add(mouth);
  mouth.position.copy(body.position); mouth.quaternion.copy(body.quaternion); mouth.scale.copy(body.scale);
  mouth.updateMatrixWorld(true);
  mouth.bind(body.skeleton, body.bindMatrix);
  return mouth;
}
