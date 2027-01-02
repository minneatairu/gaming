// Leopard mules for Venus, the pair that comes with her capri set: a pointed oval sole, one broad strap over the base
// of her toes with a flat bow folded across it, and a slim black heel. See venus-heels.js.
import { seamlessPrint } from './seamless-print.js?v=baked-v1';
import { SOLE, build, stretch } from './venus-heels.js?v=strap-v1';

// Rows are as in SOLE.
const OVAL = [
  [.1335, .0290, .1880, .1985, .0120], [.1322, .0290, .1775, .2085, .0132], [.1275, .0290, .1660, .2200, .0140], [.1190, .0290, .1560, .2310, .0145],
  [.1050, .0290, .1482, .2415, .0150], [.0850, .0290, .1432, .2490, .0152], ...SOLE.slice(4).map(row => [...row.slice(0, 4), row[4] * .78]),
];
const FRONT = .0620, BACK = .0180; // Of the strap, over the top of her foot.
const SWEEP = [-.0160, -.0140]; // How much further back its front and back edges are at the sides.
const LAST = BACK + SWEEP[1]; // As far back as it goes.
const CLEAR = .0032, PIPING = .0014, REPEAT = 3.2;
const TONE = [.66, .60, 1.05]; // Browner than the fur on her skin, like her capri set.

export function shapeMules(THREE, body, shoes) {
  return build(THREE, body, shoes, shoe => {
    const { place, edge, fit, band, cord, paint, add, face, places } = shoe, FAN = 60, DEEP = 18, SLICES = 30;
    // How far her foot stands from the middle of the sole, pulled taut, at each step along it.
    let slices = Array.from({ length: SLICES + 1 }, (_, n) => {
      const z = FRONT + (LAST - FRONT) * n / SLICES, [, y, inner, outer] = edge(z), half = (outer - inner) / 2, base = y - .004;
      const near = fit.along(place(0, 0, z), new THREE.Vector3(0, 0, 1)), outline = [[-half, 0]], middle = place((inner + outer) / 2, base, z);
      for (let i = 1; i < FAN; i++) {
        const turn = Math.PI * (1 - i / FAN), way = place(Math.cos(turn), Math.sin(turn), 0).sub(place(0, 0, 0)), hit = near(middle.clone().addScaledVector(way, .13), way.clone().negate());
        if (hit) { const r = hit.point.distanceTo(middle) + CLEAR; outline.push([Math.cos(turn) * r, Math.sin(turn) * r]); }
      }
      const taut = stretch([...outline, [half, 0]]);
      return { z, base, across: (inner + outer) / 2, out: Array.from({ length: FAN + 1 }, (_, i) => {
        const turn = Math.PI * (1 - i / FAN), cos = Math.cos(turn), sin = Math.sin(turn);
        let k = 1;
        while (k < taut.length - 1 && taut[k][0] * sin - taut[k][1] * cos < 0) k++;
        const [a, b] = [taut[k - 1], taut[k]], dx = b[0] - a[0], dy = b[1] - a[1];
        return Math.abs((a[0] * dy - a[1] * dx) / (cos * dy - sin * dx || 1e-9));
      }) };
    });
    const least = slices.map(({ out }) => out.slice());
    for (let pass = 0; pass < 40; pass++) slices = slices.map((slice, n) => ({ ...slice, out: slice.out.map((r, i) =>
      Math.max(least[n][i] - .0006, (2 * r + (slices[n - 1] ?? slice).out[i] + (slices[n + 1] ?? slice).out[i]) / 4)) }));
    const on = (z, turn, lift = 0) => {
      const n = Math.max(0, Math.min(SLICES - 1e-6, (z - FRONT) / (LAST - FRONT) * SLICES)), k = Math.floor(n), at = Math.min(FAN - 1e-6, turn * FAN), i = Math.floor(at);
      const spots = [slices[k], slices[k + 1]].map(({ base, across, out }) => {
        const r = out[i] + (out[i + 1] - out[i]) * (at - i) + lift, way = Math.PI * (1 - turn);
        return [across + Math.cos(way) * r, base + Math.sin(way) * r];
      });
      return place(spots[0][0] + (spots[1][0] - spots[0][0]) * (n - k), spots[0][1] + (spots[1][1] - spots[0][1]) * (n - k), z);
    };
    const span = (i, turn) => { const aside = Math.abs(turn - .5) ** 2 * 4; const a = FRONT + SWEEP[0] * aside, b = BACK + SWEEP[1] * aside; return a + (b - a) * i / DEEP; };
    const held = turn => .9 * Math.sin(Math.PI * turn) ** .5;

    paint(0);
    const grid = Array.from({ length: DEEP + 1 }, (_, i) => Array.from({ length: FAN + 1 }, (_, j) => add(on(span(i, j / FAN), j / FAN), held(j / FAN))));
    for (let i = 0; i < DEEP; i++) for (let j = 0; j < FAN; j++) {
      const [a, b, c, d] = [grid[i][j], grid[i][j + 1], grid[i + 1][j], grid[i + 1][j + 1]];
      const normal = places[b].clone().sub(places[a]).cross(places[c].clone().sub(places[a])), out = places[a].clone().sub(place(slices[0].across, slices[0].base, places[a].z));
      if (normal.dot(out) > 0) face(a, b, c, b, d, c); else face(a, c, b, b, c, d);
    }
    // The bow: a flat length folded across the strap, gathered in the middle.
    const spot = (z, turn, lift) => {
      const point = on(z, turn, lift), side = on(z, turn + .02, lift).sub(on(z, turn - .02, lift)), normal = side.cross(on(z + .006, turn, lift).sub(on(z - .006, turn, lift))).normalize();
      if (normal.y < 0) normal.negate();
      return { point, normal };
    };
    const line = Array.from({ length: 41 }, (_, i) => { const s = i / 40; return spot(.0400 + .0060 * (s - .5), .17 + .66 * s, .0024 + .0026 * Math.exp(-(((s - .5) / .12) ** 2))); });
    const folds = band(line, s => .0052 + .0092 * Math.min(1, Math.abs(s - .5) * 3.4) ** 1.4 * Math.min(1, .35 + 9 * Math.min(s, 1 - s)), .0016, () => false, () => .9);
    const knot = band(Array.from({ length: 13 }, (_, i) => spot(.0400 + .0100 * (1 - i / 6), .5, .0036 + .0040 * Math.sin(Math.PI * i / 12))), () => .0062, .0016, () => false, () => .9);

    paint(1);
    for (const side of [...folds, ...knot]) cord(side, .0009, () => .9); // Its edges, so that it stands out from the strap.
    for (const i of [0, DEEP]) cord(Array.from({ length: FAN + 1 }, (_, j) => on(span(i, j / FAN), j / FAN)), PIPING, held);
  }, { sole: OVAL, heel: [[0, 9, 0], [9, 40, 1]] });
}

// Finishes a shape made by the function above.
export function createMules(THREE, geometry, shoes, envMap = null, ready = undefined) {
  const print = seamlessPrint(new THREE.MeshStandardMaterial({ name: 'Mule leopard', color: new THREE.Color(...TONE), roughness: .5, metalness: 0, envMap, envMapIntensity: .3, side: THREE.DoubleSide, fog: false }), REPEAT);
  const map = new THREE.TextureLoader().load('/leopard-fur.png', () => { print.map = map; print.needsUpdate = true; ready?.(); });
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.anisotropy = 4;
  print.map = map;
  const black = new THREE.MeshStandardMaterial({ name: 'Mule black', color: '#08080a', roughness: .2, metalness: .2, envMap, envMapIntensity: .5, fog: false });
  const mesh = new THREE.SkinnedMesh(geometry, [print, black]);
  mesh.name = 'mules';
  mesh.frustumCulled = false;
  mesh.castShadow = true;
  mesh.visible = false;
  mesh.bind(shoes.skeleton, shoes.bindMatrix);
  shoes.parent.add(mesh);
  return mesh;
}
