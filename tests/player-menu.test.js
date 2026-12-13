const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

function setup(storage = new Map()) {
  const buttons = {};
  for (const player of ['walker', 'mother', 'odeshi', 'B', 'Q']) {
    buttons[player] = {
      dataset: { player }, querySelector: () => ({}), toggleAttribute() {},
      setAttribute(key, value) { this[key] = value; },
    };
  }
  const trigger = { classList: new Set(), addEventListener(_, fn) { this.open = fn; } };
  trigger.classList.remove = trigger.classList.delete;
  const counter = {};
  const canvas = { clientWidth: 400, hasPointerCapture: () => true, setPointerCapture() {} };
  const tabs = ['character', 'upgrades'].map(id => ({
    getAttribute: () => id, setAttribute(key, value) { this[key] = value; }, focus() {},
  }));
  const arrows = [-1, 1].map(direction => ({ dataset: { direction: String(direction) } }));
  const angles = [];
  const dialog = {
    querySelector: selector => selector === '#venus-render' ? canvas : {},
    querySelectorAll: selector => ({
      '[data-player]': Object.values(buttons), '[role=tab]': tabs,
      '[data-direction]': arrows, '[data-unlocks]': [counter],
    })[selector],
    addEventListener(name, fn) { this[name] = fn; }, showModal() { this.open = true; },
  };
  const create = vm.runInNewContext(fs.readFileSync('public/episode-one/player-menu.js', 'utf8')
    .replace('export ', '') + '\ncreatePlayerMenu', {
    AbortController, ResizeObserver: class { observe() {} },
    requestAnimationFrame: fn => fn(), cancelAnimationFrame() {},
    document: { getElementById: id => id === 'players-btn' ? trigger : dialog, querySelector: () => null },
    localStorage: { getItem: key => storage.get(key), setItem: (key, value) => storage.set(key, value) },
  });
  const played = [];
  const player = { active: true, entranceCameraActive: false, switchPlayer: key => played.push(key) };
  const travel = create(player, () => {}, () => {}, angle => angles.push(angle));
  const choose = key => dialog.click({ target: { closest: () => buttons[key] } });
  return { tabs, arrows, canvas, angles, travel, trigger, dialog, buttons, counter, choose, played, player };
}

test('VENUS retains travel unlocks when switching embodiments and reopening', async () => {
  const storage = new Map();
  const { travel, trigger, buttons, choose, played, counter } = setup(storage);
  travel(99.5);
  trigger.open();
  assert.equal(counter.textContent, '0 / 3');
  await choose('walker');
  assert.deepEqual(played, []);
  travel(0.5);
  assert.ok(trigger.classList.has('has-unlock'));
  trigger.open();
  assert.ok(!trigger.classList.has('has-unlock'));
  assert.equal(buttons.mother.disabled, true);
  await choose('walker');
  await choose('Q');
  assert.equal(buttons.Q['aria-pressed'], 'true');
  travel(200);
  trigger.open();
  assert.equal(counter.textContent, '2 / 3');
  await choose('mother');
  await choose('B');
  await choose('odeshi');
  assert.deepEqual(played, ['walker', 'Q', 'mother', 'B']);
  const reload = setup(storage);
  reload.trigger.open();
  assert.equal(reload.buttons.mother.disabled, false);
  assert.equal(reload.buttons.odeshi.disabled, true);
  assert.equal(reload.buttons.B['aria-pressed'], 'true');
});

test('closing VENUS cancels pending changes', async () => {
  const { trigger, dialog, buttons, choose, player } = setup();
  let pending;
  player.switchPlayer = (_, signal) => { pending = signal; };
  trigger.open();
  const result = choose('Q');
  dialog.close();
  await result;
  assert.equal(pending.aborted, true);
  trigger.open();
  assert.equal(buttons.B['aria-pressed'], 'true');
});

test('VENUS rotates the preview independently and defaults to Character on reopen', async () => {
  const { trigger, dialog, tabs, canvas, angles, played, arrows } = setup();
  trigger.open();
  canvas.onpointerdown({ isPrimary: true, button: 0, clientX: 20 });
  canvas.onpointermove({ clientX: 120 });
  assert.equal(angles.at(-1), -Math.PI / 2);
  tabs[1].onclick();
  assert.equal(tabs[1]['aria-selected'], 'true');
  assert.deepEqual(played, []);
  tabs[0].onclick();
  assert.equal(angles.at(-1), -Math.PI / 2);
  for (const arrow of arrows) await dialog.click({ target: { closest: () => arrow } });
  assert.deepEqual(played, ['Q', 'B']);
  tabs[1].onclick();
  dialog.close();
  trigger.open();
  assert.equal(tabs[0]['aria-selected'], 'true');
});
