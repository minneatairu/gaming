// Venus's face: a mouth that opens, purses and smiles, with teeth, gums and a tongue inside it.
// Her animation pulled ten little bones about to hold her lips apart round the bubble gum, which tore them
// unevenly and showed her hollow head. Those bones now hold nothing, and the gum moves her mouth instead.
import { findHole, patch, ramp } from './venus-mend.js?v=nape-v1';

// In the pose she was modelled in, where her face is turned a little to her right.
const MOUTH = { at: [-.0197, 1.846, .143], turn: 15 / 57.3 };
const JAW = { back: .105, up: .035, angle: 13 / 57.3 }; // Its hinge, from her mouth, and how far it drops.
// A full smile: her lips' edges hang from its corners in two curves, the lower one a deep U. `corner` is how high
// the corners rise and `upper` and `lower` how far each lip hangs below them in the middle; `wide` and `back` are
// how far the corners are drawn out and round her face.
const SMILE = { corner: .0116, upper: .0070, lower: .0160, wide: .0100, back: .0075 };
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

// Returns her new mouth, or null for a model without this face.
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

  smoothSkin(points, beside);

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
  corners.forEach((copies, c) => { const p = world(points[c]); for (const i of copies) position.setXYZ(i, p.x, p.y, p.z); });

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
  // Her lips' edges at rest, by how far across they are, for the smile to bend.
  const half = Math.min(-points[edge[ends[0]]][0], points[edge[ends[1]]][0]);
  const resting = list => {
    const line = [...list, ...ends].map(k => points[edge[k]]);
    return u => {
      let sum = 0, total = 0;
      for (const p of line) { const near = bell([p[0] - Math.max(-half, Math.min(half, u)), .003]) + 1e-9; sum += p[1] * near; total += near; }
      return sum / total;
    };
  };
  const restUpper = resting(upper), restLower = resting(lower);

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
      const t = Math.min(1, Math.abs(u) / half), hang = 1 - t ** 2.1, above = restUpper(u), below = restLower(u);
      const meet = (above + below) / 2; // The edges curl in behind her lips, which touch between them.
      const rise = (SMILE.corner - SMILE.upper * hang - meet) * (1 - share) + (SMILE.corner - SMILE.lower * hang - meet) * share;
      // Her lips go with their edges; the pull fades out over her cheeks and chin.
      const off = v > above ? v - above : v < below ? below - v : 0;
      const pull = (1 - ramp(.010, .058, Math.hypot(off, Math.max(0, Math.abs(u) - half)))) * ramp(-.085, -.045, w);
      const cheek = bell([Math.abs(u) - .050, .020], [v - .030, .020]) * ramp(-.085, -.045, w);
      return [Math.sign(u) * SMILE.wide * t ** 1.4 * pull, rise * pull + .002 * cheek, (-SMILE.back * t ** 3 - .0015 * (1 - t)) * pull + .004 * cheek];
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
  // Her own shading was scuffed beside her nose and round her lips, so it is taken afresh from her skin.
  corners.forEach((copies, c) => {
    const share = frontOf(points[c]);
    if (!share || !beside[c].size) return;
    const fresh = new THREE.Vector3(...turned(was[c].toArray())), n = new THREE.Vector3();
    for (const i of copies) { n.fromBufferAttribute(normal, i).lerp(fresh, share).normalize(); normal.setXYZ(i, n.x, n.y, n.z); }
  });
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

  return buildMouth(THREE, body, head, { edge: edge.map((c, k) => ({ at: points[c], upper: upper.includes(k), moves: SHAPES.map(name => moves[name][c]) })), world, turned, drop });
}

// Brings a made face to life: her skin and her mouth share the same three shapes.
export function liveFace(body, mouth) {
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

// The front of her face, fading out before her jaw, ears and brow.
const frontOf = ([u, v, w]) => ramp(-.075, -.045, w) * ramp(-.085, -.060, v) * ramp(.085, .060, v);

// Evens out the small bumps in her cheeks and lips, and keeps the shape of her nose.
function smoothSkin(points, beside) {
  const loose = points.flatMap((p, c) => {
    const nose = ramp(.046, .030, Math.abs(p[0] - .004)) * ramp(.022, .030, p[1]);
    const lips = ramp(.052, .040, Math.abs(p[0])) * ramp(.030, .020, Math.abs(p[1]));
    const share = frontOf(p) * (1 - .95 * nose) * (1 - .72 * lips);
    return share > .01 && beside[c].size ? [[c, share / beside[c].size, [...beside[c]]]] : [];
  });
  const relax = amount => {
    const now = points.map(p => [...p]);
    for (const [c, share, others] of loose) for (let n = 0; n < 3; n++) {
      let sum = 0;
      for (const other of others) sum += now[other][n] - now[c][n];
      points[c][n] += sum * share * amount;
    }
  };
  for (let pass = 0; pass < 24; pass++) { relax(.6); relax(-.612); }
}

// What her mouth is doing, from how big her bubble is: chewing, blowing, and now and then a smile when it pops.
export function createExpression(random = Math.random) {
  let last = 0, peak = 0, smiling = 0, popped = 0, gasping = 0, gasped = 0, chew = 0, rest = .6, chewing = false;
  const state = {
    open: 0, purse: 0, smile: 0,
    // Her mouth falls open at something: 1 for a real shock.
    gasp(size = 1) { gasped = size; gasping = .25 + .5 * size; smiling = 0; },
    update(delta, bubble, still = false) {
      const step = Math.min(.05, Math.max(0, delta));
      if (!step) return state;
      peak = Math.max(peak, bubble);
      if (peak > .3 && bubble < peak * .5) { popped = .16; smiling = random() < .6 ? 1.1 + random() * .5 : 0; peak = 0; }
      if (bubble < .01) peak = 0;
      const blowing = bubble > .012 && (bubble >= last || bubble > .2);
      last = bubble;
      popped = Math.max(0, popped - step);
      gasping = Math.max(0, gasping - step);
      if (!popped) smiling = Math.max(0, smiling - step);
      // She chews a few times, then rests.
      rest -= step;
      if (rest < 0) { chewing = !chewing; rest = chewing ? 1.4 + random() * 1.4 : .8 + random() * 1.6; }
      if (chewing || chew % 1 > .05) chew += step * 1.7;
      const bite = chewing || chew % 1 > .05 ? Math.sin((chew % 1) * Math.PI) ** 2 : 0;

      const wanted = blowing ? [.16 + .12 * Math.min(1, bubble), 1, 0]
        : popped && !still ? [.45, .25, 0]
          : gasping && !still ? [.3 + .35 * gasped, .2, 0]
          : smiling && !still ? [.07, 0, 1]
            : [still ? 0 : .2 * bite, still ? 0 : .12 * bite, 0];
      const pace = blowing || popped || gasping ? 24 : 11;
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

// From the middle of her mouth back: two incisors, a canine, two premolars and a molar. Each has its width, its
// height, how far its edge sits short of the front teeth's, and how square its edge and its neck are (2 is an oval).
const TEETH = {
  upper: [
    [.0098, .0126, 0, 4.4, 2.5], [.0078, .0117, .0007, 3.6, 2.3], [.0082, .0136, 0, 2.3, 2.2],
    [.0074, .0128, .0005, 2.8, 2.3], [.0072, .0126, .0007, 3.0, 2.4], [.0100, .0120, .0008, 3.4, 2.6],
  ],
  lower: [
    [.0058, .0088, 0, 3.4, 2.4], [.0064, .0088, 0, 3.2, 2.4], [.0072, .0098, -.0003, 2.1, 2.2],
    [.0074, .0084, .0003, 2.4, 2.3], [.0076, .0080, .0005, 2.6, 2.4], [.0104, .0076, .0006, 3.0, 2.6],
  ],
};
const GAP = .0036; // Between her two front teeth.
const ARCH = { upper: { out: -.0045, bend: 12.5 }, lower: { out: -.0070, bend: 12 } };
const COLOURS = { tooth: [.86, .79, .65], gum: [.44, .15, .15], tongue: [.50, .13, .15], lip: [.16, .04, .045], deep: [.035, .008, .010] };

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
      return add(p, typeof colour === 'function' ? colour(i / rows) : colour, moveOf(p));
    }));
    for (let i = 0; i < rows; i++) for (let j = 0; j < columns; j++) {
      const k = closed ? (j + 1) % columns : j + 1;
      index.push(grid[i][j], grid[i][k], grid[i + 1][j], grid[i][k], grid[i + 1][k], grid[i + 1][j]);
    }
  };
  const power = (v, n) => Math.sign(v) * Math.abs(v) ** n;

  for (const row of ['upper', 'lower']) {
    const { out, bend } = ARCH[row], down = row === 'upper' ? -1 : 1, moveOf = row === 'upper' ? () => fixed : onJaw;
    // The biting edges rise a little to either side, as a smile does.
    const tip = u => (row === 'upper' ? -.0042 + 7 * u * u : -.0052 + 3 * u * u), curve = u => out - bend * u * u;
    const between = [row === 'upper' ? 0 : null], middles = [];
    let u = row === 'upper' ? GAP / 2 : 0;
    for (const [n, [width, height, short, edge, neck]] of TEETH[row].entries()) {
      // Step along the arch by the width of the tooth.
      const slope = 2 * bend * (u + width * .4), along = 1 / Math.hypot(1, slope), centre = u + width * along / 2;
      const turn = Math.atan(2 * bend * centre), deep = n < 2 ? .0024 : n < 3 ? .0030 : .0036, fine = n < 3;
      u += width * along;
      between.push(u); middles.push(centre);
      for (const side of [-1, 1]) {
        const c = Math.cos(turn), s = Math.sin(turn), a = width * .505, b = height / 2;
        sheet(fine ? 16 : 10, fine ? 32 : 20, (i, j) => {
          // A pillow: from the middle of its face out to its rim and round to the back. `y` is toward its neck.
          const swing = i * Math.PI, angle = j * Math.PI * 2, x0 = Math.cos(angle), y0 = Math.sin(angle), square = neck + (edge - neck) * ramp(-.5, .6, -y0);
          const reach = (Math.abs(x0 / a) ** square + Math.abs(y0 / b) ** square) ** (-1 / square) * Math.sin(swing) ** .55;
          const y = y0 * reach, x = x0 * reach * (1 - .13 * y / b), z = power(Math.cos(swing), .85) * deep - .0010 * (y / b) ** 2 - .0006 * Math.max(0, y / b);
          return [side * (centre + x * c + z * s), tip(centre) - down * (short + b + y), curve(centre) - deep - x * s + z * c];
        }, i => {
          // Warmer and shaded where it meets its neighbours and her gums.
          const rim = Math.min(1, Math.sin(Math.min(i, .5) * Math.PI)) ** 9;
          return [1 - .30 * rim, 1 - .42 * rim, 1 - .52 * rim].map((v, k) => v * COLOURS.tooth[k] * (1 - .55 * ramp(.018, .036, centre)));
        }, moveOf, true);
      }
    }
    // Her gums lie just behind the faces of her teeth, so each tooth stands out of them in an arch, and come to
    // a point between every two. In the gap they come down the farthest.
    const reach = .037, near = (list, v, width) => list.reduce((sum, at) => sum + (at === null ? 0 : bell([Math.abs(v) - at, width])), 0);
    sheet(112, 16, (i, j) => {
      const v = (i * 2 - 1) * reach, turnBy = j * Math.PI * 2, slant = 2 * bend * v, long = Math.hypot(1, slant);
      const low = .0076 - .0016 * near(between, v, .0011) - (row === 'upper' ? .0010 * bell([v, .0020]) : 0), high = .0250;
      const y = (low + high) / 2 + power(Math.sin(turnBy), .8) * (high - low) / 2;
      const z = power(Math.cos(turnBy), .7) * .0030 + .0005 * near(middles, v, .0028) * ramp(.007, .012, y);
      return [v + slant / long * z, tip(v) - down * y, curve(v) - .0046 + z / long];
    }, i => COLOURS.gum.map(v => v * (1 - .85 * ramp(.012, .032, Math.abs(i * 2 - 1) * reach))), moveOf, true); // Her cheeks shade the sides.
  }

  // Her tongue lies in her lower jaw.
  sheet(14, 18, (i, j) => {
    const a = i * Math.PI, b = j * Math.PI * 2, tipward = (1 - Math.cos(a)) / 2;
    return [Math.sin(a) * Math.cos(b) * .0185, -.0125 + Math.sin(a) * Math.sin(b) * .0052 + .003 * Math.sin(a) - .002 * (1 - tipward), -.066 + tipward * .047];
  }, COLOURS.tongue, onJaw, true);

  // The inside of her mouth runs back from the edge of her lips, round her teeth, and closes behind them.
  const rings = [
    ({ at }) => at,
    ({ at: [u, , w], upper }) => [u * 1.04, upper ? .019 : -.021, Math.min(w - .001, -.0035 - 15 * u * u)],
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
  const mouth = new THREE.SkinnedMesh(geometry);
  mouth.name = 'mouth';
  body.parent.add(mouth);
  mouth.position.copy(body.position); mouth.quaternion.copy(body.quaternion); mouth.scale.copy(body.scale);
  mouth.updateMatrixWorld(true);
  mouth.bind(body.skeleton, body.bindMatrix);
  return mouth;
}

export function mouthFinish(THREE) {
  const material = new THREE.MeshStandardMaterial({ name: 'mouth', vertexColors: true, roughness: .32, metalness: 0, fog: false, side: THREE.DoubleSide });
  // Only what is near her lips is wet enough to shine.
  material.onBeforeCompile = shader => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <roughnessmap_fragment>',
      '#include <roughnessmap_fragment>\n  roughnessFactor = mix(1., roughnessFactor, smoothstep(.1, .4, vColor.r));');
  };
  return material;
}
