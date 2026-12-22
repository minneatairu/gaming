const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

function setup(storage = new Map()) {
  const buttons = {}, actions = {};
  for (const player of ['walker', 'mother', 'odeshi', 'B', 'Q']) {
    actions[player] = { dataset: { equip: player }, setAttribute(k, v) { this[k] = v; } };
    buttons[player] = {
      parentElement: { querySelector: selector => selector === '[data-equip]' ? actions[player] : {} },
      dataset: { player, description: player.length > 1 ? player : undefined },
      querySelector: () => ({}),
      toggleAttribute(key, enabled) { this[key] = enabled; },
      hasAttribute(key) { return Boolean(this[key]); },
      setAttribute(key, value) { this[key] = value; },
    };
  }
  const trigger = { classList: new Set(), addEventListener(_, fn) { this.open = fn; } };
  trigger.classList.remove = trigger.classList.delete;
  const counter = {};
  const tabs = ['character', 'upgrades'].map(id => ({
    getAttribute: () => id, setAttribute(key, value) { this[key] = value; }, focus() {},
  }));
  const fields = {};
  const dialog = {
    querySelector: selector => fields[selector] ??= {},
    querySelectorAll: selector => ({
      '[data-player]': Object.values(buttons), '[role=tab]': tabs,
      '[data-unlocks]': [counter],
    })[selector],
    addEventListener(name, fn) { this[name] = fn; }, showModal() { this.open = true; },
  };
  const create = vm.runInNewContext(fs.readFileSync('public/episode-one/player-menu.js', 'utf8')
    .replace('export ', '') + '\ncreatePlayerMenu', {
    AbortController,
    document: { getElementById: id => id === 'players-btn' ? trigger : dialog, querySelector: () => null },
    localStorage: { getItem: key => storage.get(key), setItem: (key, value) => storage.set(key, value) },
  });
  const played = [];
  const player = { active: true, entranceCameraActive: false, switchPlayer: key => played.push(key) };
  const preview = [];
  const travel = create(player, () => {}, () => {}, { show: visible => preview.push(visible) });
  const choose = key => dialog.click({ target: { closest: () => buttons[key] } });
  const equip = key => dialog.click({ target: { closest: () => actions[key] } });
  return { equip, actions, preview, tabs, fields, travel, trigger, dialog, buttons, counter, choose, played, player };
}

test('VENUS retains travel unlocks when switching embodiments and reopening', async () => {
  const storage = new Map();
  const { travel, trigger, buttons, choose, played, counter, equip, actions, player } = setup(storage);
  travel(99.5);
  trigger.open();
  assert.equal(counter.textContent, '0 / 3');
  await choose('walker');
  assert.deepEqual(played, []);
  travel(0.5);
  assert.ok(trigger.classList.has('has-unlock'));
  trigger.open();
  assert.ok(!trigger.classList.has('has-unlock'));
  assert.equal(buttons.mother['data-locked'], true);
  await choose('walker');
  assert.deepEqual(played, []);
  await equip('walker');
  player.variant = 'Q';
  trigger.open();
  assert.equal(buttons.B.hidden, true);
  assert.equal(buttons.Q.hidden, false);
  assert.equal(buttons.Q['aria-pressed'], 'true');
  travel(200);
  trigger.open();
  assert.equal(counter.textContent, '2 / 3');
  await choose('mother');
  assert.deepEqual(played, ['walker']);
  await equip('mother');
  await choose('B');
  assert.equal(buttons.B.hidden, true);
  await choose('odeshi');
  assert.equal(actions.odeshi.disabled, true);
  await equip('odeshi');
  assert.deepEqual(played, ['walker', 'mother']);
  const reload = setup(storage);
  reload.trigger.open();
  assert.equal(reload.buttons.mother['data-locked'], false);
  assert.equal(reload.buttons.odeshi['data-locked'], true);
  assert.equal(reload.buttons.B['aria-pressed'], 'true');
});

test('closing VENUS cancels pending changes', async () => {
  const { trigger, dialog, buttons, equip, player, travel } = setup();
  travel(100);
  let pending;
  player.switchPlayer = (_, signal) => { pending = signal; };
  trigger.open();
  const result = equip('walker');
  dialog.close();
  await result;
  assert.equal(pending.aborted, true);
  trigger.open();
  assert.equal(buttons.B['aria-pressed'], 'true');
});

test('VENUS shows locked portrait details without switching and reopens on Character', async () => {
  const { trigger, dialog, tabs, choose, played, buttons } = setup();
  trigger.open();
  tabs[1].onclick();
  assert.equal(tabs[1]['aria-selected'], 'true');
  await choose('mother');
  assert.equal(buttons.mother['aria-pressed'], 'true');
  assert.equal(buttons.mother['data-locked'], true);
  assert.deepEqual(played, []);
  dialog.close();
  trigger.open();
  assert.equal(tabs[0]['aria-selected'], 'true');
});

test('Style Venus preview follows the Character tab and dialog visibility', () => {
  const { trigger, tabs, dialog, preview } = setup();
  trigger.open();
  tabs[1].onclick();
  tabs[0].onclick();
  dialog.close();
  assert.deepEqual(preview, [true, false, true, false]);
});
