// Venus's shoes, both on one square-toed sole and curved stiletto, and fitted to her own bare feet, which the model
// has whole. Her sandals were modelled with lumpy straps that stood off her skin, so they are made again here with
// even ones. Her patent thong heels have two straps that run from a post beside her big toe back along her
// foot to either side of the arch; they are made only when they are first chosen.

// One shoe, for her left foot, in the pose she was modelled in; her right is its mirror image about MIDDLE.
// Along the top of the sole from toe to heel: forward, up, the two edges across, and how thick it is there.
export const SOLE = [
  [.1180, .0290, .1555, .2340, .0178], [.1168, .0290, .1510, .2380, .0182], [.1120, .0290, .1480, .2415, .0185],
  [.0900, .0290, .1438, .2475, .0190], [.0600, .0290, .1400, .2565, .0195], [.0300, .0290, .1380, .2670, .0200],
  [0, .0285, .1370, .2720, .0210], [-.0300, .0270, .1370, .2740, .0215], [-.0520, .0300, .1390, .2730, .0200],
  [-.0720, .0430, .1420, .2690, .0175], [-.0900, .0680, .1460, .2630, .0155], [-.1050, .1020, .1500, .2580, .0145],
  [-.1200, .1420, .1520, .2540, .0140], [-.1390, .1750, .1520, .2530, .0145], [-.1570, .1955, .1520, .2570, .0155],
  [-.1745, .2120, .1545, .2600, .0160], [-.1915, .2260, .1610, .2570, .0160], [-.2035, .2355, .1730, .2470, .0150],
  [-.2100, .2405, .1860, .2340, .0130], [-.2130, .2425, .1980, .2220, .0100],
];
export const MIDDLE = .0510, GROUND = -.003;
// Down the heel: how far down it is, its middle from toe to heel, and half its width and depth.
const HEEL = [
  [0, -.1770, .0400, .0330], [.06, -.1810, .0330, .0270], [.14, -.1855, .0235, .0195], [.26, -.1895, .0150, .0135],
  [.42, -.1915, .0100, .0098], [.62, -.1915, .0080, .0084], [.82, -.1900, .0086, .0090], [.95, -.1890, .0104, .0108], [1, -.1888, .0108, .0112],
];
const POST = { across: .1870, along: .0600 }; // Between her big toe and the next.
// Each sandal strap crosses in one flat plane: where it meets the sole, and where it crosses the top of her foot.
const SANDAL = [{ end: .0240, over: [.0530, .0760], settle: 0 }, { end: -.1020, over: [-.0250, .1720], settle: .8 }];
const BAND = { wide: .0042, thick: .0019 };
const STRAP = { back: -.1250, narrow: .0066, wide: .0112, thick: .0030 }; // Widths are half the strap's.

// A smooth value between rows of a table, each row starting with where it applies.
export const along = (rows, t) => {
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

// `shoes` is the pair she was modelled with, `body` her skin, and `addStraps` makes the straps of one shoe. A shoe of
// several materials names which one each length of the heel is in, and calls `paint` before making anything else.
export function build(THREE, body, shoes, addStraps, { sole = SOLE, heel = [[0, 40, 0]], reach = .24 } = {}) {
  const places = [], parts = [], facing = new Map(), skinned = []; // `skinned`: how far each point is held by her skin rather than the sole.
  const add = (p, strap) => { skinned.push(strap); return places.push(p) - 1; };
  const skin = footSkin(THREE, body, reach);
  let index;
  const paint = which => { index = parts[which] ??= []; };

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

    paint(0);
    // The sole: a rounded slab swept along her foot, very slightly hollow on top.
    const STEPS = 96, top = Array.from({ length: STEPS + 1 }, (_, i) => along(sole, i / STEPS));
    loft(top.map(([z, y, inner, outer, thick], i) => {
      const a = top[Math.max(0, i - 1)], b = top[Math.min(STEPS, i + 1)], long = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      const nz = (b[1] - a[1]) / long, ny = -(b[0] - a[0]) / long; // Up, out of the insole.
      const half = (outer - inner) / 2, mid = (outer + inner) / 2, r = Math.min(.0034, thick * .3, half * .6), tuck = Math.min(1, half / .008), ring = [];
      const at = (u, depth) => ring.push(place(mid + u, y - ny * depth, z - nz * depth));
      for (let j = 0; j <= 10; j++) { const u = j / 5 - 1; at(u * (half - r), .0016 * (1 - u ** 4)); }
      for (let j = 1; j <= 4; j++) { const q = j / 5 * Math.PI / 2; at(half - r + Math.sin(q) * r, r - Math.cos(q) * r); }
      at(half, r); at(half - .0006, thick * .62); at(half - .0022 * tuck, thick * .70); at(half - .0022 * tuck, thick * .94); at(half - .0050 * tuck, thick);
      at(0, thick);
      at(-half + .0050 * tuck, thick); at(-half + .0022 * tuck, thick * .94); at(-half + .0022 * tuck, thick * .70); at(-half + .0006, thick * .62); at(-half, r);
      for (let j = 4; j >= 1; j--) { const q = j / 5 * Math.PI / 2; at(-half + r - Math.sin(q) * r, r - Math.cos(q) * r); }
      return ring;
    }), false);

    // The heel grows out from under her own and sweeps in to a slim stem.
    const seat = z => { const rows = top.map(([at, y, , , thick]) => [-at, y - thick * .6]); return between(rows, -z)[1]; };
    const stem = Array.from({ length: 41 }, (_, i) => {
      const [t, mid, wide, deep] = along(HEEL, i / 40);
      return Array.from({ length: 28 }, (_, j) => {
        const turn = j / 28 * Math.PI * 2, x = .2100 + Math.cos(turn) * wide, z = mid + Math.sin(turn) * deep, from = seat(Math.max(-.209, z));
        return place(x, from + (GROUND - from) * t, z);
      });
    });
    for (const [from, to, which] of heel) { paint(which); loft(stem.slice(from, to + 1), false); }
    paint(0);

    // The straps lie on her skin, so they follow the shape of each foot.
    const edge = z => between(top.map(row => [-row[0], ...row.slice(1)]), -z), fit = skin[flip ? 'right' : 'left'];
    // Where a strap goes down into the edge of the sole, which is steep toward the heel. `way` is -1 on the inside.
    const anchor = (z, way) => {
      const at = edge(z), near = edge(z + .004), slope = Math.atan2(at[1] - near[1], .004), across = at[way < 0 ? 2 : 3];
      return { top: place(across, at[1], z), foot: place(across, at[1] - Math.cos(slope) * .007, z - Math.sin(slope) * .007) };
    };
    // A round cord.
    const cord = (points, r, held) => {
      const last = points.length - 1, side = new THREE.Vector3(1, .01, .02);
      loft(points.map((p, i) => {
        const ahead = points[Math.min(last, i + 1)].clone().sub(points[Math.max(0, i - 1)]).normalize();
        side.addScaledVector(ahead, -side.dot(ahead)).normalize(); // Carried along, so it never twists.
        const up = new THREE.Vector3().crossVectors(ahead, side);
        return Array.from({ length: 8 }, (_, j) => p.clone().addScaledVector(side, Math.cos(j * Math.PI / 4) * r).addScaledVector(up, Math.sin(j * Math.PI / 4) * r));
      }), held);
    };
    // A flat band along `line`, standing just clear of whatever is beneath it. Polished metal shows every ripple, so
    // how it tilts and how high it stands are both evened out along its length.
    const band = (line, width, thick, under, held) => {
      const last = line.length - 1, even = (values, mix, passes = 14) => {
        for (let pass = 0; pass < passes; pass++) {
          const now = values.slice();
          for (let i = 1; i < last; i++) values[i] = mix(now[i - 1], now[i], now[i + 1]);
        }
        return values;
      };
      // Tilted to lie flat on her skin from one edge of the band to the other.
      const laid = line.map(({ point, normal }, i) => {
        if (!under(i / last)) return normal;
        const ahead = line[Math.min(last, i + 1)].point.clone().sub(line[Math.max(0, i - 1)].point).normalize(), across = new THREE.Vector3().crossVectors(ahead, normal).normalize();
        const [a, b] = [-1, 1].map(u => fit(point.clone().addScaledVector(across, u * width(i / last)).addScaledVector(normal, .03), normal.clone().negate()));
        if (!a || !b || Math.max(a.distance, b.distance) > .045) return normal;
        const flat = b.point.sub(a.point).normalize().cross(ahead).normalize();
        return flat.dot(normal) < 0 ? flat.negate() : flat;
      });
      const normals = even(laid, (a, b, c) => b.clone().multiplyScalar(2).add(a).add(c).normalize(), 60);
      const frames = line.map(({ point }, i) => {
        const ahead = line[Math.min(last, i + 1)].point.clone().sub(line[Math.max(0, i - 1)].point).normalize(), normal = normals[i];
        return { point, normal, across: new THREE.Vector3().crossVectors(ahead, normal).normalize(), wide: width(i / last) };
      });
      const needed = frames.map(({ point, normal, across, wide }, i) => !under(i / last) ? 0 : Math.max(0, ...[-1, -.5, 0, .5, 1].map(u => {
        const hit = fit(point.clone().addScaledVector(across, u * wide * .9).addScaledVector(normal, .03), normal.clone().negate());
        return hit ? Math.min(.006, .03 - hit.distance) : 0;
      })));
      const lifts = even(needed.map((_, i) => Math.max(...needed.slice(Math.max(0, i - 2), i + 3))), (a, b, c) => (a + 2 * b + c) / 4);
      loft(frames.map(({ point, normal, across, wide }, i) => Array.from({ length: 20 }, (_, j) => {
        const turn = j / 20 * Math.PI * 2, u = Math.sign(Math.cos(turn)) * Math.abs(Math.cos(turn)) ** .7, v = Math.sin(turn);
        return point.clone().addScaledVector(across, u * wide).addScaledVector(normal, lifts[i] + .0004 + Math.sign(v) * Math.abs(v) ** .7 * thick * (v > 0 ? 1 : .6));
      })), held);
      return [-1, 1].map(u => frames.map(({ point, normal, across, wide }, i) => point.clone().addScaledVector(across, u * wide).addScaledVector(normal, lifts[i] + .0004)));
    };
    if (addStraps({ side, place, edge, fit, anchor, band, cord, loft, paint, add, facing, face: (...at) => index.push(...at), places }) === false) return null;
  }

  const geometry = new THREE.BufferGeometry().setFromPoints(places);
  geometry.setIndex(parts.flat());
  if (parts.length > 1) parts.reduce((start, part, which) => { geometry.addGroup(start, part.length, which); return start + part.length; }, 0);
  geometry.computeVertexNormals();
  for (const [at, normal] of facing) geometry.attributes.normal.setXYZ(at, normal.x, normal.y, normal.z);
  hold(THREE, geometry, skinned, shoes, body);
  return geometry;
}

// Pulls a strap taut like a string, and back out wherever that takes it under her skin.
function pull(fit, line, passes) {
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
}

// The outline of a cross-section without its hollows, as something pulled tight around it would lie.
export function stretch(outline) {
  const taut = [];
  for (const c of outline) {
    while (taut.length > 1) {
      const [a, b] = taut.slice(-2);
      if ((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]) < 0) break;
      taut.pop();
    }
    taut.push(c);
  }
  return taut;
}

// The way of a strap that goes round her foot in one flat plane, from one edge of the sole at `end` to the other.
export function circle(THREE, { place, edge, fit, anchor }, end, over, settle = .8) {
  const inner = anchor(end, -1), outer = anchor(end, 1), row = edge(over[0]), crest = place((row[2] + row[3]) / 2, over[1], over[0]);
  const middle = inner.top.clone().add(outer.top).multiplyScalar(.5), x = outer.top.clone().sub(inner.top).normalize();
  const y = crest.sub(middle); y.addScaledVector(x, -y.dot(x)).normalize();
  const flat = new THREE.Vector3().crossVectors(x, y).normalize(), near = fit.along(middle, flat), ROWS = 64, reach = .16 + Math.max(0, over[1] - .18);
  middle.addScaledVector(y, .012);
  // Pulled taut in that plane: the outline of her foot without its hollows, from one end to the other.
  const at = p => { const q = p.clone().sub(middle); return [q.dot(x), q.dot(y)]; };
  const outline = [at(inner.top)];
  for (let i = 1; i < 120; i++) {
    const turn = Math.PI * (1 - i / 120), out = x.clone().multiplyScalar(Math.cos(turn)).addScaledVector(y, Math.sin(turn));
    const hit = near(middle.clone().addScaledVector(out, reach), out.negate());
    if (hit) outline.push(at(hit.point));
  }
  outline.push(at(outer.top));
  const taut = stretch(outline);
  const far = [0];
  for (let i = 1; i < taut.length; i++) far.push(far[i - 1] + Math.hypot(taut[i][0] - taut[i - 1][0], taut[i][1] - taut[i - 1][1]));
  let spots = Array.from({ length: ROWS + 1 }, (_, i) => {
    const d = far.at(-1) * i / ROWS;
    let k = 1;
    while (k < far.length - 1 && far[k] < d) k++;
    const t = (d - far[k - 1]) / (far[k] - far[k - 1]);
    return taut[k - 1].map((v, n) => v + (taut[k][n] - v) * t);
  });
  for (let pass = 0; pass < 16; pass++) spots = spots.map((p, i) => !i || i === ROWS ? p : p.map((v, n) => (spots[i - 1][n] + 2 * v + spots[i + 1][n]) / 4));
  // Real straps give a little, so it settles most of the way into those hollows.
  for (let round = 0; settle && round < 3; round++) {
    spots = spots.map(([px, py], i) => {
      if (!i || i === ROWS) return [px, py];
      const a = spots[i - 1], b = spots[i + 1], long = Math.hypot(b[0] - a[0], b[1] - a[1]), nx = (a[1] - b[1]) / long, ny = (b[0] - a[0]) / long;
      const out = x.clone().multiplyScalar(nx).addScaledVector(y, ny), hit = near(middle.clone().addScaledVector(x, px).addScaledVector(y, py).addScaledVector(out, .03), out.negate());
      const gap = hit ? Math.max(-.006, Math.min(.010, hit.distance - .03)) * (hit.distance > .05 ? 0 : 1) : 0, ends = Math.min(1, Math.min(i, ROWS - i) / 6);
      return [px - nx * gap * settle * ends, py - ny * gap * settle * ends];
    });
    for (let pass = 0; pass < 6; pass++) spots = spots.map((p, i) => !i || i === ROWS ? p : p.map((v, n) => (spots[i - 1][n] + 2 * v + spots[i + 1][n]) / 4));
  }
  const line = spots.map(([px, py], i) => {
    const a = spots[Math.max(0, i - 1)], b = spots[Math.min(ROWS, i + 1)];
    return { point: middle.clone().addScaledVector(x, px).addScaledVector(y, py), normal: x.clone().multiplyScalar(a[1] - b[1]).addScaledVector(y, b[0] - a[0]).normalize() };
  });
  for (let i = 0; i <= ROWS; i++) {
    const s = i / ROWS;
    line[i].point.lerp(s < .5 ? inner.foot : outer.foot, Math.max(0, Math.abs(s - .5) * 2 - .86) ** 2 / .0196);
  }
  return line;
}

const modelled = new WeakMap(); // Her sandals as they came, which every pair moves like.

// Makes her own sandals again with even straps, keeping their mesh so that everything fitted to it still works.
// The geometry is hers alone; her sisters keep theirs.
export function tidySandals(THREE, body, shoes) {
  const geometry = build(THREE, body, shoes, ({ place, edge, fit, anchor, band }) => {
    for (const { end, over, settle } of SANDAL) {
      const line = circle(THREE, { place, edge, fit, anchor }, end, over, settle);
      band(line, () => BAND.wide, BAND.thick, s => Math.abs(s - .5) < .42, s => 1 - Math.max(0, Math.abs(s - .5) * 2 - .5) * 2);
    }
  });
  if (!geometry) return;
  modelled.set(shoes, shoes.geometry);
  shoes.geometry = geometry;
}

export function shapeThongHeels(THREE, body, shoes) {
  return build(THREE, body, shoes, ({ side, place, edge, fit, anchor, band, loft }) => {
    const onto = (from, to) => fit(from, to.clone().sub(from).normalize());
    const post = onto(place(POST.across, .2, POST.along), place(POST.across, 0, POST.along));
    if (!post) return false;
    for (const way of [-1, 1]) {
      const end = edge(STRAP.back), { top, foot } = anchor(STRAP.back, way), ROWS = 48;
      const COARSE = 12, rough = pull(fit, Array.from({ length: COARSE + 1 }, (_, i) => {
        // To begin with, over the top of her foot and then back along its side.
        const s = i / COARSE, z = POST.along + (STRAP.back - POST.along) * s, row = edge(z), rise = post.point.y + (end[1] - post.point.y) * s;
        const axis = place((row[2] + row[3]) / 2, rise - .035 * (1 - s) ** 2, z);
        const head = Math.atan2(post.point.y - axis.y, (post.point.x - axis.x) * side), last = way < 0 ? Math.PI : 0;
        const turn = head + (last - head) * Math.min(1, s / .6), out = new THREE.Vector3(Math.cos(turn) * side, Math.sin(turn), 0);
        const hit = i < COARSE && fit(axis.clone().addScaledVector(out, .12), out.clone().negate());
        return hit || { point: top.clone(), normal: out };
      }), 110);
      const rows = rough.map(({ point, normal }) => [...point.toArray(), ...normal.toArray()]);
      const line = pull(fit, Array.from({ length: ROWS + 1 }, (_, i) => {
        const at = along(rows, i / ROWS);
        return { point: new THREE.Vector3(...at.slice(0, 3)), normal: new THREE.Vector3(...at.slice(3)).normalize() };
      }), 8);
      for (let i = 0; i <= ROWS; i++) line[i].point.lerp(foot, Math.max(0, (i / ROWS - .86) / .14) ** 2);
      band(line, s => (STRAP.narrow + (STRAP.wide - STRAP.narrow) * s) * Math.min(1, .5 + s * 5), STRAP.thick, s => s < .88,
        s => 1 - Math.max(0, Math.min(1, (s - .45) / .5)));
    }
    // The post goes down between her toes to the sole.
    loft(Array.from({ length: 13 }, (_, i) => {
      const t = i / 12, r = .0052 * (t < .25 ? Math.sin((.3 + t / .25 * .7) * Math.PI / 2) : 1 - .25 * (t - .25));
      return Array.from({ length: 16 }, (_, j) => {
        const turn = j / 16 * Math.PI * 2;
        return new THREE.Vector3(post.point.x + Math.cos(turn) * r * side, post.point.y + .0052 - t * (post.point.y - .022), POST.along + Math.sin(turn) * r * 1.2);
      });
    }), true);
  });
}

// Finishes a shape made by the function above.
export function createThongHeels(THREE, geometry, shoes, envMap = null) {
  const material = new THREE.MeshStandardMaterial({ name: 'Patent', color: '#9c0018', roughness: .13, metalness: .25, envMap, envMapIntensity: .55, fog: false });
  const mesh = new THREE.SkinnedMesh(geometry, material);
  mesh.userData.finish = ({ color, chrome = false }) => {
    material.color.set(color);
    material.metalness = chrome ? 1 : .25;
    material.envMapIntensity = chrome ? 1 : .55;
  };
  mesh.name = 'thong-heels';
  mesh.frustumCulled = false;
  mesh.castShadow = true;
  mesh.visible = false;
  mesh.bind(shoes.skeleton, shoes.bindMatrix);
  shoes.parent.add(mesh);
  return mesh;
}

// Finds where a line meets the skin of each foot.
export function footSkin(THREE, body, height = .24) {
  const { position } = body.geometry.attributes, { index } = body.geometry, sides = { left: [], right: [] };
  for (let t = 0; t < index.count; t += 3) {
    const at = [0, 1, 2].map(k => index.getX(t + k));
    if (at.some(i => position.getY(i) > height)) continue;
    const [a, b, c] = at.map(i => new THREE.Vector3().fromBufferAttribute(position, i)), middle = a.clone().add(b).add(c).divideScalar(3);
    const reach = Math.max(middle.distanceToSquared(a), middle.distanceToSquared(b), middle.distanceToSquared(c));
    sides[a.x > MIDDLE ? 'left' : 'right'].push([a, b, c, middle, reach]);
  }
  const ray = new THREE.Ray(), hit = new THREE.Vector3();
  const finder = triangles => {
    const find = (from, way) => {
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
    };
    find.along = (point, flat) => finder(triangles.filter(([, , , middle, reach]) => Math.abs(middle.clone().sub(point).dot(flat)) <= Math.sqrt(reach)));
    find.near = (point, far) => finder(triangles.filter(([, , , middle, reach]) => middle.distanceTo(point) <= far + Math.sqrt(reach)));
    return find;
  };
  return Object.fromEntries(Object.entries(sides).map(([side, triangles]) => [side, finder(triangles)]));
}

// How much the sole goes with her toes rather than her heel: it bends under the ball of her foot.
export const soleHold = z => { const t = Math.max(0, Math.min(1, (z + .070) / .070)); return t * t * (3 - 2 * t); };

// The sole bends at the ball of her foot, and the straps move with the skin beneath them.
export function hold(THREE, geometry, skinned, shoes, body) {
  const { position } = geometry.attributes, joints = new Uint16Array(position.count * 4), weights = new Float32Array(position.count * 4);
  const sources = [shoes, body].map(mesh => {
    const { position: at, skinIndex, skinWeight } = (modelled.get(mesh) ?? mesh.geometry).attributes, near = [[], []];
    const every = mesh === shoes ? 24 : 1; // Her shoes are far finer than this needs.
    for (let i = 0; i < at.count; i += every) if (at.getY(i) < .27) near[+(at.getX(i) > MIDDLE)].push(i);
    return { skinIndex, skinWeight, near, spots: near.map(list => Float32Array.from(list.flatMap(i => [at.getX(i), at.getY(i), at.getZ(i)]))), bones: mesh.skeleton.bones.map(bone => shoes.skeleton.bones.indexOf(bone)) };
  });
  const named = (part, foot) => shoes.skeleton.bones.findIndex(bone => bone.name.toLowerCase().replace(/[^a-z0-9]/g, '') === part + (foot ? 'l' : 'r'));
  const ends = [0, 1].map(foot => [named('toes01', foot), named('foot', foot)]);
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i), y = position.getY(i), z = position.getZ(i), pull = new Map();
    for (const [source, share] of [[sources[0], 1 - skinned[i]], [sources[1], skinned[i]]]) {
      if (!share) continue;
      const [toes, heel] = ends[+(x > MIDDLE)];
      if (source === sources[0] && toes >= 0 && heel >= 0) {
        const bend = soleHold(z);
        pull.set(toes, (pull.get(toes) ?? 0) + bend * share);
        pull.set(heel, (pull.get(heel) ?? 0) + (1 - bend) * share);
        continue;
      }
      const { skinIndex, skinWeight, bones } = source, foot = +(x > MIDDLE), spots = source.spots[foot];
      let best = 0, least = Infinity;
      for (let j = 0; j < spots.length; j += 3) {
        const dx = spots[j] - x, dy = spots[j + 1] - y, dz = spots[j + 2] - z, far = dx * dx + dy * dy + dz * dz;
        if (far < least) { least = far; best = source.near[foot][j / 3]; }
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
