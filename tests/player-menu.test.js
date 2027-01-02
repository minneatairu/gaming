const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

function setup(storage = new Map(), extraOptions = {}) {
  const dialogButtons = {};
  for (const player of ['B', 'Q']) {
    dialogButtons[player] = {
      dataset: { player },
      setAttribute(key, value) { this[key] = value; },
    };
  }

  const slots = {};
  const slotTimers = {};
  const slotStatuses = {};
  ['walker', 'mother', 'odeshi'].forEach((key, index) => {
    const timer = { hidden: true, textContent: '' };
    const status = { textContent: '' };
    const attrs = new Map();
    const styles = new Map();
    slotTimers[key] = timer;
    slotStatuses[key] = status;
    slots[key] = {
      dataset: { powerup: key, state: 'locked', hotkey: String(index + 1) },
      parentElement: { querySelector: selector => selector === '[data-powerup-status]' ? status : null },
      querySelector: selector => selector === '[data-powerup-timer]' ? timer : null,
      style: { setProperty: (prop, val) => styles.set(prop, val), getProperty: prop => styles.get(prop) },
      setAttribute(name, value) { this[name] = value; attrs.set(name, value); },
      getAttribute(name) { return attrs.get(name) ?? null; },
      removeAttribute(name) { delete this[name]; attrs.delete(name); },
      toggleAttribute(name, enabled) {
        if (enabled) { this[name] = true; attrs.set(name, ''); }
        else { delete this[name]; attrs.delete(name); }
      },
      hasAttribute(name) { return attrs.has(name); },
      focus() { this.focused = true; },
      blur() { this.blurred = true; },
    };
  });

  const hudAttrs = new Map();
  const hud = {
    querySelectorAll: selector => selector === '[data-powerup]' ? Object.values(slots) : [],
    addEventListener(name, fn) { this[name] = fn; },
    toggleAttribute(name, enabled) {
      if (enabled) hudAttrs.set(name, '');
      else hudAttrs.delete(name);
    },
    hasAttribute(name) { return hudAttrs.has(name); },
  };

  const trigger = { addEventListener(_, fn) { this.open = fn; } };
  const closeBtn = { focus() { this.focused = true; } };
  const fields = { 'form button[type="submit"]': closeBtn };
  const dialog = {
    open: false,
    querySelector: selector => fields[selector] ??= {},
    querySelectorAll: selector => selector === '[data-player]' ? Object.values(dialogButtons) : [],
    addEventListener(name, fn) { this[name] = fn; },
    showModal() { this.open = true; },
  };

  const windowListeners = {}, opened = [];
  const gamepads = [];
  const create = vm.runInNewContext(fs.readFileSync('public/episode-one/player-menu.js', 'utf8')
    .replace('export ', '') + '\ncreatePlayerMenu', {
    AbortController, CustomEvent,
    window: { addEventListener(name, fn) { windowListeners[name] = fn; }, dispatchEvent(event) { opened.push(event); } },
    navigator: { getGamepads: () => gamepads },
    document: {
      getElementById: id => id === 'players-btn' ? trigger : id === 'powerups-hud' ? hud : dialog,
      querySelector: () => null,
    },
    localStorage: { getItem: key => storage.get(key), setItem: (key, value) => storage.set(key, value) },
    setTimeout: () => 1,
    clearTimeout() {},
  });

  const played = [];
  const changes = [];
  const unlocks = [];
  let pauseCalls = 0;
  const player = { active: true, entranceCameraActive: false, switchPlayer: key => { played.push(key); } };
  const preview = [];
  const travel = create(
    player,
    (variant, name, meta) => changes.push({ variant, name, meta }),
    () => { pauseCalls += 1; },
    { show: visible => preview.push(visible) },
    (name, key) => unlocks.push({ name, key }),
    extraOptions,
  );
  const clickDialog = key => dialog.click({ target: { closest: () => dialogButtons[key] } });
  const clickSlot = (key, detail = 1) => hud.click({ detail, target: { closest: () => slots[key] } });
  return {
    travel, trigger, dialog, dialogButtons, hud, slots, slotTimers, slotStatuses,
    played, changes, unlocks, opened, preview, player, windowListeners, gamepads,
    get pauseCalls() { return pauseCalls; },
    clickDialog, clickSlot,
  };
}

test('Power-ups HUD preserves travel unlocks, persists, and activates directly without pausing or opening Profile', async () => {
  const storage = new Map();
  const env = setup(storage);

  // Below 100m all slots remain locked.
  env.travel(99.5);
  assert.equal(env.slots.walker.dataset.state, 'locked');
  assert.equal(env.slots.mother.dataset.state, 'locked');
  assert.equal(env.slots.odeshi.dataset.state, 'locked');
  assert.equal(env.hud.hasAttribute('data-has-unlock'), false);
  await env.clickSlot('walker');
  assert.deepEqual(env.played, []);

  // Crossing 100m unlocks The Giant on the HUD directly.
  env.travel(0.5);
  assert.equal(env.slots.walker.dataset.state, 'available');
  assert.equal(env.slots.mother.dataset.state, 'locked');
  assert.equal(env.hud.hasAttribute('data-has-unlock'), true);
  assert.deepEqual(env.unlocks, [{ name: 'The Giant', key: 'walker' }]);

  // Activating from HUD switches immediately without opening #players-dialog or calling syncPause.
  await env.clickSlot('walker');
  assert.deepEqual(env.played, ['walker']);
  assert.equal(env.slots.walker.dataset.state, 'active');
  assert.equal(env.slots.walker['aria-pressed'], 'true');
  assert.equal(env.dialog.open, false);
  assert.equal(env.pauseCalls, 0);
  assert.equal(env.changes.at(-1).name, 'The Giant');
  assert.equal(env.changes.at(-1).meta.source, 'hud');

  // Crossing 300m unlocks The Chameleon; Odeshi remains locked.
  env.travel(200);
  assert.equal(env.slots.mother.dataset.state, 'available');
  assert.equal(env.slots.odeshi.dataset.state, 'locked');
  await env.clickSlot('mother');
  await env.clickSlot('odeshi');
  assert.deepEqual(env.played, ['walker', 'mother']);
  assert.equal(env.slots.mother.dataset.state, 'active');
  assert.equal(env.slots.walker.dataset.state, 'exhausted');
  assert.equal(env.slots.walker['aria-disabled'], 'true');

  // Once used, The Giant cannot be reused.
  await env.clickSlot('walker');
  assert.deepEqual(env.played, ['walker', 'mother']);

  // Reloading restores persisted distance unlocks from localStorage.
  const reload = setup(storage);
  assert.equal(reload.slots.walker.dataset.state, 'available');
  assert.equal(reload.slots.mother.dataset.state, 'available');
  assert.equal(reload.slots.odeshi.dataset.state, 'locked');
});

test('Each power-up lasts 15 seconds, reverts Venus on expiration, pauses while paused, and cannot be reused', async () => {
  let active = true;
  const expiring = [];
  const env = setup(new Map(), {
    canActivate: () => active,
    onExpiring: (name, key) => expiring.push({ name, key }),
  });
  env.travel(300);

  await env.clickSlot('walker');
  assert.equal(env.slots.walker.dataset.state, 'active');
  assert.equal(env.slotTimers.walker.hidden, false);
  assert.equal(env.slotTimers.walker.textContent, '15s');

  // Advance 5 seconds -> 10s left, no warning yet.
  env.travel.tick(5);
  assert.equal(env.slotTimers.walker.textContent, '10s');
  assert.equal(expiring.length, 0);

  // While paused (canActivate returns false), the timer does not count down.
  active = false;
  env.travel.tick(10);
  assert.equal(env.slotTimers.walker.textContent, '10s');
  assert.equal(env.slots.walker.dataset.state, 'active');

  // Resume and advance to 2.5s remaining -> warning fires once.
  active = true;
  env.travel.tick(7.5);
  assert.equal(env.slotTimers.walker.textContent, '3s');
  assert.deepEqual(expiring, [{ name: 'The Giant', key: 'walker' }]);

  // Remaining 2.5s elapses -> automatically reverts to Venus (B) and locks the slot permanently for this run.
  env.travel.tick(2.5);
  await Promise.resolve();
  assert.deepEqual(env.played, ['walker', 'B']);
  assert.equal(env.slots.walker.dataset.state, 'exhausted');
  assert.equal(env.slots.walker['aria-disabled'], 'true');
  assert.equal(env.slotTimers.walker.hidden, true);
  assert.equal(env.slotStatuses.walker.textContent, 'Used');
  assert.equal(env.changes.at(-1).name, null);
  assert.equal(env.changes.at(-1).meta.source, 'expire');

  // Clicking, pressing Digit1, or pressing gamepad LB cannot reuse The Giant.
  await env.clickSlot('walker');
  env.windowListeners.keydown({
    code: 'Digit1',
    preventDefault() {},
    target: { closest: () => null },
  });
  env.gamepads[0] = {
    index: 0,
    connected: true,
    buttons: Array.from({ length: 16 }, (_, idx) => ({ pressed: idx === 4 })),
  };
  env.travel.tick(0.05);
  await Promise.resolve();
  assert.deepEqual(env.played, ['walker', 'B']);

  // The Chameleon is still available for its own 15 seconds, then also becomes non-reusable.
  assert.equal(env.slots.mother.dataset.state, 'available');
  await env.clickSlot('mother');
  assert.equal(env.slots.mother.dataset.state, 'active');
  assert.equal(env.slotTimers.mother.textContent, '15s');
  env.travel.tick(15);
  await Promise.resolve();
  assert.deepEqual(env.played, ['walker', 'B', 'mother', 'B']);
  assert.equal(env.slots.mother.dataset.state, 'exhausted');
  await env.clickSlot('mother');
  assert.deepEqual(env.played, ['walker', 'B', 'mother', 'B']);
});

test('Keyboard hotkeys (1-3) and controller buttons activate available power-ups directly', async () => {
  const env = setup();
  env.travel(300);

  let prevented = false;
  env.windowListeners.keydown({
    code: 'Digit1',
    preventDefault() { prevented = true; },
    target: { closest: () => null },
  });
  await Promise.resolve();
  assert.equal(prevented, true);
  assert.deepEqual(env.played, ['walker']);
  assert.equal(env.slots.walker.dataset.state, 'active');

  // Controller RB (button 5) activates slot 2 (The Chameleon).
  env.gamepads[0] = {
    index: 0,
    connected: true,
    buttons: Array.from({ length: 16 }, (_, idx) => ({ pressed: idx === 5 })),
  };
  env.travel.tick();
  await Promise.resolve();
  assert.deepEqual(env.played, ['walker', 'mother']);
  assert.equal(env.slots.mother.dataset.state, 'active');
});

test('Power-ups HUD displays active duration, exhausted state, and cooldown timer inside the slot', async () => {
  const runtime = {
    walker: { remaining: 14.2, duration: 20 },
    mother: { exhausted: true, cooldown: 8.4, cooldownDuration: 16 },
  };
  const env = setup(new Map(), { getPowerupStatus: key => runtime[key] ?? null });
  env.travel(300);
  await env.clickSlot('walker');
  env.travel.tick();

  assert.equal(env.slots.walker.dataset.state, 'active');
  assert.equal(env.slotTimers.walker.hidden, false);
  assert.equal(env.slotTimers.walker.textContent, '15s');
  assert.equal(env.slots.walker.hasAttribute('data-has-timer'), true);

  assert.equal(env.slots.mother.dataset.state, 'exhausted');
  assert.equal(env.slotTimers.mother.hidden, false);
  assert.equal(env.slotTimers.mother.textContent, '9s');
  assert.equal(env.slots.mother['aria-disabled'], 'true');
  // Exhausted power-up cannot be activated.
  await env.clickSlot('mother');
  assert.deepEqual(env.played, ['walker']);
});

test('Profile modal focuses on Venus customizer, shows live preview on open/close, and cancels pending dialog switch on close', async () => {
  const env = setup();
  env.travel(100);
  await env.clickSlot('walker');

  // Opening Profile modal shows live style preview without tabs.
  env.trigger.open();
  assert.deepEqual(env.opened.map(e => [e.type, e.detail.section]), [['venus-unified-open', 'PROFILE']]);
  env.windowListeners['venus-unified-section']({ detail: { section: 'PROFILE' } });
  assert.deepEqual(env.preview, [true]);
  assert.equal(env.dialogButtons.B.hidden, false);
  assert.equal(env.dialogButtons.Q.hidden, true);

  let pending;
  env.player.switchPlayer = (_, signal) => new Promise(() => { pending = signal; });
  const pendingSwitch = env.clickDialog('B');
  env.windowListeners['venus-unified-close']();
  assert.equal(pending.aborted, true);
  assert.deepEqual(env.preview, [true, false]);
  void pendingSwitch;
});
