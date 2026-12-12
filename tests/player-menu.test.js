const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

test('travel unlocks each player once and the original player remains available', async () => {
  const buttons = ['walker', 'mother', 'original'].map(player => ({
    dataset: { player }, querySelector: () => ({}), toggleAttribute() {},
  }));
  const trigger = { classList: { add() {}, remove() {} }, addEventListener(_, fn) { this.open = fn; } };
  const dialog = {
    querySelector: () => ({}), querySelectorAll: () => buttons,
    addEventListener(_, fn) { this.click = fn; }, showModal() { this.open = true; }, close() { this.open = false; },
  };
  const storage = new Map();
  const create = vm.runInNewContext(fs.readFileSync('public/episode-one/player-menu.js', 'utf8')
    .replace('export ', '') + '\ncreatePlayerMenu', {
    document: { getElementById: id => id === 'players-btn' ? trigger : dialog },
    localStorage: { getItem: key => storage.get(key), setItem: (key, value) => storage.set(key, value) },
  });
  const played = [];
  const init = () => create({ active: true, switchPlayer: key => played.push(key) }, () => 'Idia(Q)', () => {});
  const travel = init();
  const choose = index => dialog.click({ target: { closest: () => buttons[index] } });
  travel(99.5);
  trigger.open();
  await choose(0);
  assert.deepEqual(played, []);
  travel(0.5);
  trigger.open();
  assert.equal(buttons[1].disabled, true);
  await choose(0);
  travel(200);
  trigger.open();
  await choose(1);
  trigger.open();
  assert.equal(buttons[2].hidden, false);
  await choose(2);
  assert.deepEqual(played, ['walker', 'mother', 'original']);
  init();
  trigger.open();
  assert.equal(buttons[1].disabled, false);
});
