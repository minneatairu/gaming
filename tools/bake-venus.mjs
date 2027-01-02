// Makes public/episode-one/venus.glb: Venus with all of her sculpting done, so that the game only has to load her.
//
//   node tools/bake-venus.mjs [path to biped-optimized.glb]
//
// Run it again after changing any file in SOURCES; tests/venus-model.test.js fails until then. Without a path, the model
// she is made from is downloaded. Needs the `three` package.
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), home = path.join(root, 'public/episode-one');
export const OUTPUT = path.join(home, 'venus.glb');
export const SOURCES = ['arms', 'hands', 'forearms', 'mend', 'armpits', 'muscle', 'glasses', 'legs', 'feet', 'heels', 'mules', 'slingbacks', 'toenails', 'face', 'swing'].map(name => `venus-${name}.js`);
// The sculpting as it stands. Cache labels do not count.
export const fingerprint = () => createHash('sha256').update(SOURCES.map(name => fs.readFileSync(path.join(home, name), 'utf8').replace(/\?v=[\w-]+/g, '')).join('\n')).digest('hex').slice(0, 16);

// Her face's shapes move only a little of her skin, so what is zero is left out. Nothing is stored twice.
function slim(glb) {
  const long = glb.readUInt32LE(12), json = JSON.parse(glb.toString('utf8', 20, 20 + long)), bin = glb.subarray(28 + long), chunks = [], views = [], seen = new Map();
  let size = 0;
  const store = (bytes, target) => {
    const key = createHash('sha1').update(bytes).digest('hex') + target;
    if (!seen.has(key)) {
      const pad = (4 - bytes.length % 4) % 4;
      seen.set(key, views.push({ buffer: 0, byteOffset: size, byteLength: bytes.length, ...(target ? { target } : {}) }) - 1);
      chunks.push(bytes, Buffer.alloc(pad));
      size += bytes.length + pad;
    }
    return seen.get(key);
  };
  const mostlyZero = new Set(json.meshes.flatMap(mesh => mesh.primitives.flatMap(({ targets = [] }) => targets.flatMap(target => Object.values(target)))));
  json.accessors.forEach((accessor, which) => {
    const view = json.bufferViews[accessor.bufferView], from = (view.byteOffset ?? 0) + (accessor.byteOffset ?? 0);
    const wide = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 }[accessor.type] * { 5121: 1, 5123: 2, 5125: 4, 5126: 4 }[accessor.componentType];
    if (view.byteStride && view.byteStride !== wide) throw new Error('An interleaved view');
    const bytes = bin.subarray(from, from + accessor.count * wide);
    delete accessor.byteOffset;
    if (!mostlyZero.has(which)) { accessor.bufferView = store(bytes, view.target); return; }
    const used = Array.from({ length: accessor.count }, (_, i) => i).filter(i => bytes.subarray(i * wide, i * wide + wide).some(Boolean));
    delete accessor.bufferView;
    if (!used.length) return;
    accessor.sparse = {
      count: used.length, indices: { bufferView: store(Buffer.from(Uint32Array.from(used).buffer)), componentType: 5125 },
      values: { bufferView: store(Buffer.concat(used.map(i => bytes.subarray(i * wide, i * wide + wide)))) },
    };
  });
  json.bufferViews = views;
  json.buffers = [{ byteLength: size }];
  let text = Buffer.from(JSON.stringify(json));
  text = Buffer.concat([text, Buffer.alloc((4 - text.length % 4) % 4, ' ')]);
  const head = Buffer.alloc(20), middle = Buffer.alloc(8);
  head.write('glTF'); head.writeUInt32LE(2, 4); head.writeUInt32LE(28 + text.length + size, 8); head.writeUInt32LE(text.length, 12); head.write('JSON', 16);
  middle.writeUInt32LE(size); middle.write('BIN\0', 4);
  return Buffer.concat([head, text, middle, ...chunks]);
}

// Gathers corners that are alike in every way, and drops those that no triangle uses. Triangles keep their order.
function gather(THREE, geometry) {
  const lists = [...Object.values(geometry.attributes), ...Object.values(geometry.morphAttributes).flat()].map(({ array, itemSize }) => [new Uint8Array(array.buffer, array.byteOffset, array.byteLength), itemSize * array.BYTES_PER_ELEMENT]);
  const count = geometry.index?.count ?? geometry.attributes.position.count, seen = new Map(), kept = [], index = [];
  for (let n = 0; n < count; n++) {
    const i = geometry.index ? geometry.index.getX(n) : n, key = lists.map(([bytes, wide]) => Buffer.from(bytes.buffer, bytes.byteOffset + i * wide, wide).toString('latin1')).join('');
    if (!seen.has(key)) seen.set(key, kept.push(i) - 1);
    index.push(seen.get(key));
  }
  const pick = attribute => {
    const { array, itemSize, normalized, name } = attribute, values = new array.constructor(kept.length * itemSize);
    kept.forEach((i, n) => values.set(array.subarray(i * itemSize, (i + 1) * itemSize), n * itemSize));
    return Object.assign(new THREE.BufferAttribute(values, itemSize, normalized), { name });
  };
  const next = new THREE.BufferGeometry();
  next.name = geometry.name;
  for (const [name, attribute] of Object.entries(geometry.attributes)) next.setAttribute(name, pick(attribute));
  for (const [name, list] of Object.entries(geometry.morphAttributes)) next.morphAttributes[name] = list.map(pick);
  next.morphTargetsRelative = geometry.morphTargetsRelative;
  next.setIndex(index);
  return next;
}

async function bake(source) {
  const THREE = await import('three');
  const { GLTFLoader } = await import('three/addons/loaders/GLTFLoader.js');
  const SkeletonUtils = await import('three/addons/utils/SkeletonUtils.js');
  const { GLTFExporter } = await import('three/addons/exporters/GLTFExporter.js');
  globalThis.self ??= globalThis;
  globalThis.FileReader ??= class { readAsArrayBuffer(blob) { blob.arrayBuffer().then(result => { this.result = result; this.onloadend(); }); } };
  // By the same labels as the files use for each other, so that none is loaded twice.
  const label = new Map(fs.readdirSync(home).filter(name => name.endsWith('.js')).flatMap(name => [...fs.readFileSync(path.join(home, name), 'utf8').matchAll(/'\.\/([\w-]+\.js)(\?v=[\w-]+)'/g)].map(m => [m[1], m[2]])));
  const load = name => import(pathToFileURL(path.join(home, name)).href + (label.get(name) ?? ''));
  const [arms, hand, forearms, mend, armpits, muscle, glasses, legs, feet, heels, mules, slingbacks, toenails, face, swing] = await Promise.all(SOURCES.map(load));
  const { MODEL_URL } = await load('venus-source.js'), { smoothLoopingWalkClip } = await load('society-characters.js'), { findGumBone } = await load('bubble-gum.js');

  const raw = source ? fs.readFileSync(source) : Buffer.from(await (await fetch(MODEL_URL)).arrayBuffer());
  const { scene: model, animations: clips } = await new GLTFLoader().parseAsync(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.length), '');
  // Measured as a fresh copy whose skeleton has not been brought up to date, as the game always measured her: her size in
  // the street, and all that is tuned to it, rests on this.
  const bounds = new THREE.Box3().setFromObject(SkeletonUtils.clone(model), true);
  model.updateMatrixWorld(true);
  let animations = clips.map(clip => (/walk/i.test(clip.name) ? smoothLoopingWalkClip(clip) : clip));

  // Her arms come first, since her hands go on them, then her skin, and last what is fitted to it.
  animations = arms.lengthenArms(THREE, model, animations);
  const hands = hand.giveHands(THREE, model), { body } = hands, shoes = model.getObjectByName('shoes'), gum = model.getObjectByName('Circle');
  mend.mendSkin(THREE, body, model.getObjectByName('model002'));
  armpits.shapeArmpits(THREE, body);
  muscle.buildShoulders(THREE, body);
  forearms.rebuildArms(THREE, hands);
  animations = hand.looseFingers(THREE, hands, animations);
  animations = legs.straightenLegs(THREE, model, animations);
  animations = swing.swingArms(THREE, model, animations);
  glasses.polishGlasses(THREE, model.getObjectByName('glasses'));
  hand.shapeNails(THREE, hands);
  feet.plantFeet(THREE, body);
  heels.tidySandals(THREE, body, shoes);
  toenails.createToenails(THREE, body, shoes);
  face.giveFace(THREE, body);
  animations = face.quietMouth(animations, findGumBone(gum)?.name);
  const groups = {};
  for (const [name, geometry] of [['thong-heels', heels.shapeThongHeels(THREE, body, shoes)], ['slingbacks', slingbacks.shapeSlingbacks(THREE, body, shoes)], ['mules', mules.shapeMules(THREE, body, shoes)]]) {
    const mesh = new THREE.SkinnedMesh(geometry);
    mesh.name = name;
    mesh.bind(shoes.skeleton, shoes.bindMatrix);
    shoes.parent.add(mesh);
    if (geometry.groups.length) groups[name] = geometry.groups.map(({ start, count, materialIndex }) => [start, count, materialIndex]);
    geometry.clearGroups(); // The file would split it into pieces.
  }

  // Loose bangles take the place of the cuff she was modelled with, which is never seen.
  const cuff = model.getObjectByName('bangle');
  cuff.geometry = cuff.geometry.clone();
  for (const [name, attribute] of Object.entries(cuff.geometry.attributes)) cuff.geometry.setAttribute(name, new THREE.BufferAttribute(attribute.array.slice(0, 3 * attribute.itemSize), attribute.itemSize, attribute.normalized));
  cuff.geometry.setIndex([0, 1, 2]);

  const plain = new THREE.MeshStandardMaterial();
  model.traverse(node => {
    if (!node.isMesh) return;
    node.material = plain; // The game gives her materials.
    const { skinIndex, skinWeight } = node.geometry.attributes, geometry = node.geometry = node.geometry.clone();
    if (skinIndex && node.skeleton.bones.length < 256) geometry.setAttribute('skinIndex', new THREE.BufferAttribute(Uint8Array.from(skinIndex.array), 4));
    if (skinWeight) geometry.setAttribute('skinWeight', new THREE.BufferAttribute(Uint16Array.from({ length: skinWeight.count * 4 }, (_, i) => Math.round(skinWeight.getComponent(i >> 2, i & 3) * 65535)), 4, true));
    if (node !== gum) geometry.deleteAttribute('uv'); // Plain metal and polish, or a print that is projected onto her.
    node.geometry = gather(THREE, geometry);
  });
  const scene = new THREE.Scene();
  scene.name = model.name;
  scene.add(...model.children);
  scene.userData = { venus: { made: fingerprint(), body: body.name, shoes: shoes.name, bounds: [bounds.min.toArray(), bounds.max.toArray()], groups } };
  const glb = await new GLTFExporter().parseAsync(scene, { binary: true, trs: true, onlyVisible: false, animations });
  fs.writeFileSync(OUTPUT, slim(Buffer.from(glb)));
  console.log(`${OUTPUT}: ${(fs.statSync(OUTPUT).size / 1e6).toFixed(1)} MB, ${animations.map(clip => clip.name).join(', ')}`);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) await bake(process.argv[2]);
