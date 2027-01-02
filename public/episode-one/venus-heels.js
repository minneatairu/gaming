// Black patent thong heels for Venus: a square-toed sole on a curved stiletto, and two straps that run from a
// post beside her big toe back along her foot to either side of the arch. They are fitted to her own bare feet, which the model has
// whole under its sandals, and stand exactly where those do. Made only when they are first chosen.

// One shoe, for her left foot, in the pose she was modelled in; her right is its mirror image about MIDDLE.
// Along the top of the sole from toe to heel: forward, up, the two edges across, and how thick it is there.
const SOLE = [
  [.1180, .0290, .1560, .2500, .0178], [.1168, .0290, .1515, .2540, .0182], [.1120, .0290, .1485, .2570, .0185],
  [.0900, .0290, .1440, .2620, .0190], [.0600, .0290, .1400, .2680, .0195], [.0300, .0290, .1380, .2715, .0200],
  [0, .0285, .1370, .2730, .0210], [-.0300, .0270, .1370, .2740, .0215], [-.0520, .0300, .1390, .2730, .0200],
  [-.0720, .0430, .1420, .2690, .0175], [-.0900, .0680, .1460, .2630, .0155], [-.1050, .1020, .1500, .2580, .0145],
  [-.1200, .1420, .1520, .2540, .0140], [-.1400, .1760, .1520, .2530, .0145], [-.1600, .1980, .1520, .2570, .0155],
  [-.1800, .2160, .1545, .2600, .0160], [-.2000, .2320, .1610, .2570, .0160], [-.2150, .2440, .1730, .2470, .0150],
  [-.2230, .2500, .1860, .2340, .0130], [-.2265, .2525, .1980, .2220, .0100],
];
const MIDDLE = .0510, GROUND = -.003;
// Down the heel: how far down it is, its middle from toe to heel, and half its width and depth.
const HEEL = [
  [0, -.1880, .0400, .0340], [.06, -.1920, .0330, .0270], [.14, -.1965, .0235, .0195], [.26, -.2005, .0150, .0135],
  [.42, -.2025, .0100, .0098], [.62, -.2025, .0080, .0084], [.82, -.2010, .0086, .0090], [.95, -.2000, .0104, .0108], [1, -.1998, .0108, .0112],
];
const POST = { across: .1870, along: .0600 }; // Between her big toe and the next.
const STRAP = { back: -.1250, narrow: .0066, wide: .0112, thick: .0042 }; // Widths are half the strap's.

// A smooth value between rows of a table, each row starting with where it applies.
const along = (rows, t) => {
  const last = rows.length - 1, k = Math.min(last - 1, Math.floor(t * last)), s = t * last - k, at = i => rows[Math.max(0, Math.min(last, i))];
  return rows[0].map((_, n) => {
    const [a, b, c, d] = [at(k - 1)[n], at(k)[n], at(k + 1)[n], at(k + 2)[n]];
    return b + .5 * s * (c - a + s * (2 * a - 5 * b + 4 * c - d + s * (3 * (b - c) + d - a)));
  });
};
const between = (rows, x) => {
  let k = 0;
  while (k < rows.length - 2 && rows[k + 1][0] < x) k++;
  const [a, b] = [rows[k], rows[k + 1]], s = Math.max(0, Math.min(1, (x - a[0]) / (b[0] - a[0]))), t = s * s * (3 - 2 * s);
  return a.map((v, n) => v + (b[n] - v) * t);
};

// `shoes` is the pair she was modelled with, and `body` her skin.
export function createThongHeels(THREE, body, shoes, envMap = null) {
  const places = [], index = [], skinned = []; // `skinned`: how far each point is held by her skin rather than the sole.
  const add = (p, strap) => { skinned.push(strap); return places.push(p) - 1; };
  const skin = footSkin(THREE, body);

  for (const side of [1, -1]) {
    const flip = side < 0, place = (x, y, z) => new THREE.Vector3(flip ? MIDDLE * 2 - x : x, y, z);
    // Skins a solid through a row of rings and closes both ends.
    const loft = (rings, held) => {
      const hold = i => typeof held === 'function' ? held(i / (rings.length - 1)) : +held;
      const count = rings[0].length, ids = rings.map((ring, i) => ring.map(p => add(p, hold(i)))), faces = [];
      for (let i = 0; i + 1 < ids.length; i++) for (let j = 0; j < count; j++) {
        const k = (j + 1) % count, [a, b, c, d] = [ids[i][j], ids[i][k], ids[i + 1][j], ids[i + 1][k]];
        faces.push([a, b, c], [b, d, c]);
      }
      for (const [ring, last] of [[rings[0], false], [rings.at(-1), true]]) { // Its own points, so the edge stays crisp.
        const middle = add(ring.reduce((sum, p) => sum.add(p), new THREE.Vector3()).divideScalar(count), hold(last ? rings.length - 1 : 0)), rim = ring.map(p => add(p.clone(), hold(last ? rings.length - 1 : 0)));
        rim.forEach((a, j) => { const b = rim[(j + 1) % count]; faces.push(last ? [middle, a, b] : [middle, b, a]); });
      }
      // Turned outward, whichever way round its rings ran.
      const o = places[faces[0][0]], [u, v, w] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
      const volume = faces.reduce((sum, [a, b, c]) => sum + u.copy(places[a]).sub(o).dot(v.copy(places[b]).sub(o).cross(w.copy(places[c]).sub(o))), 0);
      for (const [a, b, c] of faces) index.push(...(volume < 0 ? [a, c, b] : [a, b, c]));
    };

    // The sole: a rounded slab swept along her foot, very slightly hollow on top.
    const STEPS = 96, top = Array.from({ length: STEPS + 1 }, (_, i) => along(SOLE, i / STEPS));
    loft(top.map(([z, y, inner, outer, thick], i) => {
      const a = top[Math.max(0, i - 1)], b = top[Math.min(STEPS, i + 1)], long = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      const nz = (b[1] - a[1]) / long, ny = -(b[0] - a[0]) / long; // Up, out of the insole.
      const half = (outer - inner) / 2, mid = (outer + inner) / 2, r = Math.min(.0034, thick * .3), ring = [];
      const at = (u, depth) => ring.push(place(mid + u, y - ny * depth, z - nz * depth));
      for (let j = 0; j <= 10; j++) { const u = j / 5 - 1; at(u * (half - r), .0016 * (1 - u ** 4)); }
      for (let j = 1; j <= 4; j++) { const q = j / 5 * Math.PI / 2; at(half - r + Math.sin(q) * r, r - Math.cos(q) * r); }
      at(half, r); at(half - .0006, thick * .62); at(half - .0022, thick * .70); at(half - .0022, thick * .94); at(half - .0050, thick);
      at(0, thick);
      at(-half + .0050, thick); at(-half + .0022, thick * .94); at(-half + .0022, thick * .70); at(-half + .0006, thick * .62); at(-half, r);
      for (let j = 4; j >= 1; j--) { const q = j / 5 * Math.PI / 2; at(-half + r - Math.sin(q) * r, r - Math.cos(q) * r); }
      return ring;
    }), false);

    // The heel grows out from under her own and sweeps in to a slim stem.
    const seat = z => { const rows = top.map(([at, y, , , thick]) => [-at, y - thick * .6]); return between(rows, -z)[1]; };
    loft(Array.from({ length: 41 }, (_, i) => {
      const [t, mid, wide, deep] = between(HEEL, (i / 40) ** 1.3);
      return Array.from({ length: 28 }, (_, j) => {
        const turn = j / 28 * Math.PI * 2, x = .2100 + Math.cos(turn) * wide, z = mid + Math.sin(turn) * deep, from = seat(Math.max(-.222, z));
        return place(x, from + (GROUND - from) * t, z);
      });
    }), false);

    // The straps lie on her skin, so they follow the shape of each foot.
    const edge = z => between(top.map(row => [-row[0], ...row.slice(1)]), -z), fit = skin[flip ? 'right' : 'left'];
    const onto = (from, to) => fit(from, to.clone().sub(from).normalize());
    const post = onto(place(POST.across, .2, POST.along), place(POST.across, 0, POST.along));
    if (!post) return null;
    for (const way of [-1, 1]) {
      const end = edge(STRAP.back), near = edge(STRAP.back + .004), ROWS = 48, half = way < 0 ? 2 : 3;
      // Its end goes down into the edge of the sole, which is steep by then.
      const slope = Math.atan2(end[1] - near[1], .004), foot = place(end[half], end[1] - Math.cos(slope) * .007, STRAP.back - Math.sin(slope) * .007);
      // Pulled taut like a string, and pushed back out wherever that takes it under her skin.
      const pull = (line, passes) => {
        for (let pass = 0; pass < passes; pass++) {
          const now = line.map(({ point, normal }) => ({ point: point.clone(), normal: normal.clone() }));
          for (let i = 1; i < line.length - 1; i++) {
            const { point, normal } = line[i];
            point.addScaledVector(now[i - 1].point, .5).addScaledVector(now[i + 1].point, .5).multiplyScalar(.5);
            normal.addScaledVector(now[i - 1].normal, .5).addScaledVector(now[i + 1].normal, .5).normalize();
            const hit = fit(point.clone().addScaledVector(normal, .03), normal.clone().negate());
            if (hit && hit.distance < .03) { point.copy(hit.point); normal.lerp(hit.normal, .3).normalize(); }
          }
        }
        return line;
      };
      const COARSE = 12, rough = pull(Array.from({ length: COARSE + 1 }, (_, i) => {
        // To begin with, over the top of her foot and then back along its side.
        const s = i / COARSE, z = POST.along + (STRAP.back - POST.along) * s, row = edge(z), rise = post.point.y + (end[1] - post.point.y) * s;
        const axis = place((row[2] + row[3]) / 2, rise - .035 * (1 - s) ** 2, z);
        const head = Math.atan2(post.point.y - axis.y, (post.point.x - axis.x) * side), last = way < 0 ? Math.PI : 0;
        const turn = head + (last - head) * Math.min(1, s / .6), out = new THREE.Vector3(Math.cos(turn) * side, Math.sin(turn), 0);
        const hit = i < COARSE && fit(axis.clone().addScaledVector(out, .12), out.clone().negate());
        return hit || { point: place(end[half], end[1], STRAP.back), normal: out };
      }), 110);
      const rows = rough.map(({ point, normal }) => [...point.toArray(), ...normal.toArray()]);
      const line = pull(Array.from({ length: ROWS + 1 }, (_, i) => {
        const at = along(rows, i / ROWS);
        return { point: new THREE.Vector3(...at.slice(0, 3)), normal: new THREE.Vector3(...at.slice(3)).normalize() };
      }), 8);
      for (let i = 0; i <= ROWS; i++) line[i].point.lerp(foot, Math.max(0, (i / ROWS - .86) / .14) ** 2);
      const rings = line.map(({ point, normal }, i) => {
        const s = i / ROWS, ahead = line[Math.min(ROWS, i + 1)].point.clone().sub(line[Math.max(0, i - 1)].point).normalize();
        const across = new THREE.Vector3().crossVectors(ahead, normal).normalize(), wide = (STRAP.narrow + (STRAP.wide - STRAP.narrow) * s) * Math.min(1, .5 + s * 5);
        const lifts = [-1, -.5, 0, .5, 1].map(u => { // How high her skin stands under each part of its width.
          const q = point.clone().addScaledVector(across, u * wide), hit = fit(q.clone().addScaledVector(normal, .03), normal.clone().negate());
          return hit && s < .88 ? Math.max(-.004, Math.min(.005, .03 - hit.distance)) : 0;
        });
        const lift = u => { const v = (u + 1) * 2, k = Math.min(3, Math.floor(v)); return lifts[k] + (lifts[k + 1] - lifts[k]) * (v - k); };
        return Array.from({ length: 20 }, (_, j) => {
          const turn = j / 20 * Math.PI * 2, u = Math.sign(Math.cos(turn)) * Math.abs(Math.cos(turn)) ** .7, v = Math.sin(turn);
          return point.clone().addScaledVector(across, u * wide).addScaledVector(normal, lift(u) + .0008 + Math.sign(v) * Math.abs(v) ** .7 * STRAP.thick * (v > 0 ? 1 : .6));
        });
      });
      loft(rings, s => 1 - Math.max(0, Math.min(1, (s - .45) / .5)));
    }
    // The post goes down between her toes to the sole.
    loft(Array.from({ length: 13 }, (_, i) => {
      const t = i / 12, r = .0052 * (t < .25 ? Math.sin((.3 + t / .25 * .7) * Math.PI / 2) : 1 - .25 * (t - .25));
      return Array.from({ length: 16 }, (_, j) => {
        const turn = j / 16 * Math.PI * 2;
        return new THREE.Vector3(post.point.x + Math.cos(turn) * r * side, post.point.y + .0052 - t * (post.point.y - .022), POST.along + Math.sin(turn) * r * 1.2);
      });
    }), true);
  }

  const geometry = new THREE.BufferGeometry().setFromPoints(places);
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  hold(THREE, geometry, skinned, shoes, body);
  const material = new THREE.MeshStandardMaterial({ name: 'Black patent', color: '#08080a', roughness: .13, metalness: .25, envMap, envMapIntensity: .55, fog: false });
  const mesh = new THREE.SkinnedMesh(geometry, material);
  mesh.name = 'thong-heels';
  mesh.frustumCulled = false;
  mesh.castShadow = true;
  mesh.visible = false;
  mesh.bind(shoes.skeleton, shoes.bindMatrix);
  shoes.parent.add(mesh);
  return mesh;
}

// Finds where a line meets the skin of each foot.
function footSkin(THREE, body) {
  const { position } = body.geometry.attributes, { index } = body.geometry, sides = { left: [], right: [] };
  for (let t = 0; t < index.count; t += 3) {
    const at = [0, 1, 2].map(k => index.getX(t + k));
    if (at.some(i => position.getY(i) > .24)) continue;
    const [a, b, c] = at.map(i => new THREE.Vector3().fromBufferAttribute(position, i)), middle = a.clone().add(b).add(c).divideScalar(3);
    const reach = Math.max(middle.distanceToSquared(a), middle.distanceToSquared(b), middle.distanceToSquared(c));
    sides[a.x > MIDDLE ? 'left' : 'right'].push([a, b, c, middle, reach]);
  }
  const ray = new THREE.Ray(), hit = new THREE.Vector3();
  return Object.fromEntries(Object.entries(sides).map(([side, triangles]) => [side, (from, way) => {
    ray.set(from, way);
    let best = null;
    for (const [a, b, c, middle, reach] of triangles) {
      if (ray.distanceSqToPoint(middle) > reach) continue;
      if (!ray.intersectTriangle(a, b, c, false, hit)) continue;
      const distance = hit.distanceTo(from);
      if (!best || distance < best.distance) best = { point: hit.clone(), distance, triangle: [a, b, c] };
    }
    if (!best) return null;
    const [a, b, c] = best.triangle;
    best.normal = b.clone().sub(a).cross(c.clone().sub(a)).normalize();
    if (best.normal.dot(way) > 0) best.normal.negate();
    return best;
  }]));
}

// The sole moves as her own shoes' do, and the straps with the skin beneath them.
function hold(THREE, geometry, skinned, shoes, body) {
  const { position } = geometry.attributes, joints = new Uint16Array(position.count * 4), weights = new Float32Array(position.count * 4);
  const sources = [shoes, body].map(mesh => {
    const { position: at, skinIndex, skinWeight } = mesh.geometry.attributes, near = [];
    const every = mesh === shoes ? 24 : 1; // Her shoes are far finer than this needs.
    for (let i = 0; i < at.count; i += every) if (at.getY(i) < .27) near.push(i);
    return { at, skinIndex, skinWeight, near, bones: mesh.skeleton.bones.map(bone => shoes.skeleton.bones.indexOf(bone)) };
  });
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i), y = position.getY(i), z = position.getZ(i), pull = new Map();
    for (const [source, share] of [[sources[0], 1 - skinned[i]], [sources[1], skinned[i]]]) {
      if (!share) continue;
      const { at, skinIndex, skinWeight, near, bones } = source;
      let best = 0, least = Infinity;
      for (const j of near) {
        const far = (at.getX(j) - x) ** 2 + (at.getY(j) - y) ** 2 + (at.getZ(j) - z) ** 2;
        if (far < least) { least = far; best = j; }
      }
      for (let k = 0; k < 4; k++) {
        const bone = bones[skinIndex.getComponent(best, k)], weight = skinWeight.getComponent(best, k) * share;
        if (bone >= 0 && weight) pull.set(bone, (pull.get(bone) ?? 0) + weight);
      }
    }
    const most = [...pull].sort((a, b) => b[1] - a[1]).slice(0, 4), total = most.reduce((sum, [, weight]) => sum + weight, 0) || 1;
    most.forEach(([bone, weight], k) => { joints[i * 4 + k] = bone; weights[i * 4 + k] = weight / total; });
  }
  geometry.setAttribute('skinIndex', new THREE.BufferAttribute(joints, 4));
  geometry.setAttribute('skinWeight', new THREE.BufferAttribute(weights, 4));
}
