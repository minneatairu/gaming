// Venus's finished model. Her arms, hands, face, skin, feet, shoes and clips are all worked out beforehand by
// tools/bake-venus.mjs, which saves them in venus.glb. This puts back what such a file cannot hold: how she moves her
// fingers and mouth, and which material each part of a shoe has.
import { nailPolish } from './venus-hands.js?v=baked-v1';
import { liveFace, mouthFinish } from './venus-face.js?v=baked-v1';
import { createThongHeels } from './venus-heels.js?v=baked-v1';
import { createSlingbacks } from './venus-slingbacks.js?v=baked-v1';
import { createMules } from './venus-mules.js?v=baked-v1';

export const VENUS_URL = '/episode-one/venus.glb?v=baked-v1';
export const PARTS = ['nails', 'toe-polish', 'mouth', 'thong-heels', 'slingbacks', 'mules']; // Besides what she was modelled with.

// Returns null for any other model. Her extra parts are taken out of it, for `dress` to put back once the rest has its materials.
export function wakeVenus(THREE, model) {
  let record = null;
  const parts = {};
  model.traverse(node => {
    record ??= node.userData.venus ?? null;
    if (PARTS.includes(node.name)) parts[node.name] = node;
    const finger = node.isBone && node.userData.finger;
    if (!finger) return;
    const turn = list => new THREE.Quaternion().fromArray(list);
    // A fresh record, as copies of a model share theirs.
    node.userData = { ...node.userData, finger: { ...finger, rest: turn(finger.rest), poses: Object.fromEntries(Object.entries(finger.poses).map(([pose, list]) => [pose, turn(list)])) } };
  });
  if (!record) return null;
  const body = model.getObjectByName(record.body), shoes = model.getObjectByName(record.shoes), home = new Map();
  for (const part of Object.values(parts)) { home.set(part, part.parent); part.removeFromParent(); }
  body.geometry.setAttribute('handMark', body.geometry.getAttribute('_handmark'));
  body.geometry.deleteAttribute('_handmark');
  for (const [name, groups] of Object.entries(record.groups)) {
    const { geometry } = parts[name];
    geometry.clearGroups();
    for (const [start, count, which] of groups) geometry.addGroup(start, count, which);
  }
  const shape = name => parts[name].geometry;
  return {
    body, bounds: new THREE.Box3(new THREE.Vector3(...record.bounds[0]), new THREE.Vector3(...record.bounds[1])),
    dress(envMap) {
      const nails = parts.nails, toes = parts['toe-polish'], { mouth } = parts;
      for (const part of [nails, toes, mouth]) home.get(part).add(part);
      nails.material = toes.material = nailPolish(THREE, envMap);
      nails.castShadow = toes.castShadow = true;
      nails.frustumCulled = toes.frustumCulled = false;
      mouth.material = mouthFinish(THREE);
      mouth.frustumCulled = body.frustumCulled;
      return { nails, face: liveFace(body, mouth) };
    },
    // Finished the first time she puts them on.
    shoeMakers: envMap => ({
      thong: () => createThongHeels(THREE, shape('thong-heels'), shoes, envMap),
      slingback: ready => createSlingbacks(THREE, shape('slingbacks'), shoes, envMap, ready),
      mule: ready => createMules(THREE, shape('mules'), shoes, envMap, ready),
    }),
  };
}
