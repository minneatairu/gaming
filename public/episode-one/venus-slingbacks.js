// Slingback pumps for Venus: a pointed shell and a strap behind her ankle in leopard print, black piping and sole,
// and a heel in whichever metal she is wearing. Fitted to her own feet like her other shoes; see venus-heels.js.
import { seamlessPrint } from './seamless-print.js?v=baked-v1';
import { SOLE, along, build, circle, stretch } from './venus-heels.js?v=strap-v1';

// The sole runs on past her toes to a sharp point. Rows are as in SOLE.
const POINTED = [
  [.2420, .0180, .1786, .1814, .0046], [.2410, .0181, .1778, .1822, .0050], [.2360, .0185, .1758, .1844, .0058], [.2240, .0194, .1719, .1889, .0072],
  [.2040, .0210, .1665, .1959, .0092], [.1780, .0232, .1598, .2050, .0114], [.1480, .0259, .1530, .2175, .0138],
  [.1180, .0282, .1470, .2315, .0165], [.0900, .0290, .1432, .2450, .0185], ...SOLE.slice(4).map(row => [...row.slice(0, 4), row[4] * .88]),
];
// The edge of the shell, from the middle of its throat back along the side of her foot to the strap: forward, and up.
const TOPLINE = [[.0480, .0900], [.0440, .0720], [.0320, .0635], [.0110, .0615], [-.0150, .0665], [-.0450, .0860], [-.0750, .1190], [-.0980, .1560], [-.1150, .1950]];
const THROAT = TOPLINE[0][0], POINT = .2402, CREST = [.0822, .0243]; // How high the shell is at the throat and the point.
const SLING = { end: -.1080, over: [-.1500, .3350], wide: .0080, thick: .0018 };
const PIPING = .0017, CLEAR = .0030;
const REPEAT = 4.4; // Smaller spots than on her skin, to suit a shoe.
const METAL = 2; // The heel's place among the materials.

export function shapeSlingbacks(THREE, body, shoes) {
  return build(THREE, body, shoes, shoe => {
    const { place, edge, fit, band, cord, paint, add, face, facing, places } = shoe;
    const ACROSS = 14, FAN = 72, rows = [];
    for (let i = 0; i <= 44; i++) rows.push([POINT + (THROAT - POINT) * i / 44, Infinity]);
    for (let i = 1; i <= 48; i++) rows.push(along(TOPLINE, i / 48));

    // How far the shell stands from the middle of the sole, all the way over, at each step back along her foot.
    const slices = rows.map(([z]) => {
      const [, y, inner, outer] = edge(z), half = (outer - inner) / 2, base = y - .003, near = fit.along(place(0, 0, z), new THREE.Vector3(0, 0, 1)), out = [], outline = [[-half, 0]];
      const t = (POINT - z) / (POINT - THROAT), high = CREST[1] + (CREST[0] - CREST[1]) * t - .004 * Math.sin(Math.min(1, t) * Math.PI) ** 2 - base;
      for (let i = 1; i < FAN; i++) {
        const turn = Math.PI * (1 - i / FAN), cos = Math.cos(turn), sin = Math.sin(turn), way = place(cos, sin, 0).sub(place(0, 0, 0));
        const from = place((inner + outer) / 2, base, z), hit = near(from.clone().addScaledVector(way, .13), way.clone().negate());
        let r = hit ? hit.point.distanceTo(from) + CLEAR : 0;
        if (z > .01) r = Math.max(r, (Math.abs(cos / half) ** 2.4 + (sin / high) ** 2.4) ** (-1 / 2.4)); // The shape of the shoe itself.
        if (r) outline.push([cos * r, sin * r]);
      }
      outline.push([half, 0]);
      const taut = stretch(outline);
      for (let i = 0, k = 1; i <= FAN; i++) {
        const turn = Math.PI * (1 - i / FAN), cos = Math.cos(turn), sin = Math.sin(turn);
        while (k < taut.length - 1 && taut[k][0] * sin - taut[k][1] * cos < 0) k++;
        const [a, b] = [taut[k - 1], taut[k]], dx = b[0] - a[0], dy = b[1] - a[1];
        out.push(Math.abs((a[0] * dy - a[1] * dx) / (cos * dy - sin * dx || 1e-9)));
      }
      return { z, base, across: (inner + outer) / 2, out };
    });
    // Evened out along her foot, allowing for the steps being closer together behind the throat.
    const least = slices.map(({ out }) => out.map(r => r - .0008)); // Never into her skin.
    for (let pass = 0; pass < 24; pass++) {
      const now = slices.map(({ out }) => out.slice());
      for (let n = 1; n < slices.length - 1; n++) {
        const [a, b, c] = [slices[n - 1].z, slices[n].z, slices[n + 1].z], share = (b - a) / (c - a), ease = Math.min(.5, (a - c) * (a - c) * 9000);
        for (let i = 1; i < FAN; i++) {
          const level = now[n - 1][i] + (now[n + 1][i] - now[n - 1][i]) * share;
          slices[n].out[i] = Math.max(least[n][i], now[n][i] + (level - now[n][i]) * ease);
        }
      }
    }
    const on = ({ z, base, across, out }, turn) => { // `turn` runs from 0 at the inner edge to 1 at the outer.
      const at = Math.min(FAN - 1e-6, turn * FAN), k = Math.floor(at), r = out[k] + (out[k + 1] - out[k]) * (at - k), way = Math.PI * (1 - turn);
      return place(across + Math.cos(way) * r, base + Math.sin(way) * r, z);
    };

    // Shaded by the shape itself, as the steps behind the throat are too fine to be shaded by their faces.
    const across = (z, turn) => {
      let n = 1;
      while (n < slices.length - 1 && slices[n].z > z) n++;
      const [a, b] = [slices[n - 1], slices[n]];
      return on(a, turn).lerp(on(b, turn), Math.max(0, Math.min(1, (a.z - z) / (a.z - b.z))));
    };
    const put = (slice, turn, held) => {
      const p = on(slice, turn), id = add(p, held), wide = across(slice.z, Math.min(1, turn + .03)).sub(across(slice.z, Math.max(0, turn - .03)));
      const normal = wide.cross(across(slice.z + .005, turn).sub(across(slice.z - .005, turn))).normalize();
      if (normal.dot(p.clone().sub(place(slice.across, slice.base, slice.z))) < 0) normal.negate();
      facing.set(id, normal);
      return id;
    };

    paint(1);
    const held = (z, u) => .6 * u * Math.max(0, Math.min(1, (THROAT - z) / .08)), lines = [];
    const middles = slices.slice(0, 45).map(slice => put(slice, .5, 0));
    for (const way of [-1, 1]) {
      const line = [], grid = slices.map((slice, n) => {
        let most = .5;
        if (n > 44) { // Up the side as far as the edge.
          most = 0;
          while (most < .5 && on(slice, way < 0 ? most : 1 - most).y < rows[n][1]) most += .002;
        }
        return Array.from({ length: ACROSS + 1 }, (_, i) => {
          const u = i / ACROSS, turn = way < 0 ? most * u : 1 - most * u;
          if (n >= 44 && i === ACROSS) line.push(on(slice, turn));
          return n <= 44 && i === ACROSS ? middles[n] : put(slice, turn, held(slice.z, u));
        });
      });
      lines.push(line);
      for (let n = 0; n + 1 < grid.length; n++) for (let i = 0; i < ACROSS; i++) {
        const [a, b, c, d] = [grid[n][i], grid[n][i + 1], grid[n + 1][i], grid[n + 1][i + 1]];
        // Faced outward, away from the middle of the sole.
        const normal = places[b].clone().sub(places[a]).cross(places[c].clone().sub(places[a]));
        const outward = places[a].clone().sub(place(slices[n].across, slices[n].base, slices[n].z));
        if (normal.dot(outward) > 0) face(a, b, c, b, d, c); else face(a, c, b, b, c, d);
      }
    }
    const ends = s => 1 - Math.max(0, Math.abs(s - .5) * 2 - .5) * 2;
    const sides = band(circle(THREE, shoe, SLING.end, SLING.over), s => SLING.wide * Math.min(1, .55 + 4 * Math.min(s, 1 - s)), SLING.thick, s => Math.abs(s - .5) < .42, ends);

    paint(0);
    for (const side of sides) cord(side, PIPING, ends);
    cord([...lines[0].reverse(), ...lines[1].slice(1)], PIPING, s => held(along(TOPLINE, Math.abs(s - .5) * 2)[0], 1));
    // The point is closed with a black tip.
    const tip = Array.from({ length: 25 }, (_, i) => on(slices[0], i / 24)), heart = add(place(slices[0].across, slices[0].base + .004, POINT + .0021), 0);
    cord(tip, PIPING * .6, 0);
    const rim = tip.map(p => add(p.clone(), 0)), clockwise = tip[0].x < tip[24].x;
    for (let i = 0; i < 24; i++) face(heart, ...(clockwise ? [rim[i + 1], rim[i]] : [rim[i], rim[i + 1]]));
  }, { sole: POINTED, heel: [[0, 40, METAL]], reach: .42 });
}

// Finishes a shape made by the function above.
export function createSlingbacks(THREE, geometry, shoes, envMap = null, ready = undefined) {
  const black = new THREE.MeshStandardMaterial({ name: 'Black patent', color: '#08080a', roughness: .13, metalness: .25, envMap, envMapIntensity: .55, fog: false });
  const print = seamlessPrint(new THREE.MeshStandardMaterial({
    name: 'Leopard', roughness: .32, metalness: 0, envMap, envMapIntensity: .35, side: THREE.DoubleSide, fog: false,
  }), REPEAT);
  const mesh = new THREE.SkinnedMesh(geometry, [black, print, shoes.material]);
  mesh.userData.metal = METAL;
  const maps = new Map();
  let wanted;
  mesh.userData.finish = ({ texture }) => {
    wanted = texture;
    if (!maps.has(texture)) {
      const map = new THREE.TextureLoader().load(texture, () => {
        map.loaded = true;
        if (wanted !== texture) return;
        print.map = map; // Until now she kept the last print.
        ready?.();
      }, undefined, () => maps.delete(texture));
      map.colorSpace = THREE.SRGBColorSpace;
      map.wrapS = map.wrapT = THREE.RepeatWrapping;
      map.anisotropy = 4;
      maps.set(texture, map);
    }
    const map = maps.get(texture);
    if (map.loaded || !print.map) print.map = map;
  };
  mesh.name = 'slingbacks';
  mesh.frustumCulled = false;
  mesh.castShadow = true;
  mesh.visible = false;
  mesh.bind(shoes.skeleton, shoes.bindMatrix);
  shoes.parent.add(mesh);
  return mesh;
}
