const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

function setup() {
  const files = ['style-options', 'idia-bodysuit', 'venus-style'].map(name =>
    fs.readFileSync('public/episode-one/' + name + '.js', 'utf8')
      .replace(/^import .*$/gm, '').replaceAll('export ', '')).join('\n');
  const storage = new Map();
  const reset = {}, note = {};
  const buttons = [];
  const panel = {
    querySelectorAll: () => buttons,
    querySelector: selector => selector.includes('reset') ? reset : note,
  };
  const api = vm.runInNewContext(files + '\n({options, createVenusStyle, readStyle, tintPrint, applyBodysuitHead, fitShoes})', {
    localStorage: { getItem: key => storage.get(key), setItem: (key, value) => storage.set(key, value) },
    document: { getElementById: () => panel },
  });
  for (const [key, items] of Object.entries(api.options)) {
    for (const { id } of items) buttons.push({
      dataset: { style: key }, value: id, setAttribute(name, value) { this[name] = value; },
    });
  }
  return { ...api, storage, reset, button: id => buttons.find(b => b.value === id) };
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
  const controller = createVenusStyle({ Vector3: class { fromArray(a) { this.value = a; } } }, {},
    { invalidate() {}, setModel() {} });
  const metal = () => ({color: {set(value) { this.value = value; }}});
  const b = metal(), q = metal(), upgrade = metal();
  const equip = (variant, item) => controller.equip({ variant, metals: [item], prints: [], shoes: [{}] });
  equip('B', b);
  assert.equal(button('alternate').disabled, true);
  button('gold').onclick();
  button('cream').onclick();
  assert.equal(b.color.value, '#ffbd47');
  assert.equal(readStyle().print, 'cream');
  equip('walker', upgrade);
  assert.equal(upgrade.color.value, undefined);
  equip('Q', q);
  assert.equal(q.color.value, '#ffbd47');
  assert.equal(button('cream')['aria-pressed'], 'true');
  reset.onclick();
  assert.equal(readStyle().print, 'classic');
  assert.equal(q.color.value, '#d8dce2');
  equip('B', b);
  assert.equal(b.color.value, '#d8dce2');
  storage.set('bbl.venus.style.v1', 'bad json');
  assert.equal(readStyle().metal, 'silver');
});

test('incompatible shoe rigs are rejected before attaching any meshes', () => {
  const { fitShoes } = setup();
  const shoe = { name: 'shoeone', isSkinnedMesh: true, skeleton: {bones: [{name: 'foot'}]} };
  const source = { isMesh: true, isSkinnedMesh: true, skeleton: {bones: []} };
  assert.throws(() => fitShoes({}, [shoe], { getObjectByName: () => source }), /Incompatible/);
});
