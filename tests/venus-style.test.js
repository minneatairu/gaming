const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

function setup() {
  const files = ['style-options', 'idia-bodysuit', 'seamless-print', 'venus-style'].map(name =>
    fs.readFileSync('public/episode-one/' + name + '.js', 'utf8')
      .replace(/^import .*$/gm, '').replaceAll('export ', '')).join('\n');
  const storage = new Map();
  const reset = {}, note = {};
  const buttons = [], jewelry = [];
  const panel = {
    querySelectorAll: selector => selector === '[data-jewelry]' ? jewelry : buttons,
    querySelector: selector => selector.includes('reset') ? reset : note,
  };
  const api = vm.runInNewContext(files + '\n({options, finishes, jewelryOptions, createVenusStyle, readStyle, tintPrint, applyBodysuitHead, fitShoes})', {
    localStorage: { getItem: key => storage.get(key), setItem: (key, value) => storage.set(key, value) },
    document: { getElementById: () => panel },
  });
  for (const [key, items] of Object.entries(api.options)) {
    for (const { id } of items) buttons.push({
      dataset: { style: key }, value: id, setAttribute(name, value) { this[name] = value; },
    });
  }
  for (const { id, label } of api.jewelryOptions) jewelry.push({
    value: id, getAttribute: () => label, setAttribute(name, value) { this[name] = value; },
  });
  return { ...api, storage, reset, button: id => [...buttons, ...jewelry].find(b => b.value === id) };
}

test('print tint precedes the bronze head finish and keeps the texture', () => {
  const { applyBodysuitHead, tintPrint } = setup();
  const map = {};
  const material = { map };
  const shader = { uniforms: {}, fragmentShader: '#include <map_fragment>', vertexShader: '' };
  const THREE = { BufferAttribute: class {}, Color: class {} };
  applyBodysuitHead(THREE, { geometry: { setAttribute() {} } }, material, [1]);
  tintPrint(material, { value: [1,0,0] });
  material.onBeforeCompile(shader);
  assert.equal(material.map, map);
  assert.match(shader.fragmentShader, /furLight \* venusTint[\s\S]*mix\(diffuseColor.rgb, idiaHeadBronze/);
});

test('style follows Biped and Quad, persists, resets and excludes upgrades', () => {
  const { createVenusStyle, button, reset, readStyle, storage } = setup();
  const gold = {}, silver = {};
  const controller = createVenusStyle({ Vector3: class { fromArray(a) { this.value = a; } } }, {},
    { invalidate() {}, setModel() {} }, gold);
  const metal = () => ({ material: silver });
  const b = metal(), q = metal(), upgrade = metal();
  const equip = (variant, item) => controller.equip({ variant, metals: new Map([[item, silver]]), prints: [], shoes: [{}] });
  equip('B', b);
  assert.equal(button('thong').disabled, true, 'only where they can be made');
  assert.equal(button('slingback').disabled, true);
  button('gold').onclick();
  button('cream').onclick();
  assert.equal(b.material, gold);
  assert.equal(readStyle().print, 'cream');
  equip('walker', upgrade);
  assert.equal(upgrade.material, silver);
  equip('Q', q);
  assert.equal(q.material, gold);
  assert.equal(button('cream')['aria-pressed'], 'true');
  reset.onclick();
  assert.equal(readStyle().print, 'classic');
  assert.equal(q.material, silver);
  equip('B', b);
  assert.equal(b.material, silver);
  storage.set('bbl.venus.style.v1', 'bad json');
  assert.equal(readStyle().metal, 'silver');
});

test('incompatible shoe rigs are rejected before attaching any meshes', () => {
  const { fitShoes } = setup();
  const shoe = { name: 'shoeone', isSkinnedMesh: true, skeleton: {bones: [{name: 'foot'}]} };
  const source = { isMesh: true, isSkinnedMesh: true, skeleton: {bones: []} };
  assert.throws(() => fitShoes({}, [shoe], { getObjectByName: () => source }), /Incompatible/);
});

test('Venus textures follow the shared selection and Reset restores each original map', () => {
  const { createVenusStyle, button, reset } = setup();
  const controller = createVenusStyle({
    Vector3: class { fromArray() {} },
    TextureLoader: class {
      load(url) { return { url, repeat: { copy() {} } }; }
    },
  }, {}, { invalidate() {}, setModel() {} }, {});
  const material = () => ({ map: { flipY: false }, customProgramCacheKey: () => '' });
  const b = material(), q = material();
  const classicB = b.map, classicQ = q.map;
  const equip = (variant, print) => controller.equip({
    variant, prints: [print], metals: new Map(), shoes: [{}],
  });
  equip('B', b);
  for (const id of ['red', 'cream', 'green']) {
    button(id).onclick();
    assert.equal(b.map.url, '/venus/' + id + '.webp');
    assert.equal(b.map.flipY, false);
  }
  equip('Q', q);
  assert.equal(q.map.url, '/venus/green.webp');
  button('classic').onclick();
  assert.equal(q.map, classicQ);
  button('red').onclick();
  reset.onclick();
  assert.equal(q.map, classicQ);
  equip('B', b);
  assert.equal(b.map, classicB);
});

test('jewelry can be toggled independently, follows the existing shared look, and resets', () => {
  const { createVenusStyle, button, reset, readStyle, storage } = setup();
  const controller = createVenusStyle({ Vector3: class { fromArray() {} } }, {},
    { invalidate() {}, setModel() {} }, {});
  const equip = (variant, jewelry) => controller.equip({ variant, jewelry, metals: new Map(), prints: [], shoes: [] });
  const necklace = {}, left = {}, right = {}, bracelet = {};
  storage.set('bbl.venus.style.v1', JSON.stringify({ print: 'classic' }));
  equip('B', new Map([['necklace', [necklace]], ['earrings', [left, right]], ['bracelet', [bracelet]]]));
  assert.equal(button('earrings')['aria-pressed'], 'true');
  button('earrings').onclick();
  assert.deepEqual([left.visible, right.visible, necklace.visible, bracelet.visible], [false, false, true, true]);
  assert.equal(readStyle().jewelry.earrings, false);
  const quadEarring = {};
  equip('Q', new Map([['earrings', [quadEarring]]]));
  assert.equal(quadEarring.visible, false);
  assert.equal(button('bracelet').disabled, true);
  reset.onclick();
  assert.equal(quadEarring.visible, true);
  assert.equal(readStyle().jewelry.bracelet, true);
  equip('walker', new Map());
  assert.equal(button('earrings').disabled, true);
});

test('her nails take the chosen colour, are remembered, reset, and are left alone where she has none', async () => {
  const { createVenusStyle, button, reset, readStyle, options } = setup();
  const { NAIL_COLOR } = await import('../public/episode-one/venus-hands.js');
  assert.equal(options.nails[0].color, NAIL_COLOR, 'the first is the colour she starts with');
  const paint = () => ({ set(color) { this.value = color; } });
  const material = { color: paint(), emissive: paint() };
  const controller = createVenusStyle({ Vector3: class { fromArray() {} } }, {}, { invalidate() {}, setModel() {} }, {});
  const equip = (variant, nails) => controller.equip({ variant, nails, metals: new Map(), prints: [], shoes: [] });
  equip('B', { material });
  assert.equal(material.color.value, NAIL_COLOR);
  const before = controller.getSignature();
  button('nails-turquoise').onclick();
  assert.equal(material.color.value, '#00a9c0');
  assert.equal(material.metalness, 0);
  assert.notEqual(controller.getSignature(), before, 'her portrait is drawn again');
  button('nails-gold').onclick();
  assert.equal(material.metalness, 1);
  assert.equal(readStyle().nails, 'nails-gold');
  equip('Q');
  assert.equal(button('nails-gold').disabled, true);
  equip('B', { material });
  assert.equal(button('nails-gold')['aria-pressed'], 'true');
  reset.onclick();
  assert.equal(material.color.value, NAIL_COLOR);
  assert.equal(material.metalness, 0);
});

test('made shoes are built once when chosen, keep their own finish and swap back', () => {
  const { createVenusStyle, button, reset, readStyle } = setup();
  const gold = {}, silver = {}, patent = {}, original = { material: silver, visible: true }, heels = { material: patent, visible: false };
  let made = 0;
  const controller = createVenusStyle({ Vector3: class { fromArray() {} } }, {}, { invalidate() {}, setModel() {} }, gold);
  controller.equip({ variant: 'B', metals: new Map([[original, silver]]), prints: [], shoes: [original], shoeMakers: { thong: () => { made++; return heels; } } });
  assert.equal(made, 0);
  assert.equal(button('thong').disabled, false);
  button('thong').onclick();
  assert.deepEqual([original.visible, heels.visible, made], [false, true, 1]);
  button('gold').onclick();
  assert.equal(heels.material, patent);
  assert.equal(readStyle().shoes, 'thong');
  button('original').onclick();
  assert.deepEqual([original.visible, heels.visible], [true, false]);
  button('thong').onclick();
  assert.equal(made, 1);
  assert.equal(button('slingback').disabled, true, 'a style she has no maker for stays off');
  reset.onclick();
  assert.deepEqual([original.visible, heels.visible], [true, false]);
});

test('a made shoe with a metal heel follows the metal and keeps its other materials', () => {
  const { createVenusStyle, button } = setup();
  const gold = {}, silver = {}, print = {}, black = {}, original = { material: silver, visible: true };
  const pumps = { material: [black, print, silver], visible: false, userData: { metal: 2 } };
  const controller = createVenusStyle({ Vector3: class { fromArray() {} } }, {}, { invalidate() {}, setModel() {} }, gold);
  controller.equip({ variant: 'B', metals: new Map([[original, silver]]), prints: [], shoes: [original], shoeMakers: { slingback: () => pumps } });
  button('slingback').onclick();
  assert.deepEqual(pumps.material.map(m => [black, print, silver, gold].indexOf(m)), [0, 1, 2]);
  button('gold').onclick();
  assert.equal(pumps.material[2], gold);
  assert.equal(pumps.material[1], print);
  button('silver').onclick();
  assert.equal(pumps.material[2], silver);
});

test('each finish row is for one pair of shoes, shows only with them, and is remembered and reset', () => {
  const { createVenusStyle, button, reset, readStyle, options, finishes } = setup();
  for (const [key, { shoes }] of Object.entries(finishes)) assert.ok(options[key] && options.shoes.some(shoe => shoe.id === shoes));
  const groups = {};
  for (const key of Object.keys(finishes)) {
    groups[key] = {};
    for (const { id } of options[key]) button(id).closest = () => groups[key];
  }
  const silver = {}, original = { material: silver, visible: true }, worn = {};
  const pair = name => () => ({ material: {}, visible: false, userData: { finish: choice => { worn[name] = choice.id; } } });
  const controller = createVenusStyle({ Vector3: class { fromArray() {} } }, {}, { invalidate() {}, setModel() {} }, {});
  const equip = variant => controller.equip({ variant, metals: new Map(), prints: [], shoes: [original],
    shoeMakers: variant === 'B' ? { thong: pair('thong'), slingback: pair('slingback') } : undefined });
  equip('B');
  assert.deepEqual([groups.heels.hidden, groups.slingbacks.hidden], [true, true]);
  button('thong').onclick();
  assert.deepEqual([groups.heels.hidden, groups.slingbacks.hidden], [false, true]);
  assert.deepEqual(worn, { thong: 'heels-red' });
  const before = controller.getSignature();
  button('heels-pink').onclick();
  assert.equal(worn.thong, 'heels-pink');
  assert.equal(button('heels-pink')['aria-pressed'], 'true');
  assert.notEqual(controller.getSignature(), before, 'her portrait is drawn again');
  button('slingback').onclick();
  assert.deepEqual([groups.heels.hidden, groups.slingbacks.hidden], [true, false]);
  button('slingbacks-cream').onclick();
  assert.deepEqual(worn, { thong: 'heels-pink', slingback: 'slingbacks-cream' });
  assert.deepEqual([readStyle().heels, readStyle().slingbacks], ['heels-pink', 'slingbacks-cream']);
  equip('Q');
  assert.deepEqual([groups.heels.hidden, groups.slingbacks.hidden], [true, true]);
  reset.onclick();
  assert.deepEqual([readStyle().heels, readStyle().slingbacks], ['heels-red', 'slingbacks-green']);
});

test('every shoe and outfit has its picture for the menu', () => {
  const { options } = setup();
  for (const { id } of options.shoes) assert.ok(fs.existsSync(`public/venus/shoe-${id}.webp`), id);
  for (const { id } of options.outfit) assert.ok(fs.existsSync(`public/venus/outfit-${id}.webp`), id);
});

test('an outfit comes with its own shoes, which can still be changed, and is for two legs only', () => {
  const { createVenusStyle, button, reset, readStyle } = setup();
  const worn = [], original = { material: {}, visible: true }, mules = { material: {}, visible: false };
  const controller = createVenusStyle({ Vector3: class { fromArray() {} } }, {}, { invalidate() {}, setModel() {} }, {});
  const equip = (variant, wear) => controller.equip({ variant, wear, metals: new Map(), prints: [], shoes: [original], shoeMakers: wear && { mule: () => mules } });
  equip('B', (outfit, classic) => worn.push([outfit.id, classic]));
  assert.deepEqual(worn.at(-1), ['bodysuit', true]);
  button('capri').onclick();
  assert.deepEqual(worn.at(-1), ['capri', true]);
  assert.deepEqual([readStyle().shoes, mules.visible, original.visible], ['mule', true, false]);
  button('red').onclick();
  assert.deepEqual(worn.at(-1), ['capri', false], 'only the classic print is browned');
  button('original').onclick();
  assert.deepEqual([readStyle().outfit, readStyle().shoes], ['capri', 'original']);
  equip('Q');
  assert.equal(button('capri').disabled, true);
  equip('B', (outfit, classic) => worn.push([outfit.id, classic]));
  reset.onclick();
  assert.deepEqual(worn.at(-1), ['bodysuit', true]);
});

test('no white, black or nude nails or heels are offered, and a look saved with one falls back', () => {
  const { options, readStyle, storage } = setup();
  for (const { id } of [...options.nails, ...options.heels]) assert.doesNotMatch(id, /white|black|nude/);
  storage.set('bbl.venus.style.v1', JSON.stringify({ nails: 'nails-white', heels: 'heels-black', metal: 'gold' }));
  assert.deepEqual([readStyle().nails, readStyle().heels, readStyle().metal], ['nails-red', 'heels-red', 'gold']);
});
