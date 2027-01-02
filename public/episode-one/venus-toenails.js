// Short rounded-square toenails, laid on each of Venus's own toes, which were modelled without any. They share her
// fingernails' polish, so the nail colour she is given in the wardrobe is on both.
import { footSkin, hold, MIDDLE } from './venus-heels.js?v=steady-v1';

// From the big toe to the little one: how far across (as for her left foot), half the nail's width, and how round the toe's end is.
const TOES = {
  left: [[.1645, .0112, .0185], [.1940, .0061, .0125], [.2135, .0057, .0120], [.2325, .0053, .0115], [.2530, .0043, .0100]],
  right: [[.1710, .0106, .0180], [.2010, .0061, .0125], [.2290, .0056, .0120], [.2490, .0049, .0110], [.2620, .0040, .0095]],
};
const BACK = -.16, FRONT = 1.14; // How far over the end of the toe each nail runs, in radians from straight up.
const ACROSS = 14, ALONG = 18, THICK = .0011;

export function createToenails(THREE, body, shoes, material) {
  const skin = footSkin(THREE, body), places = [], index = [];
  for (const [foot, toes] of Object.entries(TOES)) {
    const side = foot === 'left' ? 1 : -1;
    for (const [across, half, round] of toes) {
      const x = side > 0 ? across : MIDDLE * 2 - across, near = skin[foot].near(new THREE.Vector3(x, .045, .07), .07);
      // The middle of the rounded end of the toe.
      let tip = -Infinity;
      for (let y = .032; y < .052; y += .003) tip = Math.max(tip, near(new THREE.Vector3(x, y, .16), new THREE.Vector3(0, 0, -1))?.point.z ?? tip);
      const top = near(new THREE.Vector3(x, .12, tip - round), new THREE.Vector3(0, -1, 0))?.point.y;
      if (!Number.isFinite(tip) || !top) continue;
      const middle = new THREE.Vector3(x, top - round, tip - round), spots = [], ways = [], reach = [];
      for (let j = 0; j <= ALONG; j++) {
        const v = -Math.cos(j / ALONG * Math.PI), wide = Math.max(.02, 1 - Math.abs(v) ** (v < 0 ? 9 : 4)) ** (1 / 4); // Squarer behind, where it stretches.
        const over = BACK + (FRONT - BACK) * (v + 1) / 2;
        for (let i = 0; i <= ACROSS; i++) {
          const spot = middle.clone(), way = new THREE.Vector3(0, Math.cos(over), Math.sin(over));
          spot.x += half * wide * Math.sin((i / ACROSS - .5) * Math.PI);
          const hit = near(spot.clone().addScaledVector(way, round * 1.7), way.clone().negate());
          spots.push(spot);
          ways.push(way);
          reach.push(hit ? Math.max(round * .5, Math.min(round * 1.35, hit.point.distanceTo(spot))) : round * .8);
        }
      }
      // Evened out, as a nail is smoother than the skin beneath it, then domed, with its edges tucked into the toe.
      const row = ACROSS + 1, start = places.length;
      let smooth = reach;
      for (let pass = 0; pass < 8; pass++) smooth = smooth.map((r, n) => {
        const i = n % row, j = (n - i) / row, at = (a, b) => smooth[Math.max(0, Math.min(ALONG, b)) * row + Math.max(0, Math.min(ACROSS, a))];
        r = Math.max(r, reach[n]); // Never under the skin, or the nail's corners would be lost.
        return (4 * r + at(i - 1, j) + at(i + 1, j) + at(i, j - 1) + at(i, j + 1)) / 8;
      });
      const clear = Math.max(0, ...smooth.map((r, n) => {
        const i = n % row, j = (n - i) / row;
        return i > 2 && i < ACROSS - 2 && j > 3 && j < ALONG - 3 ? reach[n] - r : 0;
      }));
      smooth.forEach((r, n) => {
        const i = n % row, j = (n - i) / row, edge = Math.min(i, ACROSS - i, j, ALONG - j);
        places.push(spots[n].clone().addScaledVector(ways[n], r + Math.min(.0012, clear) + THICK * ([-2, .45, .85][edge] ?? 1)));
      });
      for (let j = 0; j < ALONG; j++) for (let i = 0; i < ACROSS; i++) {
        const a = start + j * row + i, b = a + 1, c = a + row, d = c + 1;
        index.push(a, c, b, b, c, d);
      }
    }
  }
  const geometry = new THREE.BufferGeometry().setFromPoints(places);
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  hold(THREE, geometry, places.map(() => 1), shoes, body);
  const mesh = new THREE.SkinnedMesh(geometry, material);
  mesh.name = 'toe-polish';
  mesh.frustumCulled = false;
  mesh.bind(shoes.skeleton, shoes.bindMatrix);
  shoes.parent.add(mesh);
  return mesh;
}
