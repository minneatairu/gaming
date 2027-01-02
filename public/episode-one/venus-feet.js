// Stands Venus's feet on her shoes. Her soles were modelled hovering over the insole, by as much as an inch under the
// ball of her foot and under one heel, and sunk through it elsewhere. The underside of each is pressed flat onto it,
// less and less further up, so the tops of her feet and toes stay as they were. Her skin there then bends exactly as
// the shoe does. Her sisters share her model; only her own copy is changed.
import { MIDDLE, SOLE, along, footSkin, soleHold } from './venus-heels.js?v=steady-v1';

const SINK = .0008, MOST = .030; // How far her weight presses in, and the widest gap that is closed.
const smooth = t => { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t); };

export function plantFeet(THREE, body) {
  const { geometry } = body, { position, normal, skinIndex, skinWeight } = geometry.attributes;
  const STEPS = 96, WIDE = 16, skin = footSkin(THREE, body, .42), V = (...at) => new THREE.Vector3(...at);
  const rows = Array.from({ length: STEPS + 1 }, (_, i) => along(SOLE, i / STEPS)).map(([z, y, inner, outer], i) => {
    const a = along(SOLE, Math.max(0, i - 1) / STEPS), b = along(SOLE, Math.min(STEPS, i + 1) / STEPS), long = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    return { z, y, mid: (inner + outer) / 2, half: (outer - inner) / 2, nz: (b[1] - a[1]) / long, ny: -(b[0] - a[0]) / long };
  });
  const bones = body.skeleton.bones.map(bone => bone.name.toLowerCase().replace(/[^a-z0-9]/g, '')), moved = new Map();
  for (const side of ['left', 'right']) {
    const mirror = x => side === 'left' ? x : MIDDLE * 2 - x, tail = side === 'left' ? 'l' : 'r';
    const foot = bones.indexOf('foot' + tail), toes = bones.indexOf('toes01' + tail);
    // How far her skin is off the insole, all over it.
    let gaps = rows.map(row => {
      const found = Array.from({ length: WIDE + 1 }, (_, j) => {
        const u = (j / WIDE * 2 - 1) * .96, way = V(0, row.ny, row.nz), from = V(mirror(row.mid + u * row.half), row.y, row.z).addScaledVector(way, -.05);
        const hit = skin[side](from, way);
        return hit && hit.distance < .11 && hit.normal.dot(way) < -.3 ? hit.distance - .05 + .0016 * (1 - u ** 4) + SINK : null;
      });
      const sound = found.filter(gap => gap !== null).sort((a, b) => a - b), usual = sound[sound.length >> 1];
      return found.map(gap => gap === null ? null : Math.min(gap, usual + .012, MOST)); // The round of her foot's edge stays round.
    });
    // Spread to where there is no skin above, then evened out.
    for (let pass = 0; pass < 60 && gaps.some(row => row.includes(null)); pass++) gaps = gaps.map((row, i) => row.map((gap, j) => {
      if (gap !== null) return gap;
      const near = [row[j - 1], row[j + 1], gaps[i - 1]?.[j], gaps[i + 1]?.[j]].filter(value => value !== null && value !== undefined);
      return near.length ? near.reduce((a, b) => a + b, 0) / near.length : null;
    }));
    for (let pass = 0; pass < 4; pass++) gaps = gaps.map((row, i) => row.map((gap, j) => (4 * gap + (row[j - 1] ?? gap) + (row[j + 1] ?? gap) + (gaps[i - 1]?.[j] ?? gap) + (gaps[i + 1]?.[j] ?? gap)) / 8));

    for (let i = 0; i < position.count; i++) {
      const x = position.getX(i), y = position.getY(i), z = position.getZ(i);
      if (y > .36 || (x > MIDDLE) !== (side === 'left')) continue;
      let best = 0, least = Infinity;
      rows.forEach((row, k) => { const far = (row.z - z) ** 2 + (row.y - y) ** 2; if (far < least) { least = far; best = k; } });
      const row = rows[best], off = (z - row.z) * row.nz + (y - row.y) * row.ny, u = Math.max(-1, Math.min(1, (mirror(x) - row.mid) / row.half));
      const at = Math.min(WIDE - 1e-6, (u / .96 + 1) / 2 * WIDE), j = Math.max(0, Math.floor(at)), t = Math.max(0, at - j), gap = gaps[best][j] * (1 - t) + gaps[best][j + 1] * t;
      const share = 1 - smooth((off - gap) / Math.max(.040, Math.abs(gap) * 2.2));
      if (share <= 0) continue;
      position.setXYZ(i, x, y - row.ny * gap * share, z - row.nz * gap * share);
      moved.set(i, share);
      if (foot < 0 || toes < 0) continue;
      const bend = soleHold(z), held = new Map([[toes, bend * share], [foot, (1 - bend) * share]]);
      for (let k = 0; k < 4; k++) { const bone = skinIndex.getComponent(i, k); held.set(bone, (held.get(bone) ?? 0) + skinWeight.getComponent(i, k) * (1 - share)); }
      const most = [...held].sort((a, b) => b[1] - a[1]).slice(0, 4), total = most.reduce((sum, [, w]) => sum + w, 0);
      for (let k = 0; k < 4; k++) { skinIndex.setComponent(i, k, most[k]?.[0] ?? 0); skinWeight.setComponent(i, k, (most[k]?.[1] ?? 0) / total); }
    }
  }
  // Shaded afresh where it moved, across the edges where her skin was cut for its print.
  const { index } = geometry, sums = new Map(), key = i => [position.getX(i), position.getY(i), position.getZ(i)].map(v => Math.round(v * 1e5)).join();
  for (let t = 0; t < index.count; t += 3) {
    const at = [0, 1, 2].map(k => index.getX(t + k));
    if (!at.some(i => moved.has(i))) continue;
    const [a, b, c] = at.map(i => V().fromBufferAttribute(position, i)), face = b.sub(a).cross(c.sub(a));
    for (const i of at) { const k = key(i); sums.set(k, (sums.get(k) ?? V()).add(face)); }
  }
  for (const [i, share] of moved) {
    const face = sums.get(key(i));
    if (!face?.lengthSq()) continue;
    const next = V().fromBufferAttribute(normal, i).lerp(face.clone().normalize(), Math.min(1, share * 1.5)).normalize();
    normal.setXYZ(i, next.x, next.y, next.z);
  }
  for (const attribute of [position, normal, skinIndex, skinWeight]) attribute.needsUpdate = true;
}
