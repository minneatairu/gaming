const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const test = require('node:test');
const source = fs.readFileSync('public/episode-one/cast.js', 'utf8').replaceAll('export function', 'function');
const api = vm.runInNewContext(source + '\n({ chooseCupidColor, chooseOrangeCupidCount, adaptDialogueToCast })');

test('Cupid population is chosen as two or three for a fresh scene', () => {
  assert.equal(api.chooseOrangeCupidCount(() => 0), 2);
  assert.equal(api.chooseOrangeCupidCount(() => 0.49), 2);
  assert.equal(api.chooseOrangeCupidCount(() => 0.5), 3);
  assert.equal(api.chooseOrangeCupidCount(() => 0.999), 3);
});

test('smaller cast keeps all listing dialogue audible through present CUPIDs', () => {
  const exchange = { category: 'prada', item: { marketplace: 'WORLDWIDE' }, assignedCupid: 3,
    lines: [{ speaker: 3, text: 'CUPID-IV found this.' }, { speaker: 1, text: 'CUPID-II asks CUPID-IV about it.' }] };
  const adapted = api.adaptDialogueToCast(exchange, [0, 1, 2]);
  assert.equal(adapted.assignedCupid, 2);
  assert.equal(adapted.lines[0].speaker, 2);
  assert.equal(adapted.lines[0].text, 'CUPID-III found this.');
  assert.equal(adapted.lines[1].speaker, 1);
  assert.equal(adapted.lines[1].text, 'CUPID-II asks CUPID-III about it.');
  assert.equal(adapted.item.marketplace, 'WORLDWIDE');
  assert.equal(exchange.lines[0].speaker, 3);
  assert.equal(api.adaptDialogueToCast({ exhausted: true }, [0, 1, 2]).exhausted, true);
});

test('full cast retains its speaker assignments', () => {
  const exchange = { assignedCupid: 3, lines: [{ speaker: 3, text: 'CUPID-IV speaks.' }] };
  const adapted = api.adaptDialogueToCast(exchange, [0, 1, 2, 3]);
  assert.equal(adapted.assignedCupid, 3);
  assert.equal(adapted.lines[0].text, exchange.lines[0].text);
});

test('a marketplace stand-in never asks its own listing question', () => {
  const exchange = {
    assignedCupid: 3,
    lines: [
      { speaker: 3, text: 'Benin Bronze Plaque' },
      { speaker: 2, text: 'Where is it?', detailQuestion: 'location' },
      { speaker: 3, text: 'The listing puts it in Paris.', detailAnswer: 'location' },
    ],
  };
  const adapted = api.adaptDialogueToCast(exchange, [0, 1, 2]);
  assert.equal(adapted.lines[0].speaker, 2);
  assert.notEqual(adapted.lines[1].speaker, 2);
  assert.equal(adapted.lines[2].speaker, 2);
});

test('the cast is emerald one quarter of the time and otherwise orange', () => {
  assert.equal(api.chooseCupidColor(() => 0.249), 0x00a86b);
  assert.equal(api.chooseCupidColor(() => 0.25), 0xff7700);
});

test('emerald Cupids keep gold material slots and tint only the body', () => {
  const runtime = fs.readFileSync('public/episode-one.js', 'utf8');
  const start = runtime.indexOf('const tintMaterial =');
  const end = runtime.indexOf('if (Array.isArray(node.material))', start);
  const gold = { name: 'Gold.001' };
  const metal = { metalness: 1, color: { r: 1, g: .7, b: .2 } };
  const body = { clone: () => ({ color: { setHex(value) { this.value = value; } } }) };
  const node = { material: [gold, metal, body] };
  const result = vm.runInNewContext(source + runtime.slice(start, end) + 'node.material.map(tintMaterial)', {
    node, cupidColor: 0x00a86b, applyRimGlow() {},
  });
  assert.equal(result[0], gold);
  assert.equal(result[1], metal);
  assert.equal(result[2].color.value, 0x00a86b);
  const marker = { style: {} };
  vm.runInNewContext(runtime.slice(runtime.indexOf("marker.className = 'episode-map-dot'"), runtime.indexOf('marker.hidden = true;', runtime.indexOf("marker.className = 'episode-map-dot'"))), { marker, cupidColor: 0x00a86b });
  assert.equal(marker.style.color, '#00a86b');
});
