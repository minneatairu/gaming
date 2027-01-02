// Clear slingback pumps for Venus: a pointed see-through shell on a brown sole, brown piping along its edges, a strap
// behind her ankle, and a clear heel with a brown tip. Fitted to her own feet like her other shoes; see venus-heels.js.
import { SOLE, along, build, circle, stretch } from './venus-heels.js?v=sling-v1';

// The sole runs on past her toes to a narrow squared point. Rows are as in SOLE.
const POINTED = [
  [.2060, .0205, .1705, .1885, .0075], [.2050, .0206, .1685, .1905, .0080], [.2010, .0210, .1665, .1925, .0086],
  [.1900, .0220, .1630, .1970, .0098], [.1700, .0239, .1575, .2060, .0118], [.1450, .0262, .1520, .2180, .0140],
  [.1180, .0282, .1470, .2315, .0165], [.0900, .0290, .1432, .2450, .0185], ...SOLE.slice(4).map(row => [...row.slice(0, 4), row[4] * .88]),
];
// The edge of the shell, from the middle of its throat back along the side of her foot to the strap: forward, and up.
const TOPLINE = [[.0480, .0900], [.0440, .0720], [.0320, .0635], [.0110, .0615], [-.0150, .0665], [-.0450, .0860], [-.0750, .1190], [-.0980, .1560], [-.1150, .1950]];
const THROAT = TOPLINE[0][0], POINT = .2040, CREST = [.0822, .0315]; // How high the shell is at the throat and the point.
const SLING = { end: -.1080, over: [-.1500, .3350], wide: .0080, thick: .0018 };
const PIPING = .0017, CLEAR = .0026;

export function createSlingbacks(THREE, body, shoes, envMap = null) {
  const geometry = build(THREE, body, shoes, shoe => {
    const { place, edge, fit, band, cord, paint, add, face, places } = shoe;
    const ACROSS = 14, FAN = 72, rows = [];
    for (let i = 0; i <= 44; i++) rows.push([POINT + (THROAT - POINT) * i / 44, Infinity]);
    for (let i = 1; i <= 48; i++) rows.push(along(TOPLINE, i / 48));

    // How far the shell stands from the middle of the sole, all the way over, at each step back along her foot.
    const slices = rows.map(([z]) => {
      const [, y, inner, outer] = edge(z), half = (outer - inner) / 2, base = y - .003, near = fit.along(place(0, 0, z), new THREE.Vector3(0, 0, 1)), out = [], outline = [[-half, 0]];
      const t = (POINT - z) / (POINT - THROAT), high = CREST[1] + (CREST[0] - CREST[1]) * t - .004 * Math.sin(Math.min(1, t) * Math.PI) - base;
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
    for (let pass = 0; pass < 6; pass++) {
      const now = slices.map(({ out }) => out.slice());
      for (let n = 1; n < slices.length - 1; n++) for (let i = 1; i < FAN; i++) {
        slices[n].out[i] = Math.max(now[n][i] - .0006, (now[n - 1][i] + 2 * now[n][i] + now[n + 1][i]) / 4);
      }
    }
    const on = ({ z, base, across, out }, turn) => { // `turn` runs from 0 at the inner edge to 1 at the outer.
      const at = Math.min(FAN - 1e-6, turn * FAN), k = Math.floor(at), r = out[k] + (out[k + 1] - out[k]) * (at - k), way = Math.PI * (1 - turn);
      return place(across + Math.cos(way) * r, base + Math.sin(way) * r, z);
    };

    paint(1);
    const held = (z, u) => .6 * u * Math.max(0, Math.min(1, (THROAT - z) / .08)), lines = [];
    const middles = slices.slice(0, 45).map(slice => add(on(slice, .5), 0));
    for (const way of [-1, 1]) {
      const line = [], grid = slices.map((slice, n) => {
        let most = .5;
        if (n > 44) { // Up the side as far as the edge.
          most = 0;
          while (most < .5 && on(slice, way < 0 ? most : 1 - most).y < rows[n][1]) most += .002;
        }
        return Array.from({ length: ACROSS + 1 }, (_, i) => {
          const u = i / ACROSS, p = on(slice, way < 0 ? most * u : 1 - most * u);
          if (n >= 44 && i === ACROSS) line.push(p.clone());
          return n <= 44 && i === ACROSS ? middles[n] : add(p, held(slice.z, u));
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
    // The point is closed with a brown tip.
    const tip = Array.from({ length: 25 }, (_, i) => on(slices[0], i / 24)), heart = add(place(slices[0].across, slices[0].base + .004, POINT + .0021), 0);
    cord(tip, PIPING * 1.1, 0);
    const rim = tip.map(p => add(p.clone(), 0)), clockwise = tip[0].x < tip[24].x;
    for (let i = 0; i < 24; i++) face(heart, ...(clockwise ? [rim[i + 1], rim[i]] : [rim[i], rim[i + 1]]));
  }, { sole: POINTED, heel: [[0, 27, 1], [27, 40, 0]], reach: .42 });
  if (!geometry) return null;
  const brown = new THREE.MeshStandardMaterial({ name: 'Brown patent', color: '#2c100b', roughness: .18, metalness: .2, envMap, envMapIntensity: .5, fog: false });
  const mesh = new THREE.SkinnedMesh(geometry, [brown, clearVinyl(THREE, envMap)]);
  mesh.name = 'slingbacks';
  mesh.frustumCulled = false;
  mesh.castShadow = true;
  mesh.visible = false;
  mesh.bind(shoes.skeleton, shoes.bindMatrix);
  shoes.parent.add(mesh);
  return mesh;
}

// See-through but glossy: it shows where it catches the light and where it curves away, and hardly at all face on.
function clearVinyl(THREE, envMap) {
  const material = new THREE.MeshStandardMaterial({
    name: 'Clear vinyl', color: '#b79a88', roughness: .06, metalness: 0, envMap, envMapIntensity: 2.6,
    transparent: true, opacity: .15, depthWrite: false, side: THREE.DoubleSide, fog: false,
  });
  material.onBeforeCompile = shader => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <opaque_fragment>', `
      float turned = 1.0 - abs(dot(normalize(normal), normalize(vViewPosition)));
      float shine = max(totalSpecular.r, max(totalSpecular.g, totalSpecular.b));
      diffuseColor.a = clamp(diffuseColor.a + pow(turned, 3.0) * 0.5 + shine * 1.3, 0.0, 0.92);
      #include <opaque_fragment>`);
  };
  material.customProgramCacheKey = () => 'clear-vinyl';
  return material;
}
